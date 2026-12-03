import type { ExportQualityTier, TranscodeJobStatus } from "./types";

export const EXPORT_QUALITY_META: Record<
  ExportQualityTier,
  { label: string; bitrateBps: number; mbpsLabel: string; description: string }
> = {
  standard: {
    label: "Standard",
    bitrateBps: 8_000_000,
    mbpsLabel: "8 Mbps",
    description: "Tối ưu dung lượng nhẹ, tải nhanh trên mạng di động (1080×1920 @ 30fps)",
  },
  high: {
    label: "High Quality",
    bitrateBps: 10_000_000,
    mbpsLabel: "10 Mbps",
    description: "Khuyên dùng cho TikTok & Reels: sắc nét chữ phụ đề, cân bằng dung lượng",
  },
  premium: {
    label: "Premium",
    bitrateBps: 12_000_000,
    mbpsLabel: "12 Mbps",
    description: "Độ chi tiết tối đa cho sản phẩm cao cấp chuẩn 1080×1920 @ 30fps CFR",
  },
};

export interface SelectedRecorderProfile {
  mimeType: string;
  isNativeMp4: boolean;
  needsServerTranscode: boolean;
  isAndroid: boolean;
}

/**
 * Priority 1: Probe browser MediaRecorder.isTypeSupported for H.264/AAC MP4.
 * Priority 2: On Android (or browsers without H.264/AAC MP4), capture temporary WebM VP8/VP9+Opus
 * and ALWAYS route through the backend FFmpeg transcode/validation worker before final TikTok download.
 */
export function selectOptimalRecorderCodec(
  userAgent: string = typeof navigator !== "undefined" ? navigator.userAgent : "",
  isTypeSupportedFn: (mime: string) => boolean = (m) =>
    typeof MediaRecorder !== "undefined" && typeof MediaRecorder.isTypeSupported === "function"
      ? MediaRecorder.isTypeSupported(m)
      : false
): SelectedRecorderProfile {
  const isAndroid = /Android/i.test(userAgent);

  const mp4Candidates = [
    'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
    'video/mp4;codecs="avc1.4D401E,mp4a.40.2"',
    'video/mp4;codecs="avc1.640028,mp4a.40.2"',
    "video/mp4;codecs=avc1,mp4a.40.2",
    "video/mp4;codecs=h264,aac",
  ];

  const webmCandidates = [
    "video/webm;codecs=vp8,opus",
    "video/webm;codecs=vp9,opus",
    "video/webm",
  ];

  // Priority 1: Check native MP4 H.264 + AAC support first
  // Note: On Android Chrome, hardware WebM VP8/Opus is reliable while MediaRecorder MP4 often lacks faststart or crashes;
  // still check strict H.264+AAC support, and ALWAYS normalize via server FFmpeg for 100% TikTok CFR + faststart compliance.
  if (!isAndroid) {
    for (const mime of mp4Candidates) {
      if (isTypeSupportedFn(mime)) {
        return {
          mimeType: mime,
          isNativeMp4: true,
          needsServerTranscode: true, // Always run FFmpeg/FFprobe faststart + CFR + AAC-LC 48kHz verification
          isAndroid,
        };
      }
    }
  }

  // Priority 2: WebM VP8/VP9 + Opus temporary capture -> mandatory server FFmpeg MP4 H.264/AAC transcoding
  for (const mime of webmCandidates) {
    if (isTypeSupportedFn(mime)) {
      return {
        mimeType: mime,
        isNativeMp4: false,
        needsServerTranscode: true,
        isAndroid,
      };
    }
  }

  // Fallback MP4 check even on Android if WebM wasn't listed
  for (const mime of mp4Candidates) {
    if (isTypeSupportedFn(mime)) {
      return {
        mimeType: mime,
        isNativeMp4: true,
        needsServerTranscode: true,
        isAndroid,
      };
    }
  }

  return {
    mimeType: "",
    isNativeMp4: false,
    needsServerTranscode: true,
    isAndroid,
  };
}

export function getTikTokExportBitrateBps(tier: ExportQualityTier): number {
  return (EXPORT_QUALITY_META[tier] || EXPORT_QUALITY_META.high).bitrateBps;
}

/**
 * When MediaRecorder captures temporary WebM VP8/VP9 before server FFmpeg transcode to H.264,
 * capping intermediate bitrate to <= 6.5 Mbps cuts upload payload & client CPU by ~40%
 * while final FFmpeg MP4 still encodes at the full 8/10/12 Mbps tier bitrate.
 */
export function getRecommendedCaptureBitrateBps(tier: ExportQualityTier, isNativeMp4: boolean): number {
  const target = getTikTokExportBitrateBps(tier);
  return isNativeMp4 ? target : Math.min(target, 6_500_000);
}

/**
 * Compute target canvas resolution for TikTok Export Engine.
 * Default TikTok 9:16 output is strict 1080x1920 (even dimensions).
 */
export function computeTikTokCanvasDimensions(preset: "1080p" | "720p" | "4k" = "1080p"): {
  width: number;
  height: number;
} {
  if (preset === "720p") {
    return { width: 720, height: 1280 };
  }
  return { width: 1080, height: 1920 };
}

export const SINGLE_UPLOAD_SAFE_MAX_BYTES = 18 * 1024 * 1024; // 18 MB single-request fast path (safely below Cloud Run 32MB ceiling)
export const DEFAULT_UPLOAD_CHUNK_BYTES = 8 * 1024 * 1024; // 8 MB per binary chunk (~50% fewer HTTP requests)
export const DEFAULT_UPLOAD_CONCURRENCY = 2; // 2 concurrent chunk uploads (fast throughput without tripping upstream HTTP 429 burst limiters)

export interface UploadChunkSlice {
  index: number;
  start: number;
  end: number;
  size: number;
}

export function computeUploadChunkPlan(
  totalBytes: number,
  chunkSizeBytes: number = DEFAULT_UPLOAD_CHUNK_BYTES
): UploadChunkSlice[] {
  if (totalBytes <= 0 || chunkSizeBytes <= 0) return [];
  const totalChunks = Math.ceil(totalBytes / chunkSizeBytes);
  const slices: UploadChunkSlice[] = [];
  for (let i = 0; i < totalChunks; i++) {
    const start = i * chunkSizeBytes;
    const end = Math.min(totalBytes, start + chunkSizeBytes);
    slices.push({
      index: i,
      start,
      end,
      size: end - start,
    });
  }
  return slices;
}

export function isWarmupOrHtmlPayload(
  contentType: string | null | undefined,
  bodyText: string | null | undefined
): boolean {
  const ct = String(contentType || "").toLowerCase();
  const trimmed = String(bodyText || "").trimStart().toLowerCase();
  if (ct.includes("text/html")) return true;
  if (
    trimmed.startsWith("<!doctype") ||
    trimmed.startsWith("<html") ||
    trimmed.startsWith("<head") ||
    trimmed.startsWith("<body") ||
    trimmed.includes("please wait while your application starts")
  ) {
    return true;
  }
  return false;
}

async function waitWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    throw new Error("Quá trình xuất video đã bị hủy.");
  }
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error("Quá trình xuất video đã bị hủy."));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function ensureBackendAwake(signal?: AbortSignal, maxAttempts: number = 5): Promise<void> {
  const backoffMs = [1200, 2200, 3500, 5000];
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (signal?.aborted) {
      throw new Error("Quá trình xuất video đã bị hủy.");
    }
    try {
      const res = await fetch(`/api/health?_t=${Date.now()}`, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        signal,
      });
      const text = await res.text();
      const ct = res.headers.get("content-type");
      if (res.ok && !isWarmupOrHtmlPayload(ct, text)) {
        const parsed = JSON.parse(text);
        if (parsed && parsed.status === "ok") {
          return;
        }
      }
    } catch (err: any) {
      if (signal?.aborted || err?.name === "AbortError") {
        throw new Error("Quá trình xuất video đã bị hủy.");
      }
    }
    if (attempt < maxAttempts) {
      await waitWithAbort(backoffMs[attempt - 1] || 4000, signal);
    }
  }
}

export function safeParseXhrError(
  xhr: Pick<XMLHttpRequest, "status" | "responseText" | "getResponseHeader">,
  fallbackPrefix: string
): { status: number; message: string; isPayloadTooLarge: boolean; isWarmupHtml: boolean; isRetryable: boolean } {
  const status = xhr.status || 0;
  const contentType = typeof xhr.getResponseHeader === "function" ? xhr.getResponseHeader("content-type") : "";
  const isWarmupHtml = isWarmupOrHtmlPayload(contentType, xhr.responseText);
  let parsedError = "";
  if (!isWarmupHtml) {
    try {
      const data = JSON.parse(xhr.responseText || "{}");
      if (data && typeof data.error === "string" && data.error.trim()) {
        parsedError = data.error.trim();
      }
    } catch {
      // Upstream ingress/proxy may return non-JSON text on 413/502/504
    }
  }
  if (!parsedError) {
    if (status === 413) {
      parsedError = "Kích thước gói tải lên vượt quá giới hạn máy chủ trung gian (HTTP 413).";
    } else if (isWarmupHtml) {
      parsedError = `Máy chủ xem trước đang khởi động hoặc trả về trang HTML trung gian (HTTP ${status || 200}).`;
    } else {
      parsedError = `${fallbackPrefix} (HTTP ${status})`;
    }
  }
  const isRetryable =
    isWarmupHtml ||
    status === 0 ||
    status === 429 ||
    status >= 500 ||
    (status >= 200 && status < 300);
  return {
    status,
    message: parsedError,
    isPayloadTooLarge: status === 413,
    isWarmupHtml,
    isRetryable,
  };
}

async function uploadSingleMultipart(params: {
  blob: Blob;
  sourceExt: string;
  fileName: string;
  qualityTier: ExportQualityTier;
  expectedDurationSec?: number;
  signal?: AbortSignal;
  onUploadProgress?: (pct: number) => void;
}): Promise<{ jobId: string; status: TranscodeJobStatus }> {
  const { blob, sourceExt, fileName, qualityTier, expectedDurationSec, signal, onUploadProgress } = params;
  const formData = new FormData();
  const uploadName = `${fileName.replace(/\.[^.]+$/, "")}.${sourceExt}`;
  formData.append("video", blob, uploadName);
  formData.append("qualityTier", qualityTier);
  formData.append("baseFileName", fileName);
  if (expectedDurationSec && isFinite(expectedDurationSec) && expectedDurationSec > 0) {
    formData.append("expectedDurationSec", String(Number(expectedDurationSec.toFixed(2))));
  }

  return new Promise<{ jobId: string; status: TranscodeJobStatus }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/transcode/tiktok?_t=${Date.now()}`, true);
    xhr.withCredentials = true;
    xhr.setRequestHeader("Accept", "application/json");
    xhr.setRequestHeader("X-Requested-With", "XMLHttpRequest");

    const onAbort = () => {
      xhr.abort();
      reject(new Error("Quá trình xuất video đã bị hủy."));
    };

    if (signal) {
      if (signal.aborted) {
        return reject(new Error("Quá trình xuất video đã bị hủy."));
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        onUploadProgress?.(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
      }
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      const ct = xhr.getResponseHeader("content-type");
      if (xhr.status >= 200 && xhr.status < 300 && !isWarmupOrHtmlPayload(ct, xhr.responseText)) {
        try {
          const data = JSON.parse(xhr.responseText || "{}");
          if (data && data.jobId) {
            return resolve({ jobId: data.jobId, status: data });
          }
        } catch {}
      }
      const errInfo = safeParseXhrError(xhr, "Upload chuyển mã thất bại");
      const err: any = new Error(errInfo.message);
      err.httpStatus = errInfo.status;
      err.isWarmupHtml = errInfo.isWarmupHtml;
      err.isRetryable = errInfo.isRetryable;
      reject(err);
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      const err: any = new Error("Lỗi kết nối mạng khi tải video lên bộ chuyển mã TikTok MP4.");
      err.retryable = true;
      reject(err);
    };
    xhr.ontimeout = () => {
      signal?.removeEventListener("abort", onAbort);
      const err: any = new Error("Hết thời gian tải video lên máy chủ chuyển mã.");
      err.retryable = true;
      reject(err);
    };
    xhr.send(formData);
  });
}

function sendSingleBinaryChunk(params: {
  uploadId: string;
  chunkIndex: number;
  chunkBlob: Blob;
  signal?: AbortSignal;
  onChunkBytesProgress: (loadedBytes: number) => void;
}): Promise<void> {
  const { uploadId, chunkIndex, chunkBlob, signal, onChunkBytesProgress } = params;
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/transcode/upload/chunk/${encodeURIComponent(uploadId)}/${chunkIndex}?_t=${Date.now()}`, true);
    xhr.withCredentials = true;
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.setRequestHeader("Accept", "application/json");
    xhr.setRequestHeader("X-Requested-With", "XMLHttpRequest");

    const onAbort = () => {
      xhr.abort();
      reject(new Error("Quá trình xuất video đã bị hủy."));
    };

    if (signal) {
      if (signal.aborted) {
        return reject(new Error("Quá trình xuất video đã bị hủy."));
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        onChunkBytesProgress(Math.min(chunkBlob.size, evt.loaded));
      }
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      const ct = xhr.getResponseHeader("content-type");
      if (xhr.status >= 200 && xhr.status < 300 && !isWarmupOrHtmlPayload(ct, xhr.responseText)) {
        try {
          const data = JSON.parse(xhr.responseText || "{}");
          if (data && data.uploadId && typeof data.receivedCount === "number") {
            onChunkBytesProgress(chunkBlob.size);
            return resolve();
          }
        } catch {}
      }
      const errInfo = safeParseXhrError(xhr, `Tải phân đoạn ${chunkIndex + 1} thất bại`);
      const err: any = new Error(errInfo.message);
      err.httpStatus = errInfo.status;
      err.isWarmupHtml = errInfo.isWarmupHtml;
      err.retryable = errInfo.isRetryable;
      reject(err);
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      const err: any = new Error(`Lỗi mạng khi tải phân đoạn ${chunkIndex + 1}.`);
      err.retryable = true;
      reject(err);
    };
    xhr.ontimeout = () => {
      signal?.removeEventListener("abort", onAbort);
      const err: any = new Error(`Hết thời gian tải phân đoạn ${chunkIndex + 1}.`);
      err.retryable = true;
      reject(err);
    };
    xhr.send(chunkBlob);
  });
}

async function uploadChunkedStreaming(params: {
  blob: Blob;
  sourceExt: string;
  fileName: string;
  qualityTier: ExportQualityTier;
  expectedDurationSec?: number;
  chunkSizeBytes?: number;
  signal?: AbortSignal;
  onUploadProgress?: (pct: number) => void;
}): Promise<{ jobId: string; status: TranscodeJobStatus }> {
  const {
    blob,
    sourceExt,
    fileName,
    qualityTier,
    expectedDurationSec,
    chunkSizeBytes = DEFAULT_UPLOAD_CHUNK_BYTES,
    signal,
    onUploadProgress,
  } = params;

  const slices = computeUploadChunkPlan(blob.size, chunkSizeBytes);
  if (slices.length === 0) {
    throw new Error("Tệp video rỗng, không thể tải lên bộ chuyển mã.");
  }

  let initData: any = {};
  let initStatus = 0;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const initRes = await fetch(`/api/transcode/upload/init?_t=${Date.now()}`, {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        signal,
        body: JSON.stringify({
          sourceExt,
          qualityTier,
          baseFileName: fileName,
          expectedDurationSec:
            expectedDurationSec && isFinite(expectedDurationSec) && expectedDurationSec > 0
              ? Number(expectedDurationSec.toFixed(2))
              : undefined,
          totalSize: blob.size,
          totalChunks: slices.length,
        }),
      });
      initStatus = initRes.status;
      const initText = await initRes.text();
      const initCt = initRes.headers.get("content-type");
      const isWarmup = isWarmupOrHtmlPayload(initCt, initText);
      initData = !isWarmup ? (() => { try { return JSON.parse(initText || "{}"); } catch { return {}; } })() : {};
      if (initRes.ok && !isWarmup && initData.uploadId) {
        break;
      }
      const retryableInit = isWarmup || initRes.status === 429 || initRes.status >= 500 || (initRes.ok && !initData.uploadId);
      if (retryableInit && attempt < 5) {
        await ensureBackendAwake(signal, 3);
        await waitWithAbort(1500 * attempt, signal);
        continue;
      }
      throw new Error(initData.error || `Không thể khởi tạo phiên tải lên phân đoạn (HTTP ${initRes.status})`);
    } catch (initErr: any) {
      if (signal?.aborted || attempt >= 5) {
        throw initErr;
      }
      await waitWithAbort(1500 * attempt, signal);
    }
  }
  if (!initData?.uploadId) {
    throw new Error(initData?.error || `Không thể khởi tạo phiên tải lên phân đoạn (HTTP ${initStatus})`);
  }

  const uploadId: string = initData.uploadId;
  const chunkLoaded = new Array<number>(slices.length).fill(0);
  let maxReportedPct = 0;

  const reportAggregateProgress = () => {
    const totalLoaded = chunkLoaded.reduce((acc, v) => acc + v, 0);
    const pct = Math.min(99, Math.round((totalLoaded / blob.size) * 100));
    if (pct > maxReportedPct) {
      maxReportedPct = pct;
      onUploadProgress?.(pct);
    }
  };

  try {
    let cursor = 0;
    const concurrency = Math.min(DEFAULT_UPLOAD_CONCURRENCY, slices.length);

    const runWorker = async () => {
      while (true) {
        if (signal?.aborted) {
          throw new Error("Quá trình xuất video đã bị hủy.");
        }
        const sliceIdx = cursor++;
        if (sliceIdx >= slices.length) break;

        const slice = slices[sliceIdx];
        const chunkBlob = blob.slice(slice.start, slice.end, blob.type || "application/octet-stream");
        let chunkDone = false;
        let lastChunkErr: any = null;

        for (let attempt = 1; attempt <= 4; attempt++) {
          try {
            chunkLoaded[sliceIdx] = 0;
            await sendSingleBinaryChunk({
              uploadId,
              chunkIndex: slice.index,
              chunkBlob,
              signal,
              onChunkBytesProgress: (loadedBytes) => {
                chunkLoaded[sliceIdx] = loadedBytes;
                reportAggregateProgress();
              },
            });
            chunkDone = true;
            break;
          } catch (err: any) {
            lastChunkErr = err;
            if (signal?.aborted || err?.httpStatus === 413 || err?.httpStatus === 404 || err?.httpStatus === 400) {
              throw err;
            }
            if (attempt < 4) {
              const waitMs = err?.httpStatus === 429 ? 3000 * attempt : 750 * attempt;
              await new Promise((r) => setTimeout(r, waitMs));
            }
          }
        }

        if (!chunkDone) {
          throw lastChunkErr || new Error(`Không thể tải phân đoạn ${slice.index + 1}/${slices.length}.`);
        }
        chunkLoaded[sliceIdx] = slice.size;
        reportAggregateProgress();
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => runWorker()));

    let completeData: any = {};
    let completeStatus = 0;
    for (let attempt = 1; attempt <= 4; attempt++) {
      const completeRes = await fetch(`/api/transcode/upload/complete/${encodeURIComponent(uploadId)}?_t=${Date.now()}`, {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Accept": "application/json" },
        signal,
      });
      completeStatus = completeRes.status;
      const completeText = await completeRes.text();
      const completeCt = completeRes.headers.get("content-type");
      const isWarmup = isWarmupOrHtmlPayload(completeCt, completeText);
      completeData = !isWarmup ? (() => { try { return JSON.parse(completeText || "{}"); } catch { return {}; } })() : {};
      if (completeRes.ok && !isWarmup && completeData.jobId) {
        break;
      }
      const retryableComplete = isWarmup || completeRes.status === 429 || completeRes.status >= 500 || (completeRes.ok && !completeData.jobId);
      if (retryableComplete && attempt < 4) {
        await ensureBackendAwake(signal, 3);
        await waitWithAbort(1500 * attempt, signal);
        continue;
      }
      throw new Error(completeData.error || `Không thể hoàn tất ghép video chuyển mã (HTTP ${completeRes.status})`);
    }
    if (!completeData?.jobId) {
      throw new Error(completeData?.error || `Không thể hoàn tất ghép video chuyển mã (HTTP ${completeStatus})`);
    }

    onUploadProgress?.(100);
    return { jobId: completeData.jobId, status: completeData };
  } catch (err) {
    fetch(`/api/transcode/upload/${encodeURIComponent(uploadId)}`, { method: "DELETE" }).catch(() => {});
    throw err;
  }
}

export async function uploadAndTranscodeToTikTokMp4(params: {
  blob: Blob;
  sourceExt: string;
  fileName: string;
  qualityTier: ExportQualityTier;
  expectedDurationSec?: number;
  signal?: AbortSignal;
  onUploadProgress?: (pct: number) => void;
  onTranscodeStatus?: (status: TranscodeJobStatus) => void;
}): Promise<TranscodeJobStatus> {
  const {
    blob,
    sourceExt,
    fileName,
    qualityTier,
    expectedDurationSec,
    signal,
    onUploadProgress,
    onTranscodeStatus,
  } = params;

  await ensureBackendAwake(signal);

  let createdJob: { jobId: string; status: TranscodeJobStatus };

  // Route videos > 18MB straight through disk-backed chunked streaming to respect Cloud Run's 32MB HTTP request ceiling.
  // For <= 18MB, retry once on transient warmup/network glitch, and fail over automatically to 2MB binary chunked
  // streaming if any ingress proxy blocks multipart bodies with HTTP 413, HTTP 200 HTML, or 5xx.
  if (blob.size <= SINGLE_UPLOAD_SAFE_MAX_BYTES) {
    let singleErr: any = null;
    let uploadedViaSingle = false;

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        createdJob = await uploadSingleMultipart({
          blob,
          sourceExt,
          fileName,
          qualityTier,
          expectedDurationSec,
          signal,
          onUploadProgress,
        });
        uploadedViaSingle = true;
        break;
      } catch (err: any) {
        singleErr = err;
        if (signal?.aborted) {
          throw err;
        }
        if (err?.httpStatus === 413) {
          break;
        }
        if ((err?.isWarmupHtml || err?.isRetryable || err?.retryable) && attempt < 2) {
          await ensureBackendAwake(signal, 4);
          await waitWithAbort(1200, signal);
          continue;
        }
        break;
      }
    }

    if (!uploadedViaSingle) {
      const canFailoverToChunked =
        singleErr?.httpStatus === 413 ||
        singleErr?.isWarmupHtml ||
        singleErr?.isRetryable ||
        singleErr?.retryable ||
        (singleErr?.httpStatus >= 200 && singleErr?.httpStatus < 300) ||
        (singleErr?.httpStatus >= 500);

      if (canFailoverToChunked) {
        await ensureBackendAwake(signal, 3);
        createdJob = await uploadChunkedStreaming({
          blob,
          sourceExt,
          fileName,
          qualityTier,
          expectedDurationSec,
          chunkSizeBytes: 2 * 1024 * 1024,
          signal,
          onUploadProgress,
        });
      } else {
        throw singleErr;
      }
    }
  } else {
    try {
      createdJob = await uploadChunkedStreaming({
        blob,
        sourceExt,
        fileName,
        qualityTier,
        expectedDurationSec,
        chunkSizeBytes: DEFAULT_UPLOAD_CHUNK_BYTES,
        signal,
        onUploadProgress,
      });
    } catch (err: any) {
      // Defensive: if an extra-strict proxy rejects 8MB chunks with 413/warmup, step down to 1.5MB chunks automatically
      if (err?.httpStatus === 413 || err?.isWarmupHtml) {
        await ensureBackendAwake(signal, 3);
        createdJob = await uploadChunkedStreaming({
          blob,
          sourceExt,
          fileName,
          qualityTier,
          expectedDurationSec,
          chunkSizeBytes: Math.floor(1.5 * 1024 * 1024),
          signal,
          onUploadProgress,
        });
      } else {
        throw err;
      }
    }
  }

  onTranscodeStatus?.(createdJob.status);

  // 2. Adaptive low-frequency fast-GET status polling (2800ms -> ~21 req/min) with cache-buster + per-request timeout + 429 cooldown
  // Eliminates both upstream HTTP 429 bursts (from chunk uploads + fast polling) AND stalled long-poll sockets on mobile Chrome.
  const jobId = createdJob.jobId;
  const maxPollDurationMs = 8 * 60 * 1000;
  const startedAt = Date.now();
  const estimatedTranscodeMs = Math.max(15000, (expectedDurationSec || 25) * 1250);
  let pollIteration = 0;
  let consecutiveTransientErrors = 0;
  let inRateLimitCooldown = false;
  let lastServerJob: TranscodeJobStatus = createdJob.status;
  let lastVisualProgress = createdJob.status.progress || 5;

  // Gentle continuity ticker so progress stays visually alive between 2.8s polls or during a brief proxy 429 cooldown
  // (Strictly capped at 86% during transcoding and 96% during validating — completion ONLY triggers on real server verification)
  const heartbeatTimer = setInterval(() => {
    if (signal?.aborted) return;
    if (lastServerJob.status === "completed" || lastServerJob.status === "failed") return;
    const elapsedMs = Date.now() - startedAt;
    const timePct = Math.round((elapsedMs / estimatedTranscodeMs) * 76) + 10;
    const phaseCap = lastServerJob.status === "validating" ? 96 : 86;
    const softCap = Math.min(phaseCap, Math.max(lastServerJob.progress + 10, timePct));
    if (lastVisualProgress < softCap) {
      lastVisualProgress = Math.min(softCap, lastVisualProgress + 1);
      onTranscodeStatus?.({
        ...lastServerJob,
        progress: lastVisualProgress,
        stageLabel: inRateLimitCooldown
          ? `Máy chủ đang chuyển mã H.264/AAC (đồng bộ lại nhịp kết nối...)`
          : lastServerJob.stageLabel,
      });
    } else if (inRateLimitCooldown) {
      onTranscodeStatus?.({
        ...lastServerJob,
        progress: lastVisualProgress,
        stageLabel: `Máy chủ đang chuyển mã H.264/AAC (đang chờ nhịp Proxy...)`,
      });
    }
  }, 1500);

  try {
    while (Date.now() - startedAt < maxPollDurationMs) {
      if (signal?.aborted) {
        fetch(`/api/transcode/job/${encodeURIComponent(jobId)}`, { method: "DELETE" }).catch(() => {});
        throw new Error("Quá trình chuyển mã TikTok MP4 đã bị hủy.");
      }

      const baseDelayMs =
        pollIteration === 0
          ? 900
          : lastServerJob.progress >= 85
            ? 1800
            : 2800;
      await new Promise((r) => setTimeout(r, baseDelayMs));
      pollIteration++;

      if (signal?.aborted) {
        fetch(`/api/transcode/job/${encodeURIComponent(jobId)}`, { method: "DELETE" }).catch(() => {});
        throw new Error("Quá trình chuyển mã TikTok MP4 đã bị hủy.");
      }

      const perReqCtrl = new AbortController();
      let reqTimedOut = false;
      const reqTimer = setTimeout(() => {
        reqTimedOut = true;
        perReqCtrl.abort();
      }, 9000);
      const onOuterAbort = () => perReqCtrl.abort();
      signal?.addEventListener("abort", onOuterAbort, { once: true });

      let res: Response;
      try {
        res = await fetch(`/api/transcode/status/${encodeURIComponent(jobId)}?_t=${Date.now()}`, {
          signal: perReqCtrl.signal,
          cache: "no-store",
        });
      } catch (netErr: any) {
        clearTimeout(reqTimer);
        signal?.removeEventListener("abort", onOuterAbort);
        if (signal?.aborted && !reqTimedOut) {
          throw new Error("Quá trình chuyển mã TikTok MP4 đã bị hủy.");
        }
        consecutiveTransientErrors++;
        inRateLimitCooldown = true;
        if (consecutiveTransientErrors > 24) {
          throw new Error(netErr?.message || "Mất kết nối mạng khi kiểm tra trạng thái chuyển mã TikTok MP4.");
        }
        await new Promise((r) => setTimeout(r, Math.min(8000, 1800 + consecutiveTransientErrors * 800)));
        continue;
      }

      clearTimeout(reqTimer);
      signal?.removeEventListener("abort", onOuterAbort);

      const resText = await res.text();
      const resCt = res.headers.get("content-type");
      const isWarmup = isWarmupOrHtmlPayload(resCt, resText);

      if (!res.ok || isWarmup) {
        const errJson = !isWarmup ? (() => { try { return JSON.parse(resText || "{}"); } catch { return {}; } })() : {};
        if (!isWarmup && res.status === 404) {
          throw new Error(
            "Phiên chuyển mã trên máy chủ không còn tồn tại (có thể máy chủ vừa khởi động lại). Vui lòng bấm Xuất Video lại."
          );
        }
        const isRetryableHttp = isWarmup || res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504;
        if (isRetryableHttp && consecutiveTransientErrors < 24) {
          consecutiveTransientErrors++;
          inRateLimitCooldown = true;
          const retryAfterHeader = parseInt(res.headers.get("Retry-After") || "", 10);
          const retrySec = Number(errJson?.retryAfterSec || retryAfterHeader || 0);
          const backoffMs =
            isFinite(retrySec) && retrySec > 0
              ? Math.min(Math.max(retrySec * 1000, 3000), 12000)
              : Math.min(12000, 4000 + consecutiveTransientErrors * 1500);
          await waitWithAbort(backoffMs, signal);
          continue;
        }
        throw new Error(errJson.error || `Không kiểm tra được trạng thái chuyển mã (HTTP ${res.status})`);
      }

      consecutiveTransientErrors = 0;
      inRateLimitCooldown = false;
      let job: TranscodeJobStatus;
      try {
        job = JSON.parse(resText) as TranscodeJobStatus;
      } catch {
        consecutiveTransientErrors++;
        inRateLimitCooldown = true;
        if (consecutiveTransientErrors < 24) {
          await waitWithAbort(3000, signal);
          continue;
        }
        throw new Error("Phản hồi trạng thái chuyển mã không đúng định dạng JSON.");
      }
      lastServerJob = job;
      lastVisualProgress = Math.max(lastVisualProgress, job.progress);
      onTranscodeStatus?.({
        ...job,
        progress: job.status === "completed" ? 100 : Math.max(job.progress, lastVisualProgress),
      });

      if (job.status === "completed") {
        if (!job.validation?.valid || !job.downloadUrl) {
          throw new Error(
            `Video đầu ra chưa vượt qua kiểm định TikTok: ${job.validation?.errors?.join("; ") || "Thiếu kiểm định"}`
          );
        }
        return job;
      }

      if (job.status === "failed") {
        throw new Error(job.error || "Bộ chuyển mã FFmpeg không thể tạo tệp MP4 hợp lệ.");
      }
    }

    throw new Error("Quá trình chuyển mã video MP4 vượt quá thời gian chờ tối đa.");
  } finally {
    clearInterval(heartbeatTimer);
  }
}

export function sanitizeMp4FileName(rawName?: string): string {
  const withoutExt = String(rawName || "tiktok_review")
    .trim()
    .replace(/\.mp4$/i, "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[_.-]+|[_.-]+$/g, "")
    .slice(0, 64);
  const safeBase = withoutExt || "tiktok_review";
  return safeBase.endsWith("_tiktok") ? `${safeBase}.mp4` : `${safeBase}_tiktok.mp4`;
}

export interface Mp4BinaryCheckResult {
  valid: boolean;
  reason?: string;
  majorBrand?: string;
  hasMoov?: boolean;
  hasMdat?: boolean;
  fastStart?: boolean;
  boxOrder: string[];
}

export function verifyMp4BinaryBuffer(bytes: Uint8Array): Mp4BinaryCheckResult {
  if (!bytes || bytes.byteLength < 1024) {
    return {
      valid: false,
      reason: `Tệp tải về quá nhỏ (${bytes?.byteLength || 0} bytes), không phải video MP4 hợp lệ.`,
      boxOrder: [],
    };
  }

  // Reject HTML / JSON / plain-text responses masquerading as MP4
  const probeAscii = String.fromCharCode(...bytes.slice(0, Math.min(32, bytes.byteLength))).trimStart().toLowerCase();
  if (probeAscii.startsWith("<!doctype") || probeAscii.startsWith("<html") || probeAscii.startsWith("{")) {
    return {
      valid: false,
      reason: "Máy chủ hoặc bộ lọc mạng trả về trang HTML/JSON thay vì dữ liệu video MP4 nhị phân.",
      boxOrder: [],
    };
  }

  // Reject WebM / Matroska EBML header (0x1A 0x45 0xDF 0xA3)
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return {
      valid: false,
      reason: "Dữ liệu tệp vẫn là luồng tạm WebM thay vì chuẩn container MP4 (ftyp).",
      boxOrder: [],
    };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const boxOrder: string[] = [];
  let isFtypFirst = false;
  let majorBrand = "";
  let moovIndex = -1;
  let mdatIndex = -1;
  let offset = 0;

  while (offset + 8 <= bytes.byteLength && boxOrder.length < 64) {
    const size32 = view.getUint32(offset, false);
    const boxType = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7]
    );

    let boxSize = size32;
    if (size32 === 1) {
      if (offset + 16 > bytes.byteLength) break;
      const hi = view.getUint32(offset + 8, false);
      const lo = view.getUint32(offset + 12, false);
      boxSize = hi * 4294967296 + lo;
    } else if (size32 === 0) {
      boxSize = bytes.byteLength - offset;
    }

    if (boxSize < 8 || offset + boxSize > bytes.byteLength) {
      // Truncated box at tail check; still record valid leading header boxes if present
      if (boxOrder.length === 0) {
        return {
          valid: false,
          reason: "Cấu trúc header box MP4 bị lỗi hoặc bị cắt cụt.",
          boxOrder,
        };
      }
      break;
    }

    if (boxOrder.length === 0 && boxType === "ftyp") {
      isFtypFirst = true;
      if (boxSize >= 12) {
        majorBrand = String.fromCharCode(
          bytes[offset + 8],
          bytes[offset + 9],
          bytes[offset + 10],
          bytes[offset + 11]
        );
      }
    }

    boxOrder.push(boxType);
    if (boxType === "moov" && moovIndex === -1) moovIndex = boxOrder.length - 1;
    if (boxType === "mdat" && mdatIndex === -1) mdatIndex = boxOrder.length - 1;

    offset += boxSize;
  }

  if (!isFtypFirst) {
    return {
      valid: false,
      reason: "Tệp thiếu chữ ký chuẩn ISO BMFF 'ftyp' ở đầu tệp MP4.",
      boxOrder,
    };
  }

  if (moovIndex === -1) {
    return {
      valid: false,
      reason: "Tệp MP4 thiếu hộp siêu dữ liệu 'moov' nên điện thoại không thể đọc.",
      majorBrand,
      hasMoov: false,
      hasMdat: mdatIndex !== -1,
      boxOrder,
    };
  }

  return {
    valid: true,
    majorBrand: majorBrand || "mp42",
    hasMoov: true,
    hasMdat: mdatIndex !== -1,
    fastStart: mdatIndex === -1 || moovIndex < mdatIndex,
    boxOrder,
  };
}

export const DEFAULT_DOWNLOAD_CHUNK_BYTES = 6 * 1024 * 1024; // 6 MB per slice -> safely below Cloud Run 32MB ceiling

async function fetchDownloadSliceWithRetry(params: {
  baseUrl: string;
  offset: number;
  length: number;
  signal?: AbortSignal;
}): Promise<{ data: Uint8Array; totalBytes: number | null }> {
  const { baseUrl, offset, signal } = params;
  let activeLength = params.length;
  const maxAttempts = 4;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (signal?.aborted) {
      throw new Error("Quá trình tải tệp MP4 đã bị hủy.");
    }

    const sep = baseUrl.includes("?") ? "&" : "?";
    const url = `${baseUrl}${sep}offset=${offset}&length=${activeLength}&_dl=1&_t=${Date.now()}`;

    try {
      const res = await fetch(url, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        signal,
      });

      const contentType = (res.headers.get("content-type") || "").toLowerCase();
      if (!res.ok) {
        let errMsg = `Không tải được tệp MP4 từ máy chủ (HTTP ${res.status}).`;
        if (contentType.includes("application/json")) {
          const json = await res.json().catch(() => null);
          if (json?.error) errMsg = json.error;
        }
        const retryable = res.status === 429 || res.status === 500 || res.status === 502 || res.status === 503 || res.status === 504;
        if (retryable && attempt < maxAttempts) {
          // Step down slice size on proxy 500/502 errors so smaller chunks always pass ingress proxy
          if (res.status >= 500 && activeLength > 1_500_000) {
            activeLength = Math.max(1_500_000, Math.floor(activeLength / 2));
          }
          await new Promise((r) => setTimeout(r, 900 * attempt));
          continue;
        }
        throw new Error(errMsg);
      }

      if (contentType.includes("text/html") || contentType.includes("application/json")) {
        if (contentType.includes("text/html") && attempt < maxAttempts) {
          await ensureBackendAwake(signal, 3);
          await waitWithAbort(900 * attempt, signal);
          continue;
        }
        throw new Error("Phản hồi tải xuống là HTML/JSON thay vì tệp nhị phân MP4. Vui lòng bấm Xuất Video lại.");
      }

      const xTotalRaw = res.headers.get("x-total-bytes");
      const totalBytes = xTotalRaw ? parseInt(xTotalRaw, 10) : null;
      const ab = await res.arrayBuffer();
      const data = new Uint8Array(ab);
      if (data.byteLength === 0) {
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 800 * attempt));
          continue;
        }
        throw new Error("Phân đoạn MP4 tải về bị rỗng (0 bytes).");
      }

      return {
        data,
        totalBytes: totalBytes && isFinite(totalBytes) && totalBytes > 0 ? totalBytes : null,
      };
    } catch (err: any) {
      if (signal?.aborted) {
        throw new Error("Quá trình tải tệp MP4 đã bị hủy.");
      }
      if (attempt >= maxAttempts) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 900 * attempt));
    }
  }

  throw new Error("Không tải được phân đoạn MP4 từ máy chủ.");
}

export async function fetchAndVerifyTikTokMp4Blob(params: {
  downloadUrl: string;
  fileName: string;
  expectedSizeBytes?: number;
  signal?: AbortSignal;
  onProgress?: (pct: number) => void;
}): Promise<{
  blob: Blob;
  file: File;
  objectUrl: string;
  fileName: string;
  byteLength: number;
  majorBrand: string;
}> {
  const { downloadUrl, fileName, expectedSizeBytes, signal, onProgress } = params;
  const safeFileName = sanitizeMp4FileName(fileName);

  const chunks: Uint8Array[] = [];
  let received = 0;
  let totalBytes = expectedSizeBytes && expectedSizeBytes > 0 ? expectedSizeBytes : 0;

  while (true) {
    const remaining = totalBytes > 0 ? Math.max(1, totalBytes - received) : DEFAULT_DOWNLOAD_CHUNK_BYTES;
    const reqLength = Math.min(DEFAULT_DOWNLOAD_CHUNK_BYTES, remaining);

    const slice = await fetchDownloadSliceWithRetry({
      baseUrl: downloadUrl,
      offset: received,
      length: reqLength,
      signal,
    });

    if (slice.totalBytes && slice.totalBytes > 0) {
      totalBytes = slice.totalBytes;
    }

    chunks.push(slice.data);
    received += slice.data.byteLength;

    if (totalBytes > 0) {
      onProgress?.(Math.min(99, Math.round((received / totalBytes) * 100)));
      if (received >= totalBytes) {
        break;
      }
    } else if (slice.data.byteLength < reqLength) {
      // Server without X-Total-Bytes reached natural EOF
      totalBytes = received;
      break;
    }
  }

  const merged = new Uint8Array(received);
  let cursor = 0;
  for (const chunk of chunks) {
    merged.set(chunk, cursor);
    cursor += chunk.byteLength;
  }

  onProgress?.(100);
  const check = verifyMp4BinaryBuffer(merged);
  if (!check.valid) {
    throw new Error(check.reason || "Tệp MP4 tải về không đạt chuẩn ISO MP4.");
  }

  const cleanBuf = merged.buffer.slice(merged.byteOffset, merged.byteOffset + merged.byteLength) as ArrayBuffer;
  const blob = new Blob([cleanBuf], { type: "video/mp4" });
  const file = new File([blob], safeFileName, { type: "video/mp4", lastModified: Date.now() });
  const objectUrl = URL.createObjectURL(blob);

  return {
    blob,
    file,
    objectUrl,
    fileName: safeFileName,
    byteLength: merged.byteLength,
    majorBrand: check.majorBrand || "mp42",
  };
}

export function triggerReliableMp4Download(params: {
  objectUrl: string;
  fileName: string;
}): void {
  const safeName = sanitizeMp4FileName(params.fileName);
  const a = document.createElement("a");
  a.href = params.objectUrl;
  a.download = safeName;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  // Keep <a> attached briefly: mobile Chrome/Safari can cancel download if removed synchronously
  setTimeout(() => {
    try {
      if (a.parentNode) a.parentNode.removeChild(a);
    } catch {}
  }, 1500);
}

