import { spawn } from "child_process";
import fs from "fs";
import https from "https";
import path from "path";
import os from "os";
import crypto from "crypto";
import { Readable } from "stream";
import { getFfmpegBinary, probeMediaFile } from "./tiktokTranscoder";
import {
  BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
  auditBinanceSquareVideoSafety,
  extractCashtagsAndHashtags,
  isBinanceSquareHashtagLimitError,
  mapBinanceSquareErrorCode,
  repackCaptionForBinanceHashtagLimit,
  stripMarkdownForBinanceSquare,
} from "../src/binanceSquareEngine";
import {
  type DnsResolvedAddress,
  resolveAndValidateSafeExternalHttpsUrl,
  validateSafeExternalHttpsUrl,
} from "./securityAndModeUtils";

export const BINANCE_SQUARE_OPENAPI_V2_BASE =
  "https://www.binance.com/bapi/composite/v2/public/pgc/openApi";
export const BINANCE_SQUARE_CONTENT_ADD_ENDPOINT =
  "https://www.binance.com/bapi/composite/v1/public/pgc/openApi/content/add";

export type BinanceRemotePublishState =
  | "AUTHENTICATED"
  | "UPLOAD_STARTED"
  | "UPLOAD_COMPLETED"
  | "PROCESSING"
  | "PUBLISH_REQUESTED"
  | "PUBLISHED"
  | "FAILED"
  | "UNKNOWN_REMOTE_RESULT";

export type BinanceVideoPublishStage =
  | "queued"
  | "uploading_video"
  | "processing_video"
  | "extracting_cover"
  | "publishing_video"
  | "completed"
  | "failed"
  | "unknown_remote_result";

export interface BinanceVideoPublishResult {
  success: true;
  publishType: "video";
  postId: string;
  postUrl: string;
  publishedAt: string;
  seoTitle: string;
  content: string;
  charCount: number;
  hashtags: string[];
  attachedVideoFileName: string;
  videoDurationSec: number;
  videoFileTicket: string;
  coverUploaded: boolean;
  publishTrigger: "manual" | "auto_export";
  publishStatusNote?: string;
  postsToday: number;
  remainingToday: number;
}

export interface BinanceVideoPublishJobStatus {
  jobId: string;
  status: BinanceVideoPublishStage;
  remoteState: BinanceRemotePublishState;
  progress: number;
  stageLabel: string;
  result?: BinanceVideoPublishResult;
  error?: string;
  errorCode?: string;
  errorCategory?: "network" | "auth" | "rate_limit" | "upload" | "api" | "timeout" | "cancelled";
  upstreamCode?: string;
  httpStatus?: number;
  retryable?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CreateBinanceVideoPublishJobParams {
  apiKey: string;
  videoPath: string;
  videoFileName: string;
  cleanupVideoPath?: boolean;
  durationSec?: number;
  cleanCaption: string;
  seoTitle?: string;
  preferredHashtags?: string[];
  publishTrigger: "manual" | "auto_export";
  idempotencyKey?: string;
  onPublishedQuotaIncrement: () => { postsToday: number; remainingToday: number };
  onQuotaLimitReached: () => void;
}

export interface BinanceVideoPublisherDependencies {
  fetchImpl?: typeof fetch;
  lookupFn?: (hostname: string) => Promise<DnsResolvedAddress[]>;
  extractCoverFrameImpl?: (videoPath: string, outputCoverPath: string, durationSec: number) => Promise<void>;
  probeDurationImpl?: (videoPath: string) => Promise<number>;
  videoPollMaxAttempts?: number;
  videoPollIntervalMs?: number;
  coverPollMaxAttempts?: number;
  coverPollIntervalMs?: number;
  maxConcurrentWorkers?: number;
  maxQueuedJobs?: number;
  maxQueueWaitMs?: number;
}

const JOB_TTL_MS = 20 * 60 * 1000;
const MAX_JSON_RESPONSE_BYTES = 2 * 1024 * 1024;
const MAX_S3_REDIRECT_HOPS = 3;

function isTransientHttpStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function parseRetryAfterMs(headerValue: string | null | undefined, fallbackMs: number): number {
  if (!headerValue) return fallbackMs;
  const trimmed = headerValue.trim();
  const sec = Number(trimmed);
  if (Number.isFinite(sec) && sec > 0) {
    return Math.min(Math.max(sec * 1000, 200), 15000);
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    return Math.min(Math.max(dateMs - Date.now(), 200), 15000);
  }
  return fallbackMs;
}

function computeBackoffWithJitterMs(attempt: number, baseMs = 700, maxMs = 8000): number {
  const exp = Math.min(maxMs, baseMs * Math.pow(2, Math.max(0, attempt - 1)));
  const jitter = Math.floor(Math.random() * Math.min(500, Math.round(exp * 0.25)));
  return Math.min(maxMs, exp + jitter);
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    const err = new Error("JOB_CANCELLED");
    err.name = "AbortError";
    return Promise.reject(err);
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      const err = new Error("JOB_CANCELLED");
      err.name = "AbortError";
      reject(err);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export function sweepOrphanCoverTempDirs(maxAgeMs = 45 * 60 * 1000): number {
  let removed = 0;
  try {
    const tmpRoot = os.tmpdir();
    const now = Date.now();
    for (const entry of fs.readdirSync(tmpRoot)) {
      if (!entry.startsWith("binance-video-cover-")) continue;
      const full = path.join(tmpRoot, entry);
      try {
        const st = fs.lstatSync(full);
        if (st.isSymbolicLink()) {
          fs.unlinkSync(full);
          removed += 1;
          continue;
        }
        if (st.isDirectory() && now - st.mtimeMs > maxAgeMs) {
          fs.rmSync(full, { recursive: true, force: true });
          removed += 1;
        }
      } catch {}
    }
  } catch {}
  return removed;
}

export async function extractVideoCoverFrameAsync(
  videoPath: string,
  outputCoverPath: string,
  durationSec = 0
): Promise<void> {
  const runFfmpeg = (seekSec?: number): Promise<void> =>
    new Promise((resolve, reject) => {
      const args = ["-y", "-loglevel", "error"];
      if (seekSec && seekSec > 0) {
        args.push("-ss", seekSec.toFixed(2));
      }
      args.push("-i", videoPath, "-frames:v", "1", "-q:v", "2", outputCoverPath);

      const proc = spawn(getFfmpegBinary(), args, { stdio: ["ignore", "pipe", "pipe"] });
      let stderr = "";
      const timer = setTimeout(() => {
        proc.kill("SIGKILL");
        reject(new Error("FFmpeg trích xuất ảnh bìa vượt quá thời gian chờ."));
      }, 30000);

      proc.stderr.on("data", (d) => {
        stderr += d.toString();
        if (stderr.length > 8192) stderr = stderr.slice(-8192);
      });
      proc.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
      proc.on("close", (code) => {
        clearTimeout(timer);
        if (
          code === 0 &&
          fs.existsSync(outputCoverPath) &&
          fs.statSync(outputCoverPath).size > 128
        ) {
          resolve();
        } else {
          reject(new Error(stderr.trim() || `FFmpeg exited with code ${code}`));
        }
      });
    });

  // Prefer ~0.35s frame on multi-second videos to avoid black intro fades, falling back to first frame
  const targetSeek = durationSec >= 1.2 ? 0.35 : 0;
  try {
    await runFfmpeg(targetSeek);
  } catch (firstErr: any) {
    if (targetSeek > 0) {
      await runFfmpeg(0);
    } else {
      throw firstErr;
    }
  }
}

export async function callBinanceSquareOpenApiJson(
  url: string,
  apiKey: string,
  body: Record<string, any>,
  options: {
    timeoutMs?: number;
    allow504ContentAdd?: boolean;
    retryTransient?: boolean;
    maxAttempts?: number;
    fetchImpl?: typeof fetch;
    signal?: AbortSignal;
  } = {}
): Promise<any> {
  const {
    timeoutMs = 25000,
    allow504ContentAdd = false,
    retryTransient = false,
    maxAttempts: requestedMaxAttempts,
    fetchImpl = fetch,
    signal: externalSignal,
  } = options;

  const maxAttempts = retryTransient ? Math.max(1, Math.min(requestedMaxAttempts ?? 3, 4)) : 1;
  let lastError: any = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (externalSignal?.aborted) {
      const abortErr: any = new Error("Tác vụ đăng Video đã được hủy.");
      abortErr.name = "AbortError";
      abortErr.errorCode = "JOB_CANCELLED";
      abortErr.errorCategory = "cancelled";
      throw abortErr;
    }

    const controller = new AbortController();
    const onExternalAbort = () => controller.abort();
    externalSignal?.addEventListener("abort", onExternalAbort, { once: true });
    let timedOut = false;
    const timerId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      const res = await fetchImpl(url, {
        method: "POST",
        headers: {
          "X-Square-OpenAPI-Key": apiKey,
          "Content-Type": "application/json",
          clienttype: "binanceSkill",
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const contentLengthHeader = Number(res.headers.get("content-length") || "0");
      if (Number.isFinite(contentLengthHeader) && contentLengthHeader > MAX_JSON_RESPONSE_BYTES) {
        const sizeErr: any = new Error("Phản hồi từ Binance Square vượt quá giới hạn kích thước an toàn.");
        sizeErr.errorCategory = "api";
        sizeErr.upstreamStatus = res.status;
        throw sizeErr;
      }

      const rawText = await res.text();
      if (rawText.length > MAX_JSON_RESPONSE_BYTES) {
        const sizeErr: any = new Error("Phản hồi từ Binance Square vượt quá giới hạn kích thước an toàn.");
        sizeErr.errorCategory = "api";
        sizeErr.upstreamStatus = res.status;
        throw sizeErr;
      }

      if (allow504ContentAdd && res.status === 504) {
        const ambErr: any = new Error(
          "Binance Square không phản hồi kịp sau khi nhận yêu cầu xuất bản (HTTP 504)."
        );
        ambErr.errorCategory = "timeout";
        ambErr.errorCode = "BINANCE_SQUARE_UNKNOWN_REMOTE_RESULT";
        ambErr.upstreamStatus = 504;
        ambErr.ambiguousRemoteResult = true;
        throw ambErr;
      }
      if (retryTransient && isTransientHttpStatus(res.status) && attempt < maxAttempts) {
        const fallbackWait = computeBackoffWithJitterMs(attempt);
        const waitMs = parseRetryAfterMs(res.headers.get("retry-after"), fallbackWait);
        await sleepWithAbort(waitMs, externalSignal);
        continue;
      }

      let json: any = null;
      try {
        json = rawText ? JSON.parse(rawText) : null;
      } catch {
        const err: any = new Error(
          `Binance Square OpenAPI trả về phản hồi không hợp lệ (HTTP ${res.status}).`
        );
        err.upstreamStatus = res.status;
        err.errorCategory = res.status === 429 ? "rate_limit" : "api";
        throw err;
      }
      if (!res.ok || !json || String(json.code) !== "000000") {
        const codeStr = String(json?.code ?? res.status);
        const err: any = new Error(
          json?.message || `Binance Square OpenAPI error (${json?.code ?? res.status})`
        );
        err.binanceCode = json?.code ?? res.status;
        err.upstreamStatus = res.status;
        err.errorCategory =
          res.status === 401 || res.status === 403 || codeStr === "220003"
            ? "auth"
            : res.status === 429 || codeStr === "220009"
              ? "rate_limit"
              : "api";
        throw err;
      }
      return json.data;
    } catch (err: any) {
      if (timedOut) {
        const timeoutErr: any = new Error("Quá thời gian chờ phản hồi từ Binance Square OpenAPI.");
        timeoutErr.name = "AbortError";
        timeoutErr.errorCategory = "timeout";
        lastError = timeoutErr;
      } else if (externalSignal?.aborted) {
        const cancelErr: any = new Error("Tác vụ đăng Video đã được hủy.");
        cancelErr.name = "AbortError";
        cancelErr.errorCode = "JOB_CANCELLED";
        cancelErr.errorCategory = "cancelled";
        throw cancelErr;
      } else {
        if (!err?.errorCategory && err?.binanceCode === undefined) {
          err.errorCategory = "network";
        }
        lastError = err;
      }

      if (
        retryTransient &&
        attempt < maxAttempts &&
        err?.binanceCode === undefined &&
        err?.errorCategory !== "cancelled" &&
        !timedOut &&
        err?.name !== "AbortError"
      ) {
        await sleepWithAbort(computeBackoffWithJitterMs(attempt), externalSignal);
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timerId);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    }
  }

  throw lastError;
}

const MAX_PRESIGNED_UPLOAD_BYTES = 500 * 1024 * 1024;

function streamPutPinnedHttps(params: {
  parsedUrl: URL;
  pinnedAddress: DnsResolvedAddress;
  filePath: string;
  fileSize: number;
  contentType: string;
  timeoutMs: number;
  signal?: AbortSignal;
}): Promise<{ statusCode: number; location?: string; retryAfter?: string }> {
  const { parsedUrl, pinnedAddress, filePath, fileSize, contentType, timeoutMs, signal } = params;
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      const cancelErr: any = new Error("JOB_CANCELLED");
      cancelErr.name = "AbortError";
      cancelErr.errorCategory = "cancelled";
      return reject(cancelErr);
    }

    let settled = false;
    const finish = (err?: any, value?: { statusCode: number; location?: string; retryAfter?: string }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      if (err) reject(err);
      else resolve(value!);
    };

    const req = https.request(
      {
        protocol: parsedUrl.protocol,
        hostname: parsedUrl.hostname,
        servername: parsedUrl.hostname,
        port: parsedUrl.port ? Number(parsedUrl.port) : 443,
        path: `${parsedUrl.pathname}${parsedUrl.search}`,
        method: "PUT",
        headers: {
          Host: parsedUrl.host,
          "Content-Type": contentType,
          "Content-Length": String(fileSize),
        },
        lookup: (_hostname, _opts, callback) => {
          callback(null, pinnedAddress.address, pinnedAddress.family);
        },
      },
      (res) => {
        // Drain response body lightly to free the socket without buffering large bodies
        res.resume();
        const statusCode = res.statusCode || 0;
        const locHeader = Array.isArray(res.headers.location)
          ? res.headers.location[0]
          : res.headers.location;
        const raHeader = Array.isArray(res.headers["retry-after"])
          ? res.headers["retry-after"][0]
          : res.headers["retry-after"];
        finish(undefined, { statusCode, location: locHeader, retryAfter: raHeader });
      }
    );

    const fileStream = fs.createReadStream(filePath);
    const cleanup = () => {
      if (!fileStream.destroyed) fileStream.destroy();
    };

    const onAbort = () => {
      cleanup();
      req.destroy();
      const cancelErr: any = new Error("JOB_CANCELLED");
      cancelErr.name = "AbortError";
      cancelErr.errorCategory = "cancelled";
      finish(cancelErr);
    };

    const timer = setTimeout(() => {
      cleanup();
      req.destroy();
      const timeoutErr: any = new Error("Quá thời gian tải tệp lên máy chủ lưu trữ Binance S3.");
      timeoutErr.name = "AbortError";
      timeoutErr.errorCategory = "timeout";
      finish(timeoutErr);
    }, timeoutMs);

    signal?.addEventListener("abort", onAbort, { once: true });

    req.on("error", (err: any) => {
      cleanup();
      err.errorCategory = err.errorCategory || "upload";
      finish(err);
    });
    fileStream.on("error", (err: any) => {
      req.destroy();
      err.errorCategory = "upload";
      finish(err);
    });

    fileStream.pipe(req);
  });
}

export async function uploadBinaryToPresignedS3Url(
  presignedUrl: string,
  filePath: string,
  contentType: string,
  fetchImpl: typeof fetch = fetch,
  options: {
    lookupFn?: (hostname: string) => Promise<DnsResolvedAddress[]>;
    signal?: AbortSignal;
    timeoutMs?: number;
  } = {}
): Promise<void> {
  const { lookupFn, signal, timeoutMs = 120000 } = options;

  // Quick synchronous URL guard first (never invokes DNS or network on obviously unsafe URLs)
  const syncCheck = validateSafeExternalHttpsUrl(presignedUrl, { requireHttps: true });
  if (!syncCheck.valid) {
    const err: any = new Error(
      `Liên kết lưu trữ Binance S3 không hợp lệ hoặc không an toàn (${syncCheck.reason || "invalid URL"}).`
    );
    err.errorCategory = "upload";
    throw err;
  }

  const fileStat = await fs.promises.stat(filePath);
  if (fileStat.size <= 0 || fileStat.size > MAX_PRESIGNED_UPLOAD_BYTES) {
    const err: any = new Error("Kích thước tệp tải lên Binance S3 không hợp lệ hoặc vượt quá 500MB.");
    err.errorCategory = "upload";
    throw err;
  }

  const useNativePinnedStreaming = fetchImpl === fetch;

  let currentUrl = presignedUrl;
  let redirectCount = 0;

  for (let attempt = 1; attempt <= 2; attempt++) {
    const resolved = await resolveAndValidateSafeExternalHttpsUrl(currentUrl, {
      requireHttps: true,
      lookupFn,
    });
    if (!resolved.valid || !resolved.parsed || !resolved.addresses?.length) {
      const err: any = new Error(
        `Liên kết lưu trữ Binance S3 không hợp lệ hoặc không an toàn (${resolved.reason || "DNS blocked"}).`
      );
      err.errorCategory = "upload";
      throw err;
    }

    if (useNativePinnedStreaming) {
      try {
        const resp = await streamPutPinnedHttps({
          parsedUrl: resolved.parsed,
          pinnedAddress: resolved.addresses[0],
          filePath,
          fileSize: fileStat.size,
          contentType,
          timeoutMs,
          signal,
        });

        if (resp.statusCode >= 200 && resp.statusCode < 300) {
          return;
        }
        if ([301, 302, 303, 307, 308].includes(resp.statusCode) && resp.location) {
          if (redirectCount >= MAX_S3_REDIRECT_HOPS) {
            const err: any = new Error("Máy chủ lưu trữ Binance S3 chuyển hướng quá số lần cho phép.");
            err.errorCategory = "upload";
            throw err;
          }
          const nextUrl = new URL(resp.location, resolved.parsed).toString();
          const nextCheck = await resolveAndValidateSafeExternalHttpsUrl(nextUrl, {
            requireHttps: true,
            lookupFn,
          });
          if (!nextCheck.valid) {
            const err: any = new Error(
              `Liên kết chuyển hướng Binance S3 không an toàn (${nextCheck.reason || "blocked"}).`
            );
            err.errorCategory = "upload";
            throw err;
          }
          redirectCount += 1;
          currentUrl = nextUrl;
          attempt -= 1; // Do not consume a retry attempt on a validated redirect hop
          continue;
        }
        if (isTransientHttpStatus(resp.statusCode) && attempt < 2) {
          const waitMs = parseRetryAfterMs(resp.retryAfter, computeBackoffWithJitterMs(attempt, 900));
          await sleepWithAbort(waitMs, signal);
          continue;
        }
        const err: any = new Error(`Tải tệp lên máy chủ lưu trữ Binance S3 thất bại (HTTP ${resp.statusCode}).`);
        err.errorCategory = resp.statusCode === 429 ? "rate_limit" : "upload";
        throw err;
      } catch (err: any) {
        if (
          attempt < 2 &&
          err?.name !== "AbortError" &&
          err?.errorCategory !== "cancelled" &&
          !String(err?.message || "").includes("không an toàn") &&
          !String(err?.message || "").includes("chuyển hướng quá")
        ) {
          await sleepWithAbort(computeBackoffWithJitterMs(attempt, 900), signal);
          continue;
        }
        throw err;
      }
    }

    // Injected fetchImpl path (automated tests / custom transports) — streams file without RAM buffering
    const controller = new AbortController();
    const onExternalAbort = () => controller.abort();
    signal?.addEventListener("abort", onExternalAbort, { once: true });
    let timedOut = false;
    const timerId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    const fileStream = fs.createReadStream(filePath);
    try {
      const webStream = Readable.toWeb(fileStream) as unknown as BodyInit;
      const res = await fetchImpl(currentUrl, {
        method: "PUT",
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(fileStat.size),
        },
        body: webStream,
        redirect: "manual",
        duplex: "half",
        signal: controller.signal,
      } as RequestInit & { duplex: "half" });

      if (res.ok) return;
      if ([301, 302, 303, 307, 308].includes(res.status)) {
        const loc = res.headers.get("location");
        if (!loc || redirectCount >= MAX_S3_REDIRECT_HOPS) {
          const err: any = new Error("Máy chủ lưu trữ Binance S3 chuyển hướng không hợp lệ hoặc quá giới hạn.");
          err.errorCategory = "upload";
          throw err;
        }
        const nextUrl = new URL(loc, resolved.parsed).toString();
        const nextCheck = await resolveAndValidateSafeExternalHttpsUrl(nextUrl, {
          requireHttps: true,
          lookupFn,
        });
        if (!nextCheck.valid) {
          const err: any = new Error(
            `Liên kết chuyển hướng Binance S3 không an toàn (${nextCheck.reason || "blocked"}).`
          );
          err.errorCategory = "upload";
          throw err;
        }
        redirectCount += 1;
        currentUrl = nextUrl;
        attempt -= 1;
        continue;
      }
      if (isTransientHttpStatus(res.status) && attempt < 2) {
        const waitMs = parseRetryAfterMs(res.headers.get("retry-after"), computeBackoffWithJitterMs(attempt, 900));
        await sleepWithAbort(waitMs, signal);
        continue;
      }
      const err: any = new Error(`Tải tệp lên máy chủ lưu trữ Binance S3 thất bại (HTTP ${res.status}).`);
      err.errorCategory = res.status === 429 ? "rate_limit" : "upload";
      throw err;
    } catch (err: any) {
      if (!fileStream.destroyed) fileStream.destroy();
      if (timedOut) {
        const timeoutErr: any = new Error("Quá thời gian tải tệp lên máy chủ lưu trữ Binance S3.");
        timeoutErr.name = "AbortError";
        timeoutErr.errorCategory = "timeout";
        throw timeoutErr;
      }
      if (
        attempt < 2 &&
        err?.name !== "AbortError" &&
        !signal?.aborted &&
        !String(err?.message || "").includes("không an toàn") &&
        !String(err?.message || "").includes("chuyển hướng")
      ) {
        await sleepWithAbort(computeBackoffWithJitterMs(attempt, 900), signal);
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timerId);
      signal?.removeEventListener("abort", onExternalAbort);
      if (!fileStream.destroyed) fileStream.destroy();
    }
  }
}

export async function pollBinanceSquareMediaReady(
  apiKey: string,
  fileTicket: string,
  options: {
    maxAttempts?: number;
    intervalMs?: number;
    fetchImpl?: typeof fetch;
    signal?: AbortSignal;
  } = {}
): Promise<{ imageUrl?: string; status: number }> {
  const { maxAttempts = 36, intervalMs = 2000, fetchImpl = fetch, signal } = options;
  for (let i = 0; i < maxAttempts; i++) {
    const data = await callBinanceSquareOpenApiJson(
      `${BINANCE_SQUARE_OPENAPI_V2_BASE}/image/imageStatus`,
      apiKey,
      { fileTicket },
      {
        timeoutMs: 15000,
        retryTransient: true,
        fetchImpl,
        signal,
      }
    );
    if (data?.status === 1) return data;
    if (data?.status === 2) {
      const err: any = new Error(
        `Binance Square xử lý media thất bại: ${data?.failedReason || "Định dạng MP4/ảnh bìa chưa tương thích"}`
      );
      err.errorCategory = "api";
      throw err;
    }
    if (i < maxAttempts - 1) {
      await sleepWithAbort(intervalMs, signal);
    }
  }
  const timeoutErr: any = new Error(
    "Quá thời gian chờ Binance Square xử lý video/ảnh bìa. Vui lòng thử lại."
  );
  timeoutErr.errorCategory = "timeout";
  throw timeoutErr;
}

interface InternalBinanceVideoJob extends BinanceVideoPublishJobStatus {
  params: CreateBinanceVideoPublishJobParams;
  coverTempDir: string;
  abortController: AbortController;
  idempotencyKey?: string;
}

export class BinanceVideoPublishJobManager {
  private jobs = new Map<string, InternalBinanceVideoJob>();
  private listeners = new Map<string, Set<() => void>>();
  private pendingQueue: string[] = [];
  private activeWorkers = 0;
  private startedJobs = new Set<string>();
  private cancelledJobs = new Set<string>();
  private idempotencyMap = new Map<string, string>();
  private shuttingDown = false;
  private readonly maxConcurrentWorkers: number;
  private readonly maxQueuedJobs: number;
  private readonly maxQueueWaitMs: number;
  private cleanupTimer: NodeJS.Timeout | null = null;
  private deps: BinanceVideoPublisherDependencies;

  constructor(deps: BinanceVideoPublisherDependencies = {}) {
    this.deps = deps;
    const parsedMaxWorkers = parseInt(String(process.env.MAX_CONCURRENT_BINANCE_PUBLISHES || "2"), 10);
    this.maxConcurrentWorkers =
      deps.maxConcurrentWorkers !== undefined
        ? Math.max(1, Math.min(deps.maxConcurrentWorkers, 8))
        : Number.isInteger(parsedMaxWorkers) && parsedMaxWorkers >= 1
          ? Math.min(parsedMaxWorkers, 8)
          : 2;

    const parsedMaxQueue = parseInt(String(process.env.MAX_QUEUED_BINANCE_PUBLISHES || "10"), 10);
    this.maxQueuedJobs =
      deps.maxQueuedJobs !== undefined
        ? Math.max(0, Math.min(deps.maxQueuedJobs, 50))
        : Number.isInteger(parsedMaxQueue) && parsedMaxQueue >= 1
          ? Math.min(parsedMaxQueue, 50)
          : 10;

    const parsedWait = parseInt(String(process.env.MAX_BINANCE_QUEUE_WAIT_MS || String(10 * 60 * 1000)), 10);
    this.maxQueueWaitMs =
      deps.maxQueueWaitMs !== undefined
        ? Math.max(50, deps.maxQueueWaitMs)
        : Number.isFinite(parsedWait) && parsedWait >= 5000
          ? parsedWait
          : 10 * 60 * 1000;

    this.cleanupTimer = setInterval(() => {
      this.pruneExpiredJobs();
      sweepOrphanCoverTempDirs(45 * 60 * 1000);
    }, 60 * 1000);
    this.cleanupTimer.unref?.();
    const bootSweepTimer = setTimeout(() => sweepOrphanCoverTempDirs(15 * 60 * 1000), 5000);
    bootSweepTimer.unref?.();
  }

  private notifyListeners(jobId: string): void {
    const set = this.listeners.get(jobId);
    if (!set || set.size === 0) return;
    for (const cb of set) {
      try {
        cb();
      } catch {}
    }
    this.listeners.delete(jobId);
  }

  private updateJob(
    job: InternalBinanceVideoJob,
    patch: Partial<BinanceVideoPublishJobStatus>
  ): void {
    Object.assign(job, patch, { updatedAt: Date.now() });
    this.notifyListeners(job.jobId);
  }

  private expireStaleQueuedJobs(): void {
    const now = Date.now();
    for (let i = this.pendingQueue.length - 1; i >= 0; i--) {
      const qid = this.pendingQueue[i];
      const qJob = this.jobs.get(qid);
      if (!qJob || this.cancelledJobs.has(qid)) {
        this.pendingQueue.splice(i, 1);
        continue;
      }
      if (now - qJob.createdAt > this.maxQueueWaitMs) {
        this.pendingQueue.splice(i, 1);
        this.updateJob(qJob, {
          status: "failed",
          remoteState: "FAILED",
          stageLabel: "Hết thời gian chờ trong hàng đợi đăng Binance Square",
          error: "Tác vụ chờ đăng Video vượt quá thời gian tối đa. Vui lòng thử lại.",
          errorCode: "BINANCE_QUEUE_WAIT_TIMEOUT",
          errorCategory: "timeout",
          httpStatus: 504,
          retryable: true,
        });
        if (qJob.params.cleanupVideoPath && qJob.params.videoPath && fs.existsSync(qJob.params.videoPath)) {
          fs.promises.unlink(qJob.params.videoPath).catch(() => {});
        }
      }
    }
  }

  createJob(params: CreateBinanceVideoPublishJobParams): BinanceVideoPublishJobStatus {
    if (this.shuttingDown) {
      const err: any = new Error("Máy chủ đang tắt/khởi động lại, tạm ngừng tiếp nhận tác vụ đăng Binance Square.");
      err.status = 503;
      err.code = "BINANCE_PUBLISHER_SHUTTING_DOWN";
      throw err;
    }

    this.expireStaleQueuedJobs();

    const cleanIdemKey =
      typeof params.idempotencyKey === "string" && params.idempotencyKey.trim().length >= 8
        ? params.idempotencyKey.trim().slice(0, 128)
        : undefined;
    if (cleanIdemKey) {
      const existingId = this.idempotencyMap.get(cleanIdemKey);
      if (existingId) {
        const existingJob = this.jobs.get(existingId);
        if (existingJob && existingJob.status !== "failed") {
          return this.toPublicStatus(existingJob);
        }
        this.idempotencyMap.delete(cleanIdemKey);
      }
    }

    const cleanCaption = stripMarkdownForBinanceSquare(params.cleanCaption);
    const safety = auditBinanceSquareVideoSafety(cleanCaption);
    if (!safety.safe) {
      const firstBlock = safety.issues.find((i) => i.severity === "block");
      const err: any = new Error(
        firstBlock?.messageVi ||
          `Tiêu đề/mô tả Video vượt quá ${BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS} ký tự hoặc vi phạm quy tắc an toàn.`
      );
      err.status = 400;
      err.code = firstBlock?.code || "VIDEO_CAPTION_BLOCKED";
      throw err;
    }

    if (this.activeWorkers >= this.maxConcurrentWorkers && this.pendingQueue.length >= this.maxQueuedJobs) {
      const err: any = new Error(
        `Hàng đợi đăng Video Binance Square đã đầy (${this.maxQueuedJobs} tác vụ chờ). Vui lòng thử lại sau ít phút.`
      );
      err.status = 429;
      err.code = "BINANCE_QUEUE_FULL";
      throw err;
    }

    const now = Date.now();
    const jobId = crypto.randomUUID();
    const job: InternalBinanceVideoJob = {
      jobId,
      status: "queued",
      remoteState: "AUTHENTICATED",
      progress: 5,
      stageLabel: "Đã tiếp nhận Video MP4, đang xếp hàng kết nối Binance Square OpenAPI...",
      createdAt: now,
      updatedAt: now,
      params: {
        ...params,
        cleanCaption,
      },
      coverTempDir: "",
      abortController: new AbortController(),
      idempotencyKey: cleanIdemKey,
    };

    this.jobs.set(jobId, job);
    if (cleanIdemKey) {
      this.idempotencyMap.set(cleanIdemKey, jobId);
    }
    this.pendingQueue.push(jobId);
    this.drainQueue();
    return this.toPublicStatus(job);
  }

  private drainQueue(): void {
    this.expireStaleQueuedJobs();
    while (!this.shuttingDown && this.activeWorkers < this.maxConcurrentWorkers && this.pendingQueue.length > 0) {
      const nextJobId = this.pendingQueue.shift();
      if (!nextJobId) break;
      const nextJob = this.jobs.get(nextJobId);
      if (!nextJob || this.cancelledJobs.has(nextJobId) || this.startedJobs.has(nextJobId)) {
        this.cancelledJobs.delete(nextJobId);
        continue;
      }
      this.startedJobs.add(nextJobId);
      this.activeWorkers += 1;
      void this.processJobAsync(nextJob).finally(() => {
        this.activeWorkers = Math.max(0, this.activeWorkers - 1);
        this.cancelledJobs.delete(nextJobId);
        this.drainQueue();
      });
    }
  }

  private async processJobAsync(job: InternalBinanceVideoJob): Promise<void> {
    const fetchImpl = this.deps.fetchImpl || fetch;
    const signal = job.abortController.signal;
    const {
      apiKey,
      videoPath,
      videoFileName,
      cleanupVideoPath,
      durationSec,
      cleanCaption,
      seoTitle,
      preferredHashtags = [],
      publishTrigger,
      onPublishedQuotaIncrement,
      onQuotaLimitReached,
    } = job.params;

    try {
      if (this.cancelledJobs.has(job.jobId) || signal.aborted) {
        const cancelErr: any = new Error("JOB_CANCELLED");
        cancelErr.name = "AbortError";
        cancelErr.errorCategory = "cancelled";
        throw cancelErr;
      }
      if (!fs.existsSync(videoPath)) {
        const missingErr: any = new Error("Tệp Video MP4 trên máy chủ không còn tồn tại.");
        missingErr.errorCode = "MISSING_VIDEO_FILE";
        missingErr.errorCategory = "upload";
        missingErr.httpStatus = 404;
        throw missingErr;
      }

      let knownDurationSec = Number(durationSec || 0);
      if (!isFinite(knownDurationSec) || knownDurationSec <= 0.3) {
        if (this.deps.probeDurationImpl) {
          knownDurationSec = await this.deps.probeDurationImpl(videoPath);
        } else {
          const probed = await probeMediaFile(videoPath);
          const durNum = parseFloat(probed.format?.duration || "0");
          const vStreamDur = parseFloat(
            probed.streams.find((s) => s.codec_type === "video")?.duration || "0"
          );
          knownDurationSec = Math.max(durNum, vStreamDur, 1);
        }
      }
      const videoTimeSeconds = Math.max(1, Number(knownDurationSec.toFixed(1)));
      const videoSizeBytes = (await fs.promises.stat(videoPath)).size;

      const safeMp4UploadName = videoFileName.toLowerCase().endsWith(".mp4")
        ? videoFileName
        : `${path.parse(videoFileName).name}.mp4`;

      // Stage 1: Presign & upload MP4 to Binance S3
      this.updateJob(job, {
        status: "uploading_video",
        remoteState: "UPLOAD_STARTED",
        progress: 22,
        stageLabel: "Đang tải tệp Video MP4 lên máy chủ lưu trữ Binance Square...",
      });

      const { presignedUrl: videoPresignUrl, fileTicket: videoFileTicket } =
        await callBinanceSquareOpenApiJson(
          `${BINANCE_SQUARE_OPENAPI_V2_BASE}/video/preSign`,
          apiKey,
          { fileName: safeMp4UploadName, size: videoSizeBytes },
          { timeoutMs: 25000, retryTransient: true, fetchImpl, signal }
        );
      if (!videoPresignUrl || !videoFileTicket) {
        throw new Error("Binance Square chưa cấp liên kết preSign cho tệp Video MP4.");
      }

      await uploadBinaryToPresignedS3Url(videoPresignUrl, videoPath, "video/mp4", fetchImpl, {
        lookupFn: this.deps.lookupFn,
        signal,
      });

      this.updateJob(job, {
        remoteState: "UPLOAD_COMPLETED",
        progress: 40,
        stageLabel: "Đã tải tệp Video MP4 hoàn tất, đang chờ xử lý phía Binance Square...",
      });

      // Stage 2: Poll Binance video transcode/verification readiness
      this.updateJob(job, {
        status: "processing_video",
        remoteState: "PROCESSING",
        progress: 48,
        stageLabel: "Binance Square đang kiểm tra & xử lý tệp Video MP4...",
      });

      await pollBinanceSquareMediaReady(apiKey, videoFileTicket, {
        maxAttempts: this.deps.videoPollMaxAttempts ?? 36,
        intervalMs: this.deps.videoPollIntervalMs ?? 2000,
        fetchImpl,
        signal,
      });

      // Stage 3: Extract crisp cover keyframe asynchronously & upload to Binance S3
      this.updateJob(job, {
        status: "extracting_cover",
        remoteState: "PROCESSING",
        progress: 68,
        stageLabel: "Đang trích xuất ảnh bìa sắc nét & đồng bộ lên Binance Square...",
      });

      job.coverTempDir = fs.mkdtempSync(path.join(os.tmpdir(), "binance-video-cover-"));
      const coverPath = path.join(
        job.coverTempDir,
        `${path.parse(safeMp4UploadName).name}-cover.png`
      );
      const extractFn = this.deps.extractCoverFrameImpl || extractVideoCoverFrameAsync;
      await extractFn(videoPath, coverPath, videoTimeSeconds);

      const { presignedUrl: coverPresignUrl, fileTicket: coverFileTicket } =
        await callBinanceSquareOpenApiJson(
          `${BINANCE_SQUARE_OPENAPI_V2_BASE}/image/presignedUrl`,
          apiKey,
          { imageName: path.basename(coverPath) },
          { timeoutMs: 20000, retryTransient: true, fetchImpl, signal }
        );
      if (!coverPresignUrl || !coverFileTicket) {
        throw new Error("Binance Square chưa cấp liên kết preSign cho ảnh bìa Video.");
      }

      await uploadBinaryToPresignedS3Url(coverPresignUrl, coverPath, "image/png", fetchImpl, {
        lookupFn: this.deps.lookupFn,
        signal,
      });
      const coverReady = await pollBinanceSquareMediaReady(apiKey, coverFileTicket, {
        maxAttempts: this.deps.coverPollMaxAttempts ?? 20,
        intervalMs: this.deps.coverPollIntervalMs ?? 1500,
        fetchImpl,
        signal,
      });
      const coverUrl = coverReady?.imageUrl;
      if (!coverUrl) {
        throw new Error(
          "Binance Square chưa trả về đường dẫn ảnh bìa video sau khi xử lý."
        );
      }

      // Stage 4: Publish REAL Video Post (contentType = 3) with automatic 220094 self-healing
      this.updateJob(job, {
        status: "publishing_video",
        remoteState: "PUBLISH_REQUESTED",
        progress: 88,
        stageLabel: "Đang xuất bản Video MP4 + tiêu đề SEO (<500 ký tự) & 4 Hashtag...",
      });

      const initialDetectedTags = extractCashtagsAndHashtags(cleanCaption).hashtags;
      const initialTagTarget = Math.min(
        4,
        preferredHashtags.length > 0
          ? preferredHashtags.length
          : initialDetectedTags.length || 4
      );
      let activeAttempt = repackCaptionForBinanceHashtagLimit(cleanCaption, initialTagTarget, {
        preferredHashtags:
          preferredHashtags.length > 0 ? preferredHashtags : initialDetectedTags,
        maxChars: BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
      });

      const sendContentAdd = (bodyTextOnly: string) =>
        callBinanceSquareOpenApiJson(
          BINANCE_SQUARE_CONTENT_ADD_ENDPOINT,
          apiKey,
          {
            contentType: 3,
            fileTicket: videoFileTicket,
            cover: coverUrl,
            videoTimeSeconds,
            isPublish: true,
            bodyTextOnly,
          },
          { timeoutMs: 35000, allow504ContentAdd: true, retryTransient: false, fetchImpl, signal }
        );

      let publishResult: any;
      let autoAdjustedHashtagNote: string | undefined;

      try {
        publishResult = await sendContentAdd(activeAttempt.content);
      } catch (firstErr: any) {
        if (!isBinanceSquareHashtagLimitError(firstErr?.binanceCode, firstErr?.message)) {
          throw firstErr;
        }

        // Binance Square rejected with 220094 ("Hashtag count exceeds the allowed limit").
        // Video & cover tickets are already uploaded — self-heal in-place via tag compaction tiers.
        console.warn(
          `[BINANCE-SQUARE-VIDEO-220094] job=${job.jobId} code=${firstErr?.binanceCode} tags=${activeAttempt.hashtags.length} — retrying with adaptive hashtag limits`
        );
        this.updateJob(job, {
          status: "publishing_video",
          progress: 92,
          stageLabel:
            "Binance Square giới hạn số hashtag — đang tự động tối ưu bộ hashtag chuẩn SEO & xuất bản...",
        });

        const fallbackTiers: Array<{ targetTags: number; stripCashtags: boolean }> = [
          { targetTags: 3, stripCashtags: false },
          { targetTags: 3, stripCashtags: true },
          { targetTags: 2, stripCashtags: true },
          { targetTags: 1, stripCashtags: true },
          { targetTags: 0, stripCashtags: true },
        ];

        const triedPayloads = new Set<string>([activeAttempt.content]);
        let recovered = false;
        let lastLimitError: any = firstErr;

        for (const tier of fallbackTiers) {
          const nextAttempt = repackCaptionForBinanceHashtagLimit(cleanCaption, tier.targetTags, {
            preferredHashtags:
              preferredHashtags.length > 0 ? preferredHashtags : initialDetectedTags,
            stripCashtagSymbols: tier.stripCashtags,
            maxChars: BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
          });
          if (triedPayloads.has(nextAttempt.content)) continue;
          triedPayloads.add(nextAttempt.content);

          try {
            publishResult = await sendContentAdd(nextAttempt.content);
            activeAttempt = nextAttempt;
            recovered = true;
            autoAdjustedHashtagNote =
              activeAttempt.hashtags.length > 0
                ? `Hệ thống đã tự động tinh gọn từ ${initialTagTarget} xuống ${activeAttempt.hashtags.length} hashtag chuẩn Binance Square để vượt giới hạn (Mã 220094) mà không cần tải lại Video.`
                : `Hệ thống đã tự động tối giản hashtag theo giới hạn tài khoản Binance Square (Mã 220094) để đăng Video thành công ngay lập tức.`;
            break;
          } catch (tierErr: any) {
            lastLimitError = tierErr;
            if (!isBinanceSquareHashtagLimitError(tierErr?.binanceCode, tierErr?.message)) {
              throw tierErr;
            }
          }
        }

        if (!recovered) {
          throw lastLimitError;
        }
      }

      const confirmedPostId =
        publishResult?.id !== undefined && publishResult?.id !== null
          ? String(publishResult.id).trim()
          : "";
      if (!confirmedPostId) {
        // NEVER fabricate a fake postId or claim PUBLISHED when API omits confirmation ID
        this.updateJob(job, {
          status: "unknown_remote_result",
          remoteState: "UNKNOWN_REMOTE_RESULT",
          stageLabel: "Chưa xác nhận được kết quả đăng từ Binance Square",
          error:
            "Binance Square đã nhận yêu cầu nhưng không trả về mã bài viết (postId) xác nhận. Không tự động đăng lại để tránh trùng bài — vui lòng kiểm tra Creator Center trên Binance Square.",
          errorCode: "BINANCE_SQUARE_UNKNOWN_REMOTE_RESULT",
          errorCategory: "api",
          httpStatus: 202,
          retryable: false,
        });
        return;
      }

      const publishedCaption = activeAttempt.content;
      const usageAfter = onPublishedQuotaIncrement();
      const postId = confirmedPostId;
      const postUrl = `https://www.binance.com/square/post/${encodeURIComponent(postId)}`;
      const extracted = extractCashtagsAndHashtags(publishedCaption);
      const cleanSeoTitle = seoTitle ? stripMarkdownForBinanceSquare(seoTitle).slice(0, 150) : "";
      const effectiveTitle =
        cleanSeoTitle || publishedCaption.split("\n")[0] || "Crypto Market Video";
      const effectiveHashtags =
        activeAttempt.hashtags.length > 0
          ? activeAttempt.hashtags
          : extracted.hashtags.slice(0, 4);

      const statusNotes = [autoAdjustedHashtagNote].filter(Boolean);

      const result: BinanceVideoPublishResult = {
        success: true,
        publishType: "video",
        postId,
        postUrl,
        publishedAt: new Date().toISOString(),
        seoTitle: effectiveTitle,
        content: publishedCaption,
        charCount: publishedCaption.length,
        hashtags: effectiveHashtags,
        attachedVideoFileName: safeMp4UploadName,
        videoDurationSec: videoTimeSeconds,
        videoFileTicket,
        coverUploaded: true,
        publishTrigger,
        publishStatusNote: statusNotes.length > 0 ? statusNotes.join(" ") : undefined,
        postsToday: usageAfter.postsToday,
        remainingToday: usageAfter.remainingToday,
      };

      console.info(
        `[BINANCE-SQUARE-VIDEO-PUBLISHED] job=${job.jobId} id=${postId} trigger=${publishTrigger} duration=${videoTimeSeconds}s chars=${publishedCaption.length}/500 hashtags=${effectiveHashtags.length}`
      );

      this.updateJob(job, {
        status: "completed",
        remoteState: "PUBLISHED",
        progress: 100,
        stageLabel: "Đã đăng Video MP4 + tiêu đề SEO lên Binance Square!",
        result,
      });
    } catch (error: any) {
      const binanceCode = error?.binanceCode;
      if (binanceCode !== undefined) {
        const mapped = mapBinanceSquareErrorCode(binanceCode, error?.message);
        if (String(binanceCode) === "220009") {
          onQuotaLimitReached();
        }
        console.error(
          `[BINANCE-SQUARE-VIDEO-JOB-ERR] job=${job.jobId} binanceCode=${binanceCode}:`,
          mapped.message
        );
        this.updateJob(job, {
          status: "failed",
          remoteState: "FAILED",
          stageLabel: "Đăng Video lên Binance Square không thành công",
          error: mapped.message,
          errorCode: mapped.errorCode,
          errorCategory:
            mapped.status === 401 || mapped.status === 403
              ? "auth"
              : mapped.status === 429
                ? "rate_limit"
                : "api",
          upstreamCode: String(binanceCode),
          httpStatus: mapped.status,
          retryable: mapped.status >= 500 || mapped.status === 429,
        });
      } else {
        const isCancelled = this.cancelledJobs.has(job.jobId) || error?.errorCategory === "cancelled";
        const isAbort = !isCancelled && error?.name === "AbortError";
        const isAmbiguousAfterPublishRequest =
          !isCancelled &&
          job.remoteState === "PUBLISH_REQUESTED" &&
          (Boolean(error?.ambiguousRemoteResult) ||
            isAbort ||
            error?.errorCategory === "timeout" ||
            error?.errorCategory === "network" ||
            error?.errorCategory === "api");

        if (isAmbiguousAfterPublishRequest) {
          const ambMsg =
            "Kết quả xuất bản từ Binance Square chưa được xác nhận do hết thời gian chờ hoặc ngắt kết nối. Không tự động đăng lại để tránh trùng lặp — vui lòng kiểm tra Creator Center trên Binance Square.";
          console.warn(`[BINANCE-SQUARE-VIDEO-UNKNOWN] job=${job.jobId}:`, ambMsg);
          this.updateJob(job, {
            status: "unknown_remote_result",
            remoteState: "UNKNOWN_REMOTE_RESULT",
            stageLabel: "Chưa xác nhận được kết quả đăng từ Binance Square",
            error: ambMsg,
            errorCode: "BINANCE_SQUARE_UNKNOWN_REMOTE_RESULT",
            errorCategory: isAbort ? "timeout" : error?.errorCategory || "network",
            httpStatus: error?.upstreamStatus || (isAbort ? 504 : 502),
            retryable: false,
          });
          return;
        }

        const msg = isCancelled
          ? "Tác vụ đăng Video Binance Square đã được hủy."
          : isAbort
            ? "Quá thời gian chờ tải Video MP4 lên máy chủ Binance Square. Vui lòng thử lại."
            : error?.message || "Không thể đăng Video MP4 lên Binance Square.";
        console.error(`[BINANCE-SQUARE-VIDEO-JOB-ERR] job=${job.jobId}:`, msg);
        this.updateJob(job, {
          status: "failed",
          remoteState: "FAILED",
          stageLabel: isCancelled
            ? "Đã hủy tác vụ đăng Video"
            : "Đăng Video lên Binance Square gặp sự cố",
          error: msg,
          errorCode: isCancelled
            ? "JOB_CANCELLED"
            : error?.errorCode ||
              (isAbort ? "BINANCE_SQUARE_VIDEO_TIMEOUT" : "BINANCE_SQUARE_VIDEO_FAILED"),
          errorCategory: isCancelled
            ? "cancelled"
            : error?.errorCategory || (isAbort ? "timeout" : "network"),
          httpStatus: isCancelled ? 499 : error?.httpStatus || (isAbort ? 504 : 502),
          retryable: !isCancelled,
        });
      }
    } finally {
      if (cleanupVideoPath && videoPath && fs.existsSync(videoPath)) {
        try {
          await fs.promises.unlink(videoPath);
        } catch {}
      }
      if (job.coverTempDir && fs.existsSync(job.coverTempDir)) {
        try {
          await fs.promises.rm(job.coverTempDir, { recursive: true, force: true });
        } catch {}
      }
    }
  }

  getJobStatus(jobId: string): BinanceVideoPublishJobStatus | null {
    const job = this.jobs.get(jobId);
    return job ? this.toPublicStatus(job) : null;
  }

  async waitForJobChange(
    jobId: string,
    sinceUpdatedAt: number,
    waitMs: number
  ): Promise<BinanceVideoPublishJobStatus | null> {
    const current = this.jobs.get(jobId);
    if (!current) return null;

    const clampedWait = Math.min(Math.max(0, waitMs), 4500);
    if (
      clampedWait <= 0 ||
      current.status === "completed" ||
      current.status === "failed" ||
      current.status === "unknown_remote_result" ||
      current.updatedAt > sinceUpdatedAt
    ) {
      return this.toPublicStatus(current);
    }

    await new Promise<void>((resolve) => {
      let timer: NodeJS.Timeout | null = null;
      const done = () => {
        if (timer) clearTimeout(timer);
        const set = this.listeners.get(jobId);
        if (set) {
          set.delete(done);
          if (set.size === 0) this.listeners.delete(jobId);
        }
        resolve();
      };

      let set = this.listeners.get(jobId);
      if (!set) {
        set = new Set();
        this.listeners.set(jobId, set);
      }
      set.add(done);
      timer = setTimeout(done, clampedWait);
    });

    const latest = this.jobs.get(jobId);
    return latest ? this.toPublicStatus(latest) : null;
  }

  cancelJob(jobId: string): boolean {
    const job = this.jobs.get(jobId);
    if (!job) return false;
    this.cancelledJobs.add(jobId);
    const qIdx = this.pendingQueue.indexOf(jobId);
    if (qIdx !== -1) this.pendingQueue.splice(qIdx, 1);
    job.abortController.abort();
    if (
      job.status !== "completed" &&
      job.status !== "failed" &&
      job.status !== "unknown_remote_result"
    ) {
      this.updateJob(job, {
        status: "failed",
        remoteState: "FAILED",
        stageLabel: "Đã hủy tác vụ đăng Video",
        error: "Tác vụ đăng Video Binance Square đã được hủy.",
        errorCode: "JOB_CANCELLED",
        errorCategory: "cancelled",
        httpStatus: 499,
        retryable: false,
      });
    }
    if (job.params.cleanupVideoPath && job.params.videoPath && fs.existsSync(job.params.videoPath)) {
      fs.promises.unlink(job.params.videoPath).catch(() => {});
    }
    if (job.coverTempDir && fs.existsSync(job.coverTempDir)) {
      fs.promises.rm(job.coverTempDir, { recursive: true, force: true }).catch(() => {});
    }
    return true;
  }

  shutdownAllJobs(): void {
    this.shuttingDown = true;
    const queued = this.pendingQueue.splice(0, this.pendingQueue.length);
    for (const qid of queued) {
      this.cancelJob(qid);
    }
    for (const [jobId, job] of this.jobs.entries()) {
      if (
        job.status !== "completed" &&
        job.status !== "failed" &&
        job.status !== "unknown_remote_result"
      ) {
        this.cancelJob(jobId);
      }
    }
  }

  getStats(): {
    activeJobs: number;
    activeWorkers: number;
    queuedJobs: number;
    totalJobs: number;
    maxConcurrentWorkers: number;
    maxQueuedJobs: number;
    shuttingDown: boolean;
  } {
    let activeJobs = 0;
    for (const job of this.jobs.values()) {
      if (
        job.status !== "completed" &&
        job.status !== "failed" &&
        job.status !== "unknown_remote_result"
      ) {
        activeJobs += 1;
      }
    }
    return {
      activeJobs,
      activeWorkers: this.activeWorkers,
      queuedJobs: this.pendingQueue.length,
      totalJobs: this.jobs.size,
      maxConcurrentWorkers: this.maxConcurrentWorkers,
      maxQueuedJobs: this.maxQueuedJobs,
      shuttingDown: this.shuttingDown,
    };
  }

  private pruneExpiredJobs(): void {
    this.expireStaleQueuedJobs();
    const now = Date.now();
    for (const [jobId, job] of this.jobs.entries()) {
      if (
        now - job.updatedAt > JOB_TTL_MS &&
        job.status !== "queued" &&
        job.status !== "uploading_video" &&
        job.status !== "processing_video" &&
        job.status !== "extracting_cover" &&
        job.status !== "publishing_video"
      ) {
        if (job.idempotencyKey && this.idempotencyMap.get(job.idempotencyKey) === jobId) {
          this.idempotencyMap.delete(job.idempotencyKey);
        }
        this.startedJobs.delete(jobId);
        this.jobs.delete(jobId);
      }
    }
  }

  private toPublicStatus(job: InternalBinanceVideoJob): BinanceVideoPublishJobStatus {
    return {
      jobId: job.jobId,
      status: job.status,
      remoteState: job.remoteState,
      progress: job.progress,
      stageLabel: job.stageLabel,
      result: job.result,
      error: job.error,
      errorCode: job.errorCode,
      errorCategory: job.errorCategory,
      upstreamCode: job.upstreamCode,
      httpStatus: job.httpStatus,
      retryable: job.retryable,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    };
  }
}

export const binanceVideoPublishJobManager = new BinanceVideoPublishJobManager();
