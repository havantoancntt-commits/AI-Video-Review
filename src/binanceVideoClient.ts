import { fetchWithWarmupRetry, safeParseJSON, waitWithSignal } from './apiClient';
import {
  BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
  enforceUnder500InternationalVideoCaption,
  stripMarkdownForBinanceSquare,
  type BinanceSquareAutoPublishRecord,
} from './binanceSquareEngine';

export const BINANCE_VIDEO_DIRECT_MULTIPART_MAX_BYTES = 12 * 1024 * 1024;
export const BINANCE_VIDEO_CHUNK_BYTES = 8 * 1024 * 1024;

export interface BinanceVideoClientProgress {
  jobId?: string;
  status:
    | 'preparing'
    | 'uploading_source'
    | 'queued'
    | 'uploading_video'
    | 'processing_video'
    | 'extracting_cover'
    | 'publishing_video'
    | 'completed'
    | 'failed'
    | 'unknown_remote_result';
  remoteState?: string;
  progress: number;
  stageLabel: string;
}

export interface PublishBinanceSquareVideoParams {
  transcodeJobId?: string | null;
  videoFile?: File | null;
  preferManualFile?: boolean;
  mp4FileName?: string;
  durationSec?: number | null;
  caption: string;
  seoTitle?: string;
  preferredHashtags?: string[];
  assetTickers?: string[];
  marketType?: string;
  marketSentiment?: string;
  language?: 'vi' | 'en';
  publishTrigger: 'manual' | 'auto_export';
  signal?: AbortSignal;
  onProgress?: (info: BinanceVideoClientProgress) => void;
}

async function uploadLargeBinanceVideoChunks(params: {
  file: File;
  signal?: AbortSignal;
  onProgress?: (info: BinanceVideoClientProgress) => void;
}): Promise<string> {
  const { file, signal, onProgress } = params;
  const totalChunks = Math.max(1, Math.ceil(file.size / BINANCE_VIDEO_CHUNK_BYTES));

  onProgress?.({
    status: 'uploading_source',
    progress: 4,
    stageLabel: `Đang khởi tạo truyền tải phân đoạn MP4 (${(file.size / (1024 * 1024)).toFixed(1)} MB)...`,
  });

  const initRes = await fetchWithWarmupRetry(
    `/api/crypto/binance-square/video-upload/init?_t=${Date.now()}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: file.name || 'crypto_video.mp4',
        totalSize: file.size,
        totalChunks,
      }),
      signal,
    },
    { maxWarmupRetries: 4, retryDelaysMs: [1000, 1800, 2800, 4000] }
  );
  const initData = await safeParseJSON(initRes, 'Không thể khởi tạo phiên tải lên Video MP4.');
  if (!initRes.ok || !initData?.uploadId) {
    throw new Error(initData?.error || 'Không thể khởi tạo phiên tải lên phân đoạn Video MP4.');
  }

  const uploadId = String(initData.uploadId);
  const chunkLoaded = new Array<number>(totalChunks).fill(0);
  let cursor = 0;

  try {
    const worker = async () => {
      while (true) {
        if (signal?.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
        const idx = cursor++;
        if (idx >= totalChunks) break;

        const start = idx * BINANCE_VIDEO_CHUNK_BYTES;
        const end = Math.min(file.size, start + BINANCE_VIDEO_CHUNK_BYTES);
        const slice = file.slice(start, end, file.type || 'application/octet-stream');

        const chunkRes = await fetchWithWarmupRetry(
          `/api/crypto/binance-square/video-upload/chunk/${encodeURIComponent(uploadId)}/${idx}?_t=${Date.now()}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/octet-stream' },
            body: slice,
            signal,
          },
          { maxWarmupRetries: 4, retryDelaysMs: [800, 1500, 2500, 3500] }
        );
        const chunkData = await safeParseJSON(
          chunkRes,
          `Lỗi truyền tải phân đoạn MP4 ${idx + 1}/${totalChunks}.`
        );
        if (!chunkRes.ok) {
          throw new Error(chunkData?.error || `Tải phân đoạn MP4 ${idx + 1}/${totalChunks} thất bại.`);
        }

        chunkLoaded[idx] = end - start;
        const sumLoaded = chunkLoaded.reduce((a, b) => a + b, 0);
        const pct = Math.min(18, 5 + Math.round((sumLoaded / file.size) * 13));
        onProgress?.({
          status: 'uploading_source',
          progress: pct,
          stageLabel: `Đang chuyển Video MP4 lên máy chủ (${idx + 1}/${totalChunks} phần)...`,
        });
      }
    };

    const concurrency = Math.min(2, totalChunks);
    await Promise.all(Array.from({ length: concurrency }, () => worker()));
    return uploadId;
  } catch (err) {
    void fetch(`/api/crypto/binance-square/video-upload/${encodeURIComponent(uploadId)}`, {
      method: 'DELETE',
    }).catch(() => {});
    throw err;
  }
}

export async function publishBinanceSquareVideoWithProgress(
  params: PublishBinanceSquareVideoParams
): Promise<BinanceSquareAutoPublishRecord> {
  const {
    transcodeJobId,
    videoFile,
    preferManualFile = false,
    mp4FileName,
    durationSec,
    caption,
    seoTitle,
    preferredHashtags,
    assetTickers = [],
    marketType,
    marketSentiment,
    language = 'vi',
    publishTrigger,
    signal,
    onProgress,
  } = params;

  onProgress?.({
    status: 'preparing',
    progress: 3,
    stageLabel: 'Đang chuẩn hóa tiêu đề SEO (<500 ký tự) & kiểm tra an toàn nội dung...',
  });

  const enforced = enforceUnder500InternationalVideoCaption(caption, {
    assetTickers,
    marketType,
    marketSentiment,
    preferredHashtags,
    language,
    maxChars: BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
  });
  const cleanCaption = stripMarkdownForBinanceSquare(enforced.content);
  const cleanSeoTitle =
    stripMarkdownForBinanceSquare(seoTitle || cleanCaption.split('\n')[0] || '') ||
    'Crypto Video Analysis';
  const hashtags = enforced.hashtags;

  const warmupOpts = {
    maxWarmupRetries: 5,
    retryDelaysMs: [1000, 1800, 2600, 3800, 5000],
    healthPollAttempts: 4,
    healthPollDelaysMs: [700, 1200, 1800, 2500],
  };

  const startJobViaJson = async (source: {
    transcodeJobId?: string;
    chunkUploadId?: string;
  }): Promise<Response> => {
    return fetchWithWarmupRetry(
      `/api/crypto/binance-square/publish-video/start?_t=${Date.now()}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...source,
          durationSec: durationSec && durationSec > 0 ? durationSec : undefined,
          content: cleanCaption,
          seoTitle: cleanSeoTitle,
          hashtags,
          attachedVideoFileName: mp4FileName || videoFile?.name || 'crypto_video.mp4',
          publishTrigger,
        }),
        signal,
      },
      warmupOpts
    );
  };

  const startJobViaFile = async (file: File): Promise<Response> => {
    if (file.size > BINANCE_VIDEO_DIRECT_MULTIPART_MAX_BYTES) {
      const chunkUploadId = await uploadLargeBinanceVideoChunks({ file, signal, onProgress });
      return startJobViaJson({ chunkUploadId });
    }

    onProgress?.({
      status: 'uploading_source',
      progress: 12,
      stageLabel: `Đang tải Video MP4 (${(file.size / (1024 * 1024)).toFixed(1)} MB) lên máy chủ...`,
    });

    const fd = new FormData();
    fd.append('video', file, mp4FileName || file.name || 'crypto_video.mp4');
    fd.append('content', cleanCaption);
    fd.append('seoTitle', cleanSeoTitle);
    fd.append('hashtags', JSON.stringify(hashtags));
    if (durationSec && durationSec > 0) {
      fd.append('durationSec', String(durationSec));
    }
    fd.append('attachedVideoFileName', mp4FileName || file.name || 'crypto_video.mp4');
    fd.append('publishTrigger', publishTrigger);

    return fetchWithWarmupRetry(
      `/api/crypto/binance-square/publish-video/start?_t=${Date.now()}`,
      { method: 'POST', body: fd, signal },
      warmupOpts
    );
  };

  let startRes: Response;
  const cleanJobId = typeof transcodeJobId === 'string' ? transcodeJobId.trim() : '';

  if (cleanJobId && !preferManualFile) {
    startRes = await startJobViaJson({ transcodeJobId: cleanJobId });
    if (startRes.status === 404 && videoFile) {
      startRes = await startJobViaFile(videoFile);
    }
  } else if (videoFile) {
    startRes = await startJobViaFile(videoFile);
  } else {
    throw new Error('Không tìm thấy tệp Video MP4 đã xuất để đăng lên Binance Square.');
  }

  const startData = await safeParseJSON(
    startRes,
    'Không thể khởi chạy tiến trình đăng Video lên Binance Square.'
  );
  if (!startRes.ok || !startData?.success || !startData?.jobId) {
    throw new Error(
      startData?.error || 'Máy chủ không thể khởi tạo tác vụ đăng Video Binance Square.'
    );
  }

  const publishJobId = String(startData.jobId);
  let lastUpdatedAt = Number(startData.updatedAt || 0);
  onProgress?.({
    jobId: publishJobId,
    status: startData.status || 'queued',
    progress: Number(startData.progress || 8),
    stageLabel:
      startData.stageLabel || 'Đã xếp hàng tác vụ tải Video MP4 lên Binance Square...',
  });

  // Long-poll wait-free status endpoint until completion/failure (max 3.5s per HTTP hop -> 100% proxy timeout proof)
  const pollDeadline = Date.now() + 210_000;
  let consecutiveMisses = 0;

  while (Date.now() < pollDeadline) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const statusRes = await fetchWithWarmupRetry(
      `/api/crypto/binance-square/publish-video/status/${encodeURIComponent(publishJobId)}?since=${lastUpdatedAt}&waitMs=3500&_t=${Date.now()}`,
      { method: 'GET', cache: 'no-store', signal },
      { maxWarmupRetries: 5, retryDelaysMs: [800, 1400, 2200, 3000, 4000] }
    );

    if (statusRes.status === 404) {
      throw new Error(
        'Phiên đăng Video trên máy chủ đã hết hạn hoặc máy chủ vừa khởi động lại. Vui lòng bấm Thử đăng Video lại.'
      );
    }

    let statusData: any;
    try {
      statusData = await safeParseJSON(
        statusRes,
        'Không thể cập nhật tiến độ đăng Video Binance Square.'
      );
      consecutiveMisses = 0;
    } catch (pollErr: any) {
      consecutiveMisses += 1;
      if (consecutiveMisses >= 4) throw pollErr;
      await waitWithSignal(1000, signal);
      continue;
    }

    if (!statusRes.ok || !statusData?.jobId) {
      throw new Error(
        statusData?.error || 'Lỗi đọc trạng thái đăng Video Binance Square.'
      );
    }

    lastUpdatedAt = Number(statusData.updatedAt || lastUpdatedAt);
    onProgress?.({
      jobId: publishJobId,
      status: statusData.status,
      remoteState: statusData.remoteState,
      progress: Number(statusData.progress || 0),
      stageLabel: String(statusData.stageLabel || ''),
    });

    if (statusData.status === 'completed' && statusData.result?.postUrl) {
      const r = statusData.result;
      return {
        postId: String(r.postId || ''),
        postUrl: String(r.postUrl),
        seoTitle: String(r.seoTitle || cleanSeoTitle),
        hashtags: Array.isArray(r.hashtags) ? r.hashtags : hashtags,
        publishedAt: String(r.publishedAt || new Date().toISOString()),
        charCount: Number(r.charCount || cleanCaption.length),
        attachedVideoFileName: r.attachedVideoFileName || mp4FileName || videoFile?.name,
        publishTrigger,
        publishType: 'video',
        videoDurationSec: r.videoDurationSec ?? (durationSec || undefined),
        videoFileTicket: r.videoFileTicket,
        coverUploaded: Boolean(r.coverUploaded),
        publishStatusNote: r.publishStatusNote,
        postsToday: r.postsToday,
        remainingToday: r.remainingToday,
      };
    }

    if (statusData.status === 'unknown_remote_result') {
      throw new Error(
        statusData.error ||
          'Kết quả xuất bản từ Binance Square chưa được xác nhận (UNKNOWN_REMOTE_RESULT). Vui lòng kiểm tra Creator Center trên Binance Square trước khi đăng lại để tránh trùng lặp.'
      );
    }

    if (statusData.status === 'failed') {
      throw new Error(
        statusData.error || 'Binance Square OpenAPI từ chối đăng Video MP4.'
      );
    }
  }

  throw new Error(
    'Tác vụ tải Video lên Binance Square mất quá nhiều thời gian phản hồi. Vui lòng kiểm tra Binance Square hoặc thử lại.'
  );
}
