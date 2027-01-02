import type { ReviewAnalysisMode } from './types';
import type { CivicTakeMetadata } from './civicTelemetryEngine';
import type { RecordedHighlightMeta } from './smartHighlightEngine';

export type LiveAspectPreset = '9:16' | '16:9';

export interface LiveShotCue {
  index: number;
  startSec: number;
  endSec: number;
  shotTitle: string;
  framingTip: string;
  cameraMovement: string;
  spokenLine: string;
}

export interface LiveCoachPlan {
  mode: ReviewAnalysisMode;
  title: string;
  teleprompterScript: string;
  openingChecklist: string[];
  shots: LiveShotCue[];
}

export interface LiveFrameAuditResult {
  lightingVerdict: 'GOOD' | 'TOO_DARK' | 'OVEREXPOSED' | 'BACKLIT';
  framingVerdict: 'BALANCED' | 'TOO_CLOSE' | 'TOO_FAR' | 'OFF_CENTER';
  readinessScore: number;
  summary: string;
  actionableFixes: string[];
  recommendedZoom?: number;
  recommendedLookPreset?: CinemaLookPresetId;
  recommendedVector?: CameraDirectionVector;
}

export interface FrameLuminanceTelemetry {
  avgLuma: number; // 0..255
  shadowRatio: number; // 0..1
  highlightRatio: number; // 0..1
  centerDelta: number; // center luma - border luma (negative implies backlit)
  status: 'OPTIMAL' | 'LOW_LIGHT' | 'HARSH_HIGHLIGHT' | 'BACKLIT';
  labelVi: string;
}

export interface RecordedTakeItem {
  id: string;
  file: File;
  url: string;
  durationSec: number;
  sizeBytes: number;
  mimeType: string;
  aspectPreset: LiveAspectPreset;
  createdAt: number;
  label: string;
  civicTelemetry?: CivicTakeMetadata;
  highlightMeta?: RecordedHighlightMeta;
}

/**
 * Selects the highest-compatibility MediaRecorder MIME type & extension for live camera capture.
 * Prefers hardware-friendly H.264/MP4 when available (Safari / Chromium >=120),
 * falling back cleanly to VP9/VP8 WebM.
 */
export function selectCameraRecorderMimeType(
  isTypeSupported?: (mime: string) => boolean
): { mimeType: string; ext: 'mp4' | 'webm' } {
  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];

  if (typeof isTypeSupported === 'function') {
    for (const candidate of candidates) {
      try {
        if (isTypeSupported(candidate.mimeType)) {
          return candidate;
        }
      } catch {
        // Continue trying next supported codec
      }
    }
  }

  return { mimeType: 'video/webm', ext: 'webm' };
}

/**
 * Computes real pixel exposure & backlighting telemetry from sampled RGBA frame bytes.
 */
export function analyzeFrameLuminanceFromRgba(
  rgba: ArrayLike<number>,
  width: number,
  height: number
): FrameLuminanceTelemetry {
  const pixelCount = Math.max(1, Math.min(Math.floor(rgba.length / 4), width * height));
  if (width <= 0 || height <= 0 || rgba.length < 4) {
    return {
      avgLuma: 128,
      shadowRatio: 0,
      highlightRatio: 0,
      centerDelta: 0,
      status: 'OPTIMAL',
      labelVi: 'Ánh sáng ổn định',
    };
  }

  let lumaSum = 0;
  let shadowCount = 0;
  let highlightCount = 0;
  let centerSum = 0;
  let centerCount = 0;
  let borderSum = 0;
  let borderCount = 0;

  const cxMin = Math.floor(width * 0.25);
  const cxMax = Math.ceil(width * 0.75);
  const cyMin = Math.floor(height * 0.2);
  const cyMax = Math.ceil(height * 0.8);

  for (let i = 0; i < pixelCount; i++) {
    const offset = i * 4;
    const r = rgba[offset] ?? 0;
    const g = rgba[offset + 1] ?? 0;
    const b = rgba[offset + 2] ?? 0;
    // Rec.709 relative luminance
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    lumaSum += luma;

    if (luma < 26) shadowCount++;
    if (luma > 240) highlightCount++;

    const x = i % width;
    const y = Math.floor(i / width);
    if (x >= cxMin && x <= cxMax && y >= cyMin && y <= cyMax) {
      centerSum += luma;
      centerCount++;
    } else {
      borderSum += luma;
      borderCount++;
    }
  }

  const avgLuma = Math.round(lumaSum / pixelCount);
  const shadowRatio = Number((shadowCount / pixelCount).toFixed(3));
  const highlightRatio = Number((highlightCount / pixelCount).toFixed(3));
  const centerAvg = centerCount > 0 ? centerSum / centerCount : avgLuma;
  const borderAvg = borderCount > 0 ? borderSum / borderCount : avgLuma;
  const centerDelta = Math.round(centerAvg - borderAvg);

  if (centerDelta <= -42 && borderAvg > 145) {
    return {
      avgLuma,
      shadowRatio,
      highlightRatio,
      centerDelta,
      status: 'BACKLIT',
      labelVi: 'Ngược sáng nhẹ — xoay mặt về phía nguồn sáng',
    };
  }
  if (avgLuma < 58 || shadowRatio > 0.45) {
    return {
      avgLuma,
      shadowRatio,
      highlightRatio,
      centerDelta,
      status: 'LOW_LIGHT',
      labelVi: 'Thiếu sáng — bật thêm đèn hoặc tăng bù sáng',
    };
  }
  if (avgLuma > 212 || highlightRatio > 0.35) {
    return {
      avgLuma,
      shadowRatio,
      highlightRatio,
      centerDelta,
      status: 'HARSH_HIGHLIGHT',
      labelVi: 'Cháy sáng gắt — giảm bù sáng hoặc tránh đèn rọi thẳng',
    };
  }

  return {
    avgLuma,
    shadowRatio,
    highlightRatio,
    centerDelta,
    status: 'OPTIMAL',
    labelVi: 'Ánh sáng đạt chuẩn quay Studio',
  };
}

/**
 * Computes word count and realistic teleprompter read duration in seconds.
 */
export function estimateSpeechDurationSec(script: string, wordsPerMinute = 155): {
  wordCount: number;
  durationSec: number;
} {
  const words = String(script || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const safeWpm = Math.max(80, Math.min(260, Number(wordsPerMinute) || 155));
  if (words.length === 0) {
    return { wordCount: 0, durationSec: 0 };
  }
  const durationSec = Math.max(2, Math.round((words.length / safeWpm) * 60));
  return { wordCount: words.length, durationSec };
}

/**
 * Computes smooth teleprompter scroll speed (px/sec) calibrated to actual scrollable distance & WPM.
 */
export function computeTeleprompterScrollRatePxPerSec(params: {
  wordCount: number;
  wordsPerMinute: number;
  scrollHeightPx: number;
  viewportHeightPx: number;
}): number {
  const scrollablePx = Math.max(0, params.scrollHeightPx - params.viewportHeightPx);
  if (scrollablePx <= 0 || params.wordCount <= 0) return 0;

  const safeWpm = Math.max(80, Math.min(260, Number(params.wordsPerMinute) || 155));
  const readDurationSec = Math.max(4, (params.wordCount / safeWpm) * 60);
  // Subtle lead factor (1.03) keeps active reading line slightly above middle
  return Number(((scrollablePx / readDurationSec) * 1.03).toFixed(2));
}

/**
 * Formats seconds into crisp MM:SS studio recording clock string.
 */
export function formatRecordingClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Generates clean, filesystem-safe filename for captured live takes.
 */
export function buildRecordedClipFilename(
  reviewMode: ReviewAnalysisMode,
  takeNumber: number,
  ext: 'mp4' | 'webm'
): string {
  const safeTake = Math.max(1, Math.floor(takeNumber || 1));
  const modeSlug =
    reviewMode === 'crypto' ||
    reviewMode === 'civic' ||
    reviewMode === 'realestate' ||
    reviewMode === 'normal'
      ? reviewMode
      : 'product';
  return `reviewstudio-live-${modeSlug}-take${safeTake}.${ext}`;
}

/**
 * Computes source crop rectangle so any landscape/portrait camera stream cleanly fills
 * either 9:16 vertical (TikTok) or 16:9 landscape canvas output without stretching distortion,
 * optionally applying smooth center digital zoom (1.0x .. 2.5x).
 */
export function computeAspectCropRect(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
  zoomFactor = 1
): { sx: number; sy: number; sw: number; sh: number } {
  const srcW = Math.max(1, sourceWidth);
  const srcH = Math.max(1, sourceHeight);
  const srcRatio = srcW / srcH;
  const targetRatio = Math.max(0.1, targetWidth / Math.max(1, targetHeight));
  const safeZoom = Math.max(1, Math.min(3, Number(zoomFactor) || 1));

  let baseSw = srcW;
  let baseSh = srcH;
  let baseSx = 0;
  let baseSy = 0;

  if (srcRatio > targetRatio) {
    // Source is wider than target -> crop left & right evenly
    baseSw = srcH * targetRatio;
    baseSx = (srcW - baseSw) / 2;
  } else {
    // Source is taller than target -> crop top & bottom (bias slightly toward upper-center for faces)
    baseSh = srcW / targetRatio;
    baseSy = (srcH - baseSh) * 0.42;
  }

  const sw = Math.max(1, Math.round(baseSw / safeZoom));
  const sh = Math.max(1, Math.round(baseSh / safeZoom));
  const sx = Math.max(0, Math.round(baseSx + (baseSw - sw) / 2));
  const sy = Math.max(0, Math.round(baseSy + (baseSh - sh) / 2));

  return { sx, sy, sw, sh };
}

/**
 * Resolves optimal capture canvas dimensions for 9:16 portrait or 16:9 landscape.
 * Uses smooth 720x1280 when preferMobileFast720p is enabled or source is 720p,
 * and crisp 1080x1920 Full HD on desktop >=1400px sources.
 */
export function resolveCanvasCaptureResolution(
  sourceWidth: number,
  sourceHeight: number,
  aspectPreset: LiveAspectPreset,
  preferMobileFast720p = false
): { width: number; height: number } {
  const longEdge = Math.max(sourceWidth || 0, sourceHeight || 0);
  const isFullHdSource = !preferMobileFast720p && longEdge >= 1400;
  if (aspectPreset === '9:16') {
    return isFullHdSource ? { width: 1080, height: 1920 } : { width: 720, height: 1280 };
  }
  return isFullHdSource ? { width: 1920, height: 1080 } : { width: 1280, height: 720 };
}

/**
 * Returns 'none' when color calibration sliders are at neutral default so Canvas 2D
 * avoids expensive CPU software pixel-shader passes per frame.
 */
export function buildCanvasFilterCss(
  brightnessPct: number,
  contrastPct: number,
  warmthPct: number
): string {
  const b = Math.round(brightnessPct);
  const c = Math.round(contrastPct);
  const w = Math.round(warmthPct);
  if (b === 100 && c === 100 && w === 0) {
    return 'none';
  }
  return `brightness(${b}%) contrast(${c}%) sepia(${Math.max(0, w)}%) saturate(${100 + Math.round(w * 0.6)}%)`;
}

export type CameraLensPosition = 'front' | 'back' | 'external';

export interface ClassifiedCameraDevice {
  deviceId: string;
  rawLabel: string;
  friendlyLabel: string;
  position: CameraLensPosition;
  isAuxiliaryLens: boolean;
}

/**
 * Classifies browser videoinput MediaDeviceInfo entries into Front (selfie), Back (rear),
 * or External lenses with clean Vietnamese labels and auxiliary-sensor detection.
 */
export function classifyCameraDevices(
  devices: ReadonlyArray<{ deviceId: string; label?: string; kind?: string }>
): ClassifiedCameraDevice[] {
  const videoInputs = devices.filter((d) => !d.kind || d.kind === 'videoinput');
  let frontCount = 0;
  let backCount = 0;
  let externalCount = 0;

  return videoInputs.map((d, idx) => {
    const raw = (d.label || '').trim();
    const lower = raw.toLowerCase();

    const isBack =
      /\bback\b|\brear\b|environment|facing back|mặt sau|camera sau|\bsau\b/i.test(lower);
    const isFront =
      !isBack &&
      /\bfront\b|selfie|facing front|facetime|integrated|built-in|trước|user/i.test(lower);

    const isAuxiliaryLens = /macro|depth|tof|infrared|\bir\b|bokeh|tele|telephoto|mono/i.test(
      lower
    );

    let position: CameraLensPosition = 'external';
    if (isBack) position = 'back';
    else if (isFront) position = 'front';
    else if (videoInputs.length === 1) position = 'front';

    let friendlyLabel = raw;
    if (position === 'front') {
      frontCount += 1;
      friendlyLabel =
        frontCount === 1 ? 'Camera Trước (Selfie)' : `Camera Trước #${frontCount}`;
    } else if (position === 'back') {
      backCount += 1;
      const lensHint = /ultra|0\.5|rộng/i.test(lower)
        ? 'Góc Rộng'
        : isAuxiliaryLens
          ? 'Ống Kính Phụ'
          : 'Góc Chính';
      friendlyLabel =
        backCount === 1
          ? `Camera Sau (${lensHint})`
          : `Camera Sau #${backCount} (${lensHint})`;
    } else {
      externalCount += 1;
      friendlyLabel = raw || `Camera Ngoài #${externalCount || idx + 1}`;
    }

    return {
      deviceId: d.deviceId,
      rawLabel: raw || friendlyLabel,
      friendlyLabel,
      position,
      isAuxiliaryLens,
    };
  });
}

function scoreCameraLensPriority(cam: ClassifiedCameraDevice): number {
  const lower = cam.rawLabel.toLowerCase();
  let score = 0;
  if (!cam.isAuxiliaryLens) score += 100;
  if (/ultra|0\.5x|0\.5\b/i.test(lower)) score -= 25;
  if (/tele|zoom|2x|3x|5x|periscope/i.test(lower)) score -= 35;
  if (/camera2\s*0\b|\bmain\b|\bprimary\b|\b1x\b|\bwide\b/i.test(lower)) score += 30;
  if (/camera2\s*1\b/i.test(lower) && cam.position === 'front') score += 20;
  return score;
}

/**
 * Selects the best matching physical camera deviceId when switching between Front and Back lens.
 * Prefers primary wide-angle lenses (camera2 0 / main) over auxiliary/ultrawide/macro sensors.
 */
export function pickBestDeviceForLens(
  classified: ReadonlyArray<ClassifiedCameraDevice>,
  targetLens: 'front' | 'back',
  currentDeviceId?: string
): ClassifiedCameraDevice | null {
  const exactMatches = classified.filter((c) => c.position === targetLens);
  if (exactMatches.length > 0) {
    const sorted = [...exactMatches].sort(
      (a, b) => scoreCameraLensPriority(b) - scoreCameraLensPriority(a)
    );
    const nonCurrentPrimary = sorted.find(
      (c) => !c.isAuxiliaryLens && c.deviceId && c.deviceId !== currentDeviceId
    );
    const primary = sorted.find((c) => !c.isAuxiliaryLens);
    const other = sorted.find((c) => c.deviceId && c.deviceId !== currentDeviceId);
    return nonCurrentPrimary || primary || other || sorted[0];
  }

  // Fallback on multi-camera systems with generic unlabeled devices: cycle to another camera
  if (classified.length > 1) {
    const alternate = classified.find((c) => c.deviceId && c.deviceId !== currentDeviceId);
    return alternate || null;
  }

  return null;
}

export interface LensSwitchAttempt {
  label: string;
  constraints: MediaTrackConstraints;
}

/**
 * Builds an ordered constraint fallback chain for switching Front <-> Back cameras cleanly:
 * 1) Hardware-calibrated facingMode exact (routes directly to primary rear/selfie camera on iOS/Android)
 * 2) Ranked physical deviceId fallback (handles desktop multi-webcams or Android devices needing explicit ID)
 * 3) Soft facingMode ideal 720p fallback (prevents OverconstrainedError stalls)
 */
export function buildLensSwitchConstraintPlan(params: {
  targetLens: 'front' | 'back';
  preferFhd: boolean;
  explicitDeviceId?: string;
  fallbackDeviceId?: string;
}): LensSwitchAttempt[] {
  const targetFacing: 'user' | 'environment' =
    params.targetLens === 'back' ? 'environment' : 'user';
  const idealWidth = params.preferFhd ? 1920 : 1280;
  const idealHeight = params.preferFhd ? 1080 : 720;

  const plan: LensSwitchAttempt[] = [];

  if (params.explicitDeviceId) {
    plan.push({
      label: 'explicit-device',
      constraints: {
        deviceId: { exact: params.explicitDeviceId },
        width: { ideal: idealWidth },
        height: { ideal: idealHeight },
        frameRate: { ideal: 30 },
      },
    });
  }

  plan.push({
    label: 'exact-facing',
    constraints: {
      facingMode: { exact: targetFacing },
      width: { ideal: idealWidth },
      height: { ideal: idealHeight },
      frameRate: { ideal: 30 },
    },
  });

  if (params.fallbackDeviceId && params.fallbackDeviceId !== params.explicitDeviceId) {
    plan.push({
      label: 'ranked-device',
      constraints: {
        deviceId: { exact: params.fallbackDeviceId },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 },
      },
    });
  }

  plan.push({
    label: 'ideal-facing-720p',
    constraints: {
      facingMode: { ideal: targetFacing },
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
  });

  return plan;
}

export interface AutoExposureCorrection {
  brightnessPct: number;
  contrastPct: number;
  warmthPct: number;
  reasonVi: string;
}

/**
 * Computes subtle, natural Smart Auto Exposure & Tone adjustments from real luminance telemetry.
 * Keeps neutral fast-path (100/100/0 -> CSS 'none') when scene illumination is already balanced.
 */
export function computeAutoExposureCorrection(
  telemetry: FrameLuminanceTelemetry
): AutoExposureCorrection {
  if (telemetry.status === 'BACKLIT') {
    return {
      brightnessPct: 118,
      contrastPct: 106,
      warmthPct: 4,
      reasonVi: 'Tự nâng sáng bù ngược sáng',
    };
  }
  if (telemetry.status === 'LOW_LIGHT' || telemetry.avgLuma < 82) {
    const deficit = Math.max(0, 90 - telemetry.avgLuma);
    const brightnessPct = Math.min(126, 108 + Math.round(deficit * 0.35));
    return {
      brightnessPct,
      contrastPct: 105,
      warmthPct: 4,
      reasonVi: `Tự bù thiếu sáng (+${brightnessPct - 100}%)`,
    };
  }
  if (telemetry.status === 'HARSH_HIGHLIGHT' || telemetry.avgLuma > 210) {
    return {
      brightnessPct: 90,
      contrastPct: 98,
      warmthPct: 0,
      reasonVi: 'Tự hạ sáng chống cháy vùng sáng',
    };
  }

  return {
    brightnessPct: 100,
    contrastPct: 100,
    warmthPct: 0,
    reasonVi: 'Ánh sáng chuẩn tự nhiên',
  };
}

export interface HardwareCameraCapabilitiesSummary {
  supportsContinuousFocus: boolean;
  supportsContinuousExposure: boolean;
  supportsContinuousWhiteBalance: boolean;
  supportsTorch: boolean;
  zoomRange: { min: number; max: number; step: number } | null;
}

/**
 * Inspects native WebRTC MediaTrackCapabilities so Cinema Pro can drive real hardware AF/AE/AWB,
 * optical zoom, and rear flash torch whenever supported by the device driver.
 */
export function inspectHardwareCameraCapabilities(
  capabilities: Record<string, unknown> | null | undefined
): HardwareCameraCapabilitiesSummary {
  if (!capabilities || typeof capabilities !== 'object') {
    return {
      supportsContinuousFocus: false,
      supportsContinuousExposure: false,
      supportsContinuousWhiteBalance: false,
      supportsTorch: false,
      zoomRange: null,
    };
  }

  const focusModes = Array.isArray(capabilities.focusMode) ? capabilities.focusMode : [];
  const exposureModes = Array.isArray(capabilities.exposureMode) ? capabilities.exposureMode : [];
  const wbModes = Array.isArray(capabilities.whiteBalanceMode)
    ? capabilities.whiteBalanceMode
    : [];

  const rawZoom = capabilities.zoom as
    | { min?: number; max?: number; step?: number }
    | undefined;
  const zoomRange =
    rawZoom &&
    typeof rawZoom.min === 'number' &&
    typeof rawZoom.max === 'number' &&
    rawZoom.max > rawZoom.min
      ? {
          min: rawZoom.min,
          max: rawZoom.max,
          step: typeof rawZoom.step === 'number' && rawZoom.step > 0 ? rawZoom.step : 0.1,
        }
      : null;

  return {
    supportsContinuousFocus: focusModes.includes('continuous'),
    supportsContinuousExposure: exposureModes.includes('continuous'),
    supportsContinuousWhiteBalance: wbModes.includes('continuous'),
    supportsTorch: Boolean(capabilities.torch),
    zoomRange,
  };
}

/**
 * Hysteresis guard for Hands-Free Voice-Activated Recording:
 * requires sustained speech above thresholdDb so brief room clicks never false-start recording.
 */
export function evaluateVoiceTriggerFrame(params: {
  db: number;
  thresholdDb?: number;
  consecutiveActiveFrames: number;
  requiredFrames?: number;
}): { nextActiveFrames: number; shouldStartRecording: boolean } {
  const threshold = params.thresholdDb ?? -34;
  const required = Math.max(1, params.requiredFrames ?? 3);

  if (params.db >= threshold) {
    const next = params.consecutiveActiveFrames + 1;
    return {
      nextActiveFrames: next,
      shouldStartRecording: next >= required,
    };
  }

  return {
    nextActiveFrames: 0,
    shouldStartRecording: false,
  };
}

export type CinemaLookPresetId = 'natural' | 'beauty' | 'cinema' | 'interior' | 'vivid';

export interface CinemaLookPreset {
  id: CinemaLookPresetId;
  label: string;
  brightnessPct: number;
  contrastPct: number;
  warmthPct: number;
}

export const CINEMA_LOOK_PRESETS: ReadonlyArray<CinemaLookPreset> = [
  { id: 'natural', label: 'Gốc', brightnessPct: 100, contrastPct: 100, warmthPct: 0 },
  { id: 'beauty', label: 'Mịn da', brightnessPct: 107, contrastPct: 96, warmthPct: 6 },
  { id: 'cinema', label: 'Điện ảnh', brightnessPct: 98, contrastPct: 114, warmthPct: 8 },
  { id: 'interior', label: 'Nội thất HDR', brightnessPct: 112, contrastPct: 108, warmthPct: 3 },
  { id: 'vivid', label: 'Sắc nét', brightnessPct: 103, contrastPct: 110, warmthPct: 4 },
];

export function getCinemaLookPreset(id: CinemaLookPresetId): CinemaLookPreset {
  return CINEMA_LOOK_PRESETS.find((p) => p.id === id) || CINEMA_LOOK_PRESETS[0];
}

/**
 * Hands-Free Silence Auto-Stop guard:
 * tracks whether user has spoken during the active recording, then signals clean stop
 * after sustained silence (~3.2s at 90ms ticks) so solo creators don't walk to tap Stop.
 */
export function evaluateSilenceAutoStopFrame(params: {
  db: number;
  speechThresholdDb?: number;
  silenceThresholdDb?: number;
  elapsedSec: number;
  hadSpeech: boolean;
  consecutiveSilentFrames: number;
  requiredSilentFrames?: number;
}): {
  nextHadSpeech: boolean;
  nextSilentFrames: number;
  shouldStopRecording: boolean;
} {
  const speechThresh = params.speechThresholdDb ?? -34;
  const silenceThresh = params.silenceThresholdDb ?? -44;
  const requiredSilent = Math.max(5, params.requiredSilentFrames ?? 36);

  if (params.db >= speechThresh) {
    return {
      nextHadSpeech: true,
      nextSilentFrames: 0,
      shouldStopRecording: false,
    };
  }

  if (!params.hadSpeech || params.elapsedSec < 2) {
    return {
      nextHadSpeech: params.hadSpeech,
      nextSilentFrames: 0,
      shouldStopRecording: false,
    };
  }

  if (params.db <= silenceThresh) {
    const nextSilent = params.consecutiveSilentFrames + 1;
    return {
      nextHadSpeech: true,
      nextSilentFrames: nextSilent,
      shouldStopRecording: nextSilent >= requiredSilent,
    };
  }

  return {
    nextHadSpeech: true,
    nextSilentFrames: 0,
    shouldStopRecording: false,
  };
}

/**
 * Normalizes portrait gyroscope roll (gamma in degrees) for subtle 0° horizon leveling guide.
 */
export function computeHorizonLevelStatus(rawGammaDeg: number): {
  tiltDeg: number;
  isLevel: boolean;
} {
  if (!Number.isFinite(rawGammaDeg)) {
    return { tiltDeg: 0, isLevel: true };
  }
  const rounded = Math.round(rawGammaDeg * 10) / 10;
  const clamped = Math.max(-18, Math.min(18, rounded));
  return {
    tiltDeg: clamped,
    isLevel: Math.abs(clamped) <= 1.5,
  };
}

export type CameraDirectionVector =
  | 'hold'
  | 'pan-left'
  | 'pan-right'
  | 'tilt-up'
  | 'tilt-down'
  | 'push-in'
  | 'pull-out'
  | 'orbit';

export interface SmartCameraDirectionGuide {
  id: string;
  vector: CameraDirectionVector;
  shortLabelVi: string;
  detailTipVi: string;
  recommendedZoom: number;
  paceVi: string;
}

const MODE_DIRECTION_PRESETS: Record<ReviewAnalysisMode, SmartCameraDirectionGuide[]> = {
  product: [
    {
      id: 'prod-hold',
      vector: 'hold',
      shortLabelVi: 'Giữ máy ngang tầm mắt',
      detailTipVi: 'Đặt sản phẩm ở vùng 1/3 giữa khung, giữ tay chắc 3s mở đầu.',
      recommendedZoom: 1.0,
      paceVi: 'Giữ tĩnh · 3s',
    },
    {
      id: 'prod-push',
      vector: 'push-in',
      shortLabelVi: 'Đẩy máy vào cận chi tiết',
      detailTipVi: 'Tiến nhẹ máy hoặc bấm Zoom mượt để soi rõ chất liệu & tem nhãn.',
      recommendedZoom: 1.8,
      paceVi: 'Mượt · 2.5s',
    },
    {
      id: 'prod-pan',
      vector: 'pan-right',
      shortLabelVi: 'Lia ngang chậm sang phải',
      detailTipVi: 'Quét đều từ trái qua phải giữ khoảng cách không đổi để khoe form.',
      recommendedZoom: 1.5,
      paceVi: 'Chậm đều · 3s',
    },
    {
      id: 'prod-pull',
      vector: 'pull-out',
      shortLabelVi: 'Lùi máy ra toàn cảnh chốt',
      detailTipVi: 'Mở rộng khung hình cho thấy trọn bộ sản phẩm và ngữ cảnh sử dụng.',
      recommendedZoom: 1.0,
      paceVi: 'Lùi mượt · 2.5s',
    },
  ],
  realestate: [
    {
      id: 're-pan',
      vector: 'pan-right',
      shortLabelVi: 'Lia toàn cảnh từ trái sang phải',
      detailTipVi: 'Giữ đường chân trời xanh thăng bằng và lia chậm để không nhòe tường.',
      recommendedZoom: 1.0,
      paceVi: 'Rất chậm · 4s',
    },
    {
      id: 're-push',
      vector: 'push-in',
      shortLabelVi: 'Bước tiến thẳng vào không gian',
      detailTipVi: 'Đi chậm gót chân chạm trước dẫn người xem vào phòng khách/ban công.',
      recommendedZoom: 1.3,
      paceVi: 'Tiến đều · 3s',
    },
    {
      id: 're-tilt',
      vector: 'tilt-up',
      shortLabelVi: 'Ngước máy từ sàn lên trần/view',
      detailTipVi: 'Khoe chiều cao trần và tầm nhìn cửa sổ mà không nghiêng trục dọc.',
      recommendedZoom: 1.0,
      paceVi: 'Ngước chậm · 3s',
    },
    {
      id: 're-orbit',
      vector: 'orbit',
      shortLabelVi: 'Xoay vòng cung quanh nội thất',
      detailTipVi: 'Di chuyển vòng cung nhẹ giữ vật điểm nhấn luôn nằm ở tâm khung.',
      recommendedZoom: 1.5,
      paceVi: 'Xoay êm · 3s',
    },
  ],
  crypto: [
    {
      id: 'cr-hold',
      vector: 'hold',
      shortLabelVi: 'Giữ tĩnh thẳng màn hình',
      detailTipVi: 'Tránh rung tay để chữ và số trên biểu đồ hiển thị sắc nét.',
      recommendedZoom: 1.3,
      paceVi: 'Cố định · 3s',
    },
    {
      id: 'cr-push',
      vector: 'push-in',
      shortLabelVi: 'Phóng cận vùng nến & kháng cự',
      detailTipVi: 'Tập trung vào vùng giá quan trọng giúp người xem đọc rõ ngay trên điện thoại.',
      recommendedZoom: 2.0,
      paceVi: 'Zoom mượt · 2s',
    },
    {
      id: 'cr-pan',
      vector: 'pan-right',
      shortLabelVi: 'Lia theo xu hướng giá sang phải',
      detailTipVi: 'Dẫn mắt người xem từ đỉnh/đáy quá khứ tới cây nến hiện tại.',
      recommendedZoom: 1.6,
      paceVi: 'Lia chậm · 3s',
    },
  ],
  civic: [
    {
      id: 'cv-hold',
      vector: 'hold',
      shortLabelVi: 'Giữ cố định lấy bối cảnh rộng',
      detailTipVi: 'Thu trọn làn đường, biển báo và vạch kẻ để đủ bằng chứng khách quan.',
      recommendedZoom: 1.0,
      paceVi: 'Giữ chắc · 3s',
    },
    {
      id: 'cv-pan',
      vector: 'pan-left',
      shortLabelVi: 'Lia quét theo hướng di chuyển',
      detailTipVi: 'Lia đều tay bám sát diễn biến thực tế mà không giật khung.',
      recommendedZoom: 1.2,
      paceVi: 'Bám đều · 3s',
    },
    {
      id: 'cv-push',
      vector: 'push-in',
      shortLabelVi: 'Zoom cận mốc vị trí / biển hiệu',
      detailTipVi: 'Phóng to điểm nhận diện quan trọng sau khi đã lấy xong toàn cảnh.',
      recommendedZoom: 2.0,
      paceVi: 'Zoom rõ · 2s',
    },
  ],
  normal: [
    {
      id: 'vlog-hold',
      vector: 'hold',
      shortLabelVi: 'Giữ khung ngang tầm mắt',
      detailTipVi: 'Để mắt ở đường 1/3 trên, chừa khoảng thoáng trên đỉnh đầu.',
      recommendedZoom: 1.0,
      paceVi: 'Tự nhiên · 3s',
    },
    {
      id: 'vlog-push',
      vector: 'push-in',
      shortLabelVi: 'Đẩy nhẹ cận biểu cảm',
      detailTipVi: 'Tăng kết nối cảm xúc ở câu nhấn quan trọng bằng zoom cận mượt.',
      recommendedZoom: 1.5,
      paceVi: 'Mượt · 2.5s',
    },
    {
      id: 'vlog-orbit',
      vector: 'orbit',
      shortLabelVi: 'Xoay nhẹ giới thiệu không gian',
      detailTipVi: 'Xoay cổ tay êm từ gương mặt sang bối cảnh xung quanh.',
      recommendedZoom: 1.0,
      paceVi: 'Êm · 3s',
    },
  ],
};

export function getSmartCameraDirections(
  mode: ReviewAnalysisMode
): SmartCameraDirectionGuide[] {
  return MODE_DIRECTION_PRESETS[mode] || MODE_DIRECTION_PRESETS.product;
}

/**
 * Parses AI Coach cameraMovement & framingTip prose into a concrete HUD vector & recommended focal zoom.
 */
export function parseCameraMovementGuide(
  movementText: string,
  shotTitle = '',
  framingTip = ''
): SmartCameraDirectionGuide {
  const combined = `${movementText} ${shotTitle} ${framingTip}`.toLowerCase();

  let vector: CameraDirectionVector = 'hold';
  let shortLabelVi = 'Giữ máy ổn định';
  let paceVi = 'Cố định';
  let recommendedZoom = 1.0;

  if (/lùi|ra xa|toàn cảnh|wide|pull\s*out|zoom\s*out|mở rộng/i.test(combined)) {
    vector = 'pull-out';
    shortLabelVi = 'Lùi máy mở toàn cảnh';
    paceVi = 'Lùi mượt · 2.5s';
    recommendedZoom = 1.0;
  } else if (/đẩy|tiến|cận|zoom\s*vào|zoom\s*in|push\s*in|close[\s-]*up|macro|chi tiết|soi rõ/i.test(combined)) {
    vector = 'push-in';
    shortLabelVi = 'Đẩy vào cận chi tiết';
    paceVi = 'Mượt · 2.5s';
    recommendedZoom = /siêu cận|macro|tem|chữ nhỏ|nến/i.test(combined) ? 2.2 : 1.8;
  } else if (/trái sang phải|qua phải|sang phải|pan\s*right|right/i.test(combined)) {
    vector = 'pan-right';
    shortLabelVi = 'Lia ngang sang phải';
    paceVi = 'Chậm đều · 3s';
    recommendedZoom = /cận|chi tiết/i.test(combined) ? 1.5 : 1.2;
  } else if (/phải sang trái|qua trái|sang trái|pan\s*left|left/i.test(combined)) {
    vector = 'pan-left';
    shortLabelVi = 'Lia ngang sang trái';
    paceVi = 'Chậm đều · 3s';
    recommendedZoom = /cận|chi tiết/i.test(combined) ? 1.5 : 1.2;
  } else if (/lia ngang|pan\b|quét ngang/i.test(combined)) {
    vector = 'pan-right';
    shortLabelVi = 'Lia ngang đều tay';
    paceVi = 'Chậm đều · 3s';
    recommendedZoom = 1.3;
  } else if (/ngước|lên trên|hất lên|từ dưới lên|tilt\s*up/i.test(combined)) {
    vector = 'tilt-up';
    shortLabelVi = 'Ngước máy từ từ lên';
    paceVi = 'Êm · 3s';
    recommendedZoom = 1.0;
  } else if (/chúi|xuống dưới|từ trên xuống|tilt\s*down/i.test(combined)) {
    vector = 'tilt-down';
    shortLabelVi = 'Hạ máy từ trên xuống';
    paceVi = 'Êm · 3s';
    recommendedZoom = 1.2;
  } else if (/xoay|vòng|quanh|orbit|360/i.test(combined)) {
    vector = 'orbit';
    shortLabelVi = 'Xoay vòng quanh chủ thể';
    paceVi = 'Vòng cung · 3s';
    recommendedZoom = 1.5;
  } else if (/trung cảnh|nửa người|medium/i.test(combined)) {
    recommendedZoom = 1.4;
  }

  return {
    id: `ai-${vector}`,
    vector,
    shortLabelVi,
    detailTipVi: (movementText || framingTip || shortLabelVi).trim(),
    recommendedZoom,
    paceVi,
  };
}

export type ZoomDistanceZone = 'wide' | 'medium' | 'closeup' | 'macro';

export function describeSmartZoomZone(zoomFactor: number): {
  zone: ZoomDistanceZone;
  labelVi: string;
  shortTag: string;
  clampedZoom: number;
} {
  const clamped = Math.max(1, Math.min(3, Math.round((Number(zoomFactor) || 1) * 100) / 100));
  if (clamped < 1.2) {
    return { zone: 'wide', labelVi: 'Toàn cảnh', shortTag: 'Toàn', clampedZoom: clamped };
  }
  if (clamped < 1.7) {
    return { zone: 'medium', labelVi: 'Trung cảnh', shortTag: 'Trung', clampedZoom: clamped };
  }
  if (clamped < 2.3) {
    return { zone: 'closeup', labelVi: 'Cận cảnh', shortTag: 'Cận', clampedZoom: clamped };
  }
  return { zone: 'macro', labelVi: 'Siêu cận', shortTag: 'Siêu cận', clampedZoom: clamped };
}

export function easeInOutCubicZoom(
  fromZoom: number,
  toZoom: number,
  progress01: number
): number {
  const t = Math.max(0, Math.min(1, progress01));
  const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const raw = fromZoom + (toZoom - fromZoom) * eased;
  return Math.max(1, Math.min(3, Math.round(raw * 1000) / 1000));
}

export function evaluateCameraAngleGuidance(params: {
  gammaDeg?: number;
  betaDeg?: number;
}): {
  status: 'level' | 'tilt-left' | 'tilt-right' | 'pitch-down' | 'pitch-up';
  cueVi: string;
} {
  const gamma = typeof params.gammaDeg === 'number' && Number.isFinite(params.gammaDeg)
    ? params.gammaDeg
    : 0;
  const beta = typeof params.betaDeg === 'number' && Number.isFinite(params.betaDeg)
    ? params.betaDeg
    : 85;

  if (gamma <= -3.5) {
    return { status: 'tilt-left', cueVi: 'Nghiêng trái · xoay nhẹ phải' };
  }
  if (gamma >= 3.5) {
    return { status: 'tilt-right', cueVi: 'Nghiêng phải · xoay nhẹ trái' };
  }
  if (beta < 42) {
    return { status: 'pitch-down', cueVi: 'Máy chúi thấp · nâng nhẹ góc' };
  }
  if (beta > 128) {
    return { status: 'pitch-up', cueVi: 'Máy ngửa cao · hạ nhẹ góc' };
  }
  return { status: 'level', cueVi: 'Thẳng chuẩn 0°' };
}

export interface LiveMotionTelemetry {
  motionEnergy: number;
  panVelocity: number;
  subjectBalanceX: number;
  stabilityStatus: 'steady' | 'smooth-motion' | 'too-fast';
  coachingVi: string;
}

/**
 * Extracts a compact grayscale luminance grid (e.g. 32x32) from RGBA bytes for sub-millisecond CV checks.
 */
export function extractCompactLumaGrid(
  rgba: ArrayLike<number>,
  width: number,
  height: number
): Uint8Array {
  const count = Math.max(0, Math.min(Math.floor(rgba.length / 4), width * height));
  const out = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    out[i] = Math.round(0.2126 * (rgba[o] ?? 0) + 0.7152 * (rgba[o + 1] ?? 0) + 0.0722 * (rgba[o + 2] ?? 0));
  }
  return out;
}

/**
 * Sub-millisecond real-time Computer Vision analyzer on 32x32 luma frames:
 * measures camera hand-shake / pan energy, 1D horizontal pan velocity, and left/right edge-contrast balance.
 */
export function analyzeLiveFrameMotionAndComposition(params: {
  prevLuma: Uint8Array | null;
  currLuma: Uint8Array;
  width: number;
  height: number;
  expectedVector: CameraDirectionVector;
}): LiveMotionTelemetry {
  const { prevLuma, currLuma, width, height, expectedVector } = params;
  const total = Math.min(currLuma.length, width * height);
  if (width < 4 || height < 4 || total < 16) {
    return {
      motionEnergy: 0,
      panVelocity: 0,
      subjectBalanceX: 0,
      stabilityStatus: 'steady',
      coachingVi: 'Khung hình ổn định chuẩn',
    };
  }

  let motionEnergy = 0;
  let panVelocity = 0;

  if (prevLuma && prevLuma.length === currLuma.length) {
    let diffSum = 0;
    for (let i = 0; i < total; i++) {
      diffSum += Math.abs(currLuma[i] - prevLuma[i]);
    }
    motionEnergy = Number((diffSum / total).toFixed(2));

    // Estimate 1D horizontal column projection shift (-4..+4 cols)
    const prevCols = new Float32Array(width);
    const currCols = new Float32Array(width);
    for (let y = 0; y < height; y++) {
      const rowOff = y * width;
      for (let x = 0; x < width; x++) {
        prevCols[x] += prevLuma[rowOff + x];
        currCols[x] += currLuma[rowOff + x];
      }
    }
    let bestShift = 0;
    let bestErr = Number.POSITIVE_INFINITY;
    for (let shift = -4; shift <= 4; shift++) {
      let err = 0;
      let n = 0;
      for (let x = 4; x < width - 4; x++) {
        err += Math.abs(currCols[x] - prevCols[x - shift]);
        n++;
      }
      const avgErr = n > 0 ? err / n : Number.POSITIVE_INFINITY;
      if (avgErr < bestErr) {
        bestErr = avgErr;
        bestShift = shift;
      }
    }
    panVelocity = bestShift;
  }

  // Left vs Right edge-detail gradient density in upper/mid subject zone (y: 15%..80%)
  const yStart = Math.floor(height * 0.15);
  const yEnd = Math.ceil(height * 0.8);
  const leftSplit = Math.floor(width * 0.42);
  const rightSplit = Math.ceil(width * 0.58);
  let leftEnergy = 0;
  let rightEnergy = 0;

  for (let y = yStart; y < yEnd; y++) {
    const rowOff = y * width;
    for (let x = 1; x < width - 1; x++) {
      const gx = Math.abs(currLuma[rowOff + x] - currLuma[rowOff + x - 1]);
      if (x < leftSplit) leftEnergy += gx;
      else if (x >= rightSplit) rightEnergy += gx;
    }
  }
  const edgeSum = leftEnergy + rightEnergy;
  const subjectBalanceX =
    edgeSum > 120 ? Number(((rightEnergy - leftEnergy) / edgeSum).toFixed(2)) : 0;

  let stabilityStatus: LiveMotionTelemetry['stabilityStatus'] = 'steady';
  let coachingVi = 'Khung hình ổn định chuẩn';

  const isStaticShot = expectedVector === 'hold';
  if (isStaticShot) {
    if (motionEnergy > 14) {
      stabilityStatus = 'too-fast';
      coachingVi = 'Hơi rung — giữ chắc tay 2s';
    } else if (Math.abs(subjectBalanceX) > 0.34) {
      stabilityStatus = 'smooth-motion';
      coachingVi =
        subjectBalanceX < 0
          ? 'Dịch nhẹ máy sang trái vào tâm'
          : 'Dịch nhẹ máy sang phải vào tâm';
    } else {
      stabilityStatus = 'steady';
      coachingVi = 'Khung hình ổn định chuẩn';
    }
  } else {
    if (motionEnergy > 22) {
      stabilityStatus = 'too-fast';
      coachingVi = 'Lia hơi nhanh — hãm chậm lại';
    } else if (motionEnergy >= 2.0) {
      stabilityStatus = 'smooth-motion';
      coachingVi = 'Tốt · Nhịp máy mượt chuẩn';
    } else {
      stabilityStatus = 'steady';
      coachingVi = 'Di chuyển chậm đều theo mũi tên';
    }
  }

  return {
    motionEnergy,
    panVelocity,
    subjectBalanceX,
    stabilityStatus,
    coachingVi,
  };
}

export interface AutoDirectorShot {
  index: number;
  startSec: number;
  endSec: number;
  guide: SmartCameraDirectionGuide;
}

/**
 * Generates an autonomous, proportionally-timed multi-shot cinema choreography for hands-free shooting.
 */
export function buildAutoDirectorShotTimeline(
  mode: ReviewAnalysisMode,
  targetDurationSec: number
): AutoDirectorShot[] {
  const safeTotal = Math.max(12, Math.min(90, Math.round(Number(targetDurationSec) || 30)));
  const guides = getSmartCameraDirections(mode);
  const count = guides.length;
  if (count === 0) return [];

  const weights =
    count === 4
      ? [0.22, 0.33, 0.25, 0.2]
      : count === 3
        ? [0.3, 0.4, 0.3]
        : Array.from({ length: count }, () => 1 / count);

  const timeline: AutoDirectorShot[] = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const startSec = cursor;
    const isLast = i === count - 1;
    const endSec = isLast
      ? safeTotal
      : Math.min(safeTotal, Math.max(startSec + 2, Math.round(cursor + safeTotal * weights[i])));
    timeline.push({
      index: i + 1,
      startSec,
      endSec,
      guide: guides[i],
    });
    cursor = endSec;
  }
  return timeline;
}

export function resolveActiveAutoDirectorShot(
  timeline: ReadonlyArray<AutoDirectorShot>,
  elapsedSec: number
): { shot: AutoDirectorShot; progress01: number } | null {
  if (!timeline || timeline.length === 0) return null;
  const clampedSec = Math.max(0, Number(elapsedSec) || 0);
  const found =
    timeline.find((s) => clampedSec >= s.startSec && clampedSec < s.endSec) ||
    timeline[timeline.length - 1];
  const span = Math.max(1, found.endSec - found.startSec);
  const progress01 = Math.max(0, Math.min(1, (clampedSec - found.startSec) / span));
  return { shot: found, progress01 };
}

export function getCameraVectorLabelVi(vector: CameraDirectionVector): string {
  switch (vector) {
    case 'push-in':
      return 'Đẩy vào';
    case 'pull-out':
      return 'Lùi ra';
    case 'pan-left':
      return 'Lia trái';
    case 'pan-right':
      return 'Lia phải';
    case 'tilt-up':
      return 'Ngước lên';
    case 'tilt-down':
      return 'Hạ xuống';
    case 'orbit':
      return 'Xoay vòng';
    default:
      return 'Giữ tĩnh';
  }
}

export function getReviewModeGuideTitleVi(mode: ReviewAnalysisMode): string {
  switch (mode) {
    case 'product':
      return 'Review sản phẩm';
    case 'realestate':
      return 'Bất động sản';
    case 'crypto':
      return 'Biểu đồ Crypto';
    case 'civic':
      return 'Trật tự giao thông';
    default:
      return 'Vlog / Chia sẻ';
  }
}

export interface GuideShotCountdown {
  spanSec: number;
  remainingSec: number;
  progress01: number;
  isTransitionSoon: boolean;
  nextLabelVi: string | null;
  nextRecommendedZoom: number | null;
}

/**
 * Computes exact remaining seconds, progress, and a 2-second "next shot" advance warning
 * so the operator can transition camera movement smoothly instead of getting surprised.
 */
export function computeGuideShotCountdown(params: {
  startSec: number;
  endSec: number;
  elapsedSec: number;
  isRecording: boolean;
  nextLabelVi?: string | null;
  nextRecommendedZoom?: number | null;
}): GuideShotCountdown {
  const spanSec = Math.max(1, Math.round((params.endSec - params.startSec) * 10) / 10);
  if (!params.isRecording) {
    return {
      spanSec,
      remainingSec: Math.ceil(spanSec),
      progress01: 0,
      isTransitionSoon: false,
      nextLabelVi: params.nextLabelVi ?? null,
      nextRecommendedZoom: params.nextRecommendedZoom ?? null,
    };
  }
  const clampedElapsed = Math.max(0, params.elapsedSec - params.startSec);
  const remainingRaw = Math.max(0, params.endSec - params.elapsedSec);
  const remainingSec = Math.ceil(remainingRaw);
  const progress01 = Math.max(0, Math.min(1, clampedElapsed / spanSec));
  const hasNext = Boolean(params.nextLabelVi);
  const isTransitionSoon = hasNext && remainingRaw > 0 && remainingRaw <= 2.4;
  return {
    spanSec,
    remainingSec,
    progress01,
    isTransitionSoon,
    nextLabelVi: params.nextLabelVi ?? null,
    nextRecommendedZoom: params.nextRecommendedZoom ?? null,
  };
}

export interface ShootingChecklistItem {
  id: 'lighting' | 'zoom' | 'audio' | 'mode-tip';
  labelVi: string;
  status: 'ok' | 'warn';
}

/**
 * Builds concise, real-telemetry shooting readiness checks before/during filming.
 */
export function buildSmartShootingChecklist(params: {
  mode: ReviewAnalysisMode;
  luminanceStatus: FrameLuminanceTelemetry['status'];
  currentZoom: number;
  recommendedZoom: number;
  micMuted: boolean;
  isLevel?: boolean;
}): ShootingChecklistItem[] {
  const items: ShootingChecklistItem[] = [];

  if (params.luminanceStatus === 'OPTIMAL') {
    items.push({ id: 'lighting', labelVi: 'Ánh sáng chuẩn đẹp', status: 'ok' });
  } else if (params.luminanceStatus === 'LOW_LIGHT') {
    items.push({
      id: 'lighting',
      labelVi: 'Thiếu sáng · chạm tăng sáng hoặc hướng ra nguồn sáng',
      status: 'warn',
    });
  } else if (params.luminanceStatus === 'BACKLIT') {
    items.push({
      id: 'lighting',
      labelVi: 'Ngược sáng · tránh quay thẳng vào cửa sổ/đèn',
      status: 'warn',
    });
  } else {
    items.push({
      id: 'lighting',
      labelVi: 'Hơi chói · giảm sáng nhẹ để giữ chi tiết',
      status: 'warn',
    });
  }

  const zoomDiff = Math.abs(params.currentZoom - params.recommendedZoom);
  if (zoomDiff < 0.2) {
    items.push({
      id: 'zoom',
      labelVi: `Tiêu cự khớp gợi ý (${params.recommendedZoom.toFixed(1)}×)`,
      status: 'ok',
    });
  } else {
    items.push({
      id: 'zoom',
      labelVi: `Nên chỉnh ${params.recommendedZoom.toFixed(1)}× (${describeSmartZoomZone(params.recommendedZoom).labelVi.toLowerCase()})`,
      status: 'warn',
    });
  }

  if (params.mode !== 'civic') {
    items.push(
      params.micMuted
        ? { id: 'audio', labelVi: 'Micro đang tắt · bật lại nếu có thoại', status: 'warn' }
        : { id: 'audio', labelVi: 'Micro sẵn sàng thu thoại', status: 'ok' }
    );
  }

  if (params.isLevel === false) {
    items.push({
      id: 'mode-tip',
      labelVi: 'Máy hơi nghiêng · cân về vạch xanh 0°',
      status: 'warn',
    });
  } else {
    const tipByMode: Record<ReviewAnalysisMode, string> = {
      product: 'Giữ khoảng cách 25–40cm, tránh che đèn',
      realestate: 'Đi chậm gót chạm trước, giữ trục dọc thẳng',
      crypto: 'Lau sạch ống kính, giữ thẳng màn hình',
      civic: 'Bật GPS & quay rộng thấy đủ biển báo',
      normal: 'Đặt mắt ở đường 1/3 trên khung hình',
    };
    items.push({
      id: 'mode-tip',
      labelVi: tipByMode[params.mode] || tipByMode.normal,
      status: 'ok',
    });
  }

  return items;
}

/**
 * Translates browser getUserMedia permission & hardware exceptions into clear Vietnamese recovery guidance.
 */
export function describeMediaPermissionError(err: unknown): {
  title: string;
  detail: string;
} {
  const name =
    typeof err === 'object' && err !== null && 'name' in err
      ? String((err as { name?: string }).name || '')
      : '';
  const msg =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: string }).message || '')
      : String(err || '');

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return {
      title: 'Chưa được cấp quyền Camera / Microphone',
      detail:
        'Vui lòng bấm biểu tượng ổ khóa trên thanh địa chỉ trình duyệt, cho phép Camera & Micro rồi bấm "Thử kết nối lại".',
    };
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      title: 'Không tìm thấy Camera hoặc Micro',
      detail:
        'Thiết bị hiện chưa gắn webcam hoặc micro khả dụng. Hãy kiểm tra dây kết nối hoặc dùng chức năng tải video có sẵn.',
    };
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      title: 'Camera đang được ứng dụng khác sử dụng',
      detail:
        'Một phần mềm khác (Zoom, Meet, OBS, hoặc tab khác) đang chiếm dụng ống kính. Hãy đóng ứng dụng đó và thử lại.',
    };
  }
  if (name === 'OverconstrainedError') {
    return {
      title: 'Camera không hỗ trợ độ phân giải đang chọn',
      detail:
        'Hệ thống sẽ tự động hạ xuống cấu hình chuẩn tương thích khi bạn bấm Thử lại.',
    };
  }
  if (name === 'SecurityError' || msg.toLowerCase().includes('secure')) {
    return {
      title: 'Môi trường trình duyệt chặn quyền Camera',
      detail:
        'Trình duyệt yêu cầu kết nối HTTPS an toàn để truy cập camera trực tiếp.',
    };
  }

  return {
    title: 'Không thể khởi động Camera trực tiếp',
    detail: msg || 'Vui lòng kiểm tra quyền truy cập thiết bị và thử lại.',
  };
}
