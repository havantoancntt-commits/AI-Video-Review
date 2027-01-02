import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";
import { getFfmpegBinary, probeMediaFile } from "./tiktokTranscoder";
import {
  BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
  auditBinanceSquareVideoSafety,
  extractCashtagsAndHashtags,
  isBinanceSquareHashtagLimitError,
  mapBinanceSquareErrorCode,
  repackCaptionForBinanceHashtagLimit,
  selectTop4CryptoHashtags,
  stripMarkdownForBinanceSquare,
} from "../src/binanceSquareEngine";
import { validateSafeExternalHttpsUrl } from "./securityAndModeUtils";

export const BINANCE_SQUARE_OPENAPI_V2_BASE =
  "https://www.binance.com/bapi/composite/v2/public/pgc/openApi";
export const BINANCE_SQUARE_CONTENT_ADD_ENDPOINT =
  "https://www.binance.com/bapi/composite/v1/public/pgc/openApi/content/add";

export type BinanceVideoPublishStage =
  | "queued"
  | "uploading_video"
  | "processing_video"
  | "extracting_cover"
  | "publishing_video"
  | "completed"
  | "failed";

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
  progress: number;
  stageLabel: string;
  result?: BinanceVideoPublishResult;
  error?: string;
  errorCode?: string;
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
  onPublishedQuotaIncrement: () => { postsToday: number; remainingToday: number };
  onQuotaLimitReached: () => void;
}

export interface BinanceVideoPublisherDependencies {
  fetchImpl?: typeof fetch;
  extractCoverFrameImpl?: (videoPath: string, outputCoverPath: string, durationSec: number) => Promise<void>;
  probeDurationImpl?: (videoPath: string) => Promise<number>;
  videoPollMaxAttempts?: number;
  videoPollIntervalMs?: number;
  coverPollMaxAttempts?: number;
  coverPollIntervalMs?: number;
}

const JOB_TTL_MS = 20 * 60 * 1000;

function isTransientHttpStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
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
    fetchImpl?: typeof fetch;
  } = {}
): Promise<any> {
  const {
    timeoutMs = 25000,
    allow504ContentAdd = false,
    retryTransient = false,
    fetchImpl = fetch,
  } = options;

  const maxAttempts = retryTransient ? 2 : 1;
  let lastError: any = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), timeoutMs);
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
      const rawText = await res.text();
      if (allow504ContentAdd && res.status === 504) {
        return { id: null, shareLink: null, publishStatus: "success_without_post_id" };
      }
      if (retryTransient && isTransientHttpStatus(res.status) && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 900 * attempt));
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
        throw err;
      }
      if (!res.ok || !json || String(json.code) !== "000000") {
        const err: any = new Error(
          json?.message || `Binance Square OpenAPI error (${json?.code ?? res.status})`
        );
        err.binanceCode = json?.code ?? res.status;
        err.upstreamStatus = res.status;
        throw err;
      }
      return json.data;
    } catch (err: any) {
      lastError = err;
      if (
        retryTransient &&
        attempt < maxAttempts &&
        err?.binanceCode === undefined &&
        err?.name !== "AbortError"
      ) {
        await new Promise((r) => setTimeout(r, 900 * attempt));
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timerId);
    }
  }

  throw lastError;
}

const MAX_PRESIGNED_UPLOAD_BYTES = 500 * 1024 * 1024;

export async function uploadBinaryToPresignedS3Url(
  presignedUrl: string,
  filePath: string,
  contentType: string,
  fetchImpl: typeof fetch = fetch
): Promise<void> {
  const safeCheck = validateSafeExternalHttpsUrl(presignedUrl, { requireHttps: true });
  if (!safeCheck.valid) {
    throw new Error(
      `Liên kết lưu trữ Binance S3 không hợp lệ hoặc không an toàn (${safeCheck.reason || "invalid URL"}).`
    );
  }
  const fileStat = await fs.promises.stat(filePath);
  if (fileStat.size <= 0 || fileStat.size > MAX_PRESIGNED_UPLOAD_BYTES) {
    throw new Error("Kích thước tệp tải lên Binance S3 không hợp lệ hoặc vượt quá 500MB.");
  }
  const buffer = await fs.promises.readFile(filePath);
  for (let attempt = 1; attempt <= 2; attempt++) {
    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), 120000);
    try {
      const res = await fetchImpl(presignedUrl, {
        method: "PUT",
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(buffer.length),
        },
        body: buffer,
        signal: controller.signal,
      });
      if (res.ok) return;
      if (isTransientHttpStatus(res.status) && attempt < 2) {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      throw new Error(`Tải tệp lên máy chủ lưu trữ Binance S3 thất bại (HTTP ${res.status}).`);
    } catch (err: any) {
      if (attempt < 2 && err?.name !== "AbortError") {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timerId);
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
  } = {}
): Promise<{ imageUrl?: string; status: number }> {
  const { maxAttempts = 36, intervalMs = 2000, fetchImpl = fetch } = options;
  for (let i = 0; i < maxAttempts; i++) {
    const data = await callBinanceSquareOpenApiJson(
      `${BINANCE_SQUARE_OPENAPI_V2_BASE}/image/imageStatus`,
      apiKey,
      { fileTicket },
      {
        timeoutMs: 15000,
        retryTransient: true,
        fetchImpl,
      }
    );
    if (data?.status === 1) return data;
    if (data?.status === 2) {
      throw new Error(
        `Binance Square xử lý media thất bại: ${data?.failedReason || "Định dạng MP4/ảnh bìa chưa tương thích"}`
      );
    }
    if (i < maxAttempts - 1) {
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  }
  throw new Error(
    "Quá thời gian chờ Binance Square xử lý video/ảnh bìa. Vui lòng thử lại."
  );
}

interface InternalBinanceVideoJob extends BinanceVideoPublishJobStatus {
  params: CreateBinanceVideoPublishJobParams;
  coverTempDir: string;
}

export class BinanceVideoPublishJobManager {
  private jobs = new Map<string, InternalBinanceVideoJob>();
  private listeners = new Map<string, Set<() => void>>();
  private cleanupTimer: NodeJS.Timeout | null = null;
  private deps: BinanceVideoPublisherDependencies;

  constructor(deps: BinanceVideoPublisherDependencies = {}) {
    this.deps = deps;
    this.cleanupTimer = setInterval(() => this.pruneExpiredJobs(), 60 * 1000);
    this.cleanupTimer.unref?.();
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

  createJob(params: CreateBinanceVideoPublishJobParams): BinanceVideoPublishJobStatus {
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

    const now = Date.now();
    const jobId = crypto.randomUUID();
    const job: InternalBinanceVideoJob = {
      jobId,
      status: "queued",
      progress: 5,
      stageLabel: "Đã tiếp nhận Video MP4, đang kết nối Binance Square OpenAPI...",
      createdAt: now,
      updatedAt: now,
      params: {
        ...params,
        cleanCaption,
      },
      coverTempDir: "",
    };

    this.jobs.set(jobId, job);
    void this.processJobAsync(job);
    return this.toPublicStatus(job);
  }

  private async processJobAsync(job: InternalBinanceVideoJob): Promise<void> {
    const fetchImpl = this.deps.fetchImpl || fetch;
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
      if (!fs.existsSync(videoPath)) {
        const missingErr: any = new Error("Tệp Video MP4 trên máy chủ không còn tồn tại.");
        missingErr.errorCode = "MISSING_VIDEO_FILE";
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
        progress: 22,
        stageLabel: "Đang tải tệp Video MP4 lên máy chủ lưu trữ Binance Square...",
      });

      const { presignedUrl: videoPresignUrl, fileTicket: videoFileTicket } =
        await callBinanceSquareOpenApiJson(
          `${BINANCE_SQUARE_OPENAPI_V2_BASE}/video/preSign`,
          apiKey,
          { fileName: safeMp4UploadName, size: videoSizeBytes },
          { timeoutMs: 25000, retryTransient: true, fetchImpl }
        );
      if (!videoPresignUrl || !videoFileTicket) {
        throw new Error("Binance Square chưa cấp liên kết preSign cho tệp Video MP4.");
      }

      await uploadBinaryToPresignedS3Url(videoPresignUrl, videoPath, "video/mp4", fetchImpl);

      // Stage 2: Poll Binance video transcode/verification readiness
      this.updateJob(job, {
        status: "processing_video",
        progress: 48,
        stageLabel: "Binance Square đang kiểm tra & xử lý tệp Video MP4...",
      });

      await pollBinanceSquareMediaReady(apiKey, videoFileTicket, {
        maxAttempts: this.deps.videoPollMaxAttempts ?? 36,
        intervalMs: this.deps.videoPollIntervalMs ?? 2000,
        fetchImpl,
      });

      // Stage 3: Extract crisp cover keyframe asynchronously & upload to Binance S3
      this.updateJob(job, {
        status: "extracting_cover",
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
          { timeoutMs: 20000, retryTransient: true, fetchImpl }
        );
      if (!coverPresignUrl || !coverFileTicket) {
        throw new Error("Binance Square chưa cấp liên kết preSign cho ảnh bìa Video.");
      }

      await uploadBinaryToPresignedS3Url(coverPresignUrl, coverPath, "image/png", fetchImpl);
      const coverReady = await pollBinanceSquareMediaReady(apiKey, coverFileTicket, {
        maxAttempts: this.deps.coverPollMaxAttempts ?? 20,
        intervalMs: this.deps.coverPollIntervalMs ?? 1500,
        fetchImpl,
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
          { timeoutMs: 35000, allow504ContentAdd: true, retryTransient: false, fetchImpl }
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

      const publishedCaption = activeAttempt.content;
      const usageAfter = onPublishedQuotaIncrement();
      const postId = publishResult?.id
        ? String(publishResult.id).trim()
        : `pending_${Date.now()}`;
      const postUrl = publishResult?.id
        ? `https://www.binance.com/square/post/${encodeURIComponent(postId)}`
        : "https://www.binance.com/square/creator-center/home";
      const extracted = extractCashtagsAndHashtags(publishedCaption);
      const cleanSeoTitle = seoTitle ? stripMarkdownForBinanceSquare(seoTitle).slice(0, 150) : "";
      const effectiveTitle =
        cleanSeoTitle || publishedCaption.split("\n")[0] || "Crypto Market Video";
      const effectiveHashtags =
        activeAttempt.hashtags.length > 0
          ? activeAttempt.hashtags
          : extracted.hashtags.slice(0, 4);

      const statusNotes = [
        publishResult?.publishStatus === "success_without_post_id"
          ? "Video đã được gửi thành công lên Binance Square và đang chờ cấp liên kết cuối."
          : undefined,
        autoAdjustedHashtagNote,
      ].filter(Boolean);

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
          stageLabel: "Đăng Video lên Binance Square không thành công",
          error: mapped.message,
          errorCode: mapped.errorCode,
          upstreamCode: String(binanceCode),
          httpStatus: mapped.status,
          retryable: mapped.status >= 500 || mapped.status === 429,
        });
      } else {
        const isAbort = error?.name === "AbortError";
        const msg = isAbort
          ? "Quá thời gian chờ tải Video MP4 lên máy chủ Binance Square. Vui lòng thử lại."
          : error?.message || "Không thể đăng Video MP4 lên Binance Square.";
        console.error(`[BINANCE-SQUARE-VIDEO-JOB-ERR] job=${job.jobId}:`, msg);
        this.updateJob(job, {
          status: "failed",
          stageLabel: "Đăng Video lên Binance Square gặp sự cố",
          error: msg,
          errorCode:
            error?.errorCode ||
            (isAbort ? "BINANCE_SQUARE_VIDEO_TIMEOUT" : "BINANCE_SQUARE_VIDEO_FAILED"),
          httpStatus: error?.httpStatus || (isAbort ? 504 : 502),
          retryable: true,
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

  getStats(): { activeJobs: number; totalJobs: number } {
    let activeJobs = 0;
    for (const job of this.jobs.values()) {
      if (job.status !== "completed" && job.status !== "failed") {
        activeJobs += 1;
      }
    }
    return { activeJobs, totalJobs: this.jobs.size };
  }

  private pruneExpiredJobs(): void {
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
        this.jobs.delete(jobId);
      }
    }
  }

  private toPublicStatus(job: InternalBinanceVideoJob): BinanceVideoPublishJobStatus {
    return {
      jobId: job.jobId,
      status: job.status,
      progress: job.progress,
      stageLabel: job.stageLabel,
      result: job.result,
      error: job.error,
      errorCode: job.errorCode,
      upstreamCode: job.upstreamCode,
      httpStatus: job.httpStatus,
      retryable: job.retryable,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    };
  }
}

export const binanceVideoPublishJobManager = new BinanceVideoPublishJobManager();
