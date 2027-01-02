export type CvCategoryGroup = 'vehicle' | 'person' | 'traffic' | 'object';
export type CvFilterMode = 'all' | 'traffic' | 'product';
export type CvModelTier = 'ultra' | 'balanced' | 'turbo';
export type CvTrafficLightState = 'red' | 'yellow' | 'green' | 'unknown';
export type CvSpeedSource = 'dual-line' | 'flow' | null;
export type CvEngineStatus = 'idle' | 'loading' | 'ready-gpu' | 'ready-cpu' | 'fallback' | 'error';

export interface CvSpeedZoneConfig {
  enabled: boolean;
  /** Upper calibration line (further away on road plane) in normalized [0..1] video Y */
  farYNorm: number;
  /** Lower calibration line (closer to camera on road plane) in normalized [0..1] video Y */
  nearYNorm: number;
  /** Approximate vanishing horizon anchor above road plane in normalized [0..1] video Y */
  horizonYNorm: number;
  /** Real-world ground distance between Line A and Line B in meters */
  zoneMeters: number;
  /** Configurable speed limit alert threshold in km/h */
  speedLimitKmh: number;
  /** When true (high global frame shake), freezes speed updates to avoid fake spikes */
  cameraShaking?: boolean;
  /** When true (default in automatic camera mode), self-calibrates zoneMeters from detected vehicle dimensions */
  autoCalibrate?: boolean;
  /** Raw video frame width / height aspect ratio (e.g. 9/16 portrait or 16/9 landscape) for square-pixel math */
  frameAspect?: number;
  /** Live digital zoom factor (>= 1.0) so pinhole distance & km/h stay accurate while zoomed */
  digitalZoom?: number;
}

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
  /** Real-time perspective-compensated vehicle speed in km/h (vehicles only) */
  speedKmh: number | null;
  /** Peak observed speed for this tracked vehicle in km/h */
  speedPeakKmh: number | null;
  /** 'dual-line' = exact A–B section speed trap, 'flow' = instant perspective flow */
  speedSource: CvSpeedSource;
  /** Sliding ground-plane history for instant perspective-flow estimation */
  speedSamples: Array<{ tMs: number; cx: number; anchorY: number; boxH: number }>;
  /** Calibration line Y (farYNorm or nearYNorm) where this vehicle entered the zone */
  zoneEnterY: number | null;
  /** Sub-frame interpolated timestamp (ms) when vehicle crossed entry line */
  zoneEnterMs: number | null;
  /** True when measured speed exceeds configured speedLimitKmh */
  isSpeeding: boolean;
  /** True once locked by high-accuracy dual-line A–B crossing */
  speedLocked: boolean;
  /** Estimated reliability score (0..100) for current vehicle speed reading */
  speedConfidence: number;
  /** Running average speed (km/h) over confirmed samples for this vehicle */
  speedAvgKmh?: number | null;
  /** Number of confirmed speed samples integrated into speedAvgKmh */
  speedSampleCount?: number;
  /** Estimated uncertainty margin (±km/h) based on calibration mode & fit residual */
  speedErrorMarginKmh?: number | null;
  /** Estimated pinhole camera-to-vehicle distance in meters */
  distanceMeters?: number | null;
  /** True when this track is temporarily coasting via velocity prediction during brief occlusion */
  coasting?: boolean;
  /** Number of consecutive inference ticks without a direct detection match */
  missedFrames?: number;
}

export interface CvLockedTargetHint {
  category: CvCategoryGroup;
  rawLabel: string;
  cx: number;
  cy: number;
  w: number;
  h: number;
  lastSeenMs: number;
}

export interface CvSessionCounts {
  vehicles: number;
  persons: number;
  trafficSignals: number;
  objects: number;
  total: number;
  lineCrossForward: number;
  lineCrossReverse: number;
  speedMeasuredCount: number;
  speedSumKmh: number;
  speedAvgKmh: number;
  maxSpeedKmh: number;
  speedingCount: number;
}

export interface CvOpticsTelemetry {
  sharpnessScore: number;
  sharpnessLabelVi: 'Sắc nét' | 'Khá nét' | 'Hơi mờ';
  highlightClipRatio: number;
  overexposed: boolean;
  motionScore: number;
  /** Global upper-frame camera ego-motion score (0..100), immune to busy street traffic below */
  cameraShakeScore: number;
  /** True when the camera itself is panning/shaking noticeably */
  isCameraShaking: boolean;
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
  showSpeedZone: boolean;
  speedZoneMeters: number;
  speedLimitKmh: number;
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
  speedEnabled: boolean;
  speedZoneMeters: number;
  speedLimitKmh: number;
  speedAvgKmh: number;
  maxSpeedKmh: number;
  speedingCount: number;
  activeMaxSpeedKmh: number;
  cameraShaking: boolean;
  speedAutoCalibrated: boolean;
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

export const CV_SPEED_ZONE_METERS_PRESETS = [5, 10, 15, 20, 25, 30] as const;
export const CV_SPEED_LIMIT_PRESETS = [30, 40, 50, 60, 80] as const;

export const CV_DEFAULT_SPEED_ZONE: CvSpeedZoneConfig = {
  enabled: true,
  farYNorm: 0.42,
  nearYNorm: 0.74,
  horizonYNorm: 0.22,
  zoneMeters: 10,
  speedLimitKmh: 50,
  cameraShaking: false,
  autoCalibrate: true,
  frameAspect: 1,
  digitalZoom: 1,
};

export const DEFAULT_CV_OPTICS: CvOpticsTelemetry = {
  sharpnessScore: 80,
  sharpnessLabelVi: 'Sắc nét',
  highlightClipRatio: 0,
  overexposed: false,
  motionScore: 0,
  cameraShakeScore: 0,
  isCameraShaking: false,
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
      speedMeasuredCount: 0,
      speedSumKmh: 0,
      speedAvgKmh: 0,
      maxSpeedKmh: 0,
      speedingCount: 0,
    },
    optics: { ...DEFAULT_CV_OPTICS },
    speedEnabled: true,
    speedZoneMeters: CV_DEFAULT_SPEED_ZONE.zoneMeters,
    speedLimitKmh: CV_DEFAULT_SPEED_ZONE.speedLimitKmh,
    speedAvgKmh: 0,
    maxSpeedKmh: 0,
    speedingCount: 0,
    activeMaxSpeedKmh: 0,
    cameraShaking: false,
    speedAutoCalibrated: false,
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

export interface CvSanitizeOptions {
  filterMode?: CvFilterMode;
  secondBestLabel?: string;
  secondBestScore?: number;
  frameAspect?: number;
}

const FULL_FRAME_HALLUCINATION_LABELS = new Set([
  'car',
  'bus',
  'truck',
  'motorcycle',
  'bicycle',
  'traffic light',
  'stop sign',
  'cell phone',
  'bottle',
  'cup',
  'clock',
  'book',
]);

/**
 * Geometric & contextual sanity filter that rejects implausible COCO false positives
 * (micro noise boxes, full-screen hallucinations, extreme impossible aspect ratios,
 * and ambiguous low-margin guesses).
 */
export function isPlausibleCvDetection(
  det: CvRawDetection,
  options: CvSanitizeOptions = {}
): boolean {
  const lbl = det.label.toLowerCase();
  const { w, h } = det.box;
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return false;

  const area = w * h;
  const frameAspect = options.frameAspect && options.frameAspect > 0 ? options.frameAspect : 1;
  // Physical aspect ratio (width / height) corrected by video aspect ratio
  const physRatio = (w * frameAspect) / Math.max(1e-4, h);
  const info = classifyCvLabel(lbl);

  // 1. Reject micro-noise boxes (allow slightly smaller distant traffic lights/signs)
  if (info.category === 'traffic') {
    if (w < 0.012 || h < 0.015 || area < 0.00022) return false;
  } else {
    if (w < 0.022 || h < 0.024 || area < 0.00065) return false;
  }

  // 2. Reject full-frame hallucinations (e.g., blurred wall misread as "truck"/"bus"/"tv")
  if (FULL_FRAME_HALLUCINATION_LABELS.has(lbl)) {
    const maxArea = lbl === 'traffic light' || lbl === 'stop sign' ? 0.38 : 0.84;
    if (area > maxArea && det.score < 0.78) return false;
  }

  // 3. Class-specific physical aspect ratio checks
  if (lbl === 'traffic light') {
    // Real traffic lights are vertical (or compact square at distance), never wide pancakes
    if (physRatio > 2.35 || physRatio < 0.14) return false;
  } else if (lbl === 'stop sign') {
    if (physRatio > 2.2 || physRatio < 0.42) return false;
  } else if (lbl === 'car' || lbl === 'truck' || lbl === 'bus') {
    if (physRatio < 0.28 || physRatio > 5.2) return false;
  } else if (lbl === 'motorcycle' || lbl === 'bicycle') {
    if (physRatio < 0.22 || physRatio > 4.2) return false;
  } else if (lbl === 'person') {
    if (physRatio > 2.4 || physRatio < 0.16) return false;
  }

  // 4. Ambiguity margin check on very low confidence guesses
  if (
    typeof options.secondBestScore === 'number' &&
    options.secondBestLabel &&
    options.secondBestLabel.toLowerCase() !== lbl &&
    det.score < 0.34 &&
    det.score - options.secondBestScore < 0.04
  ) {
    return false;
  }

  return true;
}

const CONFUSABLE_OBJECT_FOR_TRAFFIC = new Set([
  'clock',
  'cell phone',
  'tv',
  'book',
  'toaster',
  'microwave',
  'oven',
  'parking meter',
  'vase',
  'bottle',
]);

/**
 * Suppresses common cross-category COCO misclassifications (e.g. traffic light misread as
 * cell phone/clock/tv, or bicycle winning over motorcycle on Vietnamese urban streets)
 * while preserving legitimate overlapping pairs (e.g. person riding motorcycle).
 */
export function refineRawDetectionsContext(
  detections: CvRawDetection[],
  options: { filterMode?: CvFilterMode; frameAspect?: number } = {}
): CvRawDetection[] {
  if (detections.length === 0) return detections;

  const plausible = detections.filter((d) =>
    isPlausibleCvDetection(d, { frameAspect: options.frameAspect, filterMode: options.filterMode })
  );
  if (plausible.length <= 1) return plausible;

  // Bias Vietnam urban traffic mode gently toward motorcycle over bicycle when IoU overlaps strongly
  const adjusted = plausible.map((d) => ({ ...d, box: { ...d.box } }));
  if (options.filterMode === 'traffic') {
    for (let i = 0; i < adjusted.length; i++) {
      const a = adjusted[i];
      if (a.label.toLowerCase() !== 'bicycle') continue;
      for (let j = 0; j < adjusted.length; j++) {
        if (i === j) continue;
        const b = adjusted[j];
        if (b.label.toLowerCase() !== 'motorcycle') continue;
        if (computeBoxIoU(a.box, b.box) >= 0.45 && b.score >= a.score - 0.14) {
          a.score = Math.min(a.score, b.score - 0.05);
        }
      }
    }
  }

  // Suppress "object" clones overlapping a traffic light / stop sign
  const drop = new Set<number>();
  for (let i = 0; i < adjusted.length; i++) {
    const a = adjusted[i];
    const catA = classifyCvLabel(a.label).category;
    if (catA !== 'traffic') continue;
    for (let j = 0; j < adjusted.length; j++) {
      if (i === j || drop.has(j)) continue;
      const b = adjusted[j];
      const lblB = b.label.toLowerCase();
      if (!CONFUSABLE_OBJECT_FOR_TRAFFIC.has(lblB)) continue;
      if (computeBoxIoU(a.box, b.box) >= 0.42 && a.score >= b.score * 0.72) {
        drop.add(j);
      }
    }
  }

  return adjusted.filter((_, idx) => !drop.has(idx));
}

export interface CvLockedPlateReadout {
  plateText: string;
  confidence?: number;
  status?: 'idle' | 'scanning' | 'matched' | 'unreadable' | 'offline';
}

const LOCKABLE_VEHICLE_LABELS = new Set(['motorcycle', 'car', 'truck', 'bus', 'bicycle']);

export function isLockableVehicleTrack(track: Pick<CvTrackedObject, 'category' | 'rawLabel'>): boolean {
  return (
    track.category === 'vehicle' || LOCKABLE_VEHICLE_LABELS.has(track.rawLabel.toLowerCase())
  );
}

/**
 * Estimates the highest-probability license plate Region of Interest (ROI)
 * inside a detected vehicle bounding box (normalized 0..1 video coordinates).
 * Tuned separately for Vietnamese motorcycles (compact rear/front plate lower-center)
 * vs cars, trucks & buses (wide lower-bumper/grill zone).
 */
export function estimateVehiclePlateRoi(
  rawLabel: string,
  box: CvNormalizedBox
): CvNormalizedBox {
  const lbl = rawLabel.toLowerCase();
  let relX = 0.24;
  let relW = 0.52;
  let relY = 0.62;
  let relH = 0.28;

  if (lbl === 'motorcycle' || lbl === 'bicycle') {
    relX = 0.22;
    relW = 0.56;
    relY = 0.52;
    relH = 0.34;
  } else if (lbl === 'car') {
    relX = 0.22;
    relW = 0.56;
    relY = 0.58;
    relH = 0.26;
  } else if (lbl === 'truck' || lbl === 'bus') {
    relX = 0.24;
    relW = 0.52;
    relY = 0.64;
    relH = 0.24;
  }

  const x = Math.max(0, Math.min(0.98, box.x + box.w * relX));
  const y = Math.max(0, Math.min(0.98, box.y + box.h * relY));
  const w = Math.max(0.02, Math.min(1 - x, box.w * relW));
  const h = Math.max(0.02, Math.min(1 - y, box.h * relH));
  return { x, y, w, h };
}

/**
 * Hit-tests a normalized viewport tap coordinate (xPct, yPct in 0..1) against
 * active CV tracks rendered on the 9:16 cover viewport. Prefers vehicle tracks
 * when ambiguous and selects the smallest/tightest box containing the tap.
 */
export function hitTestTrackAtPoint(
  pointNorm: { xPct: number; yPct: number },
  tracks: CvTrackedObject[],
  cropNorm: { sx: number; sy: number; sw: number; sh: number },
  options: {
    mirrorX?: boolean;
    preferVehicles?: boolean;
    touchPadNorm?: number;
  } = {}
): CvTrackedObject | null {
  if (!tracks.length) return null;
  const pad = options.touchPadNorm ?? 0.028;
  const px = pointNorm.xPct;
  const py = pointNorm.yPct;

  let best: { track: CvTrackedObject; score: number } | null = null;
  for (const tr of tracks) {
    if (tr.hits < 2 && tr.score < 0.52) continue;
    const mapped = mapVideoBoxToCoverViewport(
      tr.box,
      cropNorm,
      1,
      1,
      Boolean(options.mirrorX)
    );
    if (!mapped) continue;

    const minX = mapped.x - pad;
    const maxX = mapped.x + mapped.w + pad;
    const minY = mapped.y - pad;
    const maxY = mapped.y + mapped.h + pad;
    if (px < minX || px > maxX || py < minY || py > maxY) continue;

    const area = Math.max(0.001, mapped.w * mapped.h);
    const cx = mapped.x + mapped.w / 2;
    const cy = mapped.y + mapped.h / 2;
    const dist = Math.hypot(px - cx, py - cy);
    const isVeh = isLockableVehicleTrack(tr);

    // Lower score = better match (prefer vehicles, smaller boxes, closer center)
    let matchCost = area * 2.2 + dist * 0.6;
    if (options.preferVehicles !== false && isVeh) {
      matchCost -= 0.45;
    }

    if (!best || matchCost < best.score) {
      best = { track: tr, score: matchCost };
    }
  }
  return best?.track ?? null;
}

/**
 * Normalizes and validates Vietnamese license plate strings (cars & motorcycles).
 * Returns normalized string (e.g. "51K-999.88", "59-A1 123.45", "30H-123.45")
 * or empty string when input is garbage/unreadable.
 */
export function normalizeVietnamesePlateText(raw: string): string {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9.\-\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';

  // Compact alphanumeric stream for structural validation
  const compact = cleaned.replace(/[.\-\s]/g, '');
  if (compact.length < 7 || compact.length > 10) return '';

  // Reject junk without trailing plate digits or leading 2-digit province code
  if (!/\d{4,5}$/.test(compact)) return '';
  if (!/^\d{2}[A-Z]/.test(compact)) return '';

  // Preserve clear distinction when input explicitly places a separator after a 2-char moto series (e.g. "29B1-1234")
  const explicitMoto = cleaned.match(/^(\d{2})[-\s]?([A-Z][A-Z0-9])[-\s](\d{3})\.?(\d{1,2})$/);
  if (explicitMoto) {
    const [, prov, series, p1, p2] = explicitMoto;
    const nums = `${p1}${p2}`;
    const fmt = nums.length === 5 ? `${nums.slice(0, 3)}.${nums.slice(3)}` : nums;
    return `${prov}-${series} ${fmt}`;
  }

  // Standard car plate: 2 digits + 1 letter + 4-5 digits (e.g. 30H-123.45, 51K-999.88, 43A-1234)
  const car1Match = compact.match(/^(\d{2})([A-Z])(\d{4,5})$/);
  if (car1Match) {
    const [, prov, series, nums] = car1Match;
    const fmt = nums.length === 5 ? `${nums.slice(0, 3)}.${nums.slice(3)}` : nums;
    return `${prov}${series}-${fmt}`;
  }

  // 2-char series + 5 digits (e.g. motorcycle 59-A1 123.45 or special 2-letter car 51-LD 123.45)
  const moto9Match = compact.match(/^(\d{2})([A-Z][A-Z0-9])(\d{5})$/);
  if (moto9Match) {
    const [, prov, series, nums] = moto9Match;
    return `${prov}-${series} ${nums.slice(0, 3)}.${nums.slice(3)}`;
  }

  // 2-letter car/moto series + 4 digits (e.g. 51LD-1234 or 59A1-1234)
  const twoChar4Match = compact.match(/^(\d{2})([A-Z][A-Z0-9])(\d{4})$/);
  if (twoChar4Match) {
    const [, prov, series, nums] = twoChar4Match;
    return /^[A-Z]{2}$/.test(series) ? `${prov}${series}-${nums}` : `${prov}-${series} ${nums}`;
  }

  return cleaned.length <= 14 ? cleaned : '';
}

/**
 * Computes normalized gradient sharpness (0..100) for an RGBA plate crop
 * so the camera automatically picks the crispest frame before OCR.
 */
export function computeRgbaSharpness(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): number {
  if (width < 4 || height < 4 || rgba.length < width * height * 4) return 0;
  let sum = 0;
  let count = 0;
  const stride = Math.max(1, Math.floor(Math.min(width, height) / 48));
  for (let y = stride; y < height - stride; y += stride) {
    for (let x = stride; x < width - stride; x += stride) {
      const i = (y * width + x) * 4;
      const ir = (y * width + (x + stride)) * 4;
      const id = ((y + stride) * width + x) * 4;
      const lum = rgba[i] * 0.299 + rgba[i + 1] * 0.587 + rgba[i + 2] * 0.114;
      const lumR = rgba[ir] * 0.299 + rgba[ir + 1] * 0.587 + rgba[ir + 2] * 0.114;
      const lumD = rgba[id] * 0.299 + rgba[id + 1] * 0.587 + rgba[id + 2] * 0.114;
      sum += Math.abs(lum - lumR) + Math.abs(lum - lumD);
      count++;
    }
  }
  if (count === 0) return 0;
  return Math.max(0, Math.min(100, Math.round((sum / count) * 2.4)));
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
 * Perspective ground-plane mapping using a pinhole horizon projection.
 * On a flat road plane below horizonYNorm, ground distance is linear in 1 / (y - horizonYNorm).
 * Anchored so farYNorm -> 0m and nearYNorm -> zoneMeters.
 */
export function normYToGroundMeters(
  yNorm: number,
  zone: Pick<CvSpeedZoneConfig, 'farYNorm' | 'nearYNorm' | 'horizonYNorm' | 'zoneMeters'>
): number {
  const farDen = Math.max(0.03, zone.farYNorm - zone.horizonYNorm);
  const nearDen = Math.max(0.04, zone.nearYNorm - zone.horizonYNorm);
  const invFar = 1 / farDen;
  const invNear = 1 / nearDen;
  const span = invFar - invNear;
  if (Math.abs(span) < 1e-6) return 0;

  const yDen = Math.max(0.03, yNorm - zone.horizonYNorm);
  const invY = 1 / yDen;
  // As y moves downward (far -> near), 1/(y-h) decreases from invFar -> invNear
  return ((invFar - invY) / span) * zone.zoneMeters;
}

/**
 * Computes vehicle speed (km/h) from exact dual-line A–B section crossing time.
 * Rejects invalid or physically unrealistic spikes (< 1 km/h or > 220 km/h).
 */
export function computeDualLineSpeedKmh(zoneMeters: number, elapsedMs: number): number | null {
  if (
    !Number.isFinite(zoneMeters) ||
    !Number.isFinite(elapsedMs) ||
    zoneMeters <= 0 ||
    elapsedMs <= 0
  ) {
    return null;
  }
  const speedKmh = (zoneMeters / (elapsedMs / 1000)) * 3.6;
  if (!Number.isFinite(speedKmh) || speedKmh < 1 || speedKmh > 220) {
    return null;
  }
  return Math.round(speedKmh * 10) / 10;
}

export function formatSpeedLabelVi(
  speedKmh: number | null,
  isSpeeding = false,
  source: CvSpeedSource = null
): string {
  if (speedKmh === null || !Number.isFinite(speedKmh)) return '';
  const rounded = Math.round(speedKmh);
  if (isSpeeding) return `${rounded} km/h ! VƯỢT`;
  if (source === 'dual-line') return `${rounded} km/h ✓`;
  return `${rounded} km/h`;
}

function interpolateCrossTimestamp(
  y0: number,
  t0: number,
  y1: number,
  t1: number,
  lineY: number
): number {
  const dy = y1 - y0;
  if (Math.abs(dy) < 1e-6 || t1 <= t0) return t1;
  const frac = Math.max(0, Math.min(1, (lineY - y0) / dy));
  return t0 + frac * (t1 - t0);
}

/** Average real-world urban vehicle dimensions (meters) used for zero-config self-calibration */
const VEHICLE_DIMENSION_PRIORS: Record<
  string,
  { widthM: number; lengthM: number; heightM: number }
> = {
  car: { widthM: 1.78, lengthM: 4.3, heightM: 1.52 },
  motorcycle: { widthM: 0.74, lengthM: 1.95, heightM: 1.32 },
  motorbike: { widthM: 0.74, lengthM: 1.95, heightM: 1.32 },
  bus: { widthM: 2.45, lengthM: 9.8, heightM: 3.05 },
  truck: { widthM: 2.25, lengthM: 6.4, heightM: 2.6 },
  bicycle: { widthM: 0.6, lengthM: 1.72, heightM: 1.24 },
};

/** Approximate 2 * tan(vFOV / 2) for typical 26mm-eq smartphone/webcam lenses, compensated for digital zoom */
export function estimateTwoTanHalfVFov(frameAspect = 1, digitalZoom = 1): number {
  if (!Number.isFinite(frameAspect) || frameAspect <= 0) return 1.0;
  const base = frameAspect < 0.85 ? 1.28 : frameAspect > 1.2 ? 0.8 : 1.0;
  const zoom = Number.isFinite(digitalZoom) && digitalZoom >= 1 ? Math.min(8, digitalZoom) : 1;
  return base / zoom;
}

/**
 * Estimates pinhole camera-to-vehicle distance (meters) from bounding box height & zoom-corrected vFOV.
 */
export function estimateVehicleDistanceMeters(
  rawLabel: string,
  box: CvNormalizedBox,
  frameAspect = 1,
  digitalZoom = 1
): number | null {
  const sc = estimateVehicleMetersPerNorm(rawLabel, box, frameAspect);
  if (!sc) return null;
  const twoTan = estimateTwoTanHalfVFov(frameAspect, digitalZoom);
  const z = sc.heightM / Math.max(1e-4, twoTan * box.h);
  if (!Number.isFinite(z) || z < 1.2 || z > 160) return null;
  return Math.round(z * 10) / 10;
}

/**
 * Estimates real-world horizontal & vertical meters-per-normalized-unit from a detected vehicle box
 * using exact square-pixel geometry (accounting for frameAspect = videoWidth / videoHeight)
 * and urban physical dimension priors. Rejects tiny or edge-clipped boxes to prevent skew.
 */
export function estimateVehicleMetersPerNorm(
  rawLabel: string,
  box: CvNormalizedBox,
  frameAspect = 1
): { metersPerNormX: number; metersPerNormY: number; refSpanM: number; heightM: number } | null {
  const prior = VEHICLE_DIMENSION_PRIORS[(rawLabel || '').trim().toLowerCase()];
  if (!prior) return null;
  if (box.w < 0.035 || box.h < 0.045 || box.w > 0.88 || box.h > 0.88) return null;
  // Reject heavily edge-clipped vehicles whose visible size underestimates true dimensions
  if (box.x < 0.015 || box.x + box.w > 0.985 || box.y < 0.015 || box.y + box.h > 0.985) {
    return null;
  }
  const safeAspect = Number.isFinite(frameAspect) && frameAspect > 0.2 ? frameAspect : 1;
  // Convert normalized w/h into true physical pixel aspect ratio so portrait 9:16 doesn't look "sideways"
  const pixelAspect = (box.w / box.h) * safeAspect;
  const sideFactor = Math.max(0, Math.min(1, (pixelAspect - 0.85) / 1.35));
  const refSpanM = prior.widthM + (prior.lengthM - prior.widthM) * sideFactor;
  // Vertical height is far more invariant to viewing angle (front/rear/side) than width/length
  const metersPerNormY = prior.heightM / box.h;
  // Square-pixel metric invariant: 1 normX covers frameAspect * (meters per 1 normY)
  const metersPerNormX = metersPerNormY * safeAspect;
  if (!Number.isFinite(metersPerNormX) || !Number.isFinite(metersPerNormY)) return null;
  return { metersPerNormX, metersPerNormY, refSpanM, heightM: prior.heightM };
}

/**
 * Automatically infers the real-world ground corridor length (meters) between farYNorm and nearYNorm
 * using exact pinhole projection Z(y) = [H_v / (2*tan(vFOV/2)*h_v)] * [(anchorY - y_h) / (y - y_h)],
 * taking the median across confirmed visible vehicles for outlier resistance.
 */
export function estimateAutoZoneMeters(
  tracks: Array<Pick<CvTrackedObject, 'rawLabel' | 'category' | 'box' | 'hits'>>,
  zone: Pick<CvSpeedZoneConfig, 'farYNorm' | 'nearYNorm' | 'horizonYNorm' | 'frameAspect' | 'digitalZoom'>
): number | null {
  const estimates: number[] = [];
  const twoTanHalfVFov = estimateTwoTanHalfVFov(zone.frameAspect ?? 1, zone.digitalZoom ?? 1);
  const farDen = Math.max(0.05, zone.farYNorm - zone.horizonYNorm);
  const nearDen = Math.max(0.1, zone.nearYNorm - zone.horizonYNorm);
  if (nearDen <= farDen) return null;

  for (const tr of tracks) {
    if (tr.category !== 'vehicle' || tr.hits < 2) continue;
    const scale = estimateVehicleMetersPerNorm(tr.rawLabel, tr.box, zone.frameAspect ?? 1);
    if (!scale) continue;
    const anchorY = tr.box.y + tr.box.h;
    const anchorDen = anchorY - zone.horizonYNorm;
    if (anchorDen < 0.06 || anchorY > 0.98) continue;

    // Pinhole distance to vehicle's road-contact point (meters)
    const zVehicleM = scale.heightM / (twoTanHalfVFov * tr.box.h);
    const zFarM = zVehicleM * (anchorDen / farDen);
    const zNearM = zVehicleM * (anchorDen / nearDen);
    const zoneEst = zFarM - zNearM;
    if (Number.isFinite(zoneEst) && zoneEst >= 2.5 && zoneEst <= 45) {
      estimates.push(zoneEst);
    }
  }

  if (estimates.length === 0) return null;
  estimates.sort((a, b) => a - b);
  const mid = Math.floor(estimates.length / 2);
  const median =
    estimates.length % 2 === 1 ? estimates[mid] : (estimates[mid - 1] + estimates[mid]) / 2;
  return Math.round(median * 10) / 10;
}

/**
 * Estimates the vanishing horizon Y on a flat road plane from observed (anchorY, boxHeight/realHeight)
 * pairs using ordinary least squares: s = a * (anchorY - y_h) => y_h = -b / a.
 * Returns null unless sample spread and goodness-of-fit (R^2) are strong.
 */
export function estimateAutoHorizonY(
  samples: Array<{ anchorY: number; normHeightPerMeter: number }>,
  maxAllowedHorizonY: number
): number | null {
  const n = samples.length;
  if (n < 5) return null;
  let sumX = 0;
  let sumY = 0;
  for (const s of samples) {
    sumX += s.anchorY;
    sumY += s.normHeightPerMeter;
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let sXX = 0;
  let sXY = 0;
  let sYY = 0;
  for (const s of samples) {
    const dx = s.anchorY - meanX;
    const dy = s.normHeightPerMeter - meanY;
    sXX += dx * dx;
    sXY += dx * dy;
    sYY += dy * dy;
  }
  // Require meaningful depth spread across the frame so regression is well-conditioned
  if (sXX / n < 0.0025 || sYY <= 1e-9) return null;
  const slope = sXY / sXX;
  if (slope <= 0.08) return null;
  const r2 = (sXY * sXY) / (sXX * sYY);
  if (r2 < 0.45) return null;
  const intercept = meanY - slope * meanX;
  const horizonY = -intercept / slope;
  if (!Number.isFinite(horizonY)) return null;
  return Math.max(-0.1, Math.min(maxAllowedHorizonY, Math.round(horizonY * 1000) / 1000));
}

/**
 * Minimum-variance ordinary least squares velocity over a sliding window of ground samples,
 * plus fit residual RMSE so occlusion/ID-swap jumps are rejected cleanly.
 */
function computeWindowOlsVelocity(
  samples: Array<{ tMs: number; cx: number; zMeters: number }>
): { vzMetersPerSec: number; vCxPerSec: number; zRmseMeters: number; cxRmseNorm: number; dtMs: number } | null {
  const n = samples.length;
  if (n < 2) return null;
  const dtMs = samples[n - 1].tMs - samples[0].tMs;
  if (dtMs <= 0) return null;

  const t0 = samples[0].tMs;
  let sumT = 0;
  let sumZ = 0;
  let sumX = 0;
  for (const s of samples) {
    const tSec = (s.tMs - t0) / 1000;
    sumT += tSec;
    sumZ += s.zMeters;
    sumX += s.cx;
  }
  const meanT = sumT / n;
  const meanZ = sumZ / n;
  const meanX = sumX / n;
  let varT = 0;
  let covTZ = 0;
  let covTX = 0;
  for (const s of samples) {
    const dt = (s.tMs - t0) / 1000 - meanT;
    varT += dt * dt;
    covTZ += dt * (s.zMeters - meanZ);
    covTX += dt * (s.cx - meanX);
  }
  if (varT < 1e-6) return null;
  const vz = covTZ / varT;
  const vCx = covTX / varT;

  let zErrSq = 0;
  let xErrSq = 0;
  for (const s of samples) {
    const dt = (s.tMs - t0) / 1000 - meanT;
    const zErr = s.zMeters - (meanZ + vz * dt);
    const xErr = s.cx - (meanX + vCx * dt);
    zErrSq += zErr * zErr;
    xErrSq += xErr * xErr;
  }
  return {
    vzMetersPerSec: vz,
    vCxPerSec: vCx,
    zRmseMeters: Math.sqrt(zErrSq / n),
    cxRmseNorm: Math.sqrt(xErrSq / n),
    dtMs,
  };
}

/**
 * Outlier-resistant Theil-Sen median pairwise velocity estimator.
 * Immune to up to ~29% corrupted bounding-box edge jumps on handheld or busy traffic footage.
 */
function computeWindowTheilSenVelocity(
  samples: Array<{ tMs: number; cx: number; zMeters: number }>
): { vzMetersPerSec: number; vCxPerSec: number } | null {
  const n = samples.length;
  if (n < 3) return null;
  const vzSlopes: number[] = [];
  const vxSlopes: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    for (let j = i + 1; j < n; j++) {
      const dtSec = (samples[j].tMs - samples[i].tMs) / 1000;
      if (dtSec < 0.1) continue;
      vzSlopes.push((samples[j].zMeters - samples[i].zMeters) / dtSec);
      vxSlopes.push((samples[j].cx - samples[i].cx) / dtSec);
    }
  }
  if (vzSlopes.length < 2) return null;
  const median = (arr: number[]) => {
    arr.sort((a, b) => a - b);
    const mid = Math.floor(arr.length / 2);
    return arr.length % 2 === 1 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
  };
  return {
    vzMetersPerSec: median(vzSlopes),
    vCxPerSec: median(vxSlopes),
  };
}

/**
 * Predicts next-frame box position using elapsed-time-damped velocity (ByteTrack motion model).
 */
function predictTrackBox(tr: CvTrackedObject, nowMs?: number): CvNormalizedBox {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const dtMs =
    typeof nowMs === 'number' && Number.isFinite(nowMs) ? Math.max(0, nowMs - tr.lastSeenMs) : 0;
  // Assume ~100ms nominal step; damp extrapolated velocity smoothly so long gaps don't overshoot
  const stepScale = dtMs > 0 ? clamp(dtMs / 100, 0.4, 2.2) : 0.75;
  const coastDamp = tr.coasting ? 0.55 : 0.75;
  const factor = dtMs > 0 ? Math.min(1.65, stepScale * coastDamp) : 0.75;
  return {
    x: clamp(tr.box.x + tr.vx * factor, 0, Math.max(0, 1 - tr.box.w)),
    y: clamp(tr.box.y + tr.vy * factor, 0, Math.max(0, 1 - tr.box.h)),
    w: tr.box.w,
    h: tr.box.h,
  };
}

/**
 * Dynamically adapts CV detection interval (ms) based on real inference latency so Android
 * phones avoid overheating or dropping recording frames while desktop/flagship devices stay crisp.
 */
export function computeAdaptiveDetectIntervalMs(
  prevIntervalMs: number,
  inferDurationMs: number,
  tier: CvModelTier,
  isMobile: boolean
): number {
  const baseMin = tier === 'ultra' ? (isMobile ? 75 : 42) : isMobile ? 55 : 34;
  const baseMax = tier === 'ultra' ? (isMobile ? 220 : 140) : isMobile ? 165 : 105;
  if (!Number.isFinite(inferDurationMs) || inferDurationMs <= 0) {
    return Math.max(baseMin, Math.min(baseMax, Math.round(prevIntervalMs)));
  }
  // Keep inference duty cycle roughly <= 55% of frame loop budget
  const desired = Math.max(baseMin, Math.min(baseMax, inferDurationMs * (isMobile ? 2.1 : 1.7)));
  const alpha = desired > prevIntervalMs ? 0.35 : 0.16; // Back off faster than ramp up
  return Math.max(baseMin, Math.min(baseMax, Math.round(prevIntervalMs * (1 - alpha) + desired * alpha)));
}

/**
 * Finds the best spatial/size-matched vehicle track to intelligently re-acquire a user-locked
 * target after a brief occlusion or track ID handoff.
 */
export function findReacquisitionCandidate(
  tracks: CvTrackedObject[],
  hint: CvLockedTargetHint | null,
  nowMs: number,
  maxWindowMs = 1800
): CvTrackedObject | null {
  if (!hint || nowMs - hint.lastSeenMs > maxWindowMs) return null;
  let best: CvTrackedObject | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const tr of tracks) {
    if (tr.category !== hint.category || tr.hits < 2 || tr.coasting) continue;
    const cx = tr.box.x + tr.box.w / 2;
    const cy = tr.box.y + tr.box.h / 2;
    const dist = Math.hypot(cx - hint.cx, cy - hint.cy);
    const maxAllowedDist = Math.max(0.14, Math.hypot(hint.w, hint.h) * 0.9);
    if (dist > maxAllowedDist) continue;

    const areaHint = Math.max(0.0004, hint.w * hint.h);
    const areaCand = Math.max(0.0004, tr.box.w * tr.box.h);
    const areaRatio = Math.max(areaHint / areaCand, areaCand / areaHint);
    if (areaRatio > 2.4) continue;

    const labelPenalty = tr.rawLabel === hint.rawLabel ? 0 : 0.08;
    const cost = dist + (areaRatio - 1) * 0.09 + labelPenalty;
    if (cost < bestScore) {
      bestScore = cost;
      best = tr;
    }
  }
  return best;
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
  private speedConfig: CvSpeedZoneConfig = { ...CV_DEFAULT_SPEED_ZONE };
  private autoCalibrated = false;
  private autoCalibrationSamples = 0;
  private horizonSamples: Array<{ anchorY: number; normHeightPerMeter: number }> = [];
  private trackRecordedSpeed = new Map<number, number>();
  private speedingTrackIds = new Set<number>();
  private counts: CvSessionCounts = {
    vehicles: 0,
    persons: 0,
    trafficSignals: 0,
    objects: 0,
    total: 0,
    lineCrossForward: 0,
    lineCrossReverse: 0,
    speedMeasuredCount: 0,
    speedSumKmh: 0,
    speedAvgKmh: 0,
    maxSpeedKmh: 0,
    speedingCount: 0,
  };

  constructor(
    private readonly iouThreshold = 0.25,
    private readonly emaAlpha = 0.52,
    private readonly maxStaleMs = 550,
    private readonly tripwireY = CV_TRIPWIRE_Y_NORM
  ) {}

  setSpeedConfig(partial: Partial<CvSpeedZoneConfig>): void {
    const prev = this.speedConfig;
    const explicitManualZone =
      partial.zoneMeters !== undefined && partial.autoCalibrate !== true;
    const next: CvSpeedZoneConfig = {
      ...prev,
      ...partial,
      // If caller supplies explicit zoneMeters without autoCalibrate:true, keep deterministic fixed scale
      autoCalibrate:
        partial.autoCalibrate !== undefined
          ? partial.autoCalibrate
          : explicitManualZone
          ? false
          : prev.autoCalibrate,
    };
    // Ensure valid geometry ordering (horizon < far < near)
    if (next.nearYNorm <= next.farYNorm + 0.08) {
      next.nearYNorm = Math.min(0.95, next.farYNorm + 0.08);
    }
    const geometryChanged =
      !next.autoCalibrate &&
      (Math.abs(prev.zoneMeters - next.zoneMeters) > 0.01 ||
        Math.abs(prev.farYNorm - next.farYNorm) > 0.001 ||
        Math.abs(prev.nearYNorm - next.nearYNorm) > 0.001 ||
        Math.abs(prev.horizonYNorm - next.horizonYNorm) > 0.001);

    this.speedConfig = next;

    if (geometryChanged) {
      for (const tr of this.tracks) {
        tr.zoneEnterY = null;
        tr.zoneEnterMs = null;
        tr.speedSamples = [];
        tr.speedLocked = false;
      }
    }

    // Re-evaluate speeding visual badge immediately if user changes limit
    if (prev.speedLimitKmh !== next.speedLimitKmh) {
      for (const tr of this.tracks) {
        if (tr.speedKmh !== null) {
          tr.isSpeeding = tr.speedKmh > next.speedLimitKmh;
          if (tr.isSpeeding && !this.speedingTrackIds.has(tr.id) && tr.speedSource === 'dual-line') {
            this.speedingTrackIds.add(tr.id);
            this.counts.speedingCount = this.speedingTrackIds.size;
          }
        }
      }
    }
  }

  getSpeedConfig(): CvSpeedZoneConfig {
    return { ...this.speedConfig };
  }

  /**
   * Re-arms speed measurement (dual-line trap + sliding window) for a single locked vehicle
   * without resetting session-wide counts or other tracks.
   */
  rearmTrackSpeed(trackId: number): boolean {
    const tr = this.tracks.find((t) => t.id === trackId);
    if (!tr || tr.category !== 'vehicle') return false;
    tr.zoneEnterY = null;
    tr.zoneEnterMs = null;
    tr.speedSamples = [];
    tr.speedLocked = false;
    tr.speedSource = null;
    tr.speedKmh = null;
    tr.speedAvgKmh = null;
    tr.speedSampleCount = 0;
    tr.speedErrorMarginKmh = null;
    tr.speedConfidence = 0;
    tr.isSpeeding = false;
    return true;
  }

  isSpeedAutoCalibrated(): boolean {
    return this.autoCalibrated;
  }

  reset(): void {
    this.tracks = [];
    this.nextId = 1;
    this.autoCalibrated = false;
    this.autoCalibrationSamples = 0;
    this.horizonSamples = [];
    this.trackRecordedSpeed.clear();
    this.speedingTrackIds.clear();
    this.counts = {
      vehicles: 0,
      persons: 0,
      trafficSignals: 0,
      objects: 0,
      total: 0,
      lineCrossForward: 0,
      lineCrossReverse: 0,
      speedMeasuredCount: 0,
      speedSumKmh: 0,
      speedAvgKmh: 0,
      maxSpeedKmh: 0,
      speedingCount: 0,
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
    highScoreThreshold = 0.34,
    options?: { lockedTrackId?: number | null }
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
      const anchorY = det.box.y + det.box.h;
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
        prevAnchorY: anchorY,
        crossedTripwire: false,
        trafficLightState: det.label.toLowerCase() === 'traffic light' ? 'unknown' : undefined,
        speedKmh: null,
        speedPeakKmh: null,
        speedSource: null,
        speedSamples:
          info.category === 'vehicle' && !this.speedConfig.cameraShaking
            ? [{ tMs: nowMs, cx, anchorY, boxH: det.box.h }]
            : [],
        zoneEnterY: null,
        zoneEnterMs: null,
        isSpeeding: false,
        speedLocked: false,
        speedConfidence: 0,
        speedAvgKmh: null,
        speedSampleCount: 0,
        speedErrorMarginKmh: null,
        distanceMeters:
          info.category === 'vehicle'
            ? estimateVehicleDistanceMeters(
                det.label,
                det.box,
                this.speedConfig.frameAspect ?? 1,
                this.speedConfig.digitalZoom ?? 1
              )
            : null,
        coasting: false,
        missedFrames: 0,
      });
    }

    // Mark unmatched tracks honestly as coasting; give user-locked vehicle extra occlusion TTL
    const lockedId = options?.lockedTrackId ?? null;
    const lockedGraceMs = Math.max(this.maxStaleMs, 1150);
    for (const tr of this.tracks) {
      if (matchedTrackIds.has(tr.id)) {
        tr.coasting = false;
        tr.missedFrames = 0;
      } else {
        tr.coasting = true;
        tr.missedFrames = (tr.missedFrames ?? 0) + 1;
        // Gently decay predicted velocity while coasting to prevent box drift across empty space
        tr.vx *= 0.86;
        tr.vy *= 0.86;
        if (tr.id === lockedId && nowMs - tr.lastSeenMs <= lockedGraceMs) {
          tr.box = predictTrackBox(tr, nowMs);
        }
      }
    }

    // Prune stale tracks beyond occlusion grace TTL (extended solely for active user lock)
    this.tracks = this.tracks.filter((tr) => {
      const ttl = lockedId !== null && tr.id === lockedId ? lockedGraceMs : this.maxStaleMs;
      return nowMs - tr.lastSeenMs <= ttl;
    });

    // Zero-config self-calibration: adapt horizon & corridor scale smoothly from detected vehicle dimensions
    if (this.speedConfig.enabled && this.speedConfig.autoCalibrate && !this.speedConfig.cameraShaking) {
      const aspect = this.speedConfig.frameAspect ?? 1;
      for (const tr of this.tracks) {
        if (tr.category !== 'vehicle' || tr.hits < 2) continue;
        const sc = estimateVehicleMetersPerNorm(tr.rawLabel, tr.box, aspect);
        if (!sc) continue;
        const anchorY = tr.box.y + tr.box.h;
        if (anchorY < 0.2 || anchorY > 0.96) continue;
        this.horizonSamples.push({ anchorY, normHeightPerMeter: tr.box.h / sc.heightM });
        if (this.horizonSamples.length > 28) this.horizonSamples.shift();
      }
      const maxH = Math.min(0.36, this.speedConfig.farYNorm - 0.08);
      const estH = estimateAutoHorizonY(this.horizonSamples, maxH);
      if (estH !== null) {
        const nextH = this.speedConfig.horizonYNorm * 0.85 + estH * 0.15;
        this.speedConfig.horizonYNorm = Math.round(nextH * 1000) / 1000;
      }

      const estZone = estimateAutoZoneMeters(this.tracks, this.speedConfig);
      if (estZone !== null) {
        const alpha = this.autoCalibrationSamples < 5 ? 0.25 : 0.08;
        const blended = this.speedConfig.zoneMeters * (1 - alpha) + estZone * alpha;
        this.speedConfig.zoneMeters = Math.max(2.5, Math.min(45, Math.round(blended * 10) / 10));
        this.autoCalibrationSamples += 1;
        if (this.autoCalibrationSamples >= 3) {
          this.autoCalibrated = true;
        }
      }
    }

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
      const predicted = predictTrackBox(tr, nowMs);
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
      const prevSeenMs = tr.lastSeenMs;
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

      // Exponentially decay old votes so early 1-2 frame misclassifications clear quickly
      for (const lbl of Object.keys(tr.labelVotes)) {
        const nextVote = tr.labelVotes[lbl] * 0.86;
        if (nextVote < 0.08) delete tr.labelVotes[lbl];
        else tr.labelVotes[lbl] = nextVote;
      }
      tr.labelVotes[det.label] = (tr.labelVotes[det.label] || 0) + det.score;

      let winningLabel = tr.rawLabel;
      let bestVote = tr.labelVotes[tr.rawLabel] || 0;
      for (const [lbl, vote] of Object.entries(tr.labelVotes)) {
        if (vote > bestVote) {
          bestVote = vote;
          winningLabel = lbl;
        }
      }
      // Hysteresis: require clear margin before switching an established track label
      const currentVote = tr.labelVotes[tr.rawLabel] || 0;
      if (
        winningLabel !== tr.rawLabel &&
        tr.hits >= 2 &&
        bestVote < currentVote * 1.12 &&
        bestVote - currentVote < 0.25
      ) {
        winningLabel = tr.rawLabel;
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

      // Perspective-compensated vehicle speed estimation (dual-line trap + sliding flow)
      if (this.speedConfig.enabled && tr.category === 'vehicle') {
        this.updateVehicleSpeed(tr, prevAnchorY, prevSeenMs, nextAnchorY, trailCx, nowMs);
      }

      matchedTrackIds.add(tr.id);
      usedDet.add(pair.detIdx);
    }

    return detections.filter((_, idx) => !usedDet.has(idx));
  }

  private updateVehicleSpeed(
    tr: CvTrackedObject,
    prevAnchorY: number,
    prevSeenMs: number,
    nextAnchorY: number,
    nextCx: number,
    nowMs: number
  ): void {
    const cfg = this.speedConfig;

    // Camera-shake rejection: freeze speed updates so handheld motion never creates fake spikes
    if (cfg.cameraShaking) {
      tr.speedSamples = [];
      return;
    }

    // Drop stale samples if a frame stall/tab-switch gap occurred (> 800 ms)
    const lastSample = tr.speedSamples[tr.speedSamples.length - 1];
    if (lastSample && nowMs - lastSample.tMs > 800) {
      tr.speedSamples = [];
      tr.zoneEnterY = null;
      tr.zoneEnterMs = null;
    }

    // Drop stale entry timestamps (e.g., stopped vehicle sitting in zone > 12s)
    if (tr.zoneEnterMs !== null && nowMs - tr.zoneEnterMs > 12000) {
      tr.zoneEnterY = null;
      tr.zoneEnterMs = null;
    }

    // Continuously refresh zoom-compensated pinhole distance for locked radar HUD
    tr.distanceMeters = estimateVehicleDistanceMeters(
      tr.rawLabel,
      tr.box,
      cfg.frameAspect ?? 1,
      cfg.digitalZoom ?? 1
    );

    const acceptDualLineSpeed = (dualKmh: number): boolean => {
      if (!cfg.autoCalibrate) {
        this.recordVehicleSpeed(tr, dualKmh, 'dual-line', true, 96, 2);
        return true;
      }
      // Cross-validate dual-line trap speed against steady OLS/Theil-Sen flow estimate to reject occlusion jumps
      const hasSteadyFlow =
        tr.speedSource === 'flow' && tr.speedKmh !== null && tr.speedSamples.length >= 4;
      if (hasSteadyFlow && tr.speedKmh !== null) {
        const ratio = dualKmh / Math.max(1, tr.speedKmh);
        if (ratio > 2.6 || ratio < 0.35) {
          return false; // Reject corrupted crossing caused by ID/box jump
        }
        const fused = Math.round((dualKmh * 0.8 + tr.speedKmh * 0.2) * 10) / 10;
        const conf = this.autoCalibrated ? 93 : 78;
        const margin = this.autoCalibrated ? 4 : 6;
        this.recordVehicleSpeed(tr, fused, 'dual-line', true, conf, margin);
        return true;
      }
      const conf = this.autoCalibrated ? 90 : 74;
      const margin = this.autoCalibrated ? 4 : 6;
      this.recordVehicleSpeed(tr, dualKmh, 'dual-line', true, conf, margin);
      return true;
    };

    // Mode 1: High-accuracy Dual-Line Section Speed Trap (A: farY <-> B: nearY)
    if (!tr.speedLocked) {
      const crossedFar =
        (prevAnchorY < cfg.farYNorm && nextAnchorY >= cfg.farYNorm) ||
        (prevAnchorY > cfg.farYNorm && nextAnchorY <= cfg.farYNorm);
      const crossedNear =
        (prevAnchorY < cfg.nearYNorm && nextAnchorY >= cfg.nearYNorm) ||
        (prevAnchorY > cfg.nearYNorm && nextAnchorY <= cfg.nearYNorm);

      if (crossedFar) {
        const crossMs = interpolateCrossTimestamp(
          prevAnchorY,
          prevSeenMs,
          nextAnchorY,
          nowMs,
          cfg.farYNorm
        );
        if (tr.zoneEnterY === cfg.nearYNorm && tr.zoneEnterMs !== null) {
          const dualKmh = computeDualLineSpeedKmh(cfg.zoneMeters, crossMs - tr.zoneEnterMs);
          if (dualKmh !== null && acceptDualLineSpeed(dualKmh)) {
            return;
          }
          tr.zoneEnterY = cfg.farYNorm;
          tr.zoneEnterMs = crossMs;
        } else if (tr.zoneEnterY === null) {
          tr.zoneEnterY = cfg.farYNorm;
          tr.zoneEnterMs = crossMs;
        }
      } else if (crossedNear) {
        const crossMs = interpolateCrossTimestamp(
          prevAnchorY,
          prevSeenMs,
          nextAnchorY,
          nowMs,
          cfg.nearYNorm
        );
        if (tr.zoneEnterY === cfg.farYNorm && tr.zoneEnterMs !== null) {
          const dualKmh = computeDualLineSpeedKmh(cfg.zoneMeters, crossMs - tr.zoneEnterMs);
          if (dualKmh !== null && acceptDualLineSpeed(dualKmh)) {
            return;
          }
          tr.zoneEnterY = cfg.nearYNorm;
          tr.zoneEnterMs = crossMs;
        } else if (tr.zoneEnterY === null) {
          tr.zoneEnterY = cfg.nearYNorm;
          tr.zoneEnterMs = crossMs;
        }
      }
    }

    // Mode 2: Smooth OLS sliding-window perspective-flow instant speed (active before 2nd line)
    tr.speedSamples.push({ tMs: nowMs, cx: nextCx, anchorY: nextAnchorY, boxH: tr.box.h });
    while (tr.speedSamples.length > 2 && nowMs - tr.speedSamples[0].tMs > 1400) {
      tr.speedSamples.shift();
    }

    if (!tr.speedLocked && tr.speedSamples.length >= 2) {
      const dtWindow = nowMs - tr.speedSamples[0].tMs;
      if (dtWindow >= 280) {
        const projected = tr.speedSamples.map((s) => ({
          tMs: s.tMs,
          cx: s.cx,
          zMeters: normYToGroundMeters(s.anchorY, cfg),
        }));
        const ols = computeWindowOlsVelocity(projected);
        if (ols) {
          // Use median boxH across the sliding window so approaching/receding cars scale accurately
          const sortedH = tr.speedSamples.map((s) => s.boxH).sort((a, b) => a - b);
          const midBoxH = sortedH[Math.floor(sortedH.length / 2)];
          const refBox = { ...tr.box, h: midBoxH };
          const vehicleScale = cfg.autoCalibrate
            ? estimateVehicleMetersPerNorm(tr.rawLabel, refBox, cfg.frameAspect ?? 1)
            : null;
          let metersPerNormX: number;
          if (vehicleScale) {
            metersPerNormX = vehicleScale.metersPerNormX;
          } else {
            const safeAspect = cfg.frameAspect && cfg.frameAspect > 0.2 ? cfg.frameAspect : 1;
            const midY = (tr.speedSamples[0].anchorY + nextAnchorY) / 2;
            const localDepthScale =
              (cfg.nearYNorm - cfg.horizonYNorm) / Math.max(0.06, midY - cfg.horizonYNorm);
            metersPerNormX = cfg.zoneMeters * 0.62 * safeAspect * localDepthScale;
          }

          // Residual + innovation linearity gate: reject sudden box swaps/occlusions without leverage dilution
          const lateralRmseM = ols.cxRmseNorm * metersPerNormX;
          const totalRmseM = Math.hypot(ols.zRmseMeters, lateralRmseM);
          let innovationM = 0;
          if (tr.speedSamples.length >= 4) {
            const prevProj = projected.slice(0, -1);
            const currPt = projected[projected.length - 1];
            const prevLast = prevProj[prevProj.length - 1];
            const stepSec = (currPt.tMs - prevLast.tMs) / 1000;
            const prevOls = computeWindowOlsVelocity(prevProj);
            if (prevOls && stepSec > 0 && stepSec <= 0.45) {
              const dtFromStart = (currPt.tMs - prevProj[0].tMs) / 1000;
              const meanT =
                prevProj.reduce((acc, s) => acc + (s.tMs - prevProj[0].tMs) / 1000, 0) /
                prevProj.length;
              const meanZ = prevProj.reduce((acc, s) => acc + s.zMeters, 0) / prevProj.length;
              const meanX = prevProj.reduce((acc, s) => acc + s.cx, 0) / prevProj.length;
              const predZ = meanZ + prevOls.vzMetersPerSec * (dtFromStart - meanT);
              const predX = meanX + prevOls.vCxPerSec * (dtFromStart - meanT);
              innovationM = Math.hypot(
                currPt.zMeters - predZ,
                (currPt.cx - predX) * metersPerNormX
              );
            }
          }
          if (tr.speedSamples.length >= 4 && (totalRmseM > 1.15 || innovationM > 1.35)) {
            tr.speedSamples = tr.speedSamples.slice(-2);
            return;
          }

          // Robust velocity fusion: blend outlier-immune Theil-Sen median slope with OLS
          const theilSen = computeWindowTheilSenVelocity(projected);
          const vzFused = theilSen
            ? theilSen.vzMetersPerSec * 0.6 + ols.vzMetersPerSec * 0.4
            : ols.vzMetersPerSec;
          const vCxFused = theilSen
            ? theilSen.vCxPerSec * 0.6 + ols.vCxPerSec * 0.4
            : ols.vCxPerSec;
          const vxMetersPerSec = vCxFused * metersPerNormX;
          const speedMetersPerSec = Math.hypot(vzFused, vxMetersPerSec);
          const rawKmh = speedMetersPerSec * 3.6;

          // Compute live reliability score (0..100) from calibration, window duration & fit smoothness
          const windowScore = Math.min(1, dtWindow / 750);
          const smoothScore = Math.max(0, Math.min(1, 1 - totalRmseM / 1.1));
          const calibBonus = !cfg.autoCalibrate ? 16 : this.autoCalibrated ? 14 : 0;
          const confidence = Math.round(
            Math.max(25, Math.min(89, 40 + windowScore * 20 + smoothScore * 14 + calibBonus))
          );
          const estMargin = Math.max(
            3,
            Math.min(12, Math.round((!cfg.autoCalibrate ? 4 : this.autoCalibrated ? 5 : 8) + totalRmseM * 3))
          );

          // Suppress tiny stationary detection jitter & decay stopped flow vehicles cleanly
          if (!Number.isFinite(rawKmh) || rawKmh < 2.8) {
            if (tr.speedKmh !== null) {
              const decayed = tr.speedKmh * 0.5;
              if (decayed < 2.5) {
                tr.speedKmh = null;
                tr.isSpeeding = false;
                tr.speedConfidence = 0;
              } else {
                tr.speedKmh = Math.round(decayed * 10) / 10;
                tr.isSpeeding = tr.speedKmh > cfg.speedLimitKmh && confidence >= 65;
                tr.speedConfidence = Math.min(tr.speedConfidence, confidence);
              }
            }
          } else if (rawKmh <= 220) {
            const smoothed =
              tr.speedKmh === null ? rawKmh : tr.speedKmh * 0.6 + rawKmh * 0.4;
            const rounded = Math.round(smoothed * 10) / 10;
            const shouldCountStat = tr.speedSamples.length >= 4 && dtWindow >= 480 && confidence >= 58;
            this.recordVehicleSpeed(tr, rounded, 'flow', shouldCountStat, confidence, estMargin);
          }
        }
      }
    }
  }

  private recordVehicleSpeed(
    tr: CvTrackedObject,
    speedKmh: number,
    source: 'dual-line' | 'flow',
    updateSessionStats = true,
    confidence = source === 'dual-line' ? 92 : 70,
    errorMarginKmh = source === 'dual-line' ? 3 : 6
  ): void {
    tr.speedKmh = speedKmh;
    tr.speedSource = source;
    tr.speedConfidence = confidence;
    tr.speedErrorMarginKmh = errorMarginKmh;
    if (source === 'dual-line') {
      tr.speedLocked = true;
      tr.speedAvgKmh = speedKmh;
      tr.speedSampleCount = (tr.speedSampleCount || 0) + 1;
    } else if (confidence >= 52) {
      const prevCount = tr.speedSampleCount || 0;
      const prevAvg = tr.speedAvgKmh ?? speedKmh;
      const nextCount = prevCount + 1;
      tr.speedAvgKmh = Math.round(((prevAvg * prevCount + speedKmh) / nextCount) * 10) / 10;
      tr.speedSampleCount = nextCount;
    }
    tr.speedPeakKmh = tr.speedPeakKmh === null ? speedKmh : Math.max(tr.speedPeakKmh, speedKmh);
    // Gate speeding violation badges on reliability so transient low-confidence flickers never false-alarm
    tr.isSpeeding = speedKmh > this.speedConfig.speedLimitKmh && confidence >= 65;

    if (!updateSessionStats) return;

    const prevRecorded = this.trackRecordedSpeed.get(tr.id);
    if (prevRecorded !== undefined) {
      this.counts.speedSumKmh += speedKmh - prevRecorded;
    } else {
      this.counts.speedMeasuredCount += 1;
      this.counts.speedSumKmh += speedKmh;
    }
    this.trackRecordedSpeed.set(tr.id, speedKmh);
    this.counts.speedAvgKmh =
      this.counts.speedMeasuredCount > 0
        ? Math.round((this.counts.speedSumKmh / this.counts.speedMeasuredCount) * 10) / 10
        : 0;

    let maxKmh = 0;
    for (const v of this.trackRecordedSpeed.values()) {
      if (v > maxKmh) maxKmh = v;
    }
    this.counts.maxSpeedKmh = maxKmh;

    if (tr.isSpeeding) {
      this.speedingTrackIds.add(tr.id);
    } else if (source === 'dual-line') {
      this.speedingTrackIds.delete(tr.id);
    }
    this.counts.speedingCount = this.speedingTrackIds.size;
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

  // Estimate global camera ego-motion from upper background band (sky/buildings/trees)
  // so busy rush-hour traffic on a tripod does NOT falsely trigger "Rung máy" shake lock.
  let cameraShakeScore = 0;
  if (prevGray && prevGray.length === count && height >= 16) {
    const bgRows = Math.max(8, Math.floor(height * 0.34));
    let bgDiffSum = 0;
    let bgCount = 0;
    for (let row = 0; row < bgRows; row++) {
      const off = row * width;
      for (let col = 0; col < width; col++) {
        const diff = Math.abs(gray[off + col] - prevGray[off + col]);
        if (diff > 10) bgDiffSum += diff;
        bgCount++;
      }
    }
    cameraShakeScore =
      bgCount > 0 ? Math.max(0, Math.min(100, Math.round((bgDiffSum / (bgCount * 22)) * 100))) : 0;
  }
  const isCameraShaking = cameraShakeScore > 58;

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
      cameraShakeScore,
      isCameraShaking,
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
    speedZone?: CvSpeedZoneConfig;
    compactScale?: number;
    lockedTrackId?: number | null;
    plateReadout?: CvLockedPlateReadout | null;
    showPlateRoi?: boolean;
    hideUnconfirmedNoise?: boolean;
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

  // Ultra-clean automatic speed indicator: subtle side calibration ticks + shake-only pill (zero road clutter)
  const sz = options.speedZone;
  if (sz?.enabled) {
    const isShaking = Boolean(sz.cameraShaking);
    if (isShaking) {
      ctx.save();
      const badgeFont = Math.max(9, Math.round(12 * scale));
      const badgeText = 'Rung máy · tạm khóa đo tốc độ';
      ctx.font = `600 ${badgeFont}px ${fontFamily}`;
      const padX = Math.max(7, Math.round(10 * scale));
      const pillH = Math.max(18, Math.round(badgeFont * 1.65));
      const pillW = Math.min(destWidth - 24, ctx.measureText(badgeText).width + padX * 2);
      const pillX = Math.max(12, (destWidth - pillW) / 2);
      const pillY = Math.round(destHeight * 0.14);
      drawRoundedPill(ctx, pillX, pillY, pillW, pillH, Math.round(pillH / 2));
      ctx.fillStyle = 'rgba(24, 10, 14, 0.84)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
      ctx.lineWidth = Math.max(1, scale);
      ctx.stroke();
      ctx.fillStyle = '#fda4af';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
      ctx.restore();
    } else {
      // Minimal 8px side ticks normally; subtle dashed A–B timing corridor when a vehicle is locked
      const farPx = ((sz.farYNorm - cropNorm.sy) / cropNorm.sh) * destHeight;
      const nearPx = ((sz.nearYNorm - cropNorm.sy) / cropNorm.sh) * destHeight;
      const tickLen = Math.max(6, Math.round(10 * scale));
      const hasLockedTarget =
        options.lockedTrackId !== undefined && options.lockedTrackId !== null;
      ctx.save();
      if (hasLockedTarget) {
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.42)';
        ctx.lineWidth = Math.max(1, 1.3 * scale);
        ctx.setLineDash([Math.max(4, Math.round(6 * scale)), Math.max(4, Math.round(6 * scale))]);
        const tagFont = Math.max(9, Math.round(10.5 * scale));
        ctx.font = `700 ${tagFont}px "JetBrains Mono", ${fontFamily}`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'right';
        const lines: Array<{ yPx: number; label: string }> = [
          { yPx: farPx, label: `A · 0m` },
          { yPx: nearPx, label: `B · ${sz.zoneMeters.toFixed(1)}m` },
        ];
        for (const ln of lines) {
          if (ln.yPx < 16 || ln.yPx > destHeight - 16) continue;
          ctx.beginPath();
          ctx.moveTo(0, ln.yPx);
          ctx.lineTo(destWidth, ln.yPx);
          ctx.stroke();
          ctx.fillStyle = 'rgba(110, 231, 183, 0.85)';
          ctx.fillText(ln.label, destWidth - Math.round(6 * scale), ln.yPx - Math.round(8 * scale));
        }
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.34)';
        ctx.lineWidth = Math.max(1, 1.4 * scale);
        for (const yPx of [farPx, nearPx]) {
          if (yPx < 16 || yPx > destHeight - 16) continue;
          ctx.beginPath();
          ctx.moveTo(0, yPx);
          ctx.lineTo(tickLen, yPx);
          ctx.moveTo(destWidth - tickLen, yPx);
          ctx.lineTo(destWidth, yPx);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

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
    const isLocked = options.lockedTrackId !== undefined && options.lockedTrackId !== null && tr.id === options.lockedTrackId;
    if (options.hideUnconfirmedNoise && !isLocked && tr.hits < 2 && tr.score < 0.56) {
      continue;
    }

    const mapped = mapVideoBoxToCoverViewport(
      tr.box,
      cropNorm,
      destWidth,
      destHeight,
      Boolean(options.mirrorX)
    );
    if (!mapped) continue;

    const isCoasting = Boolean(tr.coasting);
    const accentHex = isLocked ? '#10b981' : tr.isSpeeding ? '#ef4444' : tr.colorHex;
    const drawAlpha = isCoasting ? (isLocked ? 0.8 : 0.56) : 1;
    ctx.save();
    ctx.globalAlpha = drawAlpha;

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
      ctx.strokeStyle = `${accentHex}88`;
      ctx.lineWidth = Math.max(1.5, 2.2 * scale);
      ctx.stroke();
      ctx.restore();
    }

    const { x, y, w, h } = mapped;
    const arm = Math.max(
      Math.round(8 * scale),
      Math.min(Math.round(24 * scale), Math.min(w, h) * 0.28)
    );

    // Soft translucent category wash (crimson tint when speeding)
    ctx.fillStyle = `${accentHex}14`;
    ctx.fillRect(x, y, w, h);

    // Subtle full perimeter hairline (dashed when temporarily coasting during occlusion)
    if (isCoasting) {
      ctx.setLineDash([Math.max(4, Math.round(5 * scale)), Math.max(3, Math.round(4 * scale))]);
    }
    ctx.strokeStyle = `${accentHex}${isCoasting ? '88' : '45'}`;
    ctx.lineWidth = Math.max(1, scale);
    ctx.strokeRect(x, y, w, h);
    if (isCoasting) {
      ctx.setLineDash([]);
    }

    // Crisp ADAS corner brackets
    ctx.strokeStyle = accentHex;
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
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, Math.max(1.8, 2.4 * scale), 0, Math.PI * 2);
    ctx.fill();

    if (options.showLabels !== false) {
      const idPart = options.showTrackingId !== false ? `#${tr.id} ` : '';
      const scorePct = Math.round(tr.score * 100);
      const arrowPart = tr.directionArrow ? ` ${tr.directionArrow}` : '';
      const hasSpeed = tr.category === 'vehicle' && tr.speedKmh !== null && tr.speedConfidence >= 40;
      const speedLabel = hasSpeed
        ? formatSpeedLabelVi(tr.speedKmh, tr.isSpeeding, tr.speedSource)
        : '';
      const lockedExtra =
        isLocked && hasSpeed
          ? `${
              tr.speedErrorMarginKmh !== null && tr.speedErrorMarginKmh !== undefined
                ? ` ±${tr.speedErrorMarginKmh}`
                : ''
            }${
              tr.distanceMeters !== null && tr.distanceMeters !== undefined
                ? ` · ~${tr.distanceMeters.toFixed(0)}m`
                : ''
            }`
          : '';
      const coastNote = isCoasting && isLocked ? ' · giữ khóa' : '';
      const mainText = hasSpeed
        ? `${idPart}${tr.labelVi} · `
        : `${idPart}${tr.labelVi} · ${scorePct}%${arrowPart}${coastNote}`;
      const suffixText = hasSpeed ? `${speedLabel}${lockedExtra}${arrowPart}${coastNote}` : '';

      const hasSignalDot =
        Boolean(tr.trafficLightState) && tr.trafficLightState !== 'unknown';
      const dotSpace = hasSignalDot ? Math.round(12 * scale) : 0;

      ctx.font = `700 ${labelFontSize}px ${fontFamily}`;
      const padX = Math.max(5, Math.round(7 * scale));
      const pillH = Math.max(16, Math.round(labelFontSize * 1.48));
      const mainW = ctx.measureText(mainText).width;
      const suffixW = suffixText ? ctx.measureText(suffixText).width : 0;
      const pillW = Math.min(destWidth - 8, mainW + suffixW + padX * 2 + dotSpace);
      const pillX = Math.max(2, Math.min(destWidth - pillW - 2, x));
      const pillY = y >= pillH + 4 ? y - pillH - 3 : Math.min(destHeight - pillH - 2, y + 3);

      drawRoundedPill(ctx, pillX, pillY, pillW, pillH, Math.round(5 * scale));
      ctx.fillStyle = tr.isSpeeding ? 'rgba(32, 8, 12, 0.92)' : 'rgba(7, 10, 16, 0.86)';
      ctx.fill();
      ctx.strokeStyle = `${accentHex}b8`;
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
      ctx.fillText(mainText, pillX + padX + dotSpace, pillY + pillH / 2 + 0.5);

      if (suffixText) {
        ctx.fillStyle = tr.isSpeeding
          ? '#fca5a5'
          : tr.speedSource === 'dual-line'
          ? '#86efac'
          : '#fcd34d';
        ctx.fillText(suffixText, pillX + padX + dotSpace + mainW, pillY + pillH / 2 + 0.5);
      }
    }

    // Locked vehicle tactical plate ROI + live OCR plate badge
    if (isLocked && isLockableVehicleTrack(tr)) {
      const pulseW = Math.max(2, lineW * 1.35);
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.92)';
      ctx.lineWidth = pulseW;
      ctx.setLineDash([Math.max(5, Math.round(7 * scale)), Math.max(3, Math.round(5 * scale))]);
      ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);
      ctx.setLineDash([]);

      if (options.showPlateRoi !== false) {
        const roiNorm = estimateVehiclePlateRoi(tr.rawLabel, tr.box);
        const roiPx = mapVideoBoxToCoverViewport(
          roiNorm,
          cropNorm,
          destWidth,
          destHeight,
          Boolean(options.mirrorX)
        );
        if (roiPx) {
          ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
          ctx.fillRect(roiPx.x, roiPx.y, roiPx.w, roiPx.h);
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = Math.max(1.5, 2.2 * scale);
          const ra = Math.max(4, Math.min(12 * scale, Math.min(roiPx.w, roiPx.h) * 0.35));
          ctx.beginPath();
          ctx.moveTo(roiPx.x, roiPx.y + ra);
          ctx.lineTo(roiPx.x, roiPx.y);
          ctx.lineTo(roiPx.x + ra, roiPx.y);
          ctx.moveTo(roiPx.x + roiPx.w - ra, roiPx.y);
          ctx.lineTo(roiPx.x + roiPx.w, roiPx.y);
          ctx.lineTo(roiPx.x + roiPx.w, roiPx.y + ra);
          ctx.moveTo(roiPx.x + roiPx.w, roiPx.y + roiPx.h - ra);
          ctx.lineTo(roiPx.x + roiPx.w, roiPx.y + roiPx.h);
          ctx.lineTo(roiPx.x + roiPx.w - ra, roiPx.y + roiPx.h);
          ctx.moveTo(roiPx.x + ra, roiPx.y + roiPx.h);
          ctx.lineTo(roiPx.x, roiPx.y + roiPx.h);
          ctx.lineTo(roiPx.x, roiPx.y + roiPx.h - ra);
          ctx.stroke();

          // Render crisp high-contrast license plate readout badge below ROI
          const readout = options.plateReadout;
          const plateLabel =
            readout?.plateText
              ? `BIỂN ${readout.plateText}`
              : readout?.status === 'scanning'
              ? 'ĐANG ĐỌC BIỂN...'
              : readout?.status === 'offline'
              ? 'ĐÃ KHÓA XE (OFFLINE)'
              : 'ĐÃ KHÓA VÙNG BIỂN';
          const pf = Math.max(10, Math.round(13.5 * scale));
          ctx.font = `800 ${pf}px "JetBrains Mono", ${fontFamily}`;
          const ppX = Math.max(6, Math.round(8 * scale));
          const ppH = Math.max(18, Math.round(pf * 1.62));
          const ppW = Math.min(destWidth - 10, ctx.measureText(plateLabel).width + ppX * 2);
          const ppXPos = Math.max(4, Math.min(destWidth - ppW - 4, roiPx.x + (roiPx.w - ppW) / 2));
          const ppYPos = Math.min(destHeight - ppH - 4, roiPx.y + roiPx.h + 4);

          drawRoundedPill(ctx, ppXPos, ppYPos, ppW, ppH, Math.round(5 * scale));
          ctx.fillStyle = readout?.plateText
            ? 'rgba(254, 243, 199, 0.96)'
            : 'rgba(15, 23, 42, 0.92)';
          ctx.fill();
          ctx.strokeStyle = readout?.plateText ? '#0f172a' : '#fbbf24';
          ctx.lineWidth = Math.max(1.2, 1.5 * scale);
          ctx.stroke();

          ctx.fillStyle = readout?.plateText ? '#0f172a' : '#fde68a';
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'left';
          ctx.fillText(plateLabel, ppXPos + ppX, ppYPos + ppH / 2 + 0.5);
        }
      }
      ctx.restore();
    }
    ctx.restore();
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

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const wasmBases = isOffline
    ? [MEDIAPIPE_LOCAL_WASM_URL]
    : [MEDIAPIPE_LOCAL_WASM_URL, MEDIAPIPE_WASM_CDN];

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
