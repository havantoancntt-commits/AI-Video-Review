import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Check,
  ChevronRight,
  Clapperboard,
  Compass,
  Crosshair,
  Download,
  Eye,
  Film,
  Flashlight,
  Grid3X3,
  Lightbulb,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ScanEye,
  Sliders,
  Sparkles,
  Square,
  SunMedium,
  SwitchCamera,
  Trash2,
  Type as TypeIcon,
  UploadCloud,
  Video,
  Volume2,
  Wand2,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ReviewAnalysisMode } from '../types';
import { fetchWithWarmupRetry, safeParseJSON } from '../apiClient';
import {
  analyzeFrameLuminanceFromRgba,
  analyzeLiveFrameMotionAndComposition,
  buildAutoDirectorShotTimeline,
  buildCanvasFilterCss,
  buildLensSwitchConstraintPlan,
  buildRecordedClipFilename,
  CameraDirectionVector,
  CINEMA_LOOK_PRESETS,
  CinemaLookPresetId,
  ClassifiedCameraDevice,
  classifyCameraDevices,
  computeAspectCropRect,
  computeAutoExposureCorrection,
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
  getCinemaLookPreset,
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

export type LiveCapturePostAction = 'none' | 'analyze' | 'autopilot';
export type LiveCaptureInsertMode = 'replace' | 'append';

interface LiveCameraStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  reviewType: ReviewAnalysisMode;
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

const ZOOM_PRESETS = [1, 1.5, 2, 2.5] as const;

export const LiveCameraStudioModal: React.FC<LiveCameraStudioModalProps> = ({
  isOpen,
  onClose,
  reviewType,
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

  useEffect(() => {
    if (!isOpen) return;
    setInsertMode(existingClipCount > 0 ? 'append' : 'replace');
    setMobileSheetOpen(false);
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
  }, [isOpen, existingClipCount, defaultTopic, existingStudioScript, reviewLanguage]);

  const stopCaptureLoop = useCallback(() => {
    isRecordingActiveRef.current = false;
    isRecordingPausedRef.current = false;
    if (captureRafRef.current !== null) {
      cancelAnimationFrame(captureRafRef.current);
      captureRafRef.current = null;
    }
  }, []);

  const teardownHardware = useCallback(() => {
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
  }, [stopCaptureLoop]);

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
      if (angleBadgeRef.current && (typeof ev.gamma === 'number' || typeof ev.beta === 'number')) {
        const guide = evaluateCameraAngleGuidance({
          gammaDeg: typeof ev.gamma === 'number' ? ev.gamma : undefined,
          betaDeg: typeof ev.beta === 'number' ? ev.beta : undefined,
        });
        angleBadgeRef.current.textContent = guide.cueVi;
        angleBadgeRef.current.style.color = guide.status === 'level' ? '#6ee7b7' : '#fcd34d';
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

      const elapsedMs = Date.now() - recStartTimestampRef.current - pausedAccumMsRef.current;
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
      const newTake: RecordedTakeItem = {
        id: `take_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file: capturedFile,
        url: objectUrl,
        durationSec,
        sizeBytes: blob.size,
        mimeType: recorderActualMime,
        aspectPreset: '9:16',
        createdAt: Date.now(),
        label: `Cảnh quay 9:16 #${nextTakeNumber}`,
      };

      setRecordedTakes((prev) => [newTake, ...prev]);
      setSelectedTakeIds((prev) => [...prev, newTake.id]);
      setPreviewTakeId(newTake.id);
      setInspectorTab('takes');

      if (autoAnalyzeAfterStopRef.current) {
        teardownHardware();
        onClose();
        onImportCapturedClips([capturedFile], insertModeRef.current, 'analyze');
        return;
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

      const vTrack = mediaStreamRef.current?.getVideoTracks()[0];
      if (vTrack && typeof vTrack.applyConstraints === 'function' && hwCapabilities.supportsContinuousFocus) {
        void vTrack
          .applyConstraints({
            advanced: [
              {
                focusMode: 'single-shot',
                pointsOfInterest: [{ x: xPct, y: yPct }],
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
    [cameraStatus, hwCapabilities.supportsContinuousFocus]
  );

  const handleStartRecordClick = () => {
    if (cameraStatus !== 'ready' || recordingState !== 'idle' || countdownRemaining > 0) return;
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
        setCoachError(err instanceof Error ? err.message : 'Lỗi kết nối AI Đạo Diễn.');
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
    const controller = new AbortController();
    frameCheckAbortRef.current = controller;
    setIsCheckingFrame(true);
    setFrameCheckError(null);
    setInspectorTab('vision');
    setMobileSheetOpen(true);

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
        setFrameCheckError(err instanceof Error ? err.message : 'Lỗi kết nối AI Vision.');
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

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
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
                    <Sparkles className="w-3.5 h-3.5" />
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

            {coachPlan && coachPlan.shots.length > 0 && (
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
                    return (
                      <div
                        key={shot.index}
                        className={`p-3 rounded-xl border text-xs space-y-1 ${
                          isCurrent
                            ? 'bg-amber-500/10 border-amber-500/45'
                            : 'bg-black/30 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-amber-300">
                            Cảnh {shot.index}: {shot.shotTitle}
                          </span>
                          <span className="font-mono tabular-nums text-[11px] text-slate-400">
                            {shot.startSec}s – {shot.endSec}s
                          </span>
                        </div>
                        <p className="text-slate-300 leading-relaxed">{shot.framingTip}</p>
                        <p className="text-[11px] text-emerald-300/90">
                          Gợi ý máy: {shot.cameraMovement}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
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
            {recordedTakes.length === 0 ? (
              <div className="p-8 rounded-xl bg-[#161A26] border border-white/10 text-center space-y-2">
                <Film className="w-8 h-8 text-slate-500 mx-auto" />
                <h4 className="text-xs font-bold text-white">Chưa có cảnh quay 9:16 nào</h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Bấm nút <span className="text-rose-400 font-semibold">Quay</span> ngay dưới khung hình camera để ghi lại phân cảnh đầu tiên.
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
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                          isViewing
                            ? 'bg-amber-500/10 border-amber-500/40'
                            : 'bg-[#161A26] border-white/10'
                        }`}
                      >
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
                          className="flex-1 text-left min-w-0 cursor-pointer"
                        >
                          <p className="text-xs font-semibold text-white truncate">
                            {take.label}{' '}
                            <span className="text-[10px] font-mono text-amber-400">(9:16)</span>
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-slate-400">
                            {take.durationSec.toFixed(1)}s · {formatMb(take.sizeBytes)}
                          </p>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <a
                            href={take.url}
                            download={take.file.name}
                            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white"
                            title="Tải xuống cảnh quay gốc"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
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
                      className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      Nạp {selectedTakeIds.length || 1} Cảnh 9:16 & AI Phân Tích Ngay
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => exportSelectedTakesToStudio('autopilot')}
                        className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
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
      className="fixed inset-0 z-[115] bg-black/95 lg:bg-black/88 backdrop-blur-md flex items-center justify-center lg:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Cinema Camera 9:16 Trực Tiếp"
    >
      <div className="w-full h-full lg:h-[min(92vh,840px)] lg:max-w-6xl bg-[#07090E] lg:border lg:border-white/10 lg:rounded-2xl shadow-[0_28px_90px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col">
        {/* TOP COMPACT CINEMA HEADER */}
        <div className="px-3 sm:px-4 h-[52px] border-b border-white/10 bg-[#10131C] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-xs sm:text-sm font-bold text-white tracking-tight truncate">
                  Cinema 9:16
                </h2>
                <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap">
                  {aspectPreset} ({outputDimLabel}) · {MODE_LABELS_VI[reviewType]}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {recordingState !== 'idle' && (
              <div className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-500/50 flex items-center gap-1.5 text-[11px] whitespace-nowrap">
                <span
                  className={`w-2 h-2 rounded-full ${
                    recordingState === 'recording' ? 'bg-rose-500' : 'bg-amber-400'
                  }`}
                />
                <span className="font-mono font-bold tabular-nums text-white">
                  {formatRecordingClock(recordingElapsedSec)}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setInspectorTab('vision');
                setMobileSheetOpen(true);
              }}
              className="px-2 py-1 rounded-lg bg-black/50 hover:bg-black/70 border border-white/10 flex items-center gap-1.5 text-[11px] whitespace-nowrap cursor-pointer transition-colors"
              title={`${luminanceTelemetry.labelVi} — Bấm để soi khung hình AI`}
            >
              <SunMedium
                className={`w-3.5 h-3.5 ${
                  luminanceTelemetry.status === 'OPTIMAL' ? 'text-emerald-400' : 'text-amber-400'
                }`}
              />
              <span className="font-mono tabular-nums text-slate-200">{luminanceTelemetry.avgLuma}</span>
            </button>

            <div className="hidden sm:flex px-2 py-1 rounded-lg bg-black/50 border border-white/10 items-center gap-1.5 text-[11px] whitespace-nowrap">
              {micMuted ? (
                <MicOff className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <Mic className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <div className="w-12 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  ref={audioMeterBarRef}
                  className="h-full transition-[width] duration-75 bg-emerald-400"
                  style={{ width: '0%' }}
                />
              </div>
              <span
                ref={audioMeterTextRef}
                className="font-mono tabular-nums text-slate-300 w-10 text-right"
              >
                {micMuted ? 'MUTE' : '-60dB'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                switchEpochRef.current += 1;
                isSwitchingLockRef.current = false;
                setIsSwitchingLens(false);
                teardownHardware();
                onClose();
              }}
              className="w-9 h-9 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              aria-label="Đóng Cinema Camera Studio"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* MAIN STAGE: Zero-Scroll Full-Viewport Cinema Layout */}
        <div className="relative flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 overflow-hidden">
          {/* LEFT STAGE: Hardware 0-Copy Native Video 9:16 Viewfinder */}
          <div className="flex-1 min-h-0 lg:col-span-7 bg-[#05060A] p-2 sm:p-3 flex flex-col justify-between gap-2 lg:border-r lg:border-white/10 overflow-hidden">
            {/* Compact Non-Clipping Cinema Framing & Guide Strip */}
            <div className="flex items-center justify-between gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowDirectionGuide((v) => !v)}
                className={`px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                  showDirectionGuide
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                }`}
                title="Hướng dẫn hướng quay & góc máy trực tiếp trên khung"
              >
                <Compass className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Hướng quay</span>
                <span className="sm:hidden">Hướng</span>
              </button>

              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowThirdsGrid((v) => !v)}
                  className={`px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-medium border flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    showThirdsGrid
                      ? 'bg-white/15 text-white border-white/30'
                      : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                  }`}
                  title="Bật/tắt lưới bố cục 3×3"
                >
                  <Grid3X3 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Lưới 3×3</span>
                  <span className="sm:hidden">Lưới</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSafeZoneGuide((v) => !v)}
                  className={`px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-medium border flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    showSafeZoneGuide
                      ? 'bg-white/15 text-white border-white/30'
                      : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                  }`}
                  title="Khung an toàn TikTok 9:16"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Safe-Zone</span>
                  <span className="sm:hidden">Safe</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowTeleprompter((v) => !v)}
                  className={`px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-medium border flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    showTeleprompter
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                      : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                  }`}
                  title="Hiển thị lời thoại nhắc chữ cạnh ống kính"
                >
                  <TypeIcon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Nhắc chữ</span>
                  <span className="sm:hidden">Chữ</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowColorTuning((v) => !v)}
                  className={`px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-medium border flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    showColorTuning
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                      : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                  }`}
                  title="Chỉnh sáng, tương phản & độ ấm màu"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Ánh sáng</span>
                  <span className="sm:hidden">Sáng</span>
                </button>
              </div>
            </div>

            {/* Optional Compact Teleprompter Strip (Strictly OUTSIDE 9:16 frame) */}
            {showTeleprompter && teleprompterScript.trim() && (
              <div className="rounded-xl bg-[#111520] border border-emerald-500/25 px-3 py-1.5 space-y-1 shrink-0">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums text-emerald-300">
                  <span className="whitespace-nowrap truncate">
                    NHẮC CHỮ · {teleprompterWpm} WPM
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (teleprompterScrollRef.current) {
                          teleprompterScrollRef.current.scrollTop = 0;
                        }
                      }}
                      className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer whitespace-nowrap"
                    >
                      Về đầu
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPromptScrolling((v) => !v)}
                      className="px-2 py-0.5 rounded bg-emerald-500 text-black font-bold cursor-pointer whitespace-nowrap"
                    >
                      {isPromptScrolling ? 'Dừng' : 'Chạy chữ'}
                    </button>
                  </div>
                </div>
                <div
                  ref={teleprompterScrollRef}
                  className={`max-h-[48px] overflow-y-auto pr-1 text-slate-100 ${fontSizeClass} select-none`}
                >
                  <p className="whitespace-pre-wrap pb-5">{teleprompterScript}</p>
                </div>
              </div>
            )}

            {/* Optional Exposure Calibration, Cinema Color LUTs & Auto AE/AF Strip */}
            {showColorTuning && (
              <div className="p-2.5 rounded-xl bg-[#111520] border border-white/10 space-y-2 text-[11px] shrink-0">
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
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      autoExposureEnabled
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : 'bg-white/5 border-white/15 text-slate-300'
                    }`}
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    {autoExposureEnabled ? `Tự động sáng: ${autoExposureHint}` : 'Tự động sáng: Tắt'}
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
                    className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] text-slate-300 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" /> Đặt lại gốc
                  </button>
                </div>

                {/* 1-Tap Cinema Color Look Presets */}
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

                <div className="grid grid-cols-3 gap-2.5">
                  <label className="space-y-1">
                    <div className="flex justify-between text-slate-300">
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
                    <div className="flex justify-between text-slate-300">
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
                    <div className="flex justify-between text-slate-300">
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
              </div>
            )}

            {/* PURE UNOBSTRUCTED HARDWARE-ACCELERATED 9:16 VIDEO STAGE */}
            <div className="flex-1 min-h-0 flex items-center justify-center py-0.5">
              <div className="relative h-full max-h-full max-w-full aspect-[9/16] rounded-2xl overflow-hidden bg-black border border-white/20 shadow-[0_16px_50px_rgba(0,0,0,0.9)] flex items-center justify-center">
                {cameraStatus === 'error' && cameraError ? (
                  <div className="p-4 text-center space-y-3 max-w-xs">
                    <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto">
                      <Camera className="w-5 h-5 text-rose-400" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-xs sm:text-sm font-bold text-white">{cameraError.title}</h3>
                      <p className="text-[11px] text-slate-400 leading-relaxed">{cameraError.detail}</p>
                    </div>
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => void startCameraStream()}
                        className="w-full h-10 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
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
                        className="w-full h-10 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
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

                    {focusReticle && (
                      <div
                        key={focusReticle.key}
                        className="absolute w-12 h-12 -ml-6 -mt-6 rounded-xl border-2 border-amber-400 pointer-events-none transition-transform duration-150 scale-95"
                        style={{
                          left: `${Math.round(focusReticle.xPct * 100)}%`,
                          top: `${Math.round(focusReticle.yPct * 100)}%`,
                        }}
                      />
                    )}

                    {(cameraStatus === 'connecting' || isSwitchingLens) && (
                      <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-2 text-xs text-slate-200 pointer-events-none px-4 text-center">
                        <Loader2 className="w-6 h-6 text-amber-400 animate-spin" />
                        <span>
                          {isSwitchingLens
                            ? `Đang chuyển sang ${activeLens === 'front' ? 'Camera Trước' : 'Camera Sau'}...`
                            : 'Đang khởi động ống kính 9:16...'}
                        </span>
                      </div>
                    )}

                    {showThirdsGrid && cameraStatus === 'ready' && (
                      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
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

                    {showSafeZoneGuide && cameraStatus === 'ready' && (
                      <div className="absolute inset-0 pointer-events-none">
                        <div className="absolute top-[11%] left-2.5 right-2.5 bottom-[20%] border border-dashed border-amber-400/45 rounded-xl" />
                      </div>
                    )}

                    {/* IN-FRAME SMART DIRECTION GUIDE & EDGE VECTORS (Zero center-frame obstruction!) */}
                    {showDirectionGuide && cameraStatus === 'ready' && (
                      <>
                        {/* Edge-Anchored Directional Motion Vectors */}
                        <div className="absolute inset-0 pointer-events-none">
                          {activeDirectionGuide.vector === 'pan-right' && (
                            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5 text-amber-400/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] animate-pulse">
                              <ChevronRight className="w-5 h-5" />
                              <ArrowRight className="w-5 h-5 -ml-2" />
                            </div>
                          )}
                          {activeDirectionGuide.vector === 'pan-left' && (
                            <div className="absolute left-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5 text-amber-400/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] animate-pulse">
                              <ArrowLeft className="w-5 h-5" />
                              <ChevronRight className="w-5 h-5 rotate-180 -ml-2" />
                            </div>
                          )}
                          {activeDirectionGuide.vector === 'tilt-up' && (
                            <div className="absolute top-12 left-1/2 -translate-x-1/2 flex flex-col items-center text-amber-400/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] animate-pulse">
                              <ArrowUp className="w-5 h-5" />
                            </div>
                          )}
                          {activeDirectionGuide.vector === 'tilt-down' && (
                            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 flex flex-col items-center text-amber-400/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] animate-pulse">
                              <ArrowDown className="w-5 h-5" />
                            </div>
                          )}
                          {activeDirectionGuide.vector === 'push-in' && (
                            <div className="absolute inset-4 rounded-xl border border-amber-400/35 flex items-center justify-center">
                              <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-amber-400 rounded-tl" />
                              <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-amber-400 rounded-tr" />
                              <div className="absolute bottom-8 left-0 w-3 h-3 border-b-2 border-l-2 border-amber-400 rounded-bl" />
                              <div className="absolute bottom-8 right-0 w-3 h-3 border-b-2 border-r-2 border-amber-400 rounded-br" />
                            </div>
                          )}
                          {activeDirectionGuide.vector === 'pull-out' && (
                            <div className="absolute inset-2.5 rounded-xl border border-sky-400/35 flex items-center justify-center">
                              <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-sky-400 rounded-tl" />
                              <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-sky-400 rounded-tr" />
                              <div className="absolute bottom-8 left-0 w-3 h-3 border-b-2 border-l-2 border-sky-400 rounded-bl" />
                              <div className="absolute bottom-8 right-0 w-3 h-3 border-b-2 border-r-2 border-sky-400 rounded-br" />
                            </div>
                          )}
                          {activeDirectionGuide.vector === 'orbit' && (
                            <>
                              <div className="absolute left-2 top-1/2 -translate-y-1/2 text-emerald-300/85 drop-shadow">
                                <RotateCcw className="w-4 h-4" />
                              </div>
                              <div className="absolute right-2 top-1/2 -translate-y-1/2 text-emerald-300/85 drop-shadow">
                                <RefreshCw className="w-4 h-4" />
                              </div>
                            </>
                          )}
                          {activeDirectionGuide.vector === 'hold' && (
                            <div
                              ref={sweetSpotBracketRef}
                              data-steady="true"
                              className="group absolute top-[22%] bottom-[38%] inset-x-[16%] pointer-events-none"
                            >
                              <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-emerald-400/75 group-data-[steady=false]:border-amber-400/80 transition-colors duration-200 rounded-tl-md" />
                              <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-emerald-400/75 group-data-[steady=false]:border-amber-400/80 transition-colors duration-200 rounded-tr-md" />
                              <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-emerald-400/75 group-data-[steady=false]:border-amber-400/80 transition-colors duration-200 rounded-bl-md" />
                              <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-emerald-400/75 group-data-[steady=false]:border-amber-400/80 transition-colors duration-200 rounded-br-md" />
                            </div>
                          )}
                        </div>

                        {/* Top-Rim 2px Live Scene Progress Hairline */}
                        {recordingState !== 'idle' && (
                          <div className="absolute top-0 inset-x-0 h-[2px] z-20 bg-white/15 pointer-events-none">
                            <div
                              className="h-full bg-amber-400 transition-[width] duration-300"
                              style={{ width: `${Math.round(activeShotProgress01 * 100)}%` }}
                            />
                          </div>
                        )}

                        {/* Top-Rim Translucent Autonomous Direction Cue & Live Stability/Tilt Scrim */}
                        <div className="absolute top-0 inset-x-0 z-10 bg-gradient-to-b from-black/80 via-black/35 to-transparent pt-2 pb-5 px-2 pointer-events-none flex items-start justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (!activeShotCue) {
                                setManualDirectionIndex((i) => (i + 1) % directionPresets.length);
                              }
                            }}
                            className="pointer-events-auto min-w-0 max-w-[70%] px-2 py-1 rounded-lg bg-black/50 backdrop-blur-md border border-white/15 text-left flex items-center gap-1.5 cursor-pointer hover:bg-black/65 transition-colors"
                            title={`${activeDirectionGuide.detailTipVi} (Chạm để đổi cảnh)`}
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
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold text-white truncate leading-tight">
                                {activeShotStepLabel ? `${activeShotStepLabel} · ` : ''}
                                {activeDirectionGuide.shortLabelVi}
                              </p>
                              <p className="text-[10px] text-slate-300 truncate leading-tight flex items-center gap-1">
                                <span ref={motionBadgeRef} className="text-emerald-300 font-medium">
                                  Khung hình ổn định chuẩn
                                </span>
                                <span aria-hidden="true">·</span>
                                <span ref={angleBadgeRef} className="text-slate-300">
                                  Thẳng 0°
                                </span>
                              </p>
                            </div>
                          </button>

                          <div className="pointer-events-auto flex items-center gap-1 shrink-0">
                            {Math.abs(digitalZoom - activeDirectionGuide.recommendedZoom) >= 0.15 && (
                              <button
                                type="button"
                                onClick={() =>
                                  animateSmoothZoomTo(activeDirectionGuide.recommendedZoom, 1400)
                                }
                                className="px-2 py-1 rounded-lg bg-amber-500/90 hover:bg-amber-400 text-black text-[10px] font-extrabold flex items-center gap-0.5 cursor-pointer whitespace-nowrap shadow-md"
                                title="Zoom mượt tới tiêu cự tối ưu cho cảnh này"
                              >
                                <ZoomIn className="w-3 h-3" />
                                {activeDirectionGuide.recommendedZoom.toFixed(1)}×
                              </button>
                            )}
                            {!activeShotCue && (
                              <button
                                type="button"
                                onClick={() => setAutoDirectorEnabled((v) => !v)}
                                className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer whitespace-nowrap backdrop-blur-md ${
                                  autoDirectorEnabled
                                    ? 'bg-emerald-500/85 border-emerald-400 text-black'
                                    : 'bg-black/55 border-white/15 text-slate-300'
                                }`}
                                title="Tự động chuyển cảnh hướng dẫn & zoom mượt theo tiến độ quay"
                              >
                                Auto
                              </button>
                            )}
                          </div>
                        </div>
                      </>
                    )}

                    {/* Transient Precision Focal Zoom HUD (Visible during pinch, wheel, or motorized glide) */}
                    {(zoomHudVisible || isGlidingZoom) && cameraStatus === 'ready' && (
                      <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-10 pointer-events-none px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md border border-amber-400/35 shadow-lg">
                        <span
                          ref={zoomHudReadoutRef}
                          className="text-[11px] font-mono font-bold tabular-nums text-amber-300 whitespace-nowrap"
                        >
                          {digitalZoom.toFixed(1)}× · {activeZoomZone.labelVi}
                        </span>
                      </div>
                    )}

                    {/* BOTTOM-RIM SMART ZOOM DIAL & MOTORIZED RACK ZOOM BAR */}
                    {cameraStatus === 'ready' && (
                      <div className="absolute bottom-2 inset-x-2 z-10 flex flex-col gap-1.5 pointer-events-none">
                        {showZoomSlider && (
                          <div className="pointer-events-auto px-2.5 py-1.5 rounded-xl bg-black/70 backdrop-blur-md border border-white/15 flex items-center gap-2">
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
                            <span className="text-[10px] font-mono tabular-nums text-amber-300 w-10 text-right">
                              {digitalZoom.toFixed(2)}×
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-1.5">
                          <div className="pointer-events-auto flex items-center rounded-xl bg-black/65 backdrop-blur-md border border-white/15 p-0.5 gap-0.5">
                            {ZOOM_PRESETS.map((z) => {
                              const isCurrent = Math.abs(digitalZoom - z) < 0.14;
                              return (
                                <button
                                  key={z}
                                  type="button"
                                  onClick={() => animateSmoothZoomTo(z, 600)}
                                  className={`px-1.5 sm:px-2 py-1 rounded-lg text-[10px] font-mono font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                                    isCurrent
                                      ? 'bg-amber-500 text-black'
                                      : 'text-slate-200 hover:text-white'
                                  }`}
                                >
                                  {z.toFixed(1)}×
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => setShowZoomSlider((v) => !v)}
                              className={`px-1.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap border-l border-white/15 ${
                                showZoomSlider ? 'text-amber-300' : 'text-slate-300 hover:text-white'
                              }`}
                              title="Mở thanh trượt Zoom siêu mịn 1.0× – 3.0×"
                            >
                              {activeZoomZone.shortTag}
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={handleSmartRackToggle}
                            className={`pointer-events-auto px-2.5 py-1 rounded-xl border text-[10px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap backdrop-blur-md shadow-md ${
                              isGlidingZoom
                                ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
                                : digitalZoom < 1.35
                                  ? 'bg-black/65 hover:bg-amber-500 hover:text-black text-amber-300 border-amber-400/40'
                                  : 'bg-black/65 hover:bg-sky-400 hover:text-black text-sky-300 border-sky-400/40'
                            }`}
                            title="Zoom điện ảnh mượt mà tự động trong lúc đang quay"
                          >
                            {isGlidingZoom ? (
                              <>
                                <Square className="w-2.5 h-2.5 fill-current" /> Dừng zoom
                              </>
                            ) : digitalZoom < 1.35 ? (
                              <>
                                <ZoomIn className="w-3 h-3" /> Đẩy mượt
                              </>
                            ) : (
                              <>
                                <ZoomOut className="w-3 h-3" /> Lùi mượt
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {countdownRemaining > 0 && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <span className="text-7xl font-black font-mono tabular-nums text-amber-400 drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)]">
                          {countdownRemaining}
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {lensSwitchNotice && (
              <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-2.5 py-1 text-center shrink-0">
                {lensSwitchNotice}
              </p>
            )}

            {/* STREAMLINED CINEMA THUMB-ZONE DOCK (No redundant Trước/Sau pills) */}
            <div className="p-2.5 sm:p-3 rounded-2xl bg-[#10131C] border border-white/10 space-y-2 shrink-0">
              {/* Clean Non-Clipping Audio, Torch & Voice Auto-Roll Strip */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMicMuted((v) => !v)}
                    className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      micMuted
                        ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                        : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-emerald-400" />}
                    <span>{micMuted ? 'Tắt' : 'Mic'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVoiceClarityEnabled((v) => !v)}
                    className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      voiceClarityEnabled
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" /> Lọc ồn
                  </button>

                  {hwCapabilities.supportsTorch && (
                    <button
                      type="button"
                      onClick={handleToggleTorch}
                      className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium flex items-center justify-center cursor-pointer ${
                        torchEnabled
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                      }`}
                      title="Bật/tắt đèn trợ sáng Camera sau"
                      aria-label="Đèn trợ sáng"
                    >
                      <Flashlight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={cameraStatus !== 'ready' || recordingState !== 'idle' || micMuted}
                  onClick={() => setVoiceAutoArmed((v) => !v)}
                  className={`h-8 px-3 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
                    voiceAutoArmed
                      ? 'bg-emerald-500 text-black border-emerald-400'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                  }`}
                  title="Tự động bấm quay ngay khi bạn cất tiếng nói"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>{voiceAutoArmed ? 'Đang nghe...' : 'Nói quay'}</span>
                </button>
              </div>

              {/* Primary Thumb-Zone Shutter & Flip Bar */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setInspectorTab('takes');
                      setMobileSheetOpen(true);
                    }}
                    className="lg:hidden min-h-[44px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    aria-label="Xem danh sách cảnh quay"
                  >
                    <Film className="w-4 h-4 text-amber-400" />
                    <span className="font-mono tabular-nums">{recordedTakes.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setInspectorTab('director');
                      setMobileSheetOpen(true);
                    }}
                    className="lg:hidden min-h-[44px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    aria-label="Mở AI Đạo Diễn & Kịch bản"
                  >
                    <Sparkles className="w-4 h-4 text-amber-400" /> AI
                  </button>

                  <span className="hidden lg:inline-flex items-center gap-1.5 text-xs text-slate-400">
                    {activeShotCue ? (
                      <>
                        <span className="font-bold text-amber-400">Cảnh {activeShotCue.index}:</span>
                        <span className="truncate max-w-[210px]">{activeShotCue.shotTitle}</span>
                      </>
                    ) : (
                      <span>Chuẩn TikTok Dọc {outputDimLabel}</span>
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {recordingState === 'idle' ? (
                    <button
                      type="button"
                      disabled={cameraStatus !== 'ready' || countdownRemaining > 0 || isSwitchingLens}
                      onClick={handleStartRecordClick}
                      className="h-12 px-5 sm:px-6 rounded-full bg-rose-600 hover:bg-rose-500 active:scale-[0.98] disabled:opacity-45 text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-[0_0_24px_rgba(225,29,72,0.45)] cursor-pointer transition-transform whitespace-nowrap shrink-0"
                    >
                      <span className="w-3.5 h-3.5 rounded-full bg-white ring-2 ring-white/30" />
                      {countdownRemaining > 0 ? `${countdownRemaining}s` : 'Quay 9:16'}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handlePauseResumeRecording}
                        className="h-12 px-4 rounded-full bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        {recordingState === 'paused' ? (
                          <>
                            <Play className="w-4 h-4" /> Tiếp
                          </>
                        ) : (
                          <>
                            <Pause className="w-4 h-4" /> Tạm dừng
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleStopRecording}
                        className="h-12 px-4 sm:px-5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" /> Dừng & Lưu
                      </button>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  disabled={recordingState !== 'idle' || isSwitchingLens}
                  onClick={handleFlipFrontBack}
                  className="min-h-[44px] min-w-[44px] px-3 sm:px-3.5 rounded-xl bg-white/10 hover:bg-white/15 active:scale-95 border border-white/20 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 transition-all whitespace-nowrap shrink-0"
                  title={activeLens === 'front' ? 'Đang dùng Camera Trước — Bấm để đổi sang Camera Sau' : 'Đang dùng Camera Sau — Bấm để đổi sang Camera Trước'}
                  aria-label={activeLens === 'front' ? 'Đổi sang Camera Sau' : 'Đổi sang Camera Trước'}
                >
                  <SwitchCamera
                    className={`w-4 h-4 text-amber-400 transition-transform duration-200 ${
                      isSwitchingLens ? 'rotate-180' : ''
                    }`}
                  />
                  <span className="hidden sm:inline">
                    {activeLens === 'front' ? 'Sang Sau' : 'Sang Trước'}
                  </span>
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
            <div className="lg:hidden absolute inset-0 z-30 bg-black/70 backdrop-blur-xs flex flex-col justify-end">
              <div className="w-full max-h-[80vh] bg-[#10131C] border-t border-white/15 rounded-t-2xl flex flex-col overflow-hidden shadow-2xl">
                {renderInspectorBody()}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
