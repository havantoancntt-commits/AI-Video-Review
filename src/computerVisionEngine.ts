export type CvCategoryGroup = 'vehicle' | 'person' | 'traffic' | 'object';
export type CvFilterMode = 'all' | 'traffic' | 'product';
export type CvModelTier = 'ultra' | 'balanced' | 'turbo';
export type CvTrafficLightState = 'red' | 'yellow' | 'green' | 'unknown';
export type CvEngineStatus = 'idle' | 'loading' | 'ready-gpu' | 'ready-cpu' | 'fallback' | 'error';

export interface CvNormalizedBox {
  /** Left edge in normalized [0..1] video frame space */
  x: number;
  /** Top edge in normalized [0..1] video frame space */
  y: number;
  /** Width in normalized [0..1] video frame space */
  w: number;
  /** Height in normalized [0..1] video frame space */
  h: number;
}

export interface CvRawDetection {
  label: string;
  score: number;
  box: CvNormalizedBox;
}

export interface CvTrackedObject {
  id: number;
  rawLabel: string;
  labelVi: string;
  category: CvCategoryGroup;
  colorHex: string;
  score: number;
  box: CvNormalizedBox;
  vx: number;
  vy: number;
  directionArrow: string;
  lastSeenMs: number;
  hits: number;
  counted: boolean;
  /** Weighted label confidence votes to eliminate flickering label flips (e.g. motorcycle <-> bicycle) */
  labelVotes: Record<string, number>;
  /** Recent normalized center positions for sleek trajectory trails */
  trail: Array<{ x: number; y: number }>;
  /** Previous frame bottom-center Y for virtual tripwire line-crossing analytics */
  prevAnchorY: number;
  crossedTripwire: boolean;
  /** Live HSV color state when rawLabel === 'traffic light' */
  trafficLightState?: CvTrafficLightState;
}

export interface CvSessionCounts {
  vehicles: number;
  persons: number;
  trafficSignals: number;
  objects: number;
  total: number;
  lineCrossForward: number;
  lineCrossReverse: number;
}

export interface CvOpticsTelemetry {
  sharpnessScore: number;
  sharpnessLabelVi: 'Sắc nét' | 'Khá nét' | 'Hơi mờ';
  highlightClipRatio: number;
  overexposed: boolean;
  motionScore: number;
  densityLabelVi: 'Vắng' | 'Bình thường' | 'Đông đúc';
}

export interface CvConfig {
  enabled: boolean;
  modelTier: CvModelTier;
  filterMode: CvFilterMode;
  burnIntoRecording: boolean;
  showLabels: boolean;
  showTrackingId: boolean;
  showTrails: boolean;
  showTripwire: boolean;
  showOpticsHud: boolean;
  scoreThreshold: number;
}

export interface CvLiveTelemetrySnapshot {
  status: CvEngineStatus;
  modelTier: CvModelTier;
  delegateLabel: string;
  fps: number;
  activeCount: number;
  activeVehicles: number;
  activePersons: number;
  activeTrafficSignals: number;
  activeObjects: number;
  activeTrafficLightState: CvTrafficLightState;
  labelBreakdown: Array<{ labelVi: string; count: number; colorHex: string }>;
  counts: CvSessionCounts;
  optics: CvOpticsTelemetry;
  errorMessage: string | null;
}

export const CV_MODEL_SPECS: Record<
  CvModelTier,
  {
    id: CvModelTier;
    labelVi: string;
    shortVi: string;
    url: string;
    sizeMb: string;
    descriptionVi: string;
  }
> = {
  ultra: {
    id: 'ultra',
    labelVi: 'EfficientDet-Lite2 (Chính xác nhất)',
    shortVi: 'Siêu nét',
    // Served via allow-listed same-origin proxy because GCS bucket omits CORS header for Lite2
    url: '/api/cv/model/ultra',
    sizeMb: '12.1 MB',
    descriptionVi: 'Độ phân giải đầu vào cao, nhận diện xe máy nhỏ, ô tô & đèn GT xa chính xác hơn.',
  },
  balanced: {
    id: 'balanced',
    labelVi: 'EfficientDet-Lite0 FP16 (Cân bằng)',
    shortVi: 'Cân bằng',
    url: 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite',
    sizeMb: '7.3 MB',
    descriptionVi: 'Cân bằng tối ưu giữa tốc độ FPS và độ chính xác.',
  },
  turbo: {
    id: 'turbo',
    labelVi: 'EfficientDet-Lite0 INT8 (Siêu nhanh)',
    shortVi: 'Nhanh',
    url: 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite',
    sizeMb: '4.6 MB',
    descriptionVi: 'Khởi động nhanh nhất, tiết kiệm pin cho điện thoại cấu hình vừa.',
  },
};

export const CV_TRIPWIRE_Y_NORM = 0.58;

export const DEFAULT_CV_OPTICS: CvOpticsTelemetry = {
  sharpnessScore: 80,
  sharpnessLabelVi: 'Sắc nét',
  highlightClipRatio: 0,
  overexposed: false,
  motionScore: 0,
  densityLabelVi: 'Vắng',
};

export function createEmptyCvTelemetrySnapshot(
  modelTier: CvModelTier = 'ultra'
): CvLiveTelemetrySnapshot {
  return {
    status: 'idle',
    modelTier,
    delegateLabel: 'Chưa bật',
    fps: 0,
    activeCount: 0,
    activeVehicles: 0,
    activePersons: 0,
    activeTrafficSignals: 0,
    activeObjects: 0,
    activeTrafficLightState: 'unknown',
    labelBreakdown: [],
    counts: {
      vehicles: 0,
      persons: 0,
      trafficSignals: 0,
      objects: 0,
      total: 0,
      lineCrossForward: 0,
      lineCrossReverse: 0,
    },
    optics: { ...DEFAULT_CV_OPTICS },
    errorMessage: null,
  };
}

// Official Google MediaPipe CDN (verified HTTP/2 200, application/wasm, CORS *) — avoids jsDelivr 403 challenges
export const MEDIAPIPE_WASM_CDN =
  'https://www.gstatic.com/mediapipe/tasks-vision/1.5.0';
// Same-origin fallback served by Express from node_modules/@mediapipe/tasks-vision/wasm
export const MEDIAPIPE_LOCAL_WASM_URL = '/mediapipe/wasm';
export const EFFICIENTDET_LITE2_FP16_URL = CV_MODEL_SPECS.ultra.url;
export const EFFICIENTDET_LITE0_FP16_URL = CV_MODEL_SPECS.balanced.url;
export const EFFICIENTDET_LITE0_INT8_URL = CV_MODEL_SPECS.turbo.url;

const CATEGORY_COLORS: Record<CvCategoryGroup, string> = {
  vehicle: '#fbbf24', // Amber — motorcycles, cars, buses, trucks
  person: '#34d399',  // Emerald — pedestrians / people
  traffic: '#38bdf8', // Sky — traffic lights & road signs
  object: '#c084fc',  // Violet — everyday products & objects
};

const TRAFFIC_LIGHT_COLORS: Record<CvTrafficLightState, string> = {
  red: '#ef4444',
  yellow: '#f59e0b',
  green: '#22c55e',
  unknown: '#38bdf8',
};

const TRAFFIC_LIGHT_LABELS: Record<CvTrafficLightState, string> = {
  red: 'Đèn ĐỎ',
  yellow: 'Đèn VÀNG',
  green: 'Đèn XANH',
  unknown: 'Đèn GT',
};

const COCO_VI_MAP: Record<string, { labelVi: string; category: CvCategoryGroup }> = {
  // Vehicles & Traffic
  motorcycle: { labelVi: 'Xe máy', category: 'vehicle' },
  motorbike: { labelVi: 'Xe máy', category: 'vehicle' },
  car: { labelVi: 'Ô tô', category: 'vehicle' },
  bus: { labelVi: 'Xe buýt', category: 'vehicle' },
  truck: { labelVi: 'Xe tải', category: 'vehicle' },
  bicycle: { labelVi: 'Xe đạp', category: 'vehicle' },
  train: { labelVi: 'Tàu hỏa', category: 'vehicle' },
  boat: { labelVi: 'Tàu/Thuyền', category: 'vehicle' },
  airplane: { labelVi: 'Máy bay', category: 'vehicle' },

  // People
  person: { labelVi: 'Người', category: 'person' },

  // Traffic Infrastructure
  'traffic light': { labelVi: 'Đèn GT', category: 'traffic' },
  'stop sign': { labelVi: 'Biển dừng', category: 'traffic' },
  'parking meter': { labelVi: 'Trụ đỗ xe', category: 'traffic' },
  'fire hydrant': { labelVi: 'Trụ cứu hỏa', category: 'traffic' },

  // Everyday Products & Review Subjects
  'cell phone': { labelVi: 'Điện thoại', category: 'object' },
  laptop: { labelVi: 'Laptop', category: 'object' },
  keyboard: { labelVi: 'Bàn phím', category: 'object' },
  mouse: { labelVi: 'Chuột', category: 'object' },
  tv: { labelVi: 'Màn hình/TV', category: 'object' },
  remote: { labelVi: 'Điều khiển', category: 'object' },
  bottle: { labelVi: 'Chai lọ', category: 'object' },
  cup: { labelVi: 'Cốc/Ly', category: 'object' },
  'wine glass': { labelVi: 'Ly thủy tinh', category: 'object' },
  bowl: { labelVi: 'Bát/Tô', category: 'object' },
  backpack: { labelVi: 'Balo', category: 'object' },
  handbag: { labelVi: 'Túi xách', category: 'object' },
  suitcase: { labelVi: 'Vali', category: 'object' },
  umbrella: { labelVi: 'Ô/Dù', category: 'object' },
  chair: { labelVi: 'Ghế', category: 'object' },
  couch: { labelVi: 'Ghế sofa', category: 'object' },
  table: { labelVi: 'Bàn', category: 'object' },
  'dining table': { labelVi: 'Bàn ăn', category: 'object' },
  book: { labelVi: 'Sách', category: 'object' },
  clock: { labelVi: 'Đồng hồ', category: 'object' },
  vase: { labelVi: 'Bình hoa', category: 'object' },
  'potted plant': { labelVi: 'Cây cảnh', category: 'object' },
  dog: { labelVi: 'Chó', category: 'object' },
  cat: { labelVi: 'Mèo', category: 'object' },
  bird: { labelVi: 'Chim', category: 'object' },
  refrigerator: { labelVi: 'Tủ lạnh', category: 'object' },
  microwave: { labelVi: 'Lò vi sóng', category: 'object' },
  hairdryer: { labelVi: 'Máy sấy tóc', category: 'object' },
  toothbrush: { labelVi: 'Bàn chải', category: 'object' },
  scissors: { labelVi: 'Kéo', category: 'object' },
  teddybear: { labelVi: 'Gấu bông', category: 'object' },
  'teddy bear': { labelVi: 'Gấu bông', category: 'object' },
  bench: { labelVi: 'Ghế đá', category: 'object' },
};

export function classifyCvLabel(rawLabel: string): {
  labelVi: string;
  category: CvCategoryGroup;
  colorHex: string;
} {
  const key = (rawLabel || '').trim().toLowerCase();
  const mapped = COCO_VI_MAP[key];
  if (mapped) {
    return {
      labelVi: mapped.labelVi,
      category: mapped.category,
      colorHex: CATEGORY_COLORS[mapped.category],
    };
  }
  const niceFallback = key ? key.charAt(0).toUpperCase() + key.slice(1) : 'Vật thể';
  return {
    labelVi: niceFallback,
    category: 'object',
    colorHex: CATEGORY_COLORS.object,
  };
}

export function matchesCvFilter(category: CvCategoryGroup, mode: CvFilterMode): boolean {
  if (mode === 'all') return true;
  if (mode === 'traffic') {
    return category === 'vehicle' || category === 'person' || category === 'traffic';
  }
  return category === 'object' || category === 'person';
}

export function computeBoxIoU(a: CvNormalizedBox, b: CvNormalizedBox): number {
  const ax2 = a.x + a.w;
  const ay2 = a.y + a.h;
  const bx2 = b.x + b.w;
  const by2 = b.y + b.h;
  const ix1 = Math.max(a.x, b.x);
  const iy1 = Math.max(a.y, b.y);
  const ix2 = Math.min(ax2, bx2);
  const iy2 = Math.min(ay2, by2);
  const iw = Math.max(0, ix2 - ix1);
  const ih = Math.max(0, iy2 - iy1);
  const inter = iw * ih;
  if (inter <= 0) return 0;
  const union = a.w * a.h + b.w * b.h - inter;
  return union > 0 ? inter / union : 0;
}

/**
 * Class-group-aware Non-Maximum Suppression (NMS).
 * Eliminates duplicate overlapping detections inside the same group
 * (e.g. "motorcycle" + "bicycle" or "car" + "truck" on the exact same vehicle).
 */
export function applyClassAwareNms(
  detections: CvRawDetection[],
  iouThreshold = 0.48,
  maxDetections = 16
): CvRawDetection[] {
  if (detections.length <= 1) return detections;
  const sorted = [...detections].sort((a, b) => b.score - a.score);
  const kept: CvRawDetection[] = [];

  for (const det of sorted) {
    const detCat = classifyCvLabel(det.label).category;
    const isSuppressed = kept.some((winner) => {
      const winCat = classifyCvLabel(winner.label).category;
      if (winCat !== detCat) return false;
      return computeBoxIoU(winner.box, det.box) >= iouThreshold;
    });
    if (!isSuppressed) {
      kept.push(det);
      if (kept.length >= maxDetections) break;
    }
  }
  return kept;
}

/**
 * Inspects an RGBA crop of a detected traffic-light bounding box using HSV hue/saturation
 * and vertical band weighting (top=red, middle=yellow, bottom=green) to identify live signal color.
 */
export function classifyTrafficLightColor(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): CvTrafficLightState {
  if (width < 4 || height < 6 || rgba.length < width * height * 4) return 'unknown';

  let redScore = 0;
  let yellowScore = 0;
  let greenScore = 0;

  for (let y = 0; y < height; y++) {
    const yNorm = y / Math.max(1, height - 1);
    const wRed = yNorm < 0.48 ? 1.45 : 0.7;
    const wYellow = yNorm >= 0.25 && yNorm <= 0.75 ? 1.4 : 0.65;
    const wGreen = yNorm > 0.52 ? 1.45 : 0.7;

    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = rgba[i] / 255;
      const g = rgba[i + 1] / 255;
      const b = rgba[i + 2] / 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const delta = max - min;
      // Ignore dark housing pixels and gray washed-out background
      if (max < 0.42 || delta < 0.16) continue;

      const sat = delta / max;
      if (sat < 0.34) continue;

      let hue = 0;
      if (max === r) {
        hue = ((g - b) / delta) % 6;
      } else if (max === g) {
        hue = (b - r) / delta + 2;
      } else {
        hue = (r - g) / delta + 4;
      }
      hue *= 60;
      if (hue < 0) hue += 360;

      const intensity = max * sat;
      if (hue <= 22 || hue >= 338) {
        redScore += intensity * wRed;
      } else if (hue > 22 && hue <= 68) {
        yellowScore += intensity * wYellow;
      } else if (hue >= 85 && hue <= 185) {
        greenScore += intensity * wGreen;
      }
    }
  }

  const maxScore = Math.max(redScore, yellowScore, greenScore);
  const minThreshold = width * height * 0.012;
  if (maxScore < minThreshold) return 'unknown';
  if (maxScore === redScore) return 'red';
  if (maxScore === yellowScore) return 'yellow';
  return 'green';
}

export function formatMotionArrow(vx: number, vy: number, minSpeed = 0.004): string {
  const mag = Math.hypot(vx, vy);
  if (mag < minSpeed) return '';
  const angle = Math.atan2(vy, vx) * (180 / Math.PI);
  if (angle >= -22.5 && angle < 22.5) return '→';
  if (angle >= 22.5 && angle < 67.5) return '↘';
  if (angle >= 67.5 && angle < 112.5) return '↓';
  if (angle >= 112.5 && angle < 157.5) return '↙';
  if (angle >= 157.5 || angle < -157.5) return '←';
  if (angle >= -157.5 && angle < -112.5) return '↖';
  if (angle >= -112.5 && angle < -67.5) return '↑';
  return '↗';
}

/**
 * Predicts next-frame box position using damped velocity (ByteTrack motion model).
 */
function predictTrackBox(tr: CvTrackedObject): CvNormalizedBox {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  return {
    x: clamp(tr.box.x + tr.vx * 0.75, 0, Math.max(0, 1 - tr.box.w)),
    y: clamp(tr.box.y + tr.vy * 0.75, 0, Math.max(0, 1 - tr.box.h)),
    w: tr.box.w,
    h: tr.box.h,
  };
}

/**
 * Maps a normalized box [0..1] from raw `<video>` pixel space into an aspect-cropped
 * destination canvas/viewport (accounting for zoom & optional front-camera horizontal mirror).
 */
export function mapVideoBoxToCoverViewport(
  box: CvNormalizedBox,
  cropNorm: { sx: number; sy: number; sw: number; sh: number },
  destWidth: number,
  destHeight: number,
  mirrorX = false
): { x: number; y: number; w: number; h: number } | null {
  if (cropNorm.sw <= 0 || cropNorm.sh <= 0 || destWidth <= 0 || destHeight <= 0) {
    return null;
  }
  const rx = (box.x - cropNorm.sx) / cropNorm.sw;
  const ry = (box.y - cropNorm.sy) / cropNorm.sh;
  const rw = box.w / cropNorm.sw;
  const rh = box.h / cropNorm.sh;

  if (rx + rw <= 0 || rx >= 1 || ry + rh <= 0 || ry >= 1) {
    return null;
  }

  const clampedX = Math.max(0, rx);
  const clampedY = Math.max(0, ry);
  const clampedW = Math.min(1, rx + rw) - clampedX;
  const clampedH = Math.min(1, ry + rh) - clampedY;
  if (clampedW < 0.02 || clampedH < 0.02) {
    return null;
  }

  const finalXNorm = mirrorX ? 1 - (clampedX + clampedW) : clampedX;
  return {
    x: finalXNorm * destWidth,
    y: clampedY * destHeight,
    w: clampedW * destWidth,
    h: clampedH * destHeight,
  };
}

export function buildLabelBreakdown(
  tracks: CvTrackedObject[]
): Array<{ labelVi: string; count: number; colorHex: string }> {
  const counts = new Map<string, { labelVi: string; count: number; colorHex: string }>();
  for (const tr of tracks) {
    const key = tr.labelVi;
    const prev = counts.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(key, { labelVi: tr.labelVi, count: 1, colorHex: tr.colorHex });
    }
  }
  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
}

/**
 * 2-Stage ByteTrack-Inspired Multi-Object Tracker:
 * - Class-aware NMS deduplication
 * - Predictive velocity-compensated IoU matching
 * - High-confidence stage (spawns & updates) + low-confidence stage (rescues occluded tracks)
 * - Confidence-weighted label voting hysteresis (prevents flickering motorcycle <-> bicycle flips)
 * - Trajectory trails & virtual tripwire directional line-cross counting
 */
export class CvObjectTracker {
  private tracks: CvTrackedObject[] = [];
  private nextId = 1;
  private counts: CvSessionCounts = {
    vehicles: 0,
    persons: 0,
    trafficSignals: 0,
    objects: 0,
    total: 0,
    lineCrossForward: 0,
    lineCrossReverse: 0,
  };

  constructor(
    private readonly iouThreshold = 0.25,
    private readonly emaAlpha = 0.52,
    private readonly maxStaleMs = 550,
    private readonly tripwireY = CV_TRIPWIRE_Y_NORM
  ) {}

  reset(): void {
    this.tracks = [];
    this.nextId = 1;
    this.counts = {
      vehicles: 0,
      persons: 0,
      trafficSignals: 0,
      objects: 0,
      total: 0,
      lineCrossForward: 0,
      lineCrossReverse: 0,
    };
  }

  getCounts(): CvSessionCounts {
    return { ...this.counts };
  }

  getActiveTracks(): CvTrackedObject[] {
    return this.tracks;
  }

  update(
    rawDetections: CvRawDetection[],
    nowMs: number,
    mirrorMotionX = false,
    highScoreThreshold = 0.34
  ): CvTrackedObject[] {
    const cleanDets = applyClassAwareNms(rawDetections, 0.48, 16);
    const highDets = cleanDets.filter((d) => d.score >= highScoreThreshold);
    const lowDets = cleanDets.filter((d) => d.score < highScoreThreshold);

    const matchedTrackIds = new Set<number>();

    // Stage 1: Match high-confidence detections against predicted track positions
    const unmatchedHigh = this.associateStage(highDets, matchedTrackIds, nowMs, mirrorMotionX);

    // Stage 2: Rescue already-confirmed unmatched tracks using low-confidence detections
    const rescuePool = this.tracks.filter(
      (t) => !matchedTrackIds.has(t.id) && t.hits >= 2
    );
    if (lowDets.length > 0 && rescuePool.length > 0) {
      this.associateStage(lowDets, matchedTrackIds, nowMs, mirrorMotionX, rescuePool);
    }

    // Spawn new tracks strictly from unmatched HIGH-confidence detections
    for (const det of unmatchedHigh) {
      const info = classifyCvLabel(det.label);
      const cx = det.box.x + det.box.w / 2;
      const cy = det.box.y + det.box.h / 2;
      this.tracks.push({
        id: this.nextId++,
        rawLabel: det.label,
        labelVi: info.labelVi,
        category: info.category,
        colorHex: info.colorHex,
        score: det.score,
        box: { ...det.box },
        vx: 0,
        vy: 0,
        directionArrow: '',
        lastSeenMs: nowMs,
        hits: 1,
        counted: false,
        labelVotes: { [det.label]: det.score },
        trail: [{ x: cx, y: cy }],
        prevAnchorY: det.box.y + det.box.h,
        crossedTripwire: false,
        trafficLightState: det.label.toLowerCase() === 'traffic light' ? 'unknown' : undefined,
      });
    }

    // Prune stale tracks beyond occlusion grace TTL
    this.tracks = this.tracks.filter((tr) => nowMs - tr.lastSeenMs <= this.maxStaleMs);
    return this.tracks;
  }

  private associateStage(
    detections: CvRawDetection[],
    matchedTrackIds: Set<number>,
    nowMs: number,
    mirrorMotionX: boolean,
    subsetTracks?: CvTrackedObject[]
  ): CvRawDetection[] {
    const pool = subsetTracks || this.tracks.filter((t) => !matchedTrackIds.has(t.id));
    const usedDet = new Set<number>();
    const pairs: Array<{ track: CvTrackedObject; detIdx: number; iou: number }> = [];

    for (const tr of pool) {
      const predicted = predictTrackBox(tr);
      for (let d = 0; d < detections.length; d++) {
        const det = detections[d];
        const info = classifyCvLabel(det.label);
        if (info.category !== tr.category) continue;
        const iou = Math.max(computeBoxIoU(tr.box, det.box), computeBoxIoU(predicted, det.box));
        if (iou >= this.iouThreshold) {
          pairs.push({ track: tr, detIdx: d, iou });
        }
      }
    }
    pairs.sort((a, b) => b.iou - a.iou);

    for (const pair of pairs) {
      const tr = pair.track;
      if (matchedTrackIds.has(tr.id) || usedDet.has(pair.detIdx)) continue;
      const det = detections[pair.detIdx];

      const prevCx = tr.box.x + tr.box.w / 2;
      const prevCy = tr.box.y + tr.box.h / 2;
      const nextCx = det.box.x + det.box.w / 2;
      const nextCy = det.box.y + det.box.h / 2;

      const a = this.emaAlpha;
      const smoothedBox: CvNormalizedBox = {
        x: tr.box.x + a * (det.box.x - tr.box.x),
        y: tr.box.y + a * (det.box.y - tr.box.y),
        w: tr.box.w + a * (det.box.w - tr.box.w),
        h: tr.box.h + a * (det.box.h - tr.box.h),
      };

      tr.vx = tr.vx * 0.5 + (nextCx - prevCx) * 0.5;
      tr.vy = tr.vy * 0.5 + (nextCy - prevCy) * 0.5;
      tr.directionArrow = formatMotionArrow(mirrorMotionX ? -tr.vx : tr.vx, tr.vy);

      // Update weighted label voting hysteresis
      tr.labelVotes[det.label] = (tr.labelVotes[det.label] || 0) + det.score;
      let winningLabel = tr.rawLabel;
      let bestVote = -1;
      for (const [lbl, vote] of Object.entries(tr.labelVotes)) {
        if (vote > bestVote) {
          bestVote = vote;
          winningLabel = lbl;
        }
      }
      const winInfo = classifyCvLabel(winningLabel);
      tr.rawLabel = winningLabel;
      if (winningLabel.toLowerCase() === 'traffic light') {
        const lightState = tr.trafficLightState || 'unknown';
        tr.labelVi = TRAFFIC_LIGHT_LABELS[lightState];
        tr.colorHex = TRAFFIC_LIGHT_COLORS[lightState];
      } else {
        tr.labelVi = winInfo.labelVi;
        tr.colorHex = winInfo.colorHex;
      }

      const prevAnchorY = tr.box.y + tr.box.h;
      const nextAnchorY = smoothedBox.y + smoothedBox.h;
      tr.prevAnchorY = prevAnchorY;
      tr.box = smoothedBox;
      tr.score = tr.score * 0.35 + det.score * 0.65;
      tr.lastSeenMs = nowMs;
      tr.hits += 1;

      const trailCx = smoothedBox.x + smoothedBox.w / 2;
      const trailCy = smoothedBox.y + smoothedBox.h / 2;
      tr.trail.push({ x: trailCx, y: trailCy });
      if (tr.trail.length > 7) tr.trail.shift();

      if (!tr.counted && tr.hits >= 2) {
        tr.counted = true;
        this.incrementCount(tr.category);
      }

      // Virtual tripwire line-crossing counter (vehicles & persons only)
      if (
        !tr.crossedTripwire &&
        tr.hits >= 2 &&
        (tr.category === 'vehicle' || tr.category === 'person')
      ) {
        if (prevAnchorY < this.tripwireY && nextAnchorY >= this.tripwireY) {
          tr.crossedTripwire = true;
          this.counts.lineCrossForward += 1;
        } else if (prevAnchorY > this.tripwireY && nextAnchorY <= this.tripwireY) {
          tr.crossedTripwire = true;
          this.counts.lineCrossReverse += 1;
        }
      }

      matchedTrackIds.add(tr.id);
      usedDet.add(pair.detIdx);
    }

    return detections.filter((_, idx) => !usedDet.has(idx));
  }

  /**
   * Updates live HSV signal state for a detected traffic light track.
   */
  applyTrafficLightState(trackId: number, state: CvTrafficLightState): void {
    const tr = this.tracks.find((t) => t.id === trackId);
    if (!tr || tr.rawLabel.toLowerCase() !== 'traffic light') return;
    tr.trafficLightState = state;
    tr.labelVi = TRAFFIC_LIGHT_LABELS[state];
    tr.colorHex = TRAFFIC_LIGHT_COLORS[state];
  }

  private incrementCount(category: CvCategoryGroup): void {
    this.counts.total += 1;
    if (category === 'vehicle') this.counts.vehicles += 1;
    else if (category === 'person') this.counts.persons += 1;
    else if (category === 'traffic') this.counts.trafficSignals += 1;
    else this.counts.objects += 1;
  }
}

/**
 * Computes fast real-time Laplacian focus sharpness, highlight clipping ratio,
 * and motion intensity from a downsampled RGBA pixel buffer (e.g. 96×96).
 */
export function analyzeCvFrameOptics(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  prevGray: Uint8Array | null,
  activeVehicleAndPersonCount: number
): { optics: CvOpticsTelemetry; gray: Uint8Array } {
  const count = width * height;
  const gray = new Uint8Array(count);
  let clippedHighlights = 0;
  let motionSum = 0;

  for (let i = 0; i < count; i++) {
    const p = i * 4;
    const y = Math.round(0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]);
    gray[i] = y;
    if (y >= 248) clippedHighlights++;
    if (prevGray && prevGray.length === count) {
      const diff = Math.abs(y - prevGray[i]);
      if (diff > 14) motionSum += diff;
    }
  }

  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;
  for (let row = 1; row < height - 1; row++) {
    const rowOff = row * width;
    for (let col = 1; col < width - 1; col++) {
      const idx = rowOff + col;
      const lap =
        gray[idx - width] +
        gray[idx + width] +
        gray[idx - 1] +
        gray[idx + 1] -
        4 * gray[idx];
      lapSum += lap;
      lapSqSum += lap * lap;
      lapCount++;
    }
  }
  const mean = lapCount > 0 ? lapSum / lapCount : 0;
  const variance = lapCount > 0 ? Math.max(0, lapSqSum / lapCount - mean * mean) : 0;
  const sharpnessScore = Math.max(0, Math.min(100, Math.round(Math.sqrt(variance) * 4.5)));
  const sharpnessLabelVi: CvOpticsTelemetry['sharpnessLabelVi'] =
    sharpnessScore >= 65 ? 'Sắc nét' : sharpnessScore >= 38 ? 'Khá nét' : 'Hơi mờ';

  const highlightClipRatio = count > 0 ? clippedHighlights / count : 0;
  const overexposed = highlightClipRatio > 0.12;
  const motionScore =
    prevGray && count > 0
      ? Math.max(0, Math.min(100, Math.round((motionSum / (count * 28)) * 100)))
      : 0;

  let densityLabelVi: CvOpticsTelemetry['densityLabelVi'] = 'Vắng';
  if (activeVehicleAndPersonCount >= 5 || (activeVehicleAndPersonCount >= 3 && motionScore >= 40)) {
    densityLabelVi = 'Đông đúc';
  } else if (activeVehicleAndPersonCount >= 2 || motionScore >= 25) {
    densityLabelVi = 'Bình thường';
  }

  return {
    optics: {
      sharpnessScore,
      sharpnessLabelVi,
      highlightClipRatio,
      overexposed,
      motionScore,
      densityLabelVi,
    },
    gray,
  };
}

function drawRoundedPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Draws sleek broadcast/ADAS corner-bracket tracking reticles, velocity trajectory trails,
 * and optional virtual tripwire line onto either the live preview canvas OR recording Canvas 2D
 * buffer (must be called AFTER ctx.restore() so labels are NEVER mirrored or LUT-tinted).
 */
export function drawComputerVisionOnCanvas(
  ctx: CanvasRenderingContext2D,
  destWidth: number,
  destHeight: number,
  tracks: CvTrackedObject[],
  cropNorm: { sx: number; sy: number; sw: number; sh: number },
  options: {
    mirrorX?: boolean;
    showLabels?: boolean;
    showTrackingId?: boolean;
    showTrails?: boolean;
    showTripwire?: boolean;
    tripwireYNorm?: number;
    tripwireCounts?: { forward: number; reverse: number };
    compactScale?: number;
  } = {}
): void {
  if (destWidth <= 0 || destHeight <= 0) return;

  const scale = options.compactScale ?? destWidth / 720;
  const lineW = Math.max(1.5, Math.round(2.6 * scale));
  const labelFontSize = Math.max(10, Math.round(15 * scale));
  const fontFamily = '"Be Vietnam Pro", "Plus Jakarta Sans", system-ui, sans-serif';

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Optional subtle dashed virtual tripwire for directional traffic counting
  if (options.showTripwire) {
    const wireNormY = options.tripwireYNorm ?? CV_TRIPWIRE_Y_NORM;
    const relY = (wireNormY - cropNorm.sy) / cropNorm.sh;
    if (relY > 0.1 && relY < 0.9) {
      const yPx = relY * destHeight;
      ctx.save();
      ctx.setLineDash([Math.round(8 * scale), Math.round(6 * scale)]);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = Math.max(1.2, 1.8 * scale);
      ctx.beginPath();
      ctx.moveTo(0, yPx);
      ctx.lineTo(destWidth, yPx);
      ctx.stroke();

      if (options.tripwireCounts) {
        const badgeText = `↓ ${options.tripwireCounts.forward}  ·  ↑ ${options.tripwireCounts.reverse}`;
        const badgeFont = Math.max(9, Math.round(13 * scale));
        ctx.setLineDash([]);
        ctx.font = `700 ${badgeFont}px ${fontFamily}`;
        const padX = Math.max(5, Math.round(8 * scale));
        const pillH = Math.max(16, Math.round(badgeFont * 1.55));
        const pillW = Math.min(destWidth - 12, ctx.measureText(badgeText).width + padX * 2);
        const pillX = Math.max(6, destWidth - pillW - Math.round(8 * scale));
        const pillY = Math.max(4, yPx - pillH / 2);

        drawRoundedPill(ctx, pillX, pillY, pillW, pillH, Math.round(6 * scale));
        ctx.fillStyle = 'rgba(7, 10, 16, 0.88)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.lineWidth = Math.max(1, 1.2 * scale);
        ctx.stroke();

        ctx.fillStyle = '#bae6fd';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText(badgeText, pillX + padX, pillY + pillH / 2 + 0.5);
      }
      ctx.restore();
    }
  }

  for (const tr of tracks) {
    const mapped = mapVideoBoxToCoverViewport(
      tr.box,
      cropNorm,
      destWidth,
      destHeight,
      Boolean(options.mirrorX)
    );
    if (!mapped) continue;

    // Optional trajectory motion trail
    if (options.showTrails !== false && tr.trail.length >= 2) {
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < tr.trail.length; i++) {
        const pt = tr.trail[i];
        const rx = (pt.x - cropNorm.sx) / cropNorm.sw;
        const ry = (pt.y - cropNorm.sy) / cropNorm.sh;
        const px = (options.mirrorX ? 1 - rx : rx) * destWidth;
        const py = ry * destHeight;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = `${tr.colorHex}88`;
      ctx.lineWidth = Math.max(1.5, 2.2 * scale);
      ctx.stroke();
      ctx.restore();
    }

    const { x, y, w, h } = mapped;
    const arm = Math.max(
      Math.round(8 * scale),
      Math.min(Math.round(24 * scale), Math.min(w, h) * 0.28)
    );

    // Soft translucent category wash
    ctx.fillStyle = `${tr.colorHex}14`;
    ctx.fillRect(x, y, w, h);

    // Subtle full perimeter hairline
    ctx.strokeStyle = `${tr.colorHex}45`;
    ctx.lineWidth = Math.max(1, scale);
    ctx.strokeRect(x, y, w, h);

    // Crisp ADAS corner brackets
    ctx.strokeStyle = tr.colorHex;
    ctx.lineWidth = lineW;
    ctx.beginPath();
    ctx.moveTo(x, y + arm);
    ctx.lineTo(x, y);
    ctx.lineTo(x + arm, y);

    ctx.moveTo(x + w - arm, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + arm);

    ctx.moveTo(x + w, y + h - arm);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + w - arm, y + h);

    ctx.moveTo(x + arm, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + h - arm);
    ctx.stroke();

    // Center reticle dot
    ctx.fillStyle = tr.colorHex;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, Math.max(1.8, 2.4 * scale), 0, Math.PI * 2);
    ctx.fill();

    if (options.showLabels !== false) {
      const idPart = options.showTrackingId !== false ? `#${tr.id} ` : '';
      const scorePct = Math.round(tr.score * 100);
      const arrowPart = tr.directionArrow ? ` ${tr.directionArrow}` : '';
      const text = `${idPart}${tr.labelVi} · ${scorePct}%${arrowPart}`;
      const hasSignalDot =
        Boolean(tr.trafficLightState) && tr.trafficLightState !== 'unknown';
      const dotSpace = hasSignalDot ? Math.round(12 * scale) : 0;

      ctx.font = `700 ${labelFontSize}px ${fontFamily}`;
      const padX = Math.max(5, Math.round(7 * scale));
      const pillH = Math.max(16, Math.round(labelFontSize * 1.48));
      const pillW = Math.min(destWidth - 8, ctx.measureText(text).width + padX * 2 + dotSpace);
      const pillX = Math.max(2, Math.min(destWidth - pillW - 2, x));
      const pillY = y >= pillH + 4 ? y - pillH - 3 : Math.min(destHeight - pillH - 2, y + 3);

      drawRoundedPill(ctx, pillX, pillY, pillW, pillH, Math.round(5 * scale));
      ctx.fillStyle = 'rgba(7, 10, 16, 0.86)';
      ctx.fill();
      ctx.strokeStyle = `${tr.colorHex}aa`;
      ctx.lineWidth = Math.max(1, 1.15 * scale);
      ctx.stroke();

      if (hasSignalDot) {
        ctx.save();
        ctx.fillStyle = tr.colorHex;
        ctx.shadowColor = tr.colorHex;
        ctx.shadowBlur = Math.max(3, 6 * scale);
        ctx.beginPath();
        ctx.arc(
          pillX + padX + Math.max(3, 4 * scale),
          pillY + pillH / 2,
          Math.max(2.6, 3.6 * scale),
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = '#f8fafc';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(text, pillX + padX + dotSpace, pillY + pillH / 2 + 0.5);
    }
  }

  ctx.restore();
}

export interface LoadedMediaPipeDetector {
  detectForVideo: (
    video: HTMLVideoElement,
    timestampMs: number
  ) => {
    detections: Array<{
      categories?: Array<{ categoryName?: string; score?: number }>;
      boundingBox?: { originX: number; originY: number; width: number; height: number };
    }>;
  };
  close: () => void;
  delegate: 'GPU' | 'CPU';
  modelTier: CvModelTier;
}

/**
 * Dynamically loads Google MediaPipe Tasks Vision with selectable accuracy tier:
 * - ultra: EfficientDet-Lite2 FP16 (highest mAP recall for distant motorcycles & traffic signs)
 * - balanced: EfficientDet-Lite0 FP16
 * - turbo: EfficientDet-Lite0 INT8
 * Automatically falls back GPU -> CPU and gracefully downgrades Lite2 -> Lite0 if memory-constrained.
 */
export async function loadMediaPipeObjectDetector(options: {
  modelTier?: CvModelTier;
  scoreThreshold?: number;
  maxResults?: number;
  preferCompactModel?: boolean;
}): Promise<LoadedMediaPipeDetector> {
  const { FilesetResolver, ObjectDetector } = await import('@mediapipe/tasks-vision');

  const requestedTier: CvModelTier =
    options.modelTier || (options.preferCompactModel ? 'balanced' : 'ultra');
  // Lower internal detector threshold so 2-stage ByteTrack can rescue occluded tracks smoothly
  const internalThreshold = Math.max(0.18, (options.scoreThreshold ?? 0.34) - 0.14);
  const maxResults = options.maxResults ?? 16;

  const wasmBases = [MEDIAPIPE_WASM_CDN, MEDIAPIPE_LOCAL_WASM_URL];

  const tryCreate = async (
    vision: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
    tier: CvModelTier,
    delegate: 'GPU' | 'CPU'
  ): Promise<LoadedMediaPipeDetector> => {
    const detector = await ObjectDetector.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: CV_MODEL_SPECS[tier].url,
        delegate,
      },
      runningMode: 'VIDEO',
      scoreThreshold: internalThreshold,
      maxResults,
    });
    return {
      delegate,
      modelTier: tier,
      detectForVideo: (video, ts) => detector.detectForVideo(video, ts),
      close: () => detector.close(),
    };
  };

  const attempts: Array<[CvModelTier, 'GPU' | 'CPU']> =
    requestedTier === 'ultra'
      ? [
          ['ultra', 'GPU'],
          ['ultra', 'CPU'],
          ['balanced', 'GPU'],
          ['turbo', 'CPU'],
        ]
      : requestedTier === 'balanced'
      ? [
          ['balanced', 'GPU'],
          ['balanced', 'CPU'],
          ['turbo', 'CPU'],
        ]
      : [
          ['turbo', 'GPU'],
          ['turbo', 'CPU'],
        ];

  let lastErr: unknown;
  for (const wasmBase of wasmBases) {
    let vision: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;
    try {
      vision = await FilesetResolver.forVisionTasks(wasmBase);
    } catch (err) {
      lastErr = err;
      continue;
    }

    for (const [tier, delegate] of attempts) {
      try {
        return await tryCreate(vision, tier, delegate);
      } catch (err) {
        lastErr = err;
        const msg = String((err as Error)?.message || err).toLowerCase();
        // If WASM itself failed to fetch/compile from this base URL, jump straight to next WASM base
        if (
          msg.includes('wasm') ||
          msg.includes('aborted') ||
          msg.includes('both async and sync')
        ) {
          break;
        }
      }
    }
  }
  throw lastErr || new Error('Unable to initialize MediaPipe ObjectDetector');
}
