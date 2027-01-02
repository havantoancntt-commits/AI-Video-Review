import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock,
  Compass,
  Copy,
  Cpu,
  Crosshair,
  Download,
  Eye,
  Film,
  Flashlight,
  Grid3X3,
  HardDrive,
  Lightbulb,
  Loader2,
  Lock,
  MapPin,
  Unlock,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Navigation,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ScanEye,
  Search,
  Settings2,
  ShieldAlert,
  ShoppingBag,
  Sliders,
  Square,
  SunMedium,
  SwitchCamera,
  Trash2,
  TrendingUp,
  Type as TypeIcon,
  UploadCloud,
  Video,
  Volume2,
  WifiOff,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ReviewAnalysisMode } from '../types';
import { fetchWithWarmupRetry, safeParseJSON } from '../apiClient';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  buildOfflineCoachPlan,
  buildOfflineFrameCheck,
  checkOfflineCvPackStatus,
  clearAllOfflineTakes,
  deleteOfflineTake,
  downloadOfflineTakeToDevice,
  estimateOfflineVaultStorage,
  loadOfflineTakes,
  precacheOfflineCvPack,
  saveOfflineTake,
  type OfflineCvPackStatus,
  type OfflineVaultStats,
} from '../offlineCameraVault';
import {
  analyzeFrameLuminanceFromRgba,
  analyzeLiveFrameMotionAndComposition,
  buildAutoDirectorShotTimeline,
  buildCanvasFilterCss,
  buildLensSwitchConstraintPlan,
  buildRecordedClipFilename,
  buildSmartShootingChecklist,
  CameraDirectionVector,
  CINEMA_LOOK_PRESETS,
  CinemaLookPresetId,
  ClassifiedCameraDevice,
  classifyCameraDevices,
  computeAspectCropRect,
  computeAutoExposureCorrection,
  computeGuideShotCountdown,
  computeHorizonLevelStatus,
  computeTeleprompterScrollRatePxPerSec,
  describeMediaPermissionError,
  describeSmartZoomZone,
  easeInOutCubicZoom,
  estimateSpeechDurationSec,
  evaluateCameraAngleGuidance,
  evaluateSilenceAutoStopFrame,
  evaluateVoiceTriggerFrame,
  extractCompactLumaGrid,
  formatRecordingClock,
  FrameLuminanceTelemetry,
  getCameraVectorLabelVi,
  getCinemaLookPreset,
  getReviewModeGuideTitleVi,
  getSmartCameraDirections,
  HardwareCameraCapabilitiesSummary,
  inspectHardwareCameraCapabilities,
  LiveAspectPreset,
  LiveCoachPlan,
  LiveFrameAuditResult,
  parseCameraMovementGuide,
  pickBestDeviceForLens,
  RecordedTakeItem,
  resolveActiveAutoDirectorShot,
  resolveCanvasCaptureResolution,
  selectCameraRecorderMimeType,
} from '../liveCameraEngine';
import {
  buildCivicTakeMetadata,
  buildCivicTelemetryCopyText,
  CivicAddressCandidate,
  CivicAddressSearchResult,
  CivicOverlayConfig,
  CivicStampPosition,
  CivicStampStyle,
  CivicTakeMetadata,
  CivicTelemetrySnapshot,
  classifyGpsAccuracy,
  computeCircularAngleDiffDeg,
  computeHaversineDistanceMeters,
  createEmptyCivicTelemetrySnapshot,
  drawCivicTelemetryOnCanvas,
  estimateFallbackSpeedKmh,
  formatCoordinatesDecimal,
  formatCoordinatesDms,
  formatHeadingCardinal,
  formatVietnamTimestamp,
  getCompactGpsBadgeText,
  isGpsFixStale,
  isPermissionsPolicyGeoError,
  loadLastKnownCivicLocation,
  normalizeSpeedKmh,
  resolveDisplayAddress,
  saveLastKnownCivicLocation,
  shouldAutoEnableCivicOverlay,
  shouldBypassGeocodeThrottleForAccuracy,
  shouldRefreshReverseGeocode,
  smoothGpsCoordinates,
  smoothHeadingDeg,
} from '../civicTelemetryEngine';
import {
  analyzeCvFrameOptics,
  buildLabelBreakdown,
  classifyCvLabel,
  classifyTrafficLightColor,
  computeAdaptiveDetectIntervalMs,
  computeRgbaSharpness,
  createEmptyCvTelemetrySnapshot,
  CV_DEFAULT_SPEED_ZONE,
  CV_MODEL_SPECS,
  CV_SPEED_LIMIT_PRESETS,
  CV_SPEED_ZONE_METERS_PRESETS,
  CvConfig,
  CvFilterMode,
  CvLiveTelemetrySnapshot,
  CvLockedPlateReadout,
  CvLockedTargetHint,
  CvModelTier,
  CvObjectTracker,
  CvRawDetection,
  CvTrackedObject,
  CvTrafficLightState,
  drawComputerVisionOnCanvas,
  estimateVehiclePlateRoi,
  findReacquisitionCandidate,
  hitTestTrackAtPoint,
  isLockableVehicleTrack,
  isPlausibleCvDetection,
  LoadedMediaPipeDetector,
  loadMediaPipeObjectDetector,
  matchesCvFilter,
  normalizeVietnamesePlateText,
  refineRawDetectionsContext,
} from '../computerVisionEngine';
import {
  buildHighlightCopyText,
  buildHighlightFilename,
  DEFAULT_HIGHLIGHT_CONFIG,
  MAX_AUTO_HIGHLIGHT_CLIPS,
  shouldAutoEnableSmartHighlight,
  SmartHighlightDetector,
  SmartHighlightEvent,
} from '../smartHighlightEngine';

export type LiveCapturePostAction = 'none' | 'analyze' | 'autopilot';
export type LiveCaptureInsertMode = 'replace' | 'append';

interface LiveCameraStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  reviewType: ReviewAnalysisMode;
  onChangeReviewType?: (mode: ReviewAnalysisMode) => void;
  reviewLanguage: 'vi' | 'en';
  defaultTopic: string;
  existingStudioScript: string;
  existingClipCount: number;
  onImportCapturedClips: (
    files: File[],
    insertMode: LiveCaptureInsertMode,
    postAction: LiveCapturePostAction
  ) => void;
  onFallbackUploadClick: () => void;
}

const MODE_LABELS_VI: Record<ReviewAnalysisMode, string> = {
  product: 'Review Sản Phẩm',
  normal: 'Vlog Đời Thường',
  crypto: 'Crypto & Forex',
  civic: 'Giao Thông & ANTT',
  realestate: 'Bất Động Sản',
};

const CAMERA_MODE_OPTIONS: Array<{
  id: ReviewAnalysisMode;
  label: string;
  shortLabel: string;
  desc: string;
  iconClass: string;
  activeBg: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'product',
    label: 'Review Sản Phẩm',
    shortLabel: 'Review SP',
    desc: 'Tự căn nét vật thể & góc cận 9:16',
    iconClass: 'text-amber-400',
    activeBg: 'bg-amber-500/18 border-amber-400/45',
    Icon: ShoppingBag,
  },
  {
    id: 'normal',
    label: 'Vlog Đời Thường',
    shortLabel: 'Vlog',
    desc: 'Nhịp tự nhiên & lời thoại nhắc chữ',
    iconClass: 'text-emerald-400',
    activeBg: 'bg-emerald-500/18 border-emerald-400/45',
    Icon: Video,
  },
  {
    id: 'crypto',
    label: 'Crypto & Forex',
    shortLabel: 'Crypto',
    desc: 'Khung nói chuyện & nhận định biểu đồ',
    iconClass: 'text-sky-400',
    activeBg: 'bg-sky-500/18 border-sky-400/45',
    Icon: TrendingUp,
  },
  {
    id: 'civic',
    label: 'Giao Thông & ANTT',
    shortLabel: 'Giao thông',
    desc: 'Tự bật GPS, đo tốc độ & bắt clip',
    iconClass: 'text-rose-400',
    activeBg: 'bg-rose-500/18 border-rose-400/45',
    Icon: ShieldAlert,
  },
  {
    id: 'realestate',
    label: 'Bất Động Sản',
    shortLabel: 'BĐS',
    desc: 'Góc rộng, cân chân trời & lia mượt',
    iconClass: 'text-violet-400',
    activeBg: 'bg-violet-500/18 border-violet-400/45',
    Icon: Building2,
  },
];

const ZOOM_PRESETS = [1, 1.5, 2, 2.5] as const;

export const LiveCameraStudioModal: React.FC<LiveCameraStudioModalProps> = ({
  isOpen,
  onClose,
  reviewType,
  onChangeReviewType,
  reviewLanguage,
  defaultTopic,
  existingStudioScript,
  existingClipCount,
  onImportCapturedClips,
  onFallbackUploadClick,
}) => {
  // Desktop Right Inspector tab + Mobile Slide-Up Sheet state
  const [inspectorTab, setInspectorTab] = useState<'director' | 'vision' | 'takes'>('director');
  const [mobileSheetOpen, setMobileSheetOpen] = useState<boolean>(false);

  // Hardware & Pro Camera Switcher states
  const [cameraStatus, setCameraStatus] = useState<'idle' | 'connecting' | 'ready' | 'error'>('idle');
  const [isSwitchingLens, setIsSwitchingLens] = useState<boolean>(false);
  const [lensSwitchNotice, setLensSwitchNotice] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<{ title: string; detail: string } | null>(null);
  const [classifiedCameras, setClassifiedCameras] = useState<ClassifiedCameraDevice[]>([]);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedVideoDeviceId, setSelectedVideoDeviceId] = useState<string>('');
  const [selectedAudioDeviceId, setSelectedAudioDeviceId] = useState<string>('');
  const [activeLens, setActiveLens] = useState<'front' | 'back'>('front');
  const [mirrorPreview, setMirrorPreview] = useState<boolean>(true);
  const [bakeMirrorIntoRecording, setBakeMirrorIntoRecording] = useState<boolean>(false);
  const [micMuted, setMicMuted] = useState<boolean>(false);
  const [voiceClarityEnabled, setVoiceClarityEnabled] = useState<boolean>(true);
  const [outputDimLabel, setOutputDimLabel] = useState<string>('720×1280');

  // Strict 9:16 Vertical Framing + Smart Zoom + Zero-shader neutral color defaults
  const aspectPreset: LiveAspectPreset = '9:16';
  const [digitalZoom, setDigitalZoom] = useState<number>(1);
  const [showDirectionGuide, setShowDirectionGuide] = useState<boolean>(true);
  const [showGuideDetails, setShowGuideDetails] = useState<boolean>(false);
  const [isDeviceLevel, setIsDeviceLevel] = useState<boolean>(true);
  const [autoDirectorEnabled, setAutoDirectorEnabled] = useState<boolean>(true);
  const [manualDirectionIndex, setManualDirectionIndex] = useState<number>(0);
  const [autoRackShotZoom, setAutoRackShotZoom] = useState<boolean>(true);
  const [showZoomSlider, setShowZoomSlider] = useState<boolean>(false);
  const [isGlidingZoom, setIsGlidingZoom] = useState<boolean>(false);
  const [zoomHudVisible, setZoomHudVisible] = useState<boolean>(false);
  const [showThirdsGrid, setShowThirdsGrid] = useState<boolean>(false);
  const [showSafeZoneGuide, setShowSafeZoneGuide] = useState<boolean>(false);
  const [brightnessPct, setBrightnessPct] = useState<number>(100);
  const [contrastPct, setContrastPct] = useState<number>(100);
  const [warmthPct, setWarmthPct] = useState<number>(0);
  const [showColorTuning, setShowColorTuning] = useState<boolean>(false);

  // Civic Traffic Evidence Telemetry HUD (auto-enabled in 'civic' mode, burned into downloaded video)
  const [civicHudEnabled, setCivicHudEnabled] = useState<boolean>(() =>
    shouldAutoEnableCivicOverlay(reviewType)
  );
  const [civicStampStyle, setCivicStampStyle] = useState<CivicStampStyle>('dashcam-bar');
  const [civicStampPosition, setCivicStampPosition] = useState<CivicStampPosition>('bottom');
  const [civicShowDms, setCivicShowDms] = useState<boolean>(false);
  const [civicShowSpeedHeading, setCivicShowSpeedHeading] = useState<boolean>(true);
  const [civicShowEvidenceCode, setCivicShowEvidenceCode] = useState<boolean>(true);
  const [civicCustomNote, setCivicCustomNote] = useState<string>('');
  const [showCivicSettings, setShowCivicSettings] = useState<boolean>(false);
  const [civicTelemetry, setCivicTelemetry] = useState<CivicTelemetrySnapshot>(() =>
    createEmptyCivicTelemetrySnapshot()
  );
  const [copiedTakeId, setCopiedTakeId] = useState<string | null>(null);

  // Smart Auto Camera Pro states
  const [autoExposureEnabled, setAutoExposureEnabled] = useState<boolean>(true);
  const [autoExposureHint, setAutoExposureHint] = useState<string>('Ánh sáng chuẩn tự nhiên');
  const [activeLookPreset, setActiveLookPreset] = useState<CinemaLookPresetId>('natural');
  const [eisStabilization, setEisStabilization] = useState<boolean>(false);
  const [captureQualityMode, setCaptureQualityMode] = useState<'auto' | '720p' | '1080p'>('auto');
  const [voiceAutoArmed, setVoiceAutoArmed] = useState<boolean>(false);
  const [autoStopOnSilence, setAutoStopOnSilence] = useState<boolean>(false);
  const [autoStopAtTarget, setAutoStopAtTarget] = useState<boolean>(false);
  const [autoAnalyzeAfterStop, setAutoAnalyzeAfterStop] = useState<boolean>(false);
  const [torchEnabled, setTorchEnabled] = useState<boolean>(false);
  const [hwCapabilities, setHwCapabilities] = useState<HardwareCameraCapabilitiesSummary>({
    supportsContinuousFocus: false,
    supportsContinuousExposure: false,
    supportsContinuousWhiteBalance: false,
    supportsTorch: false,
    zoomRange: null,
  });
  const [focusReticle, setFocusReticle] = useState<{ xPct: number; yPct: number; key: number } | null>(
    null
  );

  // Low-frequency pixel luminance telemetry (only updates state on significant delta)
  const [luminanceTelemetry, setLuminanceTelemetry] = useState<FrameLuminanceTelemetry>({
    avgLuma: 128,
    shadowRatio: 0,
    highlightRatio: 0,
    centerDelta: 0,
    status: 'OPTIMAL',
    labelVi: 'Ánh sáng ổn định',
  });

  // Recording & Countdown states
  const [countdownSetting, setCountdownSetting] = useState<0 | 3 | 5>(3);
  const [countdownRemaining, setCountdownRemaining] = useState<number>(0);
  const [recordingState, setRecordingState] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [recordingElapsedSec, setRecordingElapsedSec] = useState<number>(0);
  const [recordedTakes, setRecordedTakes] = useState<RecordedTakeItem[]>([]);
  const recordedTakesRef = useRef<RecordedTakeItem[]>(recordedTakes);
  recordedTakesRef.current = recordedTakes;
  const isOpenRef = useRef<boolean>(isOpen);
  isOpenRef.current = isOpen;
  const coachAbortRef = useRef<AbortController | null>(null);
  const frameCheckAbortRef = useRef<AbortController | null>(null);
  const [selectedTakeIds, setSelectedTakeIds] = useState<string[]>([]);
  const [previewTakeId, setPreviewTakeId] = useState<string | null>(null);
  const [insertMode, setInsertMode] = useState<LiveCaptureInsertMode>(
    existingClipCount > 0 ? 'append' : 'replace'
  );

  // Lens-Line Teleprompter
  const [showTeleprompter, setShowTeleprompter] = useState<boolean>(false);
  const [teleprompterScript, setTeleprompterScript] = useState<string>('');
  const [teleprompterWpm, setTeleprompterWpm] = useState<number>(155);
  const [teleprompterFontSize, setTeleprompterFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [isPromptScrolling, setIsPromptScrolling] = useState<boolean>(false);

  const [coachTopic, setCoachTopic] = useState<string>(defaultTopic || '');
  const [coachNotes, setCoachNotes] = useState<string>('');
  const [targetDurationSec, setTargetDurationSec] = useState<15 | 30 | 45 | 60>(30);
  const [isGeneratingCoach, setIsGeneratingCoach] = useState<boolean>(false);
  const [coachError, setCoachError] = useState<string | null>(null);
  const [coachPlan, setCoachPlan] = useState<LiveCoachPlan | null>(null);

  // AI Vision Frame Check states
  const [isCheckingFrame, setIsCheckingFrame] = useState<boolean>(false);
  const [frameCheckError, setFrameCheckError] = useState<string | null>(null);
  const [frameAudit, setFrameAudit] = useState<LiveFrameAuditResult | null>(null);

  // Hardware & Direct-DOM Metering Refs (avoids 60Hz React re-renders!)
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lumaCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const micGainNodeRef = useRef<GainNode | null>(null);
  const highPassNodeRef = useRef<BiquadFilterNode | null>(null);
  const processedAudioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const audioMeterBarRef = useRef<HTMLDivElement | null>(null);
  const audioMeterTextRef = useRef<HTMLSpanElement | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const captureRafRef = useRef<number | null>(null);
  const isRecordingActiveRef = useRef<boolean>(false);
  const isRecordingPausedRef = useRef<boolean>(false);
  const audioMeterTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lumaTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isSwitchingLockRef = useRef<boolean>(false);
  const switchEpochRef = useRef<number>(0);
  const lastLumaSnapshotRef = useRef<{ avgLuma: number; status: string }>({
    avgLuma: 128,
    status: 'OPTIMAL',
  });
  const promptScrollRafRef = useRef<number | null>(null);
  const teleprompterScrollRef = useRef<HTMLDivElement | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recStartTimestampRef = useRef<number>(0);
  const pausedAccumMsRef = useRef<number>(0);
  const pauseStartedAtRef = useRef<number>(0);
  const lastDisplayedSecRef = useRef<number>(-1);
  const micMutedRef = useRef<boolean>(micMuted);
  micMutedRef.current = micMuted;
  const autoExposureEnabledRef = useRef<boolean>(autoExposureEnabled);
  autoExposureEnabledRef.current = autoExposureEnabled;
  const voiceAutoArmedRef = useRef<boolean>(voiceAutoArmed);
  voiceAutoArmedRef.current = voiceAutoArmed;
  const voiceTriggerStreakRef = useRef<number>(0);
  const voiceTriggerStartRef = useRef<() => void>(() => {});
  const autoStopOnSilenceRef = useRef<boolean>(autoStopOnSilence);
  autoStopOnSilenceRef.current = autoStopOnSilence;
  const silenceHadSpeechRef = useRef<boolean>(false);
  const silenceStreakRef = useRef<number>(0);
  const autoStopAtTargetRef = useRef<boolean>(autoStopAtTarget);
  autoStopAtTargetRef.current = autoStopAtTarget;
  const targetDurationSecRef = useRef<number>(targetDurationSec);
  targetDurationSecRef.current = targetDurationSec;
  const autoStopActionRef = useRef<() => void>(() => {});
  const autoAnalyzeAfterStopRef = useRef<boolean>(autoAnalyzeAfterStop);
  autoAnalyzeAfterStopRef.current = autoAnalyzeAfterStop;
  const insertModeRef = useRef<LiveCaptureInsertMode>(insertMode);
  insertModeRef.current = insertMode;
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const horizonLineRef = useRef<HTMLDivElement | null>(null);
  const angleBadgeRef = useRef<HTMLSpanElement | null>(null);
  const motionBadgeRef = useRef<HTMLSpanElement | null>(null);
  const sweetSpotBracketRef = useRef<HTMLDivElement | null>(null);
  const prevLumaGridRef = useRef<Uint8Array | null>(null);
  const activeVectorRef = useRef<CameraDirectionVector>('hold');

  const liveZoomRef = useRef<number>(digitalZoom);
  const zoomAnimationRafRef = useRef<number | null>(null);
  const zoomGestureHudTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const lastPinchEndAtRef = useRef<number>(0);
  const lastZoomStateSyncRef = useRef<number>(0);
  const lastHwZoomApplyRef = useRef<number>(0);
  const zoomHudReadoutRef = useRef<HTMLSpanElement | null>(null);
  const lastAutoRackedShotKeyRef = useRef<string>('');

  const isHardwareZoomActive = Boolean(
    hwCapabilities.zoomRange &&
      digitalZoom >= hwCapabilities.zoomRange.min &&
      digitalZoom <= hwCapabilities.zoomRange.max
  );
  const eisZoomBoost = eisStabilization ? 1.07 : 1;
  const effectiveCanvasZoom = (isHardwareZoomActive ? 1 : digitalZoom) * eisZoomBoost;

  const mirrorPreviewRef = useRef<boolean>(mirrorPreview);
  mirrorPreviewRef.current = mirrorPreview;
  const bakeMirrorRef = useRef<boolean>(bakeMirrorIntoRecording);
  bakeMirrorRef.current = bakeMirrorIntoRecording;
  const eisBoostRef = useRef<number>(eisZoomBoost);
  eisBoostRef.current = eisZoomBoost;
  const hwZoomRangeRef = useRef<{ min: number; max: number; step: number } | null>(
    hwCapabilities.zoomRange
  );
  hwZoomRangeRef.current = hwCapabilities.zoomRange;

  const renderConfigRef = useRef({
    digitalZoom: effectiveCanvasZoom,
    brightnessPct,
    contrastPct,
    warmthPct,
    bakeMirrorIntoRecording,
  });
  renderConfigRef.current = {
    digitalZoom: effectiveCanvasZoom,
    brightnessPct,
    contrastPct,
    warmthPct,
    bakeMirrorIntoRecording,
  };

  // Refs read directly by Canvas recording loop (zero 30fps React re-renders)
  const civicTelemetryRef = useRef<CivicTelemetrySnapshot>(civicTelemetry);
  civicTelemetryRef.current = civicTelemetry;
  const civicConfigRef = useRef<CivicOverlayConfig>({
    enabled: civicHudEnabled,
    style: civicStampStyle,
    position: civicStampPosition,
    showDms: civicShowDms,
    showSpeedHeading: civicShowSpeedHeading,
    showEvidenceCode: civicShowEvidenceCode,
    customNote: civicCustomNote,
    lensLabel: activeLens === 'front' ? 'CAM TRƯỚC' : 'CAM SAU',
    outputDimLabel,
  });
  civicConfigRef.current = {
    enabled: civicHudEnabled,
    style: civicStampStyle,
    position: civicStampPosition,
    showDms: civicShowDms,
    showSpeedHeading: civicShowSpeedHeading,
    showEvidenceCode: civicShowEvidenceCode,
    customNote: civicCustomNote,
    lensLabel: activeLens === 'front' ? 'CAM TRƯỚC' : 'CAM SAU',
    outputDimLabel,
  };
  const geoWatchIdRef = useRef<number | null>(null);
  const geocodeAbortRef = useRef<AbortController | null>(null);
  const autoLocateAbortRef = useRef<AbortController | null>(null);
  const autoLocateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasLiveGpsFixRef = useRef<boolean>(false);
  const lowAccFallbackStartedRef = useRef<boolean>(false);
  const lastGpsFixTimestampRef = useRef<number>(0);
  const lastGpsPosRef = useRef<{
    lat: number;
    lng: number;
    accuracyMeters: number | null;
    timestampMs: number;
  } | null>(null);
  const lastSatelliteRetryAtRef = useRef<number>(0);
  const lastGeocodeCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const lastGeocodeAtRef = useRef<number>(0);
  const bestGpsAccRef = useRef<number | null>(null);
  const civicClockTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [addressQuery, setAddressQuery] = useState<string>('');
  const [addressResults, setAddressResults] = useState<CivicAddressSearchResult[]>([]);
  const [isSearchingAddress, setIsSearchingAddress] = useState<boolean>(false);
  const [addressSearchNote, setAddressSearchNote] = useState<string | null>(null);
  const [showAddressDropdown, setShowAddressDropdown] = useState<boolean>(false);
  const addressSearchAbortRef = useRef<AbortController | null>(null);
  const addressSearchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Real-time On-Device Computer Vision (MediaPipe EfficientDet-Lite2 + ByteTrack + Traffic-Light HSV + Optics)
  const [cvEnabled, setCvEnabled] = useState<boolean>(false);
  const [cvModelTier, setCvModelTier] = useState<CvModelTier>('ultra');
  const [cvFilterMode, setCvFilterMode] = useState<CvFilterMode>(
    reviewType === 'civic' ? 'traffic' : 'all'
  );
  const [cvScoreThreshold, setCvScoreThreshold] = useState<number>(0.36);
  const [cvShowTrails, setCvShowTrails] = useState<boolean>(true);
  const [cvShowTripwire, setCvShowTripwire] = useState<boolean>(false);
  const [cvSpeedEnabled, setCvSpeedEnabled] = useState<boolean>(true);
  const [cvSpeedLimitKmh, setCvSpeedLimitKmh] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('reviewstudio_cv_speed_limit_v1'));
      if (Number.isFinite(saved) && saved >= 20 && saved <= 120) return saved;
    } catch {}
    return CV_DEFAULT_SPEED_ZONE.speedLimitKmh;
  });
  const [cvSpeedZonePreset, setCvSpeedZonePreset] = useState<'auto' | number>(() => {
    try {
      const raw = localStorage.getItem('reviewstudio_cv_zone_meters_v1');
      if (raw && raw !== 'auto') {
        const n = Number(raw);
        if (Number.isFinite(n) && n >= 5 && n <= 40) return n;
      }
    } catch {}
    return 'auto';
  });
  const cvSpeedLimitKmhRef = useRef<number>(cvSpeedLimitKmh);
  cvSpeedLimitKmhRef.current = cvSpeedLimitKmh;
  const cvSpeedZonePresetRef = useRef<'auto' | number>(cvSpeedZonePreset);
  cvSpeedZonePresetRef.current = cvSpeedZonePreset;
  useEffect(() => {
    try {
      localStorage.setItem('reviewstudio_cv_speed_limit_v1', String(cvSpeedLimitKmh));
    } catch {}
  }, [cvSpeedLimitKmh]);
  useEffect(() => {
    try {
      localStorage.setItem('reviewstudio_cv_zone_meters_v1', String(cvSpeedZonePreset));
    } catch {}
  }, [cvSpeedZonePreset]);
  const [cvBurnIntoRecording, setCvBurnIntoRecording] = useState<boolean>(true);
  const [showCvSettings, setShowCvSettings] = useState<boolean>(false);
  const [toolsRailExpanded, setToolsRailExpanded] = useState<boolean>(true);
  const [isModeMenuOpen, setIsModeMenuOpen] = useState<boolean>(false);
  const isOnline = useOnlineStatus();
  const [offlineCvStatus, setOfflineCvStatus] = useState<OfflineCvPackStatus | null>(null);
  const [isCachingCvPack, setIsCachingCvPack] = useState<boolean>(false);
  const [cvCacheProgress, setCvCacheProgress] = useState<{ label: string; pct: number } | null>(null);
  const [cvCacheError, setCvCacheError] = useState<string | null>(null);
  const [offlineVaultStats, setOfflineVaultStats] = useState<OfflineVaultStats>({
    count: 0,
    totalBytes: 0,
    quotaBytes: null,
    usageBytes: null,
  });
  const [offlineVaultNotice, setOfflineVaultNotice] = useState<string | null>(null);
  const offlineVaultRestoredRef = useRef<boolean>(false);
  const toggleOverlayDrawer = useCallback((drawer: 'cv' | 'civic' | 'color' | 'guide') => {
    setIsModeMenuOpen(false);
    setShowCvSettings((prev) => (drawer === 'cv' ? !prev : false));
    setShowCivicSettings((prev) => (drawer === 'civic' ? !prev : false));
    setShowColorTuning((prev) => (drawer === 'color' ? !prev : false));
    setShowGuideDetails((prev) => (drawer === 'guide' ? !prev : false));
  }, []);
  const closeAllOverlayDrawers = useCallback(() => {
    setShowCvSettings(false);
    setShowCivicSettings(false);
    setShowColorTuning(false);
    setShowGuideDetails(false);
  }, []);
  const [cvTelemetry, setCvTelemetry] = useState<CvLiveTelemetrySnapshot>(() =>
    createEmptyCvTelemetrySnapshot('ultra')
  );
  const cvOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cvOpticsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cvTrafficCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cvPrevGrayRef = useRef<Uint8Array | null>(null);
  const cvDetectorRef = useRef<LoadedMediaPipeDetector | null>(null);
  const cvTrackerRef = useRef<CvObjectTracker>(new CvObjectTracker());
  const cvActiveTracksRef = useRef<CvTrackedObject[]>([]);
  const cvRafIdRef = useRef<number | null>(null);
  const [lockedTrackId, setLockedTrackId] = useState<number | null>(null);
  const lockedTrackIdRef = useRef<number | null>(null);
  lockedTrackIdRef.current = lockedTrackId;
  const [lockedPlateInfo, setLockedPlateInfo] = useState<{
    trackId: number;
    vehicleLabel: string;
    plateText: string;
    plateColor: string;
    confidence: number;
    status: 'idle' | 'scanning' | 'matched' | 'unreadable' | 'offline';
    cropDataUrl: string | null;
    sharpness: number;
    noteVi: string;
    copied: boolean;
    speedKmh: number | null;
    speedAvgKmh: number | null;
    speedPeakKmh: number | null;
    speedSource: 'dual-line' | 'flow' | null;
    speedConfidence: number;
    speedErrorMarginKmh: number | null;
    distanceMeters: number | null;
    isSpeeding: boolean;
    cameraShaking: boolean;
    zoneMeters: number;
    isManualZone: boolean;
  } | null>(null);
  const lastLockedHudSyncAtRef = useRef<number>(0);
  const lockedPlateReadoutRef = useRef<CvLockedPlateReadout | null>(null);
  lockedPlateReadoutRef.current = lockedPlateInfo
    ? {
        plateText: lockedPlateInfo.plateText,
        confidence: lockedPlateInfo.confidence,
        status: lockedPlateInfo.status,
      }
    : null;
  const plateCropCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const plateAbortRef = useRef<AbortController | null>(null);
  const lastPlateCropAtRef = useRef<number>(0);
  const bestPlateSharpnessRef = useRef<number>(0);
  const lockedTargetHintRef = useRef<CvLockedTargetHint | null>(null);
  const isOnlineRef = useRef<boolean>(isOnline);
  isOnlineRef.current = isOnline;

  const clearLockedVehicle = useCallback(() => {
    if (plateAbortRef.current) {
      plateAbortRef.current.abort();
      plateAbortRef.current = null;
    }
    lockedTrackIdRef.current = null;
    lockedTargetHintRef.current = null;
    bestPlateSharpnessRef.current = 0;
    setLockedTrackId(null);
    setLockedPlateInfo(null);
  }, []);

  const captureEnhancedPlateCrop = useCallback(
    (
      videoEl: HTMLVideoElement,
      track: CvTrackedObject
    ): { dataUrl: string; sharpness: number } | null => {
      const vw = videoEl.videoWidth;
      const vh = videoEl.videoHeight;
      if (vw < 16 || vh < 16) return null;

      // Capture a slightly padded ROI so the full license plate stays inside the crop
      const roi = estimateVehiclePlateRoi(track.rawLabel, track.box);
      const padX = roi.w * 0.22;
      const padY = roi.h * 0.25;
      const sx = Math.max(0, Math.floor((roi.x - padX) * vw));
      const sy = Math.max(0, Math.floor((roi.y - padY) * vh));
      const sw = Math.max(16, Math.min(vw - sx, Math.ceil((roi.w + padX * 2) * vw)));
      const sh = Math.max(12, Math.min(vh - sy, Math.ceil((roi.h + padY * 2) * vh)));

      // Upscale small crops cleanly for both the Magnifier PIP and Gemini OCR
      const outW = Math.max(240, Math.min(640, Math.round(sw * 2)));
      const outH = Math.max(120, Math.min(480, Math.round((outW * sh) / Math.max(1, sw))));

      if (!plateCropCanvasRef.current) {
        plateCropCanvasRef.current = document.createElement('canvas');
      }
      const pc = plateCropCanvasRef.current;
      pc.width = outW;
      pc.height = outH;
      const pctx = pc.getContext('2d', { willReadFrequently: true });
      if (!pctx) return null;

      pctx.imageSmoothingEnabled = true;
      pctx.imageSmoothingQuality = 'high';
      pctx.filter = 'contrast(1.16) brightness(1.04) saturate(0.95)';
      pctx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, outW, outH);
      pctx.filter = 'none';

      const img = pctx.getImageData(0, 0, outW, outH);
      const sharpness = computeRgbaSharpness(img.data, outW, outH);
      const dataUrl = pc.toDataURL('image/jpeg', 0.9);
      return { dataUrl, sharpness };
    },
    []
  );

  const requestPlateOcr = useCallback(
    async (cropDataUrl: string, trackId: number, vehicleLabel: string) => {
      if (!isOnlineRef.current) {
        setLockedPlateInfo((prev) =>
          prev && prev.trackId === trackId
            ? {
                ...prev,
                status: 'offline',
                noteVi: 'Đã khóa xe & vùng biển (đang offline — có thể giữ clip đọc lại sau)',
              }
            : prev
        );
        return;
      }

      if (plateAbortRef.current) {
        plateAbortRef.current.abort();
      }
      const ctrl = new AbortController();
      plateAbortRef.current = ctrl;

      setLockedPlateInfo((prev) =>
        prev && prev.trackId === trackId
          ? { ...prev, status: 'scanning', noteVi: 'Đang đọc biển số nét cao...' }
          : prev
      );

      try {
        const res = await fetch('/api/live-camera/read-plate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            plateCropBase64: cropDataUrl,
            vehicleLabel,
          }),
          signal: ctrl.signal,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await safeParseJSON(res, 'Không thể đọc phản hồi biển số từ máy chủ.')) as {
          readable?: boolean;
          plateNumber?: string;
          plateColor?: string;
          confidence?: number;
          noteVi?: string;
        } | null;

        if (ctrl.signal.aborted) return;
        const normalized = data?.readable ? normalizeVietnamesePlateText(data.plateNumber || '') : '';
        const finalPlate = normalized || (data?.readable ? String(data.plateNumber || '').trim() : '');

        setLockedPlateInfo((prev) =>
          prev && prev.trackId === trackId
            ? {
                ...prev,
                plateText: finalPlate,
                plateColor: String(data?.plateColor || 'unknown'),
                confidence: Math.max(0, Math.min(100, Math.round(Number(data?.confidence) || 0))),
                status: finalPlate ? 'matched' : 'unreadable',
                noteVi:
                  String(data?.noteVi || '') ||
                  (finalPlate
                    ? 'Đã nhận diện rõ biển số'
                    : 'Chưa thấy rõ chữ/số — lại gần hoặc bấm Đọc lại'),
              }
            : prev
        );
      } catch (err: any) {
        if (err?.name === 'AbortError' || ctrl.signal.aborted) return;
        setLockedPlateInfo((prev) =>
          prev && prev.trackId === trackId
            ? {
                ...prev,
                status: isOnlineRef.current ? 'unreadable' : 'offline',
                noteVi: isOnlineRef.current
                  ? 'Không đọc được biển lúc này — bấm Đọc lại khi xe rõ nét hơn'
                  : 'Đang ngoại tuyến — đã lưu ảnh phóng to vùng biển số',
              }
            : prev
        );
      } finally {
        if (plateAbortRef.current === ctrl) {
          plateAbortRef.current = null;
        }
      }
    },
    []
  );
  const cvConfigRef = useRef<CvConfig>({
    enabled: cvEnabled,
    modelTier: cvModelTier,
    filterMode: cvFilterMode,
    burnIntoRecording: cvBurnIntoRecording,
    showLabels: true,
    showTrackingId: true,
    showTrails: cvShowTrails,
    showTripwire: cvShowTripwire,
    showOpticsHud: true,
    showSpeedZone: cvSpeedEnabled,
    speedZoneMeters: CV_DEFAULT_SPEED_ZONE.zoneMeters,
    speedLimitKmh: CV_DEFAULT_SPEED_ZONE.speedLimitKmh,
    scoreThreshold: cvScoreThreshold,
  });
  cvConfigRef.current = {
    enabled: cvEnabled,
    modelTier: cvModelTier,
    filterMode: cvFilterMode,
    burnIntoRecording: cvBurnIntoRecording,
    showLabels: true,
    showTrackingId: true,
    showTrails: cvShowTrails,
    showTripwire: cvShowTripwire,
    showOpticsHud: true,
    showSpeedZone: cvSpeedEnabled && cvFilterMode !== 'product',
    speedZoneMeters: CV_DEFAULT_SPEED_ZONE.zoneMeters,
    speedLimitKmh: CV_DEFAULT_SPEED_ZONE.speedLimitKmh,
    scoreThreshold: cvScoreThreshold,
  };

  // Smart Highlight Buffer (Auto-captures rolling pre-roll + post-roll clips on key traffic events)
  const [autoHighlightEnabled, setAutoHighlightEnabled] = useState<boolean>(() =>
    shouldAutoEnableSmartHighlight(reviewType)
  );
  const [highlightState, setHighlightState] = useState<'off' | 'buffering' | 'capturing' | 'saved'>('off');
  const [activeHighlightAlert, setActiveHighlightAlert] = useState<{
    labelVi: string;
    detailVi: string;
    severity: 'high' | 'medium';
    mode: 'capturing' | 'saved';
  } | null>(null);
  const highlightSavedCount = useMemo(
    () => recordedTakes.filter((t) => Boolean(t.highlightMeta)).length,
    [recordedTakes]
  );
  const highlightSeqRef = useRef<number>(0);

  const recordingStateRef = useRef<'idle' | 'recording' | 'paused'>(recordingState);
  recordingStateRef.current = recordingState;
  const cameraStatusRef = useRef<'idle' | 'connecting' | 'ready' | 'error'>(cameraStatus);
  cameraStatusRef.current = cameraStatus;
  const highlightEnabledRef = useRef<boolean>(autoHighlightEnabled);
  highlightEnabledRef.current = autoHighlightEnabled;

  const highlightDetectorRef = useRef<SmartHighlightDetector>(
    new SmartHighlightDetector({
      enabled: autoHighlightEnabled,
      speedLimitKmh: CV_DEFAULT_SPEED_ZONE.speedLimitKmh,
    })
  );
  const highlightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const highlightRecorderRef = useRef<MediaRecorder | null>(null);
  const highlightStreamRef = useRef<MediaStream | null>(null);
  const highlightChunksRef = useRef<Blob[]>([]);
  const highlightRafRef = useRef<number | null>(null);
  const highlightRotateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const highlightPostRollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const highlightAlertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const highlightSegStartMsRef = useRef<number>(0);
  const highlightPendingEventRef = useRef<{
    event: SmartHighlightEvent;
    wallTimeMs: number;
    thumbUrl?: string;
    civicMeta?: CivicTakeMetadata;
  } | null>(null);
  const highlightAliveRef = useRef<boolean>(false);
  const onHighlightEventRef = useRef<(ev: SmartHighlightEvent) => void>(() => {});

  const prevIsOpenRef = useRef<boolean>(false);
  useEffect(() => {
    const justOpened = isOpen && !prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;
    if (!justOpened) return;
    setInsertMode(existingClipCount > 0 ? 'append' : 'replace');
    setMobileSheetOpen(false);
    setIsModeMenuOpen(false);
    setCivicHudEnabled(shouldAutoEnableCivicOverlay(reviewType));
    setShowCivicSettings(false);
    setCvFilterMode(reviewType === 'civic' ? 'traffic' : reviewType === 'product' ? 'product' : 'all');
    setCvSpeedEnabled(true);
    setAutoHighlightEnabled(shouldAutoEnableSmartHighlight(reviewType));
    setActiveHighlightAlert(null);
    highlightDetectorRef.current.reset();
    setShowCvSettings(false);
    if (!coachTopic && defaultTopic) {
      setCoachTopic(defaultTopic);
    }
    if (!teleprompterScript.trim()) {
      if (existingStudioScript.trim()) {
        setTeleprompterScript(existingStudioScript.trim());
      } else {
        setTeleprompterScript(
          reviewLanguage === 'en'
            ? 'Hey everyone, let us look at this in real 9:16 clarity right on camera — notice how sharp every detail looks today!'
            : 'Chào mọi người nha, hôm nay cùng mình quay cận cảnh thực tế trên khung hình 9:16 xem từng chi tiết bên ngoài có chuẩn như kỳ vọng không hen!'
        );
      }
    }
  }, [isOpen, existingClipCount, defaultTopic, existingStudioScript, reviewLanguage, reviewType, coachTopic, teleprompterScript]);

  const handleSelectCameraMode = useCallback(
    (nextMode: ReviewAnalysisMode) => {
      setIsModeMenuOpen(false);
      if (recordingState !== 'idle' || nextMode === reviewType) return;
      onChangeReviewType?.(nextMode);
      setManualDirectionIndex(0);
      const nextCivic = shouldAutoEnableCivicOverlay(nextMode);
      setCivicHudEnabled(nextCivic);
      if (!nextCivic) setShowCivicSettings(false);
      setCvFilterMode(nextMode === 'civic' ? 'traffic' : nextMode === 'product' ? 'product' : 'all');
      setCvSpeedEnabled(true);
      setAutoHighlightEnabled(shouldAutoEnableSmartHighlight(nextMode));
      setActiveHighlightAlert(null);
      highlightDetectorRef.current.reset();
    },
    [onChangeReviewType, recordingState, reviewType]
  );

  useEffect(() => {
    if (!isModeMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsModeMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModeMenuOpen]);

  const activeModeOption = useMemo(
    () => CAMERA_MODE_OPTIONS.find((m) => m.id === reviewType) ?? CAMERA_MODE_OPTIONS[0],
    [reviewType]
  );

  // Restore locally persisted offline clips once on open so zero takes are lost across reloads
  useEffect(() => {
    if (!isOpen || offlineVaultRestoredRef.current) return;
    offlineVaultRestoredRef.current = true;
    let cancelled = false;
    void loadOfflineTakes().then((restored) => {
      if (cancelled || restored.length === 0) {
        if (cancelled) {
          restored.forEach((t) => {
            try {
              URL.revokeObjectURL(t.url);
            } catch {}
          });
        }
        return;
      }
      setRecordedTakes((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const fresh = restored.filter((t) => !existingIds.has(t.id));
        if (fresh.length === 0) {
          restored.forEach((t) => {
            try {
              URL.revokeObjectURL(t.url);
            } catch {}
          });
          return prev;
        }
        const merged = [...prev, ...fresh].sort((a, b) => b.createdAt - a.createdAt);
        return merged;
      });
      setOfflineVaultNotice(`Đã khôi phục ${restored.length} clip đã lưu offline trên máy.`);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Keep storage usage estimate updated whenever takes change
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void estimateOfflineVaultStorage(recordedTakes).then((stats) => {
      if (!cancelled) setOfflineVaultStats(stats);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, recordedTakes]);

  // Check whether the active CV model + WASM runtime are cached for offline detection
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void checkOfflineCvPackStatus(cvModelTier).then((status) => {
      if (!cancelled) setOfflineCvStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, [cvModelTier, isOpen]);

  // Auto-dismiss transient offline vault restore notice
  useEffect(() => {
    if (!offlineVaultNotice) return;
    const t = window.setTimeout(() => setOfflineVaultNotice(null), 4000);
    return () => window.clearTimeout(t);
  }, [offlineVaultNotice]);

  // Automatically resolve street name once connectivity returns if we already have GPS coordinates
  useEffect(() => {
    if (!isOpen || !isOnline) return;
    const snap = civicTelemetryRef.current;
    if (
      civicConfigRef.current.enabled &&
      snap.lat !== null &&
      snap.lng !== null &&
      !snap.manualLockedAddress
    ) {
      void resolveCivicAddress(snap.lat, snap.lng, true, snap.accuracyMeters);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, isOpen]);

  const handlePrecacheOfflineCvPack = useCallback(async () => {
    if (isCachingCvPack) return;
    setIsCachingCvPack(true);
    setCvCacheError(null);
    setCvCacheProgress({ label: 'Đang chuẩn bị gói AI offline...', pct: 8 });
    const result = await precacheOfflineCvPack(cvModelTier, (label, pct) => {
      setCvCacheProgress({ label, pct });
    });
    setIsCachingCvPack(false);
    if (result.ok) {
      const nextStatus = await checkOfflineCvPackStatus(cvModelTier);
      setOfflineCvStatus(nextStatus);
      setTimeout(() => setCvCacheProgress(null), 1600);
    } else {
      setCvCacheProgress(null);
      setCvCacheError(result.error || 'Không thể lưu gói AI offline.');
    }
  }, [cvModelTier, isCachingCvPack]);

  const stopCivicTelemetryWatchers = useCallback(() => {
    if (geoWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      try {
        navigator.geolocation.clearWatch(geoWatchIdRef.current);
      } catch {}
      geoWatchIdRef.current = null;
    }
    if (geocodeAbortRef.current) {
      geocodeAbortRef.current.abort();
      geocodeAbortRef.current = null;
    }
    if (autoLocateAbortRef.current) {
      autoLocateAbortRef.current.abort();
      autoLocateAbortRef.current = null;
    }
    if (autoLocateTimerRef.current) {
      clearTimeout(autoLocateTimerRef.current);
      autoLocateTimerRef.current = null;
    }
    if (civicClockTimerRef.current) {
      clearInterval(civicClockTimerRef.current);
      civicClockTimerRef.current = null;
    }
    if (addressSearchAbortRef.current) {
      addressSearchAbortRef.current.abort();
      addressSearchAbortRef.current = null;
    }
    if (addressSearchDebounceRef.current) {
      clearTimeout(addressSearchDebounceRef.current);
      addressSearchDebounceRef.current = null;
    }
    lowAccFallbackStartedRef.current = false;
    lastGpsFixTimestampRef.current = 0;
    lastGpsPosRef.current = null;
  }, []);

  const resolveCivicAddress = useCallback(
    async (
      lat: number,
      lng: number,
      force = false,
      incomingAccuracyMeters?: number | null
    ) => {
      const nowMs = Date.now();
      const movedMeters = lastGeocodeCoordsRef.current
        ? computeHaversineDistanceMeters(
            lastGeocodeCoordsRef.current.lat,
            lastGeocodeCoordsRef.current.lng,
            lat,
            lng
          )
        : Number.POSITIVE_INFINITY;
      const accuracyImproved = shouldBypassGeocodeThrottleForAccuracy(
        bestGpsAccRef.current,
        incomingAccuracyMeters ?? null,
        movedMeters
      );

      if (
        !force &&
        !accuracyImproved &&
        !shouldRefreshReverseGeocode(
          lastGeocodeCoordsRef.current,
          lat,
          lng,
          lastGeocodeAtRef.current,
          nowMs
        )
      ) {
        return;
      }

      if (
        typeof incomingAccuracyMeters === 'number' &&
        Number.isFinite(incomingAccuracyMeters) &&
        (bestGpsAccRef.current === null || incomingAccuracyMeters < bestGpsAccRef.current)
      ) {
        bestGpsAccRef.current = incomingAccuracyMeters;
      }

      // Skip reverse-geocode network fetch when offline; hardware GPS lat/lng/speed remain live
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setCivicTelemetry((prev) => ({
          ...prev,
          isResolvingAddress: false,
        }));
        return;
      }

      lastGeocodeCoordsRef.current = { lat, lng };
      lastGeocodeAtRef.current = nowMs;

      geocodeAbortRef.current?.abort();
      const controller = new AbortController();
      geocodeAbortRef.current = controller;

      setCivicTelemetry((prev) => ({
        ...prev,
        isResolvingAddress: true,
      }));

      try {
        const url = `/api/civic/reverse-geocode?lat=${encodeURIComponent(lat.toFixed(6))}&lng=${encodeURIComponent(lng.toFixed(6))}`;
        const resp = await fetch(url, { signal: controller.signal });
        if (!resp.ok) throw new Error('reverse-geocode-failed');
        const data = (await resp.json()) as {
          formattedAddress?: string;
          shortLocation?: string;
          nearestCrossStreet?: string;
          roadDistanceMeters?: number | null;
          candidates?: CivicAddressCandidate[];
          source?: 'nominatim' | 'overpass' | 'photon';
        };
        if (controller.signal.aborted) return;
        const addr = (data.formattedAddress || '').trim();
        const shortLoc = (data.shortLocation || addr).trim();
        const candidates = Array.isArray(data.candidates) ? data.candidates : [];
        const nearestCross = (data.nearestCrossStreet || '').trim();
        const roadDist =
          typeof data.roadDistanceMeters === 'number' && Number.isFinite(data.roadDistanceMeters)
            ? data.roadDistanceMeters
            : null;
        if (addr) {
          setCivicTelemetry((prev) => {
            // Respect user's pinned street choice unless they explicitly force-refresh or move > 120m
            const keepManual = prev.manualLockedAddress && !force && movedMeters < 120;
            const nextAddr = keepManual ? prev.address : addr;
            const nextShort = keepManual ? prev.shortLocation : shortLoc;
            saveLastKnownCivicLocation({
              lat,
              lng,
              accuracyMeters: prev.accuracyMeters,
              address: nextAddr,
              shortLocation: nextShort,
            });
            return {
              ...prev,
              address: nextAddr,
              shortLocation: nextShort,
              nearestCrossStreet: nearestCross,
              roadDistanceMeters: roadDist,
              nearbyCandidates: candidates.length > 0 ? candidates : prev.nearbyCandidates,
              manualLockedAddress: keepManual,
              locationSource: keepManual ? 'manual' : data.source || 'nominatim',
              isResolvingAddress: false,
              errorMessage: null,
            };
          });
        } else {
          setCivicTelemetry((prev) => ({
            ...prev,
            nearbyCandidates: candidates.length > 0 ? candidates : prev.nearbyCandidates,
            isResolvingAddress: false,
          }));
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setCivicTelemetry((prev) => ({
          ...prev,
          isResolvingAddress: false,
          locationSource: prev.address ? prev.locationSource : 'coords',
        }));
      } finally {
        if (geocodeAbortRef.current === controller) {
          geocodeAbortRef.current = null;
        }
      }
    },
    []
  );

  // Tier 3: Automatic server-side IP/network geolocation fallback (no API key, works inside iframes & indoors)
  const triggerAutoNetworkLocate = useCallback(async (force = false) => {
    if (!force && hasLiveGpsFixRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (autoLocateAbortRef.current) return;

    const controller = new AbortController();
    autoLocateAbortRef.current = controller;
    setCivicTelemetry((prev) => ({
      ...prev,
      isResolvingAddress: true,
    }));

    try {
      const resp = await fetch('/api/civic/auto-locate', { signal: controller.signal });
      if (!resp.ok) throw new Error('auto-locate-failed');
      const data = (await resp.json()) as {
        lat?: number;
        lng?: number;
        accuracyMeters?: number;
        formattedAddress?: string;
        shortLocation?: string;
      };
      if (controller.signal.aborted || (!force && hasLiveGpsFixRef.current)) return;
      if (typeof data.lat === 'number' && typeof data.lng === 'number') {
        const addr = (data.formattedAddress || '').trim();
        const shortLoc = (data.shortLocation || addr).trim();
        const acc = typeof data.accuracyMeters === 'number' ? data.accuracyMeters : 3500;
        saveLastKnownCivicLocation({
          lat: data.lat,
          lng: data.lng,
          accuracyMeters: acc,
          address: addr,
          shortLocation: shortLoc,
        });
        setCivicTelemetry((prev) => {
          if (hasLiveGpsFixRef.current || prev.manualLockedAddress) {
            return { ...prev, isResolvingAddress: false };
          }
          return {
            ...prev,
            lat: data.lat!,
            lng: data.lng!,
            accuracyMeters: acc,
            gpsQuality: 'IP_APPROX',
            address: addr || prev.address,
            shortLocation: shortLoc || prev.shortLocation,
            locationSource: 'ip-auto',
            isResolvingAddress: false,
            errorMessage: null,
          };
        });
      } else {
        setCivicTelemetry((prev) => ({ ...prev, isResolvingAddress: false }));
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setCivicTelemetry((prev) => ({ ...prev, isResolvingAddress: false }));
    } finally {
      if (autoLocateAbortRef.current === controller) {
        autoLocateAbortRef.current = null;
      }
    }
  }, []);

  const applyGeolocationPosition = useCallback(
    (pos: GeolocationPosition, forceGeocode = false) => {
      const fixTimestampMs =
        typeof pos.timestamp === 'number' && Number.isFinite(pos.timestamp) && pos.timestamp > 0
          ? pos.timestamp
          : Date.now();
      // Reject out-of-order delayed fixes so the marker never jumps backward in time
      if (!forceGeocode && lastGpsFixTimestampRef.current > 0 && fixTimestampMs < lastGpsFixTimestampRef.current) {
        return;
      }

      hasLiveGpsFixRef.current = true;
      if (autoLocateTimerRef.current) {
        clearTimeout(autoLocateTimerRef.current);
        autoLocateTimerRef.current = null;
      }
      if (autoLocateAbortRef.current) {
        autoLocateAbortRef.current.abort();
        autoLocateAbortRef.current = null;
      }

      const { latitude, longitude, accuracy, altitude, speed, heading } = pos.coords;
      const rawAcc = Number.isFinite(accuracy) ? accuracy : null;
      const prevSnap = civicTelemetryRef.current;
      const smoothed = smoothGpsCoordinates(
        prevSnap.lat !== null && prevSnap.lng !== null
          ? {
              lat: prevSnap.lat,
              lng: prevSnap.lng,
              accuracyMeters: prevSnap.accuracyMeters,
              source: prevSnap.locationSource,
            }
          : null,
        {
          lat: latitude,
          lng: longitude,
          accuracyMeters: rawAcc,
          speedMetersPerSec: speed,
        }
      );
      if (!smoothed.accepted && !forceGeocode) {
        return;
      }

      lastGpsFixTimestampRef.current = fixTimestampMs;
      const finalLat = smoothed.lat;
      const finalLng = smoothed.lng;
      const finalAcc = smoothed.accuracyMeters;
      const prevPos = lastGpsPosRef.current;
      lastGpsPosRef.current = {
        lat: finalLat,
        lng: finalLng,
        accuracyMeters: finalAcc,
        timestampMs: fixTimestampMs,
      };

      const hasValidHeading =
        typeof heading === 'number' && Number.isFinite(heading) && heading >= 0 && heading <= 360;
      const accInfo = classifyGpsAccuracy(finalAcc, { hasFix: true });
      const gpsSpeedKmh = normalizeSpeedKmh(speed);
      const derivedSpeedKmh =
        gpsSpeedKmh === null
          ? estimateFallbackSpeedKmh(prevPos, lastGpsPosRef.current)
          : null;
      const speedKmh = gpsSpeedKmh !== null ? gpsSpeedKmh : derivedSpeedKmh;
      const speedSource: 'gps' | 'derived' | 'none' =
        gpsSpeedKmh !== null ? 'gps' : derivedSpeedKmh !== null ? 'derived' : 'none';
      const nowMs = Date.now();

      setCivicTelemetry((prev) => {
        if (prev.address && prev.locationSource !== 'ip-auto' && prev.locationSource !== 'cached') {
          saveLastKnownCivicLocation({
            lat: finalLat,
            lng: finalLng,
            accuracyMeters: finalAcc,
            address: prev.address,
            shortLocation: prev.shortLocation,
          });
        }
        const acceptGpsHeading = hasValidHeading && (speedKmh === null || speedKmh >= 2);
        const nextHeading = acceptGpsHeading
          ? Math.round(smoothHeadingDeg(prev.headingSource === 'gps' ? prev.headingDeg : null, heading, 0.45))
          : prev.headingDeg;
        return {
          ...prev,
          timestampMs: nowMs,
          lastFixAtMs: nowMs,
          isStaleFix: false,
          sampleCount: (prev.sampleCount ?? 0) + 1,
          lat: finalLat,
          lng: finalLng,
          accuracyMeters: finalAcc,
          altitudeMeters:
            typeof altitude === 'number' && Number.isFinite(altitude) ? altitude : null,
          speedKmh,
          speedSource,
          headingDeg: nextHeading,
          headingSource: acceptGpsHeading ? 'gps' : prev.headingSource,
          gpsQuality: accInfo.quality,
          locationSource:
            prev.locationSource === 'none' ||
            prev.locationSource === 'ip-auto' ||
            prev.locationSource === 'cached'
              ? 'coords'
              : prev.locationSource,
          errorMessage: null,
        };
      });

      void resolveCivicAddress(finalLat, finalLng, forceGeocode, finalAcc);
    },
    [resolveCivicAddress]
  );

  const startLowAccuracyGpsWatch = useCallback(() => {
    if (
      lowAccFallbackStartedRef.current ||
      typeof navigator === 'undefined' ||
      !navigator.geolocation
    ) {
      return;
    }
    lowAccFallbackStartedRef.current = true;
    if (geoWatchIdRef.current !== null) {
      try {
        navigator.geolocation.clearWatch(geoWatchIdRef.current);
      } catch {}
    }
    geoWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => applyGeolocationPosition(pos, false),
      () => {
        void triggerAutoNetworkLocate(false);
      },
      {
        enableHighAccuracy: false,
        maximumAge: 45_000,
        timeout: 8_000,
      }
    );
  }, [applyGeolocationPosition, triggerAutoNetworkLocate]);

  const handleGeolocationError = useCallback(
    (err: GeolocationPositionError) => {
      const denied = err.code === err.PERMISSION_DENIED;
      const isPolicyBlocked = isPermissionsPolicyGeoError(err.message);
      if (denied) {
        setCivicTelemetry((prev) => ({
          ...prev,
          gpsQuality: prev.lat !== null ? prev.gpsQuality : 'SEARCHING',
          errorMessage: isPolicyBlocked
            ? 'GPS vệ tinh bị chặn trong khung xem trước — đang tự định vị mạng'
            : 'Chưa cấp quyền GPS — đang tự định vị qua mạng',
        }));
        void triggerAutoNetworkLocate(false);
        return;
      }

      // Indoor timeout / unavailable -> automatically step down to Wi-Fi/Cell GPS + IP fallback
      startLowAccuracyGpsWatch();
      void triggerAutoNetworkLocate(false);
    },
    [startLowAccuracyGpsWatch, triggerAutoNetworkLocate]
  );

  const refreshCivicGpsFix = useCallback(() => {
    lastGeocodeAtRef.current = 0;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      void triggerAutoNetworkLocate(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => applyGeolocationPosition(pos, true),
      (err) => {
        handleGeolocationError(err);
        void triggerAutoNetworkLocate(true);
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 8_000 }
    );
  }, [applyGeolocationPosition, handleGeolocationError, triggerAutoNetworkLocate]);

  const applySearchedAddress = useCallback(async (item: CivicAddressSearchResult) => {
    setAddressQuery(item.formattedAddress);
    setCivicCustomNote('');
    setShowAddressDropdown(false);
    setAddressResults([]);
    setAddressSearchNote(
      item.matchType === 'exact'
        ? 'Đã định vị chính xác tọa độ & ghim lên khung hình.'
        : item.matchType === 'street'
        ? 'Đã khớp tuyến đường & ghim lên khung hình.'
        : 'Đã khớp khu vực & giữ nguyên số nhà của bạn.'
    );
    const approxAcc = item.matchType === 'exact' ? 8 : item.matchType === 'street' ? 20 : 55;
    saveLastKnownCivicLocation({
      lat: item.lat,
      lng: item.lng,
      accuracyMeters: approxAcc,
      address: item.formattedAddress,
      shortLocation: item.shortLocation,
    });
    setCivicTelemetry((prev) => ({
      ...prev,
      lat: item.lat,
      lng: item.lng,
      accuracyMeters: approxAcc,
      gpsQuality: item.matchType === 'exact' ? 'EXCELLENT' : item.matchType === 'street' ? 'GOOD' : 'FAIR',
      address: item.formattedAddress,
      shortLocation: item.shortLocation,
      locationSource: 'manual',
      manualLockedAddress: true,
      isResolvingAddress: false,
      errorMessage: null,
    }));

    // Enrich nearby Overpass road/intersection chips around the chosen exact coordinates
    try {
      const resp = await fetch(
        `/api/civic/reverse-geocode?lat=${encodeURIComponent(item.lat.toFixed(6))}&lng=${encodeURIComponent(item.lng.toFixed(6))}`
      );
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        nearestCrossStreet?: string;
        roadDistanceMeters?: number | null;
        candidates?: CivicAddressCandidate[];
      };
      setCivicTelemetry((prev) => {
        if (!prev.manualLockedAddress) return prev;
        return {
          ...prev,
          nearestCrossStreet: (data.nearestCrossStreet || '').trim(),
          roadDistanceMeters:
            typeof data.roadDistanceMeters === 'number' && Number.isFinite(data.roadDistanceMeters)
              ? data.roadDistanceMeters
              : prev.roadDistanceMeters,
          nearbyCandidates:
            Array.isArray(data.candidates) && data.candidates.length > 0
              ? data.candidates
              : prev.nearbyCandidates,
        };
      });
    } catch {
      // Non-critical nearby road enrichment
    }
  }, []);

  const runSmartAddressSearch = useCallback(
    async (rawQuery: string, autoSelectTop = false) => {
      const q = rawQuery.replace(/\s+/g, ' ').trim();
      if (q.length < 2) {
        setAddressResults([]);
        setIsSearchingAddress(false);
        setShowAddressDropdown(false);
        return;
      }

      addressSearchAbortRef.current?.abort();
      const controller = new AbortController();
      addressSearchAbortRef.current = controller;
      setIsSearchingAddress(true);
      setAddressSearchNote(null);

      try {
        const snap = civicTelemetryRef.current;
        const biasParams =
          snap.lat !== null && snap.lng !== null
            ? `&lat=${encodeURIComponent(snap.lat.toFixed(5))}&lng=${encodeURIComponent(snap.lng.toFixed(5))}`
            : '';
        const resp = await fetch(
          `/api/civic/search-address?q=${encodeURIComponent(q)}${biasParams}`,
          { signal: controller.signal }
        );
        if (!resp.ok) throw new Error('search-address-failed');
        const data = (await resp.json()) as { results?: CivicAddressSearchResult[] };
        if (controller.signal.aborted) return;
        const items = Array.isArray(data.results) ? data.results : [];

        if (autoSelectTop) {
          if (items.length > 0) {
            await applySearchedAddress(items[0]);
          } else {
            // Smart fallback: pin the exact typed address directly so HUD updates immediately
            setCivicTelemetry((prev) => {
              if (prev.lat !== null && prev.lng !== null) {
                saveLastKnownCivicLocation({
                  lat: prev.lat,
                  lng: prev.lng,
                  accuracyMeters: prev.accuracyMeters,
                  address: q,
                  shortLocation: q,
                });
              }
              return {
                ...prev,
                address: q,
                shortLocation: q,
                manualLockedAddress: true,
                locationSource: 'manual',
                errorMessage: null,
              };
            });
            setCivicCustomNote('');
            setShowAddressDropdown(false);
            setAddressResults([]);
            setAddressSearchNote('Đã ghim địa chỉ thủ công lên khung hình (chưa tìm thấy tọa độ khớp).');
          }
          return;
        }

        setAddressResults(items);
        setShowAddressDropdown(true);
        if (items.length === 0) {
          setAddressSearchNote('Không thấy gợi ý — bấm "Định vị" để ghim trực tiếp địa chỉ này.');
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (autoSelectTop) {
          setCivicTelemetry((prev) => ({
            ...prev,
            address: q,
            shortLocation: q,
            manualLockedAddress: true,
            locationSource: 'manual',
            errorMessage: null,
          }));
          setCivicCustomNote('');
          setAddressSearchNote('Đã ghim địa chỉ thủ công lên khung hình.');
        }
      } finally {
        if (addressSearchAbortRef.current === controller) {
          addressSearchAbortRef.current = null;
          setIsSearchingAddress(false);
        }
      }
    },
    [applySearchedAddress]
  );

  const handleAddressQueryChange = useCallback(
    (value: string) => {
      const clipped = value.slice(0, 140);
      setAddressQuery(clipped);
      setAddressSearchNote(null);
      if (addressSearchDebounceRef.current) {
        clearTimeout(addressSearchDebounceRef.current);
      }
      const trimmed = clipped.trim();
      if (trimmed.length < 2) {
        addressSearchAbortRef.current?.abort();
        setAddressResults([]);
        setShowAddressDropdown(false);
        setIsSearchingAddress(false);
        return;
      }
      addressSearchDebounceRef.current = setTimeout(() => {
        void runSmartAddressSearch(trimmed, false);
      }, 320);
    },
    [runSmartAddressSearch]
  );

  // Manage live GMT+7 clock + 4-tier smart automatic GPS pipeline + compass orientation fallback
  useEffect(() => {
    if (!isOpen || !civicHudEnabled) {
      stopCivicTelemetryWatchers();
      return;
    }

    hasLiveGpsFixRef.current = false;
    lowAccFallbackStartedRef.current = false;

    // Tier 4 instant hydration from last-known cached location (eliminates blank frame 0)
    const cached = loadLastKnownCivicLocation();
    if (cached) {
      setCivicTelemetry((prev) =>
        prev.lat !== null
          ? { ...prev, timestampMs: Date.now() }
          : {
              ...prev,
              timestampMs: Date.now(),
              lat: cached.lat,
              lng: cached.lng,
              accuracyMeters: cached.accuracyMeters,
              address: cached.address,
              shortLocation: cached.shortLocation,
              gpsQuality: 'CACHED',
              locationSource: 'cached',
            }
      );
    } else {
      setCivicTelemetry((prev) => ({ ...prev, timestampMs: Date.now() }));
    }

    // Tier 1: High-accuracy satellite GPS watch
    const startPrimaryWatch = () => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        void triggerAutoNetworkLocate(false);
        return;
      }
      if (geoWatchIdRef.current !== null) {
        try {
          navigator.geolocation.clearWatch(geoWatchIdRef.current);
        } catch {}
      }
      geoWatchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => applyGeolocationPosition(pos, false),
        handleGeolocationError,
        {
          enableHighAccuracy: true,
          maximumAge: 1500,
          timeout: 10_000,
        }
      );
    };

    // 1Hz clock tick (smooth live seconds + stale-fix health + gentle outdoor satellite recovery)
    civicClockTimerRef.current = setInterval(() => {
      const nowMs = Date.now();
      const curSnap = civicTelemetryRef.current;
      const stale = isGpsFixStale(curSnap, nowMs);
      civicTelemetryRef.current = { ...curSnap, timestampMs: nowMs, isStaleFix: stale };
      setCivicTelemetry((prev) => ({
        ...prev,
        timestampMs: nowMs,
        isStaleFix: isGpsFixStale(prev, nowMs),
      }));

      // If stepped down to low-accuracy fallback indoors, gently re-probe high-accuracy GPS outdoors
      if (
        lowAccFallbackStartedRef.current &&
        isOnlineRef.current &&
        (typeof document === 'undefined' || !document.hidden) &&
        (curSnap.accuracyMeters === null || curSnap.accuracyMeters > 60 || stale) &&
        nowMs - lastSatelliteRetryAtRef.current >= 25_000
      ) {
        lastSatelliteRetryAtRef.current = nowMs;
        lowAccFallbackStartedRef.current = false;
        startPrimaryWatch();
      }
    }, 1000);

    startPrimaryWatch();

    // Auto-kick Tier 3 network locate after 2.8s if indoors / Airplane-mode Wi-Fi hasn't locked GPS yet
    autoLocateTimerRef.current = setTimeout(() => {
      if (!hasLiveGpsFixRef.current) {
        void triggerAutoNetworkLocate(false);
      }
    }, 2800);

    // Auto-upgrade to live satellite GPS immediately if user grants permission or regains signal
    let permStatus: PermissionStatus | null = null;
    const handlePermChange = () => {
      if (permStatus?.state === 'granted') {
        lowAccFallbackStartedRef.current = false;
        startPrimaryWatch();
      }
    };
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((status) => {
          permStatus = status;
          status.onchange = handlePermChange;
          if (status.state === 'denied') {
            void triggerAutoNetworkLocate(false);
          }
        })
        .catch(() => {});
    }

    const handleReconnect = () => {
      if (!hasLiveGpsFixRef.current) {
        lowAccFallbackStartedRef.current = false;
        startPrimaryWatch();
        void triggerAutoNetworkLocate(false);
      }
    };
    window.addEventListener('online', handleReconnect);
    window.addEventListener('focus', handleReconnect);

    // Compass heading fallback for stationary standing capture
    const handleOrientation = (ev: DeviceOrientationEvent) => {
      const webkitHeading = (ev as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      let nextHeading: number | null = null;
      if (typeof webkitHeading === 'number' && Number.isFinite(webkitHeading)) {
        nextHeading = webkitHeading;
      } else if (typeof ev.alpha === 'number' && Number.isFinite(ev.alpha)) {
        nextHeading = (360 - ev.alpha) % 360;
      }
      if (nextHeading === null) return;
      const rounded = Math.round(((nextHeading % 360) + 360) % 360);
      setCivicTelemetry((prev) => {
        if (prev.speedKmh !== null && prev.speedKmh >= 4 && prev.headingSource === 'gps') {
          return prev;
        }
        // Shortest-angle circular delta prevents 359° -> 0° North wrap-around jitter
        if (
          prev.headingDeg !== null &&
          Math.abs(computeCircularAngleDiffDeg(prev.headingDeg, rounded)) < 3
        ) {
          return prev;
        }
        const smoothedHeading = Math.round(
          smoothHeadingDeg(prev.headingSource === 'compass' ? prev.headingDeg : null, rounded, 0.3)
        );
        return {
          ...prev,
          headingDeg: smoothedHeading,
          headingSource: 'compass',
        };
      });
    };

    if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      window.addEventListener('deviceorientation', handleOrientation, true);
    }

    return () => {
      stopCivicTelemetryWatchers();
      if (permStatus) {
        permStatus.onchange = null;
      }
      window.removeEventListener('online', handleReconnect);
      window.removeEventListener('focus', handleReconnect);
      if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
        window.removeEventListener('deviceorientation', handleOrientation, true);
      }
    };
  }, [
    applyGeolocationPosition,
    civicHudEnabled,
    handleGeolocationError,
    isOpen,
    stopCivicTelemetryWatchers,
    triggerAutoNetworkLocate,
  ]);

  const stopCaptureLoop = useCallback(() => {
    isRecordingActiveRef.current = false;
    isRecordingPausedRef.current = false;
    if (captureRafRef.current !== null) {
      cancelAnimationFrame(captureRafRef.current);
      captureRafRef.current = null;
    }
  }, []);

  const stopHighlightBuffer = useCallback(() => {
    highlightAliveRef.current = false;
    if (highlightRotateTimerRef.current) {
      clearTimeout(highlightRotateTimerRef.current);
      highlightRotateTimerRef.current = null;
    }
    if (highlightPostRollTimerRef.current) {
      clearTimeout(highlightPostRollTimerRef.current);
      highlightPostRollTimerRef.current = null;
    }
    if (highlightAlertTimerRef.current) {
      clearTimeout(highlightAlertTimerRef.current);
      highlightAlertTimerRef.current = null;
    }
    if (highlightRafRef.current !== null) {
      cancelAnimationFrame(highlightRafRef.current);
      highlightRafRef.current = null;
    }
    highlightPendingEventRef.current = null;
    const rec = highlightRecorderRef.current;
    if (rec) {
      rec.ondataavailable = null;
      rec.onstop = null;
      if (rec.state !== 'inactive') {
        try {
          rec.stop();
        } catch {}
      }
      highlightRecorderRef.current = null;
    }
    if (highlightStreamRef.current) {
      highlightStreamRef.current.getVideoTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      highlightStreamRef.current = null;
    }
    highlightChunksRef.current = [];
    setHighlightState('off');
  }, []);

  const startHighlightSegment = useCallback(() => {
    if (
      !isOpenRef.current ||
      !cvConfigRef.current.enabled ||
      !highlightEnabledRef.current ||
      cameraStatusRef.current !== 'ready' ||
      recordingStateRef.current !== 'idle'
    ) {
      stopHighlightBuffer();
      return;
    }
    const videoEl = liveVideoRef.current;
    if (!videoEl || videoEl.readyState < 2 || videoEl.videoWidth <= 0) {
      if (highlightRotateTimerRef.current) clearTimeout(highlightRotateTimerRef.current);
      highlightAliveRef.current = true;
      highlightRotateTimerRef.current = setTimeout(() => {
        if (highlightAliveRef.current && recordingStateRef.current === 'idle') {
          startHighlightSegment();
        }
      }, 250);
      return;
    }

    // Clean up any previous segment handles without clearing alive state
    if (highlightRotateTimerRef.current) {
      clearTimeout(highlightRotateTimerRef.current);
      highlightRotateTimerRef.current = null;
    }
    if (highlightPostRollTimerRef.current) {
      clearTimeout(highlightPostRollTimerRef.current);
      highlightPostRollTimerRef.current = null;
    }
    if (highlightRafRef.current !== null) {
      cancelAnimationFrame(highlightRafRef.current);
      highlightRafRef.current = null;
    }
    const prevRec = highlightRecorderRef.current;
    if (prevRec) {
      prevRec.ondataavailable = null;
      prevRec.onstop = null;
      if (prevRec.state !== 'inactive') {
        try {
          prevRec.stop();
        } catch {}
      }
      highlightRecorderRef.current = null;
    }
    if (highlightStreamRef.current) {
      highlightStreamRef.current.getVideoTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      highlightStreamRef.current = null;
    }

    if (!highlightCanvasRef.current) {
      highlightCanvasRef.current = document.createElement('canvas');
    }
    const canvasEl = highlightCanvasRef.current;
    const isCompactViewport = typeof window !== 'undefined' && window.innerWidth < 1024;
    const targetW = isCompactViewport ? 540 : 720;
    const targetH = isCompactViewport ? 960 : 1280;
    canvasEl.width = targetW;
    canvasEl.height = targetH;
    const ctx = canvasEl.getContext('2d', { alpha: false });

    const drawHighlightFrame = () => {
      if (!ctx || !liveVideoRef.current || liveVideoRef.current.readyState < 2 || liveVideoRef.current.videoWidth <= 0) {
        return;
      }
      const v = liveVideoRef.current;
      const rCfg = renderConfigRef.current;
      const crop = computeAspectCropRect(v.videoWidth, v.videoHeight, targetW, targetH, rCfg.digitalZoom);
      ctx.save();
      if (rCfg.bakeMirrorIntoRecording) {
        ctx.translate(targetW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(v, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, targetW, targetH);
      ctx.restore();

      const cvCfg = cvConfigRef.current;
      if (
        cvCfg.enabled &&
        (cvActiveTracksRef.current.length > 0 || cvCfg.showTripwire || cvCfg.showSpeedZone)
      ) {
        const cropNorm = {
          sx: crop.sx / v.videoWidth,
          sy: crop.sy / v.videoHeight,
          sw: crop.sw / v.videoWidth,
          sh: crop.sh / v.videoHeight,
        };
        drawComputerVisionOnCanvas(ctx, targetW, targetH, cvActiveTracksRef.current, cropNorm, {
          mirrorX: rCfg.bakeMirrorIntoRecording,
          showLabels: cvCfg.showLabels,
          showTrackingId: cvCfg.showTrackingId,
          showTrails: cvCfg.showTrails,
          showTripwire: cvCfg.showTripwire,
          tripwireCounts: {
            forward: cvTrackerRef.current.getCounts().lineCrossForward,
            reverse: cvTrackerRef.current.getCounts().lineCrossReverse,
          },
          speedZone: {
            ...cvTrackerRef.current.getSpeedConfig(),
            enabled: cvCfg.showSpeedZone,
            speedLimitKmh: cvSpeedLimitKmhRef.current,
            cameraShaking: Boolean(cvTrackerRef.current.getSpeedConfig().cameraShaking),
            autoCalibrate: cvSpeedZonePresetRef.current === 'auto',
            digitalZoom: rCfg.digitalZoom,
          },
          lockedTrackId: lockedTrackIdRef.current,
          plateReadout: lockedPlateReadoutRef.current,
          showPlateRoi: true,
          hideUnconfirmedNoise: true,
        });
      }

      const civicCfg = civicConfigRef.current;
      if (civicCfg.enabled) {
        drawCivicTelemetryOnCanvas(
          ctx,
          targetW,
          targetH,
          { ...civicTelemetryRef.current, timestampMs: Date.now() },
          { ...civicCfg, isRecording: Boolean(highlightPendingEventRef.current) }
        );
      }
    };

    if (typeof canvasEl.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      return;
    }

    drawHighlightFrame();
    const captureStream = canvasEl.captureStream(20);
    highlightStreamRef.current = captureStream;

    const chosen = selectCameraRecorderMimeType(
      (mime) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)
    );
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(captureStream, {
        mimeType: chosen.mimeType,
        videoBitsPerSecond: isCompactViewport ? 1_600_000 : 2_400_000,
      });
    } catch {
      try {
        recorder = new MediaRecorder(captureStream);
      } catch {
        stopHighlightBuffer();
        return;
      }
    }

    highlightChunksRef.current = [];
    highlightPendingEventRef.current = null;
    highlightSegStartMsRef.current = Date.now();
    highlightAliveRef.current = true;
    const actualMime = recorder.mimeType || chosen.mimeType || 'video/webm';
    const fileExt: 'mp4' | 'webm' = actualMime.includes('mp4') ? 'mp4' : 'webm';

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        highlightChunksRef.current.push(ev.data);
      }
    };

    recorder.onstop = () => {
      const pending = highlightPendingEventRef.current;
      highlightPendingEventRef.current = null;
      const chunks = highlightChunksRef.current;
      highlightChunksRef.current = [];

      if (pending && chunks.length > 0) {
        const blob = new Blob(chunks, { type: actualMime });
        if (blob.size >= 1024) {
          const capturedAtMs = pending.wallTimeMs;
          const durationSec = Math.max(
            2,
            Number(((Date.now() - highlightSegStartMsRef.current) / 1000).toFixed(1))
          );
          highlightSeqRef.current += 1;
          const nextIdx = highlightSeqRef.current;
          const fileName = buildHighlightFilename(pending.event.type, nextIdx, fileExt, capturedAtMs);
          const file = new File([blob], fileName, { type: actualMime, lastModified: capturedAtMs });
          const objectUrl = URL.createObjectURL(blob);
          const newTake: RecordedTakeItem = {
            id: `hl_take_${capturedAtMs}_${Math.random().toString(36).slice(2, 7)}`,
            file,
            url: objectUrl,
            durationSec,
            sizeBytes: blob.size,
            mimeType: actualMime,
            aspectPreset: '9:16',
            createdAt: capturedAtMs,
            label: `${pending.event.labelVi} #${nextIdx}`,
            civicTelemetry: pending.civicMeta,
            highlightMeta: {
              eventType: pending.event.type,
              labelVi: pending.event.labelVi,
              detailVi: pending.event.detailVi,
              severity: pending.event.severity,
              speedKmh: pending.event.speedKmh,
              speedLimitKmh: pending.event.speedLimitKmh,
              trackIds: pending.event.trackIds,
              preRollSec: Math.min(
                DEFAULT_HIGHLIGHT_CONFIG.preRollSec,
                Math.max(0.5, Number(((capturedAtMs - highlightSegStartMsRef.current) / 1000).toFixed(1)))
              ),
              postRollSec: DEFAULT_HIGHLIGHT_CONFIG.postRollSec,
              capturedAtMs,
              thumbnailUrl: pending.thumbUrl,
            },
          };

          void saveOfflineTake(newTake, reviewType);
          setRecordedTakes((prev) => {
            const combined = [newTake, ...prev];
            // Cap auto-highlight clips cleanly to avoid unbounded mobile RAM usage
            let autoCount = 0;
            const kept: RecordedTakeItem[] = [];
            for (const item of combined) {
              if (item.highlightMeta) {
                autoCount += 1;
                if (autoCount > MAX_AUTO_HIGHLIGHT_CLIPS) {
                  try {
                    URL.revokeObjectURL(item.url);
                  } catch {}
                  void deleteOfflineTake(item.id);
                  continue;
                }
              }
              kept.push(item);
            }
            return kept;
          });
          setHighlightState('saved');
          setActiveHighlightAlert({
            labelVi: pending.event.labelVi,
            detailVi: pending.event.detailVi,
            severity: pending.event.severity,
            mode: 'saved',
          });
          if (highlightAlertTimerRef.current) clearTimeout(highlightAlertTimerRef.current);
          highlightAlertTimerRef.current = setTimeout(() => {
            setActiveHighlightAlert(null);
            if (highlightAliveRef.current) setHighlightState('buffering');
          }, 2600);
        }
      }

      if (highlightAliveRef.current && recordingStateRef.current === 'idle') {
        startHighlightSegment();
      }
    };

    try {
      recorder.start(1000);
      highlightRecorderRef.current = recorder;
      setHighlightState('buffering');
    } catch {
      stopHighlightBuffer();
      return;
    }

    let lastDrawAt = 0;
    const pumpHighlight = (nowMs: number) => {
      if (!highlightAliveRef.current || recordingStateRef.current !== 'idle') return;
      if (nowMs - lastDrawAt >= 48) {
        lastDrawAt = nowMs;
        drawHighlightFrame();
      }
      highlightRafRef.current = requestAnimationFrame(pumpHighlight);
    };
    highlightRafRef.current = requestAnimationFrame(pumpHighlight);

    // Idle rotation every 12s caps memory (~2.5 MB) while preserving ~6s avg pre-roll with valid headers
    highlightRotateTimerRef.current = setTimeout(() => {
      if (
        highlightAliveRef.current &&
        !highlightPendingEventRef.current &&
        highlightRecorderRef.current?.state === 'recording'
      ) {
        try {
          highlightRecorderRef.current.stop();
        } catch {}
      }
    }, 12000);
  }, [stopHighlightBuffer]);

  // Wire event trigger callback (always reads fresh refs)
  onHighlightEventRef.current = (ev: SmartHighlightEvent) => {
    if (highlightPendingEventRef.current) return;

    const wallTimeMs = Date.now();
    const civicMeta = civicConfigRef.current.enabled
      ? buildCivicTakeMetadata(civicTelemetryRef.current, civicConfigRef.current, wallTimeMs)
      : undefined;

    if (highlightRecorderRef.current?.state === 'recording') {
      let thumbUrl: string | undefined;
      try {
        thumbUrl = highlightCanvasRef.current?.toDataURL('image/jpeg', 0.72);
      } catch {}

      highlightPendingEventRef.current = { event: ev, wallTimeMs, thumbUrl, civicMeta };
      if (highlightRotateTimerRef.current) {
        clearTimeout(highlightRotateTimerRef.current);
        highlightRotateTimerRef.current = null;
      }
      setHighlightState('capturing');
      setActiveHighlightAlert({
        labelVi: ev.labelVi,
        detailVi: ev.detailVi,
        severity: ev.severity,
        mode: 'capturing',
      });
      if (highlightAlertTimerRef.current) clearTimeout(highlightAlertTimerRef.current);

      const postRollMs = Math.round(DEFAULT_HIGHLIGHT_CONFIG.postRollSec * 1000);
      highlightPostRollTimerRef.current = setTimeout(() => {
        if (highlightRecorderRef.current?.state === 'recording') {
          try {
            highlightRecorderRef.current.stop();
          } catch {}
        }
      }, postRollMs);
    } else {
      // During manual recording, show a sleek non-intrusive notice without interrupting main encoder
      setActiveHighlightAlert({
        labelVi: ev.labelVi,
        detailVi: ev.detailVi,
        severity: ev.severity,
        mode: 'capturing',
      });
      if (highlightAlertTimerRef.current) clearTimeout(highlightAlertTimerRef.current);
      highlightAlertTimerRef.current = setTimeout(() => {
        setActiveHighlightAlert(null);
      }, 2800);
    }
  };

  // Start / yield rolling highlight buffer cleanly alongside CV & manual recording
  useEffect(() => {
    const shouldRun =
      isOpen && cvEnabled && autoHighlightEnabled && cameraStatus === 'ready' && recordingState === 'idle';
    if (shouldRun) {
      startHighlightSegment();
    } else {
      stopHighlightBuffer();
    }
    return () => {
      stopHighlightBuffer();
    };
  }, [isOpen, cvEnabled, autoHighlightEnabled, cameraStatus, recordingState, startHighlightSegment, stopHighlightBuffer]);

  const teardownHardware = useCallback(() => {
    stopHighlightBuffer();
    stopCivicTelemetryWatchers();
    coachAbortRef.current?.abort();
    coachAbortRef.current = null;
    frameCheckAbortRef.current?.abort();
    frameCheckAbortRef.current = null;
    stopCaptureLoop();
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (audioMeterTimerRef.current) {
      clearInterval(audioMeterTimerRef.current);
      audioMeterTimerRef.current = null;
    }
    if (lumaTimerRef.current) {
      clearInterval(lumaTimerRef.current);
      lumaTimerRef.current = null;
    }
    if (focusTimerRef.current) {
      clearTimeout(focusTimerRef.current);
      focusTimerRef.current = null;
    }
    if (zoomGestureHudTimerRef.current) {
      clearTimeout(zoomGestureHudTimerRef.current);
      zoomGestureHudTimerRef.current = null;
    }
    if (zoomAnimationRafRef.current !== null) {
      cancelAnimationFrame(zoomAnimationRafRef.current);
      zoomAnimationRafRef.current = null;
    }
    if (promptScrollRafRef.current !== null) {
      cancelAnimationFrame(promptScrollRafRef.current);
      promptScrollRafRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {}
    }
    recorderRef.current = null;

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        void audioContextRef.current.close();
      } catch {}
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    micGainNodeRef.current = null;
    highPassNodeRef.current = null;
    processedAudioDestRef.current = null;
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
    setRecordingState('idle');
    setCountdownRemaining(0);
    setIsPromptScrolling(false);
  }, [stopCaptureLoop, stopCivicTelemetryWatchers]);

  // Direct-DOM Audio Metering (11 Hz, ZERO React re-renders!)
  const setupAudioPipeline = useCallback(
    (stream: MediaStream) => {
      if (audioMeterTimerRef.current) {
        clearInterval(audioMeterTimerRef.current);
        audioMeterTimerRef.current = null;
      }
      if (audioContextRef.current) {
        try {
          void audioContextRef.current.close();
        } catch {}
        audioContextRef.current = null;
      }
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        if (audioMeterBarRef.current) audioMeterBarRef.current.style.width = '0%';
        if (audioMeterTextRef.current) audioMeterTextRef.current.textContent = 'NO MIC';
        return;
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        audioContextRef.current = ctx;
        const source = ctx.createMediaStreamSource(new MediaStream(audioTracks));

        const highPass = ctx.createBiquadFilter();
        highPass.type = 'highpass';
        highPass.frequency.value = voiceClarityEnabled ? 85 : 10;
        highPassNodeRef.current = highPass;

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -22;
        compressor.knee.value = 18;
        compressor.ratio.value = 3.5;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.16;

        const gain = ctx.createGain();
        gain.gain.value = micMutedRef.current ? 0 : 1;
        micGainNodeRef.current = gain;

        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.72;
        analyserRef.current = analyser;

        const dest = ctx.createMediaStreamDestination();
        processedAudioDestRef.current = dest;

        source.connect(highPass);
        highPass.connect(compressor);
        compressor.connect(gain);
        gain.connect(analyser);
        gain.connect(dest);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        audioMeterTimerRef.current = setInterval(() => {
          if (!analyserRef.current) return;
          if (micMutedRef.current) {
            if (audioMeterBarRef.current) audioMeterBarRef.current.style.width = '0%';
            if (audioMeterTextRef.current) audioMeterTextRef.current.textContent = 'MUTE';
            return;
          }
          analyserRef.current.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const norm = (dataArray[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);
          const db = rms > 0.0005 ? Math.max(-60, Math.min(0, 20 * Math.log10(rms))) : -60;
          const pct = Math.max(0, Math.min(100, Math.round(((db + 60) / 60) * 100)));

          if (audioMeterBarRef.current) {
            audioMeterBarRef.current.style.width = `${pct}%`;
            audioMeterBarRef.current.style.backgroundColor =
              pct > 85 ? '#f43f5e' : pct > 55 ? '#fbbf24' : '#34d399';
          }
          if (audioMeterTextRef.current) {
            audioMeterTextRef.current.textContent = `${Math.round(db)}dB`;
          }

          if (voiceAutoArmedRef.current && !isRecordingActiveRef.current) {
            const voiceEval = evaluateVoiceTriggerFrame({
              db,
              thresholdDb: -34,
              consecutiveActiveFrames: voiceTriggerStreakRef.current,
              requiredFrames: 3,
            });
            voiceTriggerStreakRef.current = voiceEval.nextActiveFrames;
            if (voiceEval.shouldStartRecording) {
              voiceTriggerStreakRef.current = 0;
              voiceTriggerStartRef.current();
            }
          } else {
            voiceTriggerStreakRef.current = 0;
          }

          if (
            isRecordingActiveRef.current &&
            !isRecordingPausedRef.current &&
            autoStopOnSilenceRef.current
          ) {
            const elapsedSec = Math.floor(
              (Date.now() - recStartTimestampRef.current - pausedAccumMsRef.current) / 1000
            );
            const silenceEval = evaluateSilenceAutoStopFrame({
              db,
              elapsedSec,
              hadSpeech: silenceHadSpeechRef.current,
              consecutiveSilentFrames: silenceStreakRef.current,
              requiredSilentFrames: 36,
            });
            silenceHadSpeechRef.current = silenceEval.nextHadSpeech;
            silenceStreakRef.current = silenceEval.nextSilentFrames;
            if (silenceEval.shouldStopRecording) {
              silenceHadSpeechRef.current = false;
              silenceStreakRef.current = 0;
              autoStopActionRef.current();
            }
          } else if (!isRecordingActiveRef.current) {
            silenceHadSpeechRef.current = false;
            silenceStreakRef.current = 0;
          }
        }, 90);
      } catch (err) {
        console.warn('[LIVE-CAMERA] Web Audio pipeline fallback:', err);
      }
    },
    [voiceClarityEnabled]
  );

  useEffect(() => {
    if (micGainNodeRef.current) {
      micGainNodeRef.current.gain.value = micMuted ? 0 : 1;
    }
    if (highPassNodeRef.current) {
      highPassNodeRef.current.frequency.value = voiceClarityEnabled ? 85 : 10;
    }
  }, [micMuted, voiceClarityEnabled]);

  const waitForVideoPlaybackReady = useCallback(
    async (videoEl: HTMLVideoElement, stream: MediaStream) => {
      // Flush previous GPU SurfaceTexture cleanly so Chrome Android never freezes on stale frame
      videoEl.srcObject = null;
      videoEl.srcObject = stream;
      // Kick hardware media decoder immediately while waiting for first decoded frame
      void videoEl.play().catch(() => {});

      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          videoEl.removeEventListener('loadeddata', onReady);
          videoEl.removeEventListener('playing', onReady);
          resolve();
        };
        const onReady = () => {
          if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
            finish();
          }
        };
        const timer = setTimeout(finish, 1400);
        videoEl.addEventListener('loadeddata', onReady);
        videoEl.addEventListener('playing', onReady);
        if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
          finish();
        }
      });

      if (videoEl.paused) {
        try {
          await videoEl.play();
        } catch {}
      }
    },
    []
  );

  const startLumaSampler = useCallback(() => {
    if (lumaTimerRef.current) {
      clearInterval(lumaTimerRef.current);
      lumaTimerRef.current = null;
    }
    prevLumaGridRef.current = null;
    let tickCount = 0;

    lumaTimerRef.current = setInterval(() => {
      const videoEl = liveVideoRef.current;
      if (!videoEl || videoEl.readyState < 2 || videoEl.videoWidth <= 0) return;
      if (!lumaCanvasRef.current) {
        lumaCanvasRef.current = document.createElement('canvas');
        lumaCanvasRef.current.width = 32;
        lumaCanvasRef.current.height = 32;
      }
      const lCtx = lumaCanvasRef.current.getContext('2d', { willReadFrequently: true });
      if (!lCtx) return;
      lCtx.drawImage(videoEl, 0, 0, 32, 32);
      const imgData = lCtx.getImageData(0, 0, 32, 32);
      tickCount += 1;

      // Sub-ms Real-Time Motion, Shake & Composition Coach (Direct-DOM updates, zero React re-renders)
      const currGrid = extractCompactLumaGrid(imgData.data, 32, 32);
      const motion = analyzeLiveFrameMotionAndComposition({
        prevLuma: prevLumaGridRef.current,
        currLuma: currGrid,
        width: 32,
        height: 32,
        expectedVector: activeVectorRef.current,
      });
      prevLumaGridRef.current = currGrid;

      if (motionBadgeRef.current) {
        motionBadgeRef.current.textContent = motion.coachingVi;
        motionBadgeRef.current.style.color =
          motion.stabilityStatus === 'too-fast'
            ? '#fda4af'
            : motion.stabilityStatus === 'smooth-motion'
              ? '#fcd34d'
              : '#6ee7b7';
      }
      if (sweetSpotBracketRef.current) {
        sweetSpotBracketRef.current.dataset.steady =
          motion.stabilityStatus === 'steady' ? 'true' : 'false';
      }

      // Run full exposure telemetry & Smart Auto Exposure every 2nd tick (~960ms)
      if (tickCount % 2 === 1) {
        const nextTelemetry = analyzeFrameLuminanceFromRgba(imgData.data, 32, 32);
        const prev = lastLumaSnapshotRef.current;
        if (
          nextTelemetry.status !== prev.status ||
          Math.abs(nextTelemetry.avgLuma - prev.avgLuma) >= 5
        ) {
          lastLumaSnapshotRef.current = {
            avgLuma: nextTelemetry.avgLuma,
            status: nextTelemetry.status,
          };
          setLuminanceTelemetry(nextTelemetry);

          if (autoExposureEnabledRef.current) {
            const corr = computeAutoExposureCorrection(nextTelemetry);
            setBrightnessPct(corr.brightnessPct);
            setContrastPct(corr.contrastPct);
            setWarmthPct(corr.warmthPct);
            setAutoExposureHint(corr.reasonVi);
          }
        }
      }
    }, 480);
  }, []);

  const startCameraStream = useCallback(
    async (opts?: {
      videoId?: string;
      audioId?: string;
      facing?: 'front' | 'back';
      isLensTransition?: boolean;
    }) => {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        setCameraStatus('error');
        setCameraError({
          title: 'Trình duyệt không hỗ trợ Camera trực tiếp',
          detail:
            'Thiết bị hoặc môi trường trình duyệt hiện không cung cấp API Camera (getUserMedia). Bạn vẫn có thể tải video từ máy lên.',
        });
        return;
      }

      if (opts?.isLensTransition && isSwitchingLockRef.current) {
        return;
      }

      const myEpoch = ++switchEpochRef.current;
      isSwitchingLockRef.current = true;

      const isLensTransition = Boolean(opts?.isLensTransition);
      const targetLens = opts?.facing ?? activeLens;
      const isCompactViewport = typeof window !== 'undefined' && window.innerWidth < 1024;
      const previousStream = mediaStreamRef.current;
      const existingAudioTracks = previousStream
        ? previousStream.getAudioTracks().filter((t) => t.readyState === 'live')
        : [];
      const canHotSwapVideoOnly =
        isLensTransition && existingAudioTracks.length > 0 && opts?.audioId === undefined;

      if (isLensTransition) {
        setIsSwitchingLens(true);
      } else {
        setCameraStatus('connecting');
      }
      setCameraError(null);
      setLensSwitchNotice(null);

      // Pause luma sampling during transition so CPU/GPU isn't contended
      if (lumaTimerRef.current) {
        clearInterval(lumaTimerRef.current);
        lumaTimerRef.current = null;
      }

      // Release ONLY old video tracks & detach video SurfaceTexture during hot-swap (keeps AudioContext + mic warm!)
      let hadLiveVideoToRelease = false;
      if (canHotSwapVideoOnly && previousStream) {
        if (liveVideoRef.current) {
          liveVideoRef.current.srcObject = null;
        }
        previousStream.getVideoTracks().forEach((t) => {
          if (t.readyState === 'live') hadLiveVideoToRelease = true;
          try {
            t.stop();
          } catch {}
        });
      } else {
        if (previousStream && previousStream.getVideoTracks().some((t) => t.readyState === 'live')) {
          hadLiveVideoToRelease = true;
        }
        teardownHardware();
      }

      // Yield briefly so Android Camera2 / iOS HAL finishes releasing physical sensor before re-opening
      if (hadLiveVideoToRelease) {
        await new Promise((resolve) => setTimeout(resolve, 140));
      }

      if (myEpoch !== switchEpochRef.current) {
        isSwitchingLockRef.current = false;
        return;
      }

      const useAudioId = opts?.audioId !== undefined ? opts.audioId : selectedAudioDeviceId;
      const fallbackDevice = pickBestDeviceForLens(
        classifiedCameras,
        targetLens,
        selectedVideoDeviceId
      );

      const attemptPlan = buildLensSwitchConstraintPlan({
        targetLens,
        preferFhd: !isCompactViewport && !isLensTransition,
        explicitDeviceId: opts?.videoId || undefined,
        fallbackDeviceId: fallbackDevice?.deviceId,
      });

      const buildAudioConstraint = (): MediaTrackConstraints => {
        const base: MediaTrackConstraints = {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        };
        if (useAudioId) {
          base.deviceId = { exact: useAudioId };
        }
        return base;
      };

      const acquireVideoOnlyOrFull = async (
        videoConstraint: MediaTrackConstraints,
        withAudio: boolean
      ) => {
        return navigator.mediaDevices.getUserMedia({
          video: videoConstraint,
          audio: withAudio ? buildAudioConstraint() : false,
        });
      };

      let acquiredStream: MediaStream | null = null;
      let lastError: unknown = null;

      for (const attempt of attemptPlan) {
        try {
          acquiredStream = await acquireVideoOnlyOrFull(
            attempt.constraints,
            !canHotSwapVideoOnly
          );
          break;
        } catch (err: unknown) {
          lastError = err;
          const errName =
            typeof err === 'object' && err !== null && 'name' in err
              ? String((err as { name?: string }).name || '')
              : '';

          if (
            errName === 'NotAllowedError' ||
            errName === 'PermissionDeniedError' ||
            errName === 'SecurityError'
          ) {
            isSwitchingLockRef.current = false;
            setIsSwitchingLens(false);
            setCameraStatus('error');
            setCameraError(describeMediaPermissionError(err));
            return;
          }

          // If Android Camera2 HAL was still finishing sensor close, yield 260ms and retry once
          if (errName === 'NotReadableError' || errName === 'AbortError') {
            await new Promise((resolve) => setTimeout(resolve, 260));
            if (myEpoch !== switchEpochRef.current) {
              isSwitchingLockRef.current = false;
              return;
            }
            try {
              acquiredStream = await acquireVideoOnlyOrFull(
                attempt.constraints,
                !canHotSwapVideoOnly
              );
              break;
            } catch (retryErr) {
              lastError = retryErr;
            }
          }
        }
      }

      // Final video-only safety net (never drop to audio-only, and during initial connect allow generic camera)
      if (!acquiredStream && !isLensTransition) {
        try {
          acquiredStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: !canHotSwapVideoOnly,
          });
        } catch (finalErr) {
          lastError = finalErr;
        }
      }

      if (myEpoch !== switchEpochRef.current) {
        if (acquiredStream) {
          acquiredStream.getTracks().forEach((t) => {
            try {
              t.stop();
            } catch {}
          });
        }
        isSwitchingLockRef.current = false;
        return;
      }

      if (!acquiredStream) {
        isSwitchingLockRef.current = false;
        setIsSwitchingLens(false);
        if (isLensTransition && existingAudioTracks.length > 0) {
          // Recover smoothly back to previous working lens rather than locking on a black screen
          setLensSwitchNotice('Không chuyển được sang ống kính này — giữ nguyên camera hiện tại.');
          const prevLens: 'front' | 'back' = targetLens === 'back' ? 'front' : 'back';
          setActiveLens(prevLens);
          setMirrorPreview(prevLens === 'front');
          try {
            const recovery = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: { ideal: prevLens === 'back' ? 'environment' : 'user' } },
              audio: false,
            });
            const recoveryTracks = [...recovery.getVideoTracks(), ...existingAudioTracks];
            const recoveredStream = new MediaStream(recoveryTracks);
            mediaStreamRef.current = recoveredStream;
            if (liveVideoRef.current) {
              await waitForVideoPlaybackReady(liveVideoRef.current, recoveredStream);
            }
            startLumaSampler();
            return;
          } catch {}
        }
        setCameraStatus('error');
        setCameraError(describeMediaPermissionError(lastError));
        return;
      }

      // Assemble unified live stream (fresh video track + warm audio tracks if hot-swapping)
      const finalStream = canHotSwapVideoOnly
        ? new MediaStream([...acquiredStream.getVideoTracks(), ...existingAudioTracks])
        : acquiredStream;

      mediaStreamRef.current = finalStream;
      const vTrack = finalStream.getVideoTracks()[0];
      const settings = vTrack?.getSettings();
      if (settings?.deviceId) {
        setSelectedVideoDeviceId(settings.deviceId);
      }

      // Inspect & engage hardware Auto-Focus / Auto-Exposure / Auto-WhiteBalance + Torch + Optical Zoom
      let rawCaps: Record<string, unknown> | null = null;
      try {
        rawCaps =
          typeof vTrack?.getCapabilities === 'function'
            ? (vTrack.getCapabilities() as unknown as Record<string, unknown>)
            : null;
      } catch {}
      const capSummary = inspectHardwareCameraCapabilities(rawCaps);
      setHwCapabilities(capSummary);
      setTorchEnabled(false);

      // Reset focal zoom to 1.0x cleanly when swapping front/back physical sensors so zoom stays deterministic
      if (isLensTransition) {
        if (zoomAnimationRafRef.current !== null) {
          cancelAnimationFrame(zoomAnimationRafRef.current);
          zoomAnimationRafRef.current = null;
        }
        setIsGlidingZoom(false);
        liveZoomRef.current = 1;
        setDigitalZoom(1);
        renderConfigRef.current.digitalZoom = eisBoostRef.current;
      }

      const targetZoomForCaps = isLensTransition ? 1 : liveZoomRef.current;
      if (vTrack && typeof vTrack.applyConstraints === 'function') {
        const autoAdvanced: Record<string, unknown> = {};
        if (capSummary.supportsContinuousFocus) autoAdvanced.focusMode = 'continuous';
        if (capSummary.supportsContinuousExposure) autoAdvanced.exposureMode = 'continuous';
        if (capSummary.supportsContinuousWhiteBalance) {
          autoAdvanced.whiteBalanceMode = 'continuous';
        }
        if (
          capSummary.zoomRange &&
          targetZoomForCaps >= capSummary.zoomRange.min &&
          targetZoomForCaps <= capSummary.zoomRange.max
        ) {
          autoAdvanced.zoom = targetZoomForCaps;
        }
        if (Object.keys(autoAdvanced).length > 0) {
          void vTrack
            .applyConstraints({ advanced: [autoAdvanced as MediaTrackConstraintSet] })
            .catch(() => {});
        }
      }

      let resolvedLens: 'front' | 'back' = targetLens;
      if (settings?.facingMode === 'environment') resolvedLens = 'back';
      else if (settings?.facingMode === 'user') resolvedLens = 'front';
      setActiveLens(resolvedLens);
      const nextMirror = resolvedLens === 'front';
      setMirrorPreview(nextMirror);
      mirrorPreviewRef.current = nextMirror;

      if (liveVideoRef.current) {
        const flipPrefix = nextMirror && !bakeMirrorRef.current ? 'scaleX(-1) ' : '';
        const hwZoomActiveNow = Boolean(
          capSummary.zoomRange &&
            targetZoomForCaps >= capSummary.zoomRange.min &&
            targetZoomForCaps <= capSummary.zoomRange.max
        );
        const visualScale = (hwZoomActiveNow ? 1 : targetZoomForCaps) * eisBoostRef.current;
        liveVideoRef.current.style.transform = `${flipPrefix}scale(${visualScale})`;
      }

      const targetRes = resolveCanvasCaptureResolution(
        settings?.width || 1280,
        settings?.height || 720,
        '9:16',
        isCompactViewport
      );
      setOutputDimLabel(`${targetRes.width}×${targetRes.height}`);

      if (liveVideoRef.current) {
        await waitForVideoPlaybackReady(liveVideoRef.current, finalStream);
      }

      if (!canHotSwapVideoOnly) {
        setupAudioPipeline(finalStream);
      }

      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cams = classifyCameraDevices(devices);
        setClassifiedCameras(cams);
        setAudioDevices(devices.filter((d) => d.kind === 'audioinput'));
      } catch {}

      setCameraStatus('ready');
      setIsSwitchingLens(false);
      isSwitchingLockRef.current = false;
      startLumaSampler();
    },
    [
      activeLens,
      classifiedCameras,
      selectedAudioDeviceId,
      selectedVideoDeviceId,
      setupAudioPipeline,
      startLumaSampler,
      teardownHardware,
      waitForVideoPlaybackReady,
    ]
  );

  // Seamless Front <-> Back Cinema Lens Switcher
  const handleSelectLensPosition = useCallback(
    (targetLens: 'front' | 'back') => {
      if (recordingState !== 'idle' || isSwitchingLockRef.current) return;

      if (classifiedCameras.length === 1) {
        const onlyCam = classifiedCameras[0];
        if (onlyCam && onlyCam.position !== targetLens) {
          setLensSwitchNotice('Thiết bị hiện chỉ có 1 ống kính khả dụng.');
          return;
        }
      }

      setLensSwitchNotice(null);
      setActiveLens(targetLens);
      setMirrorPreview(targetLens === 'front');

      // Omit explicit videoId so buildLensSwitchConstraintPlan uses OS exact facingMode first
      void startCameraStream({
        facing: targetLens,
        isLensTransition: true,
      });
    },
    [classifiedCameras, recordingState, startCameraStream]
  );

  const handleFlipFrontBack = useCallback(() => {
    if (recordingState !== 'idle' || isSwitchingLockRef.current) return;
    const nextLens: 'front' | 'back' = activeLens === 'front' ? 'back' : 'front';
    handleSelectLensPosition(nextLens);
  }, [activeLens, handleSelectLensPosition, recordingState]);

  useEffect(() => {
    if (isOpen) {
      void startCameraStream();
    } else {
      switchEpochRef.current += 1;
      isSwitchingLockRef.current = false;
      setIsSwitchingLens(false);
      teardownHardware();
    }
    return () => {
      switchEpochRef.current += 1;
      isSwitchingLockRef.current = false;
      teardownHardware();
    };
  }, [isOpen]);

  // Real-Time Computer Vision Loop (MediaPipe EfficientDet-Lite2/Lite0 + ByteTrack + Traffic-Light HSV + Optics)
  useEffect(() => {
    const clearOverlay = () => {
      const overlay = cvOverlayCanvasRef.current;
      if (overlay) {
        const octx = overlay.getContext('2d');
        octx?.clearRect(0, 0, overlay.width, overlay.height);
      }
      cvActiveTracksRef.current = [];
    };

    if (!isOpen || !cvEnabled || cameraStatus !== 'ready') {
      if (cvRafIdRef.current !== null) {
        cancelAnimationFrame(cvRafIdRef.current);
        cvRafIdRef.current = null;
      }
      clearOverlay();
      if (!isOpen || !cvEnabled) {
        clearLockedVehicle();
      }
      if (!cvEnabled) {
        cvTrackerRef.current.reset();
        cvPrevGrayRef.current = null;
        setCvTelemetry(createEmptyCvTelemetrySnapshot(cvModelTier));
      }
      return;
    }

    let cancelled = false;
    let usingFallbackOpticsOnly = false;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    let detectIntervalMs =
      cvModelTier === 'ultra' ? (isMobile ? 95 : 65) : isMobile ? 75 : 48;
    const opticsIntervalMs = 340;
    const uiIntervalMs = 300;

    let lastDetectAt = 0;
    let lastOpticsAt = 0;
    let lastUiAt = 0;
    let lastVideoTime = -1;
    let fpsFrames = 0;
    let fpsWindowStart = performance.now();
    let currentFps = 0;

    const latestOpticsRef = {
      current: createEmptyCvTelemetrySnapshot(cvModelTier).optics,
    };

    setCvTelemetry((prev) => ({
      ...prev,
      status: 'loading',
      modelTier: cvModelTier,
      delegateLabel: `Đang nạp ${CV_MODEL_SPECS[cvModelTier].shortVi}...`,
      errorMessage: null,
    }));

    const initDetector = async () => {
      if (cvDetectorRef.current && cvDetectorRef.current.modelTier === cvModelTier) {
        if (!cancelled) {
          const active = cvDetectorRef.current;
          setCvTelemetry((prev) => ({
            ...prev,
            status: active.delegate === 'GPU' ? 'ready-gpu' : 'ready-cpu',
            modelTier: active.modelTier,
            delegateLabel: `${CV_MODEL_SPECS[active.modelTier].shortVi} · ${active.delegate}`,
            errorMessage: null,
          }));
        }
        return;
      }
      if (cvDetectorRef.current) {
        try {
          cvDetectorRef.current.close();
        } catch {}
        cvDetectorRef.current = null;
      }
      try {
        const loaded = await loadMediaPipeObjectDetector({
          modelTier: cvModelTier,
          scoreThreshold: cvConfigRef.current.scoreThreshold,
          maxResults: 16,
        });
        if (cancelled) {
          loaded.close();
          return;
        }
        cvDetectorRef.current = loaded;
        setCvTelemetry((prev) => ({
          ...prev,
          status: loaded.delegate === 'GPU' ? 'ready-gpu' : 'ready-cpu',
          modelTier: loaded.modelTier,
          delegateLabel: `${CV_MODEL_SPECS[loaded.modelTier].shortVi} · ${loaded.delegate}`,
          errorMessage: null,
        }));
      } catch {
        if (cancelled) return;
        usingFallbackOpticsOnly = true;
        setCvTelemetry((prev) => ({
          ...prev,
          status: 'fallback',
          delegateLabel: 'Quang học trực tiếp',
          errorMessage: 'Không tải được mô hình AI ngoại tuyến — đang chạy phân tích độ nét & chuyển động.',
        }));
      }
    };

    void initDetector();

    const loop = (nowPerf: number) => {
      if (cancelled) return;
      cvRafIdRef.current = requestAnimationFrame(loop);

      const videoEl = liveVideoRef.current;
      const overlayEl = cvOverlayCanvasRef.current;
      if (!videoEl || videoEl.readyState < 2 || videoEl.videoWidth <= 0) return;

      const cfg = cvConfigRef.current;
      const rCfg = renderConfigRef.current;
      const vw = videoEl.videoWidth;
      const vh = videoEl.videoHeight;

      if (overlayEl) {
        const rect = overlayEl.getBoundingClientRect();
        const targetW = Math.max(180, Math.round(rect.width * Math.min(2, window.devicePixelRatio || 1)));
        const targetH = Math.max(320, Math.round(rect.height * Math.min(2, window.devicePixelRatio || 1)));
        if (Math.abs(overlayEl.width - targetW) > 4 || Math.abs(overlayEl.height - targetH) > 4) {
          overlayEl.width = targetW;
          overlayEl.height = targetH;
        }
      }

      const cropPx = computeAspectCropRect(vw, vh, 9, 16, rCfg.digitalZoom);
      const cropNorm = {
        sx: cropPx.sx / vw,
        sy: cropPx.sy / vh,
        sw: cropPx.sw / vw,
        sh: cropPx.sh / vh,
      };
      const isMirroredPreview = mirrorPreviewRef.current && !bakeMirrorRef.current;

      const isCameraShaking = latestOpticsRef.current.isCameraShaking;
      const zonePresetNow = cvSpeedZonePresetRef.current;
      const isManualZoneNow = zonePresetNow !== 'auto';
      cvTrackerRef.current.setSpeedConfig({
        enabled: cfg.showSpeedZone,
        autoCalibrate: !isManualZoneNow,
        ...(isManualZoneNow ? { zoneMeters: zonePresetNow } : {}),
        speedLimitKmh: cvSpeedLimitKmhRef.current,
        cameraShaking: isCameraShaking,
        frameAspect: vh > 0 ? vw / vh : 1,
        digitalZoom: rCfg.digitalZoom,
      });

      // 1. Run Neural Object Detection + NMS + 2-Stage ByteTrack Tracker
      const detector = cvDetectorRef.current;
      if (
        detector &&
        !usingFallbackOpticsOnly &&
        nowPerf - lastDetectAt >= detectIntervalMs &&
        videoEl.currentTime !== lastVideoTime
      ) {
        lastVideoTime = videoEl.currentTime;
        lastDetectAt = nowPerf;
        try {
          const inferStartMs = performance.now();
          const result = detector.detectForVideo(videoEl, nowPerf);
          detectIntervalMs = computeAdaptiveDetectIntervalMs(
            detectIntervalMs,
            performance.now() - inferStartMs,
            cvModelTier,
            isMobile
          );
          const minRescueThreshold = Math.max(0.18, cfg.scoreThreshold - 0.14);
          const rawDets: CvRawDetection[] = [];
          const frameAspect = vh > 0 ? vw / vh : 1;
          for (const d of result.detections || []) {
            const cat = d.categories?.[0];
            const secondCat = d.categories?.[1];
            const bb = d.boundingBox;
            const score = cat?.score ?? 0;
            if (!cat?.categoryName || !bb || bb.width <= 0 || bb.height <= 0) continue;
            if (score < minRescueThreshold) continue;
            const info = classifyCvLabel(cat.categoryName);
            if (!matchesCvFilter(info.category, cfg.filterMode)) continue;
            const candidate: CvRawDetection = {
              label: cat.categoryName,
              score,
              box: {
                x: Math.max(0, Math.min(1, bb.originX / vw)),
                y: Math.max(0, Math.min(1, bb.originY / vh)),
                w: Math.max(0.01, Math.min(1, bb.width / vw)),
                h: Math.max(0.01, Math.min(1, bb.height / vh)),
              },
            };
            if (
              !isPlausibleCvDetection(candidate, {
                filterMode: cfg.filterMode,
                frameAspect,
                secondBestLabel: secondCat?.categoryName,
                secondBestScore: secondCat?.score,
              })
            ) {
              continue;
            }
            rawDets.push(candidate);
          }
          const refinedDets = refineRawDetectionsContext(rawDets, {
            filterMode: cfg.filterMode,
            frameAspect,
          });
          cvActiveTracksRef.current = cvTrackerRef.current.update(
            refinedDets,
            nowPerf,
            isMirroredPreview,
            cfg.scoreThreshold,
            { lockedTrackId: lockedTrackIdRef.current }
          );

          // 1a. Keep locked vehicle radar km/h telemetry + sharpest zoomed plate crop refreshed smoothly
          let activeLockId = lockedTrackIdRef.current;
          if (activeLockId !== null) {
            let lockedTrack = cvActiveTracksRef.current.find((t) => t.id === activeLockId);
            // Smart re-acquisition: if locked track dropped after occlusion grace, re-attach nearby matching vehicle
            if (!lockedTrack && lockedTargetHintRef.current) {
              const recovered = findReacquisitionCandidate(
                cvActiveTracksRef.current,
                lockedTargetHintRef.current,
                nowPerf
              );
              if (recovered && isLockableVehicleTrack(recovered)) {
                lockedTrack = recovered;
                activeLockId = recovered.id;
                lockedTrackIdRef.current = recovered.id;
                setLockedTrackId(recovered.id);
              }
            }
            if (lockedTrack && isLockableVehicleTrack(lockedTrack)) {
              if (!lockedTrack.coasting) {
                lockedTargetHintRef.current = {
                  category: lockedTrack.category,
                  rawLabel: lockedTrack.rawLabel,
                  cx: lockedTrack.box.x + lockedTrack.box.w / 2,
                  cy: lockedTrack.box.y + lockedTrack.box.h / 2,
                  w: lockedTrack.box.w,
                  h: lockedTrack.box.h,
                  lastSeenMs: nowPerf,
                };
              }
              const shouldSyncHud = nowPerf - lastLockedHudSyncAtRef.current >= 140;
              let freshCrop: { dataUrl: string; sharpness: number } | null = null;
              if (!lockedTrack.coasting && nowPerf - lastPlateCropAtRef.current >= 360) {
                lastPlateCropAtRef.current = nowPerf;
                const crop = captureEnhancedPlateCrop(videoEl, lockedTrack);
                if (crop && crop.sharpness > bestPlateSharpnessRef.current + 3) {
                  bestPlateSharpnessRef.current = crop.sharpness;
                  freshCrop = crop;
                }
              }
              if (shouldSyncHud || freshCrop) {
                lastLockedHudSyncAtRef.current = nowPerf;
                const curZoneM = cvTrackerRef.current.getSpeedConfig().zoneMeters;
                const capturedLockId = activeLockId;
                const capturedTrack = lockedTrack;
                setLockedPlateInfo((prev) =>
                  prev
                    ? {
                        ...prev,
                        trackId: capturedLockId,
                        vehicleLabel: `${capturedTrack.labelVi} #${capturedTrack.id}`,
                        ...(freshCrop
                          ? { cropDataUrl: freshCrop.dataUrl, sharpness: freshCrop.sharpness }
                          : {}),
                        speedKmh: capturedTrack.speedKmh,
                        speedAvgKmh: capturedTrack.speedAvgKmh ?? null,
                        speedPeakKmh: capturedTrack.speedPeakKmh,
                        speedSource: capturedTrack.speedSource,
                        speedConfidence: capturedTrack.speedConfidence,
                        speedErrorMarginKmh: capturedTrack.speedErrorMarginKmh ?? null,
                        distanceMeters: capturedTrack.distanceMeters ?? null,
                        isSpeeding: capturedTrack.isSpeeding,
                        cameraShaking: isCameraShaking,
                        zoneMeters: curZoneM,
                        isManualZone: cvSpeedZonePresetRef.current !== 'auto',
                      }
                    : prev
                );
              }
            }
          }

          // 1b. Live HSV Color Classifier for detected Traffic Lights (ĐỎ / VÀNG / XANH)
          const trafficTracks = cvActiveTracksRef.current.filter(
            (t) => t.rawLabel.toLowerCase() === 'traffic light'
          );
          if (trafficTracks.length > 0) {
            try {
              if (!cvTrafficCanvasRef.current) {
                const tc = document.createElement('canvas');
                tc.width = 24;
                tc.height = 48;
                cvTrafficCanvasRef.current = tc;
              }
              const tc = cvTrafficCanvasRef.current;
              const tctx = tc.getContext('2d', { willReadFrequently: true });
              if (tctx) {
                for (const tt of trafficTracks) {
                  const sx = Math.max(0, Math.floor(tt.box.x * vw));
                  const sy = Math.max(0, Math.floor(tt.box.y * vh));
                  const sw = Math.max(4, Math.min(vw - sx, Math.floor(tt.box.w * vw)));
                  const sh = Math.max(6, Math.min(vh - sy, Math.floor(tt.box.h * vh)));
                  tctx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, tc.width, tc.height);
                  const pixels = tctx.getImageData(0, 0, tc.width, tc.height).data;
                  const state = classifyTrafficLightColor(pixels, tc.width, tc.height);
                  cvTrackerRef.current.applyTrafficLightState(tt.id, state);
                }
              }
            } catch {}
          }

          fpsFrames++;
          if (nowPerf - fpsWindowStart >= 1000) {
            currentFps = Math.round((fpsFrames * 1000) / (nowPerf - fpsWindowStart));
            fpsFrames = 0;
            fpsWindowStart = nowPerf;
          }
        } catch {
          // Swallow transient decode/frame errors while switching camera
        }
      }

      // 2. Render sleek ADAS corner-bracket reticles, trajectory trails, speed zone & optional tripwire
      if (overlayEl) {
        const octx = overlayEl.getContext('2d');
        if (octx) {
          octx.clearRect(0, 0, overlayEl.width, overlayEl.height);
          if (cvActiveTracksRef.current.length > 0 || cfg.showTripwire || cfg.showSpeedZone) {
            drawComputerVisionOnCanvas(
              octx,
              overlayEl.width,
              overlayEl.height,
              cvActiveTracksRef.current,
              cropNorm,
              {
                mirrorX: isMirroredPreview,
                showLabels: cfg.showLabels,
                showTrackingId: cfg.showTrackingId,
                showTrails: cfg.showTrails,
                showTripwire: cfg.showTripwire,
                tripwireCounts: {
                  forward: cvTrackerRef.current.getCounts().lineCrossForward,
                  reverse: cvTrackerRef.current.getCounts().lineCrossReverse,
                },
                speedZone: {
                  ...cvTrackerRef.current.getSpeedConfig(),
                  enabled: cfg.showSpeedZone,
                  speedLimitKmh: cvSpeedLimitKmhRef.current,
                  cameraShaking: isCameraShaking,
                  autoCalibrate: cvSpeedZonePresetRef.current === 'auto',
                  digitalZoom: rCfg.digitalZoom,
                },
                compactScale: overlayEl.width / 460,
                lockedTrackId: lockedTrackIdRef.current,
                plateReadout: lockedPlateReadoutRef.current,
                showPlateRoi: true,
                hideUnconfirmedNoise: true,
              }
            );
          }
        }
      }

      // 3. Fast On-Device Laplacian Focus, Highlight Clipping & Motion Density
      if (nowPerf - lastOpticsAt >= opticsIntervalMs) {
        lastOpticsAt = nowPerf;
        try {
          if (!cvOpticsCanvasRef.current) {
            const c = document.createElement('canvas');
            c.width = 96;
            c.height = 96;
            cvOpticsCanvasRef.current = c;
          }
          const oc = cvOpticsCanvasRef.current;
          const octx = oc.getContext('2d', { willReadFrequently: true });
          if (octx) {
            octx.drawImage(videoEl, cropPx.sx, cropPx.sy, cropPx.sw, cropPx.sh, 0, 0, 96, 96);
            const imgData = octx.getImageData(0, 0, 96, 96);
            const activeVehPer = cvActiveTracksRef.current.filter(
              (t) => t.category === 'vehicle' || t.category === 'person'
            ).length;
            const res = analyzeCvFrameOptics(
              imgData.data,
              96,
              96,
              cvPrevGrayRef.current,
              activeVehPer
            );
            cvPrevGrayRef.current = res.gray;
            latestOpticsRef.current = res.optics;
          }
        } catch {}
      }

      // 4. Push throttled telemetry snapshot (~3 Hz, zero frame jank)
      if (nowPerf - lastUiAt >= uiIntervalMs) {
        lastUiAt = nowPerf;
        const tracks = cvActiveTracksRef.current;
        const activeVehicles = tracks.filter((t) => t.category === 'vehicle').length;
        const activePersons = tracks.filter((t) => t.category === 'person').length;
        const activeTrafficSignals = tracks.filter((t) => t.category === 'traffic').length;
        const activeObjects = tracks.filter((t) => t.category === 'object').length;
        const countsNow = cvTrackerRef.current.getCounts();
        const activeMaxSpeedKmh = tracks.reduce(
          (max, t) => (t.speedKmh !== null && t.speedKmh > max ? t.speedKmh : max),
          0
        );

        // Evaluate Smart Highlight Buffer events (near-miss, speeding, wrong-way)
        if (highlightEnabledRef.current && tracks.length > 0) {
          highlightDetectorRef.current.setConfig({
            enabled: true,
            speedLimitKmh: CV_DEFAULT_SPEED_ZONE.speedLimitKmh,
            frameAspect: vh > 0 ? vw / vh : 1,
          });
          const hlEvent = highlightDetectorRef.current.evaluate(
            tracks,
            nowPerf,
            latestOpticsRef.current.isCameraShaking
          );
          if (hlEvent) {
            onHighlightEventRef.current(hlEvent);
          }
        }

        let activeTrafficLightState: CvTrafficLightState = 'unknown';
        if (tracks.some((t) => t.trafficLightState === 'red')) activeTrafficLightState = 'red';
        else if (tracks.some((t) => t.trafficLightState === 'yellow')) activeTrafficLightState = 'yellow';
        else if (tracks.some((t) => t.trafficLightState === 'green')) activeTrafficLightState = 'green';

        setCvTelemetry((prev) => ({
          ...prev,
          fps: currentFps,
          activeCount: tracks.length,
          activeVehicles,
          activePersons,
          activeTrafficSignals,
          activeObjects,
          activeTrafficLightState,
          labelBreakdown: buildLabelBreakdown(tracks),
          counts: countsNow,
          optics: latestOpticsRef.current,
          speedEnabled: cfg.showSpeedZone,
          speedZoneMeters: cvTrackerRef.current.getSpeedConfig().zoneMeters,
          speedLimitKmh: CV_DEFAULT_SPEED_ZONE.speedLimitKmh,
          speedAvgKmh: countsNow.speedAvgKmh,
          maxSpeedKmh: countsNow.maxSpeedKmh,
          speedingCount: countsNow.speedingCount,
          activeMaxSpeedKmh,
          cameraShaking: latestOpticsRef.current.isCameraShaking,
          speedAutoCalibrated: cvTrackerRef.current.isSpeedAutoCalibrated(),
        }));
      }
    };

    cvRafIdRef.current = requestAnimationFrame(loop);

    return () => {
      cancelled = true;
      if (cvRafIdRef.current !== null) {
        cancelAnimationFrame(cvRafIdRef.current);
        cvRafIdRef.current = null;
      }
      clearOverlay();
    };
  }, [isOpen, cvEnabled, cvModelTier, cameraStatus]);

  // Dispose MediaPipe WASM detector cleanly when modal closes completely
  useEffect(() => {
    if (!isOpen && cvDetectorRef.current) {
      try {
        cvDetectorRef.current.close();
      } catch {}
      cvDetectorRef.current = null;
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      coachAbortRef.current?.abort();
      frameCheckAbortRef.current?.abort();
      recordedTakesRef.current.forEach((t) => {
        try {
          URL.revokeObjectURL(t.url);
        } catch {}
      });
    };
  }, []);

  // Direct-DOM Gyroscope Horizon Level & Live Angle Coach (active when Lưới or Hướng quay is ON, zero React re-renders!)
  useEffect(() => {
    if (!isOpen || (!showThirdsGrid && !showDirectionGuide) || typeof window === 'undefined') return;
    let lastUpdateAt = 0;
    const onOrientation = (ev: DeviceOrientationEvent) => {
      const now = performance.now();
      if (now - lastUpdateAt < 110) return;
      lastUpdateAt = now;
      if (typeof ev.gamma === 'number' && horizonLineRef.current) {
        const status = computeHorizonLevelStatus(ev.gamma);
        horizonLineRef.current.style.transform = `rotate(${-status.tiltDeg}deg)`;
        horizonLineRef.current.style.backgroundColor = status.isLevel
          ? 'rgba(52, 211, 153, 0.85)'
          : 'rgba(251, 191, 36, 0.55)';
      }
      if (typeof ev.gamma === 'number' || typeof ev.beta === 'number') {
        const guide = evaluateCameraAngleGuidance({
          gammaDeg: typeof ev.gamma === 'number' ? ev.gamma : undefined,
          betaDeg: typeof ev.beta === 'number' ? ev.beta : undefined,
        });
        if (angleBadgeRef.current) {
          angleBadgeRef.current.textContent = guide.cueVi;
          angleBadgeRef.current.style.color = guide.status === 'level' ? '#6ee7b7' : '#fcd34d';
        }
        const nextLevel = guide.status === 'level';
        setIsDeviceLevel((prev) => (prev === nextLevel ? prev : nextLevel));
      }
    };
    window.addEventListener('deviceorientation', onOrientation, true);
    return () => {
      window.removeEventListener('deviceorientation', onOrientation, true);
    };
  }, [isOpen, showDirectionGuide, showThirdsGrid]);

  const speechEstimate = useMemo(
    () => estimateSpeechDurationSec(teleprompterScript, teleprompterWpm),
    [teleprompterScript, teleprompterWpm]
  );

  useEffect(() => {
    if (!isPromptScrolling || !showTeleprompter) {
      if (promptScrollRafRef.current !== null) {
        cancelAnimationFrame(promptScrollRafRef.current);
        promptScrollRafRef.current = null;
      }
      return;
    }

    let lastTs = performance.now();
    const stepScroll = (ts: number) => {
      const el = teleprompterScrollRef.current;
      if (!el) return;
      const dt = Math.min(0.1, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;

      const rate = computeTeleprompterScrollRatePxPerSec({
        wordCount: speechEstimate.wordCount,
        wordsPerMinute: teleprompterWpm,
        scrollHeightPx: el.scrollHeight,
        viewportHeightPx: el.clientHeight,
      });

      if (rate > 0) {
        const nextTop = el.scrollTop + rate * dt;
        const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
        if (nextTop >= maxScroll - 1) {
          el.scrollTop = maxScroll;
          setIsPromptScrolling(false);
          return;
        }
        el.scrollTop = nextTop;
      }
      promptScrollRafRef.current = requestAnimationFrame(stepScroll);
    };

    promptScrollRafRef.current = requestAnimationFrame(stepScroll);
    return () => {
      if (promptScrollRafRef.current !== null) {
        cancelAnimationFrame(promptScrollRafRef.current);
        promptScrollRafRef.current = null;
      }
    };
  }, [isPromptScrolling, showTeleprompter, speechEstimate.wordCount, teleprompterWpm]);

  // Recording Engine: Canvas 9:16 encoder runs ONLY during recording, locked to 30fps with zero-filter fast path
  const beginMediaRecording = useCallback(() => {
    const stream = mediaStreamRef.current;
    const videoEl = liveVideoRef.current;
    if (!stream || !videoEl) return;

    // Yield rolling highlight encoder immediately so manual 9:16 recording gets 100% encoder priority
    setIsModeMenuOpen(false);
    stopHighlightBuffer();

    if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
      void audioContextRef.current.resume().catch(() => {});
    }

    if (!captureCanvasRef.current) {
      captureCanvasRef.current = document.createElement('canvas');
    }
    const canvasEl = captureCanvasRef.current;
    const isCompactViewport = typeof window !== 'undefined' && window.innerWidth < 1024;
    const preferFast720 =
      captureQualityMode === '720p' ? true : captureQualityMode === '1080p' ? false : isCompactViewport;
    const targetRes = resolveCanvasCaptureResolution(
      videoEl.videoWidth || 1280,
      videoEl.videoHeight || 720,
      '9:16',
      preferFast720
    );
    canvasEl.width = targetRes.width;
    canvasEl.height = targetRes.height;
    setOutputDimLabel(`${targetRes.width}×${targetRes.height}`);

    const ctx = canvasEl.getContext('2d', { alpha: false });
    const drawSingleCaptureFrame = () => {
      if (!ctx || !videoEl || videoEl.readyState < 2 || videoEl.videoWidth <= 0) return;
      const cfg = renderConfigRef.current;
      const crop = computeAspectCropRect(
        videoEl.videoWidth,
        videoEl.videoHeight,
        targetRes.width,
        targetRes.height,
        cfg.digitalZoom
      );
      const filterCss = buildCanvasFilterCss(
        cfg.brightnessPct,
        cfg.contrastPct,
        cfg.warmthPct
      );
      ctx.save();
      ctx.filter = filterCss;
      if (cfg.bakeMirrorIntoRecording) {
        ctx.translate(targetRes.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(
        videoEl,
        crop.sx,
        crop.sy,
        crop.sw,
        crop.sh,
        0,
        0,
        targetRes.width,
        targetRes.height
      );
      ctx.restore();

      // Burn Computer Vision tracking reticles & speed zone AFTER ctx.restore() so labels are NEVER mirrored or LUT-tinted
      const cvCfg = cvConfigRef.current;
      if (
        cvCfg.enabled &&
        cvCfg.burnIntoRecording &&
        (cvActiveTracksRef.current.length > 0 || cvCfg.showTripwire || cvCfg.showSpeedZone)
      ) {
        const cropNorm = {
          sx: crop.sx / videoEl.videoWidth,
          sy: crop.sy / videoEl.videoHeight,
          sw: crop.sw / videoEl.videoWidth,
          sh: crop.sh / videoEl.videoHeight,
        };
        drawComputerVisionOnCanvas(
          ctx,
          targetRes.width,
          targetRes.height,
          cvActiveTracksRef.current,
          cropNorm,
          {
            mirrorX: cfg.bakeMirrorIntoRecording,
            showLabels: cvCfg.showLabels,
            showTrackingId: cvCfg.showTrackingId,
            showTrails: cvCfg.showTrails,
            showTripwire: cvCfg.showTripwire,
            tripwireCounts: {
              forward: cvTrackerRef.current.getCounts().lineCrossForward,
              reverse: cvTrackerRef.current.getCounts().lineCrossReverse,
            },
            speedZone: {
              ...cvTrackerRef.current.getSpeedConfig(),
              enabled: cvCfg.showSpeedZone,
              speedLimitKmh: cvSpeedLimitKmhRef.current,
              cameraShaking: Boolean(cvTrackerRef.current.getSpeedConfig().cameraShaking),
              autoCalibrate: cvSpeedZonePresetRef.current === 'auto',
              digitalZoom: cfg.digitalZoom,
            },
            lockedTrackId: lockedTrackIdRef.current,
            plateReadout: lockedPlateReadoutRef.current,
            showPlateRoi: true,
            hideUnconfirmedNoise: true,
          }
        );
      }

      // Burn Civic Traffic Telemetry HUD AFTER ctx.restore() so it is NEVER mirrored or LUT-tinted
      const civicCfg = civicConfigRef.current;
      if (civicCfg.enabled) {
        drawCivicTelemetryOnCanvas(
          ctx,
          targetRes.width,
          targetRes.height,
          { ...civicTelemetryRef.current, timestampMs: Date.now() },
          {
            ...civicCfg,
            isRecording: isRecordingActiveRef.current && !isRecordingPausedRef.current,
          }
        );
      }
    };

    // Draw initial frame synchronously so recorder immediately has pixels
    drawSingleCaptureFrame();

    let captureStream: MediaStream;
    if (typeof canvasEl.captureStream === 'function') {
      captureStream = canvasEl.captureStream(30);
    } else {
      captureStream = new MediaStream(stream.getVideoTracks());
    }

    const processedAudioTracks = processedAudioDestRef.current?.stream.getAudioTracks() || [];
    const fallbackAudioTracks = stream.getAudioTracks();
    const audioTracksToUse =
      processedAudioTracks.length > 0 ? processedAudioTracks : fallbackAudioTracks;
    audioTracksToUse.forEach((track) => {
      captureStream.addTrack(track);
    });

    const chosen = selectCameraRecorderMimeType(
      (mime) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)
    );

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(captureStream, {
        mimeType: chosen.mimeType,
        videoBitsPerSecond: isCompactViewport ? 3_800_000 : 5_500_000,
        audioBitsPerSecond: 128_000,
      });
    } catch {
      try {
        recorder = new MediaRecorder(captureStream);
      } catch {
        stopCaptureLoop();
        setRecordingState('idle');
        setLensSwitchNotice('Trình duyệt hiện tại không hỗ trợ định dạng ghi hình trực tiếp.');
        return;
      }
    }

    isRecordingActiveRef.current = true;
    isRecordingPausedRef.current = false;
    let lastDrawnAt = 0;
    const pumpCaptureFrame = (nowMs: number) => {
      if (!isRecordingActiveRef.current) return;
      // Lock cleanly at ~30fps (32ms interval) so 90Hz/120Hz mobile displays don't overdraw 4x!
      if (!isRecordingPausedRef.current && nowMs - lastDrawnAt >= 31) {
        lastDrawnAt = nowMs;
        drawSingleCaptureFrame();
      }
      captureRafRef.current = requestAnimationFrame(pumpCaptureFrame);
    };
    captureRafRef.current = requestAnimationFrame(pumpCaptureFrame);

    recordedChunksRef.current = [];
    const recorderActualMime = recorder.mimeType || chosen.mimeType || 'video/webm';
    const fileExt: 'mp4' | 'webm' = recorderActualMime.includes('mp4') ? 'mp4' : 'webm';

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        recordedChunksRef.current.push(ev.data);
      }
    };

    recorder.onstop = () => {
      stopCaptureLoop();
      if (recTimerRef.current) {
        clearInterval(recTimerRef.current);
        recTimerRef.current = null;
      }
      setIsPromptScrolling(false);
      setRecordingState('idle');

      const chunks = recordedChunksRef.current;
      if (!chunks || chunks.length === 0) return;

      if (pauseStartedAtRef.current > 0) {
        pausedAccumMsRef.current += Date.now() - pauseStartedAtRef.current;
        pauseStartedAtRef.current = 0;
      }
      const elapsedMs = Math.max(
        0,
        Date.now() - recStartTimestampRef.current - pausedAccumMsRef.current
      );
      const durationSec = Math.max(1, Number((elapsedMs / 1000).toFixed(1)));
      const blob = new Blob(chunks, { type: recorderActualMime });
      if (blob.size < 512) return;

      const nextTakeNumber = recordedTakesRef.current.length + 1;
      const fileName = buildRecordedClipFilename(reviewType, nextTakeNumber, fileExt);
      const capturedFile = new File([blob], fileName, {
        type: recorderActualMime,
        lastModified: Date.now(),
      });
      const objectUrl = URL.createObjectURL(blob);
      const capturedAtMs = Date.now();
      const civicMeta = civicConfigRef.current.enabled
        ? buildCivicTakeMetadata(civicTelemetryRef.current, civicConfigRef.current, capturedAtMs)
        : undefined;
      const newTake: RecordedTakeItem = {
        id: `take_${capturedAtMs}_${Math.random().toString(36).slice(2, 7)}`,
        file: capturedFile,
        url: objectUrl,
        durationSec,
        sizeBytes: blob.size,
        mimeType: recorderActualMime,
        aspectPreset: '9:16',
        createdAt: capturedAtMs,
        label: civicMeta
          ? `Hiện trường GT #${nextTakeNumber}`
          : `Cảnh quay 9:16 #${nextTakeNumber}`,
        civicTelemetry: civicMeta,
      };

      void saveOfflineTake(newTake, reviewType);
      setRecordedTakes((prev) => [newTake, ...prev]);
      setSelectedTakeIds((prev) => [...prev, newTake.id]);
      setPreviewTakeId(newTake.id);
      setInspectorTab('takes');

      if (autoAnalyzeAfterStopRef.current && (typeof navigator === 'undefined' || navigator.onLine)) {
        teardownHardware();
        onClose();
        onImportCapturedClips([capturedFile], insertModeRef.current, 'analyze');
        return;
      }

      if (autoAnalyzeAfterStopRef.current && typeof navigator !== 'undefined' && !navigator.onLine) {
        setOfflineVaultNotice('Đã lưu clip an toàn trên máy — khi có mạng hãy bấm AI Phân Tích.');
      }

      setMobileSheetOpen(true);
    };

    recorderRef.current = recorder;
    recStartTimestampRef.current = Date.now();
    pausedAccumMsRef.current = 0;
    pauseStartedAtRef.current = 0;
    silenceHadSpeechRef.current = false;
    silenceStreakRef.current = 0;
    lastDisplayedSecRef.current = 0;
    setRecordingElapsedSec(0);

    if (teleprompterScrollRef.current) {
      teleprompterScrollRef.current.scrollTop = 0;
    }

    try {
      recorder.start(350);
    } catch {
      stopCaptureLoop();
      recorderRef.current = null;
      setRecordingState('idle');
      setLensSwitchNotice('Không thể khởi động bộ ghi hình. Vui lòng thử chuyển hoặc mở lại Camera.');
      return;
    }
    setRecordingState('recording');
    if (showTeleprompter && teleprompterScript.trim()) {
      setIsPromptScrolling(true);
    }

    recTimerRef.current = setInterval(() => {
      if (pauseStartedAtRef.current > 0) return;
      const activeSec = Math.floor(
        (Date.now() - recStartTimestampRef.current - pausedAccumMsRef.current) / 1000
      );
      if (activeSec !== lastDisplayedSecRef.current) {
        lastDisplayedSecRef.current = activeSec;
        setRecordingElapsedSec(activeSec);
        if (autoStopAtTargetRef.current && activeSec >= targetDurationSecRef.current) {
          autoStopActionRef.current();
        }
      }
    }, 300);
  }, [
    captureQualityMode,
    onClose,
    onImportCapturedClips,
    reviewType,
    showTeleprompter,
    stopCaptureLoop,
    teardownHardware,
    teleprompterScript,
  ]);

  useEffect(() => {
    voiceTriggerStartRef.current = () => {
      if (
        cameraStatus === 'ready' &&
        recordingState === 'idle' &&
        countdownRemaining === 0 &&
        !isSwitchingLockRef.current
      ) {
        setVoiceAutoArmed(false);
        beginMediaRecording();
      }
    };
  }, [beginMediaRecording, cameraStatus, countdownRemaining, recordingState]);

  const flashZoomHud = useCallback(() => {
    setZoomHudVisible(true);
    if (zoomGestureHudTimerRef.current) {
      clearTimeout(zoomGestureHudTimerRef.current);
    }
    zoomGestureHudTimerRef.current = setTimeout(() => {
      setZoomHudVisible(false);
    }, 1150);
  }, []);

  const applyZoomImmediate = useCallback(
    (rawZoom: number, syncStateNow = false) => {
      const clamped = Math.max(1, Math.min(3, Math.round(rawZoom * 1000) / 1000));
      liveZoomRef.current = clamped;

      const hwRange = hwZoomRangeRef.current;
      const hwActive = Boolean(hwRange && clamped >= hwRange.min && clamped <= hwRange.max);
      const nextCanvasZoom = (hwActive ? 1 : clamped) * eisBoostRef.current;
      renderConfigRef.current.digitalZoom = nextCanvasZoom;

      if (liveVideoRef.current) {
        const flipPrefix = mirrorPreviewRef.current && !bakeMirrorRef.current ? 'scaleX(-1) ' : '';
        liveVideoRef.current.style.transform = `${flipPrefix}scale(${nextCanvasZoom})`;
      }

      if (zoomHudReadoutRef.current) {
        const zInfo = describeSmartZoomZone(clamped);
        zoomHudReadoutRef.current.textContent = `${clamped.toFixed(1)}× · ${zInfo.labelVi}`;
      }

      const now = performance.now();
      const vTrack = mediaStreamRef.current?.getVideoTracks()[0];
      if (
        hwActive &&
        vTrack &&
        typeof vTrack.applyConstraints === 'function' &&
        (syncStateNow || now - lastHwZoomApplyRef.current >= 60)
      ) {
        lastHwZoomApplyRef.current = now;
        void vTrack
          .applyConstraints({
            advanced: [{ zoom: clamped } as unknown as MediaTrackConstraintSet],
          })
          .catch(() => {});
      }

      if (syncStateNow || now - lastZoomStateSyncRef.current >= 110) {
        lastZoomStateSyncRef.current = now;
        setDigitalZoom(Math.round(clamped * 100) / 100);
      }
    },
    []
  );

  const cancelZoomGlide = useCallback(() => {
    if (zoomAnimationRafRef.current !== null) {
      cancelAnimationFrame(zoomAnimationRafRef.current);
      zoomAnimationRafRef.current = null;
    }
    setIsGlidingZoom(false);
  }, []);

  const animateSmoothZoomTo = useCallback(
    (targetZoom: number, durationMs = 650) => {
      const clampedTarget = Math.max(1, Math.min(3, Math.round(targetZoom * 100) / 100));
      cancelZoomGlide();
      const startZoom = liveZoomRef.current;
      if (Math.abs(clampedTarget - startZoom) < 0.02 || durationMs <= 0) {
        applyZoomImmediate(clampedTarget, true);
        flashZoomHud();
        return;
      }

      setIsGlidingZoom(true);
      setZoomHudVisible(true);
      const startTime = performance.now();

      const step = (now: number) => {
        const progress = Math.min(1, (now - startTime) / durationMs);
        const nextZ = easeInOutCubicZoom(startZoom, clampedTarget, progress);
        applyZoomImmediate(nextZ, progress >= 1);
        if (progress < 1) {
          zoomAnimationRafRef.current = requestAnimationFrame(step);
        } else {
          zoomAnimationRafRef.current = null;
          setIsGlidingZoom(false);
          flashZoomHud();
        }
      };
      zoomAnimationRafRef.current = requestAnimationFrame(step);
    },
    [applyZoomImmediate, cancelZoomGlide, flashZoomHud]
  );

  const handleZoomChange = useCallback(
    (nextZoom: number) => {
      cancelZoomGlide();
      applyZoomImmediate(nextZoom, true);
      flashZoomHud();
    },
    [applyZoomImmediate, cancelZoomGlide, flashZoomHud]
  );

  const handleSmartRackToggle = useCallback(() => {
    if (isGlidingZoom) {
      cancelZoomGlide();
      applyZoomImmediate(liveZoomRef.current, true);
      flashZoomHud();
      return;
    }
    if (liveZoomRef.current < 1.35) {
      animateSmoothZoomTo(1.9, 2400);
    } else {
      animateSmoothZoomTo(1.0, 2200);
    }
  }, [animateSmoothZoomTo, applyZoomImmediate, cancelZoomGlide, flashZoomHud, isGlidingZoom]);

  const handleViewfinderTouchStart = useCallback(
    (e: React.TouchEvent<HTMLVideoElement>) => {
      if (e.touches.length === 2 && cameraStatus === 'ready') {
        cancelZoomGlide();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDistRef.current = Math.max(10, Math.hypot(dx, dy));
        pinchStartZoomRef.current = liveZoomRef.current;
        setZoomHudVisible(true);
      }
    },
    [cameraStatus, cancelZoomGlide]
  );

  const handleViewfinderTouchMove = useCallback(
    (e: React.TouchEvent<HTMLVideoElement>) => {
      if (e.touches.length === 2 && pinchStartDistRef.current && cameraStatus === 'ready') {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.max(10, Math.hypot(dx, dy));
        const scaleRatio = dist / pinchStartDistRef.current;
        const nextZoom = Math.max(1, Math.min(3, pinchStartZoomRef.current * scaleRatio));
        applyZoomImmediate(nextZoom, false);
        setZoomHudVisible(true);
      }
    },
    [applyZoomImmediate, cameraStatus]
  );

  const handleViewfinderTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLVideoElement>) => {
      if (pinchStartDistRef.current !== null && e.touches.length < 2) {
        pinchStartDistRef.current = null;
        lastPinchEndAtRef.current = performance.now();
        applyZoomImmediate(liveZoomRef.current, true);
        flashZoomHud();
      }
    },
    [applyZoomImmediate, flashZoomHud]
  );

  const handleViewfinderWheel = useCallback(
    (e: React.WheelEvent<HTMLVideoElement>) => {
      if (cameraStatus !== 'ready') return;
      cancelZoomGlide();
      const step = e.deltaY < 0 ? 0.08 : -0.08;
      const next = Math.max(1, Math.min(3, liveZoomRef.current + step));
      applyZoomImmediate(next, true);
      flashZoomHud();
    },
    [applyZoomImmediate, cameraStatus, cancelZoomGlide, flashZoomHud]
  );

  const handleToggleTorch = useCallback(() => {
    const vTrack = mediaStreamRef.current?.getVideoTracks()[0];
    if (!vTrack || !hwCapabilities.supportsTorch || typeof vTrack.applyConstraints !== 'function') {
      return;
    }
    const next = !torchEnabled;
    setTorchEnabled(next);
    void vTrack
      .applyConstraints({
        advanced: [{ torch: next } as unknown as MediaTrackConstraintSet],
      })
      .catch(() => setTorchEnabled(false));
  }, [hwCapabilities.supportsTorch, torchEnabled]);

  const handleViewfinderTapFocus = useCallback(
    (e: React.MouseEvent<HTMLVideoElement>) => {
      if (cameraStatus !== 'ready' || isSwitchingLockRef.current) return;
      if (performance.now() - lastPinchEndAtRef.current < 320) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const xPct = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
      const yPct = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / rect.height));
      setFocusReticle({ xPct, yPct, key: Date.now() });
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
      focusTimerRef.current = setTimeout(() => setFocusReticle(null), 650);

      let focusX = xPct;
      let focusY = yPct;

      // Interactive Tap-to-Lock Vehicle & License Plate ROI when CV is active
      const videoEl = liveVideoRef.current;
      if (
        cvConfigRef.current.enabled &&
        videoEl &&
        videoEl.videoWidth > 0 &&
        videoEl.videoHeight > 0 &&
        cvActiveTracksRef.current.length > 0
      ) {
        const vw = videoEl.videoWidth;
        const vh = videoEl.videoHeight;
        const cropPx = computeAspectCropRect(
          vw,
          vh,
          9,
          16,
          renderConfigRef.current.digitalZoom
        );
        const cropNorm = {
          sx: cropPx.sx / vw,
          sy: cropPx.sy / vh,
          sw: cropPx.sw / vw,
          sh: cropPx.sh / vh,
        };
        const isMirroredPreview = mirrorPreviewRef.current && !bakeMirrorRef.current;
        const tappedTrack = hitTestTrackAtPoint(
          { xPct, yPct },
          cvActiveTracksRef.current,
          cropNorm,
          { mirrorX: isMirroredPreview, preferVehicles: true, touchPadNorm: 0.032 }
        );

        if (tappedTrack && isLockableVehicleTrack(tappedTrack)) {
          if (lockedTrackIdRef.current === tappedTrack.id) {
            clearLockedVehicle();
          } else {
            const crop = captureEnhancedPlateCrop(videoEl, tappedTrack);
            lockedTrackIdRef.current = tappedTrack.id;
            lockedTargetHintRef.current = {
              category: tappedTrack.category,
              rawLabel: tappedTrack.rawLabel,
              cx: tappedTrack.box.x + tappedTrack.box.w / 2,
              cy: tappedTrack.box.y + tappedTrack.box.h / 2,
              w: tappedTrack.box.w,
              h: tappedTrack.box.h,
              lastSeenMs: performance.now(),
            };
            bestPlateSharpnessRef.current = crop?.sharpness ?? 0;
            lastPlateCropAtRef.current = performance.now();
            setLockedTrackId(tappedTrack.id);
            const vLabel = `${tappedTrack.labelVi} #${tappedTrack.id}`;
            setLockedPlateInfo({
              trackId: tappedTrack.id,
              vehicleLabel: vLabel,
              plateText: '',
              plateColor: 'unknown',
              confidence: 0,
              status: isOnlineRef.current ? 'scanning' : 'offline',
              cropDataUrl: crop?.dataUrl ?? null,
              sharpness: crop?.sharpness ?? 0,
              noteVi: isOnlineRef.current
                ? 'Đã khóa mục tiêu — đang đo km/h & đọc biển...'
                : 'Đã khóa đo km/h & vùng biển (offline)',
              copied: false,
              speedKmh: tappedTrack.speedKmh,
              speedAvgKmh: tappedTrack.speedAvgKmh ?? null,
              speedPeakKmh: tappedTrack.speedPeakKmh,
              speedSource: tappedTrack.speedSource,
              speedConfidence: tappedTrack.speedConfidence,
              speedErrorMarginKmh: tappedTrack.speedErrorMarginKmh ?? null,
              distanceMeters: tappedTrack.distanceMeters ?? null,
              isSpeeding: tappedTrack.isSpeeding,
              cameraShaking: Boolean(cvTrackerRef.current.getSpeedConfig().cameraShaking),
              zoneMeters: cvTrackerRef.current.getSpeedConfig().zoneMeters,
              isManualZone: cvSpeedZonePresetRef.current !== 'auto',
            });
            if (crop?.dataUrl) {
              void requestPlateOcr(crop.dataUrl, tappedTrack.id, vLabel);
            }
            const roi = estimateVehiclePlateRoi(tappedTrack.rawLabel, tappedTrack.box);
            focusX = Math.max(0.05, Math.min(0.95, roi.x + roi.w / 2));
            focusY = Math.max(0.05, Math.min(0.95, roi.y + roi.h / 2));
          }
        }
      }

      const vTrack = mediaStreamRef.current?.getVideoTracks()[0];
      if (vTrack && typeof vTrack.applyConstraints === 'function' && hwCapabilities.supportsContinuousFocus) {
        void vTrack
          .applyConstraints({
            advanced: [
              {
                focusMode: 'single-shot',
                pointsOfInterest: [{ x: focusX, y: focusY }],
              } as unknown as MediaTrackConstraintSet,
            ],
          })
          .then(() => {
            setTimeout(() => {
              void vTrack
                .applyConstraints({
                  advanced: [{ focusMode: 'continuous' } as unknown as MediaTrackConstraintSet],
                })
                .catch(() => {});
            }, 600);
          })
          .catch(() => {});
      }
    },
    [
      cameraStatus,
      captureEnhancedPlateCrop,
      clearLockedVehicle,
      hwCapabilities.supportsContinuousFocus,
      requestPlateOcr,
    ]
  );

  const handleStartRecordClick = () => {
    if (cameraStatus !== 'ready' || recordingState !== 'idle' || countdownRemaining > 0) return;
    setShowGuideDetails(false);
    if (countdownSetting === 0) {
      beginMediaRecording();
      return;
    }

    let remaining = countdownSetting;
    setCountdownRemaining(remaining);
    countdownTimerRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (countdownTimerRef.current) {
          clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        setCountdownRemaining(0);
        beginMediaRecording();
      } else {
        setCountdownRemaining(remaining);
      }
    }, 1000);
  };

  const handlePauseResumeRecording = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (recordingState === 'recording' && rec.state === 'recording') {
      try {
        rec.pause();
        isRecordingPausedRef.current = true;
        pauseStartedAtRef.current = Date.now();
        setRecordingState('paused');
        setIsPromptScrolling(false);
      } catch {}
    } else if (recordingState === 'paused' && rec.state === 'paused') {
      try {
        if (pauseStartedAtRef.current > 0) {
          pausedAccumMsRef.current += Date.now() - pauseStartedAtRef.current;
          pauseStartedAtRef.current = 0;
        }
        rec.resume();
        isRecordingPausedRef.current = false;
        setRecordingState('recording');
        if (showTeleprompter && teleprompterScript.trim()) {
          setIsPromptScrolling(true);
        }
      } catch {}
    }
  };

  const handleStopRecording = () => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
      setCountdownRemaining(0);
    }
    stopCaptureLoop();
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {}
    }
  };
  autoStopActionRef.current = handleStopRecording;

  const handleGenerateCoachPlan = async () => {
    coachAbortRef.current?.abort();
    const applyOfflinePlan = () => {
      const offlinePlan = buildOfflineCoachPlan({
        reviewType,
        topic: coachTopic.trim() || defaultTopic,
        targetDurationSec,
        language: reviewLanguage,
      });
      setCoachPlan(offlinePlan);
      setTeleprompterScript(offlinePlan.teleprompterScript);
      setShowTeleprompter(true);
      if (teleprompterScrollRef.current) {
        teleprompterScrollRef.current.scrollTop = 0;
      }
      setCoachError(null);
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      applyOfflinePlan();
      return;
    }

    const controller = new AbortController();
    coachAbortRef.current = controller;
    setIsGeneratingCoach(true);
    setCoachError(null);
    try {
      const res = await fetchWithWarmupRetry('/api/live-camera/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          reviewType,
          topic: coachTopic.trim() || defaultTopic,
          notes: coachNotes.trim(),
          targetDurationSec,
          language: reviewLanguage,
        }),
      });
      const data = await safeParseJSON(res, 'Không thể tạo kế hoạch quay AI.');
      if (controller.signal.aborted || !isOpenRef.current) return;
      if (!res.ok) {
        throw new Error(data.error || 'Không thể tạo kế hoạch quay AI.');
      }
      setCoachPlan(data as LiveCoachPlan);
      if (data.teleprompterScript) {
        setTeleprompterScript(String(data.teleprompterScript));
        setShowTeleprompter(true);
        if (teleprompterScrollRef.current) {
          teleprompterScrollRef.current.scrollTop = 0;
        }
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (isOpenRef.current) {
        // Seamless offline fallback so creators never hit a dead end in the field
        applyOfflinePlan();
      }
    } finally {
      if (coachAbortRef.current === controller) {
        coachAbortRef.current = null;
      }
      if (isOpenRef.current) {
        setIsGeneratingCoach(false);
      }
    }
  };

  const directionPresets = useMemo(
    () => getSmartCameraDirections(reviewType),
    [reviewType]
  );

  const applyVisionRecommendations = useCallback(
    (audit: LiveFrameAuditResult) => {
      if (typeof audit.recommendedZoom === 'number' && audit.recommendedZoom >= 1) {
        animateSmoothZoomTo(audit.recommendedZoom, 1100);
      }
      if (audit.recommendedLookPreset && audit.recommendedLookPreset !== 'natural') {
        const cfg = getCinemaLookPreset(audit.recommendedLookPreset);
        setAutoExposureEnabled(false);
        setActiveLookPreset(cfg.id);
        setBrightnessPct(cfg.brightnessPct);
        setContrastPct(cfg.contrastPct);
        setWarmthPct(cfg.warmthPct);
      }
      if (audit.recommendedVector) {
        const idx = directionPresets.findIndex((d) => d.vector === audit.recommendedVector);
        if (idx >= 0) {
          setManualDirectionIndex(idx);
        }
      }
    },
    [animateSmoothZoomTo, directionPresets]
  );

  const handleRunVisionFrameCheck = async () => {
    const videoEl = liveVideoRef.current;
    if (!videoEl || cameraStatus !== 'ready' || videoEl.readyState < 2) return;
    frameCheckAbortRef.current?.abort();
    setInspectorTab('vision');
    setMobileSheetOpen(true);

    const runLocalOfflineCheck = () => {
      const offlineAudit = buildOfflineFrameCheck({
        luminance: luminanceTelemetry,
        optics: cvEnabled ? cvTelemetry.optics : undefined,
        language: reviewLanguage,
      });
      setFrameAudit(offlineAudit);
      setFrameCheckError(null);
      applyVisionRecommendations(offlineAudit);
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      runLocalOfflineCheck();
      return;
    }

    const controller = new AbortController();
    frameCheckAbortRef.current = controller;
    setIsCheckingFrame(true);
    setFrameCheckError(null);

    try {
      const snapCanvas = document.createElement('canvas');
      snapCanvas.width = 480;
      snapCanvas.height = 854;
      const sCtx = snapCanvas.getContext('2d');
      if (!sCtx) throw new Error('Không thể chụp khung hình tạm thời.');
      const crop = computeAspectCropRect(
        videoEl.videoWidth || 1280,
        videoEl.videoHeight || 720,
        480,
        854,
        effectiveCanvasZoom
      );
      sCtx.drawImage(videoEl, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, 480, 854);
      const snapshotBase64 = snapCanvas.toDataURL('image/jpeg', 0.82);

      const res = await fetchWithWarmupRetry('/api/live-camera/frame-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          snapshotBase64,
          reviewType,
          topic: coachTopic.trim() || defaultTopic,
          language: reviewLanguage,
        }),
      });
      const data = await safeParseJSON(res, 'Không thể kiểm tra khung hình bằng AI.');
      if (controller.signal.aborted || !isOpenRef.current) return;
      if (!res.ok) {
        throw new Error(data.error || 'Không thể kiểm tra khung hình bằng AI.');
      }
      const typedAudit = data as LiveFrameAuditResult;
      setFrameAudit(typedAudit);
      applyVisionRecommendations(typedAudit);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (isOpenRef.current) {
        // Fallback smoothly to on-device luminance & optics check when network drops
        runLocalOfflineCheck();
      }
    } finally {
      if (frameCheckAbortRef.current === controller) {
        frameCheckAbortRef.current = null;
      }
      if (isOpenRef.current) {
        setIsCheckingFrame(false);
      }
    }
  };

  const activeShotCue = useMemo(() => {
    if (!coachPlan || coachPlan.shots.length === 0) return null;
    if (recordingState === 'idle') return coachPlan.shots[0];
    return (
      coachPlan.shots.find(
        (s) => recordingElapsedSec >= s.startSec && recordingElapsedSec <= s.endSec
      ) || coachPlan.shots[coachPlan.shots.length - 1]
    );
  }, [coachPlan, recordingElapsedSec, recordingState]);

  const autoDirectorTimeline = useMemo(
    () => buildAutoDirectorShotTimeline(reviewType, targetDurationSec),
    [reviewType, targetDurationSec]
  );

  const activeAutoDirectorShot = useMemo(() => {
    if (!autoDirectorEnabled || autoDirectorTimeline.length === 0) return null;
    if (recordingState === 'idle') {
      return {
        shot: autoDirectorTimeline[manualDirectionIndex % autoDirectorTimeline.length],
        progress01: 0,
      };
    }
    return resolveActiveAutoDirectorShot(autoDirectorTimeline, recordingElapsedSec);
  }, [
    autoDirectorEnabled,
    autoDirectorTimeline,
    manualDirectionIndex,
    recordingElapsedSec,
    recordingState,
  ]);

  const activeDirectionGuide = useMemo(() => {
    if (activeShotCue) {
      return parseCameraMovementGuide(
        activeShotCue.cameraMovement,
        activeShotCue.shotTitle,
        activeShotCue.framingTip
      );
    }
    if (activeAutoDirectorShot) {
      return activeAutoDirectorShot.shot.guide;
    }
    return directionPresets[manualDirectionIndex % directionPresets.length];
  }, [activeAutoDirectorShot, activeShotCue, directionPresets, manualDirectionIndex]);

  activeVectorRef.current = activeDirectionGuide.vector;

  const activeShotStepLabel = useMemo(() => {
    if (activeShotCue && coachPlan) {
      return `Cảnh ${activeShotCue.index}/${coachPlan.shots.length}`;
    }
    if (activeAutoDirectorShot && autoDirectorTimeline.length > 0) {
      return `Auto ${activeAutoDirectorShot.shot.index}/${autoDirectorTimeline.length}`;
    }
    return '';
  }, [activeAutoDirectorShot, activeShotCue, autoDirectorTimeline.length, coachPlan]);

  const activeShotProgress01 = useMemo(() => {
    if (recordingState === 'idle') return 0;
    if (activeShotCue) {
      const span = Math.max(1, activeShotCue.endSec - activeShotCue.startSec);
      return Math.max(0, Math.min(1, (recordingElapsedSec - activeShotCue.startSec) / span));
    }
    if (activeAutoDirectorShot) {
      return activeAutoDirectorShot.progress01;
    }
    return 0;
  }, [activeAutoDirectorShot, activeShotCue, recordingElapsedSec, recordingState]);

  const activeZoomZone = useMemo(() => describeSmartZoomZone(digitalZoom), [digitalZoom]);

  const activeGuideCountdown = useMemo(() => {
    if (activeShotCue && coachPlan) {
      const nextIdx = coachPlan.shots.findIndex((s) => s.index === activeShotCue.index) + 1;
      const nextShot = nextIdx > 0 && nextIdx < coachPlan.shots.length ? coachPlan.shots[nextIdx] : null;
      const nextGuide = nextShot
        ? parseCameraMovementGuide(nextShot.cameraMovement, nextShot.shotTitle, nextShot.framingTip)
        : null;
      return computeGuideShotCountdown({
        startSec: activeShotCue.startSec,
        endSec: activeShotCue.endSec,
        elapsedSec: recordingElapsedSec,
        isRecording: recordingState !== 'idle',
        nextLabelVi: nextShot ? `Cảnh ${nextShot.index}: ${nextGuide?.shortLabelVi || nextShot.shotTitle}` : null,
        nextRecommendedZoom: nextGuide?.recommendedZoom ?? null,
      });
    }
    if (activeAutoDirectorShot && autoDirectorTimeline.length > 0) {
      const curIdx = autoDirectorTimeline.findIndex(
        (s) => s.index === activeAutoDirectorShot.shot.index
      );
      const nextShot =
        curIdx >= 0 && curIdx + 1 < autoDirectorTimeline.length
          ? autoDirectorTimeline[curIdx + 1]
          : null;
      return computeGuideShotCountdown({
        startSec: activeAutoDirectorShot.shot.startSec,
        endSec: activeAutoDirectorShot.shot.endSec,
        elapsedSec: recordingElapsedSec,
        isRecording: recordingState !== 'idle',
        nextLabelVi: nextShot ? nextShot.guide.shortLabelVi : null,
        nextRecommendedZoom: nextShot ? nextShot.guide.recommendedZoom : null,
      });
    }
    return computeGuideShotCountdown({
      startSec: 0,
      endSec: 4,
      elapsedSec: 0,
      isRecording: false,
      nextLabelVi: null,
      nextRecommendedZoom: null,
    });
  }, [
    activeAutoDirectorShot,
    activeShotCue,
    autoDirectorTimeline,
    coachPlan,
    recordingElapsedSec,
    recordingState,
  ]);

  const shootingChecklist = useMemo(
    () =>
      buildSmartShootingChecklist({
        mode: reviewType,
        luminanceStatus: luminanceTelemetry.status,
        currentZoom: digitalZoom,
        recommendedZoom: activeDirectionGuide.recommendedZoom,
        micMuted,
        isLevel: isDeviceLevel,
      }),
    [
      activeDirectionGuide.recommendedZoom,
      digitalZoom,
      isDeviceLevel,
      luminanceTelemetry.status,
      micMuted,
      reviewType,
    ]
  );

  const guideReadinessWarnCount = useMemo(
    () => shootingChecklist.filter((i) => i.status === 'warn').length,
    [shootingChecklist]
  );

  // Auto-glide focal zoom smoothly when transitioning between AI Director OR Auto-Director shots during recording
  useEffect(() => {
    if (recordingState !== 'recording' || !autoRackShotZoom) {
      if (recordingState === 'idle') {
        lastAutoRackedShotKeyRef.current = '';
      }
      return;
    }
    const shotKey = activeShotCue
      ? `coach-${activeShotCue.index}-${activeShotCue.startSec}`
      : activeAutoDirectorShot
        ? `auto-${activeAutoDirectorShot.shot.index}-${activeAutoDirectorShot.shot.startSec}`
        : '';
    if (!shotKey || lastAutoRackedShotKeyRef.current === shotKey) return;
    lastAutoRackedShotKeyRef.current = shotKey;
    if (Math.abs(activeDirectionGuide.recommendedZoom - liveZoomRef.current) >= 0.15) {
      animateSmoothZoomTo(activeDirectionGuide.recommendedZoom, 2100);
    }
  }, [
    activeAutoDirectorShot,
    activeDirectionGuide.recommendedZoom,
    activeShotCue,
    animateSmoothZoomTo,
    autoRackShotZoom,
    recordingState,
  ]);

  const toggleTakeSelection = (id: string) => {
    setSelectedTakeIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const deleteTake = (id: string) => {
    void deleteOfflineTake(id);
    setRecordedTakes((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target) {
        try {
          URL.revokeObjectURL(target.url);
        } catch {}
      }
      return prev.filter((t) => t.id !== id);
    });
    setSelectedTakeIds((prev) => prev.filter((item) => item !== id));
    if (previewTakeId === id) {
      setPreviewTakeId(null);
    }
  };

  const handleClearOfflineVault = () => {
    void clearAllOfflineTakes();
    setRecordedTakes((prev) => {
      prev.forEach((t) => {
        try {
          URL.revokeObjectURL(t.url);
        } catch {}
      });
      return [];
    });
    setSelectedTakeIds([]);
    setPreviewTakeId(null);
    setOfflineVaultNotice('Đã dọn sạch bộ nhớ clip offline trên máy.');
  };

  const exportSelectedTakesToStudio = (postAction: LiveCapturePostAction) => {
    const orderedSelected = [...recordedTakes]
      .reverse()
      .filter((t) => selectedTakeIds.includes(t.id));
    const filesToSend =
      orderedSelected.length > 0
        ? orderedSelected.map((t) => t.file)
        : recordedTakes[0]
          ? [recordedTakes[0].file]
          : [];
    if (filesToSend.length === 0) return;

    teardownHardware();
    onClose();
    onImportCapturedClips(filesToSend, insertMode, postAction);
  };

  const activePreviewTake = useMemo(
    () => recordedTakes.find((t) => t.id === previewTakeId) || null,
    [previewTakeId, recordedTakes]
  );

  if (!isOpen) return null;

  const previewFilterCss = buildCanvasFilterCss(brightnessPct, contrastPct, warmthPct);
  const previewTransformCss = `${mirrorPreview && !bakeMirrorIntoRecording ? 'scaleX(-1) ' : ''}scale(${effectiveCanvasZoom})`;

  const fontSizeClass =
    teleprompterFontSize === 'sm'
      ? 'text-xs leading-snug'
      : teleprompterFontSize === 'lg'
        ? 'text-[15px] leading-snug font-semibold'
        : 'text-[13px] leading-snug font-medium';

  const formatMb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

  const renderInspectorBody = () => (
    <>
      <div className="px-4 pt-2 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setInspectorTab('director')}
            className={`px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              inspectorTab === 'director'
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Đạo diễn & Nhắc chữ
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab('vision')}
            className={`px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              inspectorTab === 'vision'
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Soi khung AI
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab('takes')}
            className={`px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              inspectorTab === 'takes'
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Cảnh quay
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono tabular-nums text-white">
              {recordedTakes.length}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileSheetOpen(false)}
          className="lg:hidden px-2.5 py-1.5 rounded-lg bg-white/10 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
        >
          Về Camera
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto scroll-area-touch safe-bottom-sheet p-3.5 sm:p-4 space-y-4">
        {inspectorTab === 'director' && (
          <>
            <div className="p-3.5 rounded-xl bg-[#161A26] border border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Clapperboard className="w-4 h-4 text-amber-400" /> AI Đạo Diễn Soạn Kịch Bản & Cú Máy
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    aria-label="Thời lượng mục tiêu"
                    value={targetDurationSec}
                    onChange={(e) =>
                      setTargetDurationSec(Number(e.target.value) as 15 | 30 | 45 | 60)
                    }
                    className="bg-black/50 border border-white/15 rounded-lg px-2 py-1 text-[11px] font-mono text-amber-300"
                  >
                    <option value={15}>15 giây</option>
                    <option value={30}>30 giây</option>
                    <option value={45}>45 giây</option>
                    <option value={60}>60 giây</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setAutoStopAtTarget((v) => !v)}
                    className={`px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                      autoStopAtTarget
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : 'bg-white/5 border-white/15 text-slate-300 hover:text-white'
                    }`}
                    title="Tự động dừng và lưu cảnh quay khi chạm đủ thời lượng đã chọn"
                  >
                    {autoStopAtTarget ? 'Tự dừng: Bật' : 'Tự dừng'}
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={coachTopic}
                onChange={(e) => setCoachTopic(e.target.value)}
                placeholder="Nhập chủ đề quay (ví dụ: Tai nghe ANC, Căn hộ 2PN, BTC chart H4...)"
                className="w-full bg-black/50 border border-white/15 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500/50"
              />
              <input
                type="text"
                value={coachNotes}
                onChange={(e) => setCoachNotes(e.target.value)}
                placeholder="Điểm nhấn muốn quay cận cảnh (tùy chọn)..."
                className="w-full bg-black/50 border border-white/15 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500/50"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isGeneratingCoach}
                  onClick={() => void handleGenerateCoachPlan()}
                  className="flex-1 h-10 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {isGeneratingCoach ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Clapperboard className="w-3.5 h-3.5" />
                  )}
                  {isGeneratingCoach ? 'AI đang lập kế hoạch...' : 'Tạo Kịch Bản + Shot Quay'}
                </button>

                {existingStudioScript.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setTeleprompterScript(existingStudioScript.trim());
                      setShowTeleprompter(true);
                      setMobileSheetOpen(false);
                    }}
                    className="h-10 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    Lấy kịch bản Studio
                  </button>
                )}
              </div>

              {coachError && (
                <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
                  {coachError}
                </p>
              )}
            </div>

            {coachPlan && coachPlan.shots.length > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200">
                    Lịch quay từng phân cảnh ({coachPlan.shots.length} shots)
                  </span>
                  <span className="text-[11px] font-mono text-slate-400 truncate max-w-[180px]">
                    {coachPlan.title}
                  </span>
                </div>
                <div className="space-y-2">
                  {coachPlan.shots.map((shot) => {
                    const isCurrent =
                      activeShotCue?.index === shot.index && recordingState !== 'idle';
                    const parsedGuide = parseCameraMovementGuide(
                      shot.cameraMovement,
                      shot.shotTitle,
                      shot.framingTip
                    );
                    return (
                      <div
                        key={shot.index}
                        className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                          isCurrent
                            ? 'bg-amber-500/12 border-amber-500/50'
                            : 'bg-black/30 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-amber-300 truncate">
                            Cảnh {shot.index}: {shot.shotTitle}
                          </span>
                          <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                            {shot.startSec}s–{shot.endSec}s · {parsedGuide.recommendedZoom.toFixed(1)}×
                          </span>
                        </div>
                        <p className="text-slate-200 leading-relaxed">{shot.framingTip}</p>
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-[11px] text-emerald-300/90">
                            {getCameraVectorLabelVi(parsedGuide.vector)} · {shot.cameraMovement}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              autoDirectorTimeline.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#161A26] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        Lộ trình quay mẫu · {getReviewModeGuideTitleVi(reviewType)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Chạm vào từng cảnh để xem hướng dẫn ngay trên khung hình
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] text-amber-300 shrink-0">
                      {targetDurationSec}s
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {autoDirectorTimeline.map((shot, idx) => {
                      const isActive = activeAutoDirectorShot?.shot.index === shot.index;
                      return (
                        <button
                          key={shot.guide.id}
                          type="button"
                          onClick={() => {
                            setShowDirectionGuide(true);
                            setAutoDirectorEnabled(true);
                            setManualDirectionIndex(idx);
                            if (Math.abs(digitalZoom - shot.guide.recommendedZoom) >= 0.15) {
                              animateSmoothZoomTo(shot.guide.recommendedZoom, 900);
                            }
                          }}
                          className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-amber-500/12 border-amber-400/50'
                              : 'bg-black/30 border-white/10 hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white truncate">
                              {shot.index}. {shot.guide.shortLabelVi}
                            </span>
                            <span className="font-mono tabular-nums text-[10.5px] text-amber-300 shrink-0">
                              {shot.startSec}s–{shot.endSec}s · {shot.guide.recommendedZoom.toFixed(1)}×
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                            {shot.guide.detailTipVi}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
            )}

            <div className="p-3.5 rounded-xl bg-[#161A26] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">Nội dung chữ chạy (Teleprompter)</span>
                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  {speechEstimate.wordCount} từ · ~{speechEstimate.durationSec}s
                </span>
              </div>

              <textarea
                rows={4}
                value={teleprompterScript}
                onChange={(e) => setTeleprompterScript(e.target.value)}
                placeholder="Nhập hoặc tạo lời thoại để đọc trôi chảy cạnh ống kính..."
                className="w-full bg-black/50 border border-white/15 rounded-lg p-2.5 text-xs text-slate-100 leading-relaxed focus:outline-none focus:border-amber-500/50"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <div className="flex justify-between text-slate-300">
                    <span>Tốc độ đọc</span>
                    <span className="font-mono tabular-nums text-amber-400">{teleprompterWpm} wpm</span>
                  </div>
                  <input
                    type="range"
                    min={110}
                    max={220}
                    step={5}
                    value={teleprompterWpm}
                    onChange={(e) => setTeleprompterWpm(Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </label>

                <div className="flex items-end justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {(['sm', 'md', 'lg'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setTeleprompterFontSize(sz)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          teleprompterFontSize === sz
                            ? 'bg-amber-500 text-black border-amber-400'
                            : 'bg-white/5 text-slate-300 border-white/10'
                        }`}
                      >
                        {sz === 'sm' ? 'Nhỏ' : sz === 'md' ? 'Vừa' : 'Lớn'}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <select
                      aria-label="Đếm ngược trước khi quay"
                      disabled={recordingState !== 'idle'}
                      value={countdownSetting}
                      onChange={(e) => setCountdownSetting(Number(e.target.value) as 0 | 3 | 5)}
                      className="h-8 px-2 rounded-lg bg-black/50 border border-white/15 text-[11px] font-mono text-slate-200 disabled:opacity-50"
                      title="Thời gian đếm ngược"
                    >
                      <option value={0}>Đếm: 0s</option>
                      <option value={3}>Đếm: 3s</option>
                      <option value={5}>Đếm: 5s</option>
                    </select>

                    <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mirrorPreview}
                        onChange={(e) => setMirrorPreview(e.target.checked)}
                        className="accent-amber-500"
                      />
                      Gương
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#161A26] border border-white/10 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-200">Tự động hóa & Chất lượng quay</span>
                <select
                  aria-label="Chất lượng ghi hình"
                  disabled={recordingState !== 'idle'}
                  value={captureQualityMode}
                  onChange={(e) =>
                    setCaptureQualityMode(e.target.value as 'auto' | '720p' | '1080p')
                  }
                  className="h-8 px-2 rounded-lg bg-black/50 border border-white/15 text-[11px] font-mono text-amber-300 disabled:opacity-50"
                >
                  <option value="auto">Tự động tối ưu</option>
                  <option value="720p">720p Siêu mượt</option>
                  <option value="1080p">1080p Full HD</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAutoStopOnSilence((v) => !v)}
                  className={`px-2.5 py-2 rounded-lg border text-left text-[11px] font-medium flex items-center justify-between cursor-pointer ${
                    autoStopOnSilence
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-black/40 border-white/10 text-slate-300'
                  }`}
                >
                  <span>Tự dừng im lặng (3s)</span>
                  <span className="font-mono">{autoStopOnSilence ? 'BẬT' : 'TẮT'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEisStabilization((v) => !v)}
                  className={`px-2.5 py-2 rounded-lg border text-left text-[11px] font-medium flex items-center justify-between cursor-pointer ${
                    eisStabilization
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-black/40 border-white/10 text-slate-300'
                  }`}
                >
                  <span>Chống rung mềm EIS</span>
                  <span className="font-mono">{eisStabilization ? 'BẬT' : 'TẮT'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setAutoRackShotZoom((v) => !v)}
                className={`w-full px-2.5 py-2 rounded-lg border text-[11px] font-medium flex items-center justify-between cursor-pointer ${
                  autoRackShotZoom
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-black/40 border-white/10 text-slate-300'
                }`}
              >
                <span>Tự động zoom mượt theo từng cảnh quay AI</span>
                <span className="font-mono">{autoRackShotZoom ? 'BẬT' : 'TẮT'}</span>
              </button>

              <button
                type="button"
                onClick={() => setAutoAnalyzeAfterStop((v) => !v)}
                className={`w-full px-2.5 py-2 rounded-lg border text-[11px] font-medium flex items-center justify-between cursor-pointer ${
                  autoAnalyzeAfterStop
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-black/40 border-white/10 text-slate-300'
                }`}
              >
                <span>Tự động gửi AI phân tích ngay khi dừng quay</span>
                <span className="font-mono">{autoAnalyzeAfterStop ? 'BẬT' : 'TẮT'}</span>
              </button>

              {classifiedCameras.length > 0 && (
                <div className="space-y-2 pt-1 border-t border-white/10">
                  <select
                    aria-label="Chọn ống kính cụ thể"
                    disabled={recordingState !== 'idle' || isSwitchingLens}
                    value={selectedVideoDeviceId}
                    onChange={(e) => {
                      const id = e.target.value;
                      const picked = classifiedCameras.find((c) => c.deviceId === id);
                      const nextPos: 'front' | 'back' =
                        picked?.position === 'back' ? 'back' : 'front';
                      setSelectedVideoDeviceId(id);
                      setActiveLens(nextPos);
                      setMirrorPreview(nextPos === 'front');
                      void startCameraStream({
                        videoId: id,
                        facing: nextPos,
                        isLensTransition: true,
                      });
                    }}
                    className="w-full h-10 bg-black/50 border border-white/15 rounded-lg px-2.5 text-xs text-slate-200"
                  >
                    {classifiedCameras.map((cam) => (
                      <option key={cam.deviceId || cam.friendlyLabel} value={cam.deviceId}>
                        {cam.friendlyLabel}
                      </option>
                    ))}
                  </select>

                  {audioDevices.length > 0 && (
                    <select
                      aria-label="Chọn Microphone"
                      disabled={recordingState !== 'idle'}
                      value={selectedAudioDeviceId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setSelectedAudioDeviceId(id);
                        void startCameraStream({ audioId: id });
                      }}
                      className="w-full h-10 bg-black/50 border border-white/15 rounded-lg px-2.5 text-xs text-slate-200"
                    >
                      {audioDevices.map((d, i) => (
                        <option key={d.deviceId || i} value={d.deviceId}>
                          Mic: {d.label || `Micro #${i + 1}`}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {inspectorTab === 'vision' && (
          <div className="space-y-4">
            {/* REAL-TIME ON-DEVICE COMPUTER VISION PANEL */}
            <div className="p-3.5 rounded-xl bg-[#161A26] border border-sky-500/25 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white flex items-center gap-1.5 min-w-0">
                  <Cpu className="w-4 h-4 text-sky-400 shrink-0" />
                  <span className="truncate">Computer Vision AI</span>
                </span>
                <button
                  type="button"
                  onClick={() => setCvEnabled((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    cvEnabled
                      ? 'bg-sky-500 text-black border-sky-400'
                      : 'bg-white/5 text-slate-300 border-white/15 hover:text-white'
                  }`}
                >
                  {cvEnabled ? 'Đang bật' : 'Bật AI CV'}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                <span className="truncate">
                  {cvEnabled
                    ? cvTelemetry.delegateLabel
                    : 'EfficientDet-Lite2 + ByteTrack + nhận diện đèn giao thông Đỏ/Vàng/Xanh.'}
                </span>
                {cvEnabled && cvTelemetry.fps > 0 && (
                  <span className="font-mono tabular-nums text-sky-300 font-bold shrink-0">
                    {cvTelemetry.fps} FPS
                  </span>
                )}
              </div>
              {cvEnabled && (
                <>
                  <div className="grid grid-cols-4 gap-1.5 text-center">
                    <div className="p-2 rounded-lg bg-black/40 border border-amber-500/20">
                      <p className="text-[9.5px] text-amber-300">Xe cộ</p>
                      <p className="text-sm font-bold font-mono tabular-nums text-white mt-0.5">
                        {cvTelemetry.counts.vehicles}
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-black/40 border border-emerald-500/20">
                      <p className="text-[9.5px] text-emerald-300">Người</p>
                      <p className="text-sm font-bold font-mono tabular-nums text-white mt-0.5">
                        {cvTelemetry.counts.persons}
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-black/40 border border-sky-500/20">
                      <p className="text-[9.5px] text-sky-300">Đèn/Biển</p>
                      <p className="text-sm font-bold font-mono tabular-nums text-white mt-0.5">
                        {cvTelemetry.counts.trafficSignals}
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-black/40 border border-violet-500/20">
                      <p className="text-[9.5px] text-violet-300">Vật thể</p>
                      <p className="text-sm font-bold font-mono tabular-nums text-white mt-0.5">
                        {cvTelemetry.counts.objects}
                      </p>
                    </div>
                  </div>
                  {(cvTelemetry.speedEnabled || cvTelemetry.maxSpeedKmh > 0) && (
                    <div className="space-y-1">
                      <div className="grid grid-cols-3 gap-1.5 text-center">
                        <div className="p-2 rounded-lg bg-black/40 border border-white/10">
                          <p className="text-[9.5px] text-slate-400">TB (km/h)</p>
                          <p className="text-sm font-bold font-mono tabular-nums text-amber-300 mt-0.5">
                            {cvTelemetry.speedAvgKmh > 0 ? Math.round(cvTelemetry.speedAvgKmh) : '—'}
                          </p>
                        </div>
                        <div className="p-2 rounded-lg bg-black/40 border border-white/10">
                          <p className="text-[9.5px] text-slate-400">Cao nhất</p>
                          <p className="text-sm font-bold font-mono tabular-nums text-white mt-0.5">
                            {cvTelemetry.maxSpeedKmh > 0 ? Math.round(cvTelemetry.maxSpeedKmh) : '—'}
                          </p>
                        </div>
                        <div className="p-2 rounded-lg bg-black/40 border border-white/10">
                          <p className="text-[9.5px] text-slate-400">Vượt GH</p>
                          <p
                            className={`text-sm font-bold font-mono tabular-nums mt-0.5 ${
                              cvTelemetry.speedingCount > 0 ? 'text-rose-400' : 'text-emerald-300'
                            }`}
                          >
                            {cvTelemetry.speedingCount}
                          </p>
                        </div>
                      </div>
                      <p className="text-[9.5px] text-slate-400 flex items-center justify-between px-0.5">
                        <span>
                          {cvTelemetry.cameraShaking
                            ? 'Rung máy · tạm khóa đo'
                            : cvTelemetry.speedAutoCalibrated
                            ? 'Đã tự hiệu chuẩn theo xe thực tế'
                            : 'Đo tự động · đang học tỉ lệ đường'}
                        </span>
                        <span className="font-mono tabular-nums text-slate-500">
                          ~{cvTelemetry.speedZoneMeters.toFixed(1)}m
                        </span>
                      </p>
                    </div>
                  )}
                  {autoHighlightEnabled && cvEnabled && (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-black/40 border border-rose-500/20 text-[10px]">
                      <span className="flex items-center gap-1.5 text-slate-200 min-w-0 truncate">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            highlightState === 'capturing'
                              ? 'bg-rose-400 animate-ping'
                              : highlightState === 'saved'
                              ? 'bg-emerald-400'
                              : highlightState === 'buffering'
                              ? 'bg-amber-400 animate-pulse'
                              : 'bg-slate-500'
                          }`}
                        />
                        <span className="truncate">
                          {highlightState === 'capturing'
                            ? 'Đang bắt khoảnh khắc...'
                            : highlightState === 'saved'
                            ? 'Đã lưu clip khoảnh khắc'
                            : 'Đang đệm khoảnh khắc tự động'}
                        </span>
                      </span>
                      {highlightSavedCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setInspectorTab('takes')}
                          className="text-amber-300 hover:text-amber-200 font-semibold whitespace-nowrap cursor-pointer"
                        >
                          Xem ({highlightSavedCount})
                        </button>
                      )}
                    </div>
                  )}
                  {(cvTelemetry.counts.lineCrossForward > 0 ||
                    cvTelemetry.counts.lineCrossReverse > 0 ||
                    cvTelemetry.activeTrafficLightState !== 'unknown') && (
                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                      <span className="font-mono tabular-nums text-sky-300">
                        Qua vạch: ↓{cvTelemetry.counts.lineCrossForward} · ↑{cvTelemetry.counts.lineCrossReverse}
                      </span>
                      {cvTelemetry.activeTrafficLightState !== 'unknown' && (
                        <span
                          className={`px-2 py-0.5 rounded font-bold border ${
                            cvTelemetry.activeTrafficLightState === 'red'
                              ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                              : cvTelemetry.activeTrafficLightState === 'yellow'
                              ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                              : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                          }`}
                        >
                          {cvTelemetry.activeTrafficLightState === 'red'
                            ? 'ĐÈN ĐỎ'
                            : cvTelemetry.activeTrafficLightState === 'yellow'
                            ? 'ĐÈN VÀNG'
                            : 'ĐÈN XANH'}
                        </span>
                      )}
                    </div>
                  )}
                  {cvTelemetry.labelBreakdown.length > 0 && (
                    <div className="flex flex-wrap gap-1 text-[10px]">
                      {cvTelemetry.labelBreakdown.map((b) => (
                        <span
                          key={b.labelVi}
                          className="px-2 py-0.5 rounded-md bg-black/40 border border-white/10 text-slate-200 font-semibold"
                        >
                          {b.labelVi}: <span className="font-mono tabular-nums" style={{ color: b.colorHex }}>{b.count}</span>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                    <div className="px-2 py-1.5 rounded-lg bg-black/35 border border-white/5">
                      <span className="text-slate-400">Độ nét: </span>
                      <span
                        className={`font-bold font-mono tabular-nums ${
                          cvTelemetry.optics.sharpnessScore >= 65
                            ? 'text-emerald-300'
                            : cvTelemetry.optics.sharpnessScore >= 38
                            ? 'text-amber-300'
                            : 'text-rose-300'
                        }`}
                      >
                        {cvTelemetry.optics.sharpnessScore}%
                      </span>
                    </div>
                    <div className="px-2 py-1.5 rounded-lg bg-black/35 border border-white/5">
                      <span className="text-slate-400">Mật độ: </span>
                      <span className="font-bold text-slate-100">
                        {cvTelemetry.optics.densityLabelVi}
                      </span>
                    </div>
                    <div className="px-2 py-1.5 rounded-lg bg-black/35 border border-white/5">
                      <span className="text-slate-400">Cháy sáng: </span>
                      <span
                        className={`font-bold font-mono tabular-nums ${
                          cvTelemetry.optics.overexposed ? 'text-rose-400' : 'text-emerald-300'
                        }`}
                      >
                        {Math.round(cvTelemetry.optics.highlightClipRatio * 100)}%
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-[#161A26] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-amber-400" /> Đo sáng khung hình thực tế
                </span>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                    luminanceTelemetry.status === 'OPTIMAL'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {luminanceTelemetry.status}
                </span>
              </div>
              <p className="text-xs text-slate-300">{luminanceTelemetry.labelVi}</p>
              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="p-2 rounded-lg bg-black/40 border border-white/5">
                  <p className="text-[10px] text-slate-400">Độ sáng TB</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-white mt-0.5">
                    {luminanceTelemetry.avgLuma}/255
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-black/40 border border-white/5">
                  <p className="text-[10px] text-slate-400">Vùng tối</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-slate-200 mt-0.5">
                    {Math.round(luminanceTelemetry.shadowRatio * 100)}%
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-black/40 border border-white/5">
                  <p className="text-[10px] text-slate-400">Chênh tâm</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-amber-300 mt-0.5">
                    {luminanceTelemetry.centerDelta > 0
                      ? `+${luminanceTelemetry.centerDelta}`
                      : luminanceTelemetry.centerDelta}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#161A26] border border-white/10 space-y-3">
              <div className="space-y-1">
                <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <ScanEye className="w-4 h-4 text-amber-400" /> AI Đạo Diễn Soi Khung Hình 9:16
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Chụp nhanh khung hình hiện tại để AI đánh giá ánh sáng, bố cục 9:16 và góc đặt máy trước khi bấm quay.
                </p>
              </div>

              <button
                type="button"
                disabled={cameraStatus !== 'ready' || isCheckingFrame}
                onClick={() => void handleRunVisionFrameCheck()}
                className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-black text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {isCheckingFrame ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ScanEye className="w-4 h-4" />
                )}
                {isCheckingFrame ? 'AI đang soi khung hình...' : 'Kiểm Tra Khung Hình Bằng AI Ngay'}
              </button>

              {frameCheckError && (
                <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
                  {frameCheckError}
                </p>
              )}

              {frameAudit && (
                <div className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">Kết quả giám định khung hình</span>
                    <span className="text-sm font-black font-mono tabular-nums text-emerald-400">
                      {frameAudit.readinessScore}/100
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300">
                      Ánh sáng: <span className="font-bold text-white">{frameAudit.lightingVerdict}</span>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300">
                      Bố cục: <span className="font-bold text-white">{frameAudit.framingVerdict}</span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">{frameAudit.summary}</p>
                  {frameAudit.actionableFixes.length > 0 && (
                    <ul className="space-y-1 text-xs text-amber-300">
                      {frameAudit.actionableFixes.map((fix, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <ChevronRight className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{fix}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="pt-1 flex items-center justify-between gap-2 border-t border-white/10 text-[11px]">
                    <span className="text-emerald-300">
                      Đã tự căn {frameAudit.recommendedZoom ? `${frameAudit.recommendedZoom.toFixed(1)}×` : '1.0×'}
                      {frameAudit.recommendedLookPreset && frameAudit.recommendedLookPreset !== 'natural'
                        ? ` · Màu ${getCinemaLookPreset(frameAudit.recommendedLookPreset).label}`
                        : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => applyVisionRecommendations(frameAudit)}
                      className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Áp dụng lại
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {inspectorTab === 'takes' && (
          <div className="space-y-3">
            {/* Compact Offline Vault Status Strip */}
            <div className="px-3 py-2 rounded-xl bg-[#111827] border border-white/10 flex items-center justify-between gap-2 text-[10.5px]">
              <div className="flex items-center gap-2 min-w-0">
                <HardDrive className={`w-3.5 h-3.5 shrink-0 ${isOnline ? 'text-emerald-400' : 'text-amber-400'}`} />
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">
                    Kho lưu offline · {offlineVaultStats.count} clip ({formatMb(offlineVaultStats.totalBytes)})
                  </p>
                  <p className="text-[9.5px] text-slate-400 truncate">
                    {offlineVaultNotice ||
                      (isOnline
                        ? 'Tự lưu bền vững trên máy — không mất khi tải lại trang'
                        : 'Đang quay ngoại tuyến — clip được lưu an toàn trên thiết bị')}
                  </p>
                </div>
              </div>
              {recordedTakes.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearOfflineVault}
                  className="px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-[10px] font-semibold cursor-pointer shrink-0 whitespace-nowrap"
                >
                  Dọn kho
                </button>
              )}
            </div>

            {recordedTakes.length === 0 ? (
              <div className="p-8 rounded-xl bg-[#161A26] border border-white/10 text-center space-y-2">
                <Film className="w-8 h-8 text-slate-500 mx-auto" />
                <h4 className="text-xs font-bold text-white">Chưa có cảnh quay 9:16 nào</h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Bấm nút <span className="text-rose-400 font-semibold">Quay</span> ngay dưới khung hình camera để ghi lại phân cảnh đầu tiên. Mọi clip đều tự động lưu offline trên máy.
                </p>
              </div>
            ) : (
              <>
                {activePreviewTake && (
                  <div className="p-3 rounded-xl bg-black border border-white/15 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-amber-400">{activePreviewTake.label}</span>
                      <span className="font-mono tabular-nums text-slate-400">
                        {activePreviewTake.durationSec.toFixed(1)}s · {formatMb(activePreviewTake.sizeBytes)}
                      </span>
                    </div>
                    <video
                      key={activePreviewTake.id}
                      src={activePreviewTake.url}
                      controls
                      playsInline
                      className="w-full max-h-[240px] rounded-lg bg-black object-contain"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  {recordedTakes.map((take) => {
                    const checked = selectedTakeIds.includes(take.id);
                    const isViewing = previewTakeId === take.id;
                    return (
                      <div
                        key={take.id}
                        className={`p-2.5 rounded-xl border transition-colors ${
                          isViewing
                            ? 'bg-amber-500/10 border-amber-500/40'
                            : 'bg-[#161A26] border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => toggleTakeSelection(take.id)}
                            className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
                              checked
                                ? 'bg-amber-500 border-amber-400 text-black'
                                : 'bg-black/40 border-white/20 text-transparent'
                            }`}
                            aria-label={`Chọn ${take.label}`}
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setPreviewTakeId(take.id)}
                            className="flex-1 text-left min-w-0 cursor-pointer flex items-center gap-2"
                          >
                            {take.highlightMeta?.thumbnailUrl && (
                              <img
                                src={take.highlightMeta.thumbnailUrl}
                                alt={take.label}
                                className="w-8 h-12 rounded-md object-cover border border-rose-500/35 shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-white truncate flex items-center gap-1">
                                {take.highlightMeta && (
                                  <Zap className="w-3 h-3 text-rose-400 shrink-0" />
                                )}
                                <span className="truncate">{take.label}</span>
                              </p>
                              <p className="text-[11px] font-mono tabular-nums text-slate-400 truncate">
                                {take.durationSec.toFixed(1)}s · {formatMb(take.sizeBytes)}
                                {take.highlightMeta ? ` · ${take.highlightMeta.detailVi}` : ''}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            {(take.civicTelemetry || take.highlightMeta) && (
                              <button
                                type="button"
                                onClick={() => {
                                  const text = take.highlightMeta
                                    ? buildHighlightCopyText(take.highlightMeta, take.civicTelemetry)
                                    : buildCivicTelemetryCopyText(take.civicTelemetry!);
                                  void navigator.clipboard?.writeText(text).catch(() => {});
                                  setCopiedTakeId(take.id);
                                  setTimeout(() => {
                                    setCopiedTakeId((prev) => (prev === take.id ? null : prev));
                                  }, 1800);
                                }}
                                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-amber-300 cursor-pointer"
                                title={
                                  take.highlightMeta
                                    ? 'Sao chép thông tin khoảnh khắc, tốc độ & GPS'
                                    : 'Sao chép thông số giờ, địa chỉ & GPS'
                                }
                              >
                                {copiedTakeId === take.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => downloadOfflineTakeToDevice(take)}
                              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                              title="Tải xuống cảnh quay về máy"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTake(take.id)}
                              className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                              title="Xóa cảnh quay"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {take.civicTelemetry && (
                          <div className="mt-2 pt-2 border-t border-white/10 text-[10px] space-y-0.5 text-slate-300">
                            <div className="flex items-center justify-between gap-2 font-mono tabular-nums">
                              <span className="text-amber-300 font-semibold truncate">
                                {take.civicTelemetry.timestampDisplay}
                              </span>
                              <span className="text-slate-400 shrink-0">
                                {take.civicTelemetry.evidenceCode}
                              </span>
                            </div>
                            <p className="text-slate-200 leading-snug line-clamp-2">
                              {take.civicTelemetry.address}
                            </p>
                            {take.civicTelemetry.lat !== null && take.civicTelemetry.lng !== null && (
                              <p className="font-mono tabular-nums text-sky-300/90">
                                {formatCoordinatesDecimal(
                                  take.civicTelemetry.lat,
                                  take.civicTelemetry.lng,
                                  6
                                )}{' '}
                                · {take.civicTelemetry.gpsQualityLabel}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="p-3.5 rounded-xl bg-[#161A26] border border-amber-500/25 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300 font-medium">Cách đưa vào Studio:</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setInsertMode('replace')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                          insertMode === 'replace'
                            ? 'bg-amber-500 text-black border-amber-400'
                            : 'bg-black/40 text-slate-300 border-white/10'
                        }`}
                      >
                        Thay thế
                      </button>
                      <button
                        type="button"
                        onClick={() => setInsertMode('append')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                          insertMode === 'append'
                            ? 'bg-amber-500 text-black border-amber-400'
                            : 'bg-black/40 text-slate-300 border-white/10'
                        }`}
                      >
                        Ghép thêm cảnh
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => exportSelectedTakesToStudio('analyze')}
                      disabled={!isOnline}
                      className={`w-full h-11 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-colors ${
                        isOnline
                          ? 'bg-amber-500 hover:bg-amber-400 text-black cursor-pointer'
                          : 'bg-white/10 text-slate-400 cursor-not-allowed'
                      }`}
                      title={!isOnline ? 'Cần kết nối mạng để gửi clip cho Gemini phân tích' : undefined}
                    >
                      <Play className="w-4 h-4" />
                      {isOnline
                        ? `Nạp ${selectedTakeIds.length || 1} Cảnh 9:16 & AI Phân Tích Ngay`
                        : 'Chờ có mạng để AI phân tích'}
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => exportSelectedTakesToStudio('autopilot')}
                        disabled={!isOnline}
                        className={`h-10 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                          isOnline
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                            : 'bg-white/10 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <Zap className="w-3.5 h-3.5" /> Auto-Pilot A–Z
                      </button>
                      <button
                        type="button"
                        onClick={() => exportSelectedTakesToStudio('none')}
                        className="h-10 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5" /> Chỉ nạp clip
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </>
  );

  return (
    <div
      className="fixed inset-0 z-[115] bg-black lg:bg-black/88 lg:backdrop-blur-md flex items-center justify-center lg:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Cinema Camera 9:16 Trực Tiếp"
    >
      <div className="w-full h-[100dvh] lg:h-[min(94vh,900px)] lg:max-w-[1220px] bg-black lg:bg-[#07090E] lg:border lg:border-white/10 lg:rounded-2xl shadow-[0_28px_90px_rgba(0,0,0,0.92)] overflow-hidden flex flex-col">
        {/* MAIN STAGE: Full-Viewport True 9:16 Cinema Camera Layout */}
        <div className="relative flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 overflow-hidden">
          {/* LEFT STAGE: Expansive True 9:16 Viewfinder + Streamlined Pro Shutter Deck */}
          <div className="flex-1 min-h-0 lg:col-span-7 bg-black flex flex-col overflow-hidden lg:border-r lg:border-white/10">
            {/* TRUE 9:16 HARDWARE-ACCELERATED VIDEO VIEWPORT (Never squeezed by stacked bars!) */}
            <div className="flex-1 min-h-0 w-full flex items-center justify-center bg-black relative overflow-hidden lg:p-3">
              <div className="relative h-full max-h-full max-w-full aspect-[9/16] lg:rounded-2xl overflow-hidden bg-black lg:border lg:border-white/15 lg:shadow-[0_18px_60px_rgba(0,0,0,0.92)] flex items-center justify-center">
                {cameraStatus === 'error' && cameraError ? (
                  <div className="p-5 text-center space-y-3 max-w-xs z-20">
                    <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto">
                      <Camera className="w-5 h-5 text-rose-400" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-white">{cameraError.title}</h3>
                      <p className="text-xs text-slate-400 leading-relaxed">{cameraError.detail}</p>
                    </div>
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => void startCameraStream()}
                        className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Thử kết nối lại
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          teardownHardware();
                          onClose();
                          onFallbackUploadClick();
                        }}
                        className="w-full h-11 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <UploadCloud className="w-3.5 h-3.5" /> Tải video có sẵn
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Native Hardware-Decoded <video> Surface (Tap to focus, Double-tap flips Front/Back, Pinch/Wheel to Smart Zoom) */}
                    <video
                      ref={liveVideoRef}
                      autoPlay
                      muted
                      playsInline
                      onClick={handleViewfinderTapFocus}
                      onDoubleClick={handleFlipFrontBack}
                      onTouchStart={handleViewfinderTouchStart}
                      onTouchMove={handleViewfinderTouchMove}
                      onTouchEnd={handleViewfinderTouchEnd}
                      onWheel={handleViewfinderWheel}
                      className={`w-full h-full object-cover touch-manipulation transition-opacity duration-150 ${
                        isSwitchingLens ? 'opacity-45' : 'opacity-100'
                      }`}
                      style={{
                        transform: previewTransformCss,
                        filter: previewFilterCss === 'none' ? undefined : previewFilterCss,
                      }}
                    />

                    {/* Real-Time Computer Vision Transparent Tracking Overlay (1:1 exact 9:16 coordinates) */}
                    {cvEnabled && cameraStatus === 'ready' && (
                      <canvas
                        ref={cvOverlayCanvasRef}
                        className="absolute inset-0 w-full h-full pointer-events-none z-[5]"
                      />
                    )}

                    {/* Top-Rim 2px Live Scene Progress Hairline */}
                    {recordingState !== 'idle' && showDirectionGuide && (
                      <div className="absolute top-0 inset-x-0 h-[2px] z-[22] bg-white/15 pointer-events-none">
                        <div
                          className="h-full bg-amber-400 transition-[width] duration-300"
                          style={{ width: `${Math.round(activeShotProgress01 * 100)}%` }}
                        />
                      </div>
                    )}

                    {/* Focus Reticle */}
                    {focusReticle && (
                      <div
                        key={focusReticle.key}
                        className="absolute w-12 h-12 -ml-6 -mt-6 rounded-xl border-2 border-amber-400 pointer-events-none z-[12] transition-transform duration-150 scale-95"
                        style={{
                          left: `${Math.round(focusReticle.xPct * 100)}%`,
                          top: `${Math.round(focusReticle.yPct * 100)}%`,
                        }}
                      />
                    )}

                    {/* Connecting / Lens Switching State */}
                    {(cameraStatus === 'connecting' || isSwitchingLens) && (
                      <div className="absolute inset-0 z-[15] bg-black/50 flex flex-col items-center justify-center gap-2 text-xs text-slate-200 pointer-events-none px-4 text-center">
                        <Loader2 className="w-6 h-6 text-amber-400 animate-spin" />
                        <span>
                          {isSwitchingLens
                            ? `Đang chuyển sang ${activeLens === 'front' ? 'Camera Trước' : 'Camera Sau'}...`
                            : 'Đang khởi động ống kính 9:16...'}
                        </span>
                      </div>
                    )}

                    {/* Rule-of-Thirds Grid & Live Horizon Level */}
                    {showThirdsGrid && cameraStatus === 'ready' && (
                      <div className="absolute inset-0 pointer-events-none z-[6] flex items-center justify-center">
                        <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/20" />
                        <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/20" />
                        <div className="absolute top-1/3 left-0 right-0 h-px bg-white/20" />
                        <div className="absolute top-2/3 left-0 right-0 h-px bg-white/20" />
                        <div
                          ref={horizonLineRef}
                          className="w-24 h-0.5 rounded-full transition-transform duration-100"
                          style={{ backgroundColor: 'rgba(52, 211, 153, 0.85)' }}
                        />
                      </div>
                    )}

                    {/* TikTok / Reels 9:16 Safe-Zone Guide */}
                    {showSafeZoneGuide && cameraStatus === 'ready' && (
                      <div className="absolute inset-0 pointer-events-none z-[6]">
                        <div className="absolute top-[11%] left-2.5 right-12 bottom-[16%] border border-dashed border-amber-400/45 rounded-xl" />
                      </div>
                    )}

                    {/* Edge-Anchored Directional Motion Vectors (Zero center-frame obstruction!) */}
                    {showDirectionGuide && cameraStatus === 'ready' && (
                      <div className="absolute inset-0 pointer-events-none z-[7]">
                        {activeDirectionGuide.vector === 'pan-right' && (
                          <div className="absolute right-12 top-1/2 -translate-y-1/2 flex items-center gap-0.5 text-amber-400/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] animate-pulse">
                            <ChevronRight className="w-5 h-5" />
                            <ArrowRight className="w-5 h-5 -ml-2" />
                          </div>
                        )}
                        {activeDirectionGuide.vector === 'pan-left' && (
                          <div className="absolute left-2.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5 text-amber-400/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] animate-pulse">
                            <ArrowLeft className="w-5 h-5" />
                            <ChevronRight className="w-5 h-5 rotate-180 -ml-2" />
                          </div>
                        )}
                        {activeDirectionGuide.vector === 'tilt-up' && (
                          <div className="absolute top-24 left-1/2 -translate-x-1/2 flex flex-col items-center text-amber-400/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] animate-pulse">
                            <ArrowUp className="w-5 h-5" />
                          </div>
                        )}
                        {activeDirectionGuide.vector === 'tilt-down' && (
                          <div className="absolute bottom-20 left-1/2 -translate-x-1/2 flex flex-col items-center text-amber-400/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] animate-pulse">
                            <ArrowDown className="w-5 h-5" />
                          </div>
                        )}
                        {activeDirectionGuide.vector === 'push-in' && (
                          <div className="absolute inset-x-4 top-20 bottom-16 rounded-xl border border-amber-400/35 flex items-center justify-center">
                            <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-amber-400 rounded-tl" />
                            <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-amber-400 rounded-tr" />
                            <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-amber-400 rounded-bl" />
                            <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-amber-400 rounded-br" />
                          </div>
                        )}
                        {activeDirectionGuide.vector === 'pull-out' && (
                          <div className="absolute inset-x-2.5 top-16 bottom-12 rounded-xl border border-sky-400/35 flex items-center justify-center">
                            <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-sky-400 rounded-tl" />
                            <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-sky-400 rounded-tr" />
                            <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-sky-400 rounded-bl" />
                            <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-sky-400 rounded-br" />
                          </div>
                        )}
                        {activeDirectionGuide.vector === 'orbit' && (
                          <>
                            <div className="absolute left-2.5 top-1/2 -translate-y-1/2 text-emerald-300/85 drop-shadow">
                              <RotateCcw className="w-4 h-4" />
                            </div>
                            <div className="absolute right-12 top-1/2 -translate-y-1/2 text-emerald-300/85 drop-shadow">
                              <RefreshCw className="w-4 h-4" />
                            </div>
                          </>
                        )}
                        {activeDirectionGuide.vector === 'hold' && (
                          <div
                            ref={sweetSpotBracketRef}
                            data-steady="true"
                            className="group absolute top-[26%] bottom-[34%] inset-x-[16%] pointer-events-none"
                          >
                            <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-emerald-400/75 group-data-[steady=false]:border-amber-400/80 transition-colors duration-200 rounded-tl-md" />
                            <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-emerald-400/75 group-data-[steady=false]:border-amber-400/80 transition-colors duration-200 rounded-tr-md" />
                            <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-emerald-400/75 group-data-[steady=false]:border-amber-400/80 transition-colors duration-200 rounded-bl-md" />
                            <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-emerald-400/75 group-data-[steady=false]:border-amber-400/80 transition-colors duration-200 rounded-br-md" />
                          </div>
                        )}
                      </div>
                    )}

                    {/* LIVE CIVIC TRAFFIC TELEMETRY HUD PREVIEW (Matches burned-in Canvas stamp) */}
                    {civicHudEnabled && cameraStatus === 'ready' && (() => {
                      const ts = formatVietnamTimestamp(civicTelemetry.timestampMs);
                      const isIpApprox =
                        civicTelemetry.gpsQuality === 'IP_APPROX' ||
                        civicTelemetry.locationSource === 'ip-auto';
                      const isCached =
                        civicTelemetry.gpsQuality === 'CACHED' ||
                        civicTelemetry.locationSource === 'cached';
                      const acc = classifyGpsAccuracy(civicTelemetry.accuracyMeters, {
                        permissionDenied: civicTelemetry.gpsQuality === 'DENIED',
                        hasFix: civicTelemetry.lat !== null && civicTelemetry.lng !== null,
                        isIpApprox,
                        isCached,
                      });
                      const compactBadge = getCompactGpsBadgeText(civicTelemetry);
                      const heading = formatHeadingCardinal(civicTelemetry.headingDeg);
                      const addr = resolveDisplayAddress(civicTelemetry, civicCustomNote);
                      const coordStr = civicShowDms
                        ? formatCoordinatesDms(civicTelemetry.lat, civicTelemetry.lng)
                        : formatCoordinatesDecimal(civicTelemetry.lat, civicTelemetry.lng, 6);
                      const showNoteLine =
                        Boolean(civicCustomNote.trim()) &&
                        Boolean(civicTelemetry.address.trim()) &&
                        civicCustomNote.trim() !== civicTelemetry.address.trim();

                      const posClass =
                        civicStampPosition === 'top'
                          ? 'top-[calc(6.5rem+env(safe-area-inset-top,0px))] lg:top-[6.25rem]'
                          : 'bottom-2.5';
                      const widthClass =
                        civicStampStyle === 'evidence-corner' ? 'w-[76%] left-2.5' : 'inset-x-2.5';

                      if (civicStampStyle === 'minimal-strip') {
                        return (
                          <div
                            className={`absolute ${posClass} ${widthClass} z-[10] pointer-events-none rounded-lg bg-[#070A10]/74 backdrop-blur-sm border border-white/15 pl-2.5 pr-2 py-1 shadow-lg overflow-hidden`}
                          >
                            <div
                              className="absolute left-0 top-1.5 bottom-1.5 w-[3px]"
                              style={{ backgroundColor: acc.colorHex }}
                            />
                            <div className="flex items-center justify-between gap-1.5 font-mono tabular-nums text-[8px] sm:text-[9px] leading-tight whitespace-nowrap overflow-hidden">
                              <span className="font-bold text-amber-300 truncate">
                                {ts.dateVi} {ts.timeVi}
                                <span className="hidden sm:inline"> {ts.tzLabel}</span>
                              </span>
                              {compactBadge && (
                                <span className="font-bold shrink-0" style={{ color: acc.colorHex }}>
                                  {compactBadge}
                                </span>
                              )}
                            </div>
                            <p className="text-[9px] font-semibold text-slate-100 truncate mt-0.5 leading-tight">
                              {addr}
                            </p>
                          </div>
                        );
                      }

                      return (
                        <div
                          className={`absolute ${posClass} ${widthClass} z-[10] pointer-events-none rounded-xl bg-[#070A10]/78 backdrop-blur-sm border border-white/20 pl-2.5 pr-2 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.55)] overflow-hidden`}
                        >
                          <div
                            className="absolute left-0.5 top-2 bottom-2 w-[2.5px] rounded-full"
                            style={{ backgroundColor: isIpApprox ? '#38bdf8' : '#f59e0b' }}
                          />
                          <div className="flex items-center justify-between gap-1.5 text-[8.5px] leading-none whitespace-nowrap">
                            <span className="font-extrabold tracking-wide text-amber-400 flex items-center gap-1 shrink-0">
                              {recordingState === 'recording' && (
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block shrink-0" />
                              )}
                              {recordingState === 'recording' ? 'REC · TRẬT TỰ GT' : 'TRẬT TỰ GIAO THÔNG'}
                            </span>
                            <span
                              className="font-mono font-bold tabular-nums flex items-center gap-1 shrink-0"
                              style={{ color: acc.colorHex }}
                            >
                              <span className="inline-flex items-end gap-[1.5px] h-2">
                                {[1, 2, 3, 4].map((level) => (
                                  <span
                                    key={level}
                                    className="w-[1.8px] rounded-[0.5px]"
                                    style={{
                                      height: `${level * 22 + 12}%`,
                                      backgroundColor:
                                        level <= acc.bars ? acc.colorHex : 'rgba(255,255,255,0.22)',
                                    }}
                                  />
                                ))}
                              </span>
                              {compactBadge}
                            </span>
                          </div>

                          <div className="flex items-baseline gap-1.5 mt-1 pb-1 border-b border-white/10 font-mono tabular-nums whitespace-nowrap overflow-hidden">
                            <Clock className="w-2.5 h-2.5 text-amber-300 self-center shrink-0" />
                            <span className="text-[11.5px] font-extrabold text-white leading-none shrink-0">
                              {ts.timeVi}
                            </span>
                            <span className="text-[8px] font-semibold text-slate-300 leading-none truncate">
                              {ts.dateVi}
                              {civicStampStyle === 'evidence-corner' ? (
                                <span className="hidden sm:inline"> · {ts.tzLabel}</span>
                              ) : (
                                ` · ${ts.tzLabel}`
                              )}
                            </span>
                          </div>

                          <p className="mt-1 text-[9.5px] font-bold text-slate-50 leading-snug line-clamp-2">
                            {addr}
                          </p>

                          <p className="mt-0.5 font-mono tabular-nums text-[8.5px] font-semibold text-sky-300 leading-tight truncate">
                            GPS: {coordStr}
                          </p>

                          {(civicShowSpeedHeading || civicShowEvidenceCode) && (
                            <div className="mt-0.5 flex items-center justify-between gap-1 font-mono tabular-nums text-[7.5px] sm:text-[8px] leading-tight whitespace-nowrap overflow-hidden">
                              <span className="text-slate-300 shrink-0">
                                {civicShowSpeedHeading
                                  ? `${civicTelemetry.speedKmh !== null ? civicTelemetry.speedKmh.toFixed(1) : '0.0'} km/h`
                                  : ''}
                                {civicShowSpeedHeading && heading && (
                                  <span className={civicStampStyle === 'evidence-corner' ? 'hidden sm:inline' : ''}>
                                    {` · ${heading.label}`}
                                  </span>
                                )}
                              </span>
                              {civicShowEvidenceCode && (
                                <span className="text-amber-300/95 truncate">{ts.evidenceCode}</span>
                              )}
                            </div>
                          )}

                          {showNoteLine && (
                            <p className="mt-0.5 text-[8px] font-semibold text-amber-200 truncate leading-tight">
                              Ghi chú: {civicCustomNote.trim()}
                            </p>
                          )}
                        </div>
                      );
                    })()}

                    {/* Transient Smart Highlight Event Alert */}
                    {activeHighlightAlert && cameraStatus === 'ready' && (
                      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-[16] pointer-events-none max-w-[90%]">
                        <div
                          className={`flex items-center gap-1.5 px-3 py-1 rounded-full backdrop-blur-md border text-[10.5px] font-bold shadow-lg whitespace-nowrap ${
                            activeHighlightAlert.mode === 'saved'
                              ? 'bg-emerald-950/88 border-emerald-400/55 text-emerald-200'
                              : activeHighlightAlert.severity === 'high'
                              ? 'bg-rose-950/88 border-rose-400/60 text-rose-200'
                              : 'bg-amber-950/88 border-amber-400/55 text-amber-200'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              activeHighlightAlert.mode === 'saved'
                                ? 'bg-emerald-400'
                                : 'bg-rose-400 animate-ping'
                            }`}
                          />
                          <span>
                            {activeHighlightAlert.mode === 'saved'
                              ? 'Đã lưu clip'
                              : 'Đang bắt clip'}{' '}
                            · {activeHighlightAlert.labelVi}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Transient Precision Focal Zoom HUD */}
                    {(zoomHudVisible || isGlidingZoom) && cameraStatus === 'ready' && (
                      <div
                        className={`absolute ${
                          civicHudEnabled && civicStampPosition === 'bottom'
                            ? 'bottom-[120px]'
                            : activeHighlightAlert
                            ? 'bottom-12'
                            : 'bottom-3'
                        } left-1/2 -translate-x-1/2 z-[16] pointer-events-none px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-md border border-amber-400/40 shadow-lg`}
                      >
                        <span
                          ref={zoomHudReadoutRef}
                          className="text-[11px] font-mono font-bold tabular-nums text-amber-300 whitespace-nowrap"
                        >
                          {digitalZoom.toFixed(1)}× · {activeZoomZone.labelVi}
                        </span>
                      </div>
                    )}

                    {/* Interactive Locked Vehicle & License Plate Magnifier PIP Card */}
                    {lockedPlateInfo && cameraStatus === 'ready' && (
                      <div className="absolute left-2.5 bottom-3 z-[20] max-w-[235px] sm:max-w-[260px] rounded-2xl bg-[#070a10]/92 backdrop-blur-md border border-amber-400/55 shadow-2xl p-2 text-white">
                        <div className="flex items-center justify-between gap-1.5 mb-1.5">
                          <div className="flex items-center gap-1 min-w-0">
                            <Lock className="w-3 h-3 text-amber-400 shrink-0" />
                            <span className="text-[10px] font-bold text-amber-300 truncate">
                              {lockedPlateInfo.vehicleLabel}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              clearLockedVehicle();
                            }}
                            aria-label="Bỏ khóa xe"
                            className="p-0.5 rounded-md hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                          >
                            <Unlock className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Pro Radar Speedometer Strip */}
                        {cvSpeedEnabled && (
                          <div
                            className={`rounded-xl px-2.5 py-2 mb-1.5 border ${
                              lockedPlateInfo.isSpeeding
                                ? 'bg-rose-950/75 border-rose-400/55'
                                : lockedPlateInfo.cameraShaking
                                ? 'bg-slate-900/80 border-amber-400/35'
                                : 'bg-emerald-950/55 border-emerald-400/40'
                            }`}
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <div className="flex items-baseline gap-1 min-w-0">
                                <span
                                  className={`font-mono tabular-nums text-[22px] leading-none font-black ${
                                    lockedPlateInfo.isSpeeding
                                      ? 'text-rose-300'
                                      : lockedPlateInfo.speedKmh !== null
                                      ? 'text-emerald-300'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {lockedPlateInfo.cameraShaking
                                    ? '—'
                                    : lockedPlateInfo.speedKmh !== null
                                    ? Math.round(lockedPlateInfo.speedKmh)
                                    : '—'}
                                </span>
                                <span className="text-[10px] font-bold text-slate-300">km/h</span>
                                {lockedPlateInfo.speedErrorMarginKmh !== null &&
                                  lockedPlateInfo.speedKmh !== null &&
                                  !lockedPlateInfo.cameraShaking && (
                                    <span className="text-[9px] font-mono text-slate-400">
                                      ±{lockedPlateInfo.speedErrorMarginKmh}
                                    </span>
                                  )}
                              </div>
                              <span
                                className={`text-[8.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded border whitespace-nowrap shrink-0 ${
                                  lockedPlateInfo.cameraShaking
                                    ? 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                                    : lockedPlateInfo.isSpeeding
                                    ? 'bg-rose-500/30 border-rose-400/60 text-rose-100'
                                    : lockedPlateInfo.speedSource === 'dual-line'
                                    ? 'bg-emerald-500/25 border-emerald-400/55 text-emerald-200'
                                    : 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                                }`}
                              >
                                {lockedPlateInfo.cameraShaking
                                  ? 'Rung máy'
                                  : lockedPlateInfo.isSpeeding
                                  ? `Vượt ${cvSpeedLimitKmh}`
                                  : lockedPlateInfo.speedSource === 'dual-line'
                                  ? 'A–B chuẩn'
                                  : 'Đang đo'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 mt-1 text-[9px] font-mono tabular-nums text-slate-300">
                              <span>
                                {lockedPlateInfo.distanceMeters !== null
                                  ? `~${lockedPlateInfo.distanceMeters.toFixed(1)}m`
                                  : 'Khoảng cách —'}
                              </span>
                              <span>
                                Đỉnh:{' '}
                                <strong className="text-white">
                                  {lockedPlateInfo.speedPeakKmh !== null
                                    ? Math.round(lockedPlateInfo.speedPeakKmh)
                                    : '—'}
                                </strong>
                              </span>
                              <span>
                                TB:{' '}
                                <strong className="text-white">
                                  {lockedPlateInfo.speedAvgKmh !== null
                                    ? Math.round(lockedPlateInfo.speedAvgKmh)
                                    : '—'}
                                </strong>
                              </span>
                              {lockedPlateInfo.speedConfidence > 0 && (
                                <span
                                  className={
                                    lockedPlateInfo.speedConfidence >= 85
                                      ? 'text-emerald-300'
                                      : 'text-amber-300'
                                  }
                                >
                                  {lockedPlateInfo.speedConfidence}%
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          {lockedPlateInfo.cropDataUrl && (
                            <img
                              src={lockedPlateInfo.cropDataUrl}
                              alt="Vùng biển số xe đã khóa"
                              className="w-20 h-11 rounded-lg object-cover border border-amber-400/40 bg-black shrink-0"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            {lockedPlateInfo.plateText ? (
                              <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-slate-950 font-mono text-[12px] font-black tracking-tight border border-slate-900">
                                {lockedPlateInfo.plateText}
                              </div>
                            ) : (
                              <div className="flex items-center gap-1 text-[10px] font-semibold text-amber-200">
                                {lockedPlateInfo.status === 'scanning' ? (
                                  <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                                ) : lockedPlateInfo.status === 'offline' ? (
                                  <WifiOff className="w-3 h-3 text-amber-400 shrink-0" />
                                ) : null}
                                <span className="truncate">
                                  {lockedPlateInfo.status === 'scanning'
                                    ? 'Đang đọc biển...'
                                    : lockedPlateInfo.status === 'offline'
                                    ? 'Đã khóa (offline)'
                                    : 'Chưa rõ chữ số'}
                                </span>
                              </div>
                            )}
                            <p className="text-[9px] text-slate-400 mt-0.5 leading-tight line-clamp-2">
                              {lockedPlateInfo.plateText
                                ? `Biển rõ ${lockedPlateInfo.confidence}%`
                                : lockedPlateInfo.noteVi}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 mt-1.5 pt-1.5 border-t border-white/10">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              cvTrackerRef.current.rearmTrackSpeed(lockedPlateInfo.trackId);
                              const vEl = liveVideoRef.current;
                              const activeTr = cvActiveTracksRef.current.find(
                                (t) => t.id === lockedPlateInfo.trackId
                              );
                              let cropUrl = lockedPlateInfo.cropDataUrl;
                              if (vEl && activeTr) {
                                const fresh = captureEnhancedPlateCrop(vEl, activeTr);
                                if (fresh) {
                                  cropUrl = fresh.dataUrl;
                                  bestPlateSharpnessRef.current = fresh.sharpness;
                                  setLockedPlateInfo((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          cropDataUrl: fresh.dataUrl,
                                          sharpness: fresh.sharpness,
                                          speedKmh: null,
                                          speedAvgKmh: null,
                                          speedSource: null,
                                          speedErrorMarginKmh: null,
                                          speedConfidence: 0,
                                        }
                                      : prev
                                  );
                                }
                              }
                              if (cropUrl) {
                                void requestPlateOcr(cropUrl, lockedPlateInfo.trackId, lockedPlateInfo.vehicleLabel);
                              }
                            }}
                            disabled={lockedPlateInfo.status === 'scanning'}
                            className="flex-1 px-1.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-[10px] font-bold text-amber-200 flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw className={`w-2.5 h-2.5 ${lockedPlateInfo.status === 'scanning' ? 'animate-spin' : ''}`} />
                            Đo lại
                          </button>
                          {(lockedPlateInfo.plateText || lockedPlateInfo.speedKmh !== null) && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const parts = [lockedPlateInfo.vehicleLabel];
                                if (lockedPlateInfo.speedKmh !== null) {
                                  const srcTxt =
                                    lockedPlateInfo.speedSource === 'dual-line' ? 'A-B' : 'quang học';
                                  const marginTxt =
                                    lockedPlateInfo.speedErrorMarginKmh !== null
                                      ? ` ±${lockedPlateInfo.speedErrorMarginKmh}`
                                      : '';
                                  parts.push(
                                    `${Math.round(lockedPlateInfo.speedKmh)} km/h (${srcTxt}${marginTxt})`
                                  );
                                }
                                if (lockedPlateInfo.plateText) {
                                  parts.push(`Biển ${lockedPlateInfo.plateText}`);
                                }
                                void navigator.clipboard?.writeText(parts.join(' · ')).then(() => {
                                  setLockedPlateInfo((prev) => (prev ? { ...prev, copied: true } : prev));
                                  setTimeout(() => {
                                    setLockedPlateInfo((prev) => (prev ? { ...prev, copied: false } : prev));
                                  }, 1600);
                                });
                              }}
                              className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-[10px] font-bold text-emerald-200 flex items-center gap-1 cursor-pointer"
                            >
                              {lockedPlateInfo.copied ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
                              {lockedPlateInfo.copied ? 'Đã chép' : 'Chép'}
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Countdown Overlay */}
                    {countdownRemaining > 0 && (
                      <div className="absolute inset-0 z-[26] flex items-center justify-center pointer-events-none">
                        <span className="text-7xl font-black font-mono tabular-nums text-amber-400 drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)]">
                          {countdownRemaining}
                        </span>
                      </div>
                    )}

                    {/* FLOATING BOTTOM-ANCHORED CONTROL DRAWER (CV / GPS / Color LUT — Never shrinks 9:16 video!) */}
                    {(showCvSettings || showCivicSettings || showColorTuning) && (
                      <div className="absolute inset-x-2 bottom-2 z-[25] max-h-[62%] overflow-hidden rounded-2xl bg-[#0B0F18]/94 backdrop-blur-xl border border-white/15 shadow-[0_14px_44px_rgba(0,0,0,0.9)] flex flex-col">
                        <div className="px-3 py-2 bg-[#0B0F18]/98 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
                          <span className="text-[11px] font-bold text-white flex items-center gap-1.5">
                            {showCvSettings ? (
                              <>
                                <Cpu className="w-3.5 h-3.5 text-sky-400" />
                                Tùy chỉnh Vision AI
                              </>
                            ) : showCivicSettings ? (
                              <>
                                <MapPin className="w-3.5 h-3.5 text-amber-400" />
                                GPS & Nhãn bằng chứng
                              </>
                            ) : (
                              <>
                                <Sliders className="w-3.5 h-3.5 text-amber-400" />
                                Ánh sáng & Tông màu
                              </>
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={closeAllOverlayDrawers}
                            className="w-7 h-7 rounded-lg bg-white/8 hover:bg-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                            aria-label="Đóng bảng tùy chỉnh"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex-1 min-h-0 overflow-y-auto scroll-area-touch p-2.5 pb-4 space-y-2 text-[10.5px]">
                          {showCvSettings && (
                            <>
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1">
                                  {(['ultra', 'balanced', 'turbo'] as CvModelTier[]).map((tier) => (
                                    <button
                                      key={tier}
                                      type="button"
                                      onClick={() => setCvModelTier(tier)}
                                      className={`px-2 py-1 rounded-md border font-semibold cursor-pointer whitespace-nowrap ${
                                        cvModelTier === tier
                                          ? 'bg-amber-500 text-black border-amber-400'
                                          : 'bg-white/5 text-slate-300 border-white/10 hover:text-white'
                                      }`}
                                      title={`${CV_MODEL_SPECS[tier].labelVi} (${CV_MODEL_SPECS[tier].sizeMb})`}
                                    >
                                      {CV_MODEL_SPECS[tier].shortVi}
                                    </button>
                                  ))}
                                </div>
                                <div className="flex items-center gap-1">
                                  {(
                                    [
                                      [0.24, 'Nhạy'],
                                      [0.36, 'Chuẩn'],
                                      [0.5, 'Chặt'],
                                    ] as Array<[number, string]>
                                  ).map(([thr, label]) => (
                                    <button
                                      key={thr}
                                      type="button"
                                      onClick={() => setCvScoreThreshold(thr)}
                                      className={`px-1.5 py-1 rounded-md border font-semibold cursor-pointer whitespace-nowrap ${
                                        Math.abs(cvScoreThreshold - thr) < 0.02
                                          ? 'bg-sky-500 text-black border-sky-400'
                                          : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                                      }`}
                                      title={`Ngưỡng tin cậy ${Math.round(thr * 100)}%`}
                                    >
                                      {label}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="flex items-center gap-1 overflow-x-auto scrollbar-none flex-nowrap">
                                {(
                                  [
                                    ['all', 'Tất cả'],
                                    ['traffic', 'Giao thông'],
                                    ['product', 'Vật thể'],
                                  ] as Array<[CvFilterMode, string]>
                                ).map(([mode, label]) => (
                                  <button
                                    key={mode}
                                    type="button"
                                    onClick={() => setCvFilterMode(mode)}
                                    className={`px-2 py-1 rounded-md border font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                                      cvFilterMode === mode
                                        ? 'bg-sky-500 text-black border-sky-400'
                                        : 'bg-white/5 text-slate-300 border-white/10 hover:text-white'
                                    }`}
                                  >
                                    {label}
                                  </button>
                                ))}
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setCvShowTrails((v) => !v)}
                                  className={`px-2 py-1 rounded-md border font-semibold cursor-pointer whitespace-nowrap ${
                                    cvShowTrails
                                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                                      : 'bg-white/5 border-white/10 text-slate-400'
                                  }`}
                                >
                                  Vệt
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCvShowTripwire((v) => !v)}
                                  className={`px-2 py-1 rounded-md border font-semibold cursor-pointer whitespace-nowrap ${
                                    cvShowTripwire
                                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                                      : 'bg-white/5 border-white/10 text-slate-400'
                                  }`}
                                  title="Hiện vạch đếm lưu lượng xe & người qua khung hình"
                                >
                                  Vạch đếm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCvSpeedEnabled((v) => !v)}
                                  className={`px-2 py-1 rounded-md border font-semibold cursor-pointer whitespace-nowrap ${
                                    cvSpeedEnabled
                                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                                      : 'bg-white/5 border-white/10 text-slate-400'
                                  }`}
                                  title="Tự động đo vận tốc phương tiện bằng AI (tự hiệu chuẩn tỉ lệ)"
                                >
                                  Tốc độ
                                </button>
                                {cvSpeedEnabled && (
                                  <div className="w-full pt-1.5 mt-1 border-t border-white/10 space-y-1.5">
                                    <div className="flex items-center justify-between gap-1.5">
                                      <span className="text-[9.5px] text-slate-400 font-semibold shrink-0">
                                        Giới hạn:
                                      </span>
                                      <div className="flex items-center gap-1 overflow-x-auto scrollbar-none flex-nowrap">
                                        {CV_SPEED_LIMIT_PRESETS.map((lim) => (
                                          <button
                                            key={lim}
                                            type="button"
                                            onClick={() => setCvSpeedLimitKmh(lim)}
                                            className={`px-1.5 py-0.5 rounded border font-mono text-[9.5px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                                              cvSpeedLimitKmh === lim
                                                ? 'bg-rose-500 text-white border-rose-400'
                                                : 'bg-white/5 text-slate-300 border-white/10 hover:text-white'
                                            }`}
                                          >
                                            {lim}
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                    <div className="flex items-center justify-between gap-1.5">
                                      <span className="text-[9.5px] text-slate-400 font-semibold shrink-0">
                                        Vạch A–B:
                                      </span>
                                      <div className="flex items-center gap-1 overflow-x-auto scrollbar-none flex-nowrap">
                                        <button
                                          type="button"
                                          onClick={() => setCvSpeedZonePreset('auto')}
                                          className={`px-1.5 py-0.5 rounded border text-[9.5px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                                            cvSpeedZonePreset === 'auto'
                                              ? 'bg-emerald-500 text-black border-emerald-400'
                                              : 'bg-white/5 text-slate-300 border-white/10 hover:text-white'
                                          }`}
                                        >
                                          Tự động
                                        </button>
                                        {CV_SPEED_ZONE_METERS_PRESETS.map((m) => (
                                          <button
                                            key={m}
                                            type="button"
                                            onClick={() => setCvSpeedZonePreset(m)}
                                            className={`px-1.5 py-0.5 rounded border font-mono text-[9.5px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                                              cvSpeedZonePreset === m
                                                ? 'bg-emerald-500 text-black border-emerald-400'
                                                : 'bg-white/5 text-slate-300 border-white/10 hover:text-white'
                                            }`}
                                          >
                                            {m}m
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                    <p className="text-[9px] text-slate-400 leading-tight">
                                      Mẹo: Cố định máy & chọn đúng khoảng cách thực tế A–B để sai số chỉ ±2–3 km/h. Chạm vào xe trên màn hình để khóa đo tốc độ.
                                    </p>
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setAutoHighlightEnabled((v) => !v)}
                                  className={`px-2 py-1 rounded-md border font-semibold cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                                    autoHighlightEnabled
                                      ? highlightState === 'capturing'
                                        ? 'bg-rose-500/25 border-rose-400/70 text-rose-200'
                                        : 'bg-rose-500/15 border-rose-400/45 text-rose-300'
                                      : 'bg-white/5 border-white/10 text-slate-400'
                                  }`}
                                  title="Tự động lưu đệm và bắt clip 5–12s trước/sau khi phát hiện vượt tốc độ, nguy cơ va chạm hoặc đi ngược chiều"
                                >
                                  {autoHighlightEnabled && (
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${
                                        highlightState === 'capturing'
                                          ? 'bg-rose-400 animate-ping'
                                          : 'bg-rose-400 animate-pulse'
                                      }`}
                                    />
                                  )}
                                  Bắt clip{highlightSavedCount > 0 ? ` (${highlightSavedCount})` : ''}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCvBurnIntoRecording((v) => !v)}
                                  className={`px-2 py-1 rounded-md border font-semibold cursor-pointer whitespace-nowrap ${
                                    cvBurnIntoRecording
                                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                                      : 'bg-white/5 border-white/10 text-slate-400'
                                  }`}
                                >
                                  Ghi video
                                </button>
                              </div>

                              {cvShowTripwire && (
                                <p className="text-[10px] font-mono tabular-nums text-sky-300 pt-1 border-t border-white/10">
                                  Qua vạch đếm: ↓{cvTelemetry.counts.lineCrossForward} · ↑{cvTelemetry.counts.lineCrossReverse} · Tổng: {cvTelemetry.counts.total}
                                </p>
                              )}

                              <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-2">
                                <span className="text-[10px] text-slate-300 flex items-center gap-1.5 min-w-0">
                                  <HardDrive
                                    className={`w-3.5 h-3.5 shrink-0 ${
                                      offlineCvStatus?.readyOffline ? 'text-emerald-400' : 'text-amber-400'
                                    }`}
                                  />
                                  <span className="truncate">
                                    {cvCacheProgress
                                      ? `${cvCacheProgress.label} (${cvCacheProgress.pct}%)`
                                      : offlineCvStatus?.readyOffline
                                        ? `AI ${CV_MODEL_SPECS[cvModelTier].shortVi} sẵn sàng offline`
                                        : `Lưu gói ${CV_MODEL_SPECS[cvModelTier].shortVi} (${CV_MODEL_SPECS[cvModelTier].sizeMb})`}
                                  </span>
                                </span>
                                {!offlineCvStatus?.readyOffline && (
                                  <button
                                    type="button"
                                    disabled={isCachingCvPack || !isOnline}
                                    onClick={() => void handlePrecacheOfflineCvPack()}
                                    className="px-2 py-1 rounded-md bg-amber-500 hover:bg-amber-400 disabled:bg-white/10 disabled:text-slate-400 text-black text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0"
                                  >
                                    {isCachingCvPack ? 'Đang tải...' : isOnline ? 'Tải offline' : 'Cần mạng'}
                                  </button>
                                )}
                              </div>
                              {cvCacheError && (
                                <p className="text-[9.5px] text-rose-300 leading-snug">{cvCacheError}</p>
                              )}
                            </>
                          )}

                          {showCivicSettings && (
                            <>
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1">
                                  {(
                                    [
                                      ['dashcam-bar', 'Dashcam'],
                                      ['evidence-corner', 'Góc'],
                                      ['minimal-strip', 'Tối giản'],
                                    ] as Array<[CivicStampStyle, string]>
                                  ).map(([id, label]) => (
                                    <button
                                      key={id}
                                      type="button"
                                      onClick={() => setCivicStampStyle(id)}
                                      className={`px-2 py-1 rounded-md border text-[10px] font-semibold cursor-pointer whitespace-nowrap ${
                                        civicStampStyle === id
                                          ? 'bg-amber-500 text-black border-amber-400'
                                          : 'bg-white/5 text-slate-300 border-white/10 hover:text-white'
                                      }`}
                                    >
                                      {label}
                                    </button>
                                  ))}
                                </div>
                                <div className="flex items-center gap-1">
                                  {(
                                    [
                                      ['bottom', 'Dưới'],
                                      ['top', 'Trên'],
                                    ] as Array<[CivicStampPosition, string]>
                                  ).map(([pos, label]) => (
                                    <button
                                      key={pos}
                                      type="button"
                                      onClick={() => setCivicStampPosition(pos)}
                                      className={`px-2 py-1 rounded-md border text-[10px] font-semibold cursor-pointer ${
                                        civicStampPosition === pos
                                          ? 'bg-sky-500 text-black border-sky-400'
                                          : 'bg-white/5 text-slate-300 border-white/10 hover:text-white'
                                      }`}
                                    >
                                      {label}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                <button
                                  type="button"
                                  onClick={() => setCivicShowDms((v) => !v)}
                                  className={`px-2 py-1 rounded border cursor-pointer ${
                                    civicShowDms
                                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                                      : 'bg-white/5 border-white/10 text-slate-400'
                                  }`}
                                >
                                  {civicShowDms ? 'Tọa độ DMS' : 'Thập phân'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCivicShowSpeedHeading((v) => !v)}
                                  className={`px-2 py-1 rounded border cursor-pointer ${
                                    civicShowSpeedHeading
                                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                                      : 'bg-white/5 border-white/10 text-slate-400'
                                  }`}
                                >
                                  Tốc độ & Hướng
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCivicShowEvidenceCode((v) => !v)}
                                  className={`px-2 py-1 rounded border cursor-pointer ${
                                    civicShowEvidenceCode
                                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                                      : 'bg-white/5 border-white/10 text-slate-400'
                                  }`}
                                >
                                  Mã biên bản
                                </button>
                                <button
                                  type="button"
                                  onClick={refreshCivicGpsFix}
                                  className="px-2 py-1 rounded bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 flex items-center gap-1 cursor-pointer ml-auto"
                                  title="Làm mới định vị GPS & tra cứu địa chỉ"
                                >
                                  <RefreshCw className={`w-3 h-3 ${civicTelemetry.isResolvingAddress ? 'animate-spin' : ''}`} />
                                  <span>Định vị lại</span>
                                </button>
                              </div>

                              {civicTelemetry.nearbyCandidates.length > 0 && (
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                                    <span>Tuyến đường / giao lộ gần nhất:</span>
                                    {civicTelemetry.manualLockedAddress && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          bestGpsAccRef.current = null;
                                          setCivicTelemetry((prev) => ({
                                            ...prev,
                                            manualLockedAddress: false,
                                          }));
                                          refreshCivicGpsFix();
                                        }}
                                        className="text-sky-300 hover:text-sky-200 font-semibold cursor-pointer"
                                      >
                                        Mở khóa tự động
                                      </button>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap gap-1">
                                    {civicTelemetry.nearbyCandidates.map((cand) => {
                                      const isSelected = civicTelemetry.address === cand.formattedAddress;
                                      return (
                                        <button
                                          key={cand.id}
                                          type="button"
                                          onClick={() => {
                                            setCivicTelemetry((prev) => {
                                              if (prev.lat !== null && prev.lng !== null) {
                                                saveLastKnownCivicLocation({
                                                  lat: prev.lat,
                                                  lng: prev.lng,
                                                  accuracyMeters: prev.accuracyMeters,
                                                  address: cand.formattedAddress,
                                                  shortLocation: cand.shortLocation,
                                                });
                                              }
                                              return {
                                                ...prev,
                                                address: cand.formattedAddress,
                                                shortLocation: cand.shortLocation,
                                                manualLockedAddress: true,
                                                locationSource: 'manual',
                                              };
                                            });
                                          }}
                                          className={`px-2 py-1 rounded-md border text-[10px] cursor-pointer flex items-center gap-1 transition-colors ${
                                            isSelected
                                              ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 font-bold'
                                              : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                                          }`}
                                          title={cand.formattedAddress}
                                        >
                                          <span className="truncate max-w-[160px]">{cand.label}</span>
                                          <span className="font-mono tabular-nums text-[9px] text-amber-300/90 shrink-0">
                                            {cand.distanceMeters}m
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {/* Smart Vietnamese Address Search & GPS Coordinate Locator */}
                              <div className="relative space-y-1.5">
                                <div className="flex items-center gap-1.5">
                                  <div className="relative flex-1 min-w-0">
                                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                      type="text"
                                      value={addressQuery}
                                      onChange={(e) => handleAddressQueryChange(e.target.value)}
                                      onFocus={() => {
                                        if (addressResults.length > 0) setShowAddressDropdown(true);
                                      }}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          if (addressSearchDebounceRef.current) {
                                            clearTimeout(addressSearchDebounceRef.current);
                                          }
                                          void runSmartAddressSearch(addressQuery, true);
                                        } else if (e.key === 'Escape') {
                                          setShowAddressDropdown(false);
                                        }
                                      }}
                                      placeholder="Tìm số nhà, đường hoặc tọa độ..."
                                      className="w-full h-9 pl-8 pr-7 rounded-lg bg-black/60 border border-amber-500/35 text-[11px] text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                                    />
                                    {addressQuery && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAddressQuery('');
                                          setAddressResults([]);
                                          setShowAddressDropdown(false);
                                          setAddressSearchNote(null);
                                        }}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                                        aria-label="Xóa nội dung tìm kiếm"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (addressSearchDebounceRef.current) {
                                        clearTimeout(addressSearchDebounceRef.current);
                                      }
                                      void runSmartAddressSearch(addressQuery, true);
                                    }}
                                    disabled={isSearchingAddress || addressQuery.trim().length < 2}
                                    className="h-9 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-white/10 disabled:text-slate-500 text-black text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                                    title="Dò tìm & ghim chính xác địa chỉ này lên khung hình"
                                  >
                                    {isSearchingAddress ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <MapPin className="w-3.5 h-3.5" />
                                    )}
                                    <span>Ghim</span>
                                  </button>
                                </div>

                                {showAddressDropdown && addressResults.length > 0 && (
                                  <div className="rounded-lg bg-[#0A0F18] border border-amber-500/35 shadow-xl overflow-hidden divide-y divide-white/5 max-h-40 overflow-y-auto">
                                    {addressResults.map((item) => {
                                      const badgeLabel =
                                        item.source === 'coords'
                                          ? 'Tọa độ'
                                          : item.matchType === 'exact'
                                          ? 'Chính xác'
                                          : item.matchType === 'street'
                                          ? 'Đường'
                                          : 'Khu vực';
                                      const badgeClass =
                                        item.matchType === 'exact' || item.source === 'coords'
                                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                                          : item.matchType === 'street'
                                          ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
                                          : 'bg-amber-500/15 text-amber-300 border-amber-400/35';
                                      return (
                                        <button
                                          key={item.id}
                                          type="button"
                                          onClick={() => void applySearchedAddress(item)}
                                          className="w-full px-2.5 py-2 text-left hover:bg-white/10 transition-colors cursor-pointer flex items-start gap-2"
                                        >
                                          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                                          <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-1.5">
                                              <span className="text-[11px] font-bold text-white truncate">
                                                {item.label}
                                              </span>
                                              <span
                                                className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold shrink-0 ${badgeClass}`}
                                              >
                                                {badgeLabel}
                                              </span>
                                            </div>
                                            <p className="text-[10px] text-slate-300 truncate mt-0.5">
                                              {item.formattedAddress}
                                            </p>
                                            <p className="font-mono tabular-nums text-[9px] text-sky-300/85 mt-0.5">
                                              {item.lat.toFixed(6)}, {item.lng.toFixed(6)}
                                              {typeof item.distanceMeters === 'number'
                                                ? ` · ${
                                                    item.distanceMeters >= 1000
                                                      ? `${(item.distanceMeters / 1000).toFixed(1)}km`
                                                      : `${item.distanceMeters}m`
                                                  }`
                                                : ''}
                                            </p>
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}

                                {(addressSearchNote || (civicTelemetry.manualLockedAddress && civicTelemetry.nearbyCandidates.length === 0)) && (
                                  <div className="flex items-center justify-between gap-2 text-[10px] leading-snug">
                                    <span className="text-emerald-300/95 truncate">
                                      {addressSearchNote || 'Đang ghim địa chỉ thủ công.'}
                                    </span>
                                    {civicTelemetry.manualLockedAddress && civicTelemetry.nearbyCandidates.length === 0 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          bestGpsAccRef.current = null;
                                          setAddressSearchNote(null);
                                          setCivicTelemetry((prev) => ({
                                            ...prev,
                                            manualLockedAddress: false,
                                          }));
                                          refreshCivicGpsFix();
                                        }}
                                        className="text-sky-300 hover:text-sky-200 font-semibold cursor-pointer shrink-0 whitespace-nowrap"
                                      >
                                        Mở khóa tự động
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>

                              {(civicTelemetry.locationSource === 'ip-auto' ||
                                civicTelemetry.locationSource === 'cached' ||
                                civicTelemetry.errorMessage) && (
                                <p className="text-[10px] text-sky-300/90 leading-snug">
                                  {civicTelemetry.errorMessage ||
                                    'Đang tự định vị qua Wi-Fi/IP. Gõ địa chỉ trên hoặc ra ngoài trời để khóa GPS ±5m.'}
                                </p>
                              )}
                            </>
                          )}

                          {showColorTuning && (
                            <>
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = !autoExposureEnabled;
                                    setAutoExposureEnabled(next);
                                    if (next) {
                                      setActiveLookPreset('natural');
                                      const corr = computeAutoExposureCorrection(luminanceTelemetry);
                                      setBrightnessPct(corr.brightnessPct);
                                      setContrastPct(corr.contrastPct);
                                      setWarmthPct(corr.warmthPct);
                                      setAutoExposureHint(corr.reasonVi);
                                    }
                                  }}
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap truncate ${
                                    autoExposureEnabled
                                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                                      : 'bg-white/5 border-white/15 text-slate-300'
                                  }`}
                                >
                                  <SunMedium className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">
                                    {autoExposureEnabled ? `Tự động: ${autoExposureHint}` : 'Tự động sáng: Tắt'}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setAutoExposureEnabled(false);
                                    setActiveLookPreset('natural');
                                    setBrightnessPct(100);
                                    setContrastPct(100);
                                    setWarmthPct(0);
                                    handleZoomChange(1);
                                  }}
                                  className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] text-slate-300 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  <RotateCcw className="w-3 h-3" /> Gốc
                                </button>
                              </div>

                              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                                {CINEMA_LOOK_PRESETS.map((preset) => (
                                  <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() => {
                                      setAutoExposureEnabled(false);
                                      setActiveLookPreset(preset.id);
                                      const cfg = getCinemaLookPreset(preset.id);
                                      setBrightnessPct(cfg.brightnessPct);
                                      setContrastPct(cfg.contrastPct);
                                      setWarmthPct(cfg.warmthPct);
                                    }}
                                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                                      activeLookPreset === preset.id && !autoExposureEnabled
                                        ? 'bg-amber-500 text-black border-amber-400 font-bold'
                                        : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                                    }`}
                                  >
                                    {preset.label}
                                  </button>
                                ))}
                              </div>

                              <div className="grid grid-cols-3 gap-2.5 pt-0.5">
                                <label className="space-y-1">
                                  <div className="flex justify-between text-slate-300 text-[10px]">
                                    <span>Sáng</span>
                                    <span className="font-mono tabular-nums text-amber-400">{brightnessPct}%</span>
                                  </div>
                                  <input
                                    type="range"
                                    min={75}
                                    max={140}
                                    value={brightnessPct}
                                    onChange={(e) => {
                                      setAutoExposureEnabled(false);
                                      setBrightnessPct(Number(e.target.value));
                                    }}
                                    className="w-full accent-amber-500"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <div className="flex justify-between text-slate-300 text-[10px]">
                                    <span>Tương phản</span>
                                    <span className="font-mono tabular-nums text-amber-400">{contrastPct}%</span>
                                  </div>
                                  <input
                                    type="range"
                                    min={85}
                                    max={135}
                                    value={contrastPct}
                                    onChange={(e) => {
                                      setAutoExposureEnabled(false);
                                      setContrastPct(Number(e.target.value));
                                    }}
                                    className="w-full accent-amber-500"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <div className="flex justify-between text-slate-300 text-[10px]">
                                    <span>Ấm màu</span>
                                    <span className="font-mono tabular-nums text-amber-400">+{warmthPct}%</span>
                                  </div>
                                  <input
                                    type="range"
                                    min={0}
                                    max={24}
                                    value={warmthPct}
                                    onChange={(e) => {
                                      setAutoExposureEnabled(false);
                                      setWarmthPct(Number(e.target.value));
                                    }}
                                    className="w-full accent-amber-500"
                                  />
                                </label>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* OVERLAID TOP CINEMA SCRIM BAR (Always visible, 0px stolen from 9:16 height!) */}
                <div
                  className={`absolute top-0 inset-x-0 bg-gradient-to-b from-black/78 via-black/32 to-transparent safe-top pt-2 pb-5 px-2.5 flex items-center justify-between gap-2 pointer-events-none ${
                    isModeMenuOpen ? 'z-[40]' : 'z-[20]'
                  }`}
                >
                  <div className="pointer-events-auto flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        switchEpochRef.current += 1;
                        isSwitchingLockRef.current = false;
                        setIsSwitchingLens(false);
                        teardownHardware();
                        onClose();
                      }}
                      className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 active:scale-95 backdrop-blur-md border border-white/15 flex items-center justify-center text-white cursor-pointer shrink-0 transition-all"
                      aria-label="Đóng Cinema Camera Studio"
                    >
                      <X className="w-4 h-4" />
                    </button>

                    {recordingState !== 'idle' ? (
                      <div className="px-2.5 py-1 rounded-full bg-rose-600/90 backdrop-blur-md border border-rose-400/50 flex items-center gap-1.5 text-[11px] whitespace-nowrap shadow-md">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            recordingState === 'recording' ? 'bg-white' : 'bg-amber-300'
                          }`}
                        />
                        <span className="font-mono font-bold tabular-nums text-white">
                          {formatRecordingClock(recordingElapsedSec)}
                        </span>
                      </div>
                    ) : (
                      <div className="relative min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            closeAllOverlayDrawers();
                            setIsModeMenuOpen((v) => !v);
                          }}
                          className={`h-9 pl-2.5 pr-2 rounded-full backdrop-blur-md border flex items-center gap-1.5 text-[11px] font-bold text-white cursor-pointer active:scale-95 transition-all max-w-[186px] sm:max-w-[230px] shadow-md ${
                            isModeMenuOpen
                              ? 'bg-[#121726]/95 border-amber-400/60'
                              : 'bg-black/52 hover:bg-black/75 border-white/18'
                          }`}
                          aria-haspopup="listbox"
                          aria-expanded={isModeMenuOpen}
                          aria-label="Chọn chế độ quay"
                          title="Chạm để đổi nhanh chế độ quay 9:16"
                        >
                          <activeModeOption.Icon
                            className={`w-3.5 h-3.5 shrink-0 ${activeModeOption.iconClass}`}
                          />
                          <span className="truncate leading-none">
                            {activeModeOption.label}
                          </span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-slate-300 shrink-0 transition-transform duration-200 ${
                              isModeMenuOpen ? 'rotate-180 text-amber-400' : ''
                            }`}
                          />
                        </button>

                        {isModeMenuOpen && (
                          <>
                            <div
                              className="fixed inset-0 z-[34]"
                              onClick={() => setIsModeMenuOpen(false)}
                              aria-hidden="true"
                            />
                            <div
                              role="listbox"
                              aria-label="Danh sách chế độ quay"
                              className="absolute left-0 top-[calc(100%+8px)] z-[35] w-[262px] max-w-[calc(100vw-24px)] rounded-2xl bg-[#0B0F18]/96 backdrop-blur-xl border border-white/15 shadow-[0_18px_50px_rgba(0,0,0,0.92)] overflow-hidden"
                            >
                              <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between">
                                <span className="text-[11px] font-bold text-white">
                                  Chế độ quay
                                </span>
                                <span className="text-[10px] font-mono tabular-nums text-amber-400 font-bold">
                                  9:16
                                </span>
                              </div>
                              <div className="p-1.5 space-y-1 max-h-[60dvh] overflow-y-auto scroll-area-touch">
                                {CAMERA_MODE_OPTIONS.map((opt) => {
                                  const isSelected = opt.id === reviewType;
                                  const ModeIcon = opt.Icon;
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      role="option"
                                      aria-selected={isSelected}
                                      onClick={() => handleSelectCameraMode(opt.id)}
                                      className={`w-full min-h-[48px] px-2.5 py-2 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-all active:scale-[0.98] ${
                                        isSelected
                                          ? `${opt.activeBg} text-white`
                                          : 'bg-transparent border-transparent hover:bg-white/[0.07] text-slate-200'
                                      }`}
                                    >
                                      <span className="w-8 h-8 rounded-lg bg-black/45 border border-white/10 flex items-center justify-center shrink-0">
                                        <ModeIcon className={`w-4 h-4 ${opt.iconClass}`} />
                                      </span>
                                      <span className="flex-1 min-w-0">
                                        <span className="block text-[11.5px] font-bold text-white leading-tight truncate">
                                          {opt.label}
                                        </span>
                                        <span className="block text-[9.5px] text-slate-400 leading-snug truncate mt-0.5">
                                          {opt.desc}
                                        </span>
                                      </span>
                                      {isSelected && (
                                        <Check className="w-4 h-4 text-amber-400 shrink-0" />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
                    {!isOnline && (
                      <div
                        className="h-7 px-2 rounded-full bg-amber-500/20 backdrop-blur-md border border-amber-400/50 flex items-center gap-1 text-[10px] font-bold text-amber-200 whitespace-nowrap"
                        title="Đang quay chế độ Offline — Video, GPS gốc và AI đã tải vẫn hoạt động đầy đủ"
                      >
                        <WifiOff className="w-3 h-3 text-amber-400 shrink-0" />
                        <span className="hidden xs:inline">Offline</span>
                      </div>
                    )}
                    {/* Live Mic dB Meter (wide / desktop) */}
                    <div className="hidden sm:flex px-2 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/15 items-center gap-1.5 text-[10px] whitespace-nowrap">
                      {micMuted ? (
                        <MicOff className="w-3 h-3 text-rose-400" />
                      ) : (
                        <Mic className="w-3 h-3 text-emerald-400" />
                      )}
                      <div className="w-9 h-1 rounded-full bg-white/15 overflow-hidden">
                        <div
                          ref={audioMeterBarRef}
                          className="h-full transition-[width] duration-75 bg-emerald-400"
                          style={{ width: '0%' }}
                        />
                      </div>
                      <span
                        ref={audioMeterTextRef}
                        className="font-mono tabular-nums text-slate-200 w-9 text-right"
                      >
                        {micMuted ? 'MUTE' : '-60dB'}
                      </span>
                    </div>

                    {/* Exposure / Luma quick inspect */}
                    <button
                      type="button"
                      onClick={() => {
                        setInspectorTab('vision');
                        setMobileSheetOpen(true);
                      }}
                      className="h-9 px-2.5 rounded-full bg-black/50 hover:bg-black/75 active:scale-95 backdrop-blur-md border border-white/15 flex items-center gap-1 text-[11px] whitespace-nowrap cursor-pointer transition-all"
                      title={`${luminanceTelemetry.labelVi} — Bấm để soi khung hình AI`}
                    >
                      <SunMedium
                        className={`w-3.5 h-3.5 ${
                          luminanceTelemetry.status === 'OPTIMAL' ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      />
                      <span className="font-mono font-bold tabular-nums text-white">
                        {luminanceTelemetry.avgLuma}
                      </span>
                    </button>

                    {/* Hide/Show Right Tool Rail Toggle */}
                    <button
                      type="button"
                      onClick={() => setToolsRailExpanded((v) => !v)}
                      className={`w-9 h-9 rounded-full active:scale-95 backdrop-blur-md border flex items-center justify-center cursor-pointer transition-all ${
                        toolsRailExpanded
                          ? 'bg-white/15 border-white/30 text-white'
                          : 'bg-black/50 border-white/15 text-slate-200 hover:bg-black/75'
                      }`}
                      title={toolsRailExpanded ? 'Ẩn thanh công cụ để xem trọn 9:16' : 'Hiện thanh công cụ nhanh'}
                      aria-label={toolsRailExpanded ? 'Ẩn công cụ' : 'Hiện công cụ'}
                    >
                      {toolsRailExpanded ? (
                        <ChevronRight className="w-4 h-4" />
                      ) : (
                        <ChevronLeft className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* OVERLAID SUB-RIM SMART CUE & ACTIVE STATUS STRIP (Clear of Right Tool Rail!) */}
                {cameraStatus === 'ready' && (
                  <div className="absolute top-[calc(3.4rem+env(safe-area-inset-top,0px))] lg:top-[3.5rem] left-2.5 right-14 z-[18] pointer-events-none flex flex-col gap-1.5">
                    {/* Smart Interactive Shooting Guide Bar + Expandable Quick Guide Card */}
                    {showDirectionGuide && (
                      <div className="flex flex-col gap-1.5 pointer-events-auto max-w-full">
                        <div className="flex items-center gap-1 max-w-full">
                          <button
                            type="button"
                            onClick={() => toggleOverlayDrawer('guide')}
                            className={`relative overflow-hidden min-w-0 flex-1 max-w-[320px] px-2.5 py-1.5 rounded-xl backdrop-blur-md border text-left flex items-center gap-2 cursor-pointer transition-colors ${
                              showGuideDetails
                                ? 'bg-slate-950/88 border-amber-400/55'
                                : 'bg-black/58 border-white/18 hover:bg-black/75'
                            }`}
                            aria-expanded={showGuideDetails}
                            aria-label="Mở chi tiết hướng dẫn quay"
                          >
                            {activeDirectionGuide.vector === 'push-in' ? (
                              <Minimize2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            ) : activeDirectionGuide.vector === 'pull-out' ? (
                              <Maximize2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                            ) : activeDirectionGuide.vector === 'pan-left' ? (
                              <ArrowLeft className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            ) : activeDirectionGuide.vector === 'pan-right' ? (
                              <ArrowRight className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            ) : activeDirectionGuide.vector === 'tilt-up' ? (
                              <ArrowUp className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            ) : activeDirectionGuide.vector === 'tilt-down' ? (
                              <ArrowDown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            ) : activeDirectionGuide.vector === 'orbit' ? (
                              <RefreshCw className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <Crosshair className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-[11px] font-bold text-white truncate leading-tight">
                                  {activeShotStepLabel ? `${activeShotStepLabel} · ` : ''}
                                  {activeDirectionGuide.shortLabelVi}
                                </span>
                                <span className="ml-auto shrink-0 font-mono tabular-nums text-[9.5px] font-bold text-amber-300">
                                  {recordingState !== 'idle'
                                    ? `${activeGuideCountdown.remainingSec}s`
                                    : activeDirectionGuide.paceVi.split('·').pop()?.trim() || `${activeGuideCountdown.spanSec}s`}
                                </span>
                              </div>
                              <p className="text-[9.5px] text-slate-300 truncate leading-tight flex items-center gap-1 mt-0.5">
                                <span ref={motionBadgeRef} className="text-emerald-300 font-medium">
                                  Ổn định chuẩn
                                </span>
                                <span aria-hidden="true">·</span>
                                <span ref={angleBadgeRef} className="text-slate-300">
                                  Thẳng 0°
                                </span>
                                {guideReadinessWarnCount > 0 && recordingState === 'idle' && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-amber-300 font-semibold">
                                      {guideReadinessWarnCount} lưu ý
                                    </span>
                                  </>
                                )}
                              </p>
                            </div>
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-slate-300 shrink-0 transition-transform ${
                                showGuideDetails ? 'rotate-180 text-amber-300' : ''
                              }`}
                            />
                            {/* Inline live scene progress bar */}
                            <span
                              aria-hidden="true"
                              className="absolute left-0 bottom-0 h-[2px] bg-amber-400/90 transition-[width] duration-200"
                              style={{ width: `${Math.round(activeShotProgress01 * 100)}%` }}
                            />
                          </button>

                          {!activeShotCue && directionPresets.length > 1 && recordingState === 'idle' && (
                            <button
                              type="button"
                              onClick={() =>
                                setManualDirectionIndex((i) => (i + 1) % directionPresets.length)
                              }
                              className="w-7 h-7 rounded-xl bg-black/58 hover:bg-black/80 border border-white/18 text-slate-200 flex items-center justify-center cursor-pointer shrink-0 backdrop-blur-md"
                              title="Cảnh tiếp theo"
                              aria-label="Cảnh tiếp theo"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {Math.abs(digitalZoom - activeDirectionGuide.recommendedZoom) >= 0.15 && (
                            <button
                              type="button"
                              onClick={() =>
                                animateSmoothZoomTo(activeDirectionGuide.recommendedZoom, 1200)
                              }
                              className="h-7 px-2 rounded-xl bg-amber-500/95 hover:bg-amber-400 text-black text-[10px] font-extrabold flex items-center gap-0.5 cursor-pointer whitespace-nowrap shadow-md shrink-0"
                              title="Chỉnh zoom mượt tới tiêu cự gợi ý"
                            >
                              <ZoomIn className="w-3 h-3" />
                              {activeDirectionGuide.recommendedZoom.toFixed(1)}×
                            </button>
                          )}
                        </div>

                        {/* 2-second Advance Cue before transitioning to the next shot during recording */}
                        {recordingState === 'recording' &&
                          activeGuideCountdown.isTransitionSoon &&
                          activeGuideCountdown.nextLabelVi && (
                            <div className="inline-flex self-start items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/92 text-black text-[10.5px] font-extrabold shadow-lg max-w-full">
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">
                                Sắp tới ({activeGuideCountdown.remainingSec}s): {activeGuideCountdown.nextLabelVi}
                                {activeGuideCountdown.nextRecommendedZoom
                                  ? ` · ${activeGuideCountdown.nextRecommendedZoom.toFixed(1)}×`
                                  : ''}
                              </span>
                            </div>
                          )}

                        {/* Expandable Quick Guide Card (readable step-by-step guidance & live readiness check) */}
                        {showGuideDetails && (
                          <div className="w-full max-w-[330px] rounded-2xl bg-[#0B0F19]/92 backdrop-blur-xl border border-white/15 shadow-2xl p-3 space-y-2.5 text-xs">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                                  {getReviewModeGuideTitleVi(reviewType)} · {activeShotStepLabel || 'Gợi ý góc quay'}
                                </p>
                                <h4 className="text-[13px] font-bold text-white leading-snug mt-0.5">
                                  {activeDirectionGuide.shortLabelVi}
                                </h4>
                              </div>
                              <button
                                type="button"
                                onClick={() => setShowGuideDetails(false)}
                                className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
                                aria-label="Đóng hướng dẫn chi tiết"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <p className="text-[11.5px] text-slate-200 leading-relaxed">
                              {activeDirectionGuide.detailTipVi}
                            </p>

                            {/* Shot selector pills */}
                            {!activeShotCue && autoDirectorTimeline.length > 1 && (
                              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                                {autoDirectorTimeline.map((s, idx) => {
                                  const isSelected = activeAutoDirectorShot?.shot.index === s.index;
                                  return (
                                    <button
                                      key={s.guide.id}
                                      type="button"
                                      onClick={() => {
                                        setManualDirectionIndex(idx);
                                        if (Math.abs(digitalZoom - s.guide.recommendedZoom) >= 0.15) {
                                          animateSmoothZoomTo(s.guide.recommendedZoom, 900);
                                        }
                                      }}
                                      className={`px-2 py-1 rounded-lg border text-[10px] font-semibold whitespace-nowrap cursor-pointer shrink-0 transition-colors ${
                                        isSelected
                                          ? 'bg-amber-500 text-black border-amber-400'
                                          : 'bg-white/[0.06] text-slate-300 border-white/12 hover:bg-white/12'
                                      }`}
                                    >
                                      {s.index}. {getCameraVectorLabelVi(s.guide.vector)}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {/* Live pre-flight readiness checklist */}
                            <div className="space-y-1 pt-2 border-t border-white/10">
                              {shootingChecklist.map((item) => (
                                <div key={item.id} className="flex items-center justify-between gap-2 text-[11px]">
                                  <span className="flex items-center gap-1.5 min-w-0">
                                    {item.status === 'ok' ? (
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                    ) : (
                                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                    )}
                                    <span
                                      className={
                                        item.status === 'ok' ? 'text-slate-200 truncate' : 'text-amber-200 truncate'
                                      }
                                    >
                                      {item.labelVi}
                                    </span>
                                  </span>
                                  {item.id === 'zoom' && item.status === 'warn' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        animateSmoothZoomTo(activeDirectionGuide.recommendedZoom, 1000)
                                      }
                                      className="px-1.5 py-0.5 rounded bg-amber-500/90 hover:bg-amber-400 text-black text-[10px] font-bold cursor-pointer shrink-0"
                                    >
                                      Chỉnh
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>

                            {/* Quick footer actions */}
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                              {!activeShotCue ? (
                                <button
                                  type="button"
                                  onClick={() => setAutoDirectorEnabled((v) => !v)}
                                  className={`px-2.5 py-1 rounded-lg border text-[10.5px] font-bold cursor-pointer transition-colors ${
                                    autoDirectorEnabled
                                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                                      : 'bg-white/5 border-white/15 text-slate-300'
                                  }`}
                                >
                                  {autoDirectorEnabled ? 'Tự chuyển cảnh: Bật' : 'Tự chuyển cảnh: Tắt'}
                                </button>
                              ) : (
                                <span className="text-[10.5px] text-slate-400 font-mono">
                                  Theo lịch AI · {activeGuideCountdown.spanSec}s
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setShowGuideDetails(false);
                                  setInspectorTab('director');
                                  setMobileSheetOpen(true);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/18 text-white text-[10.5px] font-semibold cursor-pointer whitespace-nowrap"
                              >
                                Xem toàn bộ kịch bản
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Slim Floating Computer Vision Live Telemetry Strip */}
                    {cvEnabled && (
                      <div className="pointer-events-auto inline-flex self-start items-center gap-1.5 max-w-full rounded-xl bg-[#07111E]/78 backdrop-blur-md border border-sky-400/35 pl-2 pr-1 py-1 text-[10px] shadow-md">
                        {cvTelemetry.status === 'loading' ? (
                          <Loader2 className="w-3 h-3 text-sky-400 animate-spin shrink-0" />
                        ) : (
                          <Cpu className="w-3 h-3 text-sky-400 shrink-0" />
                        )}
                        <span className="font-mono tabular-nums text-slate-100 truncate">
                          {cvTelemetry.status === 'loading' ? (
                            `Nạp ${CV_MODEL_SPECS[cvModelTier].shortVi}...`
                          ) : (
                            <>
                              <span className="text-amber-300 font-bold">Xe:{cvTelemetry.activeVehicles}</span>
                              {' · '}
                              <span className="text-emerald-300 font-bold">Ng:{cvTelemetry.activePersons}</span>
                              {cvSpeedEnabled && cvFilterMode !== 'product' && (
                                cvTelemetry.cameraShaking ? (
                                  <span className="text-rose-400 font-semibold"> · Rung</span>
                                ) : cvTelemetry.maxSpeedKmh > 0 ? (
                                  <span
                                    className={
                                      cvTelemetry.speedingCount > 0
                                        ? 'text-rose-400 font-bold'
                                        : 'text-amber-300 font-bold'
                                    }
                                  >
                                    {` · ${Math.round(cvTelemetry.maxSpeedKmh)}km/h`}
                                  </span>
                                ) : null
                              )}
                              {cvTelemetry.activeTrafficLightState !== 'unknown' && (
                                <span
                                  className={
                                    cvTelemetry.activeTrafficLightState === 'red'
                                      ? 'text-rose-400 font-bold'
                                      : cvTelemetry.activeTrafficLightState === 'yellow'
                                      ? 'text-amber-300 font-bold'
                                      : 'text-emerald-400 font-bold'
                                  }
                                >
                                  {cvTelemetry.activeTrafficLightState === 'red'
                                    ? ' · ĐỎ'
                                    : cvTelemetry.activeTrafficLightState === 'yellow'
                                    ? ' · VÀNG'
                                    : ' · XANH'}
                                </span>
                              )}
                              {' · '}
                              <span
                                className={
                                  cvTelemetry.optics.sharpnessScore >= 65
                                    ? 'text-emerald-300'
                                    : cvTelemetry.optics.sharpnessScore >= 38
                                    ? 'text-amber-300'
                                    : 'text-rose-300'
                                }
                              >
                                {cvTelemetry.optics.sharpnessScore}%
                              </span>
                            </>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            cvTrackerRef.current.reset();
                            cvActiveTracksRef.current = [];
                            clearLockedVehicle();
                            setCvTelemetry((prev) => ({
                              ...prev,
                              activeCount: 0,
                              activeVehicles: 0,
                              activePersons: 0,
                              activeTrafficSignals: 0,
                              activeObjects: 0,
                              activeTrafficLightState: 'unknown',
                              labelBreakdown: [],
                              speedAvgKmh: 0,
                              maxSpeedKmh: 0,
                              speedingCount: 0,
                              activeMaxSpeedKmh: 0,
                              speedAutoCalibrated: false,
                              speedZoneMeters: CV_DEFAULT_SPEED_ZONE.zoneMeters,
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
                            }));
                          }}
                          className="w-6 h-6 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
                          title="Đặt lại bộ đếm"
                          aria-label="Đặt lại bộ đếm CV"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleOverlayDrawer('cv')}
                          className={`w-6 h-6 rounded-lg flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                            showCvSettings
                              ? 'bg-sky-500 text-black'
                              : 'bg-white/10 hover:bg-white/20 text-sky-300'
                          }`}
                          title="Tùy chỉnh Vision AI"
                          aria-label="Tùy chỉnh Vision AI"
                        >
                          <Settings2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    {/* Slim Floating GPS Quick-Control Pill (when Civic HUD is active) */}
                    {civicHudEnabled && (
                      <div className="pointer-events-auto inline-flex self-start items-center gap-1.5 max-w-full rounded-xl bg-[#101218]/78 backdrop-blur-md border border-amber-400/35 pl-2 pr-1 py-1 text-[10px] shadow-md">
                        <Navigation
                          className="w-3 h-3 shrink-0"
                          style={{
                            color: classifyGpsAccuracy(civicTelemetry.accuracyMeters, {
                              permissionDenied: civicTelemetry.gpsQuality === 'DENIED',
                              hasFix: civicTelemetry.lat !== null && civicTelemetry.lng !== null,
                              isIpApprox:
                                civicTelemetry.gpsQuality === 'IP_APPROX' ||
                                civicTelemetry.locationSource === 'ip-auto',
                              isCached:
                                civicTelemetry.gpsQuality === 'CACHED' ||
                                civicTelemetry.locationSource === 'cached',
                            }).colorHex,
                          }}
                        />
                        <span className="truncate text-slate-100 font-medium max-w-[160px]">
                          {civicTelemetry.shortLocation ||
                            civicTelemetry.address ||
                            (civicTelemetry.isResolvingAddress ? 'Đang định vị...' : 'GPS sẵn sàng')}
                        </span>
                        <button
                          type="button"
                          onClick={refreshCivicGpsFix}
                          className="w-6 h-6 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
                          title="Định vị lại GPS"
                          aria-label="Định vị lại GPS"
                        >
                          <RefreshCw className={`w-3 h-3 ${civicTelemetry.isResolvingAddress ? 'animate-spin' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleOverlayDrawer('civic')}
                          className={`w-6 h-6 rounded-lg flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                            showCivicSettings
                              ? 'bg-amber-500 text-black'
                              : 'bg-white/10 hover:bg-white/20 text-amber-300'
                          }`}
                          title="Chỉnh nhãn GPS & tìm địa chỉ"
                          aria-label="Chỉnh nhãn GPS"
                        >
                          <Settings2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    {/* Floating Lens-Level Teleprompter (Aligned naturally near camera lens!) */}
                    {showTeleprompter && teleprompterScript.trim() && (
                      <div className="pointer-events-auto rounded-xl bg-black/72 backdrop-blur-md border border-emerald-400/35 px-2.5 py-1.5 space-y-1 shadow-lg">
                        <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono tabular-nums text-emerald-300">
                          <span className="truncate">NHẮC CHỮ · {teleprompterWpm} WPM</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (teleprompterScrollRef.current) {
                                  teleprompterScrollRef.current.scrollTop = 0;
                                }
                              }}
                              className="px-1.5 py-0.5 rounded bg-white/12 hover:bg-white/20 text-white cursor-pointer"
                            >
                              Về đầu
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsPromptScrolling((v) => !v)}
                              className="px-1.5 py-0.5 rounded bg-emerald-500 text-black font-bold cursor-pointer"
                            >
                              {isPromptScrolling ? 'Dừng' : 'Chạy'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowTeleprompter(false)}
                              className="w-5 h-5 rounded bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                              aria-label="Ẩn nhắc chữ"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <div
                          ref={teleprompterScrollRef}
                          className={`max-h-[76px] overflow-y-auto scroll-area-touch pr-1 text-slate-100 ${fontSizeClass} select-none leading-snug`}
                        >
                          <p className="whitespace-pre-wrap pb-6">{teleprompterScript}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* COLLAPSIBLE RIGHT-EDGE PRO CAMERA TOOL RAIL (TikTok / Blackmagic Ergonomics) */}
                {toolsRailExpanded && cameraStatus === 'ready' && (
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 z-[19] max-h-[78%] overflow-y-auto scroll-area-touch scrollbar-none flex flex-col items-center gap-1.5 py-1.5 pb-4">
                    <button
                      type="button"
                      onClick={() => {
                        setCvEnabled((v) => {
                          if (v) setShowCvSettings(false);
                          return !v;
                        });
                      }}
                      className="flex flex-col items-center gap-0.5 cursor-pointer group"
                      title="Bật/tắt Computer Vision AI nhận diện & đo tốc độ"
                    >
                      <span
                        className={`w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-all group-active:scale-90 ${
                          cvEnabled
                            ? 'bg-sky-500/85 border-sky-300 text-black shadow-[0_0_14px_rgba(56,189,248,0.45)]'
                            : 'bg-black/48 border-white/18 text-white group-hover:bg-black/70'
                        }`}
                      >
                        <Cpu className="w-4 h-4" />
                      </span>
                      <span className="text-[8.5px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-none">
                        CV AI
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCivicHudEnabled((v) => {
                          if (v) setShowCivicSettings(false);
                          return !v;
                        });
                      }}
                      className="flex flex-col items-center gap-0.5 cursor-pointer group"
                      title="Hiển thị & in cứng giờ, địa chỉ và GPS vào video"
                    >
                      <span
                        className={`w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-all group-active:scale-90 ${
                          civicHudEnabled
                            ? 'bg-amber-500/90 border-amber-300 text-black shadow-[0_0_14px_rgba(245,158,11,0.45)]'
                            : 'bg-black/48 border-white/18 text-white group-hover:bg-black/70'
                        }`}
                      >
                        <MapPin className="w-4 h-4" />
                      </span>
                      <span className="text-[8.5px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-none">
                        GPS
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleOverlayDrawer('color')}
                      className="flex flex-col items-center gap-0.5 cursor-pointer group"
                      title="Chỉnh sáng, tương phản & tông màu điện ảnh"
                    >
                      <span
                        className={`w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-all group-active:scale-90 ${
                          showColorTuning
                            ? 'bg-amber-500/90 border-amber-300 text-black'
                            : 'bg-black/48 border-white/18 text-white group-hover:bg-black/70'
                        }`}
                      >
                        <Sliders className="w-4 h-4" />
                      </span>
                      <span className="text-[8.5px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-none">
                        Sáng
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDirectionGuide((v) => {
                          if (v) setShowGuideDetails(false);
                          return !v;
                        });
                      }}
                      className="flex flex-col items-center gap-0.5 cursor-pointer group"
                      title="Hướng dẫn góc máy & hướng quay trực tiếp"
                    >
                      <span
                        className={`w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-all group-active:scale-90 ${
                          showDirectionGuide
                            ? 'bg-white/90 border-white text-black'
                            : 'bg-black/48 border-white/18 text-white group-hover:bg-black/70'
                        }`}
                      >
                        <Compass className="w-4 h-4" />
                      </span>
                      <span className="text-[8.5px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-none">
                        Hướng
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowTeleprompter((v) => !v)}
                      className="flex flex-col items-center gap-0.5 cursor-pointer group"
                      title="Bật/tắt lời thoại nhắc chữ cạnh ống kính"
                    >
                      <span
                        className={`w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-all group-active:scale-90 ${
                          showTeleprompter
                            ? 'bg-emerald-500/90 border-emerald-300 text-black'
                            : 'bg-black/48 border-white/18 text-white group-hover:bg-black/70'
                        }`}
                      >
                        <TypeIcon className="w-4 h-4" />
                      </span>
                      <span className="text-[8.5px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-none">
                        Chữ
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowThirdsGrid((v) => !v)}
                      className="flex flex-col items-center gap-0.5 cursor-pointer group"
                      title="Bật/tắt lưới bố cục 3×3 & cân bằng đường chân trời"
                    >
                      <span
                        className={`w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-all group-active:scale-90 ${
                          showThirdsGrid
                            ? 'bg-white/90 border-white text-black'
                            : 'bg-black/48 border-white/18 text-white group-hover:bg-black/70'
                        }`}
                      >
                        <Grid3X3 className="w-4 h-4" />
                      </span>
                      <span className="text-[8.5px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-none">
                        Lưới
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowSafeZoneGuide((v) => !v)}
                      className="flex flex-col items-center gap-0.5 cursor-pointer group"
                      title="Khung an toàn TikTok / Reels 9:16"
                    >
                      <span
                        className={`w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-all group-active:scale-90 ${
                          showSafeZoneGuide
                            ? 'bg-white/90 border-white text-black'
                            : 'bg-black/48 border-white/18 text-white group-hover:bg-black/70'
                        }`}
                      >
                        <Eye className="w-4 h-4" />
                      </span>
                      <span className="text-[8.5px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-none">
                        Safe
                      </span>
                    </button>

                    {hwCapabilities.supportsTorch && (
                      <button
                        type="button"
                        onClick={handleToggleTorch}
                        className="flex flex-col items-center gap-0.5 cursor-pointer group"
                        title="Bật/tắt đèn trợ sáng Camera sau"
                        aria-label="Đèn trợ sáng"
                      >
                        <span
                          className={`w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-all group-active:scale-90 ${
                            torchEnabled
                              ? 'bg-amber-400 border-amber-200 text-black shadow-[0_0_14px_rgba(251,191,36,0.5)]'
                              : 'bg-black/48 border-white/18 text-white group-hover:bg-black/70'
                          }`}
                        >
                          <Flashlight className="w-4 h-4" />
                        </span>
                        <span className="text-[8.5px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-none">
                          {torchEnabled ? 'Sáng' : 'Đèn'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {lensSwitchNotice && (
              <p className="text-[11px] text-amber-300 bg-amber-500/12 border-t border-amber-500/25 px-3 py-1 text-center shrink-0">
                {lensSwitchNotice}
              </p>
            )}

            {/* COMPACT INTEGRATED PRO SHUTTER DECK (Maximizes 9:16 screen area!) */}
            <div className="shrink-0 bg-[#07090E] border-t border-white/[0.08] px-3 pt-2 safe-bottom-padded flex flex-col gap-1.5">
              {/* Optional Smooth Rack-Zoom Slider */}
              {showZoomSlider && cameraStatus === 'ready' && (
                <div className="w-full max-w-[460px] mx-auto px-2.5 py-1 rounded-xl bg-[#10141F] border border-white/12 flex items-center gap-2">
                  <ZoomOut className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                  <input
                    type="range"
                    aria-label="Zoom mượt liên tục"
                    min={1}
                    max={3}
                    step={0.05}
                    value={digitalZoom}
                    onChange={(e) => handleZoomChange(Number(e.target.value))}
                    className="flex-1 accent-amber-500 h-1.5 cursor-pointer"
                  />
                  <ZoomIn className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="text-[10.5px] font-mono font-bold tabular-nums text-amber-300 w-10 text-right shrink-0">
                    {digitalZoom.toFixed(2)}×
                  </span>
                </div>
              )}

              {/* Row 1: Smart Zoom Dial & Motorized Rack-Zoom */}
              {cameraStatus === 'ready' && (
                <div className="w-full max-w-[460px] mx-auto flex items-center gap-1.5 min-w-0">
                  <div className="flex-1 min-w-0 flex items-center rounded-xl bg-[#10141F] border border-white/10 p-0.5 gap-0.5 overflow-x-auto scrollbar-none">
                    {ZOOM_PRESETS.map((z) => {
                      const isCurrent = Math.abs(digitalZoom - z) < 0.14;
                      return (
                        <button
                          key={z}
                          type="button"
                          onClick={() => animateSmoothZoomTo(z, 600)}
                          className={`flex-1 min-w-[40px] py-1 px-1 rounded-lg text-[10.5px] font-mono font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap text-center ${
                            isCurrent
                              ? 'bg-amber-500 text-black shadow-sm'
                              : 'text-slate-200 hover:text-white hover:bg-white/[0.06]'
                          }`}
                        >
                          {z.toFixed(1)}×
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setShowZoomSlider((v) => !v)}
                      className={`shrink-0 px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap border-l border-white/10 transition-colors ${
                        showZoomSlider
                          ? 'text-amber-300 bg-amber-500/12'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                      }`}
                      title="Mở thanh trượt Zoom siêu mịn 1.0× – 3.0×"
                    >
                      {activeZoomZone.shortTag}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleSmartRackToggle}
                    className={`shrink-0 h-7 px-2.5 rounded-xl border text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                      isGlidingZoom
                        ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
                        : digitalZoom < 1.35
                          ? 'bg-[#10141F] hover:bg-amber-500 hover:text-black text-amber-300 border-amber-400/40'
                          : 'bg-[#10141F] hover:bg-sky-400 hover:text-black text-sky-300 border-sky-400/40'
                    }`}
                    title="Zoom điện ảnh mượt mà tự động trong lúc đang quay"
                  >
                    {isGlidingZoom ? (
                      <>
                        <Square className="w-2.5 h-2.5 fill-current shrink-0" />
                        <span>Dừng</span>
                      </>
                    ) : digitalZoom < 1.35 ? (
                      <>
                        <ZoomIn className="w-3 h-3 shrink-0" />
                        <span>Đẩy</span>
                      </>
                    ) : (
                      <>
                        <ZoomOut className="w-3 h-3 shrink-0" />
                        <span>Lùi</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Row 2: Dead-Centered Iconic Pro Shutter Row */}
              <div className="w-full max-w-[460px] mx-auto grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                {/* LEFT SLOT: Takes Gallery + AI Director (Mobile) / Shot Info (Desktop) */}
                <div className="justify-self-start flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setInspectorTab('takes');
                      setMobileSheetOpen(true);
                    }}
                    className="lg:hidden relative w-11 h-11 rounded-2xl bg-white/[0.08] hover:bg-white/14 active:scale-95 border border-white/15 flex flex-col items-center justify-center text-white cursor-pointer transition-all"
                    aria-label="Xem danh sách cảnh quay"
                    title="Kho cảnh đã quay"
                  >
                    <Film className="w-4 h-4 text-amber-400" />
                    <span className="font-mono tabular-nums text-[9.5px] font-bold leading-none mt-0.5 text-slate-100">
                      {recordedTakes.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setInspectorTab('director');
                      setMobileSheetOpen(true);
                    }}
                    className="lg:hidden w-11 h-11 rounded-2xl bg-white/[0.08] hover:bg-white/14 active:scale-95 border border-white/15 flex flex-col items-center justify-center text-slate-200 cursor-pointer transition-all"
                    aria-label="Mở AI Đạo Diễn & Kịch bản"
                    title="AI Đạo Diễn & Kịch bản"
                  >
                    <Clapperboard className="w-4 h-4 text-amber-400" />
                    <span className="text-[9.5px] font-bold leading-none mt-0.5 text-slate-100">AI</span>
                  </button>

                  <span className="hidden lg:inline-flex items-center gap-1.5 text-xs text-slate-400 min-w-0">
                    {activeShotCue ? (
                      <>
                        <span className="font-bold text-amber-400 shrink-0">
                          Cảnh {activeShotCue.index}:
                        </span>
                        <span className="truncate max-w-[155px]">{activeShotCue.shotTitle}</span>
                      </>
                    ) : (
                      <span className="truncate font-mono tabular-nums">{outputDimLabel}</span>
                    )}
                  </span>
                </div>

                {/* CENTER SLOT: Iconic Concentric Circular Pro Shutter / Stop Button */}
                <div className="justify-self-center flex flex-col items-center">
                  {recordingState === 'idle' ? (
                    <button
                      type="button"
                      disabled={cameraStatus !== 'ready' || countdownRemaining > 0 || isSwitchingLens}
                      onClick={handleStartRecordClick}
                      className="w-[60px] h-[60px] sm:w-[64px] sm:h-[64px] rounded-full p-[3px] border-[3px] border-white/92 bg-black/30 hover:border-amber-200 active:scale-95 disabled:opacity-45 flex items-center justify-center shadow-[0_0_24px_rgba(225,29,72,0.42)] cursor-pointer transition-all"
                      aria-label="Bắt đầu quay video 9:16"
                      title="Bấm để quay video dọc 9:16"
                    >
                      <span className="w-full h-full rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center text-white font-mono font-extrabold text-[10.5px] tracking-tight transition-colors">
                        {countdownRemaining > 0 ? `${countdownRemaining}s` : 'QUAY'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStopRecording}
                      className="w-[60px] h-[60px] sm:w-[64px] sm:h-[64px] rounded-full p-[3px] border-[3px] border-white/92 bg-black/40 active:scale-95 flex items-center justify-center shadow-[0_0_26px_rgba(225,29,72,0.6)] cursor-pointer transition-all"
                      aria-label="Dừng & lưu video"
                      title="Dừng và lưu cảnh quay"
                    >
                      <span className="w-6 h-6 rounded-md bg-rose-600 hover:bg-rose-500 shadow-inner transition-colors" />
                    </button>
                  )}
                </div>

                {/* RIGHT SLOT: Flip Camera (Idle) / Pause-Resume (Recording) */}
                <div className="justify-self-end flex items-center gap-2">
                  {recordingState === 'idle' ? (
                    <button
                      type="button"
                      disabled={isSwitchingLens}
                      onClick={handleFlipFrontBack}
                      className="w-11 h-11 sm:w-auto sm:h-10 sm:px-3.5 rounded-full bg-white/10 hover:bg-white/16 active:scale-95 border border-white/20 text-white flex flex-col sm:flex-row items-center justify-center sm:gap-1.5 cursor-pointer disabled:opacity-45 transition-all whitespace-nowrap"
                      title={
                        activeLens === 'front'
                          ? 'Đang dùng Camera Trước — Đổi sang Camera Sau'
                          : 'Đang dùng Camera Sau — Đổi sang Camera Trước'
                      }
                      aria-label={activeLens === 'front' ? 'Đổi sang Camera Sau' : 'Đổi sang Camera Trước'}
                    >
                      <SwitchCamera
                        className={`w-4 h-4 text-amber-400 transition-transform duration-300 ${
                          isSwitchingLens ? 'rotate-180' : ''
                        }`}
                      />
                      <span className="text-[8.5px] sm:text-xs font-bold leading-none mt-0.5 sm:mt-0 text-slate-100">
                        {activeLens === 'front' ? 'Sau' : 'Trước'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handlePauseResumeRecording}
                      className="w-11 h-11 sm:w-auto sm:h-10 sm:px-3.5 rounded-full bg-amber-500 hover:bg-amber-400 active:scale-95 text-black font-bold flex flex-col sm:flex-row items-center justify-center sm:gap-1.5 cursor-pointer transition-all whitespace-nowrap"
                      aria-label={recordingState === 'paused' ? 'Tiếp tục quay' : 'Tạm dừng quay'}
                      title={recordingState === 'paused' ? 'Tiếp tục ghi hình' : 'Tạm dừng ghi hình'}
                    >
                      {recordingState === 'paused' ? (
                        <>
                          <Play className="w-4 h-4 fill-current" />
                          <span className="text-[8.5px] sm:text-xs leading-none mt-0.5 sm:mt-0">Tiếp</span>
                        </>
                      ) : (
                        <>
                          <Pause className="w-4 h-4 fill-current" />
                          <span className="text-[8.5px] sm:text-xs leading-none mt-0.5 sm:mt-0">Tạm</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Row 3: Slim Audio & Hands-Free Micro-Assist Bar */}
              <div className="w-full max-w-[460px] mx-auto grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setMicMuted((v) => !v)}
                  className={`h-7 px-2 rounded-lg border text-[10.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                    micMuted
                      ? 'bg-rose-500/18 border-rose-500/45 text-rose-300'
                      : 'bg-white/[0.06] border-white/10 text-slate-200 hover:bg-white/10'
                  }`}
                  title={micMuted ? 'Bật lại micro' : 'Tắt micro tạm thời'}
                >
                  {micMuted ? (
                    <MicOff className="w-3 h-3 shrink-0" />
                  ) : (
                    <Mic className="w-3 h-3 text-emerald-400 shrink-0" />
                  )}
                  <span className="truncate">{micMuted ? 'Tắt mic' : 'Mic'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setVoiceClarityEnabled((v) => !v)}
                  className={`h-7 px-2 rounded-lg border text-[10.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                    voiceClarityEnabled
                      ? 'bg-emerald-500/18 border-emerald-500/45 text-emerald-300'
                      : 'bg-white/[0.04] border-white/10 text-slate-400 hover:text-white'
                  }`}
                  title="Bật/tắt lọc tạp âm & làm rõ giọng nói"
                >
                  <Volume2 className="w-3 h-3 shrink-0" />
                  <span className="truncate">Lọc ồn</span>
                </button>

                <button
                  type="button"
                  disabled={cameraStatus !== 'ready' || recordingState !== 'idle' || micMuted}
                  onClick={() => setVoiceAutoArmed((v) => !v)}
                  className={`h-7 px-2 rounded-lg border text-[10.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 whitespace-nowrap transition-colors ${
                    voiceAutoArmed
                      ? 'bg-emerald-500 text-black border-emerald-400'
                      : 'bg-white/[0.06] border-white/10 text-slate-200 hover:bg-white/10'
                  }`}
                  title="Tự động bấm quay ngay khi bạn cất tiếng nói"
                >
                  <Mic className="w-3 h-3 shrink-0" />
                  <span className="truncate">{voiceAutoArmed ? 'Đang nghe' : 'Nói quay'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* DESKTOP SIDE INSPECTOR */}
          <div className="hidden lg:flex lg:col-span-5 bg-[#10131C] flex-col min-h-0">
            {renderInspectorBody()}
            {recordedTakes.length > 0 && inspectorTab !== 'takes' && (
              <div className="p-3 border-t border-white/10 bg-[#151822] flex items-center justify-between gap-2 shrink-0">
                <span className="text-xs text-slate-300">
                  Đã quay <strong className="font-mono text-amber-400">{recordedTakes.length}</strong> cảnh 9:16
                </span>
                <button
                  type="button"
                  onClick={() => setInspectorTab('takes')}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Xem & Nạp Vào Studio
                </button>
              </div>
            )}
          </div>

          {/* MOBILE SLIDE-UP SHEET DRAWER */}
          {mobileSheetOpen && (
            <div
              className="lg:hidden absolute inset-0 z-30 bg-black/70 backdrop-blur-xs flex flex-col justify-end"
              onClick={() => setMobileSheetOpen(false)}
            >
              <div
                className="w-full max-h-[86dvh] bg-[#10131C] border-t border-white/15 rounded-t-2xl flex flex-col overflow-hidden shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-center pt-2 pb-1 shrink-0" aria-hidden="true">
                  <div className="w-10 h-1 rounded-full bg-white/25" />
                </div>
                {renderInspectorBody()}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
