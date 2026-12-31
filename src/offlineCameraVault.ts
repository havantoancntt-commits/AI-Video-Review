import type { ReviewAnalysisMode } from './types';
import type { CivicTakeMetadata } from './civicTelemetryEngine';
import {
  buildAutoDirectorShotTimeline,
  type FrameLuminanceTelemetry,
  type LiveAspectPreset,
  type LiveCoachPlan,
  type LiveFrameAuditResult,
  type RecordedTakeItem,
} from './liveCameraEngine';
import {
  CV_MODEL_SPECS,
  MEDIAPIPE_LOCAL_WASM_URL,
  type CvModelTier,
  type CvOpticsTelemetry,
} from './computerVisionEngine';
import { MAX_AUTO_HIGHLIGHT_CLIPS, type RecordedHighlightMeta } from './smartHighlightEngine';

export const OFFLINE_CAMERA_DB_NAME = 'reviewstudio_offline_camera_v1';
export const OFFLINE_CAMERA_DB_VERSION = 1;
export const OFFLINE_TAKES_STORE = 'recorded_takes';
export const CV_OFFLINE_CACHE_NAME = 'cv-models-offline-cache';
export const WASM_OFFLINE_CACHE_NAME = 'mediapipe-wasm-cache';

const REQUIRED_WASM_FILES = [
  `${MEDIAPIPE_LOCAL_WASM_URL}/vision_wasm_internal.js`,
  `${MEDIAPIPE_LOCAL_WASM_URL}/vision_wasm_internal.wasm`,
];

export interface PersistedOfflineTakeRecord {
  id: string;
  blob: Blob;
  fileName: string;
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
  aspectPreset: LiveAspectPreset;
  createdAt: number;
  label: string;
  reviewType?: ReviewAnalysisMode;
  civicTelemetry?: CivicTakeMetadata;
  highlightMeta?: RecordedHighlightMeta;
}

export interface OfflineVaultStats {
  count: number;
  totalBytes: number;
  quotaBytes: number | null;
  usageBytes: number | null;
}

export interface OfflineCvPackStatus {
  tier: CvModelTier;
  modelCached: boolean;
  wasmCached: boolean;
  readyOffline: boolean;
}

function hasIndexedDb(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openOfflineCameraDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(OFFLINE_CAMERA_DB_NAME, OFFLINE_CAMERA_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(OFFLINE_TAKES_STORE)) {
          const store = db.createObjectStore(OFFLINE_TAKES_STORE, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Persists a recorded 9:16 video take or Smart Highlight clip into IndexedDB so it survives
 * page reloads, browser restarts, and zero-signal field sessions.
 */
export async function saveOfflineTake(
  take: RecordedTakeItem,
  reviewType?: ReviewAnalysisMode
): Promise<boolean> {
  const db = await openOfflineCameraDb();
  if (!db) return false;

  const record: PersistedOfflineTakeRecord = {
    id: take.id,
    blob: take.file,
    fileName: take.file.name,
    mimeType: take.mimeType || take.file.type || 'video/webm',
    durationSec: take.durationSec,
    sizeBytes: take.sizeBytes,
    aspectPreset: take.aspectPreset,
    createdAt: take.createdAt,
    label: take.label,
    reviewType,
    civicTelemetry: take.civicTelemetry,
    highlightMeta: take.highlightMeta,
  };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(OFFLINE_TAKES_STORE, 'readwrite');
      const store = tx.objectStore(OFFLINE_TAKES_STORE);
      store.put(record);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

/**
 * Loads all locally persisted offline camera takes ordered newest-first.
 * Creates fresh Blob ObjectURLs owned by the caller (remember to revoke on delete/unmount).
 */
export async function loadOfflineTakes(): Promise<RecordedTakeItem[]> {
  const db = await openOfflineCameraDb();
  if (!db) return [];

  const records = await new Promise<PersistedOfflineTakeRecord[]>((resolve) => {
    try {
      const tx = db.transaction(OFFLINE_TAKES_STORE, 'readonly');
      const store = tx.objectStore(OFFLINE_TAKES_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        db.close();
        resolve(Array.isArray(req.result) ? (req.result as PersistedOfflineTakeRecord[]) : []);
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    } catch {
      db.close();
      resolve([]);
    }
  });

  if (records.length === 0) return [];

  records.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  // Respect the same auto-highlight cap used in live RAM
  let highlightCount = 0;
  const restored: RecordedTakeItem[] = [];
  const staleIds: string[] = [];

  for (const rec of records) {
    if (!rec?.id || !(rec.blob instanceof Blob) || rec.blob.size < 512) {
      if (rec?.id) staleIds.push(rec.id);
      continue;
    }
    if (rec.highlightMeta) {
      highlightCount += 1;
      if (highlightCount > MAX_AUTO_HIGHLIGHT_CLIPS) {
        staleIds.push(rec.id);
        continue;
      }
    }
    const mime = rec.mimeType || rec.blob.type || 'video/webm';
    const file = new File([rec.blob], rec.fileName || `offline_${rec.id}.webm`, {
      type: mime,
      lastModified: rec.createdAt || Date.now(),
    });
    const url = URL.createObjectURL(file);
    restored.push({
      id: rec.id,
      file,
      url,
      durationSec: Number.isFinite(rec.durationSec) ? rec.durationSec : 1,
      sizeBytes: rec.sizeBytes || rec.blob.size,
      mimeType: mime,
      aspectPreset: rec.aspectPreset === '16:9' ? '16:9' : '9:16',
      createdAt: rec.createdAt || Date.now(),
      label: rec.label || 'Cảnh quay offline 9:16',
      civicTelemetry: rec.civicTelemetry,
      highlightMeta: rec.highlightMeta,
    });
  }

  if (staleIds.length > 0) {
    void Promise.all(staleIds.map((id) => deleteOfflineTake(id)));
  }

  return restored;
}

export async function deleteOfflineTake(id: string): Promise<boolean> {
  if (!id) return false;
  const db = await openOfflineCameraDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(OFFLINE_TAKES_STORE, 'readwrite');
      tx.objectStore(OFFLINE_TAKES_STORE).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function clearAllOfflineTakes(): Promise<boolean> {
  const db = await openOfflineCameraDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(OFFLINE_TAKES_STORE, 'readwrite');
      tx.objectStore(OFFLINE_TAKES_STORE).clear();
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function estimateOfflineVaultStorage(
  currentTakes: ReadonlyArray<{ sizeBytes: number }>
): Promise<OfflineVaultStats> {
  const totalBytes = currentTakes.reduce((sum, t) => sum + (Number.isFinite(t.sizeBytes) ? t.sizeBytes : 0), 0);
  let quotaBytes: number | null = null;
  let usageBytes: number | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      quotaBytes = typeof est.quota === 'number' ? est.quota : null;
      usageBytes = typeof est.usage === 'number' ? est.usage : null;
    } catch {
      // Ignore restricted iframe storage estimate errors
    }
  }
  return {
    count: currentTakes.length,
    totalBytes,
    quotaBytes,
    usageBytes,
  };
}

/**
 * Checks whether the selected MediaPipe object detector model and WASM runtime
 * are already cached locally for true zero-internet Computer Vision AI.
 */
export async function checkOfflineCvPackStatus(tier: CvModelTier): Promise<OfflineCvPackStatus> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { tier, modelCached: false, wasmCached: false, readyOffline: false };
  }
  try {
    const modelUrl = CV_MODEL_SPECS[tier].url;
    const altModelUrl = `/api/cv/model/${tier}`;
    const cvCache = await window.caches.open(CV_OFFLINE_CACHE_NAME);
    const modelMatch =
      (await cvCache.match(modelUrl)) ||
      (await cvCache.match(altModelUrl)) ||
      (await window.caches.match(modelUrl));

    const wasmCache = await window.caches.open(WASM_OFFLINE_CACHE_NAME);
    const wasmChecks = await Promise.all(
      REQUIRED_WASM_FILES.map(async (u) => (await wasmCache.match(u)) || (await window.caches.match(u)))
    );
    const wasmCached = wasmChecks.every(Boolean);
    const modelCached = Boolean(modelMatch);

    return {
      tier,
      modelCached,
      wasmCached,
      readyOffline: modelCached && wasmCached,
    };
  } catch {
    return { tier, modelCached: false, wasmCached: false, readyOffline: false };
  }
}

/**
 * Pre-downloads the MediaPipe WASM runtime and selected .tflite model into Cache Storage
 * so on-device Computer Vision AI and km/h speed estimation work offline immediately.
 */
export async function precacheOfflineCvPack(
  tier: CvModelTier,
  onProgress?: (label: string, pct: number) => void
): Promise<{ ok: boolean; error?: string }> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { ok: false, error: 'Trình duyệt không hỗ trợ bộ nhớ đệm ngoại tuyến.' };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, error: 'Cần kết nối mạng một lần để tải gói AI về máy.' };
  }

  try {
    const wasmCache = await window.caches.open(WASM_OFFLINE_CACHE_NAME);
    const cvCache = await window.caches.open(CV_OFFLINE_CACHE_NAME);

    // 1. Cache MediaPipe WASM files
    onProgress?.('Đang tải bộ xử lý WASM...', 15);
    for (let i = 0; i < REQUIRED_WASM_FILES.length; i++) {
      const wasmUrl = REQUIRED_WASM_FILES[i];
      const existing = await wasmCache.match(wasmUrl);
      if (!existing) {
        const resp = await fetch(wasmUrl);
        if (!resp.ok) {
          throw new Error(`Không thể tải WASM (${resp.status}).`);
        }
        await wasmCache.put(wasmUrl, resp);
      }
      onProgress?.('Đang tải bộ xử lý WASM...', 15 + Math.round(((i + 1) / REQUIRED_WASM_FILES.length) * 35));
    }

    // 2. Cache selected .tflite object detector model
    const spec = CV_MODEL_SPECS[tier];
    onProgress?.(`Đang tải mô hình ${spec.shortVi} (${spec.sizeMb})...`, 58);
    const targetUrl = spec.url;
    const existingModel = await cvCache.match(targetUrl);
    if (!existingModel) {
      let modelResp: Response;
      try {
        modelResp = await fetch(targetUrl);
        if (!modelResp.ok) throw new Error(`HTTP ${modelResp.status}`);
      } catch {
        // Fallback to same-origin proxy route if direct GCS failed
        const proxyUrl = `/api/cv/model/${tier}`;
        modelResp = await fetch(proxyUrl);
        if (!modelResp.ok) {
          throw new Error(`Không thể tải mô hình AI (${modelResp.status}).`);
        }
        await cvCache.put(targetUrl, modelResp.clone());
        await cvCache.put(proxyUrl, modelResp);
        onProgress?.('Đã sẵn sàng quay AI ngoại tuyến!', 100);
        return { ok: true };
      }
      await cvCache.put(targetUrl, modelResp);
    }

    onProgress?.('Đã sẵn sàng quay AI ngoại tuyến!', 100);
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Không thể lưu gói AI ngoại tuyến.',
    };
  }
}

/**
 * Reliable single-tap download helper for mobile Safari/Chrome offline clips.
 */
export function downloadOfflineTakeToDevice(take: RecordedTakeItem): void {
  const a = document.createElement('a');
  a.href = take.url;
  a.download = take.file.name || `camera_9x16_${take.createdAt}.webm`;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try {
      if (a.parentNode) a.parentNode.removeChild(a);
    } catch {}
  }, 1500);
}

/**
 * Synthesizes an intelligent, mode-specific Director Plan & teleprompter script locally
 * when the phone has no internet connection.
 */
export function buildOfflineCoachPlan(params: {
  reviewType: ReviewAnalysisMode;
  topic: string;
  targetDurationSec: number;
  language: 'vi' | 'en';
}): LiveCoachPlan {
  const { reviewType, targetDurationSec, language } = params;
  const cleanTopic =
    params.topic.trim() ||
    (language === 'en' ? 'this real-world scene' : 'chủ đề thực tế hôm nay');
  const timeline = buildAutoDirectorShotTimeline(reviewType, targetDurationSec);

  const scriptsVi: Record<ReviewAnalysisMode, { title: string; script: string; checklist: string[] }> = {
    product: {
      title: `Kịch bản Offline · Review ${cleanTopic}`,
      script: `Đừng vội bỏ qua ${cleanTopic} nếu bạn chưa xem cận cảnh thực tế này! Đầu tiên mình soi kỹ ngoại hình, chất liệu và độ hoàn thiện dưới ánh sáng thật. Điểm ăn tiền nhất là cảm giác cầm nắm chắc tay và công năng dễ dùng hằng ngày. Bạn đánh giá sao về em này, để lại bình luận để mình test thêm nha!`,
      checklist: [
        'Giữ sản phẩm trong vùng an toàn giữa khung 9:16',
        'Đưa máy lại gần 2–3 giây để lấy nét chi tiết bề mặt',
        'Giữ nguồn sáng chiếu chếch 45° tránh bóng che tay',
      ],
    },
    normal: {
      title: `Kịch bản Offline · Vlog ${cleanTopic}`,
      script: `Hôm nay cùng mình ghi lại khoảnh khắc thật về ${cleanTopic} ngay trên đường đi. Mình thích nhất là không khí tự nhiên và những chi tiết nhỏ rất đời thường mà bình thường ít để ý. Nếu có mặt ở đây, bạn sẽ chú ý điều gì đầu tiên? Chia sẻ cảm nhận dưới phần bình luận nhé!`,
      checklist: [
        'Quay chậm và giữ đường chân trời thẳng theo lưới 1/3',
        'Bắt mở đầu 3 giây bằng toàn cảnh có chuyển động',
        'Chèn 1 góc cận cảm xúc để câu chuyện liền mạch hơn',
      ],
    },
    crypto: {
      title: `Kịch bản Offline · Phân tích ${cleanTopic}`,
      script: `Cập nhật nhanh góc nhìn kỹ thuật về ${cleanTopic} theo đúng dữ liệu đang quan sát. Hiện tại nên chú ý vùng hỗ trợ gần nhất và phản ứng thanh khoản trước khi quyết định. Luôn giữ kỷ luật quản trị rủi ro và chia vốn hợp lý, không chạy theo tâm lý FOMO. Nội dung chỉ mang tính tham khảo, không phải lời khuyên đầu tư.`,
      checklist: [
        'Ghi hình rõ vùng giá, khung thời gian và chỉ báo trên màn hình',
        'Đặt điện thoại cố định để số liệu không bị rung mờ',
        'Nhắc rõ yếu tố quản trị rủi ro & NFA ở cuối video',
      ],
    },
    civic: {
      title: `Kịch bản Offline · Ghi nhận ${cleanTopic}`,
      script: `Ghi nhận thực tế tại hiện trường về ${cleanTopic} lúc này. Hình ảnh được quay trực tiếp kèm dấu thời gian và tọa độ thiết bị để giữ tính khách quan. Mong mọi người nâng cao ý thức an toàn giao thông và nhường đường đúng quy định. Nếu cần phản ánh vi phạm, hãy gửi clip qua kênh chính thống như VNeID hoặc CSGT.`,
      checklist: [
        'Bật dấu GPS & giờ để lưu bằng chứng rõ ràng trên video',
        'Giữ máy ổn định, quay rõ toàn cảnh diễn biến và biển báo',
        'Tránh bình luận quy chụp cá nhân ngoài hình ảnh thực tế',
      ],
    },
    realestate: {
      title: `Kịch bản Offline · Khảo sát ${cleanTopic}`,
      script: `Cùng mình tham quan thực tế không gian ${cleanTopic} để đánh giá khách quan nhất. Bước vào là cảm nhận ngay bố cục thoáng, ánh sáng tự nhiên và sự kết nối giữa các khu vực sinh hoạt. Điểm cần soi kỹ là vật liệu bàn giao, tầm nhìn thực tế và tiện ích xung quanh. Trước khi quyết định, hãy đặt lịch xem nhà trực tiếp và đối chiếu kỹ hồ sơ pháp lý nhé!`,
      checklist: [
        'Lia ngang thật chậm từ cửa vào để khoe trọn độ thoáng',
        'Giữ điện thoại thẳng đứng tránh méo cột tường, khung cửa',
        'Dừng 2 giây ở cửa sổ / ban công để lấy ánh sáng tự nhiên',
      ],
    },
  };

  const scriptsEn: Record<ReviewAnalysisMode, { title: string; script: string; checklist: string[] }> = {
    product: {
      title: `Offline Script · ${cleanTopic}`,
      script: `Hold on before choosing ${cleanTopic} — look at this real hands-on close-up first! Here is the actual build quality, finish, and daily usability under natural light. Let me know in the comments what detail you want tested next.`,
      checklist: [
        'Keep the product centered inside the 9:16 safe zone',
        'Hold close-ups steady for 2–3 seconds to show texture',
        'Use soft side lighting to avoid harsh hand shadows',
      ],
    },
    normal: {
      title: `Offline Script · Vlog ${cleanTopic}`,
      script: `Capturing an honest everyday look at ${cleanTopic} right here on camera. It is the small natural details and real atmosphere that make this moment stand out. What would catch your eye first?`,
      checklist: [
        'Keep the horizon straight with the rule-of-thirds grid',
        'Open with a 3-second establishing shot',
        'Hold steady on one memorable detail for the ending',
      ],
    },
    crypto: {
      title: `Offline Script · Market ${cleanTopic}`,
      script: `Quick objective breakdown of ${cleanTopic} based on observed structure. Watch key support, liquidity reactions, and keep position sizing disciplined. Always manage risk and treat this strictly as educational commentary, not financial advice.`,
      checklist: [
        'Keep chart timeframe and price axis crisp and unclipped',
        'Stabilize your phone so numbers stay readable',
        'Include a brief risk-management / NFA reminder',
      ],
    },
    civic: {
      title: `Offline Script · Field Report ${cleanTopic}`,
      script: `Direct field observation of ${cleanTopic}, recorded with live device timestamp and GPS coordinates for objectivity. Please stay alert, follow road rules, and prioritize public safety at all times.`,
      checklist: [
        'Keep GPS & timestamp overlay active while recording',
        'Capture full context, signs, and road markings steadily',
        'Stay strictly factual without personal accusations',
      ],
    },
    realestate: {
      title: `Offline Script · Walkthrough ${cleanTopic}`,
      script: `Stepping inside ${cleanTopic} for an honest walkthrough. Notice the spatial flow, natural daylight, and surface finishes throughout the layout. Always inspect in person and verify legal documents before making any decision.`,
      checklist: [
        'Pan slowly from entry to highlight spatial depth',
        'Keep vertical wall lines straight in frame',
        'Pause near windows to let camera balance natural light',
      ],
    },
  };

  const picked = language === 'en' ? scriptsEn[reviewType] : scriptsVi[reviewType];
  const shots = timeline.map((step, i) => ({
    index: i + 1,
    startSec: step.startSec,
    endSec: step.endSec,
    shotTitle: step.guide.shortLabelVi,
    framingTip: step.guide.detailTipVi,
    cameraMovement: step.guide.vector,
    spokenLine: step.guide.paceVi,
  }));

  return {
    mode: reviewType,
    title: picked.title,
    teleprompterScript: picked.script,
    openingChecklist: picked.checklist,
    shots,
  };
}

/**
 * Computes an instant on-device exposure, sharpness, and framing check offline
 * using live camera luminance & optics metrics (zero network calls).
 */
export function buildOfflineFrameCheck(params: {
  luminance: FrameLuminanceTelemetry;
  optics?: CvOpticsTelemetry;
  language: 'vi' | 'en';
}): LiveFrameAuditResult {
  const { luminance, optics, language } = params;
  const isEn = language === 'en';

  let lightingVerdict: LiveFrameAuditResult['lightingVerdict'] = 'GOOD';
  let readinessScore = 88;
  const actionableFixes: string[] = [];
  let recommendedLookPreset: LiveFrameAuditResult['recommendedLookPreset'] = 'natural';

  if (luminance.status === 'LOW_LIGHT') {
    lightingVerdict = 'TOO_DARK';
    readinessScore -= 22;
    recommendedLookPreset = 'vivid';
    actionableFixes.push(
      isEn
        ? 'Low light detected — turn on the fill light or move toward a window.'
        : 'Thiếu sáng — bật nút đèn trợ sáng hoặc xoay về phía có nguồn sáng.'
    );
  } else if (luminance.status === 'HARSH_HIGHLIGHT') {
    lightingVerdict = 'OVEREXPOSED';
    readinessScore -= 18;
    recommendedLookPreset = 'cinema';
    actionableFixes.push(
      isEn
        ? 'Highlights are blown out — tap a bright area to lower exposure.'
        : 'Vùng sáng bị gắt — chạm nhẹ vào vùng sáng để hạ phơi sáng.'
    );
  } else if (luminance.status === 'BACKLIT') {
    lightingVerdict = 'BACKLIT';
    readinessScore -= 20;
    recommendedLookPreset = 'vivid';
    actionableFixes.push(
      isEn
        ? 'Subject is backlit — step to the side so light hits the front.'
        : 'Đang ngược sáng — dịch góc 45° để ánh sáng chiếu xiên phía trước.'
    );
  }

  let framingVerdict: LiveFrameAuditResult['framingVerdict'] = 'BALANCED';
  if (optics) {
    if (optics.sharpnessScore < 42) {
      readinessScore -= 16;
      actionableFixes.push(
        isEn
          ? 'Image looks soft — wipe the lens and tap center to refocus.'
          : 'Khung hình hơi mờ — lau nhẹ ống kính và chạm màn hình để lấy nét.'
      );
    }
    if (optics.isCameraShaking) {
      readinessScore -= 12;
      framingVerdict = 'OFF_CENTER';
      actionableFixes.push(
        isEn
          ? 'Camera shake detected — brace elbows or use a tripod.'
          : 'Máy đang rung — tì sát khuỷu tay hoặc cố định giá đỡ.'
      );
    }
  }

  if (actionableFixes.length === 0) {
    actionableFixes.push(
      isEn
        ? 'Lighting and stability look great — ready to hit record offline.'
        : 'Ánh sáng và độ nét ổn định — sẵn sàng bấm quay ngoại tuyến ngay.'
    );
  }

  const clampedScore = Math.max(40, Math.min(98, readinessScore));
  const summary = isEn
    ? `Offline analysis (${clampedScore}/100): ${luminance.labelVi}${optics ? ` · Sharpness ${Math.round(optics.sharpnessScore)}%` : ''}.`
    : `Kiểm tra trực tiếp trên máy (${clampedScore}/100): ${luminance.labelVi}${optics ? ` · Độ nét ${Math.round(optics.sharpnessScore)}%` : ''}.`;

  return {
    lightingVerdict,
    framingVerdict,
    readinessScore: clampedScore,
    summary,
    actionableFixes,
    recommendedLookPreset,
  };
}
