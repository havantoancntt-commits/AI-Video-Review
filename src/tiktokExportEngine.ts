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

function safeParseXhrError(xhr: XMLHttpRequest, fallbackPrefix: string): { status: number; message: string; isPayloadTooLarge: boolean } {
  const status = xhr.status || 0;
  let parsedError = "";
  try {
    const data = JSON.parse(xhr.responseText || "{}");
    if (data && typeof data.error === "string" && data.error.trim()) {
      parsedError = data.error.trim();
    }
  } catch {
    // Upstream ingress/proxy may return non-JSON HTML/text on 413/502/504
  }
  if (!parsedError) {
    if (status === 413) {
      parsedError = "Kích thước gói tải lên vượt quá giới hạn máy chủ trung gian (HTTP 413).";
    } else {
      parsedError = `${fallbackPrefix} (HTTP ${status})`;
    }
  }
  return { status, message: parsedError, isPayloadTooLarge: status === 413 };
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
    xhr.open("POST", "/api/transcode/tiktok", true);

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
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText || "{}");
          if (data.jobId) {
            return resolve({ jobId: data.jobId, status: data });
          }
        } catch {}
      }
      const errInfo = safeParseXhrError(xhr, "Upload chuyển mã thất bại");
      const err: any = new Error(errInfo.message);
      err.httpStatus = errInfo.status;
      reject(err);
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Lỗi kết nối mạng khi tải video lên bộ chuyển mã TikTok MP4."));
    };
    xhr.ontimeout = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Hết thời gian tải video lên máy chủ chuyển mã."));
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
    xhr.open("POST", `/api/transcode/upload/chunk/${encodeURIComponent(uploadId)}/${chunkIndex}`, true);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");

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
      if (xhr.status >= 200 && xhr.status < 300) {
        onChunkBytesProgress(chunkBlob.size);
        return resolve();
      }
      const errInfo = safeParseXhrError(xhr, `Tải phân đoạn ${chunkIndex + 1} thất bại`);
      const err: any = new Error(errInfo.message);
      err.httpStatus = errInfo.status;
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
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const initRes = await fetch("/api/transcode/upload/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
      initData = await initRes.json().catch(() => ({}));
      if (initRes.ok && initData.uploadId) {
        break;
      }
      if ((initRes.status === 429 || initRes.status >= 502) && attempt < 4) {
        await new Promise((r) => setTimeout(r, 2500 * attempt));
        continue;
      }
      throw new Error(initData.error || `Không thể khởi tạo phiên tải lên phân đoạn (HTTP ${initRes.status})`);
    } catch (initErr: any) {
      if (signal?.aborted || attempt >= 4) {
        throw initErr;
      }
      await new Promise((r) => setTimeout(r, 2000 * attempt));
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
    for (let attempt = 1; attempt <= 3; attempt++) {
      const completeRes = await fetch(`/api/transcode/upload/complete/${encodeURIComponent(uploadId)}`, {
        method: "POST",
        signal,
      });
      completeStatus = completeRes.status;
      completeData = await completeRes.json().catch(() => ({}));
      if (completeRes.ok && completeData.jobId) {
        break;
      }
      if ((completeRes.status === 429 || completeRes.status >= 502) && attempt < 3) {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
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

  let createdJob: { jobId: string; status: TranscodeJobStatus };

  // Route videos > 14MB straight through disk-backed chunked streaming to respect Cloud Run's 32MB HTTP request ceiling.
  // Also automatically fail over to smaller 2MB chunks if any ingress proxy still rejects a small single upload with 413.
  if (blob.size <= SINGLE_UPLOAD_SAFE_MAX_BYTES) {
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
    } catch (err: any) {
      if (err?.httpStatus === 413) {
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
        throw err;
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
      // Defensive: if an extra-strict proxy rejects 4MB chunks with 413, step down to 1.5MB chunks automatically
      if (err?.httpStatus === 413) {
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

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        if (res.status === 404) {
          throw new Error(
            "Phiên chuyển mã trên máy chủ không còn tồn tại (có thể máy chủ vừa khởi động lại). Vui lòng bấm Xuất Video lại."
          );
        }
        const isRetryableHttp = res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504;
        if (isRetryableHttp && consecutiveTransientErrors < 24) {
          consecutiveTransientErrors++;
          inRateLimitCooldown = true;
          const retryAfterHeader = parseInt(res.headers.get("Retry-After") || "", 10);
          const retrySec = Number(errJson?.retryAfterSec || retryAfterHeader || 0);
          const backoffMs =
            isFinite(retrySec) && retrySec > 0
              ? Math.min(Math.max(retrySec * 1000, 3000), 12000)
              : Math.min(12000, 4000 + consecutiveTransientErrors * 1500);
          await new Promise((r) => setTimeout(r, backoffMs));
          continue;
        }
        throw new Error(errJson.error || `Không kiểm tra được trạng thái chuyển mã (HTTP ${res.status})`);
      }

      consecutiveTransientErrors = 0;
      inRateLimitCooldown = false;
      const job: TranscodeJobStatus = await res.json();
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
