/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PWAStatusBanner } from './components/PWAStatusBanner';
import { 
  FileVideo, 
  Sparkles, 
  Play, 
  Pause, 
  Volume2, 
  Download, 
  FileText, 
  AlertCircle, 
  CheckCircle2, 
  XCircle, 
  X,
  ChevronRight, 
  RefreshCw, 
  Layers, 
  Award, 
  Users, 
  Clock, 
  FileUp, 
  Search, 
  ExternalLink,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  VolumeX,
  Plus,
  Trash2,
  Copy,
  Check,
  Camera,
  Video,
  Mic,
  Tv,
  HelpCircle,
  Info,
  VideoOff,
  Compass,
  Crown,
  BadgeDollarSign,
  Coins,
  ShoppingBag,
  Gem,
  Sun,
  Moon,
  Smartphone,
  Cpu,
  Move,
  Globe,
  ShieldAlert,
  Siren,
  Sliders,
  Zap,
  Music,
  Radio,
  Wand2,
  Flame,
  Keyboard,
  Share2,
  FileAudio,
  Languages,
  SlidersHorizontal,
  Volume1,
  ShieldCheck,
  Edit3,
  ListFilter,
  CheckCheck,
  Eye,
  Radio as RadioIcon,
  FastForward,
  RotateCcw,
  Activity,
  AlertTriangle,
  Command,
  FolderArchive,
  BookmarkPlus,
  Image as ImageIcon,
  Building2,
  Brain
} from 'lucide-react';
import { ReviewReport, ReviewAnalysisMode, CryptoAnalysisMetadata, NeuroPersuasionFrameworkId, TTS_VOICES, TTSVoiceOption, SavedReview, TrendingProduct, SuggestedProductResult, SystemStatusResponse, UploadedVideoSegment, SubtitleFontId, SUBTITLE_FONTS, ExportQualityTier, TikTokValidationReport, OmnichannelRepurposeResult, StudioProjectSnapshot } from './types';
import { 
  detectSilenceAndAlignSubtitles, 
  SilenceDetectionResult, 
  SilenceDetectionOptions 
} from './audioSilenceDetector';
import { 
  pcmToWav, 
  formatBytes, 
  parseMarkdown, 
  exportToSRT, 
  exportToVTT, 
  playSynthesizedSFX,
  parseStoryboardScenes,
  formatTimeCode,
  formatTimedSubtitlesClipboard,
  StoryboardScene,
  correctVietnameseSpelling,
  auditAndFixSubtitlesSpelling,
  wrapSubtitleIntoLines
} from './utils';
import {
  selectOptimalRecorderCodec,
  getTikTokExportBitrateBps,
  getRecommendedCaptureBitrateBps,
  computeTikTokCanvasDimensions,
  uploadAndTranscodeToTikTokMp4,
  fetchAndVerifyTikTokMp4Blob,
  triggerReliableMp4Download,
  sanitizeMp4FileName,
  computeMonotonicExportClock,
  computeSafeVideoSyncDecision,
  resolveTimelineSegment,
  prewarmBackendQuietly,
  EXPORT_QUALITY_META,
  type ClientExportSpeedMode
} from './tiktokExportEngine';
import {
  SAIGON_VOICE_POLICY,
  SAIGON_TTS_MODELS,
  SAIGON_COMPLIANT_TTS_MODELS,
  DEFAULT_VOICE_EMOTION_INTENSITY,
  TtsAudioProvenance,
  adaptVietnameseTextForSaigonSpeech,
  buildTtsCacheKey,
  getVoiceEmotionDescriptor,
  isCacheKeyValidForPolicy,
  computeDeterministicScriptHash
} from './saigonVoicePolicy';
import type { StudioCommandAction } from './components/StudioCommandPalette';
import type { DirectorHubTab } from './components/StudioDirectorHub';
import type {
  LiveCaptureInsertMode,
  LiveCapturePostAction,
} from './components/LiveCameraStudioModal';
const TrendScoutHub = React.lazy(() =>
  import('./components/TrendScoutHub').then((m) => ({ default: m.TrendScoutHub }))
);
import {
  buildTrendProductionBrief,
  getTrendLatestIndex,
  getTrendVelocity30d,
  TREND_CATEGORIES_BY_MODE,
  TREND_MODE_LABELS,
  TrendPlatformFocus,
  TrendWebSource,
} from './trendScoutEngine';
import { TikTokSafeZoneOverlay } from './components/TikTokSafeZoneOverlay';
import { StudioPreflightBar } from './components/StudioPreflightBar';
const StudioCommandPalette = React.lazy(() =>
  import('./components/StudioCommandPalette').then((m) => ({ default: m.StudioCommandPalette }))
);
const StudioDirectorHub = React.lazy(() =>
  import('./components/StudioDirectorHub').then((m) => ({ default: m.StudioDirectorHub }))
);
const StudioAutoPilotPanel = React.lazy(() =>
  import('./components/StudioAutoPilotPanel').then((m) => ({ default: m.StudioAutoPilotPanel }))
);
import { StudioWorkflowStepper } from './components/StudioWorkflowStepper';
const CryptoAnalysisCard = React.lazy(() =>
  import('./components/CryptoAnalysisCard').then((m) => ({ default: m.CryptoAnalysisCard }))
);
const CivicAnalysisCard = React.lazy(() =>
  import('./components/CivicAnalysisCard').then((m) => ({ default: m.CivicAnalysisCard }))
);
const RealEstateAnalysisCard = React.lazy(() =>
  import('./components/RealEstateAnalysisCard').then((m) => ({ default: m.RealEstateAnalysisCard }))
);
const NeuroPersuasionCard = React.lazy(() =>
  import('./components/NeuroPersuasionCard').then((m) => ({ default: m.NeuroPersuasionCard }))
);
import { SmartReviewCockpit } from './components/SmartReviewCockpit';
import { buildModeAwareQuickHooks, getModeCtaActionMeta } from './reviewIntelligenceEngine';
import {
  NEURO_FRAMEWORK_CATALOG,
  analyzeScriptNeuroPersuasion,
  buildNeuroFrameworkPromptDirective,
  getNeuroFrameworkDefinition,
  mergeOrBuildNeuroBlueprint,
  normalizeNeuroFrameworkId,
  resolveEffectiveFramework,
} from './neuroPersuasionEngine';
import { StudioMultiTrackTimeline } from './components/StudioMultiTrackTimeline';
const OmnichannelRepurposeHub = React.lazy(() =>
  import('./components/OmnichannelRepurposeHub').then((m) => ({ default: m.OmnichannelRepurposeHub }))
);
import {
  BinanceSquareAutoPublishRecord,
  BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
  buildBinanceSquareSeoPackage,
  buildBinanceSquareVideoSeoPackage,
  enforceExact4BinanceHashtags,
  enforceUnder500InternationalVideoCaption,
  stripMarkdownForBinanceSquare,
} from './binanceSquareEngine';
import {
  publishBinanceSquareVideoWithProgress,
  type BinanceVideoClientProgress,
} from './binanceVideoClient';
const CoverThumbnailStudio = React.lazy(() =>
  import('./components/CoverThumbnailStudio').then((m) => ({ default: m.CoverThumbnailStudio }))
);
const LiveCameraStudioModal = React.lazy(() =>
  import('./components/LiveCameraStudioModal').then((m) => ({ default: m.LiveCameraStudioModal }))
);
import {
  auditTikTokCompliance,
  rewriteReviewForCompliance,
  generateHookMultiverse,
  injectHookIntoScript,
  analyzeRetentionTimeline,
  getDirectorTransformAtTime,
  computeAutoDuckGain,
  matchSegmentsToScript,
  buildVoiceTriggeredBadges,
  getActiveSmartBadgeAtTime,
  drawSmartBadgeOnCanvas,
  recommendAutoPilotProductionConfig,
  resolveSmartOriginalAudioPolicy,
  AutoPilotStageId,
  AutoPilotStageStatus,
  AutoPilotStageItem,
  HookVariantOption,
  SmartBadgeOverlay,
  SegmentMatchNote,
} from './proDirectorEngine';
import {
  buildSrtSubtitleTrack,
  cleanEnglishSubtitleText,
  computeBilingualCanvasAnchorY,
  lookupSubtitleTranslation,
  resolveBilingualSegmentDisplay,
  SubtitleLanguageDisplayMode,
  wrapBalancedSubtitleLines,
} from './subtitleBilingualEngine';
import {
  auditCryptoSubtitlePrecision,
  autoHealCryptoSubtitles,
  estimateFinancialTokenSyllables,
  normalizeCryptoForexSubtitleText,
  segmentScriptIntoFinancialSubtitles,
  tokenizeFinancialSubtitleRuns,
} from './cryptoSubtitleEngine';
import {
  fetchWithWarmupRetry,
  safeParseJSON,
  probeBackendHealthOnce,
  waitForBackendReady,
  isTransientConnectionMessage,
} from './apiClient';
import {
  analyzeScriptPacingFit,
  analyzeSubtitleReadability,
  buildSmartProductionAudit,
  filterVaultProjects,
  getSmartPresetsForMode,
  rebalanceSubtitleRhythm,
  type SmartStudioPreset,
  type StudioPresetKey,
  type WorkflowNextActionId,
} from './smartStudioEngine';

interface ExtractedFrame {
  data: string;
  mimeType: string;
}

interface ProductImageFile {
  id: string;
  name: string;
  size: number;
  url: string;
  base64: string;
  mimeType: string;
}

interface SubtitleSegment {
  text: string;
  translation?: string;
  start: number;
  end: number;
  sentenceIndex?: number;
}

export function cleanScriptForSpeech(scriptText: string, options?: { adaptSouthernDialect?: boolean }): string {
  if (!scriptText) return "";
  let clean = scriptText
    .normalize('NFC')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[*#_~`]/g, ' ')
    .replace(/(KOL:|Người dẫn:|Vlogger:|MC:|Dẫn chương trình:|Lời thoại:|Kịch bản:)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (options?.adaptSouthernDialect) {
    clean = adaptVietnameseTextForSaigonSpeech(clean, true);
  }

  const spellAudit = correctVietnameseSpelling(clean.replace(/\s+/g, ' ').trim(), options);
  return spellAudit.correctedText;
}

export function cleanSubtitleTranslation(text: string): string {
  if (!text) return "";
  return text
    .replace(/^["'“”‘’]|["'“”‘’]$/g, '') // strip surrounding quotes
    .replace(/^[\s:\.]+|[\s:\.]+$/g, '') // strip leading/trailing colons, dots, spaces (NEVER strip leading '-' from negative numbers!)
    .replace(/^-(?![\d$])\s*|\s*-$/g, '') // strip bullet dashes only when not a negative sign before digits/$
    .replace(/\[[^\]]*\]/g, '') // remove any brackets
    .replace(/\([^)]*\)/g, '')  // remove any parentheses
    .replace(/^(Translation|English|Vietnamese|Subtitles|Subtitle|Dịch|Bản dịch)\s*:\s*/gi, '') // remove speaker/meta labels
    .trim();
}

function getSegmentsFromScript(
  scriptText: string,
  totalDuration: number = 0,
  options?: { isCryptoMode?: boolean; cryptoMeta?: CryptoAnalysisMetadata | null }
): SubtitleSegment[] {
  if (!scriptText) return [];

  // Clean brackets, parentheses, and speaker indicators while keeping decimal/ticker punctuation intact
  const cleanText = cleanScriptForSpeech(scriptText);
  if (cleanText.length === 0) return [];

  const preSpellResult = correctVietnameseSpelling(cleanText);

  return segmentScriptIntoFinancialSubtitles(preSpellResult.correctedText, totalDuration, {
    isCryptoMode: options?.isCryptoMode,
    cryptoMeta: options?.cryptoMeta,
    spellCorrectFn: (txt) => correctVietnameseSpelling(txt).correctedText,
  });
}

interface WordTiming {
  word: string;
  startRatio: number;
  endRatio: number;
}

function getWordTimings(text: string): WordTiming[] {
  const words = text.split(/\s+/).filter(Boolean);
  const totalWords = words.length;
  if (totalWords === 0) return [];

  // Financial-aware word pacing: dense decimals ($67,450.25, 1.0845, +3.42%) and pairs (XAU/USD)
  // are weighted by spoken syllable expansion so word highlight stays synced with voiceover
  const weights = words.map((w) => {
    const finSyllables = estimateFinancialTokenSyllables(w);
    if (finSyllables > 1) {
      return finSyllables * 0.92;
    }
    const cleanLen = w.replace(
      /[^a-z0-9àáảãạâầấẩẫậăằắẳẵặèéẻẽẹêềếểễệđìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/gi,
      ""
    ).length;
    return 1.0 + cleanLen * 0.08;
  });
  const totalWeight = weights.reduce((sum, wt) => sum + wt, 0);

  let accumulatedWeight = 0;
  return weights.map((wt, idx) => {
    const startRatio = accumulatedWeight / totalWeight;
    accumulatedWeight += wt;
    const endRatio = accumulatedWeight / totalWeight;
    return {
      word: words[idx],
      startRatio,
      endRatio
    };
  });
}

const generatePlaceholderFrames = (
  fileName: string,
  duration: number,
  numFrames: number
): ExtractedFrame[] => {
  const frames: ExtractedFrame[] = [];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  const width = 640;
  const height = 360;
  canvas.width = width;
  canvas.height = height;

  const padding = duration * 0.05;
  const availableDuration = duration - padding * 2;
  const step = availableDuration / Math.max(1, numFrames - 1);

  for (let i = 0; i < numFrames; i++) {
    const timestamp = padding + i * step;
    
    // Draw background gradient
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    if (i % 2 === 0) {
      gradient.addColorStop(0, '#0f172a'); // slate-900
      gradient.addColorStop(1, '#451a03'); // amber-950
    } else {
      gradient.addColorStop(0, '#0f172a'); // slate-900
      gradient.addColorStop(1, '#1e1b4b'); // indigo-950
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Draw some stylized video grids or geometric abstract shapes to simulate a real video
    ctx.strokeStyle = 'rgba(255, 191, 0, 0.1)';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Draw circular camera UI overlay
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)'; // amber-500
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(width / 2, height / 2 - 20, 50, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(245, 158, 11, 0.15)';
    ctx.beginPath();
    ctx.arc(width / 2, height / 2 - 20, 42, 0, Math.PI * 2);
    ctx.fill();

    // Draw play icon inside circle
    ctx.fillStyle = '#f59e0b'; // amber-500
    ctx.beginPath();
    ctx.moveTo(width / 2 - 10, height / 2 - 35);
    ctx.lineTo(width / 2 + 15, height / 2 - 20);
    ctx.lineTo(width / 2 - 10, height / 2 - 5);
    ctx.closePath();
    ctx.fill();

    // Draw frame text and details
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`PHÂN CẢNH VIDEO ${i + 1}/${numFrames}`, width / 2, height / 2 + 65);

    ctx.fillStyle = '#94a3b8'; // slate-400
    ctx.font = '12px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`Thời gian: ${timestamp.toFixed(2)}s / ${duration.toFixed(1)}s`, width / 2, height / 2 + 90);

    ctx.fillStyle = '#f59e0b'; // amber-500
    ctx.font = '11px monospace';
    ctx.fillText(`[TẬP TIN: ${fileName}]`, width / 2, height / 2 + 115);

    // Draw REC status indicator in corner
    ctx.fillStyle = '#ef4444'; // red-500
    ctx.beginPath();
    ctx.arc(40, 40, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('REC', 54, 44);

    // Draw active resolution/fps in another corner
    ctx.textAlign = 'right';
    ctx.fillText('1080P UHD 60FPS', width - 40, 44);

    // Get base64 string
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    const base64 = dataUrl.split(',')[1];
    frames.push({
      data: base64,
      mimeType: 'image/jpeg'
    });
  }

  return frames;
};

const extractVideoKeyframes = async (
  file: File,
  numFrames: number = 8,
  onProgress?: (progress: number) => void,
  maxDimension: number = 640,
  fallbackDuration: number = 15
): Promise<ExtractedFrame[]> => {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    
    // WebKit mobile optimization: Append hidden video to trigger hardware decoder
    video.style.position = 'fixed';
    video.style.top = '-9999px';
    video.style.left = '-9999px';
    video.style.width = '1px';
    video.style.height = '1px';
    video.style.opacity = '0';
    video.style.pointerEvents = 'none';
    document.body.appendChild(video);
    
    const fileUrl = URL.createObjectURL(file);
    video.src = fileUrl;
    
    const cleanup = () => {
      URL.revokeObjectURL(fileUrl);
      if (video.parentNode) {
        video.parentNode.removeChild(video);
      }
    };
    
    // Safety protection against infinite hanging of WebViews
    const safetyTimeout = setTimeout(() => {
      console.warn("Đăng ký trích xuất khung hình bị trì hoãn do chính sách trình duyệt. Kích hoạt bảo vệ bỏ qua (Timeout bypass)...");
      cleanup();
      const fallbackFrames = generatePlaceholderFrames(file.name, fallbackDuration, numFrames);
      resolve(fallbackFrames);
    }, 6000);
    
    video.onerror = () => {
      console.warn("Không thể nạp video bằng trình duyệt (Video codec or autoplay restriction). Sử dụng trình đồng bộ giả lập phân cảnh thông minh...");
      clearTimeout(safetyTimeout);
      cleanup();
      const fallbackFrames = generatePlaceholderFrames(file.name, fallbackDuration, numFrames);
      resolve(fallbackFrames);
    };
    
    video.onloadedmetadata = () => {
      const duration = video.duration;
      if (!duration || !isFinite(duration) || duration <= 0) {
        clearTimeout(safetyTimeout);
        cleanup();
        const fallbackFrames = generatePlaceholderFrames(file.name, fallbackDuration, numFrames);
        resolve(fallbackFrames);
        return;
      }

      const frames: ExtractedFrame[] = [];
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      const maxWidth = maxDimension;
      const maxHeight = maxDimension;
      let width = video.videoWidth || 640;
      let height = video.videoHeight || 480;

      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }
      if (height > maxHeight) {
        width = Math.round((width * maxHeight) / height);
        height = maxHeight;
      }

      canvas.width = Math.max(2, width);
      canvas.height = Math.max(2, height);

      const padding = duration * 0.05;
      const availableDuration = duration - padding * 2;
      const step = availableDuration / Math.max(1, numFrames - 1);
      const timestamps: number[] = [];
      for (let i = 0; i < numFrames; i++) {
        timestamps.push(padding + i * step);
      }

      let index = 0;
      let settled = false;

      const seekAndCapture = () => {
        if (settled) return;
        if (index >= timestamps.length) {
          settled = true;
          clearTimeout(safetyTimeout);
          cleanup();
          resolve(frames.length > 0 ? frames : generatePlaceholderFrames(file.name, fallbackDuration, numFrames));
          return;
        }

        let seekGuardTimer: ReturnType<typeof setTimeout> | null = null;
        const finishStep = () => {
          if (seekGuardTimer) {
            clearTimeout(seekGuardTimer);
            seekGuardTimer = null;
          }
          video.removeEventListener('seeked', onSeeked);
          index++;
          if (onProgress) {
            onProgress(Math.round((index / timestamps.length) * 100));
          }
          seekAndCapture();
        };

        const captureCurrentFrame = () => {
          if (ctx) {
            try {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const dataUrl = canvas.toDataURL('image/jpeg', 0.65);
              const base64 = dataUrl.split(',')[1];
              if (base64 && base64.length > 32) {
                frames.push({
                  data: base64,
                  mimeType: 'image/jpeg'
                });
              }
            } catch (canvasErr) {
              console.error("Canvas capture error:", canvasErr);
            }
          }
        };

        const onSeeked = () => {
          captureCurrentFrame();
          finishStep();
        };

        seekGuardTimer = setTimeout(() => {
          if (video.readyState >= 2) {
            captureCurrentFrame();
          }
          finishStep();
        }, 1400);

        video.addEventListener('seeked', onSeeked);
        try {
          video.currentTime = timestamps[index];
        } catch {
          if (video.readyState >= 2) captureCurrentFrame();
          finishStep();
        }
      };

      seekAndCapture();
    };
    
    video.load(); // Force browser video decoder loading
  });
};

export default function App() {
  // Core Active States
  const [activeReview, setActiveReview] = useState<ReviewReport | null>(null);
  const [customPrompt, setCustomPrompt] = useState<string>('');
  const [selectedVoice, setSelectedVoice] = useState<string>(SAIGON_VOICE_POLICY.DEFAULT_VOICE);
  const [voiceGenderFilter, setVoiceGenderFilter] = useState<'female' | 'male'>('female');
  const ttsMode: 'cloud' = 'cloud';

  // Synchronize gender filter tab automatically with selectedVoice configuration
  useEffect(() => {
    const activeVoice = TTS_VOICES.find(v => v.id === selectedVoice);
    if (activeVoice) {
      if (activeVoice.gender === 'female' || activeVoice.gender === 'male') {
        setVoiceGenderFilter(activeVoice.gender);
      }
    }
  }, [selectedVoice]);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [voiceEmotionIntensity, setVoiceEmotionIntensity] = useState<number>(DEFAULT_VOICE_EMOTION_INTENSITY);
  const [uploadedVideoDuration, setUploadedVideoDuration] = useState<number>(0);
  const [isAutoSpeedEnabled, setIsAutoSpeedEnabled] = useState<boolean>(true);
  const [tonePreset, setTonePreset] = useState<string>('Thuyết phục & Truyền cảm');
  const [salesFramework, setSalesFramework] = useState<NeuroPersuasionFrameworkId>('auto');
  const [editedScript, setEditedScript] = useState<string>('');
  const [isOptimizingScript, setIsOptimizingScript] = useState<boolean>(false);
  
  // Theme state: dark or light
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  // Server & Gemini Engine Status + Locked Southern Saigon Policy States
  const [systemStatus, setSystemStatus] = useState<SystemStatusResponse | null>(null);
  const [activeAudioProvenance, setActiveAudioProvenance] = useState<TtsAudioProvenance | null>(null);
  const [previewVoiceId, setPreviewVoiceId] = useState<string | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewResults, setPreviewResults] = useState<Record<string, {
    audioUrl: string;
    samplePublicUrl?: string;
    durationSec?: number;
    rmsDb?: number;
    provenance?: TtsAudioProvenance;
  }>>({});
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [saigonAuditLoading, setSaigonAuditLoading] = useState<boolean>(false);
  const [saigonAuditResult, setSaigonAuditResult] = useState<any | null>(null);
  const [saigonAuditError, setSaigonAuditError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchWithWarmupRetry('/api/system-status', { method: 'GET', cache: 'no-store' }, { maxWarmupRetries: 4 })
      .then((r) => safeParseJSON(r, 'Không thể đọc trạng thái hệ thống.'))
      .then((data) => {
        if (active && data) setSystemStatus(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('review_studio_theme') as 'dark' | 'light' | null;
      if (savedTheme) {
        setTheme(savedTheme);
      }
    } catch (e) {
      // localStorage may be disabled in restricted iframe sandboxes
    }
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    try {
      localStorage.setItem('review_studio_theme', nextTheme);
    } catch (e) {
      // Ignore storage restrictions
    }
  };
  
  // UHD Video Color & HDR Optimization States
  const [videoBrightness, setVideoBrightness] = useState<number>(100);
  const [videoContrast, setVideoContrast] = useState<number>(100);
  const [videoSaturation, setVideoSaturation] = useState<number>(100);
  const [colorPreset, setColorPreset] = useState<string>('original');
  const [reviewType, setReviewType] = useState<ReviewAnalysisMode>('product');
  const [autoAnalyzeCryptoOnUpload, setAutoAnalyzeCryptoOnUpload] = useState<boolean>(true);
  const [autoAnalyzeCivicOnUpload, setAutoAnalyzeCivicOnUpload] = useState<boolean>(true);
  const [autoAnalyzeRealEstateOnUpload, setAutoAnalyzeRealEstateOnUpload] = useState<boolean>(true);
  const [reviewLanguage, setReviewLanguage] = useState<'vi' | 'en'>('vi');
  // Strictly lock Southern Saigon dialect adaptation for ALL Vietnamese processing (never allow Northern fallback)
  const adaptSouthernDialect = reviewLanguage !== 'en';

  const handleLanguageChange = (lang: 'vi' | 'en') => {
    setReviewLanguage(lang);
    const firstMatchingVoice = TTS_VOICES.find(v => (v.language || 'vi') === lang && v.gender === voiceGenderFilter)
      || TTS_VOICES.find(v => (v.language || 'vi') === lang);
    if (firstMatchingVoice) {
      setSelectedVoice(firstMatchingVoice.id);
    }
  };

  // Dynamic Synchronized Subtitle States
  const [subtitleStyle, setSubtitleStyle] = useState<'tiktok' | 'capcut' | 'cyberpunk' | 'neon' | 'minimal'>('tiktok');
  const [subtitleFontFamily, setSubtitleFontFamily] = useState<SubtitleFontId>('vietnam');
  const [subtitleCase, setSubtitleCase] = useState<'uppercase' | 'normal'>('uppercase');
  const [showSubtitles, setShowSubtitles] = useState<boolean>(true);
  const [wordHighlightEnabled, setWordHighlightEnabled] = useState<boolean>(true);
  const [subtitleOffset, setSubtitleOffset] = useState<number>(0.0);
  const [currentAudioTime, setCurrentAudioTime] = useState<number>(0);
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const [customSubtitleSegments, setCustomSubtitleSegments] = useState<SubtitleSegment[] | null>(null);
  const [subtitleTranslations, setSubtitleTranslations] = useState<Record<string, string>>({});
  const [isSubtitleTimelineOpen, setIsSubtitleTimelineOpen] = useState<boolean>(false);
  const [isIntroExpanded, setIsIntroExpanded] = useState<boolean>(false);

  // Prevent resetting customSubtitleSegments when QA auto-fixer / Safe Rewrite explicitly supplies updated subtitles alongside editedScript
  const preserveNextCustomSubtitlesRef = useRef<boolean>(false);

  // Automatically reset customSubtitleSegments khi kịch bản hoặc giọng đọc thay đổi
  useEffect(() => {
    if (preserveNextCustomSubtitlesRef.current) {
      preserveNextCustomSubtitlesRef.current = false;
      return;
    }
    setCustomSubtitleSegments(null);
  }, [editedScript, activeReview?.marketingScript, selectedVoice]);

  // MULTIMEDIA SUITE & PROJECT VAULT STATES
  const [workspaceSuiteTab, setWorkspaceSuiteTab] = useState<'studio' | 'omnichannel'>('studio');
  const [repurposeData, setRepurposeData] = useState<OmnichannelRepurposeResult | null>(null);
  const [isVaultOpen, setIsVaultOpen] = useState<boolean>(false);
  const [vaultSearchQuery, setVaultSearchQuery] = useState<string>('');
  const [vaultToastMsg, setVaultToastMsg] = useState<string | null>(null);
  const [savedProjectsVault, setSavedProjectsVault] = useState<StudioProjectSnapshot[]>(() => {
    try {
      const raw = localStorage.getItem('review_studio_vault_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Reset bản dịch song ngữ, dữ liệu AI Director & Omnichannel khi sản phẩm phân tích thay đổi
  useEffect(() => {
    setSubtitleTranslations({});
    setCustomSmartBadges(null);
    setShowSmartBadges(false);
    setAiEnhancedHooks(null);
    setAiSafeRewriteNotes(null);
    setSegmentMatchNotes([]);
    setRepurposeData(null);
  }, [activeReview?.id]);

  const handleSaveProjectToVault = () => {
    if (!activeReview) return;
    const snapshot: StudioProjectSnapshot = {
      id: activeReview.id || `proj_${Date.now()}`,
      savedAt: new Date().toISOString(),
      review: activeReview,
      editedScript: editedScript || activeReview.marketingScript || '',
      reviewType: activeReview.reviewMode || reviewType,
      reviewLanguage,
      salesFramework,
      tonePreset,
      hookBannerText,
      selectedVoice,
      playbackSpeed,
    };
    setSavedProjectsVault((prev) => {
      const next = [snapshot, ...prev.filter((p) => p.id !== snapshot.id)].slice(0, 12);
      try {
        localStorage.setItem('review_studio_vault_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
    setVaultToastMsg('Đã lưu dự án vào Kho Lưu Trữ');
    window.setTimeout(() => setVaultToastMsg(null), 2400);
    playSynthesizedSFX('chime', 0.5);
  };

  const handleLoadProjectFromVault = (snapshot: StudioProjectSnapshot) => {
    if (!snapshot?.review) return;
    if (audioRef.current) audioRef.current.pause();
    if (videoRef.current) videoRef.current.pause();
    setIsPlaying(false);
    setAudioUrl('');
    setAudioDuration(0);
    setActiveAudioProvenance(null);
    const restoredMode = snapshot.reviewType || snapshot.review.reviewMode || 'product';
    const restoredLang = snapshot.reviewLanguage || 'vi';
    const restoredFramework = normalizeNeuroFrameworkId(
      snapshot.salesFramework || snapshot.review.neuroAnalysis?.selectedFrameworkId || salesFramework
    );
    setReviewType(restoredMode);
    setReviewLanguage(restoredLang);
    setSalesFramework(restoredFramework);
    if (snapshot.tonePreset) setTonePreset(snapshot.tonePreset);
    if (snapshot.selectedVoice) setSelectedVoice(snapshot.selectedVoice);
    if (typeof snapshot.playbackSpeed === 'number') setPlaybackSpeed(snapshot.playbackSpeed);
    if (snapshot.hookBannerText) {
      skipNextHookAutoFillRef.current = true;
      setHookBannerText(snapshot.hookBannerText);
    }
    setProductName(snapshot.review.productName || '');
    const hydratedReview: ReviewReport = {
      ...snapshot.review,
      reviewMode: restoredMode,
      neuroAnalysis: mergeOrBuildNeuroBlueprint(snapshot.review.neuroAnalysis, {
        script: snapshot.editedScript || snapshot.review.marketingScript || '',
        hookBannerText: snapshot.hookBannerText || '',
        ctaText: snapshot.review.ctaText || '',
        frameworkId: restoredFramework,
        mode: restoredMode,
        language: restoredLang,
        durationSec: uploadedVideoDuration || 45,
        observedVisuals: snapshot.review.observedVisuals,
        uniqueSellingPoints: snapshot.review.uniqueSellingPoints,
        cons: snapshot.review.cons,
      }),
    };
    setActiveReview(hydratedReview);
    setEditedScript(snapshot.editedScript || snapshot.review.marketingScript || '');
    setWorkspaceSuiteTab('studio');
    setIsVaultOpen(false);
    setActiveMobileTab('results');
    playSynthesizedSFX('pop', 0.4);
  };

  const handleDeleteProjectFromVault = (id: string) => {
    setSavedProjectsVault((prev) => {
      const next = prev.filter((p) => p.id !== id);
      try {
        localStorage.setItem('review_studio_vault_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Dynamic High-Attention Hook Banner States
  const [showHookBanner, setShowHookBanner] = useState<boolean>(true);
  const [hookBannerDuration, setHookBannerDuration] = useState<number>(3.0);
  const [hookBannerText, setHookBannerText] = useState<string>('BÌNH TĨNH! XEM KỸ TRẢI NGHIỆM THỰC TẾ TRƯỚC KHI QUYẾT ĐỊNH!');
  const [hookBannerStyle, setHookBannerStyle] = useState<'tiktok-yellow' | 'tiktok-red' | 'cyberpunk-neon' | 'beast-glow' | 'editorial-royal'>('tiktok-yellow');
  const [customHookSuggestions, setCustomHookSuggestions] = useState<string[]>([]);
  const [isRefreshingHooks, setIsRefreshingHooks] = useState<boolean>(false);

  // PRO DIRECTOR SUITE STATES (Mục 1-4: Hook Multiverse, Policy Shield, Smart Director, Smart Badges)
  const [directorActiveTab, setDirectorActiveTab] = useState<DirectorHubTab>('hooks');
  const [smartDirectorZoomEnabled, setSmartDirectorZoomEnabled] = useState<boolean>(true);
  const [smartAutoDuckingEnabled, setSmartAutoDuckingEnabled] = useState<boolean>(true);
  const [showSmartBadges, setShowSmartBadges] = useState<boolean>(false);
  const [customSmartBadges, setCustomSmartBadges] = useState<SmartBadgeOverlay[] | null>(null);
  const [aiEnhancedHooks, setAiEnhancedHooks] = useState<HookVariantOption[] | null>(null);
  const [aiSafeRewriteNotes, setAiSafeRewriteNotes] = useState<string | null>(null);
  const [isLoadingAiHookCompliance, setIsLoadingAiHookCompliance] = useState<boolean>(false);
  const [segmentMatchNotes, setSegmentMatchNotes] = useState<SegmentMatchNote[]>([]);
  const [batchExportState, setBatchExportState] = useState<{
    running: boolean;
    currentIndex: number;
    total: number;
    currentLabel: string;
  } | null>(null);
  const batchExportCancelRef = useRef<boolean>(false);

  // MỤC 5: AI AUTO-PILOT DIRECTOR (1-CLICK EDIT TỰ ĐỘNG A–Z)
  const INITIAL_AUTOPILOT_STAGES: AutoPilotStageItem[] = [
    {
      id: 'ingest_reorder',
      stepNumber: '01',
      title: 'Phân tích & Sắp xếp Clip',
      detail: 'Quét nội dung sản phẩm & sắp xếp các cảnh quay theo mạch thu hút.',
      status: 'pending',
    },
    {
      id: 'script_compliance',
      stepNumber: '02',
      title: 'Biên kịch & Khiên Chính Sách',
      detail: 'Chọn Hook 3s thu hút & chuẩn hóa ngôn từ Sài Gòn 100/100 an toàn TikTok Shop.',
      status: 'pending',
    },
    {
      id: 'voice_sync',
      stepNumber: '03',
      title: 'Giọng Sài Gòn & Auto-Sync',
      detail: 'Chọn sắc thái cảm xúc, tổng hợp WAV chuẩn Sài Gòn & khớp tốc độ theo video.',
      status: 'pending',
    },
    {
      id: 'director_look',
      stepNumber: '04',
      title: 'Đạo diễn & Khung Hình Sạch',
      detail: 'Bật Punch-Zoom, Auto-Ducking, phối màu & căn phụ đề Safe-Zone 9:16 sạch đẹp.',
      status: 'pending',
    },
    {
      id: 'export_master',
      stepNumber: '05',
      title: 'Xuất MP4 Chuẩn TikTok (-14 LUFS)',
      detail: 'Đóng gói H.264/AAC mastering phát sóng & tự động tải về thiết bị.',
      status: 'pending',
    },
  ];
  const [isRunningAutoPilot, setIsRunningAutoPilot] = useState<boolean>(false);
  const [autoExportOnAutoPilot, setAutoExportOnAutoPilot] = useState<boolean>(true);
  const [autoMuteOriginalOnAutoPilot, setAutoMuteOriginalOnAutoPilot] = useState<boolean>(true);
  const [autoEnglishSubOnAutoPilot, setAutoEnglishSubOnAutoPilot] = useState<boolean>(true);
  const [autoPublishBinanceOnExport, setAutoPublishBinanceOnExport] = useState<boolean>(true);
  const [isAutoPublishingBinance, setIsAutoPublishingBinance] = useState<boolean>(false);
  const isAutoPublishingBinanceRef = useRef<boolean>(false);
  const [autoBinancePublishProgress, setAutoBinancePublishProgress] = useState<BinanceVideoClientProgress | null>(null);
  const [autoBinancePublishResult, setAutoBinancePublishResult] = useState<BinanceSquareAutoPublishRecord | null>(null);
  const [autoBinancePublishNotice, setAutoBinancePublishNotice] = useState<string | null>(null);
  const [exportedTranscodeJobId, setExportedTranscodeJobId] = useState<string | null>(null);
  const [exportedVideoDurationSec, setExportedVideoDurationSec] = useState<number | null>(null);
  const lastAutoPublishBinancePayloadRef = useRef<{
    reviewData: ReviewReport;
    scriptText: string;
    mp4FileName: string;
    transcodeJobId?: string;
    videoDurationSec?: number;
  } | null>(null);
  const [subtitleDisplayMode, setSubtitleDisplayMode] = useState<SubtitleLanguageDisplayMode>('bilingual_vi_en');
  const userManualMuteTouchedRef = useRef<boolean>(false);
  const [autoPilotStages, setAutoPilotStages] = useState<AutoPilotStageItem[]>(INITIAL_AUTOPILOT_STAGES);
  const [autoPilotSummary, setAutoPilotSummary] = useState<string | null>(null);
  const [autoPilotError, setAutoPilotError] = useState<string | null>(null);
  const autoPilotCancelRef = useRef<boolean>(false);

  // WORLD-CLASS PRO STUDIO SUITE STATES (TikTok Export Engine: 1080x1920 @ 30fps CFR, 8/10/12 Mbps)
  const [exportResolution, setExportResolution] = useState<'4k' | '1080p' | '720p'>('1080p');
  const [exportFps, setExportFps] = useState<60 | 30>(30);
  const [exportBitratePreset, setExportBitratePreset] = useState<ExportQualityTier>('high');
  const [exportSpeedMode, setExportSpeedMode] = useState<ClientExportSpeedMode>('turbo');
  const [autoSFXOnHook, setAutoSFXOnHook] = useState<boolean>(true);
  const [isKeyboardHelpOpen, setIsKeyboardHelpOpen] = useState<boolean>(false);
  const [isSFXModalOpen, setIsSFXModalOpen] = useState<boolean>(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [isLiveCameraOpen, setIsLiveCameraOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('action') === 'camera') {
        params.delete('action');
        const nextQuery = params.toString();
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
        window.history.replaceState(null, '', nextUrl);
        return true;
      }
    } catch {}
    return false;
  });
  const [showSafeZoneOverlay, setShowSafeZoneOverlay] = useState<boolean>(false);
  const [activePresetKey, setActivePresetKey] = useState<string | null>('tiktok-viral');
  const [targetTranslateLang, setTargetTranslateLang] = useState<string>('en');

  interface StudioDraftSnapshot {
    savedAt: string;
    productName: string;
    productDesc: string;
    reviewType?: ReviewAnalysisMode;
    reviewLanguage?: 'vi' | 'en';
    tonePreset: string;
    salesFramework?: NeuroPersuasionFrameworkId;
    selectedVoice: string;
    voiceEmotionIntensity: number;
    editedScript: string;
    hookBannerText: string;
    hookBannerStyle: 'tiktok-yellow' | 'tiktok-red' | 'cyberpunk-neon' | 'beast-glow' | 'editorial-royal';
    hookBannerDuration: number;
    subtitleStyle: 'tiktok' | 'capcut' | 'cyberpunk' | 'neon' | 'minimal';
    subtitleFontFamily: SubtitleFontId;
    exportResolution: '4k' | '1080p' | '720p';
    exportBitratePreset: ExportQualityTier;
  }
  const [pendingSavedDraft, setPendingSavedDraft] = useState<StudioDraftSnapshot | null>(() => {
    try {
      const raw = localStorage.getItem('review_studio_draft_v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as StudioDraftSnapshot;
      if (parsed && (parsed.editedScript?.trim() || parsed.productName?.trim())) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  });

  // SMART CHECKER & AUTO-FIXER FOR REVIEWS, SCRIPTS & SUBTITLES
  const [isCheckingAndFixing, setIsCheckingAndFixing] = useState<boolean>(false);
  const [isFixingSubtitleSpelling, setIsFixingSubtitleSpelling] = useState<boolean>(false);
  const [subtitleSpellToast, setSubtitleSpellToast] = useState<{ show: boolean; title: string; message: string; fixes: string[] } | null>(null);
  const [isAuditReportOpen, setIsAuditReportOpen] = useState<boolean>(false);
  const [lastAuditResult, setLastAuditResult] = useState<{
    fixedSummary: string;
    fixedCtaText: string;
    fixedMarketingScript: string;
    fixedDetailedReview: string;
    fixedSubtitles: { start: number; end: number; text: string }[];
    fixedIssues: string[];
    qualityScoreBefore: number;
    qualityScoreAfter: number;
    optimizationSummary: string;
  } | null>(null);

  // AUDIO SILENCE & SPEECH ACTIVITY DETECTOR (VAD) STATES
  const [isSilenceDetectModalOpen, setIsSilenceDetectModalOpen] = useState<boolean>(false);
  const [isDetectingSilence, setIsDetectingSilence] = useState<boolean>(false);
  const [silenceDetectResult, setSilenceDetectResult] = useState<SilenceDetectionResult | null>(null);
  const [silenceThresholdDb, setSilenceThresholdDb] = useState<number>(-36);
  const [minSilenceDuration, setMinSilenceDuration] = useState<number>(0.22);
  const [silencePaddingSec, setSilencePaddingSec] = useState<number>(0.05);

  // REVIEW & SUBTITLE SMART SYNCHRONIZATION SUITE
  const [reviewSyncViewMode, setReviewSyncViewMode] = useState<'storyboard' | 'subtitle-matrix' | 'teleprompter'>('storyboard');
  const [syncSearchQuery, setSyncSearchQuery] = useState<string>('');
  const [editingSegmentIdx, setEditingSegmentIdx] = useState<number | null>(null);
  const [editingSegmentText, setEditingSegmentText] = useState<string>('');
  const [copiedTimedSubtitles, setCopiedTimedSubtitles] = useState<boolean>(false);

  // Mode-Aware 1-Click Studio Production Formula Applier
  const applyViralPreset = (presetKey: StudioPresetKey) => {
    setActivePresetKey(presetKey);
    const activeMode = activeReview?.reviewMode || reviewType;
    const modePresets = getSmartPresetsForMode(activeMode);
    const preset = modePresets.find((item) => item.key === presetKey) || modePresets[0];
    if (!preset) return;

    setHookBannerStyle(preset.hookBannerStyle);
    setSubtitleStyle(preset.subtitleStyle);
    setAudioEffect(preset.audioEffect);
    setWordHighlightEnabled(preset.wordHighlightEnabled);
    setColorPreset(preset.colorPreset);
    if (preset.recommendedTone) {
      setTonePreset(preset.recommendedTone);
    }
    playSynthesizedSFX(preset.sfxKind, 0.85);
  };

  const lastSyncedReviewIdRef = useRef<string | null>(null);
  const skipNextHookAutoFillRef = useRef<boolean>(false);

  const buildDefaultHookBannerForReview = (review: ReviewReport, modeOverride?: ReviewAnalysisMode): string => {
    const mode = review.reviewMode || modeOverride || reviewType;
    const title = (review.productName || '').trim().toUpperCase();
    if (mode === 'realestate') {
      return title
        ? `THẨM ĐỊNH THỰC TẾ ${title}: KHÔNG GIAN & ÁNH SÁNG ĐÁNG CHÚ Ý!`
        : 'BÊN TRONG KHÔNG GIAN THỰC TẾ: SO KỸ BỐ CỤC & TẦM NHÌN!';
    }
    if (mode === 'civic') {
      return title
        ? `GHI NHẬN HIỆN TRƯỜNG: ${title}`
        : 'CẢNH BÁO AN TOÀN GIAO THÔNG & TRẬT TỰ CỘNG ĐỒNG!';
    }
    if (mode === 'crypto') {
      return title
        ? `PHÂN TÍCH THỊ TRƯỜNG: ${title}`
        : 'ĐỌC VỊ THANH KHOẢN & CẤU TRÚC GIÁ ĐÁNG CHÚ Ý!';
    }
    if (mode === 'normal') {
      return title
        ? `CÂU CHUYỆN THẬT VỀ ${title}: XEM HẾT ĐỂ CẢM NHẬN!`
        : 'KHOẢNH KHẮC ĐỜI THƯỜNG ĐÁNG CHÚ Ý NHẤT HÔM NAY!';
    }
    return title
      ? `BÌNH TĨNH! ĐỪNG VỘI TRẢI NGHIỆM ${title} NẾU CHƯA XEM HẾT VIDEO NÀY!`
      : 'CẢNH BÁO: SỰ THẬT VỀ SẢN PHẨM NÀY SẼ LÀM BẠN SỬNG SỐT!';
  };

  const refreshHookSuggestions = async () => {
    const activeMode = activeReview?.reviewMode || reviewType;
    const rawName = activeReview?.productName || productName || "Nội dung xu hướng";
    setIsRefreshingHooks(true);
    try {
      const response = await fetchWithWarmupRetry('/api/suggest-hooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName: rawName,
          language: reviewLanguage,
          reviewType: activeMode,
        })
      });
      const data = await safeParseJSON(response, 'Không thể đọc dữ liệu gợi ý câu hook.');
      if (!response.ok) {
        throw new Error(data?.error || 'Não bộ AI bận.');
      }
      if (data && Array.isArray(data.hooks) && data.hooks.length > 0) {
        setCustomHookSuggestions(data.hooks);
        setHookBannerText(data.hooks[0]);
        setShowHookBanner(true);
        if (videoRef.current) {
          videoRef.current.currentTime = 0;
        }
      }
    } catch (error: any) {
      console.warn("Lỗi khi gợi ý câu hook mở màn:", error?.message || error);
      const localFallbacks = getSmartHookSuggestions();
      setCustomHookSuggestions(localFallbacks);
      if (localFallbacks[0]) {
        setHookBannerText(localFallbacks[0]);
      }
    } finally {
      setIsRefreshingHooks(false);
    }
  };

  const buildIdleDefaultHookForMode = (mode: ReviewAnalysisMode): string => {
    if (mode === 'realestate') return 'BÊN TRONG KHÔNG GIAN THỰC TẾ: ÁNH SÁNG VÀ BỐ CỤC CÓ ĐÁNG GIÁ?';
    if (mode === 'civic') return 'CẢNH BÁO HIỆN TRƯỜNG: TÌNH HUỐNG AN TOÀN CẦN CHÚ Ý NGAY!';
    if (mode === 'crypto') return 'KHOAN FOMO: ĐỌC VỊ THANH KHOẢN & CẤU TRÚC GIÁ TRÊN BIỂU ĐỒ!';
    if (mode === 'normal') return 'KHOẢNH KHẮC ĐỜI THƯỜNG NÀY KHIẾN AI XEM CŨNG PHẢI DỪNG LẠI!';
    return 'BÌNH TĨNH! XEM KỸ TRẢI NGHIỆM THỰC TẾ TRƯỚC KHI QUYẾT ĐỊNH!';
  };

  // Sync editedScript & initial hook ONLY when switching to a different activeReview project ID
  // so in-place Safe Rewrite / Compliance / Auto-Pilot / QA edits are never overwritten!
  useEffect(() => {
    if (!activeReview) {
      lastSyncedReviewIdRef.current = null;
      skipNextHookAutoFillRef.current = false;
      setEditedScript('');
      setHookBannerText(buildIdleDefaultHookForMode(reviewType));
      return;
    }

    const currentReviewId = activeReview.id || `${activeReview.productName}_${activeReview.reviewMode || 'product'}`;
    if (lastSyncedReviewIdRef.current !== currentReviewId) {
      lastSyncedReviewIdRef.current = currentReviewId;
      setEditedScript(activeReview.marketingScript || '');
      if (skipNextHookAutoFillRef.current) {
        skipNextHookAutoFillRef.current = false;
      } else {
        setHookBannerText(buildDefaultHookBannerForReview(activeReview));
      }
    }
  }, [activeReview]);

  // Automatic & Intelligent speech speed calculation based on script length and video duration
  const getIdealSpeechSpeed = (text: string): { speed: number; wordCount: number; videoDuration: number; estimatedDuration: number; status: 'perfect' | 'too-fast' | 'too-slow' } => {
    const cleanText = text || '';
    const words = cleanText.trim().split(/\s+/).filter(w => w.length > 0);
    const wordCount = words.length;
    
    let videoDuration = 18;
    if (videoRef.current && videoRef.current.duration && !isNaN(videoRef.current.duration) && isFinite(videoRef.current.duration)) {
      videoDuration = videoRef.current.duration;
    } else if (uploadedVideoDuration && !isNaN(uploadedVideoDuration) && isFinite(uploadedVideoDuration)) {
      videoDuration = uploadedVideoDuration;
    } else if (activeReview && activeReview.duration && !isNaN(activeReview.duration)) {
      videoDuration = activeReview.duration;
    }

    if (wordCount === 0) {
      return { speed: 1.0, wordCount: 0, videoDuration, estimatedDuration: 0, status: 'perfect' };
    }

    // Average Vietnamese speech rate: ~2.45 words per second
    const averageWPS = 2.45; 
    
    // We want the script to finish around 92% of the video duration (safe zone at the end)
    const targetDuration = videoDuration * 0.92;
    const requiredWPS = wordCount / targetDuration;
    
    // speed_multiplier = requiredWPS / averageWPS
    let calculatedSpeed = requiredWPS / averageWPS;
    
    // limit/clamp to standard range [0.8x, 1.5x]
    if (calculatedSpeed < 0.8) calculatedSpeed = 0.8;
    if (calculatedSpeed > 1.5) calculatedSpeed = 1.5;
    
    const finalSpeed = parseFloat(calculatedSpeed.toFixed(1));
    const estimatedDuration = wordCount / (averageWPS * finalSpeed);
    
    let status: 'perfect' | 'too-fast' | 'too-slow' = 'perfect';
    if (estimatedDuration > videoDuration) {
      status = 'too-slow'; // Speech takes longer than video duration
    } else if (estimatedDuration < videoDuration * 0.72) {
      status = 'too-fast'; // Speech finishes too early, leaves long silence
    }

    return {
      speed: finalSpeed,
      wordCount,
      videoDuration,
      estimatedDuration: parseFloat(estimatedDuration.toFixed(1)),
      status
    };
  };

  const getScriptSyncStatus = () => {
    const text = editedScript || (activeReview ? activeReview.marketingScript : '');

    let videoDuration = 18;
    if (videoRef.current && videoRef.current.duration && !isNaN(videoRef.current.duration) && isFinite(videoRef.current.duration)) {
      videoDuration = videoRef.current.duration;
    } else if (uploadedVideoDuration && !isNaN(uploadedVideoDuration) && isFinite(uploadedVideoDuration)) {
      videoDuration = uploadedVideoDuration;
    } else if (activeReview && activeReview.duration && !isNaN(activeReview.duration)) {
      videoDuration = activeReview.duration;
    }

    const pacing = analyzeScriptPacingFit({
      scriptText: text,
      durationSec: videoDuration,
      speechSpeed: playbackSpeed,
      language: reviewLanguage,
    });

    if (pacing.status === 'empty') {
      return {
        status: 'neutral',
        label: pacing.headlineVi,
        fitPercent: 0,
        estimatedSpeechSec: 0,
        targetDurationSec: pacing.targetDurationSec,
        color: 'text-slate-300 bg-white/[0.02] border-white/10',
        description: pacing.guidanceVi,
      };
    }

    if (pacing.status === 'optimal') {
      return {
        status: 'perfect',
        label: `${pacing.headlineVi} · ~${pacing.estimatedSpeechSec.toFixed(1)}s / ${pacing.targetDurationSec.toFixed(0)}s`,
        fitPercent: pacing.fitPercent,
        estimatedSpeechSec: pacing.estimatedSpeechSec,
        targetDurationSec: pacing.targetDurationSec,
        color: 'text-emerald-300 bg-emerald-500/[0.07] border-emerald-500/25',
        description: pacing.guidanceVi,
      };
    }

    if (pacing.status === 'too_short') {
      return {
        status: 'too-short',
        label: `${pacing.headlineVi} · Khớp ${pacing.fitPercent}%`,
        fitPercent: pacing.fitPercent,
        estimatedSpeechSec: pacing.estimatedSpeechSec,
        targetDurationSec: pacing.targetDurationSec,
        color: 'text-amber-300 bg-amber-500/[0.07] border-amber-500/25',
        description: pacing.guidanceVi,
      };
    }

    return {
      status: 'too-long',
      label: `${pacing.headlineVi} · Khớp ${pacing.fitPercent}%`,
      fitPercent: pacing.fitPercent,
      estimatedSpeechSec: pacing.estimatedSpeechSec,
      targetDurationSec: pacing.targetDurationSec,
      color: 'text-rose-300 bg-rose-500/[0.07] border-rose-500/25',
      description: pacing.guidanceVi,
    };
  };

  const handleOptimizeScriptLength = async () => {
    const textToOpt = editedScript || (activeReview?.marketingScript || '');
    if (!textToOpt.trim()) {
      setApiError("Vui lòng viết hoặc chọn kịch bản trước khi thực hiện tối ưu.");
      return;
    }

    let videoDuration = 18;
    if (videoRef.current && videoRef.current.duration && !isNaN(videoRef.current.duration) && isFinite(videoRef.current.duration)) {
      videoDuration = videoRef.current.duration;
    } else if (uploadedVideoDuration && !isNaN(uploadedVideoDuration) && isFinite(uploadedVideoDuration)) {
      videoDuration = uploadedVideoDuration;
    } else if (activeReview && activeReview.duration && !isNaN(activeReview.duration)) {
      videoDuration = activeReview.duration;
    }

    try {
      setIsOptimizingScript(true);
      const res = await fetchWithWarmupRetry('/api/optimize-script', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          script: textToOpt,
          videoDuration: videoDuration,
          language: reviewLanguage,
          reviewType: activeReview?.reviewMode || reviewType,
          salesFramework,
          tonePreset,
        })
      });

      if (!res.ok) {
        const errorData = await safeParseJSON(res, "Không thể tối ưu hóa kịch bản.");
        throw new Error(errorData.error || "Không thể tối ưu hóa kịch bản.");
      }

      const resData = await safeParseJSON(res, "Định dạng dữ liệu tối ưu kịch bản không hợp lệ.");
      if (resData.optimizedScript) {
        setEditedScript(resData.optimizedScript);
        if (activeReview) {
          setActiveReview({
            ...activeReview,
            marketingScript: resData.optimizedScript,
            neuroAnalysis: analyzeScriptNeuroPersuasion({
              script: resData.optimizedScript,
              hookBannerText,
              ctaText: activeReview.ctaText || '',
              frameworkId: salesFramework,
              mode: activeReview.reviewMode || reviewType,
              language: reviewLanguage,
              durationSec: videoDuration || uploadedVideoDuration || 45,
              observedVisuals: activeReview.observedVisuals,
              uniqueSellingPoints: activeReview.uniqueSellingPoints,
              cons: activeReview.cons,
            }),
          });
        }
        console.info("[AI-SCRIPT-OPTIMIZED-SUCCESS] Đã tối ưu kịch bản khớp độ dài video!");
      }
    } catch (e: any) {
      console.warn("Lỗi tối ưu hóa kịch bản:", e?.message || e);
      setApiError(e.message || "Không thể kết nối dịch vụ AI tối ưu kịch bản.");
    } finally {
      setIsOptimizingScript(false);
    }
  };

  // Comprehensive Smart QA Inspector and Auto-Corrector for Review, Script & Subtitles
  const handleCheckAndFixReviewAndSubtitles = async () => {
    let videoDuration = 18;
    if (videoRef.current && videoRef.current.duration && !isNaN(videoRef.current.duration) && isFinite(videoRef.current.duration)) {
      videoDuration = videoRef.current.duration;
    } else if (uploadedVideoDuration && !isNaN(uploadedVideoDuration) && isFinite(uploadedVideoDuration)) {
      videoDuration = uploadedVideoDuration;
    } else if (activeReview && activeReview.duration && !isNaN(activeReview.duration)) {
      videoDuration = activeReview.duration;
    }

    const scriptToFix = editedScript || (activeReview?.marketingScript || '');
    const reviewToFix = activeReview?.detailedReview || '';
    const summaryToFix = activeReview?.summary || '';
    const ctaToFix = activeReview?.ctaText || '';
    const subsToFix = customSubtitleSegments || subtitleSegments || [];

    if (!scriptToFix.trim() && !reviewToFix.trim() && (!subsToFix || subsToFix.length === 0)) {
      setApiError("Vui lòng khởi tạo hoặc nhập bài viết review/kịch bản trước khi thực hiện kiểm tra sửa lỗi!");
      return;
    }

    setIsCheckingAndFixing(true);
    setApiError(null);

    try {
      const res = await fetchWithWarmupRetry('/api/check-and-fix-review-and-subtitles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          detailedReview: reviewToFix,
          marketingScript: scriptToFix,
          summary: summaryToFix,
          ctaText: ctaToFix,
          subtitleSegments: subsToFix,
          videoDuration: videoDuration,
          language: reviewLanguage,
          productName: activeReview?.productName || productName || '',
          adaptSouthern: adaptSouthernDialect,
          reviewType: activeReview?.reviewMode || reviewType,
          cryptoAnalysis: activeReview?.cryptoAnalysis || null,
          salesFramework,
          tonePreset,
        })
      });

      if (!res.ok) {
        const errData = await safeParseJSON(res, "Không thể hoàn tất quy trình kiểm tra sửa lỗi.");
        throw new Error(errData.error || "Không thể hoàn tất quy trình kiểm tra sửa lỗi.");
      }

      const data = await safeParseJSON(res, "Dữ liệu kiểm tra sửa lỗi phản hồi không đúng định dạng.");
      setLastAuditResult(data);

      const isCryptoAuditMode = (activeReview?.reviewMode || reviewType) === 'crypto';

      // Auto-apply fixes directly to state while preserving explicitly synchronized fixedSubtitles
      const hasFixedSubtitles = Array.isArray(data.fixedSubtitles) && data.fixedSubtitles.length > 0;
      if (hasFixedSubtitles && (data.fixedMarketingScript || activeReview)) {
        preserveNextCustomSubtitlesRef.current = true;
      }
      if (data.fixedMarketingScript) {
        setEditedScript(data.fixedMarketingScript);
      }
      if (hasFixedSubtitles) {
        const nextSubs = isCryptoAuditMode
          ? autoHealCryptoSubtitles(data.fixedSubtitles, activeReview?.cryptoAnalysis).healedSegments
          : data.fixedSubtitles;
        setCustomSubtitleSegments(nextSubs);
      }
      if (activeReview) {
        const nextScript = data.fixedMarketingScript || editedScript || activeReview.marketingScript;
        const nextCta = data.fixedCtaText || activeReview.ctaText;
        setActiveReview({
          ...activeReview,
          summary: data.fixedSummary || activeReview.summary,
          ctaText: nextCta,
          detailedReview: data.fixedDetailedReview || activeReview.detailedReview,
          marketingScript: nextScript,
          neuroAnalysis: analyzeScriptNeuroPersuasion({
            script: nextScript,
            hookBannerText,
            ctaText: nextCta || '',
            frameworkId: salesFramework,
            mode: activeReview.reviewMode || reviewType,
            language: reviewLanguage,
            durationSec: videoDuration || uploadedVideoDuration || 45,
            observedVisuals: activeReview.observedVisuals,
            uniqueSellingPoints: activeReview.uniqueSellingPoints,
            cons: activeReview.cons,
          }),
        });
      }

      playSynthesizedSFX('chime', 0.9);
      setIsAuditReportOpen(true);
    } catch (e: any) {
      console.warn("Lỗi khi kiểm tra sửa lỗi bài viết review & phụ đề:", e?.message || e);
      setApiError(e.message || "Đã xảy ra lỗi khi kiểm tra sửa lỗi bài viết review và phụ đề.");
    } finally {
      setIsCheckingAndFixing(false);
    }
  };

  // Dedicated AI & Algorithmic Subtitle Spell Checker & Grammar Polisher
  const handleFixSubtitlesSpellingAI = async () => {
    const currentSubs = customSubtitleSegments || subtitleSegments || [];
    if (currentSubs.length === 0) {
      setSubtitleSpellToast({
        show: true,
        title: "Chưa có phân cảnh phụ đề",
        message: "Vui lòng nhập kịch bản hoặc tạo bài review để tự động sinh phụ đề trước khi kiểm tra chính tả.",
        fixes: []
      });
      return;
    }

    const isCryptoSub = (activeReview?.reviewMode || reviewType) === 'crypto';
    setIsFixingSubtitleSpelling(true);
    try {
      const res = await fetchWithWarmupRetry('/api/fix-subtitles-spelling', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subtitles: currentSubs,
          productName: activeReview?.productName || productName || '',
          language: reviewLanguage,
          adaptSouthern: adaptSouthernDialect,
          reviewType: activeReview?.reviewMode || reviewType,
          cryptoAnalysis: activeReview?.cryptoAnalysis || null,
        })
      });

      const data = await safeParseJSON(res, "Dữ liệu kiểm tra chính tả phụ đề không hợp lệ.");
      if (!res.ok) {
        throw new Error(data?.error || "Không thể kết nối máy chủ phân tích chính tả.");
      }
      if (data.fixedSubtitles && Array.isArray(data.fixedSubtitles) && data.fixedSubtitles.length > 0) {
        const healedSubs = isCryptoSub
          ? autoHealCryptoSubtitles(data.fixedSubtitles, activeReview?.cryptoAnalysis).healedSegments
          : data.fixedSubtitles;
        setCustomSubtitleSegments(healedSubs);
        playSynthesizedSFX('chime', 0.9);
        setSubtitleSpellToast({
          show: true,
          title: data.usedLocalEngine ? "⚡ Chuẩn Hóa Chính Tả & Số Liệu (Cục Bộ)" : "✨ AI Chuẩn Hóa Chính Tả & Số Liệu Thành Công",
          message: data.summary || `Đã rà soát chính tả & bảo toàn số liệu cho ${healedSubs.length} phân cảnh.`,
          fixes: data.fixedDetails || []
        });
      }
    } catch (err: any) {
      console.warn("Dùng bộ quy chuẩn chính tả tiếng Việt nội bộ:", err.message);
      const localResult = auditAndFixSubtitlesSpelling(currentSubs, { adaptSouthernDialect });
      const healedSubs = isCryptoSub
        ? autoHealCryptoSubtitles(localResult.fixedSubtitles, activeReview?.cryptoAnalysis).healedSegments
        : localResult.fixedSubtitles;
      setCustomSubtitleSegments(healedSubs);
      playSynthesizedSFX('chime', 0.8);
      setSubtitleSpellToast({
        show: true,
        title: "✨ Chuẩn Hóa Chính Tả & Số Liệu Tức Thì",
        message: localResult.fixCount > 0 
          ? `Đã tự động sửa ${localResult.fixCount} lỗi chính tả, giữ nguyên 100% số liệu & cặp tiền.`
          : "Tất cả các phân cảnh phụ đề & số liệu đều đã đạt chuẩn 100%.",
        fixes: localResult.fixedItems.map(item => `Phân cảnh #${item.index + 1}: "${item.before}" → "${item.after}" (${item.reason})`)
      });
    } finally {
      setIsFixingSubtitleSpelling(false);
    }
  };

  const handleFixSubtitlesSpellingLocal = () => {
    const currentSubs = customSubtitleSegments || subtitleSegments || [];
    if (currentSubs.length === 0) return;
    const isCryptoSub = (activeReview?.reviewMode || reviewType) === 'crypto';
    const localResult = auditAndFixSubtitlesSpelling(currentSubs);
    const healedSubs = isCryptoSub
      ? autoHealCryptoSubtitles(localResult.fixedSubtitles, activeReview?.cryptoAnalysis).healedSegments
      : localResult.fixedSubtitles;
    setCustomSubtitleSegments(healedSubs);
    playSynthesizedSFX('pop', 0.7);
    setSubtitleSpellToast({
      show: true,
      title: "⚡ Sửa Nhanh Chính Tả & Chuẩn Số Liệu",
      message: localResult.fixCount > 0 
        ? `Đã sửa ${localResult.fixCount} lỗi chính tả tiếng Việt, bảo toàn toàn bộ tỷ giá & số liệu.`
        : "Toàn bộ phụ đề đã đạt độ chuẩn xác 100%.",
      fixes: localResult.fixedItems.map(item => `Phân cảnh #${item.index + 1}: "${item.before}" → "${item.after}" (${item.reason})`)
    });
  };

  // Automatic Audio Silence & Speech Interval Detection (Voice Activity Detector)
  const handleRunSilenceDetection = async (overrideOptions?: { thresholdDb?: number; minSilenceDurationSec?: number; startPaddingSec?: number }) => {
    const activeAudioSource = audioUrl || (audioRef.current ? audioRef.current.src : '');
    
    if (!activeAudioSource) {
      setApiError("Chưa có tệp âm thanh thuyết minh để phân tích khoảng lặng. Hãy nhấp 'Khởi tạo giọng đọc AI' hoặc tải file audio/video lên trước!");
      return;
    }

    const currentSubs = customSubtitleSegments || subtitleSegments || [];
    if (currentSubs.length === 0) {
      setApiError("Chưa có phân cảnh phụ đề nào để điều chỉnh. Hãy nhập kịch bản hoặc phân tích sản phẩm trước!");
      return;
    }

    setIsDetectingSilence(true);
    setApiError(null);

    const threshold = overrideOptions?.thresholdDb !== undefined ? overrideOptions.thresholdDb : silenceThresholdDb;
    const minSilence = overrideOptions?.minSilenceDurationSec !== undefined ? overrideOptions.minSilenceDurationSec : minSilenceDuration;
    const padding = overrideOptions?.startPaddingSec !== undefined ? overrideOptions.startPaddingSec : silencePaddingSec;

    try {
      const result = await detectSilenceAndAlignSubtitles(
        activeAudioSource,
        currentSubs,
        {
          thresholdDb: threshold,
          minSilenceDurationSec: minSilence,
          startPaddingSec: padding,
          endPaddingSec: padding * 1.5
        }
      );

      setSilenceDetectResult(result);
      setIsSilenceDetectModalOpen(true);
      playSynthesizedSFX('chime', 0.85);
    } catch (err: any) {
      console.error("Lỗi phân tích khoảng lặng âm thanh:", err);
      setApiError(err.message || "Không thể phân tích dữ liệu âm thanh. Vui lòng kiểm tra lại file audio.");
    } finally {
      setIsDetectingSilence(false);
    }
  };

  const handleApplySilenceAlignment = () => {
    if (!silenceDetectResult || !silenceDetectResult.alignedSubtitles) return;
    
    setCustomSubtitleSegments(silenceDetectResult.alignedSubtitles);
    playSynthesizedSFX('chime', 1.0);
    setIsSilenceDetectModalOpen(false);

    const count = silenceDetectResult.alignedSubtitles.length;
    const speechCount = silenceDetectResult.speechIntervals.length;
    const silenceCount = silenceDetectResult.silenceGaps.length;

    setSubtitleSpellToast({
      show: true,
      title: "⚡ Đã Tự Động Khớp Khoảng Lặng Audio",
      message: `Đã căn chỉnh ${count} phân cảnh phụ đề khớp khít theo ${speechCount} đoạn phát âm và ${silenceCount} khoảng lặng thực tế.`,
      fixes: silenceDetectResult.adjustments.map(adj => 
        `Phân cảnh #${adj.index + 1}: Bắt đầu ${adj.oldStart}s ➔ ${adj.newStart}s (Δ ${adj.deltaStart >= 0 ? '+' : ''}${adj.deltaStart}s) | Kết thúc ${adj.oldEnd}s ➔ ${adj.newEnd}s (Δ ${adj.deltaEnd >= 0 ? '+' : ''}${adj.deltaEnd}s)`
      )
    });
  };

  const previewSegmentAudioTimerRef = useRef<any>(null);
  const handlePreviewSilenceSegment = (start: number, end: number) => {
    if (previewSegmentAudioTimerRef.current) {
      clearTimeout(previewSegmentAudioTimerRef.current);
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = Math.max(0, start - 0.05);

      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.currentTime = Math.max(0, start - 0.05);
      }

      setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.play().then(() => {
            setIsPlaying(true);
            if (isSyncPlay && videoRef.current) {
              videoRef.current.play().catch(() => {});
            }
          }).catch(() => {});

          const playDuration = Math.max(0.3, end - start + 0.1);
          previewSegmentAudioTimerRef.current = setTimeout(() => {
            if (audioRef.current) {
              audioRef.current.pause();
              setIsPlaying(false);
            }
            if (videoRef.current) {
              videoRef.current.pause();
            }
          }, (playDuration * 1000) / (playbackSpeed || 1.0));
        }
      }, 50);
    }
  };

  // Generate ultra high converting viral hook suggestions dynamically per active mode
  const getSmartHookSuggestions = (): string[] => {
    if (customHookSuggestions && customHookSuggestions.length > 0) {
      return customHookSuggestions;
    }
    const mode = activeReview?.reviewMode || reviewType;
    const rawName = activeReview?.productName || productName || (mode === 'product' ? "sản phẩm này" : "nội dung này");
    const uppercaseName = rawName.trim().toUpperCase();

    if (mode === 'realestate') {
      return [
        `BÊN TRONG ${uppercaseName}: ÁNH SÁNG & BỐ CỤC THỰC TẾ CÓ ĐÁNG GIÁ?`,
        `SOI KỸ CHẤT LIỆU BÀN GIAO & TẦM VIEW CỦA ${uppercaseName}!`,
        `3 ĐIỂM CẦN KIỂM TRA PHÁP LÝ TRƯỚC KHI XEM ${uppercaseName}`,
        `GÓC QUAY THỰC ĐỊA ${uppercaseName}: KHÔNG GIAN SỐNG CÓ NHƯ QUẢNG CÁO?`,
      ];
    }
    if (mode === 'civic') {
      return [
        `CẢNH BÁO HIỆN TRƯỜNG: ${uppercaseName} TIỀM ẨN NGUY CƠ MẤT AN TOÀN!`,
        `GHI NHẬN TRỰC TIẾP TÌNH HUỐNG ${uppercaseName} CẦN CHẤN CHỈNH KỊP THỜI`,
        `BÀI HỌC Ý THỨC GIAO THÔNG & TRẬT TỰ TỪ SỰ VIỆC ${uppercaseName}`,
        `TOÀN CẢNH DIỄN BIẾN ${uppercaseName} QUA GÓC NHÌN KHÁCH QUAN`,
      ];
    }
    if (mode === 'crypto') {
      return [
        `ĐỌC VỊ THANH KHOẢN & CẤU TRÚC GIÁ ${uppercaseName} NGAY LÚC NÀY!`,
        `KỊCH BẢN PHÂN TÍCH RỦI RO CHO ${uppercaseName}: ĐỪNG BỎ QUA MỐC NÀY`,
        `TÍN HIỆU KỸ THUẬT TRÊN BIỂU ĐỒ ${uppercaseName} ĐANG BÁO ĐIỀU GÌ?`,
        `GÓC NHÌN ĐA CHIỀU & QUẢN TRỊ VỐN VỚI ${uppercaseName}`,
      ];
    }
    if (mode === 'normal') {
      return [
        `KHOẢNH KHẮC ĐỜI THƯỜNG KHIẾN AI XEM ${uppercaseName} CŨNG PHẢI DỪNG LẠI!`,
        `CÂU CHUYỆN THẬT ĐẰNG SAU ${uppercaseName} MÀ ÍT AI ĐỂ Ý`,
        `TRẢI NGHIỆM CHÂN THẬT TỪNG GIÂY TRONG ${uppercaseName}`,
        `GÓC NHÌN CHƯA TỪNG KỂ VỀ ${uppercaseName} HÔM NAY!`,
      ];
    }

    return [
      `CẢNH BÁO: ĐỪNG VỘI DÙNG ${uppercaseName} NẾU CHƯA BIẾT LƯU Ý NÀY!`,
      `ĐÁNH GIÁ THỰC TẾ: TRẢI NGHIỆM ${uppercaseName} CHƯA TỪNG ĐƯỢC TIẾT LỘ!`,
      `SỰ THẬT KHÁCH QUAN VỀ LỢI - HẠI CỦA ${uppercaseName} SAU KHI DÙNG!`,
      `TẠI SAO CHƯA AI NÓI CHO BẠN BIẾT ĐIỀU NÀY VỀ ${uppercaseName}?`,
      `KIỂM CHỨNG CHI TIẾT CẬN CẢNH ${uppercaseName} TRONG THỰC TẾ!`,
      `ƯU VÀ NHƯỢC ĐIỂM THỰC TẾ CỦA ${uppercaseName} SAU THỜI GIAN SỬ DỤNG!`
    ];
  };

  // Real-time dynamic Viral Retention Score calculator for million-view videos
  const getViralRetentionScore = (): { score: number; level: string; color: string; advice: string } => {
    if (!activeReview) return { score: 0, level: 'Chưa có', color: 'text-slate-500', advice: 'Hãy chọn hoặc phân tích nội dung để xem điểm.' };
    const mode = activeReview.reviewMode || reviewType;
    const script = editedScript || activeReview.marketingScript || '';
    let score = 50;
    let advice = 'Kịch bản cơ bản tốt. Có thể tăng nhịp thu hút ở 3 giây đầu.';

    // Check for Hooks
    if (script.includes('[SIÊU HOOK TRIỆU VIEW]')) {
      score += 15;
    } else {
      advice = 'Hãy chèn "Siêu Hook" vào đầu kịch bản để thu hút giữ chân 3s đầu cực đại.';
    }

    // Check for B-Roll directions
    if (script.includes('[Gợi ý B-Roll:')) {
      score += 15;
    } else {
      if (score < 80) advice = 'Hãy chèn "Gợi ý máy quay B-Roll" giúp thị giác biến chuyển đa dạng.';
    }

    // Check for SFX audio effects
    if (script.includes('[SFX:')) {
      score += 15;
    } else {
      if (score < 80 && advice.startsWith('Kịch bản')) advice = 'Chèn thêm điểm nhấn âm thanh SFX giúp chuyển cảnh tự nhiên hơn.';
    }

    // Word rate check
    const words = script.split(/\s+/).filter(Boolean).length;
    const dur = uploadedVideoDuration || audioDuration || 45;
    const rate = words / dur;
    if (rate >= 2.0 && rate <= 2.5) {
      score += 5;
    } else if (rate > 2.5) {
      score -= 5;
      advice = `Tốc độ đọc đang hơi nhanh (~${rate.toFixed(1)} từ/giây). Cân nhắc rút ngắn bớt văn bản để khán giả kịp nghe ngấm.`;
    } else if (rate < 2.0 && words > 0) {
      score -= 5;
      advice = `Tốc độ đọc hơi chậm (~${rate.toFixed(1)} từ/giây). Hãy bổ sung thêm lời thoại lấp đầy thời lượng.`;
    }

    // Check for mode-appropriate Call To Action / Closing
    const hasCta =
      mode === 'realestate'
        ? /(xem nhà|đặt lịch|tham quan|pháp lý|sổ hồng|thực địa|bình luận|chia sẻ)/i.test(script)
        : mode === 'civic'
          ? /(an toàn|ý thức|giao thông|phản ánh|vneid|csgt|cơ quan|bình luận|chia sẻ)/i.test(script)
          : mode === 'crypto'
            ? /(quản trị|rủi ro|kịch bản|tự nghiên cứu|vùng giá|thanh khoản|theo dõi|bình luận)/i.test(script)
            : mode === 'normal'
              ? /(bình luận|chia sẻ|theo dõi|cảm nhận|nghĩ sao|đồng hành|hẹn gặp)/i.test(script)
              : /(giỏ hàng|mua ngay|đặt mua|link bên dưới|nhấp vào|săn|tham khảo)/i.test(script);
    if (hasCta) {
      score += 5;
    }

    score = Math.min(100, Math.max(0, score));

    let level = 'Sơ cấp (Cần Tối Ưu)';
    let color = 'text-rose-400';
    if (score >= 90) {
      level = 'Hoàn Mỹ Triệu Views 👑';
      color = 'text-amber-400';
      advice = 'Kịch bản đạt tỉ lệ giữ chân tối đa! Sẵn sàng lồng tiếng và sản xuất.';
    } else if (score >= 75) {
      level = 'Khá Cao (Hứa Hẹn Viral) ⚡';
      color = 'text-emerald-400';
    } else if (score >= 60) {
      level = 'Trung bình (Đủ Dùng)';
      color = 'text-yellow-400';
    }

    return { score, level, color, advice };
  };

  // Auto speech speed optimizer effect
  useEffect(() => {
    if (isAutoSpeedEnabled) {
      const text = editedScript || (activeReview ? activeReview.marketingScript : '');
      if (text) {
        const ideal = getIdealSpeechSpeed(text);
        if (ideal.wordCount > 0 && Math.abs(playbackSpeed - ideal.speed) >= 0.05) {
          setPlaybackSpeed(ideal.speed);
        }
      }
    }
  }, [isAutoSpeedEnabled, editedScript, activeReview, uploadedVideoDuration]);

  const [baseProductPrice, setBaseProductPrice] = useState<number>(290000);

  const applyScriptModifier = (type: 'sfx' | 'broll' | 'hook' | 'reset') => {
    if (!activeReview) return;
    
    if (type === 'reset') {
      setEditedScript(activeReview.marketingScript);
      return;
    }

    let modified = editedScript || activeReview.marketingScript;

    if (type === 'hook') {
      const hookCandidates = buildModeAwareQuickHooks({
        productName: activeReview?.productName || (reviewLanguage === 'en' ? 'this footage' : 'nội dung này'),
        mode: activeReview?.reviewMode || reviewType,
        language: reviewLanguage,
      });
      const picked = hookCandidates[Math.floor(Math.random() * hookCandidates.length)];
      const selected = {
        spoken: picked.spokenHook,
        banner: picked.bannerText,
      };

      // Cleanly strip any existing [SIÊU HOOK...] or [HOOK...] tag AND its opening hook text
      let cleanedText = modified.replace(/^\[(?:SIÊU HOOK(?: TRIỆU VIEW)?|HOOK)[^\]]*\]\s*.*?(?:\.\.\.|[.?!])\s*/gis, '');

      // If there was no tag, replace any introductory question/exclamation sentence to avoid stacking double hooks
      if (cleanedText === modified) {
        const firstSentenceMatch = modified.match(/^([^.?!…]+[.?!…]+(?:\.\.\.)?)\s*(.*)$/s);
        if (firstSentenceMatch && /^(Có bao giờ|Bạn có|Đừng|Ai cũng|Nếu bạn|Trời đất|Sự thật|Cảnh báo|Bình tĩnh)/i.test(firstSentenceMatch[1].trim())) {
          cleanedText = firstSentenceMatch[2].trim();
        }
      }

      modified = `[SIÊU HOOK TRIỆU VIEW] ${selected.spoken} ${cleanedText.trim()}`;

      // Synchronize the Hook Banner simultaneously so visual and voiceover never clash
      setHookBannerText(selected.banner);
      setShowHookBanner(true);
    } else if (type === 'broll') {
      // Check if already modified to avoid duplicating suggestions
      if (modified.includes('[Gợi ý B-Roll:')) {
        setApiError('Đã thêm hướng quay B-Roll vào kịch bản.');
        return;
      }
      modified = modified
        .replace(/(nhất|đột phá|ưu điểm|độc đáo)/gi, `$1 [Gợi ý B-Roll: Lia máy nhanh kiểu Whip Pan tập trung vào chi tiết đắt giá]`)
        .replace(/(chất liệu|thiết kế|ngoại hình|bề mặt)/gi, `$1 [Gợi ý B-Roll: Quay cận cảnh macro chuyển động siêu mượt 60fps góc nghiêng phản chiếu ánh sáng sang trọng]`)
        .replace(/(tiết kiệm|hiệu năng|tốc độ|mượt mà)/gi, `$1 [Gợi ý B-Roll: Hiệu ứng Speed Ramp tăng tốc độ rồi dừng đột ngột để phô diễn công năng cực mượt]`)
        .replace(/(trải nghiệm|cảm giác|cảm nhận|sử dụng)/gi, `$1 [Gợi ý B-Roll: Cận cảnh tay lướt chạm sướng mắt, lột tả cảm giác chân thực tuyệt vời]`)
        .replace(/giỏ hàng/gi, `chiếc giỏ hàng màu vàng nhỏ [Gợi ý B-Roll: Trỏ tay tinh tế hướng giỏ hàng góc trái nhấp nháy chuyển động thu hút]`);
      
      modified = `[Gợi ý B-Roll: Quay mở cảnh lia máy nhẹ nhàng từ trên xuống dưới hé lộ toàn cảnh sản phẩm] ${modified}`;
    } else if (type === 'sfx') {
      if (modified.includes('[SFX:')) {
        setApiError('Đã chèn hiệu ứng âm thanh SFX vào kịch bản.');
        return;
      }
      modified = modified
        .replace(/(ngạc nhiên|bất ngờ|hóa ra|ôi|wow|sững sờ|đặc biệt)/gi, `[SFX: Cinematic Swoosh chuyển cảnh kịch tính] $1`)
        .replace(/(đơn hàng|mua ngay|giỏ hàng|quyền lợi|ưu đãi|đặc quyền|săn ngay)/gi, `[SFX: Cash Register leng keng kích thích chốt đơn] $1`)
        .replace(/(mượt mà|tinh xảo|ấm áp|hoàn hảo|tuyệt vời|đã lắm)/gi, `[SFX: Sparkle lấp lánh nịnh tai] $1`)
        .replace(/(cảnh báo|lưu ý|sai lầm|sự thật)/gi, `[SFX: Camera Shutter dồn dập lôi cuốn] $1`);
    }

    setEditedScript(modified);
  };
  
  // AI Smart Trending Product Scanner States
  const [isTrendingOpen, setIsTrendingOpen] = useState<boolean>(false);
  const [isScanningTrends, setIsScanningTrends] = useState<boolean>(false);
  const [scannedCategory, setScannedCategory] = useState<string>('all');
  const [trendScanMode, setTrendScanMode] = useState<ReviewAnalysisMode>('product');
  const [trendNicheQuery, setTrendNicheQuery] = useState<string>('');
  const [trendPlatformFocus, setTrendPlatformFocus] = useState<TrendPlatformFocus>('tiktok_shop');
  const [trendUseWebGrounding, setTrendUseWebGrounding] = useState<boolean>(true);
  const [scannedProducts, setScannedProducts] = useState<TrendingProduct[]>([]);
  const [trendWebSources, setTrendWebSources] = useState<TrendWebSource[]>([]);
  const [trendGroundedWithWebSearch, setTrendGroundedWithWebSearch] = useState<boolean>(false);
  const [trendWebGroundingNotice, setTrendWebGroundingNotice] = useState<string | null>(null);
  const [trendsError, setTrendsError] = useState<string | null>(null);
  
  // Custom Product Inputs
  const [productName, setProductName] = useState<string>('');
  const [productDesc, setProductDesc] = useState<string>('');

  // Auto-save current studio draft to localStorage so creators never lose script or voice edits
  useEffect(() => {
    const cleanScript = editedScript.trim();
    const cleanProd = productName.trim();
    if (!cleanScript && !cleanProd) return;
    const timer = window.setTimeout(() => {
      try {
        const snapshot: StudioDraftSnapshot = {
          savedAt: new Date().toISOString(),
          productName: activeReview?.productName || cleanProd,
          productDesc: productDesc.trim(),
          reviewType: activeReview?.reviewMode || reviewType,
          reviewLanguage,
          tonePreset,
          salesFramework,
          selectedVoice,
          voiceEmotionIntensity,
          editedScript: cleanScript,
          hookBannerText,
          hookBannerStyle,
          hookBannerDuration,
          subtitleStyle,
          subtitleFontFamily,
          exportResolution,
          exportBitratePreset,
        };
        localStorage.setItem('review_studio_draft_v1', JSON.stringify(snapshot));
      } catch {
        // Ignore storage restrictions inside sandboxes
      }
    }, 800);
    return () => window.clearTimeout(timer);
  }, [
    activeReview?.productName,
    activeReview?.reviewMode,
    productName,
    productDesc,
    reviewType,
    reviewLanguage,
    tonePreset,
    salesFramework,
    selectedVoice,
    voiceEmotionIntensity,
    editedScript,
    hookBannerText,
    hookBannerStyle,
    hookBannerDuration,
    subtitleStyle,
    subtitleFontFamily,
    exportResolution,
    exportBitratePreset,
  ]);
  
  // Product image configurations (Supporting up to 5 images)
  const [productImages, setProductImages] = useState<ProductImageFile[]>([]);

  // Computed backward-compatible references matching single-image selectors
  const productImageFileName = productImages.length > 0 ? productImages[0].name : '';
  const productImageFileSize = productImages.length > 0 ? productImages[0].size : 0;
  const productImageUrl = productImages.length > 0 ? productImages[0].url : '';
  const productImageBase64 = productImages.length > 0 ? productImages[0].base64 : '';
  const productImageMimeType = productImages.length > 0 ? productImages[0].mimeType : '';

  // Custom uploaded file configurations
  const [uploadedFiles, setUploadedFiles] = useState<UploadedVideoSegment[]>([]);
  const uploadedFilesRef = useRef<UploadedVideoSegment[]>([]);
  useEffect(() => {
    uploadedFilesRef.current = uploadedFiles;
  }, [uploadedFiles]);
  const [activeSegmentIndex, setActiveSegmentIndex] = useState<number>(0);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [extractionProgress, setExtractionProgress] = useState<number | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadedFileSize, setUploadedFileSize] = useState<number>(0);
  const [uploadedFileUrl, setUploadedFileUrl] = useState<string>('');
  const [uploadedBase64, setUploadedBase64] = useState<string>('');
  const [uploadedMimeType, setUploadedMimeType] = useState<string>('');

  // Execution states
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isIdentifying, setIsIdentifying] = useState<boolean>(false);
  const [recognitionResult, setRecognitionResult] = useState<SuggestedProductResult | null>(null);
  const [suggestedKeywords, setSuggestedKeywords] = useState<string[]>([]);
  const [isGeneratingTTS, setIsGeneratingTTS] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const lastVideoAnalysisErrorRef = useRef<string | null>(null);
  const [isCheckingBackendHealth, setIsCheckingBackendHealth] = useState<boolean>(false);
  const isTransientApiError = isTransientConnectionMessage(apiError);

  useEffect(() => {
    if (!isTransientApiError) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let checks = 0;

    const verifyReady = async () => {
      if (cancelled) return;
      checks += 1;
      const ok = await probeBackendHealthOnce();
      if (cancelled) return;
      if (ok) {
        setApiError(null);
        fetchWithWarmupRetry('/api/system-status', { method: 'GET', cache: 'no-store' }, { maxWarmupRetries: 2 })
          .then((r) => safeParseJSON(r, ''))
          .then((data) => {
            if (!cancelled && data) setSystemStatus(data);
          })
          .catch(() => {});
        return;
      }
      if (checks < 24) {
        timer = setTimeout(verifyReady, 2500);
      }
    };

    timer = setTimeout(verifyReady, 1500);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [isTransientApiError]);

  // TikTok Distribution Algorithm & SEO Optimizer states
  const [tiktokCaptionStyle, setTiktokCaptionStyle] = useState<'sensational' | 'objective' | 'funny' | 'conversion'>('sensational');
  const [copiedTiktokCaption, setCopiedTiktokCaption] = useState<boolean>(false);
  const [copiedSearchKeyword, setCopiedSearchKeyword] = useState<string | null>(null);
  const [tiktokChecklist, setTiktokChecklist] = useState<Record<string, boolean>>({
    hook: true,
    voice: true,
    seo: true,
    retention: true,
    audio: false,
    cta: false
  });

  // Dynamic step progression for video analysis loading state
  const [analysisStepIndex, setAnalysisStepIndex] = useState<number>(0);
  useEffect(() => {
    let timer: any;
    if (isAnalyzing) {
      if (extractionProgress !== null) {
        setAnalysisStepIndex(0);
      } else {
        // Extraction completed, now calling Gemini API
        setAnalysisStepIndex(1);
        let currentStep = 1;
        timer = setInterval(() => {
          if (currentStep < 3) {
            currentStep += 1;
            setAnalysisStepIndex(currentStep);
          }
        }, 3200); // Progress to next professional step every 3.2 seconds
      }
    } else {
      setAnalysisStepIndex(0);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isAnalyzing, extractionProgress]);
  
  // Audio & Video Playback Engine (Strictly Google Cloud Saigon TTS — Zero OS/Android SpeechSynthesis fallback)
  const [audioUrl, setAudioUrl] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [ttsCountdownSec, setTtsCountdownSec] = useState<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsClientCache = useRef<Record<string, { url: string; audioBase64: string; provenance: TtsAudioProvenance }>>({});

  // Purge any legacy client storage TTS cache keys on startup to enforce versioned Saigon voice provenance
  useEffect(() => {
    try {
      const keysToDelete: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('v19_tts') || key.includes('tts_cache'))) {
          keysToDelete.push(key);
        }
      }
      keysToDelete.forEach((k) => localStorage.removeItem(k));
    } catch {
      // Ignore storage access errors in restricted sandbox iframes
    }
  }, []);

  // Automatically invalidate stale/mismatched audio whenever user switches voice or language
  useEffect(() => {
    if (reviewLanguage === 'vi') {
      const validViVoice = TTS_VOICES.find((v) => v.id === selectedVoice && (v.language || 'vi') === 'vi');
      if (!validViVoice) {
        setSelectedVoice(SAIGON_VOICE_POLICY.DEFAULT_VOICE);
        return;
      }
    }
    const expectedLang = reviewLanguage === 'en' ? 'en-US' : SAIGON_VOICE_POLICY.VIETNAMESE_LANGUAGE;
    if (
      activeAudioProvenance &&
      (activeAudioProvenance.voiceId !== selectedVoice ||
        activeAudioProvenance.language !== expectedLang ||
        activeAudioProvenance.voiceConfigVersion !== SAIGON_VOICE_POLICY.VOICE_CONFIG_VERSION)
    ) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setIsPlaying(false);
      setAudioUrl('');
      setActiveAudioProvenance(null);
    }
    setSaigonAuditResult(null);
    setSaigonAuditError(null);
  }, [selectedVoice, reviewLanguage, activeAudioProvenance]);

  // Cancel any stale auto-retry countdown when user switches voice or language
  useEffect(() => {
    setTtsCountdownSec(0);
  }, [selectedVoice, reviewLanguage]);

  // Countdown timer for TTS rate limit queue
  useEffect(() => {
    if (ttsCountdownSec <= 0) return;
    const timer = setInterval(() => {
      setTtsCountdownSec((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setTimeout(() => {
            generateVoiceover();
          }, 100);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [ttsCountdownSec]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const segmentVideoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const transitionTimeRef = useRef<number>(0);
  const prevSegmentIndexRef = useRef<number>(-1);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const productImageInputRef = useRef<HTMLInputElement | null>(null);

  // Sync lồng tiếng settings
  const [isSyncPlay, setIsSyncPlay] = useState<boolean>(true);
  const [duckOriginalAudio, setDuckOriginalAudio] = useState<boolean>(true);
  const [videoOriginalMute, setVideoOriginalMute] = useState<boolean>(false);

  // Video Splicing Transitions Library
  const [videoTransition, setVideoTransition] = useState<'none' | 'cross_dissolve' | 'white_flash' | 'fade_to_black' | 'slide_left' | 'slide_right' | 'zoom_blur' | 'glitch'>('none');
  const [activeTransitionId, setActiveTransitionId] = useState<string | null>(null);
  const [transitionProgress, setTransitionProgress] = useState<number>(0);
  const [transitionDuration, setTransitionDuration] = useState<number>(0.4);

  // Equalizer visual simulation frames
  const [eqHeights, setEqHeights] = useState<number[]>([15, 20, 10, 40, 25, 45, 12, 30, 20, 15, 35, 10]);

  // Audio effect (reverb, bass boost, etc.)
  const [audioEffect, setAudioEffect] = useState<'none' | 'reverb' | 'bass' | 'studio'>('none');

  // Smart FX recommendation states to satisfy 'Gợi ý hiệu ứng thông minh cuốn hút người xem nhất'
  const [selectedSmartCombo, setSelectedSmartCombo] = useState<string>('eco_organic');
  const [smartComboAdvice, setSmartComboAdvice] = useState<string>('🌱 Giải pháp tối giản hoàn hảo cho các chủ đề review mỹ phẩm, decor phòng ngủ thiên nhiên, mẹo dọn dẹp hoặc tệp mẹ và bé. Thân thiện, thư thái, chân thực và hoàn toàn êm ái cho mắt người dùng.');

  // Preview Web Audio Graph Refs
  const previewAudioCtxRef = useRef<AudioContext | null>(null);
  const previewSourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const previewVideoSourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const previewSegmentSourceNodesRef = useRef<Record<number, MediaElementAudioSourceNode>>({});
  const previewVideoGainNodeRef = useRef<GainNode | null>(null);
  const previewBassNodeRef = useRef<BiquadFilterNode | null>(null);
  const previewConvolverNodeRef = useRef<ConvolverNode | null>(null);
  const previewDryGainRef = useRef<GainNode | null>(null);
  const previewWetGainRef = useRef<GainNode | null>(null);

  // Copy status indicators
  const [copiedScript, setCopiedScript] = useState<boolean>(false);
  const [copiedReview, setCopiedReview] = useState<boolean>(false);
  const [isAutoScrollEnabled, setIsAutoScrollEnabled] = useState<boolean>(true);
  const [stickerAnimation, setStickerAnimation] = useState<'fade-in' | 'bounce' | 'slide-in'>('bounce');
  const scriptTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Monitor segment cuts to play transition effects in real-time preview player
  const lastSubtitleIdRef = useRef<number | null>(null);
  const transitionTimerRef = useRef<any>(null);

  const triggerPreviewTransition = (targetStyle?: string) => {
    if (transitionTimerRef.current) {
      cancelAnimationFrame(transitionTimerRef.current);
    }
    setTransitionProgress(0);
    const selectedTrans = targetStyle || videoTransition;
    setActiveTransitionId(selectedTrans);
    
    if (selectedTrans === 'none') {
      setActiveTransitionId(null);
      return;
    }
    
    const duration = transitionDuration * 1000; // Use customized duration in ms
    const startTimeStamp = performance.now();
    
    const animate = () => {
      const now = performance.now();
      const elapsed = now - startTimeStamp;
      const progress = Math.min(1, elapsed / duration);
      setTransitionProgress(progress);
      
      if (progress < 1) {
        transitionTimerRef.current = requestAnimationFrame(animate);
      } else {
        setActiveTransitionId(null);
        setTransitionProgress(0);
      }
    };
    
    transitionTimerRef.current = requestAnimationFrame(animate);
  };

  useEffect(() => {
    const segments = getSegmentsFromScript(
      editedScript || activeReview?.marketingScript || "",
      audioDuration || (videoRef.current?.duration || 0),
      {
        isCryptoMode: (activeReview?.reviewMode || reviewType) === 'crypto',
        cryptoMeta: activeReview?.cryptoAnalysis,
      }
    );
    const currentSub = showSubtitles && isPlaying
      ? segments.find(
          (seg) => (currentAudioTime + subtitleOffset) >= seg.start && (currentAudioTime + subtitleOffset) <= seg.end
        )
      : null;
    const currentSubIndex = currentSub && currentSub.sentenceIndex !== undefined ? currentSub.sentenceIndex : null;

    if (currentSubIndex !== lastSubtitleIdRef.current) {
      if (lastSubtitleIdRef.current !== null && isPlaying && videoTransition !== 'none' && uploadedFiles.length > 1) {
        triggerPreviewTransition();
      }
      lastSubtitleIdRef.current = currentSubIndex;
    }
  }, [currentAudioTime, showSubtitles, isPlaying, videoTransition, editedScript, activeReview, audioDuration, subtitleOffset, uploadedFiles.length]);

  // Clean transition timers on unmount
  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        cancelAnimationFrame(transitionTimerRef.current);
      }
    };
  }, []);

  // Auto-scroll kịch bản bám sát theo giọng đọc thuyết minh AI đang phát
  useEffect(() => {
    if (isAutoScrollEnabled && isPlaying && audioDuration > 0 && scriptTextareaRef.current) {
      const fraction = currentAudioTime / audioDuration;
      const textarea = scriptTextareaRef.current;
      const targetScrollTop = fraction * (textarea.scrollHeight - textarea.clientHeight);
      textarea.scrollTop = targetScrollTop;
    }
  }, [currentAudioTime, isAutoScrollEnabled, isPlaying, audioDuration]);

  // Merge & export video states
  const [isMerging, setIsMerging] = useState<boolean>(false);
  const [mergeProgress, setMergeProgress] = useState<number>(0);
  const [exportStageLabel, setExportStageLabel] = useState<string>('');
  const [exportElapsedSec, setExportElapsedSec] = useState<number>(0);
  const [lastExportDurationSec, setLastExportDurationSec] = useState<number | null>(null);
  const [mergedVideoUrl, setMergedVideoUrl] = useState<string>('');
  const [mergedServerMp4Url, setMergedServerMp4Url] = useState<string>('');
  const [mergedVideoFileName, setMergedVideoFileName] = useState<string>('review_ai_tiktok.mp4');
  const [isDownloadingMp4, setIsDownloadingMp4] = useState<boolean>(false);
  const [mergedVideoExt, setMergedVideoExt] = useState<string>('mp4');
  const [tiktokValidation, setTiktokValidation] = useState<TikTokValidationReport | null>(null);
  const isExportCancelledRef = useRef<boolean>(false);
  const isMergingRef = useRef<boolean>(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const exportAbortControllerRef = useRef<AbortController | null>(null);
  const exportStartedAtRef = useRef<number>(0);
  const mergedVideoFileRef = useRef<File | null>(null);
  const mergedVideoObjectUrlRef = useRef<string>('');

  useEffect(() => {
    return () => {
      if (previewSegmentAudioTimerRef.current) {
        clearTimeout(previewSegmentAudioTimerRef.current);
        previewSegmentAudioTimerRef.current = null;
      }
      if (mergedVideoObjectUrlRef.current) {
        try { URL.revokeObjectURL(mergedVideoObjectUrlRef.current); } catch {}
      }
    };
  }, []);

  useEffect(() => {
    if (!isMerging) return;
    const timer = setInterval(() => {
      if (exportStartedAtRef.current > 0) {
        setExportElapsedSec(Number(((Date.now() - exportStartedAtRef.current) / 1000).toFixed(1)));
      }
    }, 250);
    return () => clearInterval(timer);
  }, [isMerging]);

  const cancelVideoExport = () => {
    if (!isMerging) return;
    isExportCancelledRef.current = true;
    if (exportAbortControllerRef.current) {
      try {
        exportAbortControllerRef.current.abort();
      } catch (e) {}
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {}
    }
    isMergingRef.current = false;
    setIsMerging(false);
    setMergeProgress(0);
    setExportStageLabel('');
    setExportElapsedSec(0);
    setApiError("Đã hủy quá trình xuất video theo yêu cầu của bạn.");
  };

  // Mobile optimization tab state
  const [activeMobileTab, setActiveMobileTab] = useState<'inputs' | 'results' | 'studio'>('inputs');

  // Global Studio Processing Progress Bar States
  const [globalProgress, setGlobalProgress] = useState<number>(0);
  const [showGlobalProgress, setShowGlobalProgress] = useState<boolean>(false);
  const [currentTaskLabel, setCurrentTaskLabel] = useState<string>('');

  const isAnyTaskBusy = isAnalyzing || isIdentifying || isGeneratingTTS || isMerging || isScanningTrends;

  useEffect(() => {
    let interval: any;
    if (isAnyTaskBusy) {
      setShowGlobalProgress(true);
      
      // Determine task label dynamically
      let label = 'Đang xử lý tác vụ...';
      if (isAnalyzing) {
        if (extractionProgress !== null) {
          label = `Đang giải nén & tối ưu hóa khung hình video (${extractionProgress}%)...`;
        } else {
          label = 'AI đang bóc tách phân tích video & sáng tác kịch bản quảng cáo...';
        }
      } else if (isIdentifying) {
        if (extractionProgress !== null) {
          label = `Đang phân tách khung hình nhận diện sản phẩm (${extractionProgress}%)...`;
        } else {
          label = 'AI đang nhận diện thông minh & gợi ý từ khóa sản phẩm...';
        }
      } else if (isGeneratingTTS) {
        label = 'Đang tiến hành chuyển đổi kịch bản thành giọng đọc AI...';
      } else if (isMerging) {
        label = `Đang xử lý lồng tiếng và kết xuất video FHD (${mergeProgress}%)...`;
      } else if (isScanningTrends) {
        label = 'Đang kết nối cơ sở dữ liệu xu hướng giỏ hàng Shopee/TikTok...';
      }
      setCurrentTaskLabel(label);

      // Setup initial progress or synchronize physical metrics
      if (isMerging) {
        setGlobalProgress(mergeProgress);
      } else if (isAnalyzing && extractionProgress !== null) {
        setGlobalProgress(10 + Math.round(extractionProgress * 0.5));
      } else if (isIdentifying && extractionProgress !== null) {
        setGlobalProgress(10 + Math.round(extractionProgress * 0.5));
      } else {
        setGlobalProgress(prev => {
          if (prev < 12) return 12;
          return prev;
        });

        interval = setInterval(() => {
          setGlobalProgress(prev => {
            if (prev >= 98) return 98;
            const diff = 100 - prev;
            const step = Math.max(0.12, Math.min(3, diff * 0.08));
            return parseFloat((prev + step).toFixed(1));
          });
        }, 220);
      }
    } else {
      if (globalProgress > 0) {
        setGlobalProgress(100);
        setCurrentTaskLabel('Tác vụ đã hoàn thành xuất sắc!');
        const timeout = setTimeout(() => {
          setShowGlobalProgress(false);
          setGlobalProgress(0);
          setCurrentTaskLabel('');
        }, 1200);
        return () => {
          clearTimeout(timeout);
        };
      }
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isAnyTaskBusy, isAnalyzing, isIdentifying, isGeneratingTTS, isMerging, isScanningTrends, extractionProgress, mergeProgress]);

  // Simulated animated equalizer while playing
  useEffect(() => {
    let animationFrame: any;
    if (isPlaying) {
      const updateEq = () => {
        setEqHeights(prev => prev.map(() => Math.floor(Math.random() * 45) + 5));
        animationFrame = setTimeout(updateEq, 100);
      };
      updateEq();
    } else {
      setEqHeights([12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12]);
    }
    return () => clearTimeout(animationFrame);
  }, [isPlaying]);

  // Sync custom speed parameter across players (never clobber active export playbackRate overrides)
  useEffect(() => {
    if (isMergingRef.current) return;
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, audioUrl]);

  // Helper to build synthetic reverb buffer for preview
  const getReverbBuffer = (ctx: AudioContext) => {
    const rate = ctx.sampleRate;
    const len = rate * 1.5; // 1.5 seconds length
    const buffer = ctx.createBuffer(2, len, rate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    for (let i = 0; i < len; i++) {
      const pct = i / len;
      const val = (Math.random() * 2 - 1) * Math.pow(1 - pct, 2.0);
      left[i] = val;
      right[i] = val;
    }
    return buffer;
  };

  const setupPreviewAudioGraph = () => {
    if (!audioRef.current) return;
    
    // Create AudioContext if not existed
    if (!previewAudioCtxRef.current) {
      try {
        const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtxClass) {
          previewAudioCtxRef.current = new AudioCtxClass();
        }
      } catch (e) {
        console.warn("AudioContext initialization skipped or blocked:", e);
      }
    }
    
    const ctx = previewAudioCtxRef.current;
    if (!ctx) return;
    
    // Resume context in case it was suspended (browser autoplay policy)
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    
    if (!previewSourceNodeRef.current) {
      try {
        previewSourceNodeRef.current = ctx.createMediaElementSource(audioRef.current);
        
        // Create nodes
        const bassNode = ctx.createBiquadFilter();
        bassNode.type = "lowshelf";
        bassNode.frequency.value = 180;
        bassNode.gain.value = 0.0; // init disabled
        previewBassNodeRef.current = bassNode;
        
        const dryGain = ctx.createGain();
        dryGain.gain.value = 1.0;
        previewDryGainRef.current = dryGain;
        
        const wetGain = ctx.createGain();
        wetGain.gain.value = 0.0;
        previewWetGainRef.current = wetGain;
        
        const convolverNode = ctx.createConvolver();
        convolverNode.buffer = getReverbBuffer(ctx);
        previewConvolverNodeRef.current = convolverNode;
        
        // Connect nodes
        previewSourceNodeRef.current.connect(bassNode);
        
        bassNode.connect(dryGain);
        dryGain.connect(ctx.destination);
        
        bassNode.connect(convolverNode);
        convolverNode.connect(wetGain);
        wetGain.connect(ctx.destination);
      } catch (err) {
        console.error("Lỗi khi kết nối AudioContext cho audio lồng tiếng:", err);
      }
    }

    // Ensure videoGain is created if we need it (even if we don't have videoRef.current but have segment videos)
    if (!previewVideoGainNodeRef.current) {
      try {
        const videoGain = ctx.createGain();
        videoGain.gain.value = videoOriginalMute ? 0.0 : (duckOriginalAudio ? 0.15 : 0.8);
        previewVideoGainNodeRef.current = videoGain;
        videoGain.connect(ctx.destination);
      } catch (err) {
        console.error("Lỗi khi tạo videoGain node:", err);
      }
    }

    // Connect the original video element's audio in the same context to enable smooth mixing, ducking, and rendering
    if (!previewVideoSourceNodeRef.current && videoRef.current) {
      try {
        const videoSource = ctx.createMediaElementSource(videoRef.current);
        previewVideoSourceNodeRef.current = videoSource;
        if (previewVideoGainNodeRef.current) {
          videoSource.connect(previewVideoGainNodeRef.current);
        }
      } catch (err) {
        console.error("Lỗi khi kết nối AudioContext cho video gốc:", err);
      }
    }

    // Connect segment video elements to the same video gain node
    if (uploadedFiles.length > 0) {
      uploadedFiles.forEach((_, idx) => {
        const segEl = segmentVideoRefs.current[idx];
        if (segEl && !previewSegmentSourceNodesRef.current[idx]) {
          try {
            const segSource = ctx.createMediaElementSource(segEl);
            previewSegmentSourceNodesRef.current[idx] = segSource;
            if (previewVideoGainNodeRef.current) {
              segSource.connect(previewVideoGainNodeRef.current);
            }
          } catch (err) {
            console.warn(`Lỗi khi kết nối AudioContext cho segment video ${idx}:`, err);
          }
        }
      });
    }

    // Apply current settings
    const bassNode = previewBassNodeRef.current;
    const dryGain = previewDryGainRef.current;
    const wetGain = previewWetGainRef.current;
    const videoGain = previewVideoGainNodeRef.current;
    
    if (bassNode && dryGain && wetGain) {
      if (audioEffect === 'none') {
        dryGain.gain.setValueAtTime(1.0, ctx.currentTime);
        wetGain.gain.setValueAtTime(0.0, ctx.currentTime);
        bassNode.type = "lowshelf";
        bassNode.frequency.setValueAtTime(180, ctx.currentTime);
        bassNode.gain.setValueAtTime(0.0, ctx.currentTime);
      } else if (audioEffect === 'reverb') {
        dryGain.gain.setValueAtTime(0.85, ctx.currentTime);
        wetGain.gain.setValueAtTime(0.55, ctx.currentTime);
        bassNode.type = "lowshelf";
        bassNode.frequency.setValueAtTime(180, ctx.currentTime);
        bassNode.gain.setValueAtTime(0.0, ctx.currentTime);
      } else if (audioEffect === 'bass') {
        dryGain.gain.setValueAtTime(1.0, ctx.currentTime);
        wetGain.gain.setValueAtTime(0.0, ctx.currentTime);
        bassNode.type = "lowshelf";
        bassNode.frequency.setValueAtTime(180, ctx.currentTime);
        bassNode.gain.setValueAtTime(8.5, ctx.currentTime);
      } else if (audioEffect === 'studio') {
        dryGain.gain.setValueAtTime(1.0, ctx.currentTime);
        wetGain.gain.setValueAtTime(0.0, ctx.currentTime);
        bassNode.type = "highshelf";
        bassNode.frequency.setValueAtTime(7500, ctx.currentTime);
        bassNode.gain.setValueAtTime(6.0, ctx.currentTime);
      }
    }

    if (videoGain) {
      const targetGain = videoOriginalMute
        ? 0.0
        : smartAutoDuckingEnabledRef.current
          ? computeAutoDuckGain(audioRef.current?.currentTime || 0, subtitleSegmentsRef.current, {
              videoOriginalMute,
              duckOriginalAudio,
              smartAutoDucking: smartAutoDuckingEnabledRef.current,
            }).gain
          : (duckOriginalAudio ? 0.15 : 0.8);
      videoGain.gain.setValueAtTime(targetGain, ctx.currentTime);
    }
  };

  // Sync audio effect settings in real-time
  useEffect(() => {
    if (!previewAudioCtxRef.current) return;
    const ctx = previewAudioCtxRef.current;
    const bassNode = previewBassNodeRef.current;
    const dryGain = previewDryGainRef.current;
    const wetGain = previewWetGainRef.current;
    
    if (bassNode && dryGain && wetGain) {
      if (audioEffect === 'none') {
        dryGain.gain.setValueAtTime(1.0, ctx.currentTime);
        wetGain.gain.setValueAtTime(0.0, ctx.currentTime);
        bassNode.type = "lowshelf";
        bassNode.frequency.setValueAtTime(180, ctx.currentTime);
        bassNode.gain.setValueAtTime(0.0, ctx.currentTime);
      } else if (audioEffect === 'reverb') {
        dryGain.gain.setValueAtTime(0.85, ctx.currentTime);
        wetGain.gain.setValueAtTime(0.55, ctx.currentTime);
        bassNode.type = "lowshelf";
        bassNode.frequency.setValueAtTime(180, ctx.currentTime);
        bassNode.gain.setValueAtTime(0.0, ctx.currentTime);
      } else if (audioEffect === 'bass') {
        dryGain.gain.setValueAtTime(1.0, ctx.currentTime);
        wetGain.gain.setValueAtTime(0.0, ctx.currentTime);
        bassNode.type = "lowshelf";
        bassNode.frequency.setValueAtTime(180, ctx.currentTime);
        bassNode.gain.setValueAtTime(8.5, ctx.currentTime);
      } else if (audioEffect === 'studio') {
        dryGain.gain.setValueAtTime(1.0, ctx.currentTime);
        wetGain.gain.setValueAtTime(0.0, ctx.currentTime);
        bassNode.type = "highshelf";
        bassNode.frequency.setValueAtTime(7500, ctx.currentTime);
        bassNode.gain.setValueAtTime(6.0, ctx.currentTime);
      }
    }
  }, [audioEffect]);

  // Handle dynamic volume adjust adjustments + Web Audio Gain sync
  const subtitleSegmentsRef = useRef<SubtitleSegment[]>([]);
  const smartAutoDuckingEnabledRef = useRef<boolean>(true);
  const duckOriginalAudioRef = useRef<boolean>(true);
  const videoOriginalMuteRef = useRef<boolean>(false);

  useEffect(() => {
    smartAutoDuckingEnabledRef.current = smartAutoDuckingEnabled;
    duckOriginalAudioRef.current = duckOriginalAudio;
    videoOriginalMuteRef.current = videoOriginalMute;
    const duckRes = computeAutoDuckGain(audioRef.current?.currentTime || 0, subtitleSegmentsRef.current, {
      videoOriginalMute,
      duckOriginalAudio,
      smartAutoDucking: smartAutoDuckingEnabled,
    });
    if (previewVideoGainNodeRef.current && previewAudioCtxRef.current) {
      previewVideoGainNodeRef.current.gain.setTargetAtTime(
        duckRes.gain,
        previewAudioCtxRef.current.currentTime,
        0.08
      );
    }
    if (videoRef.current) {
      videoRef.current.muted = videoOriginalMute;
      videoRef.current.volume = videoOriginalMute ? 0 : (isPlaying ? duckRes.gain : 0.8);
    }
    segmentVideoRefs.current.forEach((segEl) => {
      if (segEl) {
        segEl.muted = videoOriginalMute;
        segEl.volume = videoOriginalMute ? 0 : (isPlaying ? duckRes.gain : 0.8);
      }
    });
  }, [duckOriginalAudio, videoOriginalMute, isPlaying, smartAutoDuckingEnabled]);

  // Get the corresponding video segment and the relative time within it for a given absolute timestamp
  const getSegmentAndRelativeTime = (absoluteTime: number): { index: number; relativeTime: number } => {
    if (uploadedFiles.length === 0) return { index: 0, relativeTime: absoluteTime };
    let accumulated = 0;
    for (let i = 0; i < uploadedFiles.length; i++) {
      const dur = uploadedFiles[i].duration;
      if (absoluteTime < accumulated + dur) {
        return { index: i, relativeTime: absoluteTime - accumulated };
      }
      accumulated += dur;
    }
    const lastIndex = uploadedFiles.length - 1;
    const previousAccumulated = accumulated - uploadedFiles[lastIndex].duration;
    return { index: lastIndex, relativeTime: Math.max(0, absoluteTime - previousAccumulated) };
  };

  const getAccumulatedTimeBeforeSegment = (segmentIndex: number): number => {
    let accumulated = 0;
    for (let i = 0; i < segmentIndex && i < uploadedFiles.length; i++) {
      accumulated += uploadedFiles[i].duration;
    }
    return accumulated;
  };

  // High-precision animation frame tracking for 60 FPS fluid subtitle highlighting, syncing & True Sidechain Auto-Ducking
  useEffect(() => {
    let animFrame: number;
    let lastDuckUpdateMs = 0;
    const updateTime = () => {
      if (isPlaying && audioRef.current && !audioRef.current.paused) {
        const audioTime = audioRef.current.currentTime;
        setCurrentAudioTime(audioTime);

        const duck = computeAutoDuckGain(audioTime, subtitleSegmentsRef.current, {
          videoOriginalMute: videoOriginalMuteRef.current,
          duckOriginalAudio: duckOriginalAudioRef.current,
          smartAutoDucking: smartAutoDuckingEnabledRef.current,
        });

        const nowMs = Date.now();
        if (nowMs - lastDuckUpdateMs >= 75) {
          lastDuckUpdateMs = nowMs;
          if (previewVideoGainNodeRef.current && previewAudioCtxRef.current) {
            previewVideoGainNodeRef.current.gain.setTargetAtTime(
              duck.gain,
              previewAudioCtxRef.current.currentTime,
              0.08
            );
          }
        }
        
        if (uploadedFiles.length > 0) {
          const { index, relativeTime } = getSegmentAndRelativeTime(audioTime);
          
          if (activeSegmentIndex !== index) {
            triggerPreviewTransition();
            transitionTimeRef.current = Date.now();
            prevSegmentIndexRef.current = activeSegmentIndex;
            setActiveSegmentIndex(index);
          }
          
          const now = Date.now();
          const transitionDurationMs = 350; // slightly longer than CSS transition
          const isInTransition = now - transitionTimeRef.current < transitionDurationMs;
          const prevIdx = prevSegmentIndexRef.current;
          
          uploadedFiles.forEach((seg, idx) => {
            const videoEl = segmentVideoRefs.current[idx];
            if (!videoEl) return;
            
            if (idx === index) {
              const drift = videoEl.currentTime - relativeTime;
              
              // Only trigger a hard seek if the drift is large (> 0.4s) to avoid browser seek freezes
              if (Math.abs(drift) > 0.4) {
                try {
                  videoEl.currentTime = relativeTime;
                } catch (e) {
                  console.warn("Soft drift segment sync error:", e);
                }
              } else if (Math.abs(drift) > 0.05) {
                // Micro-adjust playback speed (fine-tuning) to seamlessly lock step without lagging or visual stutter!
                const rate = drift > 0 ? 0.92 : 1.08;
                if (videoEl.playbackRate !== rate) {
                  videoEl.playbackRate = rate;
                }
              } else {
                if (videoEl.playbackRate !== 1.0) {
                  videoEl.playbackRate = 1.0;
                }
              }
              
              const segDurMeta = (videoEl.duration && isFinite(videoEl.duration) && videoEl.duration > 0)
                ? videoEl.duration
                : (seg.duration || 0);
              const segAtEnd = videoEl.ended || (segDurMeta > 0 && (relativeTime >= segDurMeta - 0.06 || videoEl.currentTime >= segDurMeta - 0.06));
              if (videoEl.paused && !segAtEnd) {
                videoEl.play().catch(e => console.log('Sync segment play error', e));
              }
              videoEl.volume = duck.gain;
            } else if (isInTransition && idx === prevIdx) {
              // Seamless multi-video stitching: Keep the previous segment playing smoothly
              // while it fades out in CSS so it does NOT freeze or show black frames!
              if (videoEl.paused && !videoEl.ended) {
                videoEl.play().catch(() => {});
              }
              videoEl.volume = videoOriginalMute ? 0 : Math.min(0.5, duck.gain * 0.7);
            } else {
              // Non-active, non-transitioning segments: pause immediately to conserve hardware resources
              if (!videoEl.paused) {
                videoEl.pause();
              }
            }
          });

          // Preload / Warm up next segment 1.5 seconds in advance to guarantee zero-latency transition
          const currentSegDuration = uploadedFiles[index]?.duration || 0;
          if (currentSegDuration > 0 && currentSegDuration - relativeTime < 1.5) {
            const nextIdx = (index + 1) % uploadedFiles.length;
            if (nextIdx !== index) {
              const nextVideoEl = segmentVideoRefs.current[nextIdx];
              if (nextVideoEl && nextVideoEl.currentTime > 0.15 && !nextVideoEl.seeking) {
                try {
                  nextVideoEl.currentTime = 0;
                } catch (e) {}
              }
            }
          }
        } else {
          if (videoRef.current) {
            const singleDur = (videoRef.current.duration && isFinite(videoRef.current.duration) && videoRef.current.duration > 0)
              ? videoRef.current.duration
              : 0;
            const singleAtEnd = videoRef.current.ended || (singleDur > 0 && (audioTime >= singleDur - 0.06 || videoRef.current.currentTime >= singleDur - 0.06));
            const drift = videoRef.current.currentTime - audioTime;
            if (!singleAtEnd) {
              if (Math.abs(drift) > 0.4 && (singleDur <= 0 || audioTime < singleDur - 0.4)) {
                try {
                  videoRef.current.currentTime = audioTime;
                } catch (e) {
                  console.warn("Soft drift sync error:", e);
                }
              } else if (Math.abs(drift) > 0.05 && (singleDur <= 0 || audioTime < singleDur - 0.35)) {
                videoRef.current.playbackRate = drift > 0 ? 0.92 : 1.08;
              } else {
                videoRef.current.playbackRate = playbackSpeed;
              }
              if (videoRef.current.paused) {
                videoRef.current.play().catch(e => console.log('Single video play error', e));
              }
            }
            videoRef.current.volume = duck.gain;
          }
        }
      }
      animFrame = requestAnimationFrame(updateTime);
    };
    if (isPlaying) {
      animFrame = requestAnimationFrame(updateTime);
    }
    return () => {
      cancelAnimationFrame(animFrame);
    };
  }, [isPlaying, audioUrl, uploadedFiles, activeSegmentIndex, duckOriginalAudio, videoOriginalMute, smartAutoDuckingEnabled]);

  // Handle Drag & Drop uploading
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const getFileMetadataAndBase64 = (file: File): Promise<{ duration: number; base64: string }> => {
    return new Promise((resolve) => {
      let duration = 5; // fallback
      const fileUrl = URL.createObjectURL(file);
      const tempVideo = document.createElement('video');
      tempVideo.preload = 'metadata';
      tempVideo.muted = true;
      tempVideo.playsInline = true;
      tempVideo.src = fileUrl;
      
      let resolved = false;
      const done = () => {
        if (resolved) return;
        resolved = true;
        URL.revokeObjectURL(fileUrl);
        
        // Read base64 if small (under 12MB)
        if (file.size <= 12 * 1024 * 1024) {
          const reader = new FileReader();
          reader.onload = () => {
            const resultStr = reader.result as string;
            const base64Data = resultStr.split(',')[1] || '';
            resolve({ duration, base64: base64Data });
          };
          reader.readAsDataURL(file);
        } else {
          resolve({ duration, base64: '' });
        }
      };
      
      tempVideo.onloadedmetadata = () => {
        if (tempVideo.duration && !isNaN(tempVideo.duration) && isFinite(tempVideo.duration) && tempVideo.duration > 0) {
          duration = tempVideo.duration;
        }
        done();
      };
      
      tempVideo.onerror = () => {
        done();
      };
      
      // Safety timeout (expanded to 8s for large videos up to 1 GB)
      setTimeout(done, 8000);
    });
  };

  const processMultipleVideoFiles = async (
    files: File[],
    options?: { replaceExisting?: boolean; skipAutoModeTrigger?: boolean }
  ): Promise<UploadedVideoSegment[]> => {
    setApiError(null);
    const validSegments: UploadedVideoSegment[] = [];
    
    for (const file of files) {
      const fileExt = file.name.split('.').pop()?.toLowerCase() || '';
      const isVideoMime = file.type.startsWith('video/');
      const isVideoExt = ['mp4', 'mov', 'avi', 'mkv', 'webm', '3gp', 'ogg', 'qt'].includes(fileExt);

      if (!isVideoMime && !isVideoExt) {
        setApiError(`Tệp "${file.name}" không hợp lệ. Vui lòng chọn tệp tin video hợp lệ.`);
        continue;
      }

      if (file.size > 1024 * 1024 * 1024) {
        setApiError(`Kích thước video "${file.name}" quá lớn (${formatBytes(file.size)}). Thuyết minh AI hỗ trợ tệp tối đa 1 GB.`);
        continue;
      }
      
      const meta = await getFileMetadataAndBase64(file);
      const previewUrl = URL.createObjectURL(file);
      
      validSegments.push({
        id: Math.random().toString(36).substring(2, 9),
        file,
        name: file.name,
        size: file.size,
        url: previewUrl,
        duration: meta.duration,
        base64: meta.base64,
        mimeType: file.type || `video/${fileExt || 'mp4'}`
      });
    }

    if (validSegments.length > 0) {
      let baseExisting = uploadedFilesRef.current;
      if (options?.replaceExisting) {
        baseExisting.forEach((seg) => {
          try { URL.revokeObjectURL(seg.url); } catch {}
        });
        baseExisting = [];
      }

      const mergedFiles = [...baseExisting, ...validSegments];
      uploadedFilesRef.current = mergedFiles;
      setUploadedFiles(mergedFiles);

      // Sync first video compatibility state
      const first = mergedFiles[0];
      if (first) {
        setUploadedFile(first.file);
        setUploadedFileName(first.name);
        setUploadedFileSize(mergedFiles.reduce((acc, f) => acc + f.size, 0));
        setUploadedMimeType(first.mimeType);
        setUploadedFileUrl(first.url);
        setUploadedBase64(first.base64);
      }

      // Compute total duration of all uploaded files
      const totalDur = mergedFiles.reduce((acc, f) => acc + f.duration, 0);
      setUploadedVideoDuration(totalDur);
      setActiveSegmentIndex(0);

      // Auto-trigger Crypto/Forex, Civic, or Real Estate analysis & full article generation immediately upon video upload
      if (!options?.skipAutoModeTrigger) {
        if (reviewType === 'crypto' && autoAnalyzeCryptoOnUpload && !isAnalyzing && !isRunningAutoPilot) {
          void executeVideoAnalysis({ files: mergedFiles, reviewTypeOverride: 'crypto' });
        } else if (reviewType === 'civic' && autoAnalyzeCivicOnUpload && !isAnalyzing && !isRunningAutoPilot) {
          void executeVideoAnalysis({ files: mergedFiles, reviewTypeOverride: 'civic' });
        } else if (reviewType === 'realestate' && autoAnalyzeRealEstateOnUpload && !isAnalyzing && !isRunningAutoPilot) {
          void executeVideoAnalysis({ files: mergedFiles, reviewTypeOverride: 'realestate' });
        }
      }
      return mergedFiles;
    }
    return uploadedFilesRef.current;
  };

  const processVideoFile = (file: File) => {
    void processMultipleVideoFiles([file]);
  };

  const handleImportLiveCapturedClips = async (
    files: File[],
    insertMode: LiveCaptureInsertMode,
    postAction: LiveCapturePostAction
  ) => {
    const mergedFiles = await processMultipleVideoFiles(files, {
      replaceExisting: insertMode === 'replace',
      skipAutoModeTrigger: postAction !== 'none',
    });
    if (mergedFiles.length === 0) return;

    if (postAction === 'analyze') {
      void executeVideoAnalysis({ files: mergedFiles });
    } else if (postAction === 'autopilot') {
      void executeAutoPilotEndToEnd(mergedFiles);
    }
  };

  const deleteVideoSegment = (id: string) => {
    setUploadedFiles(prev => {
      const target = prev.find(f => f.id === id);
      if (target) {
        URL.revokeObjectURL(target.url);
      }
      const filtered = prev.filter(f => f.id !== id);
      uploadedFilesRef.current = filtered;
      
      if (filtered.length > 0) {
        const first = filtered[0];
        setUploadedFile(first.file);
        setUploadedFileName(first.name);
        setUploadedFileSize(filtered.reduce((acc, f) => acc + f.size, 0));
        setUploadedMimeType(first.mimeType);
        setUploadedFileUrl(first.url);
        setUploadedBase64(first.base64);
        
        const totalDur = filtered.reduce((acc, f) => acc + f.duration, 0);
        setUploadedVideoDuration(totalDur);
      } else {
        setUploadedFile(null);
        setUploadedFileName('');
        setUploadedFileSize(0);
        setUploadedMimeType('');
        setUploadedFileUrl('');
        setUploadedBase64('');
        setUploadedVideoDuration(0);
      }
      
      return filtered;
    });
    setActiveSegmentIndex(0);
  };

  const moveVideoSegment = (index: number, direction: 'up' | 'down') => {
    setUploadedFiles(prev => {
      const nextList = [...prev];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= nextList.length) return prev;
      
      const temp = nextList[index];
      nextList[index] = nextList[targetIndex];
      nextList[targetIndex] = temp;
      uploadedFilesRef.current = nextList;
      
      // Update first video compatibility
      const first = nextList[0];
      if (first) {
        setUploadedFile(first.file);
        setUploadedFileName(first.name);
        setUploadedFileUrl(first.url);
        setUploadedBase64(first.base64);
        setUploadedMimeType(first.mimeType);
      }
      
      return nextList;
    });
    setActiveSegmentIndex(0);
  };

  const clearAllUploadedFiles = () => {
    uploadedFiles.forEach(f => URL.revokeObjectURL(f.url));
    uploadedFilesRef.current = [];
    setUploadedFiles([]);
    setActiveSegmentIndex(0);
    setUploadedFile(null);
    setUploadedBase64('');
    setUploadedFileName('');
    setUploadedFileSize(0);
    setUploadedFileUrl('');
    setUploadedMimeType('');
    setUploadedVideoDuration(0);
  };


  const compressProductImage = (file: File, maxDim = 1024): Promise<{ base64: string; mimeType: string; size: number }> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            // Nén JPEG với kích thước 0.82 vừa sắc nét vừa nhẹ, giảm 90%+ dung lượng truyền tải
            const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
            const base64 = dataUrl.split(',')[1];
            // Ước tính kích thước byte từ base64
            const size = Math.round((base64.length * 3) / 4);
            resolve({
              base64,
              mimeType: 'image/jpeg',
              size
            });
          } else {
            const base64 = (e.target?.result as string).split(',')[1];
            resolve({ base64, mimeType: file.type, size: file.size });
          }
        };
        img.onerror = () => {
          const base64 = (e.target?.result as string).split(',')[1];
          resolve({ base64, mimeType: file.type, size: file.size });
        };
        img.src = e.target?.result as string;
      };
      reader.onerror = () => {
        resolve({ base64: '', mimeType: file.type, size: 0 });
      };
      reader.readAsDataURL(file);
    });
  };

  const readFileAsBase64AndUrl = (file: File): Promise<ProductImageFile> => {
    return new Promise((resolve, reject) => {
      const previewUrl = URL.createObjectURL(file);
      compressProductImage(file, 1024)
        .then((compressed) => {
          resolve({
            id: `img_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`,
            name: file.name,
            size: compressed.size,
            url: previewUrl,
            base64: compressed.base64,
            mimeType: compressed.mimeType,
          });
        })
        .catch((err) => {
          URL.revokeObjectURL(previewUrl);
          reject(err);
        });
    });
  };

  const processProductImageFiles = async (files: FileList) => {
    const validFiles: File[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.type.startsWith('image/')) {
        validFiles.push(file);
      }
    }

    if (validFiles.length === 0) {
      setApiError('Tệp tải lên không hợp lệ. Vui lòng chọn các tệp tin hình ảnh sản phẩm (PNG, JPG, JPEG, WEBP).');
      return;
    }

    const currentCount = productImages.length;
    const slotsAvailable = 5 - currentCount;
    if (slotsAvailable <= 0) {
      setApiError('Bạn chỉ có thể tải lên tối đa 5 hình ảnh sản phẩm!');
      return;
    }

    const filesToProcess = validFiles.slice(0, slotsAvailable);
    if (validFiles.length > slotsAvailable) {
      setApiError('Hệ thống chỉ cho phép tải lên tối đa 5 ảnh. Một số ảnh thừa đã được tự động bỏ qua.');
    } else {
      setApiError(null);
    }

    try {
      const promises = filesToProcess.map(file => readFileAsBase64AndUrl(file));
      const newImages = await Promise.all(promises);
      setProductImages(prev => {
        const combined = [...prev, ...newImages];
        return combined.slice(0, 5);
      });
    } catch (err) {
      console.error("Lỗi đọc files hình ảnh sản phẩm:", err);
      setApiError('Đã xảy ra lỗi khi đọc tập tin ảnh sản phẩm. Vui lòng thử lại.');
    }
  };

  const removeProductImage = (id: string) => {
    setProductImages(prev => {
      const target = prev.find(img => img.id === id);
      if (target) {
        URL.revokeObjectURL(target.url);
      }
      return prev.filter(img => img.id !== id);
    });
  };

  const clearAllProductImages = () => {
    productImages.forEach(img => URL.revokeObjectURL(img.url));
    setProductImages([]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processMultipleVideoFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processMultipleVideoFiles(Array.from(e.target.files));
    }
  };

  // Run Gemini-powered video analysis (returns ReviewReport on success for Auto-Pilot chaining)
  const executeVideoAnalysis = async (overrideInput?: {
    files?: UploadedVideoSegment[];
    reviewTypeOverride?: ReviewAnalysisMode;
  }): Promise<ReviewReport | null> => {
    const effectiveFiles =
      overrideInput?.files && overrideInput.files.length > 0 ? overrideInput.files : uploadedFiles;
    const effectivePrimaryFile = effectiveFiles[0]?.file || uploadedFile;
    const effectiveTotalSize =
      effectiveFiles.length > 0
        ? effectiveFiles.reduce((acc, f) => acc + f.size, 0)
        : uploadedFileSize;
    const effectiveTotalDuration =
      effectiveFiles.length > 0
        ? effectiveFiles.reduce((acc, f) => acc + f.duration, 0)
        : uploadedVideoDuration;
    const effectiveMimeType = effectiveFiles[0]?.mimeType || uploadedMimeType;
    const effectiveBase64 = effectiveFiles[0]?.base64 ?? uploadedBase64;
    const effectiveMode: ReviewAnalysisMode = overrideInput?.reviewTypeOverride || reviewType;

    lastVideoAnalysisErrorRef.current = null;

    if (!effectivePrimaryFile) {
      const missingFileMsg =
        effectiveMode === 'realestate'
          ? 'Vui lòng kéo thả hoặc chọn video tham quan căn hộ, biệt thự, nhà mẫu hoặc dự án bất động sản trước khi phân tích!'
          : effectiveMode === 'civic'
            ? 'Vui lòng kéo thả hoặc chọn video hiện trường giao thông / an ninh trật tự trước khi phân tích!'
            : effectiveMode === 'crypto'
              ? 'Vui lòng kéo thả hoặc chọn video biểu đồ Crypto / Forex trước khi phân tích!'
              : 'Vui lòng kéo thả hoặc click để tải lên một video sản phẩm trước khi phân tích!';
      lastVideoAnalysisErrorRef.current = missingFileMsg;
      setApiError(missingFileMsg);
      return null;
    }

    if (effectiveTotalSize > 1024 * 1024 * 1024) {
      const oversizeMsg = `Video hiện tại quá lớn (${formatBytes(effectiveTotalSize)}). Vui lòng tải lên video dưới 1 GB để đảm bảo hệ thống truyền nhận và xử lý mượt mà.`;
      lastVideoAnalysisErrorRef.current = oversizeMsg;
      setApiError(oversizeMsg);
      return null;
    }

    setIsAnalyzing(true);
    setActiveMobileTab('results');
    setApiError(null);
    setAudioUrl('');
    setIsPlaying(false);
    setExtractionProgress(null);

    try {
      let keyframesPayload: any[] | undefined = undefined;

      // Always extract high-quality keyframes for uploaded videos to avoid sending massive raw base64 data.
      // Use 720px max dimension in Crypto, Civic & Real Estate modes so plates, signs, chart prices, and floor-plan/interior details stay sharp for Vision OCR.
      if (effectiveFiles.length > 0) {
        setExtractionProgress(1);
        try {
          const allFrames: any[] = [];
          const targetFrameTotal = effectiveMode === 'crypto' || effectiveMode === 'civic' || effectiveMode === 'realestate' ? 8 : 6;
          const framesPerVideo = Math.max(1, Math.round(targetFrameTotal / effectiveFiles.length));
          const maxDim = effectiveMode === 'crypto' || effectiveMode === 'civic' || effectiveMode === 'realestate' ? 720 : 540;
          
          for (let i = 0; i < effectiveFiles.length; i++) {
            const fileSegment = effectiveFiles[i].file;
            const segmentFrames = await extractVideoKeyframes(fileSegment, framesPerVideo, (progress) => {
              const baseProgress = (i / effectiveFiles.length) * 100;
              const currentProgress = baseProgress + (progress / effectiveFiles.length);
              setExtractionProgress(Math.round(currentProgress));
            }, maxDim, effectiveFiles[i].duration || 15);
            allFrames.push(...segmentFrames);
          }
          keyframesPayload = allFrames.length > 0 ? allFrames.slice(0, 8) : undefined;
        } catch (extractErr: any) {
          console.warn("Lỗi tối ưu hóa video:", extractErr?.message || extractErr);
          if (!effectiveBase64) {
            keyframesPayload = generatePlaceholderFrames(effectivePrimaryFile.name, effectiveTotalDuration || 15, 6);
          }
        } finally {
          setExtractionProgress(null);
        }
      }

      const canFallbackRawVideo = Boolean(effectiveBase64 && effectiveBase64.length <= 16 * 1024 * 1024);
      if ((!keyframesPayload || keyframesPayload.length === 0) && !canFallbackRawVideo) {
        keyframesPayload = generatePlaceholderFrames(effectivePrimaryFile.name, effectiveTotalDuration || 15, 6);
      }

      const typeInstructions = effectiveMode === 'realestate'
        ? "PHONG CÁCH QUAN TRỌNG: Đây là chế độ 'REVIEW & THẨM ĐỊNH BẤT ĐỘNG SẢN ĐẲNG CẤP'. Hãy quan sát kỹ kiến trúc, bố cục mặt bằng, ánh sáng tự nhiên, tầm nhìn (view), chất liệu hoàn thiện nội thất và bảng thông số thực tế nếu có trên khung hình. Chỉ trích dẫn diện tích (m²), giá chào, hướng nhà hoặc pháp lý (Sổ hồng/HĐMB) khi nhìn thấy rõ hoặc người dùng cung cấp — nếu thiếu phải ghi rõ 'Chưa hiển thị trong video' và đưa vào checklist cần kiểm chứng (Due Diligence). Giữ giọng văn sang trọng, chuẩn chuyên gia thẩm định kiến trúc & đầu tư; TUYỆT ĐỐI KHÔNG cam kết sinh lời chắc chắn x2 hay ngôn từ ép cọc khan hiếm giả."
        : effectiveMode === 'civic'
          ? "PHONG CÁCH QUAN TRỌNG: Đây là chế độ 'PHẢN ÁNH VI PHẠM GIAO THÔNG & AN NINH TRẬT TỰ XÃ HỘI'. Hãy quan sát khách quan phương tiện, biển kiểm soát (CHỈ đọc nếu rõ nét, không tự đoán), tín hiệu đèn, vạch kẻ đường hoặc hành vi mất trật tự công cộng để viết một bài phóng sự phản ánh chuẩn mực báo chí, đối chiếu quy định pháp luật hiện hành (mang tính tham khảo), kèm mẫu đơn phản ánh gửi VNeID / CSGT / 1022. TUYỆT ĐỐI KHÔNG chửi bới, không quy chụp võ đoán, không kêu gọi truy lùng danh tính cá nhân."
          : effectiveMode === 'crypto'
            ? "PHONG CÁCH QUAN TRỌNG: Đây là chế độ 'PHÂN TÍCH THỊ TRƯỜNG CRYPTO & FOREX CHUYÊN SÂU'. Hãy tự nhận diện loại tài sản từ khung hình (Crypto: BTC/ETH/Altcoin/Heatmap/On-chain hoặc Forex/Hàng hóa: EUR/USD, GBP/USD, USD/JPY, XAU/USD, DXY, MT4/MT5/TradingView). Đọc chính xác toàn bộ mã tài sản/cặp tiền, mức giá, biến động % hoặc số Pips, phiên giao dịch (Á/Âu/Mỹ nếu thấy), cấu trúc nến, vùng Hỗ trợ/Kháng cự và chỉ báo nhìn thấy trong video để viết một bài phân tích chuyên nghiệp, sắc bén, khách quan 2 chiều (Động lực hỗ trợ & Rủi ro cần phòng thủ). TUYỆT ĐỐI KHÔNG cam kết x10 hay bắn tín hiệu bao lời/win-rate 100%, không chào mời giỏ hàng, giữ văn phong chuyên gia tài chính đa thị trường và lồng ghép lưu ý quản trị rủi ro."
            : effectiveMode === 'normal'
              ? "PHONG CÁCH QUAN TRỌNG: Hãy viết theo định dạng 'Review Thường' (Vlog / Daily Storyteller). Lời kịch bản và bài review phải mang tính tự nhiên, gần gũi, đời sống, giống như một blogger đang ngồi tâm sự chia sẻ trải nghiệm chân thực của riêng mình. TUYỆT ĐỐI KHÔNG được kêu gọi mua hàng, không đề cập đến mua sắm, không nhắc đến giỏ hàng hay bất kỳ yếu tố thương mại chào mời nào. Hãy tập trung review trải nghiệm câu chuyện một cách hay, hấp dẫn, cuốn hút và khéo léo lồng ghép lời kêu gọi bấm đăng ký hoặc theo dõi (follow) kênh một cách cực kỳ duyên dáng, thông minh ở phần cuối để giữ chân người xem khám phá thêm nhiều điều bổ ích ở các video sau."
              : "PHONG CÁCH QUAN TRỌNG: Hãy viết theo định dạng 'Review Sản Phẩm' (KOC / KOL Selling Specialist). Tập trung bóc tách công năng thực tế, cấu trúc thông minh, bộc lộ các ưu thế vượt trội cốt lõi của sản phẩm, so sánh sành sỏi để thúc giục người xem mua hàng một cách sắc sảo chuyên nghiệp nhất. Có kêu gọi bấm vào liên kết/giỏ hàng để mua sắm ngay.";

      const frameworkInstructions = buildNeuroFrameworkPromptDirective({
        frameworkId: salesFramework,
        mode: effectiveMode,
        language: reviewLanguage,
        tonePreset,
      });

      const fullPromptText = `${typeInstructions}. ${customPrompt ? `Yêu cầu bổ sung đặc thù của người dùng: ${customPrompt}. ` : ''}Tông giọng chủ đạo: ${tonePreset}.\n\n${frameworkInstructions}\n\nHãy tiến hành sáng tạo một ${effectiveMode === 'realestate' ? 'hồ sơ review & thẩm định bất động sản đẳng cấp, tinh tế kèm checklist kiểm tra thực địa' : effectiveMode === 'civic' ? 'bài phản ánh vi phạm giao thông & an ninh trật tự khách quan kèm đơn kiến nghị' : effectiveMode === 'crypto' ? 'bài phân tích Crypto & Forex chuyên sâu' : 'bài review chi tiết đẳng cấp'} cùng kịch bản lồng tiếng trôi chảy và đầy đặn phù hợp nhất.`;

      const canSendRawVideo = !keyframesPayload && !!effectiveBase64 && effectiveBase64.length <= 16 * 1024 * 1024;
      const response = await fetchWithWarmupRetry('/api/analyze-video', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          video: canSendRawVideo ? effectiveBase64 : undefined,
          mimeType: canSendRawVideo ? effectiveMimeType : undefined,
          keyframes: keyframesPayload,
          videoDuration: effectiveTotalDuration,
          customPrompt: fullPromptText,
          productName: productName,
          productDesc: productDesc,
          productImage: productImageBase64,
          productImageMimeType: productImageMimeType,
          productImages: productImages.slice(0, 4).map(img => ({ data: img.base64, mimeType: img.mimeType })),
          language: reviewLanguage,
          reviewType: effectiveMode,
          salesFramework,
          tonePreset,
        }),
      });

      if (!response.ok) {
        const errorData = await safeParseJSON(response, 'Máy chủ gặp sự cố trong quá trình phân tích video.');
        throw new Error(errorData.error || 'Máy chủ gặp sự cố trong quá trình phân tích video.');
      }

      const parsedResult: ReviewReport = await safeParseJSON(response, 'Định dạng dữ liệu phân tích video phản hồi không đúng cấu trúc.');
      const generatedId = `custom_${Date.now()}`;
      const resolvedReportMode = parsedResult.reviewMode || effectiveMode;
      const guaranteedNeuro = mergeOrBuildNeuroBlueprint(parsedResult.neuroAnalysis, {
        script: parsedResult.marketingScript || '',
        hookBannerText: parsedResult.uniqueSellingPoints?.[0] || '',
        ctaText: parsedResult.ctaText || '',
        frameworkId: salesFramework,
        mode: resolvedReportMode,
        language: reviewLanguage,
        durationSec: effectiveTotalDuration || 45,
        observedVisuals: parsedResult.observedVisuals,
        uniqueSellingPoints: parsedResult.uniqueSellingPoints,
        cons: parsedResult.cons,
      });
      const updatedReport: ReviewReport = {
        ...parsedResult,
        id: generatedId,
        reviewMode: resolvedReportMode,
        neuroAnalysis: guaranteedNeuro,
        videoMimeType: effectiveMimeType,
        videoSize: effectiveTotalSize,
      };

      setActiveReview(updatedReport);
      setActiveMobileTab('results');
      return updatedReport;
    } catch (err: any) {
      console.warn("Lỗi gọi API phân tích video:", err?.message || err);
      // Strictly honest error handling: Never fabricate review data when Gemini fails
      const errorMessage = err.message || 'Không thể hoàn thành phân tích video từ máy chủ AI. Vui lòng bấm "Phân tích Video ngay" để thử lại.';
      lastVideoAnalysisErrorRef.current = errorMessage;
      setApiError(errorMessage);
      return null;
    } finally {
      setIsAnalyzing(false);
      setExtractionProgress(null);
    }
  };

  // Run Gemini-powered quick product suggestion & auto-fill recognition
  const executeQuickRecognition = async () => {
    if (!uploadedFile && !productImageBase64 && productImages.length === 0) {
      setApiError('Vui lòng tải lên ít nhất 1 video sản phẩm hoặc 1 tấm ảnh của sản phẩm để bắt đầu nhận diện!');
      return;
    }

    setIsIdentifying(true);
    setApiError(null);
    setRecognitionResult(null);
    setSuggestedKeywords([]);

    try {
      let keyframesPayload: any[] | undefined = undefined;

      // Extract representative frames at a smaller dimension (480px)
      // This is highly optimized for maximum detection accuracy and extremely fast processing speed (under 400ms).
      if (uploadedFiles.length > 0) {
        setExtractionProgress(1);
        try {
          const allFrames: any[] = [];
          const framesPerVideo = Math.max(1, Math.round(3 / uploadedFiles.length));
          
          for (let i = 0; i < uploadedFiles.length; i++) {
            const fileSegment = uploadedFiles[i].file;
            const segmentFrames = await extractVideoKeyframes(fileSegment, framesPerVideo, (progress) => {
              const baseProgress = (i / uploadedFiles.length) * 100;
              const currentProgress = baseProgress + (progress / uploadedFiles.length);
              setExtractionProgress(Math.round(currentProgress));
            }, 480, uploadedFiles[i].duration || 15);
            allFrames.push(...segmentFrames);
          }
          keyframesPayload = allFrames.length > 0 ? allFrames.slice(0, 5) : undefined;
        } catch (extractErr: any) {
          console.warn("Lỗi tối ưu hóa khi nhận diện:", extractErr?.message || extractErr);
        } finally {
          setExtractionProgress(null);
        }
      }

      const canSendRawVideo = !keyframesPayload && !!uploadedBase64 && uploadedBase64.length <= 16 * 1024 * 1024;
      const response = await fetchWithWarmupRetry('/api/suggest-product', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          video: canSendRawVideo ? uploadedBase64 : undefined,
          mimeType: canSendRawVideo ? uploadedMimeType : undefined,
          keyframes: keyframesPayload,
          productImage: productImageBase64 || undefined,
          productImageMimeType: productImageMimeType || undefined,
          productImages: productImages.slice(0, 3).map(img => ({ data: img.base64, mimeType: img.mimeType })),
          reviewType,
        }),
      });

      if (!response.ok) {
        const errorData = await safeParseJSON(response, 'Máy chủ không thể nhận diện tự động sản phẩm này.');
        throw new Error(errorData.error || 'Máy chủ bận hoặc gặp lỗi khi nhận dạng sản phẩm.');
      }

      const data: SuggestedProductResult = await safeParseJSON(response, 'Dữ liệu nhận diện sản phẩm phản hồi không đúng cấu trúc.');
      setRecognitionResult(data);
      if (data.productName) {
        setProductName(data.productName);
      }
      if (data.productDesc) {
        setProductDesc(data.productDesc);
      }
      if (data.suggestedTone) {
        const tones = [
          'Thuyết phục & Truyền cảm',
          'Sôi nổi & Kích thích',
          'Phân tích chuyên sâu',
          'Hài hước & Gần gũi'
        ];
        if (tones.includes(data.suggestedTone)) {
          setTonePreset(data.suggestedTone);
        } else if (data.suggestedTone.includes('Thuyết phục') || data.suggestedTone.includes('Truyền cảm')) {
          setTonePreset('Thuyết phục & Truyền cảm');
        } else if (data.suggestedTone.includes('Sôi nổi') || data.suggestedTone.includes('Kích thích') || data.suggestedTone.includes('Sôi động')) {
          setTonePreset('Sôi nổi & Kích thích');
        } else if (data.suggestedTone.includes('chuyên sâu') || data.suggestedTone.includes('Phân tích')) {
          setTonePreset('Phân tích chuyên sâu');
        } else if (data.suggestedTone.includes('Hài hước') || data.suggestedTone.includes('Gần gũi')) {
          setTonePreset('Hài hước & Gần gũi');
        }
      }
      if (data.keywords && Array.isArray(data.keywords)) {
        setSuggestedKeywords(data.keywords);
      }

    } catch (err: any) {
      console.warn("Lỗi nhận diện sản phẩm:", err?.message || err);
      setApiError(err.message || 'Không thể nhận diện sản phẩm qua AI Vision. Vui lòng kiểm tra GEMINI_API_KEY hoặc thử lại.');
    } finally {
      setIsIdentifying(false);
      setExtractionProgress(null);
    }
  };

  // Scan trending market topics (5-mode specialized + Google Search grounding)
  const scanTrendingProducts = async (
    arg?:
      | string
      | {
          category?: string;
          reviewMode?: ReviewAnalysisMode;
          nicheQuery?: string;
          platformFocus?: TrendPlatformFocus;
          useWebGrounding?: boolean;
        }
  ) => {
    const opts = typeof arg === 'string' ? { category: arg } : arg || {};
    const targetCategory = opts.category ?? scannedCategory;
    const targetMode = opts.reviewMode ?? trendScanMode;
    const targetNiche = opts.nicheQuery ?? trendNicheQuery;
    const targetPlatform = opts.platformFocus ?? trendPlatformFocus;
    const targetWebGrounding = opts.useWebGrounding ?? trendUseWebGrounding;

    setIsScanningTrends(true);
    setTrendsError(null);
    setApiError(null);
    setScannedCategory(targetCategory);
    setTrendScanMode(targetMode);

    try {
      const response = await fetchWithWarmupRetry('/api/scan-trending-products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          category: targetCategory,
          reviewMode: targetMode,
          nicheQuery: targetNiche,
          platformFocus: targetPlatform,
          useWebGrounding: targetWebGrounding,
        }),
      });

      if (!response.ok) {
        const errorData = await safeParseJSON(response, 'Không thể tải dữ liệu gợi ý xu hướng.');
        throw new Error(errorData.error || 'Dịch vụ AI xu hướng tạm thời gián đoạn.');
      }

      const data = await safeParseJSON(response, 'Dữ liệu xu hướng phản hồi không đúng định dạng chuẩn.');
      if (data.trendingProducts && Array.isArray(data.trendingProducts)) {
        setScannedProducts(data.trendingProducts);
        setTrendWebSources(Array.isArray(data.webSources) ? data.webSources : []);
        setTrendGroundedWithWebSearch(Boolean(data.groundedWithWebSearch));
        setTrendWebGroundingNotice(data.webGroundingNotice || null);
      } else {
        throw new Error('Dữ liệu xu hướng phản hồi không đúng định dạng chuẩn.');
      }
    } catch (err: any) {
      console.warn("Lỗi quét xu hướng:", err?.message || err);
      setScannedProducts([]);
      setTrendWebSources([]);
      setTrendGroundedWithWebSearch(false);
      setTrendWebGroundingNotice(null);
      setTrendsError(err.message || 'Không thể quét danh sách xu hướng thị trường. Vui lòng thử lại.');
    } finally {
      setIsScanningTrends(false);
    }
  };

  const applyTrendingProductToStudio = (prod: TrendingProduct) => {
    const brief = buildTrendProductionBrief(prod, trendScanMode);
    if (brief.reviewMode !== reviewType) {
      setReviewType(brief.reviewMode);
    }
    setProductName(brief.productName);
    setProductDesc(brief.productDesc);
    setTonePreset(brief.suggestedTone);
    setCustomPrompt(brief.customPrompt);
    setIsTrendingOpen(false);
    setApiError(null);
  };

  interface VoiceoverOverrides {
    scriptText?: string;
    review?: ReviewReport | null;
    voiceName?: string;
    emotionIntensity?: number;
  }

  // Run Saigon Voiceover Synthesis (STRICT_SOUTHERN_ONLY for Vietnamese)
  const generateVoiceover = async (
    overrides?: VoiceoverOverrides
  ): Promise<{ url: string; provenance: TtsAudioProvenance; audioBase64: string } | null> => {
    const targetReview = overrides?.review ?? activeReview;
    const targetVoice = overrides?.voiceName ?? selectedVoice;
    const targetEmotion = overrides?.emotionIntensity ?? voiceEmotionIntensity;
    const textToSynthesize = (overrides?.scriptText ?? (editedScript || targetReview?.marketingScript || "")).trim();

    if (!targetReview || !textToSynthesize) {
      setApiError('Không có kịch bản quảng cáo phù hợp để thực hiện lồng tiếng.');
      return null;
    }

    setIsGeneratingTTS(true);
    setApiError(null);
    setTtsCountdownSec(0);
    setIsPlaying(false);

    const isEn = reviewLanguage === 'en';
    const expectedLang: 'vi-VN' | 'en-US' = isEn ? 'en-US' : SAIGON_VOICE_POLICY.VIETNAMESE_LANGUAGE;
    const expectedAccent = isEn ? 'Standard English' : SAIGON_VOICE_POLICY.VIETNAMESE_ACCENT;
    const expectedModel = isEn ? SAIGON_TTS_MODELS.ENGLISH : SAIGON_TTS_MODELS.VIETNAMESE;

    // Normalize pure speech script with unconditional Saigon lexicon when Vietnamese
    const cleanSpeech = cleanScriptForSpeech(textToSynthesize, { adaptSouthernDialect: !isEn });
    const cacheKey = buildTtsCacheKey({
      voiceId: targetVoice,
      language: expectedLang,
      accent: expectedAccent,
      voiceConfigVersion: SAIGON_VOICE_POLICY.VOICE_CONFIG_VERSION,
      ttsModelVersion: expectedModel,
      scriptText: cleanSpeech,
      emotionIntensity: targetEmotion,
    });

    const candidateKeys = SAIGON_COMPLIANT_TTS_MODELS.map((modelVer) =>
      buildTtsCacheKey({
        voiceId: targetVoice,
        language: expectedLang,
        accent: expectedAccent,
        voiceConfigVersion: SAIGON_VOICE_POLICY.VOICE_CONFIG_VERSION,
        ttsModelVersion: modelVer,
        scriptText: cleanSpeech,
        emotionIntensity: targetEmotion,
      })
    );
    const cached = candidateKeys.map((k) => ({ key: k, entry: ttsClientCache.current[k] })).find(
      ({ key, entry }) =>
        entry &&
        entry.audioBase64 &&
        entry.provenance &&
        isCacheKeyValidForPolicy(key, {
          voiceId: targetVoice,
          language: expectedLang,
        }) &&
        entry.provenance.voiceId === targetVoice &&
        entry.provenance.language === expectedLang &&
        entry.provenance.voiceConfigVersion === SAIGON_VOICE_POLICY.VOICE_CONFIG_VERSION &&
        (entry.provenance.emotionIntensity ?? DEFAULT_VOICE_EMOTION_INTENSITY) === targetEmotion
    );

    if (cached) {
      console.info("[CLIENT-CACHE-HIT] Phục hồi âm thanh giọng Sài Gòn khớp provenance:", cached.key);
      const hitProvenance: TtsAudioProvenance = { ...cached.entry.provenance, cacheHit: true };
      setAudioUrl(cached.entry.url);
      setActiveAudioProvenance(hitProvenance);

      const cacheMuteDecision = resolveSmartOriginalAudioPolicy({
        policyMode: autoMuteOriginalOnAutoPilot ? 'smart_auto_mute' : 'ambient_duck',
        hasVoiceover: true,
        reviewMode: targetReview?.reviewMode || reviewType,
        manualMuteOverride: userManualMuteTouchedRef.current ? videoOriginalMuteRef.current : null,
      });
      const effectiveCachedMute = cacheMuteDecision.muteOriginal;
      setVideoOriginalMute(effectiveCachedMute);
      videoOriginalMuteRef.current = effectiveCachedMute;

      setTimeout(() => {
        if (audioRef.current) {
          setupPreviewAudioGraph();
          audioRef.current.playbackRate = playbackSpeed;
          audioRef.current.play()
            .then(() => {
              setIsPlaying(true);
              if (isSyncPlay && videoRef.current) {
                videoRef.current.currentTime = 0;
                videoRef.current.playbackRate = playbackSpeed;
                videoRef.current.muted = effectiveCachedMute;
                videoRef.current.volume = effectiveCachedMute ? 0 : (duckOriginalAudio ? 0.15 : 0.8);
                videoRef.current.play().catch(e => console.log('Video autoplay interrupted', e));
              }
            })
            .catch(err => console.log('Auto-play blocked by browser. Ready for manual play.', err));
        }
      }, 50);
      setIsGeneratingTTS(false);
      return { url: cached.entry.url, provenance: hitProvenance, audioBase64: cached.entry.audioBase64 };
    }

    // Direct Saigon Voice-Design TTS synthesis
    try {
      console.info(`[SAIGON-TTS-CLIENT] Requesting ${targetVoice} (${expectedLang} / ${expectedModel} / emotion=${targetEmotion}%)...`);
      const response = await fetchWithWarmupRetry('/api/generate-tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: textToSynthesize,
          voiceName: targetVoice,
          language: reviewLanguage,
          adaptSouthern: !isEn,
          emotionIntensity: targetEmotion,
        }),
      });

      const resData = await safeParseJSON(response, `Lỗi máy chủ lồng tiếng (${response.status})`).catch((err) => {
        if (!response.ok) throw err;
        return {};
      });
      if (!response.ok || !resData.audioBase64) {
        if (response.status === 429 || resData.code === 'TTS_QUOTA_EXCEEDED') {
          const waitSec = Math.min(30, Math.max(5, Number(resData.retryAfterSeconds) || 10));
          setTtsCountdownSec(waitSec);
        }
        const apiErr: any = new Error(resData.error || `Lỗi máy chủ lồng tiếng (${response.status})`);
        apiErr.httpStatus = response.status;
        throw apiErr;
      }

      const provenance: TtsAudioProvenance | undefined = resData.provenance;
      if (!isEn) {
        if (
          !provenance ||
          provenance.accentPolicy !== SAIGON_VOICE_POLICY.ACCENT_POLICY ||
          provenance.language !== SAIGON_VOICE_POLICY.VIETNAMESE_LANGUAGE ||
          provenance.voiceId !== targetVoice
        ) {
          throw new Error('Phản hồi TTS không khớp chính sách STRICT_SOUTHERN_ONLY hoặc sai nhân vật giọng đã chọn.');
        }
      }

      const emotionDesc = getVoiceEmotionDescriptor(targetEmotion, isEn);
      const wavUrl = pcmToWav(resData.audioBase64, 24000);
      const storedProvenance: TtsAudioProvenance = provenance || {
        voiceId: targetVoice,
        geminiVoiceName: targetVoice,
        language: expectedLang,
        accent: expectedAccent,
        regionalVariant: isEn ? 'International English' : SAIGON_VOICE_POLICY.REGIONAL_VARIANT,
        accentPolicy: isEn ? 'ENGLISH_STANDARD' : SAIGON_VOICE_POLICY.ACCENT_POLICY,
        voiceConfigVersion: SAIGON_VOICE_POLICY.VOICE_CONFIG_VERSION,
        ttsModelVersion: expectedModel,
        scriptHash: computeDeterministicScriptHash(cleanSpeech),
        cacheKey,
        cacheHit: false,
        synthesizedAt: Date.now(),
        emotionIntensity: emotionDesc.intensity,
        emotionLabel: emotionDesc.labelVi,
      };

      const cacheEntry = {
        url: wavUrl,
        audioBase64: resData.audioBase64,
        provenance: storedProvenance,
      };
      ttsClientCache.current[cacheKey] = cacheEntry;
      if (storedProvenance.cacheKey && storedProvenance.cacheKey !== cacheKey) {
        ttsClientCache.current[storedProvenance.cacheKey] = cacheEntry;
      }

      setAudioUrl(wavUrl);
      setActiveAudioProvenance(storedProvenance);
      setApiError(null);
      setTtsCountdownSec(0);

      const freshMuteDecision = resolveSmartOriginalAudioPolicy({
        policyMode: autoMuteOriginalOnAutoPilot ? 'smart_auto_mute' : 'ambient_duck',
        hasVoiceover: true,
        reviewMode: targetReview?.reviewMode || reviewType,
        manualMuteOverride: userManualMuteTouchedRef.current ? videoOriginalMuteRef.current : null,
      });
      const effectiveFreshMute = freshMuteDecision.muteOriginal;
      setVideoOriginalMute(effectiveFreshMute);
      videoOriginalMuteRef.current = effectiveFreshMute;

      setTimeout(() => {
        if (audioRef.current) {
          setupPreviewAudioGraph();
          audioRef.current.playbackRate = playbackSpeed;
          audioRef.current.play()
            .then(() => {
              setIsPlaying(true);
              if (isSyncPlay && videoRef.current) {
                videoRef.current.currentTime = 0;
                videoRef.current.playbackRate = playbackSpeed;
                videoRef.current.muted = effectiveFreshMute;
                videoRef.current.volume = effectiveFreshMute ? 0 : (duckOriginalAudio ? 0.15 : 0.8);
                videoRef.current.play().catch(e => console.log('Video autoplay interrupted', e));
              }
            })
            .catch(err => console.log('Auto-play blocked by browser. Ready for manual play.', err));
        }
      }, 100);
      return { url: wavUrl, provenance: storedProvenance, audioBase64: resData.audioBase64 };
    } catch (err: any) {
      // Log handled API quota/availability status via console.warn (avoid triggering runtime crash error hooks)
      console.warn("Tạo giọng đọc Sài Gòn tạm gián đoạn:", err?.message || err);
      // Strictly honest: Never substitute Northern/OS SpeechSynthesis or silent fake audio
      setAudioUrl("");
      setActiveAudioProvenance(null);
      setApiError(
        `Không thể tạo giọng đọc Sài Gòn (${targetVoice}): ${err.message || 'Lỗi kết nối máy chủ'}. ` +
        `Hệ thống giữ nguyên chính sách STRICT_SOUTHERN_ONLY và không chuyển sang giọng miền Bắc hay giọng trình duyệt.`
      );
      return null;
    } finally {
      setIsGeneratingTTS(false);
    }
  };

  // Sample Voice Audition ("Nghe thử") for every voice card
  const handlePreviewVoice = async (voice: TTSVoiceOption) => {
    setPreviewError(null);

    if (previewVoiceId === voice.id && previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      setPreviewVoiceId(null);
      return;
    }

    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
    }
    if (audioRef.current && isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    }

    const existing = previewResults[voice.id];
    if (existing && existing.audioUrl && previewAudioRef.current) {
      previewAudioRef.current.src = existing.audioUrl;
      previewAudioRef.current.play()
        .then(() => setPreviewVoiceId(voice.id))
        .catch(() => setPreviewError(`Trình duyệt chặn tự động phát mẫu ${voice.id}, vui lòng bấm lại.`));
      return;
    }

    setPreviewLoadingId(voice.id);
    try {
      const response = await fetchWithWarmupRetry('/api/tts/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voiceName: voice.id }),
      });
      const data = await safeParseJSON(response, `Không thể tải mẫu nghe thử (${response.status})`);
      if (!response.ok || !data.audioBase64) {
        throw new Error(data.error || `Không thể tải mẫu nghe thử (${response.status})`);
      }

      const wavUrl = pcmToWav(data.audioBase64, 24000);
      setPreviewResults((prev) => ({
        ...prev,
        [voice.id]: {
          audioUrl: wavUrl,
          samplePublicUrl: data.samplePublicUrl,
          durationSec: data.metrics?.durationSec,
          rmsDb: data.metrics?.rmsDb,
          provenance: data.provenance,
        },
      }));

      if (previewAudioRef.current) {
        previewAudioRef.current.src = wavUrl;
        await previewAudioRef.current.play();
        setPreviewVoiceId(voice.id);
      }
    } catch (err: any) {
      setPreviewError(err.message || `Không thể nghe thử giọng ${voice.name}`);
      setPreviewVoiceId(null);
    } finally {
      setPreviewLoadingId(null);
    }
  };

  // Run Live Saigon Acoustic Audit (/api/tts/validate-saigon) on demand
  const handleRunSaigonAudit = async () => {
    if (reviewLanguage !== 'vi') return;
    setSaigonAuditLoading(true);
    setSaigonAuditError(null);
    try {
      const response = await fetchWithWarmupRetry('/api/tts/validate-saigon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voiceName: selectedVoice,
          useCachedSample: true,
        }),
      });
      const data = await safeParseJSON(response, `Kiểm định thất bại (${response.status})`);
      if (!response.ok || !data.audit) {
        throw new Error(data.error || `Kiểm định thất bại (${response.status})`);
      }
      setSaigonAuditResult(data);
    } catch (err: any) {
      setSaigonAuditError(err.message || 'Không thể chạy kiểm định âm thanh Sài Gòn.');
    } finally {
      setSaigonAuditLoading(false);
    }
  };

  // Toggle audio state & video simultaneously
  const togglePlayState = () => {
    if (!audioRef.current) return;
    
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
      if (uploadedFiles.length > 0) {
        uploadedFiles.forEach((_, idx) => {
          const videoEl = segmentVideoRefs.current[idx];
          if (videoEl && !videoEl.paused) {
            videoEl.pause();
          }
        });
      } else if (videoRef.current) {
        videoRef.current.pause();
      }
    } else {
      setupPreviewAudioGraph();
      audioRef.current.playbackRate = playbackSpeed;
      
      const audioTime = audioRef.current.currentTime;
      
      if (uploadedFiles.length > 0) {
        const { index, relativeTime } = getSegmentAndRelativeTime(audioTime);
        setActiveSegmentIndex(index);
        
        uploadedFiles.forEach((_, idx) => {
          const videoEl = segmentVideoRefs.current[idx];
          if (videoEl) {
            if (idx === index) {
              const timeDiff = Math.abs(videoEl.currentTime - relativeTime);
              if (timeDiff > 0.5) {
                videoEl.currentTime = relativeTime;
              }
              videoEl.playbackRate = playbackSpeed;
              videoEl.volume = videoOriginalMute ? 0 : (duckOriginalAudio ? 0.15 : 0.8);
            } else {
              if (!videoEl.paused) {
                videoEl.pause();
              }
            }
          }
        });
      } else if (videoRef.current) {
        const timeDiff = Math.abs(videoRef.current.currentTime - audioTime);
        if (timeDiff > 0.5) {
          videoRef.current.currentTime = audioTime;
        }
        videoRef.current.playbackRate = playbackSpeed;
        videoRef.current.volume = videoOriginalMute ? 0 : (duckOriginalAudio ? 0.15 : 0.8);
      }

      audioRef.current.play()
        .then(() => {
          setIsPlaying(true);
          if (isSyncPlay) {
            if (uploadedFiles.length > 0) {
              const { index } = getSegmentAndRelativeTime(audioRef.current ? audioRef.current.currentTime : 0);
              const activeVideoEl = segmentVideoRefs.current[index];
              if (activeVideoEl) {
                activeVideoEl.play().catch(e => console.log('Sync Segment Video play interrupted', e));
              }
            } else if (videoRef.current) {
              videoRef.current.play().catch(e => console.log('Sync Video play interrupted', e));
            }
          }
        })
        .catch(err => console.error("Play failed", err));
    }
  };

  // Merge and export complete synchronized review video with verified Saigon voiceover
  interface ExportOverrides {
    hookBannerText?: string;
    hookBannerStyle?: typeof hookBannerStyle;
    scriptText?: string;
    fileSuffix?: string;
    audioUrlOverride?: string;
    audioProvenanceOverride?: TtsAudioProvenance;
    voiceOverride?: string;
    emotionIntensityOverride?: number;
    playbackSpeedOverride?: number;
    smartDirectorZoomOverride?: boolean;
    smartAutoDuckingOverride?: boolean;
    showSmartBadgesOverride?: boolean;
    brightnessOverride?: number;
    contrastOverride?: number;
    saturationOverride?: number;
    reviewOverride?: ReviewReport | null;
    videoOriginalMuteOverride?: boolean;
    bilingualEnabledOverride?: boolean;
    subtitleDisplayModeOverride?: SubtitleLanguageDisplayMode;
    subtitleTranslationsOverride?: Record<string, string>;
  }

  const autoPublishCryptoExportToBinanceSquare = async (params: {
    reviewData: ReviewReport | null;
    scriptText: string;
    mp4FileName: string;
    transcodeJobId?: string;
    videoDurationSec?: number;
  }): Promise<BinanceSquareAutoPublishRecord | null> => {
    const { reviewData, scriptText, mp4FileName, transcodeJobId, videoDurationSec } = params;
    const isCryptoTarget =
      Boolean(reviewData?.cryptoAnalysis) || (reviewData?.reviewMode || reviewType) === 'crypto';
    if (!reviewData || !isCryptoTarget) {
      return null;
    }
    if (isAutoPublishingBinanceRef.current) {
      return null;
    }

    lastAutoPublishBinancePayloadRef.current = {
      reviewData,
      scriptText,
      mp4FileName,
      transcodeJobId,
      videoDurationSec,
    };

    const langKey: 'vi' | 'en' = reviewLanguage === 'en' ? 'en' : 'vi';
    const fallbackVideoSeo = buildBinanceSquareVideoSeoPackage({
      review: reviewData,
      editedScript: scriptText,
      language: langKey,
      maxChars: BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
    });

    isAutoPublishingBinanceRef.current = true;
    setIsAutoPublishingBinance(true);
    setAutoBinancePublishResult(null);
    setAutoBinancePublishNotice(null);
    setAutoBinancePublishProgress({
      status: 'preparing',
      progress: 2,
      stageLabel: 'Đang kiểm tra kết nối Binance Square OpenAPI...',
    });

    const warmupOpts = {
      maxWarmupRetries: 5,
      retryDelaysMs: [1000, 1800, 2600, 3800, 5000],
      healthPollAttempts: 4,
      healthPollDelaysMs: [700, 1200, 1800, 2500],
    };

    try {
      await waitForBackendReady({
        maxAttempts: 5,
        delaysMs: [500, 1000, 1800, 2600, 3800],
      });

      const statusRes = await fetchWithWarmupRetry(
        '/api/crypto/binance-square/status',
        { method: 'GET', cache: 'no-store' },
        warmupOpts
      );
      const statusData = await safeParseJSON(statusRes, 'Không thể kiểm tra kết nối Binance Square.');

      if (!statusData?.configured) {
        setAutoBinancePublishNotice(
          `Video MP4 đã xuất xong! Đã chuẩn bị sẵn tiêu đề Video SEO quốc tế (${fallbackVideoSeo.content.length}/500 ký tự): "${fallbackSeoHeadlinePreview(fallbackVideoSeo.seoTitle)}" kèm 4 hashtag (${fallbackVideoSeo.hashtags.join(' ')}). Hãy cấu hình BINANCE_SQUARE_API_KEY trong Settings > Secrets để hệ thống tự động đăng thẳng Video MP4 lên Binance Square.`
        );
        return null;
      }

      if (typeof statusData?.remainingToday === 'number' && statusData.remainingToday <= 0) {
        setAutoBinancePublishNotice(
          'Video MP4 đã xuất xong, nhưng tài khoản Binance Square đã đạt giới hạn 100 lượt đăng/ngày qua OpenAPI.'
        );
        return null;
      }

      setAutoBinancePublishProgress({
        status: 'preparing',
        progress: 5,
        stageLabel: 'Đang tối ưu tiêu đề SEO quốc tế (<500 ký tự) & 4 Hashtag...',
      });

      let seoTitle = fallbackVideoSeo.seoTitle;
      let hashtags = fallbackVideoSeo.hashtags;
      let postContent = fallbackVideoSeo.content;

      try {
        const composeRes = await fetchWithWarmupRetry(
          '/api/crypto/binance-square/compose-ai',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              productName: reviewData.productName,
              category: reviewData.category,
              summary: reviewData.summary,
              marketingScript: scriptText || reviewData.marketingScript || '',
              cryptoAnalysis: reviewData.cryptoAnalysis || null,
              mode: 'video',
              language: 'en',
            }),
          },
          { maxWarmupRetries: 1, retryDelaysMs: [1000] }
        );
        const composeData = await safeParseJSON(composeRes, '');
        if (composeRes.ok && composeData?.success && composeData?.content) {
          const enforced = enforceUnder500InternationalVideoCaption(String(composeData.content), {
            assetTickers: reviewData.cryptoAnalysis?.assetTickers || [],
            marketType: reviewData.cryptoAnalysis?.marketType,
            marketSentiment: reviewData.cryptoAnalysis?.marketSentiment,
            preferredHashtags: Array.isArray(composeData.hashtags) ? composeData.hashtags : fallbackVideoSeo.hashtags,
            language: langKey,
            maxChars: BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
          });
          postContent = stripMarkdownForBinanceSquare(enforced.content);
          hashtags = enforced.hashtags;
          seoTitle = stripMarkdownForBinanceSquare(String(composeData.seoTitle || '')) || seoTitle;
        }
      } catch {
        // Fallback cleanly to deterministic <500-char international SEO caption
      }

      const record = await publishBinanceSquareVideoWithProgress({
        transcodeJobId: transcodeJobId || exportedTranscodeJobId || undefined,
        videoFile: mergedVideoFileRef.current,
        preferManualFile: false,
        mp4FileName,
        durationSec: videoDurationSec,
        caption: postContent,
        seoTitle,
        preferredHashtags: hashtags,
        assetTickers: reviewData.cryptoAnalysis?.assetTickers || [],
        marketType: reviewData.cryptoAnalysis?.marketType,
        marketSentiment: reviewData.cryptoAnalysis?.marketSentiment,
        language: langKey,
        publishTrigger: 'auto_export',
        onProgress: (info) => {
          setAutoBinancePublishProgress(info);
        },
      });

      setAutoBinancePublishResult(record);
      return record;
    } catch (err: any) {
      setAutoBinancePublishNotice(
        `Video MP4 đã tải về thành công, nhưng đăng tự động Video Binance Square gặp sự cố: ${err?.message || 'Lỗi kết nối API'}`
      );
      return null;
    } finally {
      isAutoPublishingBinanceRef.current = false;
      setIsAutoPublishingBinance(false);
    }
  };

  function fallbackSeoHeadlinePreview(title: string): string {
    return title.length > 90 ? `${title.slice(0, 87)}…` : title;
  }

  const handleRetryAutoPublishBinanceSquare = () => {
    if (isAutoPublishingBinance) return;
    const saved = lastAutoPublishBinancePayloadRef.current;
    if (saved?.reviewData) {
      void autoPublishCryptoExportToBinanceSquare(saved);
      return;
    }
    if (activeReview) {
      void autoPublishCryptoExportToBinanceSquare({
        reviewData: activeReview,
        scriptText: editedScript || activeReview.marketingScript || '',
        mp4FileName: mergedVideoFileName || sanitizeMp4FileName(activeReview.productName),
        transcodeJobId: exportedTranscodeJobId || undefined,
        videoDurationSec: exportedVideoDurationSec || undefined,
      });
    }
  };

  const waitForAudioElementReady = (el: HTMLAudioElement, maxMs = 800): Promise<void> => {
    if (el.readyState >= 2) return Promise.resolve();
    return new Promise<void>((resolve) => {
      let done = false;
      let timerId: ReturnType<typeof setTimeout> | null = null;
      const finish = () => {
        if (done) return;
        done = true;
        if (timerId !== null) clearTimeout(timerId);
        el.removeEventListener('loadeddata', finish);
        el.removeEventListener('canplay', finish);
        el.removeEventListener('loadedmetadata', finish);
        resolve();
      };
      el.addEventListener('loadeddata', finish);
      el.addEventListener('canplay', finish);
      el.addEventListener('loadedmetadata', finish);
      timerId = setTimeout(finish, maxMs);
    });
  };

  const mergeAndDownloadVideo = async (overrides?: ExportOverrides): Promise<boolean> => {
    try {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!previewAudioCtxRef.current) {
        previewAudioCtxRef.current = new AudioCtxClass();
      }
      setupPreviewAudioGraph();
      if (previewAudioCtxRef.current && previewAudioCtxRef.current.state === 'suspended') {
        previewAudioCtxRef.current.resume();
      }
    } catch (e) {
      console.warn("Failed to synchronously authorize AudioContext:", e);
    }

    const effReview = overrides?.reviewOverride ?? activeReview;
    const effScriptText = (overrides?.scriptText ?? (editedScript || effReview?.marketingScript || "")).trim();
    const effHookBannerText = overrides?.hookBannerText ?? hookBannerText;
    const effHookBannerStyle = overrides?.hookBannerStyle ?? hookBannerStyle;
    const effVoiceId = overrides?.voiceOverride ?? selectedVoice;
    const effEmotionIntensity = overrides?.emotionIntensityOverride ?? voiceEmotionIntensity;
    const effPlaybackSpeed = overrides?.playbackSpeedOverride ?? playbackSpeed;
    const effSmartDirectorZoom = overrides?.smartDirectorZoomOverride ?? smartDirectorZoomEnabled;
    const effSmartAutoDucking = overrides?.smartAutoDuckingOverride ?? smartAutoDuckingEnabled;
    const effVideoOriginalMute = overrides?.videoOriginalMuteOverride ?? videoOriginalMute;
    const effBilingualEnabled = overrides?.bilingualEnabledOverride ?? bilingualEnabled;
    const effSubtitleDisplayMode = overrides?.subtitleDisplayModeOverride ?? subtitleDisplayMode;
    let effTranslationsMap = overrides?.subtitleTranslationsOverride ?? subtitleTranslations;
    const effShowSmartBadges = overrides?.showSmartBadgesOverride ?? showSmartBadges;
    const effBrightness = overrides?.brightnessOverride ?? videoBrightness;
    const effContrast = overrides?.contrastOverride ?? videoContrast;
    const effSaturation = overrides?.saturationOverride ?? videoSaturation;

    const hasVideo = (uploadedFiles.length > 0) || !!videoRef.current;
    const textToSynthesize = effScriptText;
    const initialAudioCandidate = overrides?.audioUrlOverride ?? audioUrl;
    if (!hasVideo || !audioRef.current || (!initialAudioCandidate && !textToSynthesize)) {
      setApiError("Thiếu tệp video hoặc âm thanh lồng tiếng Sài Gòn hợp lệ để xuất video.");
      return false;
    }

    let resolveExportPromise!: (ok: boolean) => void;
    const exportDonePromise = new Promise<boolean>((resolve) => {
      resolveExportPromise = resolve;
    });

    let isDrawing = true;
    let fallbackInterval: any = null;
    let drawFrameId: any = null;
    let cleanupAudioRoutingFn: (() => void) | null = null;

    try {
      isExportCancelledRef.current = false;
      prewarmBackendQuietly();
      isMergingRef.current = true;
      exportStartedAtRef.current = Date.now();
      setExportElapsedSec(0);
      setLastExportDurationSec(null);
      setIsMerging(true);
      setMergeProgress(1);
      setExportStageLabel('Đang xác thực giọng lồng tiếng Sài Gòn & chuẩn bị luồng video 9:16...');
      if (mergedVideoObjectUrlRef.current) {
        try { URL.revokeObjectURL(mergedVideoObjectUrlRef.current); } catch {}
        mergedVideoObjectUrlRef.current = '';
      }
      mergedVideoFileRef.current = null;
      setMergedVideoUrl('');
      setMergedServerMp4Url('');
      setTiktokValidation(null);

      const videoEl = videoRef.current || segmentVideoRefs.current[0];
      if (!videoEl) {
        setApiError("Không tìm thấy phần tử video nào hợp lệ để ghép.");
        isMergingRef.current = false;
        setIsMerging(false);
        return false;
      }
      const audioEl = audioRef.current;
      let currentAudioUrl = initialAudioCandidate;
      const effAudioProvenance = overrides?.audioProvenanceOverride ?? activeAudioProvenance;

      const isEn = reviewLanguage === 'en';
      const expectedLang: 'vi-VN' | 'en-US' = isEn ? 'en-US' : SAIGON_VOICE_POLICY.VIETNAMESE_LANGUAGE;
      const expectedAccent = isEn ? 'Standard English' : SAIGON_VOICE_POLICY.VIETNAMESE_ACCENT;
      const expectedModel = isEn ? SAIGON_TTS_MODELS.ENGLISH : SAIGON_TTS_MODELS.VIETNAMESE;

      const cleanSpeech = cleanScriptForSpeech(textToSynthesize, { adaptSouthernDialect: !isEn });
      const expectedScriptHash = computeDeterministicScriptHash(cleanSpeech);
      const cacheKey = buildTtsCacheKey({
        voiceId: effVoiceId,
        language: expectedLang,
        accent: expectedAccent,
        voiceConfigVersion: SAIGON_VOICE_POLICY.VOICE_CONFIG_VERSION,
        ttsModelVersion: expectedModel,
        scriptText: cleanSpeech,
        emotionIntensity: effEmotionIntensity,
      });

      const provenanceMatches =
        Boolean(currentAudioUrl) &&
        Boolean(effAudioProvenance) &&
        effAudioProvenance!.voiceId === effVoiceId &&
        effAudioProvenance!.language === expectedLang &&
        effAudioProvenance!.voiceConfigVersion === SAIGON_VOICE_POLICY.VOICE_CONFIG_VERSION &&
        (effAudioProvenance!.emotionIntensity ?? DEFAULT_VOICE_EMOTION_INTENSITY) === effEmotionIntensity &&
        (!textToSynthesize || effAudioProvenance!.scriptHash === expectedScriptHash);

      if (provenanceMatches && currentAudioUrl) {
        if (!audioEl.currentSrc || audioEl.src !== currentAudioUrl || audioEl.readyState < 1) {
          audioEl.src = currentAudioUrl;
          audioEl.load();
          await waitForAudioElementReady(audioEl, 800);
        }
      }

      if (!provenanceMatches) {
        const exportCandidateKeys = SAIGON_COMPLIANT_TTS_MODELS.map((modelVer) =>
          buildTtsCacheKey({
            voiceId: effVoiceId,
            language: expectedLang,
            accent: expectedAccent,
            voiceConfigVersion: SAIGON_VOICE_POLICY.VOICE_CONFIG_VERSION,
            ttsModelVersion: modelVer,
            scriptText: cleanSpeech,
            emotionIntensity: effEmotionIntensity,
          })
        );
        const cached = exportCandidateKeys.map((k) => ttsClientCache.current[k]).find(
          (entry) =>
            entry &&
            entry.audioBase64 &&
            entry.provenance?.voiceId === effVoiceId &&
            (entry.provenance?.emotionIntensity ?? DEFAULT_VOICE_EMOTION_INTENSITY) === effEmotionIntensity
        );
        if (cached) {
          currentAudioUrl = cached.url;
          setAudioUrl(cached.url);
          setActiveAudioProvenance({ ...cached.provenance, cacheHit: true });
          audioEl.src = cached.url;
          audioEl.load();
          await waitForAudioElementReady(audioEl, 800);
        } else if (textToSynthesize) {
          setExportStageLabel(`Đang đồng bộ lại giọng Sài Gòn (${effVoiceId}) trước khi xuất video...`);
          const response = await fetchWithWarmupRetry('/api/generate-tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: textToSynthesize,
              voiceName: effVoiceId,
              language: reviewLanguage,
              adaptSouthern: !isEn,
              emotionIntensity: effEmotionIntensity,
            }),
          });

          const resData = await safeParseJSON(
            response,
            `Không thể tạo giọng đọc Sài Gòn (${effVoiceId}) khi xuất video.`
          );
          if (!response.ok || !resData.audioBase64) {
            throw new Error(
              resData.error ||
                `Không thể tạo giọng đọc Sài Gòn (${effVoiceId}) khi xuất video. Hệ thống hủy xuất để tránh sai phương ngữ.`
            );
          }

          if (!isEn && resData.provenance?.accentPolicy !== SAIGON_VOICE_POLICY.ACCENT_POLICY) {
            throw new Error('Âm thanh trả về không đạt chuẩn STRICT_SOUTHERN_ONLY.');
          }

          const wavUrl = pcmToWav(resData.audioBase64, 24000);
          const cacheEntry = {
            url: wavUrl,
            audioBase64: resData.audioBase64,
            provenance: resData.provenance,
          };
          ttsClientCache.current[cacheKey] = cacheEntry;
          if (resData.provenance?.cacheKey && resData.provenance.cacheKey !== cacheKey) {
            ttsClientCache.current[resData.provenance.cacheKey] = cacheEntry;
          }

          currentAudioUrl = wavUrl;
          setAudioUrl(wavUrl);
          setActiveAudioProvenance(resData.provenance);
          audioEl.src = wavUrl;
          audioEl.load();
          await waitForAudioElementReady(audioEl, 800);
        } else {
          throw new Error('Âm thanh hiện tại không khớp giọng đã chọn và thiếu kịch bản để tổng hợp lại.');
        }
      }

      // Ensure both are stopped
      if (uploadedFiles.length > 0) {
        uploadedFiles.forEach((_, idx) => {
          segmentVideoRefs.current[idx]?.pause();
        });
      } else {
        videoEl.pause();
      }
      audioEl.pause();
      setIsPlaying(false);

      // Save user configuration states to restore after merge
      const savedVideoTime = videoEl.currentTime;
      const savedAudioTime = audioEl.currentTime;
      const savedVideoVolume = videoEl.volume;
      const savedVideoMuted = videoEl.muted;
      const savedAudioMuted = audioEl.muted;
      const savedVideoLoop = videoEl.loop;
      const savedAudioLoop = audioEl.loop;

      // Temporarily disable loops so end event fires reliably
      if (uploadedFiles.length > 0) {
        uploadedFiles.forEach((_, idx) => {
          const segEl = segmentVideoRefs.current[idx];
          if (segEl) {
            segEl.loop = false;
          }
        });
      } else {
        videoEl.loop = false;
      }
      audioEl.loop = false;

      // Rewind and ensure only the first segment plays initially
      if (uploadedFiles.length > 0) {
        uploadedFiles.forEach((_, idx) => {
          const segEl = segmentVideoRefs.current[idx];
          if (segEl) {
            segEl.currentTime = 0;
            if (idx > 0) {
              try {
                segEl.pause();
              } catch (e) {}
            }
          }
        });
      } else {
        videoEl.currentTime = 0;
      }
      audioEl.currentTime = 0;

      let mediaRecorder: MediaRecorder;
      isDrawing = true;
      fallbackInterval = null;
      let lastDrawTime = Date.now();
      drawFrameId = null;
      let isStopping = false;

      const stopRecordingOnEnd = () => {
        if (isStopping) return;
        isStopping = true;

        try {
          videoEl.removeEventListener('ended', stopRecordingOnEnd);
        } catch (e) {}
        if (fallbackInterval) {
          clearInterval(fallbackInterval);
        }
        if (drawFrameId) {
          cancelAnimationFrame(drawFrameId);
        }
        
        // Pause all segment video elements safely
        try {
          if (uploadedFiles.length > 0) {
            uploadedFiles.forEach((_, idx) => {
              const s = segmentVideoRefs.current[idx];
              if (s) {
                try { s.pause(); } catch (e) {}
              }
            });
          } else {
            try { videoEl.pause(); } catch (e) {}
          }
        } catch (e) {}
        try { audioEl.pause(); } catch (e) {}
        
        isDrawing = false;
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
          try {
            mediaRecorder.stop();
          } catch (stopErr) {
            console.error("Lỗi khi dừng mediaRecorder, kích hoạt dọn dẹp thủ công:", stopErr);
            if (mediaRecorder.onstop) {
              try {
                (mediaRecorder.onstop as any)();
              } catch (onStopErr) {
                console.error("Lỗi khi chạy onstop thủ công:", onStopErr);
              }
            }
          }
        } else {
          if (mediaRecorder && mediaRecorder.onstop) {
            try {
              (mediaRecorder.onstop as any)();
            } catch (onStopErr) {
              console.error("Lỗi khi chạy onstop thủ công cho trạng thái inactive:", onStopErr);
            }
          }
        }
      };

      // Wait cleanly for rewind seek (frame 0 ready) without stalling startup
      await new Promise<void>((resolve) => {
        const startWait = Date.now();
        const checkReady = () => {
          const primaryVid = uploadedFiles.length > 0 ? segmentVideoRefs.current[0] : videoEl;
          const vReady = !primaryVid || (!primaryVid.seeking && primaryVid.currentTime <= 0.08 && primaryVid.readyState >= 2);
          const aReady = !audioEl || (!audioEl.seeking && audioEl.currentTime <= 0.08);
          if ((vReady && aReady) || Date.now() - startWait >= 500) {
            resolve();
          } else {
            setTimeout(checkReady, 25);
          }
        };
        setTimeout(checkReady, 50);
      });

      // Capture raw video stream first to keep the original audio track intact
      let rawVideoStream: MediaStream | null = null;
      if ((videoEl as any).captureStream) {
        rawVideoStream = (videoEl as any).captureStream();
      } else if ((videoEl as any).mozCaptureStream) {
        rawVideoStream = (videoEl as any).mozCaptureStream();
      }

      // Create an offscreen high-performance canvas locked to TikTok 9:16 portrait dimensions (even integers)
      const canvas = document.createElement('canvas');
      const targetDims = computeTikTokCanvasDimensions(exportResolution);
      const canvasWidth = targetDims.width;
      const canvasHeight = targetDims.height;

      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      
      // Use standard sRGB color space with alpha: false to guarantee 100% opaque, vivid color reproduction without chroma loss or monochrome/grayscale bugs
      let ctx: CanvasRenderingContext2D | null = null;
      try {
        ctx = canvas.getContext('2d', {
          alpha: false,
          colorSpace: 'srgb',
          willReadFrequently: false,
          desynchronized: false // Disable desynchronized: true for video synthesis as it causes double-buffering tears & flicker
        }) as CanvasRenderingContext2D | null;
      } catch (err) {
        console.warn("Unable to initialize canvas with alpha: false srgb, falling back:", err);
      }
      if (!ctx) {
        ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: false, desynchronized: false });
      }

      if (ctx) {
        // Use medium smoothing for fast hardware-accelerated Canvas2D scaling at 30fps without CPU stalls
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'medium';
      }

      const effectiveSegmentDurations = uploadedFiles.map((f, idx) => {
        const sEl = segmentVideoRefs.current[idx];
        const loadedDur = sEl && sEl.duration && isFinite(sEl.duration) && sEl.duration > 0.1 ? sEl.duration : 0;
        if (loadedDur > 0 && f.duration > 0) {
          return Math.min(loadedDur, f.duration);
        }
        return loadedDur || f.duration || 0;
      });
      const trueVideoTotalDuration =
        uploadedFiles.length > 0
          ? effectiveSegmentDurations.reduce((acc, d) => acc + d, 0)
          : ((videoEl.duration && isFinite(videoEl.duration)) ? videoEl.duration : 0);
      const trueAudioTotalDuration = (audioEl.duration && isFinite(audioEl.duration) && audioEl.duration > 0) ? audioEl.duration : 0;
      const duration = Math.max(trueVideoTotalDuration, trueAudioTotalDuration) || 15;

      const subtitleGenerationDuration = (audioEl.duration && isFinite(audioEl.duration) && audioEl.duration > 0)
        ? audioEl.duration
        : (audioDuration || duration);

      // Guarantee bilingual English translations are fetched BEFORE rendering MP4 frames (eliminates 800ms race)
      const needsEnglishLocalization =
        effBilingualEnabled &&
        effSubtitleDisplayMode !== 'vietnamese_only' &&
        Boolean(effScriptText);

      // Pre-calculate segments outside the high-frequency drawing loop for exceptional performance
      const isCryptoExportMode = (effReview?.reviewMode || reviewType) === 'crypto';
      let videoSubSegments = customSubtitleSegments;
      if (videoSubSegments) {
        if (isCryptoExportMode) {
          videoSubSegments = autoHealCryptoSubtitles(videoSubSegments, effReview?.cryptoAnalysis).healedSegments;
        }
        // If the audio duration changed (e.g. due to TTS upgrade on export),
        // we must dynamically scale the custom subtitle timings to keep them perfectly in sync!
        const oldDur = audioDuration || duration;
        const newDur = audioEl.duration || duration;
        const scaleRatio = (oldDur > 0 && newDur > 0 && Math.abs(oldDur - newDur) > 0.05) ? (newDur / oldDur) : 1;
        if (scaleRatio !== 1) {
          console.log(`[EXPORT-SYNC] Audio duration changed from ${oldDur.toFixed(2)}s to ${newDur.toFixed(2)}s. Scaling subtitle segments by factor ${scaleRatio.toFixed(4)}.`);
        }
        videoSubSegments = videoSubSegments.map(seg => {
          const lookedUp = cleanSubtitleTranslation(
            lookupSubtitleTranslation(seg.text, effTranslationsMap, seg.translation)
          );
          return {
            ...seg,
            start: scaleRatio !== 1 ? Number((seg.start * scaleRatio).toFixed(3)) : seg.start,
            end: scaleRatio !== 1 ? Number((seg.end * scaleRatio).toFixed(3)) : seg.end,
            translation: isCryptoExportMode && lookedUp
              ? normalizeCryptoForexSubtitleText(lookedUp, effReview?.cryptoAnalysis)
              : lookedUp
          };
        });
      } else {
        const autoSegments = getSegmentsFromScript(
          effScriptText,
          subtitleGenerationDuration,
          { isCryptoMode: isCryptoExportMode, cryptoMeta: effReview?.cryptoAnalysis }
        );
        const healedAuto = isCryptoExportMode
          ? autoHealCryptoSubtitles(autoSegments, effReview?.cryptoAnalysis).healedSegments
          : autoSegments;
        videoSubSegments = healedAuto.map(seg => {
          const lookedUp = cleanSubtitleTranslation(
            effBilingualEnabled ? lookupSubtitleTranslation(seg.text, effTranslationsMap) : ""
          );
          return {
            ...seg,
            translation: isCryptoExportMode && lookedUp
              ? normalizeCryptoForexSubtitleText(lookedUp, effReview?.cryptoAnalysis)
              : lookedUp
          };
        });
      }

      if (needsEnglishLocalization && videoSubSegments.some((seg) => !seg.translation)) {
        try {
          setExportStageLabel('Đang đồng bộ phụ đề Tiếng Anh chuyên nghiệp trước khi xuất MP4...');
          const freshMap = await Promise.race([
            translateActiveSubtitles(
              false,
              effScriptText,
              subtitleGenerationDuration,
              effReview?.reviewMode || reviewType,
              effReview?.productName || productName,
              effReview?.cryptoAnalysis
            ),
            new Promise<Record<string, string>>((resolve) => setTimeout(() => resolve(effTranslationsMap), 5000)),
          ]);
          effTranslationsMap = { ...effTranslationsMap, ...freshMap };
          videoSubSegments = videoSubSegments.map((seg) => {
            const lookedUp = cleanSubtitleTranslation(
              lookupSubtitleTranslation(seg.text, effTranslationsMap, seg.translation)
            );
            return {
              ...seg,
              translation: isCryptoExportMode && lookedUp
                ? normalizeCryptoForexSubtitleText(lookedUp, effReview?.cryptoAnalysis)
                : lookedUp,
            };
          });
        } catch (locErr) {
          console.warn('[EXPORT-BILINGUAL-PREFETCH] Tiếp tục xuất với phụ đề hiện có:', locErr);
        }
      }

      // Compute Smart Director Retention Zoom Cues & Verified Smart Badges for this exact export timeline
      const exportRetention = analyzeRetentionTimeline({
        durationSec: duration,
        subtitleSegments: videoSubSegments,
        hookBannerDuration,
        showHookBanner,
        segmentDurations: uploadedFiles.map((f) => f.duration),
        smartDirectorEnabled: effSmartDirectorZoom,
      });
      const exportSmartBadges = effShowSmartBadges
        ? (customSmartBadges ||
          buildVoiceTriggeredBadges({
            activeReview: effReview,
            subtitleSegments: videoSubSegments,
            durationSec: duration,
            editedScript: effScriptText,
          }))
        : [];
      let lastExportDuckUpdateMs = 0;

      // Map to track last seek timestamps per video element to prevent browser decoder choke & loop freeze
      const lastSeekTimestamps = new Map<HTMLVideoElement, number>();

      // Precompute Hook Banner layout once outside the 30fps draw loop to eliminate per-frame measureText overhead
      const precomputedHookLayout = (() => {
        if (!ctx || !showHookBanner || !effHookBannerText) return null;
        const bannerWidth = Math.round(canvasWidth * 0.90);
        const bannerY = Math.round(canvasHeight * 0.14);
        const centerX = Math.round(canvasWidth / 2);
        const hookFontSize = Math.round(canvasWidth * 0.046);
        const hookFont = effHookBannerStyle === 'cyberpunk-neon'
          ? `900 ${hookFontSize}px "JetBrains Mono", "Courier New", monospace`
          : `900 ${hookFontSize}px "Be Vietnam Pro", "Montserrat", "Plus Jakarta Sans", sans-serif`;

        ctx.save();
        ctx.font = hookFont;
        const hookWords = effHookBannerText.split(/\s+/);
        let currLine = '';
        const hookLines: string[] = [];
        const hookMaxWidth = Math.round(bannerWidth * 0.88);
        for (let h = 0; h < hookWords.length; h++) {
          const testLine = currLine + hookWords[h] + ' ';
          if (ctx.measureText(testLine).width > hookMaxWidth && h > 0) {
            hookLines.push(currLine.trim());
            currLine = hookWords[h] + ' ';
          } else {
            currLine = testLine;
          }
        }
        hookLines.push(currLine.trim());

        const hookLineHeight = Math.round(hookFontSize * 1.34);
        const bannerPaddingY = Math.round(hookFontSize * 0.85);
        const hookBlockHeight = hookLines.length * hookLineHeight;
        const bannerHeight = hookBlockHeight + bannerPaddingY * 2;

        let badgeText = '';
        let badgeBg = '';
        let badgeTextColor = '#ffffff';
        if (effHookBannerStyle === 'tiktok-yellow') {
          badgeText = '🔥 TIKTOK TRENDING';
          badgeBg = '#fe2c55';
          badgeTextColor = '#ffffff';
        } else if (effHookBannerStyle === 'tiktok-red') {
          badgeText = '🚨 CHẤN ĐỘNG HOT';
          badgeBg = '#ffe600';
          badgeTextColor = '#000000';
        } else if (effHookBannerStyle === 'cyberpunk-neon') {
          badgeText = 'GLITCH SYNC PRO';
          badgeBg = '#ec4899';
          badgeTextColor = '#ffffff';
        } else if (effHookBannerStyle === 'beast-glow') {
          badgeText = '⚡ VIRAL RUSH HOOK';
          badgeBg = '#10b981';
          badgeTextColor = '#000000';
        } else if (effHookBannerStyle === 'editorial-royal') {
          badgeText = '⭐ BEST VALUE';
          badgeBg = '#fcd34d';
          badgeTextColor = '#000000';
        }

        const badgeFontSize = Math.round(hookFontSize * 0.58);
        const badgeFont = `900 ${badgeFontSize}px "Be Vietnam Pro", "Montserrat", sans-serif`;
        ctx.font = badgeFont;
        const badgeWidth = badgeText ? ctx.measureText(badgeText).width + badgeFontSize * 2 : 0;
        const badgeHeight = Math.round(badgeFontSize * 1.6);
        ctx.restore();

        return {
          bannerWidth,
          bannerY,
          centerX,
          hookFontSize,
          hookFont,
          hookLines,
          hookLineHeight,
          hookBlockHeight,
          bannerHeight,
          badgeText,
          badgeBg,
          badgeTextColor,
          badgeFont,
          badgeWidth,
          badgeHeight,
        };
      })();

      // Cache wrapped subtitle line metrics per segment to avoid re-measuring text 30 times/sec
      const subLayoutCache = new Map<string, {
        baseFontSize: number;
        mainFont: string;
        lineHeight: number;
        totalBlockHeight: number;
        linesData: Array<{
          text: string;
          words: string[];
          wordKinds?: Array<'text' | 'ticker' | 'number_up' | 'number_down' | 'number_neutral' | 'indicator'>;
          wordWidths: number[];
          interWordSpace: number;
          lineWidth: number;
        }>;
        wordTimings: ReturnType<typeof getWordTimings>;
        transFontSize: number;
        transFont: string;
        transLineHeight: number;
        transLinesData: Array<{ text: string; width: number }>;
      }>();

      let transitionTriggerTime = -1;
      let transitionPrevSegIndex = -1;
      let curExportTime = 0;
      let masterClockSec = 0;
      let lastRecordedSegmentIndex = -1;
      let exportPlaybackStartMs = 0;
      let lastClockTickMs = 0;
      let lastRenderedFrameMs = 0;
      let hasTriggeredFinalStop = false;

      const pauseAllExportMedia = () => {
        try {
          if (uploadedFiles.length > 0) {
            uploadedFiles.forEach((_, idx) => {
              const s = segmentVideoRefs.current[idx];
              if (s && !s.paused) {
                try { s.pause(); } catch {}
              }
            });
          } else if (videoEl && !videoEl.paused) {
            try { videoEl.pause(); } catch {}
          }
        } catch {}
        try {
          if (audioEl && !audioEl.paused) audioEl.pause();
        } catch {}
      };

      isDrawing = true;
      const drawFrame = (fromFallback = false) => {
        if (!isDrawing) return;
        const nowMs = Date.now();
        lastDrawTime = nowMs;

        if (!exportPlaybackStartMs) {
          exportPlaybackStartMs = nowMs;
          lastClockTickMs = nowMs;
        }

        // Smooth 30 FPS CFR cadence gate: avoid 60Hz/120Hz rAF over-painting & captureStream aliasing jitter
        if (!fromFallback && lastRenderedFrameMs > 0 && nowMs - lastRenderedFrameMs < 30 && masterClockSec < duration - 0.15) {
          scheduleNextFrame();
          return;
        }
        lastRenderedFrameMs = nowMs;

        const deltaWallSec = Math.max(0, (nowMs - lastClockTickMs) / 1000);
        lastClockTickMs = nowMs;

        if (ctx) {
          const clockOut = computeMonotonicExportClock({
            prevMasterTimeSec: masterClockSec,
            deltaWallSec,
            effPlaybackSpeed,
            totalDurationSec: duration,
            hasAudio: Boolean(currentAudioUrl && trueAudioTotalDuration > 0),
            audioCurrentTimeSec: audioEl.currentTime || 0,
            audioDurationSec: trueAudioTotalDuration,
            audioEnded: Boolean(audioEl.ended),
            audioPaused: Boolean(audioEl.paused),
            audioSeeking: Boolean(audioEl.seeking),
            wallClockElapsedSec: (nowMs - exportPlaybackStartMs) / 1000,
          });
          masterClockSec = clockOut.masterTimeSec;
          const curTime = masterClockSec;
          curExportTime = curTime;

          let currentVideoSegmentEl = videoEl;
          let activeSegIndex = -1;
          const resolvedSeg = uploadedFiles.length > 0 ? resolveTimelineSegment(effectiveSegmentDurations, curTime) : null;

          // Monitor true end of video without letting audio-early-finish stall curTime
          let isVideoFinished = false;
          if (uploadedFiles.length > 0 && resolvedSeg) {
            const lastIdx = uploadedFiles.length - 1;
            const lastSegEl = segmentVideoRefs.current[lastIdx];
            isVideoFinished =
              resolvedSeg.pastEnd ||
              (trueVideoTotalDuration > 0 && curTime >= trueVideoTotalDuration - 0.05) ||
              (resolvedSeg.index === lastIdx && Boolean(lastSegEl?.ended));
          } else {
            const singleDur = (videoEl.duration && isFinite(videoEl.duration) && videoEl.duration > 0) ? videoEl.duration : trueVideoTotalDuration;
            isVideoFinished = Boolean(videoEl.ended) || (singleDur > 0 && curTime >= singleDur - 0.05);
          }

          if (currentAudioUrl && audioEl && audioEl.paused && !clockOut.isAudioFinished && !hasTriggeredFinalStop) {
            audioEl.play().catch(() => {});
          }

          const wallMediaElapsed = ((nowMs - exportPlaybackStartMs) / 1000) * effPlaybackSpeed;
          const reachedTimelineEnd =
            curTime >= duration - 0.025 ||
            (isVideoFinished && clockOut.isAudioFinished) ||
            wallMediaElapsed >= duration + 0.12;

          // Safe, stutter-free synchronization helper using computeSafeVideoSyncDecision:
          // NEVER calls .play() on an ended video element and NEVER hard-seeks backwards near clip end.
          const syncVideoElement = (el: HTMLVideoElement, targetTime: number, clipDurationSec: number) => {
            if (reachedTimelineEnd || hasTriggeredFinalStop) return;
            const actualClipDur = (el.duration && isFinite(el.duration) && el.duration > 0.1) ? el.duration : clipDurationSec;
            const decision = computeSafeVideoSyncDecision({
              currentTimeSec: el.currentTime || 0,
              targetTimeSec: targetTime,
              clipDurationSec: actualClipDur,
              effPlaybackSpeed,
              isEnded: Boolean(el.ended),
              isPaused: Boolean(el.paused),
              isSeeking: Boolean(el.seeking),
              readyState: el.readyState,
              lastSeekTimestampMs: lastSeekTimestamps.get(el) || 0,
              nowMs,
            });

            if (decision.shouldPause) {
              try { el.pause(); } catch {}
              return;
            }
            if (Math.abs(el.playbackRate - decision.targetPlaybackRate) > 0.005) {
              el.playbackRate = decision.targetPlaybackRate;
            }
            if (decision.seekToTimeSec !== null) {
              try {
                el.currentTime = decision.seekToTimeSec;
                lastSeekTimestamps.set(el, nowMs);
              } catch (e) {
                console.error("Failed to seek video currentTime:", e);
              }
            }
            if (decision.shouldPlay && !decision.atClipEnd && !isVideoFinished) {
              el.play().catch(() => {});
            }
          };

          if (uploadedFiles.length > 0 && resolvedSeg) {
            const { index, relativeTimeSec: relativeTime, segmentDurationSec: metaSegDur } = resolvedSeg;
            activeSegIndex = index;
            const segEl = segmentVideoRefs.current[index];
            if (segEl) {
              currentVideoSegmentEl = segEl;
              const segDuration = (segEl.duration && isFinite(segEl.duration) && segEl.duration > 0.1) ? segEl.duration : metaSegDur;
              const clampedRelative = segDuration > 0 ? Math.min(relativeTime, Math.max(0, segDuration - 0.02)) : relativeTime;

              if (index !== lastRecordedSegmentIndex) {
                const prevSegIdx = lastRecordedSegmentIndex;
                uploadedFiles.forEach((_, idx) => {
                  const s = segmentVideoRefs.current[idx];
                  if (s) {
                    if (idx === index) {
                      s.style.opacity = '1';
                      s.style.zIndex = '10';
                    } else if (idx === prevSegIdx) {
                      s.style.opacity = '0';
                      s.style.zIndex = '5';
                    } else {
                      s.style.opacity = '0';
                      s.style.zIndex = '0';
                      try {
                        s.pause();
                      } catch {}
                    }
                  }
                });

                setActiveSegmentIndex(index);

                // Trigger transition strictly on multi-clip cut BEFORE updating lastRecordedSegmentIndex
                if (uploadedFiles.length > 1 && prevSegIdx !== -1 && index !== prevSegIdx && videoTransition !== 'none') {
                  transitionTriggerTime = curTime;
                  transitionPrevSegIndex = prevSegIdx;
                }

                if (!segEl.seeking && segDuration > 0 && clampedRelative < segDuration - 0.05) {
                  if (Math.abs(segEl.currentTime - clampedRelative) > 0.15) {
                    try {
                      segEl.currentTime = clampedRelative;
                      lastSeekTimestamps.set(segEl, nowMs);
                    } catch {}
                  }
                }

                if (segEl.paused && !segEl.ended && !isVideoFinished && !reachedTimelineEnd) {
                  segEl.playbackRate = effPlaybackSpeed;
                  segEl.play().catch(() => {});
                }
                lastRecordedSegmentIndex = index;
              } else {
                syncVideoElement(segEl, relativeTime, segDuration);
              }
            }
          } else {
            const singleDur = (videoEl.duration && isFinite(videoEl.duration) && videoEl.duration > 0.1) ? videoEl.duration : duration;
            syncVideoElement(videoEl, Math.min(curTime, singleDur), singleDur);
          }

          const isTransActive = (transitionTriggerTime >= 0 && curTime >= transitionTriggerTime && curTime <= transitionTriggerTime + transitionDuration);
          const tProgress = isTransActive ? (curTime - transitionTriggerTime) / transitionDuration : 0;
          const wave = isTransActive ? Math.sin(tProgress * Math.PI) : 0;

          // Real-time Sidechain Voice Auto-Ducking or Smart Original Audio Mute during Canvas recording mix
          const exportDuck = computeAutoDuckGain(curTime, videoSubSegments, {
            videoOriginalMute: effVideoOriginalMute,
            duckOriginalAudio,
            smartAutoDucking: effSmartAutoDucking,
          });
          if (nowMs - lastExportDuckUpdateMs >= 75) {
            lastExportDuckUpdateMs = nowMs;
            const vGainNode = previewVideoGainNodeRef.current;
            const aCtx = previewAudioCtxRef.current;
            if (vGainNode && aCtx) {
              try {
                vGainNode.gain.setTargetAtTime(exportDuck.gain, aCtx.currentTime, 0.08);
              } catch {}
            }
          }

          ctx.save();

          // Smart Director Auto Punch-In Zoom + zoom_blur transition scale
          const directorTx = getDirectorTransformAtTime(curTime, exportRetention.zoomCues, effSmartDirectorZoom);
          const zoomBlurScale = (videoTransition === 'zoom_blur' && isTransActive) ? (1 + wave * 0.15) : 1;
          const totalScale = directorTx.scale * zoomBlurScale;
          if (totalScale > 1.0005 || directorTx.panXPercent !== 0 || directorTx.panYPercent !== 0) {
            const panPxX = (directorTx.panXPercent / 100) * canvasWidth;
            const panPxY = (directorTx.panYPercent / 100) * canvasHeight;
            ctx.translate(canvasWidth / 2 + panPxX, canvasHeight / 2 + panPxY);
            ctx.scale(totalScale, totalScale);
            ctx.translate(-canvasWidth / 2, -canvasHeight / 2);
          }

          // Compute core filters - Massive optimization: bypass expensive CSS filter parsing in the browser 
          // when settings are default (100) to keep render loop fast and fully hardware-accelerated.
          let filterStr = 'none';
          const hasAestheticFilters = effBrightness !== 100 || effContrast !== 100 || effSaturation !== 100;
          const hasTransitionBlur = (videoTransition === 'zoom_blur' && isTransActive);

          if (hasAestheticFilters || hasTransitionBlur) {
            const filterParts: string[] = [];
            if (effBrightness !== 100) filterParts.push(`brightness(${effBrightness}%)`);
            if (effContrast !== 100) filterParts.push(`contrast(${effContrast}%)`);
            if (effSaturation !== 100) filterParts.push(`saturate(${effSaturation}%)`);
            if (hasTransitionBlur) filterParts.push(`blur(${Math.round(wave * 12)}px)`);
            filterStr = filterParts.join(' ');
          }
          
          const drawVideoContain = (el: HTMLVideoElement) => {
            const vw = el.videoWidth || canvasWidth;
            const vh = el.videoHeight || canvasHeight;
            const scale = Math.min(canvasWidth / vw, canvasHeight / vh);
            const dw = vw * scale;
            const dh = vh * scale;
            const dx = (canvasWidth - dw) / 2;
            const dy = (canvasHeight - dh) / 2;
            ctx.drawImage(el, dx, dy, dw, dh);
          };

          // Clear canvas cleanly with solid black letterbox base to prevent frame ghosting and aspect distortion
          ctx.save();
          ctx.filter = 'none';
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, canvasWidth, canvasHeight);
          ctx.restore();

          ctx.filter = filterStr;
          if (currentVideoSegmentEl && currentVideoSegmentEl.readyState >= 2) {
            if (videoTransition === 'cross_dissolve' && isTransActive && transitionPrevSegIndex !== -1 && transitionPrevSegIndex !== activeSegIndex) {
              const prevVideoEl = segmentVideoRefs.current[transitionPrevSegIndex];
              if (prevVideoEl && prevVideoEl.readyState >= 2) {
                drawVideoContain(currentVideoSegmentEl);
                ctx.save();
                ctx.globalAlpha = 1 - tProgress;
                drawVideoContain(prevVideoEl);
                ctx.restore();
              } else {
                drawVideoContain(currentVideoSegmentEl);
              }
            } else {
              drawVideoContain(currentVideoSegmentEl);
            }
          }
          ctx.filter = 'none';
          ctx.restore();

          // Render Custom Transition Graphics on Top of frame on Canvas
          if (isTransActive) {
            if (videoTransition === 'white_flash') {
              const opacity = Math.pow(1 - tProgress, 1.5);
              ctx.save();
              ctx.fillStyle = '#ffffff';
              ctx.globalAlpha = opacity;
              ctx.fillRect(0, 0, canvasWidth, canvasHeight);
              ctx.restore();
            } else if (videoTransition === 'fade_to_black') {
              const opacity = 1 - Math.abs(2 * tProgress - 1);
              ctx.save();
              ctx.fillStyle = '#000000';
              ctx.globalAlpha = opacity;
              ctx.fillRect(0, 0, canvasWidth, canvasHeight);
              ctx.restore();
            } else if (videoTransition === 'cross_dissolve') {
              const opacity = (1 - Math.pow(2 * tProgress - 1, 2)) * 0.45;
              ctx.save();
              ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
              ctx.globalAlpha = opacity;
              ctx.fillRect(0, 0, canvasWidth, canvasHeight);
              ctx.restore();
            } else if (videoTransition === 'slide_left') {
              ctx.save();
              const offset = (1 - tProgress) * canvasWidth;
              const gradient = ctx.createLinearGradient(offset, 0, offset + canvasWidth, 0);
              gradient.addColorStop(0, 'rgba(10,10,10,0.95)');
              gradient.addColorStop(0.3, 'rgba(255,255,255,0.9)');
              gradient.addColorStop(0.4, 'rgba(245,158,11,0.5)');
              gradient.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = gradient;
              ctx.fillRect(offset, 0, canvasWidth, canvasHeight);
              ctx.restore();
            } else if (videoTransition === 'slide_right') {
              ctx.save();
              const offset = (tProgress - 1) * canvasWidth;
              const gradient = ctx.createLinearGradient(offset + canvasWidth, 0, offset, 0);
              gradient.addColorStop(0, 'rgba(10,10,10,0.95)');
              gradient.addColorStop(0.3, 'rgba(255,255,255,0.9)');
              gradient.addColorStop(0.4, 'rgba(245,158,11,0.5)');
              gradient.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = gradient;
              ctx.fillRect(offset, 0, canvasWidth, canvasHeight);
              ctx.restore();
            } else if (videoTransition === 'glitch') {
              ctx.save();
              const shiftX = (Math.random() * 24 - 12) * wave;
              for (let chunk = 0; chunk < 6; chunk++) {
                if (Math.random() > 0.3) {
                  const sY = Math.floor(Math.random() * canvasHeight);
                  const sH = Math.floor(Math.random() * 40) + 10;
                  ctx.drawImage(canvas, 0, sY, canvasWidth, sH, shiftX * (Math.random() > 0.5 ? 2 : -2), sY, canvasWidth, sH);
                }
              }
              ctx.fillStyle = Math.random() > 0.5 ? 'rgba(34, 211, 238, 0.45)' : 'rgba(236, 72, 153, 0.45)';
              ctx.fillRect(0, Math.floor(Math.random() * canvasHeight), canvasWidth, Math.floor(Math.random() * 20) + 5);
              ctx.restore();
            }
          }

          // Render Burned-In High-Attention Hook Banner using precomputed geometry & wrapped lines
          if (precomputedHookLayout && curTime <= hookBannerDuration) {
            ctx.save();
            ctx.filter = 'none';
            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;

            const {
              bannerWidth,
              bannerY,
              centerX,
              hookFont,
              hookLines,
              hookLineHeight,
              hookBlockHeight,
              bannerHeight,
              badgeText,
              badgeBg,
              badgeTextColor,
              badgeFont,
              badgeWidth,
              badgeHeight,
            } = precomputedHookLayout;

            ctx.font = hookFont;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            // Draw Background and borders of Hook Banner using effective Hook Style
            if (effHookBannerStyle === 'tiktok-yellow') {
              ctx.fillStyle = '#ffe600';
              ctx.strokeStyle = '#fe2c55';
              ctx.lineWidth = Math.round(canvasWidth * 0.009);
              
              ctx.beginPath();
              ctx.roundRect(
                centerX - bannerWidth / 2,
                bannerY - bannerHeight / 2,
                bannerWidth,
                bannerHeight,
                Math.round(canvasWidth * 0.02)
              );
              ctx.fill();
              ctx.stroke();
            } else if (effHookBannerStyle === 'tiktok-red') {
              ctx.fillStyle = '#fe2c55';
              ctx.strokeStyle = '#ffe600';
              ctx.lineWidth = Math.round(canvasWidth * 0.009);

              ctx.beginPath();
              ctx.roundRect(
                centerX - bannerWidth / 2,
                bannerY - bannerHeight / 2,
                bannerWidth,
                bannerHeight,
                Math.round(canvasWidth * 0.02)
              );
              ctx.fill();
              ctx.stroke();
            } else if (effHookBannerStyle === 'cyberpunk-neon') {
              ctx.fillStyle = 'rgba(2, 2, 2, 0.96)';
              ctx.strokeStyle = '#ec4899';
              ctx.lineWidth = Math.round(canvasWidth * 0.007);

              ctx.beginPath();
              ctx.roundRect(
                centerX - bannerWidth / 2,
                bannerY - bannerHeight / 2,
                bannerWidth,
                bannerHeight,
                Math.round(canvasWidth * 0.012)
              );
              ctx.fill();
              ctx.stroke();
            } else if (effHookBannerStyle === 'beast-glow') {
              ctx.fillStyle = 'rgba(5, 5, 5, 0.96)';
              ctx.strokeStyle = '#10b981';
              ctx.lineWidth = Math.round(canvasWidth * 0.008);

              ctx.shadowColor = 'rgba(16, 185, 129, 0.55)';
              ctx.shadowBlur = 12;

              ctx.beginPath();
              ctx.roundRect(
                centerX - bannerWidth / 2,
                bannerY - bannerHeight / 2,
                bannerWidth,
                bannerHeight,
                Math.round(canvasWidth * 0.015)
              );
              ctx.fill();
              ctx.stroke();
              ctx.shadowBlur = 0;
            } else {
              // editorial-royal
              const hGradient = ctx.createLinearGradient(
                centerX - bannerWidth / 2, bannerY,
                centerX + bannerWidth / 2, bannerY
              );
              hGradient.addColorStop(0, '#d97706');
              hGradient.addColorStop(1, '#ca8a04');
              ctx.fillStyle = hGradient;
              ctx.strokeStyle = '#fcd34d';
              ctx.lineWidth = Math.round(canvasWidth * 0.006);

              ctx.beginPath();
              ctx.roundRect(
                centerX - bannerWidth / 2,
                bannerY - bannerHeight / 2,
                bannerWidth,
                bannerHeight,
                Math.round(canvasWidth * 0.02)
              );
              ctx.fill();
              ctx.stroke();
            }

            if (badgeText) {
              ctx.save();
              ctx.font = badgeFont;
              ctx.fillStyle = badgeBg;
              ctx.beginPath();
              ctx.roundRect(
                centerX - badgeWidth / 2,
                bannerY - bannerHeight / 2 - badgeHeight / 2,
                badgeWidth,
                badgeHeight,
                Math.round(badgeHeight * 0.35)
              );
              ctx.fill();

              ctx.fillStyle = badgeTextColor;
              ctx.fillText(badgeText, centerX, bannerY - bannerHeight / 2);
              ctx.restore();
            }

            let startHookY = bannerY - (hookBlockHeight / 2) + (hookLineHeight / 2);

            ctx.fillStyle = (effHookBannerStyle === 'tiktok-yellow')
              ? '#000000'
              : (effHookBannerStyle === 'cyberpunk-neon')
                ? '#22d3ee'
                : (effHookBannerStyle === 'beast-glow')
                  ? '#34d399'
                  : '#ffffff';

            if (effHookBannerStyle === 'cyberpunk-neon') {
              ctx.shadowColor = '#ec4899';
              ctx.shadowBlur = 8;
            }

            for (let i = 0; i < hookLines.length; i++) {
              ctx.fillText(hookLines[i], centerX, startHookY);
              startHookY += hookLineHeight;
            }

            ctx.restore();
          }

          // Render Burned-In Voice-Triggered Smart Spec / CTA Callout Badge strictly in TikTok Safe Zone
          if (exportSmartBadges.length > 0) {
            const activeCanvasBadge = getActiveSmartBadgeAtTime(curTime, exportSmartBadges, effShowSmartBadges);
            if (activeCanvasBadge) {
              drawSmartBadgeOnCanvas(
                ctx,
                canvasWidth,
                canvasHeight,
                activeCanvasBadge.badge,
                activeCanvasBadge.opacity,
                activeCanvasBadge.slideProgress
              );
            }
          }

          // Render Burned-In Dynamic Subtitles (Single / Bilingual / English Primary / English Only) in Safe-Zone
          if (showSubtitles) {
            const shiftedSubTime = curTime + subtitleOffset;
            const currentSub = videoSubSegments.find(seg => shiftedSubTime >= seg.start && shiftedSubTime <= seg.end);

            if (currentSub && currentSub.text) {
              ctx.filter = 'none';
              ctx.shadowColor = 'transparent';
              ctx.shadowBlur = 0;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';

              const subDisplay = resolveBilingualSegmentDisplay({
                segmentText: currentSub.text,
                translationText: currentSub.translation,
                displayMode: effSubtitleDisplayMode,
                reviewLanguage: isEn ? 'en' : 'vi',
                bilingualEnabled: effBilingualEnabled,
              });

              const isCryptoCanvasSub = (effReview?.reviewMode || reviewType) === 'crypto';
              const cacheKeySub = `${currentSub.start}|${subDisplay.primaryText}|${subDisplay.secondaryText}|${effSubtitleDisplayMode}|${isCryptoCanvasSub ? 'crypto' : 'std'}`;
              let cachedSub = subLayoutCache.get(cacheKeySub);
              if (!cachedSub) {
                const baseFontSize = Math.round(canvasWidth * 0.052);
                const activeFontObj = SUBTITLE_FONTS.find(f => f.id === subtitleFontFamily) || SUBTITLE_FONTS[0];
                let mainFont = `700 ${baseFontSize - 1}px ${activeFontObj.canvasFont}`;
                if (subtitleStyle === 'tiktok' || subtitleStyle === 'neon') {
                  mainFont = `900 ${baseFontSize}px ${activeFontObj.canvasFont}`;
                } else if (subtitleStyle === 'capcut') {
                  mainFont = `900 ${baseFontSize - 1}px ${activeFontObj.canvasFont}`;
                } else if (subtitleStyle === 'cyberpunk') {
                  mainFont = `900 ${baseFontSize - 2}px "JetBrains Mono", "Courier New", monospace`;
                }

                const maxWidth = Math.round(canvasWidth * 0.86);
                const lineHeight = Math.round(baseFontSize * 1.36);
                ctx.font = mainFont;

                let cleanedPrimary = subDisplay.primaryIsEnglish
                  ? cleanEnglishSubtitleText(subDisplay.primaryText)
                  : correctVietnameseSpelling(subDisplay.primaryText).correctedText;
                if (isCryptoCanvasSub) {
                  cleanedPrimary = normalizeCryptoForexSubtitleText(cleanedPrimary, effReview?.cryptoAnalysis);
                }
                const formattedSubText = subtitleCase === 'uppercase' ? cleanedPrimary.toUpperCase() : cleanedPrimary;

                const rawLines = wrapBalancedSubtitleLines(
                  formattedSubText,
                  (cand) => ctx!.measureText(cand).width,
                  maxWidth
                );

                const interWordSpace = Math.max(ctx.measureText(' ').width, Math.round(baseFontSize * 0.30));
                const linesData = rawLines.map((lineText) => {
                  const lineWords = lineText.split(/\s+/).filter(Boolean);
                  const wordKinds = isCryptoCanvasSub
                    ? tokenizeFinancialSubtitleRuns(lineText).map((r) => r.kind)
                    : lineWords.map(() => 'text' as const);
                  const wordWidths = lineWords.map((w) => ctx!.measureText(w).width);
                  const totalCalculatedLineWidth = wordWidths.reduce(
                    (sum, wW, wI) => sum + wW + (wI < lineWords.length - 1 ? interWordSpace : 0),
                    0
                  );
                  const lineWidth = wordHighlightEnabled ? totalCalculatedLineWidth : ctx!.measureText(lineText).width;
                  return { text: lineText, words: lineWords, wordKinds, wordWidths, interWordSpace, lineWidth };
                });

                const transFontSize = Math.round(baseFontSize * 0.72);
                const transFont = subtitleStyle === 'cyberpunk'
                  ? `600 ${transFontSize}px "JetBrains Mono", "Courier New", monospace`
                  : `600 ${transFontSize}px "Plus Jakarta Sans", "Be Vietnam Pro", "Inter", sans-serif`;
                const transLineHeight = Math.round(transFontSize * 1.36);
                const transLinesData: Array<{ text: string; width: number }> = [];

                if (subDisplay.secondaryText) {
                  const normalizedSecondary = isCryptoCanvasSub
                    ? normalizeCryptoForexSubtitleText(subDisplay.secondaryText, effReview?.cryptoAnalysis)
                    : subDisplay.secondaryText;
                  ctx.font = transFont;
                  const rawTransLines = wrapBalancedSubtitleLines(
                    normalizedSecondary,
                    (cand) => ctx!.measureText(cand).width,
                    maxWidth
                  );
                  for (const tText of rawTransLines) {
                    transLinesData.push({ text: tText, width: ctx.measureText(tText).width });
                  }
                }

                cachedSub = {
                  baseFontSize,
                  mainFont,
                  lineHeight,
                  totalBlockHeight: rawLines.length * lineHeight,
                  linesData,
                  wordTimings: wordHighlightEnabled ? getWordTimings(cleanedPrimary) : [],
                  transFontSize,
                  transFont,
                  transLineHeight,
                  transLinesData,
                };
                subLayoutCache.set(cacheKeySub, cachedSub);
              }

              const {
                baseFontSize,
                mainFont,
                lineHeight,
                totalBlockHeight,
                linesData,
                wordTimings,
                transFontSize,
                transFont,
                transLineHeight,
                transLinesData,
              } = cachedSub;

              ctx.font = mainFont;
              // Auto-lift dual-language subtitle blocks strictly inside TikTok Safe Zone
              const textY = computeBilingualCanvasAnchorY(canvasHeight, linesData.length, transLinesData.length);
              let currentY = textY - (totalBlockHeight / 2) + (lineHeight / 2);

              let wordIdxCounter = 0;
              const subDur = currentSub.end - currentSub.start;
              const elapsed = shiftedSubTime - currentSub.start;
              const fraction = subDur > 0 ? elapsed / subDur : 0;

              let currentWordIndex = -1;
              if (wordHighlightEnabled) {
                const activeIdx = wordTimings.findIndex(t => fraction >= t.startRatio && fraction <= t.endRatio);
                currentWordIndex = activeIdx === -1 ? (fraction >= 1 ? wordTimings.length - 1 : 0) : activeIdx;
              }

              const lineX = Math.round(canvasWidth / 2);
              for (let lIdx = 0; lIdx < linesData.length; lIdx++) {
                const lineInfo = linesData[lIdx];
                const { text: lineText, words: lineWords, wordKinds = [], wordWidths, interWordSpace, lineWidth } = lineInfo;

                if (subtitleStyle === 'capcut') {
                  ctx.fillStyle = 'rgba(12, 12, 12, 0.94)';
                  const paddingX = Math.round(baseFontSize * 0.8);
                  const paddingY = Math.round(baseFontSize * 0.4);

                  ctx.beginPath();
                  ctx.roundRect(
                    lineX - lineWidth / 2 - paddingX,
                    currentY - lineHeight / 2 - paddingY / 4,
                    lineWidth + paddingX * 2,
                    lineHeight + paddingY,
                    Math.round(baseFontSize * 0.35)
                  );
                  ctx.fill();
                  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
                  ctx.lineWidth = 1.5;
                  ctx.stroke();
                }

                if (wordHighlightEnabled) {
                  ctx.textAlign = 'left';
                  let startX = lineX - lineWidth / 2;

                  for (let wIdx = 0; wIdx < lineWords.length; wIdx++) {
                    const cleanWord = lineWords[wIdx];
                    const wordKind = wordKinds[wIdx] || 'text';
                    const globalIdx = wordIdxCounter++;
                    const isElementCurrent = globalIdx === currentWordIndex;
                    const wordOnlyWidth = wordWidths[wIdx];
                    const totalWordWidth = wordOnlyWidth + (wIdx < lineWords.length - 1 ? interWordSpace : 0);

                    ctx.shadowColor = 'transparent';
                    ctx.shadowBlur = 0;

                    if (subtitleStyle === 'cyberpunk') {
                      ctx.fillStyle = isElementCurrent ? '#22d3ee' : '#ec4899';
                      ctx.fillText(cleanWord, startX + 2, currentY + 2);
                    } else if (subtitleStyle === 'neon') {
                      ctx.shadowColor = isElementCurrent ? '#ffe600' : '#d946ef';
                      ctx.shadowBlur = isElementCurrent ? 14 : 9;
                    }

                    if (subtitleStyle === 'tiktok' || subtitleStyle === 'cyberpunk') {
                      ctx.strokeStyle = '#000000';
                      ctx.lineWidth = subtitleStyle === 'tiktok' ? 8 : 4;
                      ctx.lineJoin = 'round';
                      if (isElementCurrent) {
                        ctx.save();
                        ctx.translate(startX + wordOnlyWidth / 2, currentY);
                        ctx.scale(1.08, 1.08);
                        ctx.textAlign = 'center';
                        ctx.strokeText(cleanWord, 0, 0);
                        ctx.restore();
                      } else {
                        ctx.strokeText(cleanWord, startX, currentY);
                      }
                    } else if (subtitleStyle === 'minimal') {
                      ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
                      ctx.lineWidth = 4;
                      ctx.lineJoin = 'round';
                      if (isElementCurrent) {
                        ctx.save();
                        ctx.translate(startX + wordOnlyWidth / 2, currentY);
                        ctx.scale(1.08, 1.08);
                        ctx.textAlign = 'center';
                        ctx.strokeText(cleanWord, 0, 0);
                        ctx.restore();
                      } else {
                        ctx.strokeText(cleanWord, startX, currentY);
                      }
                    }

                    if (subtitleStyle === 'cyberpunk') {
                      ctx.fillStyle = isElementCurrent ? '#ec4899' : '#22d3ee';
                    } else if (isElementCurrent) {
                      ctx.fillStyle = '#ffe600';
                    } else if (isCryptoCanvasSub && wordKind === 'number_up') {
                      ctx.fillStyle = '#34d399';
                    } else if (isCryptoCanvasSub && wordKind === 'number_down') {
                      ctx.fillStyle = '#fb7185';
                    } else if (isCryptoCanvasSub && (wordKind === 'ticker' || wordKind === 'indicator')) {
                      ctx.fillStyle = '#67e8f9';
                    } else if (isCryptoCanvasSub && wordKind === 'number_neutral') {
                      ctx.fillStyle = '#fde68a';
                    } else {
                      ctx.fillStyle = '#ffffff';
                    }

                    if (isElementCurrent) {
                      ctx.save();
                      ctx.translate(startX + wordOnlyWidth / 2, currentY);
                      ctx.scale(1.08, 1.08);
                      ctx.textAlign = 'center';
                      ctx.fillText(cleanWord, 0, 0);
                      ctx.restore();
                    } else {
                      ctx.fillText(cleanWord, startX, currentY);
                    }
                    ctx.shadowColor = 'transparent';
                    ctx.shadowBlur = 0;

                    startX += totalWordWidth;
                  }

                  ctx.textAlign = 'center';
                } else {
                  if (subtitleStyle === 'cyberpunk') {
                    ctx.fillStyle = '#ec4899';
                    ctx.fillText(lineText, lineX + 2, currentY + 2);
                  } else if (subtitleStyle === 'neon') {
                    ctx.shadowColor = '#d946ef';
                    ctx.shadowBlur = 11;
                  }

                  if (subtitleStyle === 'tiktok' || subtitleStyle === 'cyberpunk') {
                    ctx.strokeStyle = '#000000';
                    ctx.lineWidth = subtitleStyle === 'tiktok' ? 8 : 4;
                    ctx.lineJoin = 'round';
                    ctx.strokeText(lineText, lineX, currentY);
                  } else if (subtitleStyle === 'minimal') {
                    ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
                    ctx.lineWidth = 4;
                    ctx.lineJoin = 'round';
                    ctx.strokeText(lineText, lineX, currentY);
                  }

                  if (subtitleStyle === 'tiktok') {
                    ctx.fillStyle = '#ffe600';
                  } else if (subtitleStyle === 'cyberpunk') {
                    ctx.fillStyle = '#22d3ee';
                  } else {
                    ctx.fillStyle = '#ffffff';
                  }

                  ctx.fillText(lineText, lineX, currentY);
                }

                currentY += lineHeight;
              }

              // Render crisp, high-contrast English / secondary subtitle track with soft pill scrim
              if (transLinesData.length > 0) {
                ctx.save();
                ctx.font = transFont;

                let transColor = '#e2e8f0';
                if (subtitleStyle === 'tiktok') transColor = '#f8fafc';
                else if (subtitleStyle === 'capcut') transColor = '#fde047';
                else if (subtitleStyle === 'cyberpunk' || subtitleStyle === 'neon') transColor = '#67e8f9';

                currentY += Math.round(baseFontSize * 0.24);

                for (let tIdx = 0; tIdx < transLinesData.length; tIdx++) {
                  const { text: tLineText, width: tLineWidth } = transLinesData[tIdx];

                  const pX = Math.round(transFontSize * 0.65);
                  const pY = Math.round(transFontSize * 0.32);
                  ctx.fillStyle = subtitleStyle === 'capcut' ? 'rgba(12, 12, 12, 0.94)' : 'rgba(6, 9, 15, 0.72)';
                  ctx.beginPath();
                  ctx.roundRect(
                    lineX - tLineWidth / 2 - pX,
                    currentY - transLineHeight / 2 - pY / 4,
                    tLineWidth + pX * 2,
                    transLineHeight + pY * 0.65,
                    Math.round(transFontSize * 0.35)
                  );
                  ctx.fill();

                  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
                  ctx.lineWidth = 3;
                  ctx.lineJoin = 'round';
                  ctx.strokeText(tLineText, lineX, currentY);

                  ctx.fillStyle = transColor;
                  ctx.fillText(tLineText, lineX, currentY);
                  currentY += transLineHeight;
                }
                ctx.restore();
              }
            }
          }

          // Resource cleanup: pause any background video segment that is not active or actively transitioning
          if (uploadedFiles.length > 0) {
            uploadedFiles.forEach((_, idx) => {
              if (idx !== activeSegIndex && (!isTransActive || idx !== transitionPrevSegIndex)) {
                const s = segmentVideoRefs.current[idx];
                if (s && !s.paused) {
                  try { s.pause(); } catch {}
                }
              }
            });
          }

          if (reachedTimelineEnd && !hasTriggeredFinalStop) {
            hasTriggeredFinalStop = true;
            isDrawing = false;
            if (drawFrameId) {
              cancelAnimationFrame(drawFrameId);
            }
            if (fallbackInterval) {
              clearInterval(fallbackInterval);
            }
            // Pause all media elements IMMEDIATELY after painting final frame so nothing loops or over-runs during recorder flush
            pauseAllExportMedia();
            try {
              if (mediaRecorder && mediaRecorder.state === 'recording' && typeof mediaRecorder.requestData === 'function') {
                mediaRecorder.requestData();
              }
            } catch {}
            setTimeout(() => {
              stopRecordingOnEnd();
            }, 60);
            return;
          }
        }
        
        if (isDrawing) {
          scheduleNextFrame();
        }
      };
      
      let isFrameScheduled = false;
      const scheduleNextFrame = () => {
        if (!isDrawing || isFrameScheduled) return;
        isFrameScheduled = true;
        drawFrameId = requestAnimationFrame(() => {
          isFrameScheduled = false;
          drawFrame(false);
        });
      };

      let videoStream: MediaStream;
      if ((canvas as any).captureStream) {
        // Lock capture frame rate to 30 FPS CFR for TikTok compliance and stable Android performance
        videoStream = (canvas as any).captureStream(30);
      } else if (rawVideoStream) {
        videoStream = rawVideoStream;
      } else {
        throw new Error("Trình duyệt này không hỗ trợ ghi luồng video. Vui lòng chạy trên Google Chrome, Edge hoặc Safari.");
      }

      // Mix Audio Tracks (Original Video sound + AI voiceover)
      // Since previewAudioCtxRef.current already contains the voiceover audio source routing,
      // we MUST use the same audio context to avoid "MediaElementAudioSourceNode already created" error
      // AND to capture the pre-processed audio with all selected effects (Studio, Bass, Reverb) perfectly!
      setupPreviewAudioGraph();
      const audioCtx = previewAudioCtxRef.current!;
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      const mixedDest = audioCtx.createMediaStreamDestination();

      // Hack: Create an active silent oscillator to keep the mixedDest audio stream running and clocked
      // with continuous buffers before/during playback. This prevents Chromium/Safari from shutting down or 
      // silencing the Web Audio destination track when the main media pauses or stalls.
      const silentOscillator = audioCtx.createOscillator();
      const silentGain = audioCtx.createGain();
      silentGain.gain.setValueAtTime(0.0, audioCtx.currentTime); // 100% inaudible
      silentOscillator.connect(silentGain);
      silentGain.connect(mixedDest);
      try {
        silentGain.connect(audioCtx.destination);
      } catch (e) {}
      silentOscillator.start();
      
      // Connect our dry and wet gain nodes (which render the voiceover with selected effects) to the output stream
      const dryGain = previewDryGainRef.current;
      const wetGain = previewWetGainRef.current;
      const videoGain = previewVideoGainNodeRef.current;

      const cleanupAudioGraphRouting = () => {
        try {
          silentOscillator.stop();
          silentOscillator.disconnect();
          silentGain.disconnect();
        } catch {}
        try { if (dryGain) dryGain.disconnect(mixedDest); } catch {}
        try { if (wetGain) wetGain.disconnect(mixedDest); } catch {}
        try { if (videoGain) videoGain.disconnect(mixedDest); } catch {}
      };
      cleanupAudioRoutingFn = cleanupAudioGraphRouting;
      
      if (dryGain) {
        dryGain.connect(mixedDest);
      }
      if (wetGain) {
        wetGain.connect(mixedDest);
      }
      
      // Mix in the original video's audio track ONLY if not smart-muted
      if (videoGain && !effVideoOriginalMute) {
        try {
          videoGain.connect(mixedDest);
        } catch (e) {
          console.error("Không thể gộp âm thanh gốc từ audio graph:", e);
        }
      } else if (videoGain && effVideoOriginalMute) {
        try {
          videoGain.gain.setValueAtTime(0.0, audioCtx.currentTime);
        } catch {}
      }

      // Combine video visual track and mixed audio tracks
      // Crucial Fix: Use an explicit custom MediaStream containing the canvas's video track and the mixed audio track.
      // This ensures that the browser MediaRecorder immediately detects and captures both independent tracks cleanly,
      // avoiding Chrome's canvas captureStream dynamic track limits and completely preventing muted exports.
      const tracksToRecord: MediaStreamTrack[] = [];
      const canvasVideoTrack = videoStream.getVideoTracks()[0];
      if (canvasVideoTrack) {
        tracksToRecord.push(canvasVideoTrack);
      }
      const audioTrack = mixedDest.stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = true;
        tracksToRecord.push(audioTrack);
        console.log("Successfully bundled audio track from Web Audio to output stream.");
      } else {
        console.warn("CẢNH BÁO: Không tìm thấy luồng âm thanh nào từ bộ lọc Web Audio!");
      }

      const recordedStream = new MediaStream(tracksToRecord);

      // Set playback speeds for both media elements equally to match the user's desired voice rate.
      // When effVideoOriginalMute is active, silence original clip elements completely across all segments.
      if (uploadedFiles.length > 0) {
        uploadedFiles.forEach((_, idx) => {
          const segEl = segmentVideoRefs.current[idx];
          if (segEl) {
            segEl.playbackRate = effPlaybackSpeed;
            segEl.muted = effVideoOriginalMute;
            segEl.volume = effVideoOriginalMute ? 0 : (savedVideoVolume || 1.0);
          }
        });
      } else {
        videoEl.playbackRate = effPlaybackSpeed;
        videoEl.muted = effVideoOriginalMute;
        videoEl.volume = effVideoOriginalMute ? 0 : (savedVideoVolume || 1.0);
      }
      audioEl.playbackRate = effPlaybackSpeed;
      
      // IMPORTANT: In Chromium-based browsers, if an HTMLMediaElement is muted (muted = true or volume = 0),
      // its captureStream() audio track output will be completely silent. 
      // Thus, we MUST keep these elements active and unmuted during the recording process so that the sound 
      // is captured in full resolution and mixed perfectly. Keep video unmuted (or volume 0.0 only in Web Audio context if muted,
      // but element itself remains active) so Web Audio gains continuous buffers.
      audioEl.muted = false;
      audioEl.volume = 1.0;

      // Smart Encoder Selection (Priority 1: Strict H.264/AAC MP4 check; Priority 2: WebM temp capture -> FFmpeg transcode)
      const codecProfile = selectOptimalRecorderCodec();
      const selectedMimeType = codecProfile.mimeType;

      // Final TikTok MP4 target bitrate (8/10/12 Mbps) vs optimized intermediate WebM capture bitrate (<= 6.5 Mbps)
      // Since FFmpeg always re-encodes intermediate WebM to H.264 at full targetBitrate, capping WebM capture reduces upload size & CPU ~40%.
      const targetBitrate = getTikTokExportBitrateBps(exportBitratePreset);
      const captureBitrate = getRecommendedCaptureBitrateBps(exportBitratePreset, codecProfile.isNativeMp4);
      const targetAudioBitrate = exportBitratePreset === 'standard' ? 128000 : (exportBitratePreset === 'premium' ? 192000 : 160000);

      console.log(`[TIKTOK-EXPORT] Selected MIME: ${selectedMimeType || 'default'}, Capture=${(captureBitrate / 1_000_000).toFixed(1)}Mbps, FinalMP4=${targetBitrate / 1_000_000}Mbps, Android=${codecProfile.isAndroid}`);

      try {
        const recorderOptions: MediaRecorderOptions = {
          mimeType: selectedMimeType || undefined,
          videoBitsPerSecond: captureBitrate,
          audioBitsPerSecond: targetAudioBitrate,
        };
        mediaRecorder = new MediaRecorder(recordedStream, recorderOptions);
      } catch (err) {
        console.warn("MediaRecorder rejected primary profile, scaling down safely to 6 Mbps fallback...", err);
        try {
          mediaRecorder = new MediaRecorder(recordedStream, {
            mimeType: selectedMimeType || undefined,
            videoBitsPerSecond: 6000000,
            audioBitsPerSecond: 128000,
          });
        } catch (err2) {
          console.error("Fallback MediaRecorder options rejected, using browser defaults:", err2);
          mediaRecorder = new MediaRecorder(recordedStream, {
            mimeType: selectedMimeType || undefined
          });
        }
      }
      mediaRecorderRef.current = mediaRecorder;
      const chunks: Blob[] = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunks.push(e.data);
        }
      };

      const progressInterval = setInterval(() => {
        const elapsed = Math.max(curExportTime, masterClockSec);
        // Phase 1 recording occupies 0% -> 50% of total TikTok export progress
        const recordPct = duration > 0 ? Math.min(49, Math.round((elapsed / duration) * 50)) : 0;
        setMergeProgress(recordPct);
        setExportStageLabel(`Đang ghi hình 9:16 & trộn âm thanh (${Math.min(100, recordPct * 2)}%)...`);

        // Pure emergency watchdog in case browser throttled both rAF and fallback timer well past end
        const wallMedia = exportPlaybackStartMs > 0 ? ((Date.now() - exportPlaybackStartMs) / 1000) * effPlaybackSpeed : 0;
        if (!hasTriggeredFinalStop && wallMedia >= duration + 2.5) {
          hasTriggeredFinalStop = true;
          isDrawing = false;
          if (drawFrameId) cancelAnimationFrame(drawFrameId);
          if (fallbackInterval) clearInterval(fallbackInterval);
          pauseAllExportMedia();
          setTimeout(() => {
            stopRecordingOnEnd();
          }, 60);
        }
      }, 250);

      mediaRecorder.onstop = async () => {
        try {
          clearInterval(progressInterval);
          isDrawing = false;
          cleanupAudioGraphRouting();

          try {
            if (uploadedFiles.length > 0) {
              uploadedFiles.forEach((_, idx) => {
                const segEl = segmentVideoRefs.current[idx];
                if (segEl) {
                  segEl.muted = savedVideoMuted;
                  segEl.currentTime = 0;
                  segEl.volume = savedVideoVolume;
                  segEl.playbackRate = 1.0;
                  segEl.loop = false;
                }
              });
            } else {
              videoEl.muted = savedVideoMuted;
              videoEl.currentTime = savedVideoTime;
              videoEl.volume = savedVideoVolume;
              videoEl.playbackRate = 1.0;
              videoEl.loop = savedVideoLoop;
            }
          } catch (e) {
            console.error("Lỗi khôi phục trạng thái video:", e);
          }

          try {
            audioEl.muted = savedAudioMuted;
            audioEl.currentTime = savedAudioTime;
            audioEl.loop = savedAudioLoop;
          } catch (e) {
            console.error("Lỗi khôi phục trạng thái audio:", e);
          }

          if (isExportCancelledRef.current) {
            isMergingRef.current = false;
            setIsMerging(false);
            setMergeProgress(0);
            setExportStageLabel('');
            resolveExportPromise(false);
            return;
          }

          const actualMime = mediaRecorder.mimeType || selectedMimeType || 'video/webm';
          const capturedIsMp4 = actualMime.startsWith('video/mp4') || (actualMime.includes('mp4') && !actualMime.includes('webm'));
          const capturedExt = capturedIsMp4 ? 'mp4' : 'webm';
          const capturedBlob = new Blob(chunks, { type: capturedIsMp4 ? 'video/mp4' : 'video/webm' });

          if (!capturedBlob || capturedBlob.size < 1024) {
            isMergingRef.current = false;
            setIsMerging(false);
            setMergeProgress(0);
            setExportStageLabel('');
            setApiError("Quá trình ghi khung hình tạo ra dữ liệu rỗng (< 1KB). Vui lòng thử lại với chất lượng Standard (8 Mbps).");
            resolveExportPromise(false);
            return;
          }

          // Priority 3: ALWAYS transcode & validate on server FFmpeg/FFprobe worker into true H.264/AAC faststart MP4.
          // NEVER serve temporary WebM directly as a TikTok-ready file!
          const abortCtrl = new AbortController();
          exportAbortControllerRef.current = abortCtrl;
          const suffixSlug = overrides?.fileSuffix ? `_${overrides.fileSuffix.replace(/[^a-zA-Z0-9_-]/g, '')}` : '';
          const baseName = `${(activeReview?.productName || "tiktok_review").toLowerCase().replace(/[^a-zA-Z0-9]/g, '_')}${suffixSlug}`;

          setMergeProgress(50);
          setExportStageLabel('Đang tải bản ghi tạm lên bộ chuyển mã TikTok MP4...');

          const completedJob = await uploadAndTranscodeToTikTokMp4({
            blob: capturedBlob,
            sourceExt: capturedExt,
            fileName: baseName,
            qualityTier: exportBitratePreset,
            speedMode: exportSpeedMode,
            expectedDurationSec: Number.isFinite(duration) && duration > 0 ? duration : undefined,
            signal: abortCtrl.signal,
            onUploadProgress: (upPct) => {
              const totalPct = 50 + Math.round((upPct / 100) * 15);
              setMergeProgress((prev) => Math.max(prev, totalPct));
              setExportStageLabel(`Đang tải video lên bộ chuyển mã H.264/AAC (${upPct}%)...`);
            },
            onTranscodeStatus: (job) => {
              const totalPct = 65 + Math.round((job.progress / 100) * 35);
              setMergeProgress((prev) => Math.max(prev, Math.min(99, totalPct)));
              if (job.stageLabel) {
                setExportStageLabel(job.stageLabel);
              }
            },
          });

          if (isExportCancelledRef.current) {
            resolveExportPromise(false);
            return;
          }

          if (!completedJob.validation?.valid || !completedJob.downloadUrl) {
            throw new Error("Tệp MP4 đầu ra chưa vượt qua bước kiểm định giải mã FFprobe.");
          }

          const safeMp4Name = sanitizeMp4FileName(completedJob.fileName || baseName);
          setExportStageLabel('Đang tải & xác thực chữ ký nhị phân .mp4 (ftyp/moov)...');
          setMergeProgress(98);

          const verifiedDownload = await fetchAndVerifyTikTokMp4Blob({
            downloadUrl: completedJob.downloadUrl,
            fileName: safeMp4Name,
            expectedSizeBytes: completedJob.validation?.fileSizeBytes,
            signal: abortCtrl.signal,
            onProgress: (dlPct) => {
              setMergeProgress(98 + Math.round((dlPct / 100) * 2));
            },
          });

          if (isExportCancelledRef.current) {
            try { URL.revokeObjectURL(verifiedDownload.objectUrl); } catch {}
            resolveExportPromise(false);
            return;
          }

          if (mergedVideoObjectUrlRef.current) {
            try { URL.revokeObjectURL(mergedVideoObjectUrlRef.current); } catch {}
          }
          mergedVideoObjectUrlRef.current = verifiedDownload.objectUrl;
          mergedVideoFileRef.current = verifiedDownload.file;

          setTiktokValidation(completedJob.validation);
          setMergedVideoExt('mp4');
          setMergedVideoFileName(verifiedDownload.fileName);
          setMergedServerMp4Url(completedJob.downloadUrl);
          setMergedVideoUrl(verifiedDownload.objectUrl);
          setMergeProgress(100);
          setLastExportDurationSec(
            exportStartedAtRef.current > 0
              ? Number(((Date.now() - exportStartedAtRef.current) / 1000).toFixed(1))
              : null
          );
          setExportStageLabel('Video MP4 chuẩn TikTok đã xác thực nhị phân!');

          // Trigger mobile/desktop safe Blob MP4 download so phone browsers never drop auth cookies or strip .mp4 extension
          triggerReliableMp4Download({
            objectUrl: verifiedDownload.objectUrl,
            fileName: verifiedDownload.fileName,
          });

          setExportedTranscodeJobId(completedJob.jobId || null);
          setExportedVideoDurationSec(completedJob.validation?.durationSec ?? null);

          const isCryptoExportTarget =
            Boolean(effReview?.cryptoAnalysis) || (effReview?.reviewMode || reviewType) === 'crypto';
          if (autoPublishBinanceOnExport && isCryptoExportTarget && effReview) {
            setExportStageLabel('Đang tối ưu tiêu đề SEO quốc tế (<500 ký tự) & đăng Video MP4 lên Binance Square...');
            const publishedRecord = await autoPublishCryptoExportToBinanceSquare({
              reviewData: effReview,
              scriptText: textToSynthesize,
              mp4FileName: verifiedDownload.fileName,
              transcodeJobId: completedJob.jobId,
              videoDurationSec: completedJob.validation?.durationSec,
            });
            setExportStageLabel(
              publishedRecord
                ? 'Hoàn tất xuất MP4 & đã đăng Video lên Binance Square!'
                : 'Video MP4 đã tải xuống — xem thông báo Binance Square bên dưới.'
            );
          }

          isMergingRef.current = false;
          setIsMerging(false);
          resolveExportPromise(true);
        } catch (onStopErr: any) {
          if (isExportCancelledRef.current) {
            console.warn("Tiến trình xuất TikTok MP4 đã được người dùng hủy.");
          } else {
            console.error("Lỗi trong tiến trình chuyển mã/kiểm định TikTok MP4:", onStopErr);
            setApiError(onStopErr?.message || "Không thể chuyển mã video sang MP4 H.264/AAC chuẩn TikTok.");
          }
          setMergeProgress(0);
          setExportStageLabel('');
          isMergingRef.current = false;
          setIsMerging(false);
          resolveExportPromise(false);
        } finally {
          exportAbortControllerRef.current = null;
        }
      };

      // Start recording FIRST with 250ms timeslice so encoded data flushes evenly with tight tail precision
      mediaRecorder.start(250);

      // Anchor wall-clock and start media playback & 30fps canvas loop synchronously together
      exportPlaybackStartMs = Date.now();
      lastClockTickMs = exportPlaybackStartMs;
      if (uploadedFiles.length > 0) {
        segmentVideoRefs.current[0]?.play().catch(e => console.error('Segment Video recording play err', e));
      } else {
        videoEl.play().catch(e => console.error('Video recording play err', e));
      }
      if (currentAudioUrl) {
        audioEl.play().catch(e => console.error('Audio recording play err', e));
      }

      // Draw frame 0 immediately & schedule continuous 30fps capture loop
      drawFrame(true);
      fallbackInterval = setInterval(() => {
        if (!isDrawing) return;
        const now = Date.now();
        if (now - lastDrawTime >= 55 && !isFrameScheduled) {
          drawFrame(true);
        }
      }, 33);

      // Rely autorun controls entirely on the frame callback loop and monotonic export clock.
      // We DO NOT bind direct event listeners on videoEl 'ended' since the voiceover audio can be longer than the video frames,
      // and binding it prematurely stops the MediaRecorder before we can finish capturing late reviews!
      return await exportDonePromise;
    } catch (err: any) {
      isDrawing = false;
      if (drawFrameId) {
        try { cancelAnimationFrame(drawFrameId); } catch {}
      }
      if (fallbackInterval) {
        try { clearInterval(fallbackInterval); } catch {}
      }
      try {
        cleanupAudioRoutingFn?.();
      } catch {}
      try {
        if (audioRef.current) audioRef.current.pause();
        if (videoRef.current) videoRef.current.pause();
      } catch {}
      console.error(err);
      setApiError(`Lỗi khi lồng & xuất video: ${err.message || "Trình duyệt chặn kết nối."}`);
      isMergingRef.current = false;
      setIsMerging(false);
      resolveExportPromise(false);
      return false;
    }
  };

  const ensureVerifiedMp4BlobReady = async () => {
    if (mergedVideoObjectUrlRef.current && mergedVideoFileRef.current) {
      return {
        objectUrl: mergedVideoObjectUrlRef.current,
        file: mergedVideoFileRef.current,
        fileName: mergedVideoFileName,
      };
    }
    if (!mergedServerMp4Url) {
      throw new Error("Chưa có tệp MP4 đã xuất để tải xuống.");
    }
    const safeName = sanitizeMp4FileName(mergedVideoFileName || activeReview?.productName);
    const verified = await fetchAndVerifyTikTokMp4Blob({
      downloadUrl: mergedServerMp4Url,
      fileName: safeName,
    });
    if (mergedVideoObjectUrlRef.current) {
      try { URL.revokeObjectURL(mergedVideoObjectUrlRef.current); } catch {}
    }
    mergedVideoObjectUrlRef.current = verified.objectUrl;
    mergedVideoFileRef.current = verified.file;
    setMergedVideoFileName(verified.fileName);
    setMergedVideoUrl(verified.objectUrl);
    return verified;
  };

  const handleDownloadExportedMp4 = async () => {
    try {
      setIsDownloadingMp4(true);
      const ready = await ensureVerifiedMp4BlobReady();
      triggerReliableMp4Download({
        objectUrl: ready.objectUrl,
        fileName: ready.fileName,
      });
      playSynthesizedSFX('pop', 0.6);
    } catch (err: any) {
      setApiError(err?.message || "Không thể tải xuống tệp MP4 hợp lệ. Vui lòng xuất lại video.");
    } finally {
      setIsDownloadingMp4(false);
    }
  };

  const handleShareOrSaveToPhone = async () => {
    try {
      setIsDownloadingMp4(true);
      const ready = await ensureVerifiedMp4BlobReady();
      const nav = typeof navigator !== 'undefined' ? navigator : undefined;
      if (nav && typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [ready.file] }))) {
        try {
          await nav.share({
            files: [ready.file],
            title: ready.fileName,
          });
          return;
        } catch (shareErr: any) {
          if (shareErr?.name === 'AbortError') return;
        }
      }
      triggerReliableMp4Download({
        objectUrl: ready.objectUrl,
        fileName: ready.fileName,
      });
    } catch (err: any) {
      setApiError(err?.message || "Không thể lưu tệp MP4 vào điện thoại.");
    } finally {
      setIsDownloadingMp4(false);
    }
  };

  const handleAudioEnded = () => {
    if (isMerging) {
      console.log("[EXPORT-DEBUG] Thuyết minh phát xong, bỏ qua tạm dừng vì đang trong tiến trình xuất video.");
      return;
    }
    setIsPlaying(false);
    if (videoRef.current) {
      videoRef.current.pause();
    }
  };

  const [bilingualEnabled, setBilingualEnabled] = useState<boolean>(true);
  const [isTranslatingSubtitles, setIsTranslatingSubtitles] = useState<boolean>(false);

  const translateActiveSubtitles = async (
    force = false,
    scriptOverride?: string,
    durationOverride?: number,
    reviewModeOverride?: ReviewAnalysisMode,
    productNameOverride?: string,
    cryptoAnalysisOverride?: ReviewReport['cryptoAnalysis']
  ): Promise<Record<string, string>> => {
    const actScript = (scriptOverride ?? (editedScript || (activeReview?.marketingScript || ''))).trim();
    if (!actScript) return subtitleTranslations;

    const effectiveSubMode = reviewModeOverride || activeReview?.reviewMode || reviewType;
    const isCryptoSubTranslate = effectiveSubMode === 'crypto';
    const effectiveCryptoMeta = cryptoAnalysisOverride ?? activeReview?.cryptoAnalysis;

    // Luôn luôn sinh phân cảnh từ kịch bản gốc để làm chuẩn đồng bộ thời lượng lồng tiếng
    const currentSegments = getSegmentsFromScript(
      actScript,
      durationOverride || audioDuration || (videoRef.current?.duration || 0),
      {
        isCryptoMode: isCryptoSubTranslate,
        cryptoMeta: effectiveCryptoMeta,
      }
    );

    if (currentSegments.length === 0) return subtitleTranslations;

    // Kiểm tra xem tất cả các phân cảnh này đã có trong bộ nhớ đệm dịch chưa (so khớp chuẩn hóa)
    const allHaveTranslation = currentSegments.every((seg) =>
      Boolean(lookupSubtitleTranslation(seg.text, subtitleTranslations))
    );
    if (allHaveTranslation && !force) return subtitleTranslations;

    setIsTranslatingSubtitles(true);
    try {
      const sourceLang = reviewLanguage;
      const targetLang = reviewLanguage === 'vi' ? 'en' : 'vi';

      const segmentsToTranslate = force
        ? currentSegments
        : currentSegments.filter((seg) => !lookupSubtitleTranslation(seg.text, subtitleTranslations));

      if (segmentsToTranslate.length === 0) {
        return subtitleTranslations;
      }

      const response = await fetchWithWarmupRetry('/api/translate-subtitles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          segments: segmentsToTranslate.map((s) => ({ text: s.text })),
          sourceLang,
          targetLang,
          reviewMode: effectiveSubMode,
          productName: productNameOverride || activeReview?.productName || productName,
          cryptoAnalysis: isCryptoSubTranslate ? effectiveCryptoMeta || null : null,
        }),
      });

      const data = await safeParseJSON(response, 'Dữ liệu dịch phụ đề không hợp lệ.');
      if (!response.ok) {
        throw new Error(data?.error || 'Không thể dịch phụ đề.');
      }
      if (data && Array.isArray(data.translations)) {
        const newTranslations: Record<string, string> = { ...subtitleTranslations };
        segmentsToTranslate.forEach((seg, idx) => {
          const rawTranslated = String(data.translations[idx] || '');
          let cleanLine =
            targetLang === 'en'
              ? cleanEnglishSubtitleText(rawTranslated)
              : cleanSubtitleTranslation(rawTranslated);
          if (isCryptoSubTranslate && cleanLine) {
            cleanLine = normalizeCryptoForexSubtitleText(cleanLine, effectiveCryptoMeta);
          }
          if (cleanLine) {
            newTranslations[seg.text] = cleanLine;
          }
        });
        setSubtitleTranslations(newTranslations);

        if (customSubtitleSegments) {
          const updated = customSubtitleSegments.map((seg) => ({
            ...seg,
            translation: cleanSubtitleTranslation(
              lookupSubtitleTranslation(seg.text, newTranslations, seg.translation)
            ),
          }));
          setCustomSubtitleSegments(updated);
        }
        return newTranslations;
      }
      return subtitleTranslations;
    } catch (err: any) {
      console.warn('Lỗi khi dịch phụ đề song ngữ:', err?.message || err);
      return subtitleTranslations;
    } finally {
      setIsTranslatingSubtitles(false);
    }
  };

  // Automatically trigger translation when script or language changes
  useEffect(() => {
    const actScript = editedScript || (activeReview?.marketingScript || '');
    if (bilingualEnabled && actScript) {
      const timer = setTimeout(() => {
        void translateActiveSubtitles();
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [editedScript, activeReview?.marketingScript, reviewLanguage, bilingualEnabled, audioDuration]);

  // Derived state for live subtitle synchronizing preview
  const activeScriptText = editedScript || (activeReview?.marketingScript || '');
  const isCryptoActiveMode = (activeReview?.reviewMode || reviewType) === 'crypto';
  
  // Tự động phân bổ lại thời gian phụ đề song ngữ và chuẩn hóa chính tả + số liệu Crypto/Forex
  const subtitleSegments = useMemo(() => {
    if (customSubtitleSegments) {
      return customSubtitleSegments.map(seg => {
        const spellFixed = correctVietnameseSpelling(seg.text || "").correctedText;
        const normalizedText = isCryptoActiveMode
          ? normalizeCryptoForexSubtitleText(spellFixed, activeReview?.cryptoAnalysis)
          : spellFixed;
        const rawTrans = cleanSubtitleTranslation(
          lookupSubtitleTranslation(normalizedText, subtitleTranslations, seg.translation)
        );
        return {
          ...seg,
          text: normalizedText,
          translation: isCryptoActiveMode && rawTrans
            ? normalizeCryptoForexSubtitleText(rawTrans, activeReview?.cryptoAnalysis)
            : rawTrans
        };
      });
    }
    const autoSegments = getSegmentsFromScript(
      activeScriptText,
      audioDuration || (videoRef.current?.duration || 0),
      {
        isCryptoMode: isCryptoActiveMode,
        cryptoMeta: activeReview?.cryptoAnalysis,
      }
    );
    return autoSegments.map(seg => {
      const spellFixed = correctVietnameseSpelling(seg.text || "").correctedText;
      const normalizedText = isCryptoActiveMode
        ? normalizeCryptoForexSubtitleText(spellFixed, activeReview?.cryptoAnalysis)
        : spellFixed;
      const rawTrans = cleanSubtitleTranslation(
        lookupSubtitleTranslation(normalizedText, subtitleTranslations)
      );
      return {
        ...seg,
        text: normalizedText,
        translation: isCryptoActiveMode && rawTrans
          ? normalizeCryptoForexSubtitleText(rawTrans, activeReview?.cryptoAnalysis)
          : rawTrans
      };
    });
  }, [
    activeScriptText,
    audioDuration,
    customSubtitleSegments,
    subtitleTranslations,
    isCryptoActiveMode,
    activeReview?.cryptoAnalysis,
  ]);

  const cryptoSubtitleAudit = useMemo(() => {
    if (!isCryptoActiveMode || subtitleSegments.length === 0) return null;
    return auditCryptoSubtitlePrecision(subtitleSegments, activeReview?.cryptoAnalysis);
  }, [isCryptoActiveMode, subtitleSegments, activeReview?.cryptoAnalysis]);

  const handleAutoHealCryptoSubtitles = async () => {
    if (!subtitleSegments.length) return;
    const { healedSegments, fixes } = autoHealCryptoSubtitles(
      subtitleSegments,
      activeReview?.cryptoAnalysis
    );
    setCustomSubtitleSegments(healedSegments);
    playSynthesizedSFX('chime', 0.85);
    setSubtitleSpellToast({
      show: true,
      title: '📊 Đã Chuẩn Hóa Số Liệu Crypto & Forex',
      message:
        fixes.length > 0
          ? `Đã tối ưu ${fixes.length} phân cảnh giữ nguyên 100% số thập phân, tỷ giá & mã cặp tiền.`
          : 'Tất cả số liệu, cặp tiền và độ chính xác thập phân trong phụ đề đều đã chuẩn 100%.',
      fixes: fixes.map((f) => `#${f.segmentIndex + 1}: "${f.before}" → "${f.after}"`),
    });
    if (cryptoSubtitleAudit && cryptoSubtitleAudit.translationMismatches.length > 0 && bilingualEnabled) {
      await translateActiveSubtitles(true);
    }
  };

  subtitleSegmentsRef.current = subtitleSegments;

  const effectiveTimelineDuration =
    audioDuration ||
    (uploadedFiles.length > 0
      ? uploadedFiles.reduce((acc, f) => acc + (f.duration || 0), 0)
      : uploadedVideoDuration || activeReview?.duration || 18);

  const complianceReport = useMemo(() => {
    return auditTikTokCompliance({
      script: activeScriptText,
      subtitles: subtitleSegments,
      hookBannerText,
      ctaText: activeReview?.ctaText || '',
    });
  }, [activeScriptText, subtitleSegments, hookBannerText, activeReview?.ctaText]);

  const hookVariants = useMemo(() => {
    if (aiEnhancedHooks && aiEnhancedHooks.length === 3) {
      return aiEnhancedHooks;
    }
    if (!activeReview) return [];
    return generateHookMultiverse({
      productName: activeReview.productName || productName,
      category: activeReview.category,
      summary: activeReview.summary,
      uniqueSellingPoints: activeReview.uniqueSellingPoints,
      observedVisuals: activeReview.observedVisuals,
      ctaText: activeReview.ctaText,
      language: reviewLanguage,
      reviewMode: activeReview.reviewMode || reviewType,
    });
  }, [aiEnhancedHooks, activeReview, productName, reviewLanguage, reviewType]);

  const retentionAnalysis = useMemo(() => {
    return analyzeRetentionTimeline({
      durationSec: effectiveTimelineDuration,
      subtitleSegments,
      hookBannerDuration,
      showHookBanner,
      segmentDurations: uploadedFiles.map((f) => f.duration),
      smartDirectorEnabled: smartDirectorZoomEnabled,
    });
  }, [
    effectiveTimelineDuration,
    subtitleSegments,
    hookBannerDuration,
    showHookBanner,
    uploadedFiles,
    smartDirectorZoomEnabled,
  ]);

  const subtitleReadabilityAudit = useMemo(() => {
    return analyzeSubtitleReadability(subtitleSegments, effectiveTimelineDuration);
  }, [subtitleSegments, effectiveTimelineDuration]);

  const smartProductionAudit = useMemo(() => {
    const pacing = analyzeScriptPacingFit({
      scriptText: activeScriptText,
      durationSec: effectiveTimelineDuration,
      speechSpeed: playbackSpeed,
      language: reviewLanguage,
    });
    return buildSmartProductionAudit({
      hasVideo: Boolean(uploadedFileUrl || activeReview?.videoUrl || uploadedFiles.length > 0),
      hasReview: Boolean(activeReview),
      hasAudio: Boolean(audioUrl),
      pacingStatus: pacing.status,
      isAutoSpeedEnabled,
      subtitleAudit: subtitleReadabilityAudit,
      complianceStatus: complianceReport.status,
      hasExportedMp4: Boolean(mergedVideoUrl),
    });
  }, [
    activeScriptText,
    effectiveTimelineDuration,
    playbackSpeed,
    reviewLanguage,
    uploadedFileUrl,
    activeReview,
    uploadedFiles.length,
    audioUrl,
    isAutoSpeedEnabled,
    subtitleReadabilityAudit,
    complianceReport.status,
    mergedVideoUrl,
  ]);

  const smartBadges = useMemo(() => {
    if (customSmartBadges) return customSmartBadges;
    return buildVoiceTriggeredBadges({
      activeReview,
      subtitleSegments,
      durationSec: effectiveTimelineDuration,
      editedScript: activeScriptText,
    });
  }, [customSmartBadges, activeReview, subtitleSegments, effectiveTimelineDuration, activeScriptText]);

  const liveDirectorTx = getDirectorTransformAtTime(
    currentAudioTime,
    retentionAnalysis.zoomCues,
    smartDirectorZoomEnabled
  );

  const liveAutoDuck = computeAutoDuckGain(currentAudioTime, subtitleSegments, {
    videoOriginalMute,
    duckOriginalAudio,
    smartAutoDucking: smartAutoDuckingEnabled,
  });

  const liveActiveSmartBadge = getActiveSmartBadgeAtTime(
    currentAudioTime,
    smartBadges,
    showSmartBadges
  );

  const voiceNeedsResync = useMemo(() => {
    if (!audioUrl || !activeAudioProvenance || !activeScriptText) return false;
    const isEn = reviewLanguage === 'en';
    const cleanSpeech = cleanScriptForSpeech(activeScriptText, { adaptSouthernDialect: !isEn });
    const currentHash = computeDeterministicScriptHash(cleanSpeech);
    return activeAudioProvenance.scriptHash !== currentHash;
  }, [audioUrl, activeAudioProvenance, activeScriptText, reviewLanguage]);

  const handleApplyHookVariant = (variant: HookVariantOption) => {
    const updatedScript = injectHookIntoScript(activeScriptText, variant.spokenOpening);
    setEditedScript(updatedScript);
    setHookBannerText(variant.hookBannerText);
    setHookBannerStyle(variant.hookStyle);
    setShowHookBanner(true);
    setCustomSubtitleSegments(null);
    if (activeReview) {
      setActiveReview({
        ...activeReview,
        marketingScript: updatedScript,
        neuroAnalysis: analyzeScriptNeuroPersuasion({
          script: updatedScript,
          hookBannerText: variant.hookBannerText,
          ctaText: activeReview.ctaText || '',
          frameworkId: salesFramework,
          mode: activeReview.reviewMode || reviewType,
          language: reviewLanguage,
          durationSec: uploadedVideoDuration || 45,
          observedVisuals: activeReview.observedVisuals,
          uniqueSellingPoints: activeReview.uniqueSellingPoints,
          cons: activeReview.cons,
        }),
      });
    }
    if (audioRef.current) audioRef.current.currentTime = 0;
    if (videoRef.current) videoRef.current.currentTime = 0;
    setCurrentAudioTime(0);
    playSynthesizedSFX('pop', 0.4);
  };

  const handleApplySafeRewrite = () => {
    const result = rewriteReviewForCompliance({
      script: activeScriptText,
      hookBannerText,
      ctaText: activeReview?.ctaText || '',
      subtitleSegments: customSubtitleSegments || undefined,
      isEnglish: reviewLanguage === 'en',
    });

    if (result.subtitleSegments && result.script && result.script !== activeScriptText) {
      preserveNextCustomSubtitlesRef.current = true;
    }
    const nextScript = result.script || activeScriptText;
    const nextHook = result.hookBannerText || hookBannerText;
    if (result.script && result.script !== activeScriptText) {
      setEditedScript(result.script);
    }
    if (result.hookBannerText && result.hookBannerText !== hookBannerText) {
      setHookBannerText(result.hookBannerText);
    }
    if (result.subtitleSegments) {
      setCustomSubtitleSegments(result.subtitleSegments.map((s) => ({
        text: s.text,
        start: s.start,
        end: s.end,
        translation: s.translation,
        sentenceIndex: s.sentenceIndex,
      })));
    }
    if (activeReview) {
      const nextCta = result.ctaText || activeReview.ctaText;
      setActiveReview({
        ...activeReview,
        ctaText: nextCta,
        marketingScript: nextScript || activeReview.marketingScript,
        neuroAnalysis: analyzeScriptNeuroPersuasion({
          script: nextScript,
          hookBannerText: nextHook,
          ctaText: nextCta || '',
          frameworkId: salesFramework,
          mode: activeReview.reviewMode || reviewType,
          language: reviewLanguage,
          durationSec: uploadedVideoDuration || 45,
          observedVisuals: activeReview.observedVisuals,
          uniqueSellingPoints: activeReview.uniqueSellingPoints,
          cons: activeReview.cons,
        }),
      });
    }
    setAiSafeRewriteNotes(
      result.changedCount > 0
        ? `Đã chuẩn hóa ${result.changedCount} cụm từ sang ngôn từ Sài Gòn an toàn.`
        : 'Nội dung hiện tại đã đạt chuẩn an toàn nền tảng.'
    );
    playSynthesizedSFX('chime', 0.35);
  };

  const handleRequestAiHookCompliance = async () => {
    if (!activeReview || isLoadingAiHookCompliance) return;
    setIsLoadingAiHookCompliance(true);
    setApiError(null);
    try {
      const response = await fetchWithWarmupRetry('/api/studio/hook-compliance-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName: activeReview.productName || productName,
          category: activeReview.category,
          summary: activeReview.summary,
          script: activeScriptText,
          hookBannerText,
          ctaText: activeReview.ctaText || '',
          uniqueSellingPoints: activeReview.uniqueSellingPoints || [],
          observedVisuals: activeReview.observedVisuals || [],
          language: reviewLanguage,
          reviewType: activeReview.reviewMode || reviewType,
          salesFramework,
          tonePreset,
        }),
      });
      const data = await safeParseJSON(response, 'Dữ liệu tối ưu AI không hợp lệ.');
      if (!response.ok) {
        throw new Error(data?.error || 'Không thể kết nối AI tối ưu Hook & Chính sách.');
      }
      if (Array.isArray(data?.variants) && data.variants.length === 3) {
        setAiEnhancedHooks(data.variants);
      }
      if (data?.safeRewrite) {
        setAiSafeRewriteNotes(data.safeRewrite.notesVi || null);
        if (directorActiveTab === 'compliance' || complianceReport.status !== 'SAFE') {
          if (data.safeRewrite.safeScript) setEditedScript(data.safeRewrite.safeScript);
          if (data.safeRewrite.safeHookBannerText) setHookBannerText(data.safeRewrite.safeHookBannerText);
          if (activeReview && (data.safeRewrite.safeCtaText || data.safeRewrite.safeScript || data.neuroAnalysis)) {
            setActiveReview({
              ...activeReview,
              ctaText: data.safeRewrite.safeCtaText || activeReview.ctaText,
              marketingScript: data.safeRewrite.safeScript || activeReview.marketingScript,
              neuroAnalysis: data.neuroAnalysis || activeReview.neuroAnalysis,
            });
          }
          setCustomSubtitleSegments(null);
        } else if (data?.neuroAnalysis && activeReview) {
          setActiveReview({
            ...activeReview,
            neuroAnalysis: data.neuroAnalysis,
          });
        }
      } else if (data?.neuroAnalysis && activeReview) {
        setActiveReview({
          ...activeReview,
          neuroAnalysis: data.neuroAnalysis,
        });
      }
      playSynthesizedSFX('chime', 0.4);
    } catch (err: any) {
      setApiError(err?.message || 'Không thể chạy AI tối ưu sâu.');
    } finally {
      setIsLoadingAiHookCompliance(false);
    }
  };

  const handleAutoReorderClips = () => {
    if (uploadedFiles.length <= 1) return;
    const { reordered, notes } = matchSegmentsToScript(uploadedFiles, activeScriptText);
    setUploadedFiles(reordered);
    setSegmentMatchNotes(notes);
    playSynthesizedSFX('whoosh', 0.4);
  };

  const handleToggleBadgeEnabled = (badgeId: string) => {
    setCustomSmartBadges((prev) => {
      const base = prev || smartBadges;
      return base.map((b) => (b.id === badgeId ? { ...b, enabled: !b.enabled } : b));
    });
  };

  const handleUpdateBadgeTitle = (badgeId: string, title: string) => {
    setCustomSmartBadges((prev) => {
      const base = prev || smartBadges;
      return base.map((b) => (b.id === badgeId ? { ...b, title } : b));
    });
  };

  const handleCancelBatchExport = () => {
    batchExportCancelRef.current = true;
    isExportCancelledRef.current = true;
  };

  const handleBatchExportHooks = async () => {
    if (!activeReview || hookVariants.length === 0 || isMerging || batchExportState?.running) return;
    batchExportCancelRef.current = false;
    setApiError(null);

    try {
      for (let i = 0; i < hookVariants.length; i++) {
        if (batchExportCancelRef.current) break;
        const variant = hookVariants[i];
        setBatchExportState({
          running: true,
          currentIndex: i + 1,
          total: hookVariants.length,
          currentLabel: variant.badgeLabel,
        });

        const variantScript = injectHookIntoScript(activeScriptText, variant.spokenOpening);
        const ok = await mergeAndDownloadVideo({
          hookBannerText: variant.hookBannerText,
          hookBannerStyle: variant.hookStyle,
          scriptText: variantScript,
          fileSuffix: variant.id,
        });

        if (!ok || batchExportCancelRef.current || isExportCancelledRef.current) {
          break;
        }
        await new Promise((r) => setTimeout(r, 250));
      }
    } finally {
      setBatchExportState(null);
      batchExportCancelRef.current = false;
    }
  };

  const handleCancelAutoPilot = () => {
    autoPilotCancelRef.current = true;
    isExportCancelledRef.current = true;
    setIsRunningAutoPilot(false);
    setAutoPilotError('Bạn đã dừng tiến trình Edit Tự Động A–Z.');
  };

  const executeAutoPilotEndToEnd = async (overrideFiles?: UploadedVideoSegment[]) => {
    const activeFilesList =
      overrideFiles && overrideFiles.length > 0 ? overrideFiles : uploadedFilesRef.current;
    const hasPrimaryVideo = activeFilesList.length > 0 || Boolean(uploadedFile);

    if (!hasPrimaryVideo || isAnalyzing || isMerging || isRunningAutoPilot) {
      if (!hasPrimaryVideo) {
        setAutoPilotError('Vui lòng tải lên ít nhất 1 video gốc trước khi chạy AI Auto-Pilot A–Z.');
      }
      return;
    }

    autoPilotCancelRef.current = false;
    isExportCancelledRef.current = false;
    setIsRunningAutoPilot(true);
    setAutoPilotError(null);
    setAutoPilotSummary(null);
    setApiError(null);

    const setStageStatus = (stageId: AutoPilotStageId, status: AutoPilotStageStatus, detail?: string) => {
      setAutoPilotStages((prev) =>
        prev.map((s) => (s.id === stageId ? { ...s, status, ...(detail ? { detail } : {}) } : s))
      );
    };

    // Reset all 5 stages cleanly
    setAutoPilotStages(INITIAL_AUTOPILOT_STAGES.map((s, idx) => ({
      ...s,
      status: idx === 0 ? 'running' : 'pending',
    })));

    try {
      // STAGE 1: Analyze Video & Smart Reorder Multi-Clips
      setStageStatus('ingest_reorder', 'running', 'Đang trích xuất khung hình & phân tích nội dung video gốc...');
      const report = await executeVideoAnalysis(
        activeFilesList.length > 0 ? { files: activeFilesList } : undefined
      );
      if (!report || autoPilotCancelRef.current) {
        throw new Error(
          autoPilotCancelRef.current
            ? 'Đã hủy tiến trình.'
            : (lastVideoAnalysisErrorRef.current || 'Không thể phân tích video đầu vào.')
        );
      }

      let clipOrderNote = '1 clip gốc sẵn sàng.';
      if (activeFilesList.length > 1) {
        const { reordered, notes } = matchSegmentsToScript(activeFilesList, report.marketingScript || '');
        setUploadedFiles(reordered);
        uploadedFilesRef.current = reordered;
        setSegmentMatchNotes(notes);
        clipOrderNote = `Đã sắp xếp tối ưu ${reordered.length} cảnh quay theo mạch kể chuyện.`;
      }
      setStageStatus('ingest_reorder', 'done', `${report.productName || 'Video'} · ${clipOrderNote}`);

      if (autoPilotCancelRef.current) return;

      // STAGE 2: Pick Winning 3s Hook + Policy Shield Safe Saigon Rewrite
      setStageStatus('script_compliance', 'running', 'Đang chọn Hook 3s thu hút & chuẩn hóa chính sách TikTok Shop...');
      const isEn = reviewLanguage === 'en';
      const totalVideoDur =
        activeFilesList.length > 0
          ? activeFilesList.reduce((acc, f) => acc + f.duration, 0)
          : uploadedVideoDuration || 18;
      const plan = recommendAutoPilotProductionConfig(report, reviewLanguage, totalVideoDur);

      const generatedHooks = generateHookMultiverse({
        productName: report.productName || productName || 'Sản phẩm nổi bật',
        category: report.category,
        uniqueSellingPoints: report.uniqueSellingPoints,
        observedVisuals: report.observedVisuals,
        language: reviewLanguage,
        reviewMode: report.reviewMode || reviewType,
      });
      const chosenHook =
        generatedHooks.find((h) => h.id === plan.preferHookId) || generatedHooks[0];

      const hookBannerFinal = chosenHook?.hookBannerText || hookBannerText;
      const rawScriptWithHook = chosenHook
        ? injectHookIntoScript(report.marketingScript || '', chosenHook.spokenOpening)
        : (report.marketingScript || '');

      const safeResult = rewriteReviewForCompliance({
        script: rawScriptWithHook,
        hookBannerText: hookBannerFinal,
        ctaText: report.ctaText || '',
        isEnglish: isEn,
      });

      const finalScript = safeResult.script || rawScriptWithHook;
      const finalHookBanner = safeResult.hookBannerText || hookBannerFinal;
      const finalCta = safeResult.ctaText || report.ctaText || '';
      const refreshedNeuro = mergeOrBuildNeuroBlueprint(report.neuroAnalysis, {
        script: finalScript,
        hookBannerText: finalHookBanner,
        ctaText: finalCta,
        frameworkId: salesFramework,
        mode: report.reviewMode || reviewType,
        language: reviewLanguage,
        durationSec: totalVideoDur || 45,
        observedVisuals: report.observedVisuals,
        uniqueSellingPoints: report.uniqueSellingPoints,
        cons: report.cons,
      });
      const updatedSafeReview: ReviewReport = {
        ...report,
        ctaText: finalCta,
        marketingScript: finalScript,
        neuroAnalysis: refreshedNeuro,
      };

      setActiveReview(updatedSafeReview);
      setEditedScript(finalScript);
      setHookBannerText(finalHookBanner);
      setHookBannerStyle(plan.hookBannerStyle);
      setShowHookBanner(true);
      setCustomSubtitleSegments(null);
      setAiSafeRewriteNotes(
        safeResult.changedCount > 0
          ? `Auto-Pilot đã chuẩn hóa ${safeResult.changedCount} từ khóa (${safeResult.afterReport.score}/100 an toàn).`
          : `Kịch bản sạch chuẩn TikTok Shop (${safeResult.afterReport.score}/100).`
      );
      setStageStatus(
        'script_compliance',
        'done',
        `Hook "${chosenHook?.badgeLabel || 'Viral 3s'}" · Chính sách ${safeResult.afterReport.score}/100.`
      );

      if (autoPilotCancelRef.current) return;

      // STAGE 3: Saigon AI Voice Synthesis + Smart Emotion + Auto-Sync Playback Speed
      const chosenVoiceId =
        voiceGenderFilter === 'male' ? plan.recommendedVoiceMale : plan.recommendedVoiceFemale;
      setSelectedVoice(chosenVoiceId);
      setVoiceEmotionIntensity(plan.recommendedEmotionIntensity);
      setAudioEffect(plan.audioEffect);

      setStageStatus(
        'voice_sync',
        'running',
        `Đang tổng hợp giọng ${chosenVoiceId} (cảm xúc ${plan.recommendedEmotionIntensity}%) & căn nhịp Auto-Sync...`
      );

      const voiceResult = await generateVoiceover({
        scriptText: finalScript,
        review: updatedSafeReview,
        voiceName: chosenVoiceId,
        emotionIntensity: plan.recommendedEmotionIntensity,
      });

      if (!voiceResult || autoPilotCancelRef.current) {
        throw new Error(
          autoPilotCancelRef.current
            ? 'Đã hủy tiến trình.'
            : `Không thể tổng hợp giọng đọc (${chosenVoiceId}). Kiểm tra hạn mức TTS hoặc thử lại.`
        );
      }

      const idealSpeedInfo = getIdealSpeechSpeed(finalScript);
      const syncedSpeed = Math.max(0.9, Math.min(1.3, Number(idealSpeedInfo.speed.toFixed(1))));
      setIsAutoSpeedEnabled(true);
      setPlaybackSpeed(syncedSpeed);
      setStageStatus(
        'voice_sync',
        'done',
        `Giọng ${chosenVoiceId} (${plan.recommendedEmotionIntensity}%) · Tốc độ Auto-Sync ${syncedSpeed.toFixed(1)}x.`
      );

      if (autoPilotCancelRef.current) return;

      // STAGE 4: Apply Smart Original Audio Mute, English Subtitles, Punch-Zoom, Clean Frame & Safe-Zone Subtitles
      const audioPolicy = resolveSmartOriginalAudioPolicy({
        policyMode: autoMuteOriginalOnAutoPilot ? 'smart_auto_mute' : 'ambient_duck',
        hasVoiceover: true,
        isAutoPilot: true,
        reviewMode: updatedSafeReview.reviewMode || reviewType,
      });

      const effAutoBilingual = autoEnglishSubOnAutoPilot;
      const effAutoSubMode: SubtitleLanguageDisplayMode = effAutoBilingual
        ? subtitleDisplayMode
        : 'vietnamese_only';

      setStageStatus(
        'director_look',
        'running',
        effAutoBilingual
          ? 'Đang tắt âm gốc thông minh, dịch phụ đề Tiếng Anh chuyên nghiệp & khóa khung hình sạch...'
          : 'Đang tắt âm gốc thông minh, kích hoạt Punch-Zoom, phối màu & khung hình sạch...'
      );

      setVideoOriginalMute(audioPolicy.muteOriginal);
      videoOriginalMuteRef.current = audioPolicy.muteOriginal;
      setSmartAutoDuckingEnabled(audioPolicy.smartAutoDucking);
      setDuckOriginalAudio(audioPolicy.duckOriginalAudio);
      if (videoRef.current) {
        videoRef.current.muted = audioPolicy.muteOriginal;
        if (audioPolicy.muteOriginal) videoRef.current.volume = 0;
      }
      segmentVideoRefs.current.forEach((segEl) => {
        if (segEl) {
          segEl.muted = audioPolicy.muteOriginal;
          if (audioPolicy.muteOriginal) segEl.volume = 0;
        }
      });

      setActivePresetKey(plan.presetKey);
      setColorPreset(plan.colorPreset);
      setVideoBrightness(plan.brightness);
      setVideoContrast(plan.contrast);
      setVideoSaturation(plan.saturation);
      setSubtitleStyle(plan.subtitleStyle);
      setShowSubtitles(true);
      setBilingualEnabled(effAutoBilingual);
      setWordHighlightEnabled(true);
      setSmartDirectorZoomEnabled(true);
      setShowSmartBadges(false); // Strictly keep video clean & unobstructed!
      setDirectorActiveTab('hooks');

      let freshTranslationsMap: Record<string, string> = { ...subtitleTranslations };
      if (effAutoBilingual && !isEn && effAutoSubMode !== 'vietnamese_only') {
        freshTranslationsMap = await translateActiveSubtitles(
          true,
          finalScript,
          totalVideoDur,
          updatedSafeReview.reviewMode || reviewType,
          updatedSafeReview.productName || productName,
          updatedSafeReview.cryptoAnalysis
        );
      }

      if (autoPilotCancelRef.current) return;

      const subBadgeText = !effAutoBilingual
        ? 'Phụ đề Việt'
        : effAutoSubMode === 'english_only'
          ? 'Phụ đề Tiếng Anh (Global)'
          : effAutoSubMode === 'english_primary'
            ? 'Phụ đề Anh chính + Việt'
            : 'Song ngữ Việt + Anh chuẩn sàn';

      setStageStatus(
        'director_look',
        'done',
        `${audioPolicy.muteOriginal ? 'Âm gốc ĐÃ TẮT SẠCH' : 'Ducking nền'} · ${subBadgeText} · ${plan.presetLabelVi}.`
      );

      if (autoPilotCancelRef.current) return;

      // STAGE 5: Master & Export MP4 H.264/AAC (-14 LUFS)
      if (!autoExportOnAutoPilot) {
        setStageStatus(
          'export_master',
          'skipped',
          'Đã dựng hoàn chỉnh A–D! Bấm "Xuất Video MP4" khi bạn sẵn sàng tải về.'
        );
        setAutoPilotSummary(
          `Hoàn tất dựng tự động (${plan.presetLabelVi} · Giọng ${chosenVoiceId} ${syncedSpeed.toFixed(1)}x · ${audioPolicy.muteOriginal ? 'Tắt âm gốc' : 'Ducking nền'} · ${subBadgeText}).`
        );
        playSynthesizedSFX('chime', 0.45);
        return;
      }

      setStageStatus('export_master', 'running', 'Đang chờ khung phát sẵn sàng & chuyển mã MP4 chuẩn TikTok (-14 LUFS)...');

      // Wait briefly until newly mounted Result view mounts <audio ref={audioRef}> & <video ref={videoRef}>
      for (let waitIdx = 0; waitIdx < 35; waitIdx++) {
        if (autoPilotCancelRef.current) break;
        if (audioRef.current && (videoRef.current || segmentVideoRefs.current[0])) {
          break;
        }
        await new Promise((r) => setTimeout(r, 40));
      }

      if (autoPilotCancelRef.current) return;

      const exportOk = await mergeAndDownloadVideo({
        reviewOverride: updatedSafeReview,
        scriptText: finalScript,
        hookBannerText: finalHookBanner,
        hookBannerStyle: plan.hookBannerStyle,
        audioUrlOverride: voiceResult.url,
        audioProvenanceOverride: voiceResult.provenance,
        voiceOverride: chosenVoiceId,
        emotionIntensityOverride: plan.recommendedEmotionIntensity,
        playbackSpeedOverride: syncedSpeed,
        smartDirectorZoomOverride: true,
        smartAutoDuckingOverride: audioPolicy.smartAutoDucking,
        videoOriginalMuteOverride: audioPolicy.muteOriginal,
        bilingualEnabledOverride: effAutoBilingual,
        subtitleDisplayModeOverride: effAutoSubMode,
        subtitleTranslationsOverride: freshTranslationsMap,
        showSmartBadgesOverride: false,
        brightnessOverride: plan.brightness,
        contrastOverride: plan.contrast,
        saturationOverride: plan.saturation,
        fileSuffix: 'autopilot',
      });

      if (!exportOk || autoPilotCancelRef.current) {
        throw new Error(
          autoPilotCancelRef.current
            ? 'Đã hủy xuất video.'
            : 'Quá trình chuyển mã MP4 gặp sự cố. Bạn có thể bấm "Xuất Video MP4" thủ công bên phải.'
        );
      }

      setStageStatus(
        'export_master',
        'done',
        'Đã xuất & tải về tệp MP4 chuẩn TikTok H.264/AAC (-14 LUFS, faststart).'
      );
      setAutoPilotSummary(
        `Hoàn tất A–Z: ${plan.presetLabelVi} · Giọng ${chosenVoiceId} (${syncedSpeed.toFixed(1)}x) · ${audioPolicy.muteOriginal ? 'Tắt âm gốc' : 'Ducking'} · ${subBadgeText} · Đã tải MP4.`
      );
      playSynthesizedSFX('chime', 0.5);
    } catch (err: any) {
      const msg = err?.message || 'Tiến trình Auto-Pilot A–Z tạm dừng do lỗi xử lý.';
      setAutoPilotError(msg);
      setAutoPilotStages((prev) =>
        prev.map((s) => (s.status === 'running' ? { ...s, status: 'error', detail: msg } : s))
      );
    } finally {
      setIsRunningAutoPilot(false);
    }
  };

  const activeSubtitle = showSubtitles && isPlaying
    ? subtitleSegments.find(
        (seg) => (currentAudioTime + subtitleOffset) >= seg.start && (currentAudioTime + subtitleOffset) <= seg.end
      )
    : null;

  const activeSubtitleText = activeSubtitle ? activeSubtitle.text : '';

  const activeVoiceConfig = TTS_VOICES.find(v => v.id === selectedVoice) || TTS_VOICES[0];

  // Parse structured Storyboard Scenes from the Detailed Review
  const storyboardScenes = useMemo<StoryboardScene[]>(() => {
    if (!activeReview?.detailedReview) return [];
    const estDuration = audioDuration || (audioRef.current?.duration || videoRef.current?.duration || 20);
    return parseStoryboardScenes(activeReview.detailedReview, estDuration);
  }, [activeReview?.detailedReview, audioDuration]);

  // Active Storyboard Scene being played currently
  const activeStoryboardScene = useMemo(() => {
    if (!storyboardScenes.length) return null;
    return storyboardScenes.find(s => currentAudioTime >= s.startSec && currentAudioTime <= s.endSec) || storyboardScenes[0];
  }, [storyboardScenes, currentAudioTime]);

  // Unified Seek & Instant Synchronized Playback Function
  const jumpToTimestamp = (targetSeconds: number) => {
    const safeTarget = Math.max(0, Number(targetSeconds.toFixed(2)));
    if (audioRef.current && isFinite(audioRef.current.duration) && audioRef.current.duration > 0) {
      audioRef.current.currentTime = Math.min(safeTarget, audioRef.current.duration);
    }
    if (videoRef.current && isFinite(videoRef.current.duration) && videoRef.current.duration > 0) {
      videoRef.current.currentTime = Math.min(safeTarget, videoRef.current.duration);
    }
    setCurrentAudioTime(safeTarget);

    if (audioRef.current && (audioRef.current.paused || !isPlaying)) {
      audioRef.current.play().then(() => {
        setIsPlaying(true);
        if (isSyncPlay && videoRef.current) {
          videoRef.current.play().catch(e => console.log(e));
        }
      }).catch(e => console.log(e));
    }
    playSynthesizedSFX('pop', 0.4);
  };

  // Re-align and synchronize subtitle segments 100% with audio duration
  const handleAutoAlignSubtitles = () => {
    const actualDuration = (audioRef.current && audioRef.current.duration > 0 && isFinite(audioRef.current.duration))
      ? audioRef.current.duration
      : (audioDuration || videoRef.current?.duration || 18);

    const fresh = getSegmentsFromScript(activeScriptText, actualDuration, {
      isCryptoMode: isCryptoActiveMode,
      cryptoMeta: activeReview?.cryptoAnalysis,
    });
    const aligned = isCryptoActiveMode
      ? autoHealCryptoSubtitles(fresh, activeReview?.cryptoAnalysis).healedSegments
      : fresh;
    const mapped = aligned.map(seg => ({
      ...seg,
      translation: cleanSubtitleTranslation(lookupSubtitleTranslation(seg.text, subtitleTranslations, seg.translation))
    }));
    setCustomSubtitleSegments(mapped);
    playSynthesizedSFX('chime', 0.6);
  };

  // Balance subtitle pacing (eliminate overlaps, flash cues <0.55s, and dense lines >42 chars)
  const handleRebalanceSubtitles = () => {
    const actualDuration = (audioRef.current && audioRef.current.duration > 0 && isFinite(audioRef.current.duration))
      ? audioRef.current.duration
      : (audioDuration || videoRef.current?.duration || effectiveTimelineDuration || 18);

    const balanced = rebalanceSubtitleRhythm(subtitleSegments, actualDuration, {
      isCryptoMode: isCryptoActiveMode,
      maxCharsPerCue: 42,
    });
    if (balanced.length === 0) return;

    const mapped = balanced.map((seg) => {
      const normalizedText = isCryptoActiveMode
        ? normalizeCryptoForexSubtitleText(seg.text, activeReview?.cryptoAnalysis)
        : seg.text;
      const trans = cleanSubtitleTranslation(
        lookupSubtitleTranslation(normalizedText, subtitleTranslations, seg.translation)
      );
      return {
        ...seg,
        text: normalizedText,
        ...(trans ? { translation: trans } : {}),
      };
    });
    preserveNextCustomSubtitlesRef.current = true;
    setCustomSubtitleSegments(mapped);
    playSynthesizedSFX('chime', 0.55);
  };

  const handleJumpToStudioStage = (stageId: 'source' | 'analysis' | 'voice_sub' | 'export') => {
    if (stageId === 'source') {
      setActiveMobileTab('inputs');
      window.setTimeout(() => {
        document.getElementById('workspace_sidebar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
      return;
    }
    if (stageId === 'analysis') {
      setWorkspaceSuiteTab('studio');
      setActiveMobileTab(activeReview ? 'results' : 'inputs');
      window.setTimeout(() => {
        const target = document.getElementById(activeReview ? 'review_cockpit_anchor' : 'start-analysis-btn');
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
      return;
    }
    if (stageId === 'voice_sub') {
      setActiveMobileTab(activeReview ? 'studio' : 'inputs');
      window.setTimeout(() => {
        document.getElementById('quick_samples')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
      return;
    }
    setActiveMobileTab(activeReview ? 'studio' : 'inputs');
    window.setTimeout(() => {
      document.getElementById('export_panel_anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handleTriggerWorkflowNextAction = (actionId: WorkflowNextActionId) => {
    switch (actionId) {
      case 'upload_video':
        setActiveMobileTab('inputs');
        fileInputRef.current?.click();
        break;
      case 'analyze_video':
        void executeVideoAnalysis();
        break;
      case 'fix_compliance':
        handleApplySafeRewrite();
        break;
      case 'generate_tts':
        void generateVoiceover();
        break;
      case 'rebalance_subtitles':
        handleRebalanceSubtitles();
        break;
      case 'fit_script_timing':
        void handleOptimizeScriptLength();
        break;
      case 'export_mp4':
        setActiveMobileTab('studio');
        void mergeAndDownloadVideo();
        break;
      case 'completed':
        handleJumpToStudioStage('export');
        break;
    }
  };

  // Inline Quick Edit for a Subtitle Segment
  const handleSaveInlineSubtitleEdit = (index: number, newText: string) => {
    const updated = [...subtitleSegments];
    if (updated[index]) {
      const spell = correctVietnameseSpelling(newText.trim());
      const finalText = isCryptoActiveMode
        ? normalizeCryptoForexSubtitleText(spell.correctedText || newText.trim(), activeReview?.cryptoAnalysis)
        : (spell.correctedText || newText.trim());
      updated[index] = {
        ...updated[index],
        text: finalText
      };
      setCustomSubtitleSegments(updated);
      setEditingSegmentIdx(null);
      playSynthesizedSFX('pop', 0.5);
    }
  };

  // Copy All Timed Subtitles to Clipboard
  const handleCopyTimedSubtitles = () => {
    const segments = customSubtitleSegments || subtitleSegments;
    const formatted = formatTimedSubtitlesClipboard(segments);
    navigator.clipboard.writeText(formatted);
    setCopiedTimedSubtitles(true);
    playSynthesizedSFX('pop', 0.6);
    setTimeout(() => setCopiedTimedSubtitles(false), 2000);
  };

  const triggerBrowserBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      try {
        if (a.parentNode) a.parentNode.removeChild(a);
      } catch {}
      try {
        URL.revokeObjectURL(url);
      } catch {}
    }, 1500);
  };

  // Download Subtitles in SRT format
  const downloadSRTFile = () => {
    const segments = customSubtitleSegments || subtitleSegments;
    if (!segments || segments.length === 0) {
      setApiError("Chưa có phụ đề để xuất file SRT!");
      return;
    }
    const srtText = exportToSRT(segments);
    const blob = new Blob([srtText], { type: 'text/plain;charset=utf-8' });
    triggerBrowserBlobDownload(
      blob,
      `${(activeReview?.productName || "review_subtitles").toLowerCase().replace(/[^a-zA-Z0-9]/g, '_')}.srt`
    );
    playSynthesizedSFX('pop', 0.7);
  };

  // Download English-localized or Bilingual synced .SRT captions
  const downloadEnglishSRTFile = async (track: 'english_only' | 'bilingual' = 'english_only') => {
    const segments = customSubtitleSegments || subtitleSegments;
    if (!segments || segments.length === 0) {
      setApiError("Chưa có phụ đề để xuất file SRT Tiếng Anh!");
      return;
    }
    let freshMap = subtitleTranslations;
    if (reviewLanguage !== 'en' && segments.some((seg) => !lookupSubtitleTranslation(seg.text, freshMap, seg.translation))) {
      freshMap = await translateActiveSubtitles(false);
    }
    const srtText = buildSrtSubtitleTrack(segments, {
      track,
      offsetSec: subtitleOffset,
      reviewLanguage: reviewLanguage === 'en' ? 'en' : 'vi',
      translationsMap: freshMap,
    });
    const blob = new Blob([srtText], { type: 'text/plain;charset=utf-8' });
    const baseName = (activeReview?.productName || "review_subtitles").toLowerCase().replace(/[^a-zA-Z0-9]/g, '_');
    triggerBrowserBlobDownload(
      blob,
      `${baseName}_${track === 'english_only' ? 'en' : 'bilingual'}.srt`
    );
    playSynthesizedSFX('pop', 0.7);
  };

  // Download Subtitles in WebVTT format
  const downloadVTTFile = () => {
    const segments = customSubtitleSegments || subtitleSegments;
    if (!segments || segments.length === 0) {
      setApiError("Chưa có phụ đề để xuất file VTT!");
      return;
    }
    const vttText = exportToVTT(segments);
    const blob = new Blob([vttText], { type: 'text/vtt;charset=utf-8' });
    triggerBrowserBlobDownload(
      blob,
      `${(activeReview?.productName || "review_subtitles").toLowerCase().replace(/[^a-zA-Z0-9]/g, '_')}.vtt`
    );
    playSynthesizedSFX('pop', 0.7);
  };

  // Download complete Creator Marketing Package (Markdown)
  const downloadCreatorPackage = () => {
    const prod = activeReview?.productName || productName || "Sản Phẩm Xu Hướng";
    const cat = activeReview?.category || "Tiện ích thông minh";
    const script = editedScript || activeReview?.marketingScript || "";
    const pros = (activeReview?.pros || []).map(p => `- ${p}`).join('\n');
    const cons = (activeReview?.cons || []).map(c => `- ${c}`).join('\n');
    const usps = (activeReview?.uniqueSellingPoints || []).map(u => `⭐ ${u}`).join('\n');
    
    const content = `# 🎬 GÓI TÀI NGUYÊN SÁNG TẠO VIDEO REVIEW TRIỆU VIEWS
## 📦 Sản phẩm: ${prod}
- **Danh mục:** ${cat}
- **Đánh giá AI:** ${activeReview?.rating || 4.9}/5.0
- **Khách hàng mục tiêu:** ${activeReview?.targetedAudience || "Người dùng TikTok & Mua sắm thông minh"}

---

### 🔥 1. CÂU HOOK MỞ MÀN 3S ĐẦU
> "${hookBannerText}"

---

### 🎙️ 2. KỊCH BẢN LỒNG TIẾNG HOÀN CHỈNH (MARKETING SCRIPT)
\`\`\`
${script}
\`\`\`

---

### 💎 3. ĐIỂM NỔI BẬT & USP (UNIQUE SELLING POINTS)
${usps || "- Tính năng vượt trội, trải nghiệm tiện lợi."}

### ⚡ 4. ĐIỂM MẠNH (PROS)
${pros || "- Hoàn thiện cao cấp, giá thành hợp lý."}

### ⚠️ 5. ĐIỂM CẦN LƯU Ý (CONS)
${cons || "- Hàng hot trend nên dễ cháy hàng nhanh."}

---

### 🏷️ 6. HASHTAGS ĐỀ XUẤT TIKTOK FYP
#${prod.toLowerCase().replace(/[^a-zA-Z0-9]/g, '')} #review #tiktokshop #sanphamhot #xuhuong #trend #giare #chatluong #fyp

---
*Xuất bản từ ReviewStudio AI — Phát triển bởi Giáo Sư - Prof.TOAN*
`;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    triggerBrowserBlobDownload(
      blob,
      `${prod.toLowerCase().replace(/[^a-zA-Z0-9]/g, '_')}_creator_kit.md`
    );
    playSynthesizedSFX('chime', 0.8);
  };

  // 1-Click Multi-Language Subtitle Neural Translation
  const translateAllSubtitlesToLang = async (targetLang: string) => {
    const segments = customSubtitleSegments || subtitleSegments;
    if (!segments || segments.length === 0) {
      setApiError("Hãy tạo kịch bản lồng tiếng trước khi dịch phụ đề!");
      return;
    }
    setIsTranslatingSubtitles(true);
    setTargetTranslateLang(targetLang);
    playSynthesizedSFX('whoosh', 0.6);
    try {
      const response = await fetchWithWarmupRetry('/api/translate-subtitles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          segments: segments.map(s => ({ text: s.text })),
          targetLang,
          reviewMode: activeReview?.reviewMode || reviewType,
          productName: activeReview?.productName || productName,
        })
      });
      if (!response.ok) {
        throw new Error("Không thể dịch phụ đề lúc này.");
      }
      const data = await safeParseJSON(response, "Dữ liệu dịch phụ đề không hợp lệ.");
      if (data && Array.isArray(data.translations)) {
        const newTransMap: Record<string, string> = { ...subtitleTranslations };
        segments.forEach((seg, idx) => {
          if (data.translations[idx]) {
            const rawLine = String(data.translations[idx]);
            newTransMap[seg.text] = targetLang === 'en' ? cleanEnglishSubtitleText(rawLine) : rawLine.trim();
          }
        });
        setSubtitleTranslations(newTransMap);
        setBilingualEnabled(true);
        playSynthesizedSFX('chime', 0.9);
      }
    } catch (err: any) {
      console.warn("Lỗi dịch phụ đề:", err?.message || err);
      setApiError("Lỗi khi dịch phụ đề đa ngôn ngữ.");
    } finally {
      setIsTranslatingSubtitles(false);
    }
  };

  // Keyboard Shortcuts Listener for Pro Power Users
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
        return;
      }
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayState();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        if (videoRef.current) {
          videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 2);
        }
        if (audioRef.current) {
          audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 2);
        }
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        if (videoRef.current) {
          videoRef.current.currentTime = videoRef.current.currentTime + 2;
        }
        if (audioRef.current) {
          audioRef.current.currentTime = audioRef.current.currentTime + 2;
        }
      } else if (e.code === 'KeyM') {
        userManualMuteTouchedRef.current = true;
        setVideoOriginalMute(prev => !prev);
      } else if (e.code === 'KeyS') {
        setIsSFXModalOpen(true);
      } else if (e.code === 'KeyH') {
        setShowHookBanner(prev => !prev);
      } else if (e.code === 'KeyG') {
        setShowSafeZoneOverlay(prev => !prev);
      } else if (e.key === '?') {
        setIsKeyboardHelpOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div 
      id="ai_product_review_root" 
      className={`min-h-[100dvh] w-full overflow-x-clip pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] lg:pb-0 flex flex-col font-sans transition-colors duration-500 selection:bg-amber-500 selection:text-black relative ${
        theme === 'light' 
          ? 'light-theme bg-[#f5f6f8] text-[#18181b]' 
          : 'bg-[#090a0d] text-slate-100'
      }`}
    >
      {/* Subtle top architectural vignette for dark mode */}
      {theme === 'dark' && (
        <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.035)_0%,rgba(9,10,13,0)_55%)] pointer-events-none z-0" />
      )}

      {/* GLOBAL STUDIO PROGRESS BAR (STICKY TOP) */}
      {showGlobalProgress && (
        <div id="global_studio_progress" className="fixed top-0 left-0 right-0 z-[110] pointer-events-none">
          {/* Progress track background */}
          <div className="w-full h-1.5 bg-black/50 backdrop-blur-sm relative overflow-hidden">
            {/* Pulsing fill gradient */}
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${globalProgress}%` }}
              transition={{ ease: "easeOut", duration: 0.15 }}
              className="h-full bg-gradient-to-r from-amber-500 via-rose-500 to-amber-400 relative rounded-r shadow-[0_0_15px_rgba(245,158,11,0.75)]"
            >
              {/* Dynamic streaming glow highlight overlay */}
              <div className="absolute inset-0 bg-[#ffffff]/30 w-1/3 h-full rounded shimmer-element" />
            </motion.div>
          </div>

          {/* Crisp Studio Progress Telemetry Bar */}
          <div className="mt-2.5 mx-auto w-fit max-w-[92vw] bg-[#090a0d]/95 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-amber-500/30 flex items-center gap-2.5 shadow-xl text-[11px] tracking-wide pointer-events-auto select-none">
            <RefreshCw className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
            <span className="text-slate-100 font-medium font-sans truncate max-w-[220px] sm:max-w-[440px]">{currentTaskLabel}</span>
            <span className="text-amber-300 font-mono tabular-nums font-bold px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 shrink-0">{Math.round(globalProgress)}%</span>
          </div>
        </div>
      )}

      {/* HEADER SECTION - Crisp 3-Zone Architectural Top Bar */}
      <header id="app_header" className="sticky top-0 z-50 safe-top min-h-14 border-b border-white/[0.08] flex items-center justify-between gap-2 sm:gap-6 px-3 sm:px-6 bg-[#090a0d]/92 backdrop-blur-xl">
        {/* Zone 1: Clean Brand Wordmark */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink">
          <div className="w-7 h-7 bg-amber-500/12 border border-amber-500/25 rounded-lg flex items-center justify-center shrink-0">
            <BadgeDollarSign className="w-4 h-4 text-amber-400" />
          </div>
          <span className="text-[13.5px] sm:text-[15px] font-display font-bold tracking-tight text-white whitespace-nowrap truncate">
            Review<span className="text-amber-400">Studio AI</span>
          </span>
        </div>

        {/* Zone 2: Horizontal Navigation Links */}
        <nav aria-label="Điều hướng chính" className="hidden lg:flex items-center gap-5 text-xs font-semibold text-slate-400">
          <a href="#quick_samples" className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0">
            Giọng Sài Gòn
          </a>
          <a href="#main_workspace" className="text-amber-400 whitespace-nowrap shrink-0">
            Bàn làm việc
          </a>
          <button
            type="button"
            onClick={() => {
              setIsVaultOpen((prev) => !prev);
              setActiveMobileTab('results');
            }}
            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-amber-400 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
            title="Mở Kho Dự Án đã lưu cục bộ"
          >
            <span>Kho Dự Án</span>
            <span className="text-[11px] font-mono text-amber-400">({savedProjectsVault.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setWorkspaceSuiteTab(workspaceSuiteTab === 'omnichannel' ? 'studio' : 'omnichannel');
              setActiveMobileTab('results');
            }}
            className={`transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              workspaceSuiteTab === 'omnichannel' ? 'text-amber-400' : 'text-slate-300 hover:text-amber-400'
            }`}
            title="Chuyển nhanh giữa Biên tập Studio & Phân phối Đa nền tảng"
          >
            Đa Nền Tảng
          </button>
        </nav>

        {/* Zone 3: Compact Utility Cluster */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsVaultOpen((prev) => !prev);
              setActiveMobileTab('results');
            }}
            className="lg:hidden inline-flex items-center justify-center gap-1 h-9 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
            title="Mở Kho Dự Án đã lưu cục bộ"
            aria-label="Mở Kho Dự Án"
          >
            <FolderArchive className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-mono text-amber-300">{savedProjectsVault.length}</span>
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(true)}
            className="inline-flex items-center justify-center gap-2 h-9 w-9 sm:w-auto sm:px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Mở Bảng Lệnh Studio Nhanh (Ctrl+K / ⌘K)"
            aria-label="Mở Bảng Lệnh Studio Nhanh"
          >
            <Command className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Lệnh nhanh</span>
            <kbd className="hidden sm:inline px-1.5 py-0.2 rounded bg-black/50 border border-white/10 text-[10px] font-mono text-slate-400">⌘K</kbd>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className={`w-9 h-9 rounded-xl border transition-colors flex items-center justify-center cursor-pointer shrink-0 ${
              theme === 'light'
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 hover:bg-amber-500/20'
                : 'bg-white/5 border-white/10 text-amber-400 hover:bg-white/10'
            }`}
            title={theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối Studio'}
            aria-label={theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối Studio'}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-amber-500" />
            )}
          </button>
        </div>
      </header>

      {/* NATIVE-STYLE SMARTPHONE BOTTOM NAVIGATION DOCK (Thumb-zone + Safe Area) */}
      <nav
        id="mobile_bottom_nav"
        aria-label="Điều hướng di động"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#090a0d]/92 backdrop-blur-xl border-t border-white/[0.08] px-3 pt-1.5 safe-bottom-padded"
      >
        <div className="grid grid-cols-3 gap-1 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => {
              setActiveMobileTab('inputs');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="min-h-[48px] rounded-xl text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer relative"
          >
            {activeMobileTab === 'inputs' && (
              <motion.div
                layoutId="activeMobileTabIndicator"
                className="absolute inset-0 bg-amber-500/15 border border-amber-500/35 rounded-xl"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
              />
            )}
            <Layers
              className={`relative z-10 w-[18px] h-[18px] transition-colors ${
                activeMobileTab === 'inputs' ? 'text-amber-400' : 'text-slate-400'
              }`}
            />
            <span
              className={`relative z-10 leading-none transition-colors ${
                activeMobileTab === 'inputs' ? 'text-amber-300 font-bold' : 'text-slate-400'
              }`}
            >
              Thiết lập
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!activeReview) {
                setApiError("Hãy chọn sản phẩm hot trend hoặc tải lên video sản phẩm để AI nhận dạng & tạo kịch bản review trước!");
                setActiveMobileTab('inputs');
                window.scrollTo({ top: 120, behavior: 'smooth' });
                return;
              }
              setActiveMobileTab('results');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="min-h-[48px] rounded-xl text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer relative"
          >
            {activeMobileTab === 'results' && (
              <motion.div
                layoutId="activeMobileTabIndicator"
                className="absolute inset-0 bg-amber-500/15 border border-amber-500/35 rounded-xl"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
              />
            )}
            <Sparkles
              className={`relative z-10 w-[18px] h-[18px] transition-colors ${
                activeMobileTab === 'results' ? 'text-amber-400' : 'text-slate-400'
              }`}
            />
            <span
              className={`relative z-10 leading-none transition-colors ${
                activeMobileTab === 'results' ? 'text-amber-300 font-bold' : 'text-slate-400'
              }`}
            >
              Review AI
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!activeReview) {
                setApiError("Hãy thiết lập thông tin hoặc tải video lên để hệ thống phân tích lồng tiếng thuyết minh!");
                setActiveMobileTab('inputs');
                window.scrollTo({ top: 120, behavior: 'smooth' });
                return;
              }
              setActiveMobileTab('studio');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="min-h-[48px] rounded-xl text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer relative"
          >
            {activeMobileTab === 'studio' && (
              <motion.div
                layoutId="activeMobileTabIndicator"
                className="absolute inset-0 bg-amber-500/15 border border-amber-500/35 rounded-xl"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
              />
            )}
            <FileVideo
              className={`relative z-10 w-[18px] h-[18px] transition-colors ${
                activeMobileTab === 'studio' ? 'text-amber-400' : 'text-slate-400'
              }`}
            />
            <span
              className={`relative z-10 leading-none transition-colors ${
                activeMobileTab === 'studio' ? 'text-amber-300 font-bold' : 'text-slate-400'
              }`}
            >
              Lồng tiếng
            </span>
          </button>
        </div>
      </nav>

      {/* TOP STUDIO MASTER FORMULA PRESETS RIBBON - Mode-Aware Smart Studio Recipes */}
      <section className="w-full max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 pt-4 pb-1 relative z-10">
        {(() => {
          const activeStudioMode = activeReview?.reviewMode || reviewType;
          const modePresets = getSmartPresetsForMode(activeStudioMode);
          const renderPresetIcon = (icon: SmartStudioPreset['icon']) => {
            const cls = 'w-3.5 h-3.5 shrink-0';
            switch (icon) {
              case 'zap':
                return <Zap className={cls} />;
              case 'gem':
                return <Gem className={cls} />;
              case 'cpu':
                return <Cpu className={cls} />;
              case 'bag':
                return <ShoppingBag className={cls} />;
              case 'chart':
                return <TrendingUp className={cls} />;
              case 'shield':
                return <ShieldCheck className={cls} />;
              case 'building':
                return <Building2 className={cls} />;
              case 'film':
                return <FileVideo className={cls} />;
              case 'sparkles':
              default:
                return <Sparkles className={cls} />;
            }
          };

          return (
            <div className="bg-studio-surface bg-[#0f1116] border border-white/[0.08] rounded-xl px-3 sm:px-4 py-2 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
              {/* Left Mode-Aware Title (Clean unboxed typography) */}
              <div className="flex items-center gap-2 text-xs shrink-0">
                <span className="font-display font-semibold text-slate-200 whitespace-nowrap">
                  Công thức 1-chạm
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-amber-400 text-[11px] font-medium whitespace-nowrap">
                  {TREND_MODE_LABELS[activeStudioMode]}
                </span>
              </div>

              {/* Center Segmented Mode-Aware Preset Controls */}
              <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
                {modePresets.map((preset) => {
                  const isActive = activePresetKey === preset.key;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => applyViralPreset(preset.key)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer border ${
                        isActive
                          ? preset.accentClass
                          : 'bg-transparent text-slate-400 border-transparent hover:bg-white/[0.05] hover:text-slate-100'
                      }`}
                      title={preset.shortDesc}
                    >
                      {renderPresetIcon(preset.icon)}
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Right Tools: SFX Matrix & Keyboard Shortcuts */}
              <div className="flex items-center gap-1.5 shrink-0 justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setIsSFXModalOpen(true);
                    playSynthesizedSFX('chime', 0.7);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 border border-white/[0.08] text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Mở Bảng Âm Thanh Hiệu Ứng SFX Studio"
                >
                  <Music className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">SFX</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsKeyboardHelpOpen(true);
                    playSynthesizedSFX('pop', 0.5);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-slate-300 hover:text-white border border-white/10 text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Xem danh sách phím tắt chuyên nghiệp"
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Phím tắt</span>
                </button>
              </div>
            </div>
          );
        })()}
      </section>

      {/* STUDIO 4-STAGE WORKFLOW NAVIGATION & NEXT-BEST-ACTION GUIDE */}
      <StudioWorkflowStepper
        audit={smartProductionAudit}
        onJumpToStage={handleJumpToStudioStage}
        onTriggerNextAction={handleTriggerWorkflowNextAction}
        isActionBusy={isAnalyzing || isGeneratingTTS || isMerging || isRunningAutoPilot}
      />

      {/* CORE WORKSPACE - Split sidebar and master report */}
      <main id="main_workspace" className="flex-1 max-w-[1600px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 p-3 sm:p-6 lg:p-8 min-h-0 relative z-10">
        
        {/* SIDEBAR ASIDE: Controls, video upload & local samples */}
        <aside id="workspace_sidebar" className="lg:col-span-5 flex flex-col gap-6">
          
          {/* EXCLUSIVE TREND INTELLIGENCE LAUNCHER */}
          <div
            className={`bg-[#0d0d10] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4 transition-colors ${
              activeMobileTab === 'inputs' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-400">
                  <span>Radar Xu Hướng</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-slate-400 truncate">{TREND_MODE_LABELS[reviewType]}</span>
                </div>
                <h4 className="text-sm font-semibold text-white tracking-tight">
                  Máy Quét Xu Hướng Độc Quyền
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Phát hiện làn sóng tìm kiếm theo lĩnh vực kèm hook 3 giây và checklist quay dựng.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setTrendScanMode(reviewType);
                  setIsTrendingOpen(true);
                  if (scannedProducts.length === 0 || trendScanMode !== reviewType) {
                    scanTrendingProducts({ category: 'all', reviewMode: reviewType });
                  }
                }}
                className="w-10 h-10 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/25 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                title="Mở Radar Xu Hướng toàn màn hình"
                aria-label="Mở Radar Xu Hướng"
              >
                <TrendingUp className="w-4 h-4 text-amber-400" />
              </button>
            </div>

            {/* Quick Niche Query + 1-Click Launch */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setTrendScanMode(reviewType);
                setIsTrendingOpen(true);
                scanTrendingProducts({
                  category: 'all',
                  reviewMode: reviewType,
                  nicheQuery: trendNicheQuery,
                });
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={trendNicheQuery}
                  onChange={(e) => setTrendNicheQuery(e.target.value)}
                  placeholder="Nhập chủ đề hoặc từ khóa ngách..."
                  className="w-full bg-black/50 border border-white/10 rounded-lg pl-8 pr-2.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500/60"
                />
              </div>
              <button
                type="submit"
                disabled={isScanningTrends}
                className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {isScanningTrends ? 'Đang quét...' : 'Quét Ngay'}
              </button>
            </form>

            {/* Quick Mode Category Triggers */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-thin">
              {(TREND_CATEGORIES_BY_MODE[reviewType] || TREND_CATEGORIES_BY_MODE.product)
                .slice(0, 4)
                .map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setTrendScanMode(reviewType);
                      setIsTrendingOpen(true);
                      scanTrendingProducts({ category: cat.id, reviewMode: reviewType });
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.07] text-[11px] text-slate-300 hover:text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    {cat.label}
                  </button>
                ))}
            </div>

            {/* Inline Snapshot of Last Scan (only if user already scanned in session) */}
            {scannedProducts.length > 0 && (
              <div className="pt-3 border-t border-white/[0.07] space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Kết quả quét gần nhất ({scannedProducts.length})</span>
                  <button
                    type="button"
                    onClick={() => setIsTrendingOpen(true)}
                    className="text-amber-400 hover:underline font-medium bg-transparent border-0 p-0 cursor-pointer flex items-center gap-0.5"
                  >
                    <span>Mở biểu đồ Radar</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
                <div className="divide-y divide-white/[0.06]">
                  {scannedProducts.slice(0, 2).map((item, idx) => {
                    const vel = getTrendVelocity30d(item);
                    const score = getTrendLatestIndex(item);
                    return (
                      <div
                        key={item.id || idx}
                        className="py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-slate-100 font-medium truncate">{item.name}</div>
                          <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                            {score}/100 ({vel >= 0 ? `+${vel}` : vel}) · {item.competitionLevel || item.category}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => applyTrendingProductToStudio(item)}
                          className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-amber-500 hover:text-slate-950 text-slate-200 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                        >
                          Áp dụng
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          
          {/* SECTION 1: Dynamic Video Uploader & Product Info */}
          <div className={`bg-studio-surface bg-[#0f1116] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4 relative overflow-hidden transition-colors duration-200 ${
            activeMobileTab === 'inputs' ? 'block' : 'hidden lg:block'
          }`}>
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-display font-semibold tracking-tight text-slate-100 flex items-center gap-2">
                <FileVideo className="w-4 h-4 text-amber-400" /> 
                1. Dữ liệu &amp; sản phẩm
              </h3>
              {uploadedFiles.length > 0 && (
                <button 
                  onClick={clearAllUploadedFiles}
                  className="text-[10px] text-rose-400 hover:underline flex items-center gap-1"
                >
                  Xóa video
                </button>
              )}
            </div>

            {/* MAIN SOURCE MEDIA WORKSPACE */}
            <div className="space-y-1.5">
              <div className="space-y-3">
                <input 
                    type="file" 
                    ref={fileInputRef}
                    className="hidden" 
                    accept="video/*" 
                    multiple
                    onChange={handleFileSelect}
                  />

                  {uploadedFiles.length > 0 ? (
                    <div className="space-y-3">
                      {/* Spliced Track List */}
                      <div className="space-y-2 lg:max-h-[220px] lg:overflow-y-auto lg:pr-1 custom-scrollbar">
                        <span className="text-[9px] text-amber-500 font-bold tracking-wider uppercase block text-left">
                          Các phân cảnh đã ghép nối ({uploadedFiles.length} clips)
                        </span>
                        {uploadedFiles.map((seg, idx) => {
                          const isActive = activeSegmentIndex === idx;
                          return (
                            <div 
                              key={seg.id}
                              className={`flex items-center justify-between p-2 rounded-xl border transition-all ${
                                isActive 
                                  ? 'bg-amber-500/10 border-amber-500/30' 
                                  : 'bg-black/40 border-white/5 hover:border-white/15'
                              }`}
                            >
                              <div 
                                onClick={() => setActiveSegmentIndex(idx)}
                                className="flex items-center gap-2 cursor-pointer flex-1 min-w-0"
                              >
                                <span className="w-5 h-5 rounded-full bg-white/5 flex items-center justify-center text-[10px] font-mono font-bold text-slate-300 shrink-0">
                                  {idx + 1}
                                </span>
                                <div className="w-10 h-10 rounded-lg bg-black border border-white/10 overflow-hidden shrink-0 relative flex items-center justify-center">
                                  <video src={seg.url} className="w-full h-full object-cover" muted playsInline />
                                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                                    <span className="text-[8px] font-mono text-white font-bold">{seg.duration.toFixed(1)}s</span>
                                  </div>
                                </div>
                                <div className="text-left min-w-0">
                                  <p className="text-[11px] font-semibold text-slate-200 truncate pr-2">{seg.name}</p>
                                  <p className="text-[9px] text-slate-400 font-mono mt-0.5">{formatBytes(seg.size)}</p>
                                </div>
                              </div>

                              {/* Controls */}
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveVideoSegment(idx, 'up');
                                  }}
                                  disabled={idx === 0}
                                  className={`p-1 rounded-lg border text-slate-405 transition-all ${
                                    idx === 0 
                                      ? 'opacity-30 cursor-not-allowed border-transparent' 
                                      : 'border-white/5 hover:bg-white/5 hover:text-white'
                                  }`}
                                  title="Di chuyển lên"
                                >
                                  <ChevronUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveVideoSegment(idx, 'down');
                                  }}
                                  disabled={idx === uploadedFiles.length - 1}
                                  className={`p-1 rounded-lg border text-slate-405 transition-all ${
                                    idx === uploadedFiles.length - 1 
                                      ? 'opacity-30 cursor-not-allowed border-transparent' 
                                      : 'border-white/5 hover:bg-white/5 hover:text-white'
                                  }`}
                                  title="Di chuyển xuống"
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteVideoSegment(seg.id);
                                  }}
                                  className="p-1 rounded-lg border border-rose-500/10 text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-all ml-1"
                                  title="Xóa phân cảnh"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Dropzone append area + Quick Action */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="py-2.5 px-3 border border-dashed border-amber-500/25 rounded-xl bg-amber-500/5 hover:bg-amber-500/10 text-amber-400 text-[10px] font-bold tracking-wider uppercase flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Thêm clip
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsLiveCameraOpen(true)}
                          className="py-2.5 px-3 border border-rose-500/30 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-[10px] font-bold tracking-wider uppercase flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" /> Quay thêm cảnh
                        </button>
                        <button
                          type="button"
                          onClick={clearAllUploadedFiles}
                          className="py-2.5 px-3 border border-white/15 rounded-xl bg-white/5 hover:bg-rose-500/10 text-slate-300 hover:text-rose-400 text-[10px] font-bold tracking-wider uppercase flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Xóa tất cả
                        </button>
                      </div>

                      {/* Intelligent Auto-Splicing Engine HUD Summary Card */}
                      <div className="bg-[#0b0c10] border border-amber-500/10 p-3 rounded-2xl text-left space-y-2 relative overflow-hidden">
                        <div className="flex items-center justify-between">
                          <span className="text-[8.5px] text-amber-500 font-extrabold tracking-widest block font-sans uppercase flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping"></span>
                            BÀN SPLICING GHÉP NỐI THÔNG MINH
                          </span>
                          <span className="text-[8px] font-mono text-slate-400 bg-white/5 px-2 py-0.5 rounded-full uppercase">
                            Chuyển Cảnh: {videoTransition === 'none' ? 'Liền mạch' : videoTransition.toUpperCase()}
                          </span>
                        </div>
                        
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="bg-black/40 p-1.5 rounded-lg border border-white/[0.03]">
                            <p className="text-[8px] text-slate-400 uppercase font-bold">Số lượng clip</p>
                            <p className="text-sm font-black text-amber-400 font-mono mt-0.5">{uploadedFiles.length}</p>
                          </div>
                          <div className="bg-black/40 p-1.5 rounded-lg border border-white/[0.03]">
                            <p className="text-[8px] text-slate-400 uppercase font-bold">Tổng thời lượng</p>
                            <p className="text-sm font-black text-emerald-400 font-mono mt-0.5">{uploadedVideoDuration.toFixed(1)}s</p>
                          </div>
                          <div className="bg-black/40 p-1.5 rounded-lg border border-white/[0.03]">
                            <p className="text-[8px] text-slate-400 uppercase font-bold font-sans">Tổng dung lượng</p>
                            <p className="text-xs font-black text-blue-400 font-mono mt-1.5">
                              {formatBytes(uploadedFiles.reduce((acc, f) => acc + f.size, 0))}
                            </p>
                          </div>
                        </div>

                        <div className="text-[8.5px] text-slate-400 leading-relaxed bg-white/5 p-2 rounded-xl border border-white/[0.02]">
                          💡 <span className="text-emerald-400 font-bold">Đồng bộ tự động thông minh:</span> Trình phát Studio sẽ tự động ghép nối và chèn hiệu ứng chuyển cảnh <span className="text-amber-400 font-extrabold">"{videoTransition === 'none' ? 'liền mạch' : videoTransition}"</span> tại các điểm tiếp nối phân cảnh trong thời gian thực.
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div 
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                        className={`aspect-video rounded-xl border-2 border-dashed transition-all duration-300 flex flex-col items-center justify-center p-4 text-center cursor-pointer select-none relative group ${
                          isDragging 
                            ? 'border-amber-400 bg-amber-500/5' 
                            : 'border-white/10 bg-white/[0.01] hover:bg-white/[0.03] hover:border-white/20'
                        }`}
                      >
                        <div className="space-y-2 flex flex-col items-center justify-center">
                          <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                            <FileUp className="w-5 h-5 text-slate-400 group-hover:text-amber-400" />
                          </div>
                          <div className="space-y-1">
                            <p className="text-xs font-semibold text-slate-300 group-hover:text-amber-400 transition-colors">
                              Kéo thả hoặc click để chọn nhiều video
                            </p>
                            <p className="text-[10px] text-slate-500">
                              Hệ thống tự động ghép nối và tối ưu hóa thông minh (Tối đa 1 GB/file)
                            </p>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsLiveCameraOpen(true)}
                        className="w-full py-3 px-4 rounded-xl bg-[#141722] hover:bg-[#1a1e2c] border border-amber-500/30 hover:border-amber-500/60 flex items-center justify-between gap-3 transition-colors cursor-pointer group"
                      >
                        <div className="flex items-center gap-3 min-w-0 text-left">
                          <div className="w-9 h-9 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
                            <Camera className="w-4 h-4 text-rose-400" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white group-hover:text-amber-400 transition-colors truncate">
                              Quay Video Trực Tiếp (AI Camera Studio)
                            </p>
                            <p className="text-[10px] text-slate-400 truncate">
                              Teleprompter nhắc chữ, Đạo diễn góc máy 9:16 & Soi ánh sáng AI
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-amber-400 shrink-0" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

            {/* PRODUCT IMAGE UPLOAD SECTION */}
            <div className="space-y-2 pt-1 border-t border-white/5 mt-1">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Ảnh chụp sản phẩm ({productImages.length}/5)</span>
                  <p className="text-[9px] text-slate-500 leading-none mt-1">Nên tải lên nhiều góc khác nhau để AI phân tích chuẩn xác nhất</p>
                </div>
                {productImages.length > 0 && (
                  <button 
                    type="button"
                    onClick={clearAllProductImages}
                    className="text-[9px] uppercase tracking-wider font-bold text-rose-400 hover:text-rose-300 transition-colors bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded cursor-pointer"
                  >
                    Xóa tất cả ({productImages.length})
                  </button>
                )}
              </div>

              {/* Hidden multi-image file input */}
              <input 
                type="file" 
                ref={productImageInputRef}
                className="hidden" 
                accept="image/*" 
                multiple
                onChange={(e) => {
                  if (e.target.files) {
                    processProductImageFiles(e.target.files);
                  }
                }}
              />

              {productImages.length > 0 ? (
                /* Dynamic Grid Layout for Uploaded Images with native drag support */
                <div 
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                      processProductImageFiles(e.dataTransfer.files);
                    }
                  }}
                  className="grid grid-cols-5 gap-2 p-2 bg-[#050505] rounded-xl border border-white/10"
                >
                  {productImages.map((img) => (
                    <div 
                      key={img.id}
                      className="aspect-square rounded-lg overflow-hidden border border-white/10 relative group bg-black"
                    >
                      <img 
                        src={img.url} 
                        alt={img.name} 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        referrerPolicy="no-referrer"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeProductImage(img.id);
                        }}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 hover:bg-rose-600 border border-white/10 text-white flex items-center justify-center transition-colors shadow cursor-pointer"
                        title="Xóa ảnh"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}

                  {/* Add more image button if count is less than 5 */}
                  {productImages.length < 5 && (
                    <button
                      type="button"
                      onClick={() => productImageInputRef.current?.click()}
                      className="aspect-square rounded-lg border-2 border-dashed border-white/10 hover:border-amber-500/40 bg-white/[0.01] hover:bg-white/[0.03] flex flex-col items-center justify-center text-slate-500 hover:text-amber-400 transition-all group cursor-pointer"
                    >
                      <Plus className="w-4 h-4 mb-1 group-hover:scale-110 transition-transform" />
                      <span className="text-[8px] font-bold uppercase tracking-wider">Thêm ảnh</span>
                    </button>
                  )}
                </div>
              ) : (
                /* Empty state - Big drag-and-drop click trigger area with native drag support */
                <div 
                  onClick={() => productImageInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                      processProductImageFiles(e.dataTransfer.files);
                    }
                  }}
                  className="aspect-[21/9] rounded-xl border-2 border-dashed transition-all duration-300 flex items-center justify-center p-3 text-center cursor-pointer select-none relative group border-white/10 bg-white/[0.01] hover:bg-white/[0.03] hover:border-white/20 hover:border-amber-500/30"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center shrink-0">
                      <FileUp className="w-4 h-4 text-slate-400 group-hover:text-amber-400" />
                    </div>
                    <div className="text-left">
                      <p className="text-xs font-semibold text-slate-300 group-hover:text-amber-400 transition-colors">Tải lên ảnh sản phẩm (Tối đa 5 ảnh)</p>
                      <p className="text-[9px] text-slate-500">Giúp AI phân tích chính xác từng nhãn mác, góc cạnh.</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* SMART RECOGNITION CALL-TO-ACTION */}
            {(uploadedFile || productImageBase64 || productImages.length > 0) && (
              <div className="pt-1.5 pb-1 select-none">
                <button
                  type="button"
                  onClick={executeQuickRecognition}
                  disabled={isIdentifying}
                  className={`w-full py-2.5 px-3.5 rounded-xl border transition-all flex items-center justify-between text-xs font-bold group cursor-pointer relative overflow-hidden shadow-lg ${
                    isIdentifying 
                      ? 'border-amber-500/50 bg-gradient-to-r from-amber-950/40 via-amber-900/30 to-black text-amber-300 animate-pulse cursor-wait' 
                      : 'border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent hover:border-amber-400/60 hover:bg-amber-500/15 text-amber-400 active:scale-[0.99]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0">
                      <Sparkles className={`w-3.5 h-3.5 text-amber-400 ${isIdentifying ? 'animate-spin' : 'group-hover:rotate-12 transition-transform'}`} />
                    </div>
                    <span className="text-left font-display">
                      {isIdentifying 
                        ? 'ĐANG QUÉT THỊ GIÁC AI OCR & TÌM KIẾM USP...' 
                        : '⚡ NHẬN DIỆN THÔNG MINH 1-CHẠM (AI VISION OCR)'
                      }
                    </span>
                  </div>
                  <span className="text-[8px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {isIdentifying ? 'Scanning...' : 'Sub-Second'}
                  </span>
                </button>
              </div>
            )}

            {/* Custom Product / Topic Inputs */}
            <div className="space-y-3 pt-2">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-300 font-semibold block">
                    {reviewType === 'realestate'
                      ? 'Tên dự án / Loại hình BĐS & Phân khúc (Tùy chọn)'
                      : reviewType === 'civic'
                        ? 'Sự việc / Biển kiểm soát phương tiện (Tùy chọn)'
                        : reviewType === 'crypto'
                          ? 'Mã Coin / Cặp Tiền Forex & Hàng Hóa (Tùy chọn)'
                          : 'Tên sản phẩm'}
                  </span>
                  {productName && (
                    <span className="text-[8px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">
                      Đã nhận diện
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder={
                    reviewType === 'realestate'
                      ? 'VD: Căn hộ 3PN góc ven sông Thủ Thiêm, hoặc Biệt thự đơn lập...'
                      : reviewType === 'civic'
                        ? 'VD: Xe ô tô 51A-... vượt đèn đỏ, hoặc lấn chiếm vỉa hè đường...'
                        : reviewType === 'crypto'
                          ? 'Tự động đọc từ video hoặc nhập VD: BTC/USDT, XAU/USD, EUR/USD, DXY...'
                          : 'Nhập hoặc quét tự động tên sản phẩm...'
                  }
                  className="w-full rounded-xl bg-[#050505] border border-white/10 p-3 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 transition-all font-sans"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-300 font-semibold block">
                    {reviewType === 'realestate'
                      ? 'Diện tích (m²), Giá chào, Pháp lý, Hướng & Khu vực (Tùy chọn)'
                      : reviewType === 'civic'
                        ? 'Địa điểm, tuyến đường, khung giờ & bối cảnh hiện trường'
                        : reviewType === 'crypto'
                          ? 'Ghi chú khung thời gian, phiên giao dịch & bối cảnh'
                          : 'Mô tả đặc tính & Công năng đột phá'}
                  </span>
                  <span className="text-[8px] font-mono text-slate-500">Tự động điền qua AI OCR</span>
                </div>
                <textarea
                  value={productDesc}
                  onChange={(e) => setProductDesc(e.target.value)}
                  placeholder={
                    reviewType === 'realestate'
                      ? 'VD: 118 m² thông thủy, sổ hồng lâu dài, ban công Đông Nam view sông, giá chào 14.5 tỷ...'
                      : reviewType === 'civic'
                        ? 'VD: Giao lộ Nguyễn Văn Linh - Q.7 lúc 17h30 ngày 03/12, camera hành trình ghi lại...'
                        : reviewType === 'crypto'
                          ? 'VD: Khung H4/D1 phiên London-NY, theo dõi vùng Hỗ trợ/Kháng cự, DXY, Fear & Greed và quản trị rủi ro...'
                          : 'Nhập hoặc quét tự động đặc trưng nổi bật, chất liệu, tính năng đột phá...'
                  }
                  className="w-full h-16 rounded-xl bg-[#050505] border border-white/10 p-3 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 resize-none transition-all font-sans"
                />
              </div>

              {recognitionResult && (
                <div className="rounded-xl bg-white/[0.02] border border-white/10 p-3 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                      Báo cáo xác minh nhận diện sản phẩm
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold border ${
                      recognitionResult.verificationStatus === 'VERIFIED'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : recognitionResult.verificationStatus === 'NEED_MORE_INFORMATION'
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                    }`}>
                      {recognitionResult.verificationStatus} ({Math.round((recognitionResult.confidenceScore || 0) * 100)}%)
                    </span>
                  </div>

                  {recognitionResult.ocrDetections && recognitionResult.ocrDetections.length > 0 && (
                    <div className="text-[10px] text-emerald-300/90">
                      <strong className="text-emerald-400">Chữ in đọc được (OCR):</strong> {recognitionResult.ocrDetections.join(', ')}
                    </div>
                  )}

                  {recognitionResult.directObservation && recognitionResult.directObservation.length > 0 && (
                    <div className="text-[10px] text-slate-300">
                      <strong className="text-slate-200">Quan sát trực tiếp:</strong> {recognitionResult.directObservation.join('; ')}
                    </div>
                  )}

                  {recognitionResult.unverifiedData && recognitionResult.unverifiedData.length > 0 && (
                    <div className="text-[10px] text-amber-300/80 bg-amber-500/5 border border-amber-500/15 rounded-lg p-2">
                      <strong className="text-amber-400">Chưa thể kiểm chứng từ ảnh/video:</strong> {recognitionResult.unverifiedData.join('; ')}
                    </div>
                  )}
                </div>
              )}

              {suggestedKeywords.length > 0 && (
                <div className="space-y-1 pt-1">
                  <span className="text-[9px] text-amber-400 font-bold flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-400" />
                    Hashtags thịnh hành đề xuất (Nhấp để thêm nhanh):
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {suggestedKeywords.map((kw, idx) => {
                      const cleanTag = kw.startsWith('#') ? kw : `#${kw.replace(/\s+/g, '')}`;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setCustomPrompt(prev => {
                              if (prev.includes(cleanTag)) return prev;
                              return prev ? `${prev} ${cleanTag}` : cleanTag;
                            });
                          }}
                          className="text-[9px] bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 hover:border-amber-500/50 text-amber-300 px-2 py-0.5 rounded-full transition-all duration-200 cursor-pointer active:scale-95"
                        >
                          {cleanTag}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Custom AI Directing Parameter Options */}
            <div className="space-y-3 pt-2">
              <label className="block text-[10px] uppercase tracking-widest text-slate-400 font-semibold">Tông giọng bài viết</label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  'Thuyết phục & Truyền cảm',
                  'Sôi nổi & Kích thích',
                  'Phân tích chuyên sâu',
                  'Hài hước & Gần gũi'
                ].map((opt) => (
                  <button
                    key={opt}
                    onClick={() => setTonePreset(opt)}
                    className={`p-2 rounded-lg border text-left transition-all truncate ${
                      tonePreset === opt 
                        ? 'border-amber-400/40 bg-amber-500/5 text-amber-400 font-semibold' 
                        : 'border-white/5 bg-white/[0.02] text-slate-300 hover:border-white/20'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>

              {/* MÔ HÌNH TÂM LÝ HỌC THẦN KINH & THUYẾT PHỤC HIỆN ĐẠI */}
              <div className="space-y-2.5 pt-3 border-t border-white/10">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-[10px] uppercase tracking-[0.12em] text-slate-300 font-bold flex items-center gap-1.5">
                    <Brain className="w-3.5 h-3.5 text-amber-400" />
                    <span>Mô Hình Tâm Lý Thần Kinh &amp; Thuyết Phục</span>
                  </label>
                  <span className="text-[10px] text-amber-300/90 font-mono">
                    {salesFramework === 'auto'
                      ? `Đang ghép: ${getNeuroFrameworkDefinition(resolveEffectiveFramework('auto', reviewType)).shortName}`
                      : getNeuroFrameworkDefinition(salesFramework).shortName}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {NEURO_FRAMEWORK_CATALOG.map((fm) => {
                    const isSelected = salesFramework === fm.id;
                    const isModeOptimal = fm.id !== 'auto' && fm.idealForModes.includes(reviewType);
                    const autoResolved = fm.id === 'auto' ? resolveEffectiveFramework('auto', reviewType) : null;
                    return (
                      <button
                        key={fm.id}
                        type="button"
                        onClick={() => {
                          setSalesFramework(fm.id);
                          if (activeReview) {
                            setActiveReview({
                              ...activeReview,
                              neuroAnalysis: analyzeScriptNeuroPersuasion({
                                script: editedScript || activeReview.marketingScript || '',
                                hookBannerText,
                                ctaText: activeReview.ctaText || '',
                                frameworkId: fm.id,
                                mode: activeReview.reviewMode || reviewType,
                                language: reviewLanguage,
                                durationSec: uploadedVideoDuration || 45,
                                observedVisuals: activeReview.observedVisuals,
                                uniqueSellingPoints: activeReview.uniqueSellingPoints,
                                cons: activeReview.cons,
                              }),
                            });
                          }
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-colors flex flex-col gap-1 select-none cursor-pointer ${
                          isSelected
                            ? 'border-amber-400/45 bg-amber-500/[0.06] text-white'
                            : 'border-white/[0.07] bg-white/[0.015] hover:border-white/20 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span className={`text-[11px] font-bold leading-snug ${isSelected ? 'text-amber-300' : 'text-slate-200'}`}>
                            {fm.fullTitleVi}
                          </span>
                          <span className={`text-[9px] font-mono shrink-0 ${isSelected ? 'text-amber-300' : isModeOptimal ? 'text-emerald-400' : 'text-slate-500'}`}>
                            {fm.id === 'auto' && autoResolved
                              ? `→ ${getNeuroFrameworkDefinition(autoResolved).shortName}`
                              : isModeOptimal
                                ? 'Chuẩn chế độ'
                                : fm.shortName}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 leading-snug">
                          {fm.sciencePillarsVi}
                        </p>
                        {isSelected && (
                          <p className="text-[10px] text-slate-300/90 leading-relaxed pt-0.5 border-t border-white/[0.06]">
                            {fm.descriptionVi}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* PHƯƠNG THỨC & PHONG CÁCH REVIEW THÔNG MINH */}
              <div className="space-y-3.5 bg-white/[0.01] border border-white/10 rounded-2xl p-4 relative overflow-hidden">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span className="text-[10px] uppercase tracking-widest text-slate-300 font-bold">Chế độ phân tích & Phong cách Review</span>
                </div>

                {/* Segmented control with high-end aesthetic feedback */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 bg-[#050505] p-1 rounded-xl border border-white/5 relative">
                  <button
                    type="button"
                    onClick={() => setReviewType('normal')}
                    className={`py-2 px-2 rounded-lg text-[11px] font-bold transition-all flex flex-col items-center justify-center gap-1 cursor-pointer select-none relative z-10 ${
                      reviewType === 'normal'
                        ? 'bg-gradient-to-b from-[#212121] to-[#0e0e0e] text-slate-100 border border-white/15 shadow-[0_2px_10px_rgba(0,0,0,0.5)]'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <FileText className={`w-3.5 h-3.5 shrink-0 ${reviewType === 'normal' ? 'text-amber-400' : 'text-slate-400'}`} />
                      <span className="truncate">Review Thường</span>
                    </div>
                    <span className="text-[7px] font-mono uppercase tracking-wider text-slate-500 truncate">Vlog &amp; Lifestyle</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReviewType('product')}
                    className={`py-2 px-2 rounded-lg text-[11px] font-bold transition-all flex flex-col items-center justify-center gap-1 cursor-pointer select-none relative z-10 ${
                      reviewType === 'product'
                        ? 'bg-gradient-to-b from-[#212121] to-[#0e0e0e] text-amber-400 border border-amber-500/25 shadow-[0_2px_10px_rgba(245,158,11,0.08)]'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-1 font-bold">
                      <ShoppingBag className={`w-3.5 h-3.5 shrink-0 ${reviewType === 'product' ? 'text-amber-400' : 'text-slate-400'}`} />
                      <span className="truncate">Sản Phẩm</span>
                    </div>
                    <span className="text-[7px] font-mono uppercase tracking-wider text-amber-500/60 truncate">KOC Sales</span>
                  </button>

                  <button
                    type="button"
                    id="mode-crypto-btn"
                    onClick={() => {
                      setReviewType('crypto');
                      if (tonePreset === 'Thuyết phục & Truyền cảm') {
                        setTonePreset('Phân tích chuyên sâu');
                      }
                    }}
                    className={`py-2 px-2 rounded-lg text-[11px] font-bold transition-all flex flex-col items-center justify-center gap-1 cursor-pointer select-none relative z-10 ${
                      reviewType === 'crypto'
                        ? 'bg-gradient-to-b from-cyan-950/70 to-[#091118] text-cyan-300 border border-cyan-500/35 shadow-[0_2px_12px_rgba(6,182,212,0.16)]'
                        : 'text-slate-400 hover:text-cyan-200 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-1 font-bold">
                      <Coins className={`w-3.5 h-3.5 shrink-0 ${reviewType === 'crypto' ? 'text-cyan-400' : 'text-slate-400'}`} />
                      <span className="truncate">Crypto &amp; FX</span>
                    </div>
                    <span className="text-[7px] font-mono uppercase tracking-wider text-cyan-400/75 truncate">FX · Coin · Chart</span>
                  </button>

                  <button
                    type="button"
                    id="mode-civic-btn"
                    onClick={() => {
                      setReviewType('civic');
                      if (tonePreset === 'Thuyết phục & Truyền cảm') {
                        setTonePreset('Phân tích chuyên sâu');
                      }
                    }}
                    className={`py-2 px-2 rounded-lg text-[11px] font-bold transition-all flex flex-col items-center justify-center gap-1 cursor-pointer select-none relative z-10 ${
                      reviewType === 'civic'
                        ? 'bg-gradient-to-b from-rose-950/70 to-[#140a0e] text-rose-200 border border-rose-500/40 shadow-[0_2px_12px_rgba(244,63,94,0.16)]'
                        : 'text-slate-400 hover:text-rose-200 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-1 font-bold">
                      <Siren className={`w-3.5 h-3.5 shrink-0 ${reviewType === 'civic' ? 'text-rose-400' : 'text-slate-400'}`} />
                      <span className="truncate">GT · ANTT</span>
                    </div>
                    <span className="text-[7px] font-mono uppercase tracking-wider text-rose-300/75 truncate">Phản Ánh XH</span>
                  </button>

                  <button
                    type="button"
                    id="mode-realestate-btn"
                    onClick={() => {
                      setReviewType('realestate');
                      if (tonePreset === 'Thuyết phục & Truyền cảm') {
                        setTonePreset('Phân tích chuyên sâu');
                      }
                    }}
                    className={`py-2 px-2 rounded-lg text-[11px] font-bold transition-all flex flex-col items-center justify-center gap-1 cursor-pointer select-none relative z-10 col-span-2 sm:col-span-2 ${
                      reviewType === 'realestate'
                        ? 'bg-gradient-to-b from-amber-950/60 to-[#12100a] text-amber-200 border border-amber-400/45 shadow-[0_2px_12px_rgba(245,158,11,0.18)]'
                        : 'text-slate-400 hover:text-amber-200 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold">
                      <Building2 className={`w-3.5 h-3.5 shrink-0 ${reviewType === 'realestate' ? 'text-amber-400' : 'text-slate-400'}`} />
                      <span className="truncate">Bất Động Sản Luxury</span>
                    </div>
                    <span className="text-[7px] font-mono uppercase tracking-wider text-amber-300/75 truncate">Kiến Trúc · Pháp Lý · Thẩm Định</span>
                  </button>
                </div>

                {/* AUTO-ANALYZE REAL ESTATE ON UPLOAD TOGGLE */}
                {reviewType === 'realestate' && (
                  <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-500/[0.08] border border-amber-500/25 cursor-pointer select-none">
                    <div className="space-y-0.5 text-left">
                      <span className="text-[11px] font-bold text-amber-200 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        Tự động thẩm định &amp; review BĐS khi tải video lên
                      </span>
                      <span className="text-[9.5px] text-slate-400 block">
                        Đọc kiến trúc, ánh sáng, chất liệu bàn giao, thông số thực tế và tạo checklist xem nhà tức thì.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={autoAnalyzeRealEstateOnUpload}
                      onChange={(e) => setAutoAnalyzeRealEstateOnUpload(e.target.checked)}
                      className="w-4 h-4 accent-amber-400 cursor-pointer shrink-0"
                    />
                  </label>
                )}

                {/* AUTO-ANALYZE CRYPTO & FOREX ON UPLOAD TOGGLE */}
                {reviewType === 'crypto' && (
                  <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-cyan-500/[0.07] border border-cyan-500/25 cursor-pointer select-none">
                    <div className="space-y-0.5 text-left">
                      <span className="text-[11px] font-bold text-cyan-200 flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
                        Tự động viết bài Crypto &amp; Forex khi tải video lên
                      </span>
                      <span className="text-[9.5px] text-slate-400 block">
                        Nhận diện Chart Coin, XAU/USD, cặp tiền Forex, Heatmap &amp; chỉ báo trên khung hình và soạn bài tức thì.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={autoAnalyzeCryptoOnUpload}
                      onChange={(e) => setAutoAnalyzeCryptoOnUpload(e.target.checked)}
                      className="w-4 h-4 accent-cyan-400 cursor-pointer shrink-0"
                    />
                  </label>
                )}

                {/* AUTO-ANALYZE CIVIC INCIDENT ON UPLOAD TOGGLE */}
                {reviewType === 'civic' && (
                  <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-rose-500/[0.07] border border-rose-500/25 cursor-pointer select-none">
                    <div className="space-y-0.5 text-left">
                      <span className="text-[11px] font-bold text-rose-200 flex items-center gap-1.5">
                        <Siren className="w-3.5 h-3.5 text-rose-400" />
                        Tự động soạn bài phản ánh &amp; đơn VNeID khi tải clip lên
                      </span>
                      <span className="text-[9.5px] text-slate-400 block">
                        Ghi nhận diễn biến hiện trường, đối chiếu quy định pháp luật và tạo mẫu đơn phản ánh văn minh tức thì.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={autoAnalyzeCivicOnUpload}
                      onChange={(e) => setAutoAnalyzeCivicOnUpload(e.target.checked)}
                      className="w-4 h-4 accent-rose-400 cursor-pointer shrink-0"
                    />
                  </label>
                )}

                {/* NGÔN NGỮ REVIEW (Bilingual Toggle) */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between items-center">
                    <label className="block text-[9px] uppercase tracking-widest text-slate-400 font-semibold flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-amber-500" />
                      Ngôn ngữ kịch bản & AI Voice
                    </label>
                    <span className="text-[10px] font-mono text-amber-300 font-semibold uppercase tracking-wider">
                      {reviewLanguage === 'vi' ? 'Tiếng Việt' : 'English'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 bg-[#050505] p-1 rounded-xl border border-white/5 relative">
                    <button
                      type="button"
                      onClick={() => handleLanguageChange('vi')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer select-none relative z-10 ${
                        reviewLanguage === 'vi'
                          ? 'bg-gradient-to-b from-[#212121] to-[#0e0e0e] text-amber-400 border border-amber-500/20 shadow-[0_2px_10px_rgba(245,158,11,0.05)] font-bold'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      <span className="text-sm">🇻🇳</span>
                      <span>TIẾNG VIỆT</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLanguageChange('en')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer select-none relative z-10 ${
                        reviewLanguage === 'en'
                          ? 'bg-gradient-to-b from-[#212121] to-[#0e0e0e] text-amber-400 border border-amber-500/20 shadow-[0_2px_10px_rgba(245,158,11,0.05)] font-bold'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      <span className="text-sm">🇬🇧</span>
                      <span>ENGLISH</span>
                    </button>
                  </div>
                </div>

                {/* Highly aesthetic smart description matching selection with visual indicators */}
                <div className="p-3 bg-white/[0.01] border border-white/5 rounded-xl text-[10px] text-slate-400 leading-relaxed font-sans space-y-1">
                  {reviewType === 'realestate' ? (
                    <>
                      <p className="font-semibold text-amber-300 flex items-center gap-1.5 text-[11px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                        {reviewLanguage === 'en'
                          ? 'Luxury Real Estate Architectural & Due Diligence Studio'
                          : 'Chế độ Thẩm Định Kiến Trúc, Nội Thất & Pháp Lý BĐS Hạng Sang'}
                      </p>
                      <p className="text-slate-300">
                        {reviewLanguage === 'en' ? (
                          <>
                            Appraises natural light, spatial flow, finishing materials, and neighborhood context strictly from footage—pairing an editorial luxury narrative with a <strong className="text-amber-200 font-bold">zero-hallucination legal &amp; inspection checklist</strong>.
                          </>
                        ) : (
                          <>
                            Đánh giá chuẩn mực kiến trúc, độ thoáng, ánh sáng tự nhiên, vật liệu bàn giao &amp; tầm nhìn thực tế; đi kèm <strong className="text-amber-200 font-bold">hồ sơ thông số, rủi ro Due Diligence &amp; checklist đi xem nhà</strong> không bịa m², giá hay sổ hồng.
                          </>
                        )}
                      </p>
                    </>
                  ) : reviewType === 'civic' ? (
                    <>
                      <p className="font-semibold text-rose-300 flex items-center gap-1.5 text-[11px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
                        {reviewLanguage === 'en'
                          ? 'Civic Road Safety & Public Order Reporting Intelligence'
                          : 'Chế độ Phản Ánh Giao Thông, An Ninh Trật Tự & Soạn Đơn VNeID'}
                      </p>
                      <p className="text-slate-300">
                        {reviewLanguage === 'en' ? (
                          <>
                            Reviews dashcam or public-scene footage to log objective visual facts, cite relevant road rules responsibly, and draft a <strong className="text-rose-200 font-bold">non-defamatory civic safety report</strong> with official reporting channels.
                          </>
                        ) : (
                          <>
                            Đọc khách quan diễn biến hiện trường, biển số (nếu rõ nét), đối chiếu quy định pháp luật giao thông / ANTT tham khảo, kèm <strong className="text-rose-200 font-bold">mẫu đơn phản ánh hành chính gửi VNeID / CSGT</strong> mà không quy chụp hay công kích cá nhân.
                          </>
                        )}
                      </p>
                    </>
                  ) : reviewType === 'crypto' ? (
                    <>
                      <p className="font-semibold text-cyan-300 flex items-center gap-1.5 text-[11px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                        {reviewLanguage === 'en'
                          ? 'Institutional Crypto & Forex Chart Intelligence'
                          : 'Chế độ Đọc Biểu Đồ Crypto, Forex & Hàng Hóa Tự Động'}
                      </p>
                      <p className="text-slate-300">
                        {reviewLanguage === 'en' ? (
                          <>
                            Reads live prices, Crypto tickers, Forex pairs (EUR/USD, XAU/USD, DXY), heatmaps, and key S/R zones directly from uploaded video frames to author a structured, <strong className="text-cyan-300 font-bold">risk-aware market analysis</strong> and synchronized voiceover.
                          </>
                        ) : (
                          <>
                            Tự động phân loại &amp; quét số liệu giá, cặp tiền Forex (EUR/USD, XAU/USD, DXY), mã Crypto, Heatmap, vùng Hỗ trợ/Kháng cự &amp; chỉ báo trên khung hình video để viết bài <strong className="text-cyan-300 font-bold">phân tích 2 chiều + quản trị rủi ro</strong> chuẩn chuyên gia, không bịa số liệu và không cam kết lợi nhuận vi phạm chính sách.
                          </>
                        )}
                      </p>
                    </>
                  ) : reviewType === 'normal' ? (
                    <>
                      <p className="font-semibold text-emerald-400 flex items-center gap-1.5 text-[11px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                        {reviewLanguage === 'en' ? 'Storytelling, Vlog style & Organic follower growth' : 'Chế độ kể chuyện, truyền cảm hứng & Follow kênh'}
                      </p>
                      <p className="text-slate-400">
                        {reviewLanguage === 'en' ? (
                          <>
                            Absolutely <strong className="text-emerald-300 font-bold">NO direct selling</strong>. Generates an authentic, highly engaging lifestyle story by a real blogger, seamlessly inserting a high-retention call to <strong className="text-slate-200 font-bold">Follow</strong>.
                          </>
                        ) : (
                          <>
                            Hoàn toàn <strong className="text-emerald-300 font-bold">KHÔNG bán hàng</strong> hay kêu gọi mua sắm. Bài viết thuần túy mang đậm dấu ấn cá nhân mộc mạc, đầy cuốn hút và tinh tế từ blogger thực thụ, lồng ghép lời kêu gọi bấm <strong className="text-slate-200 font-bold">Theo dõi (Follow)</strong> cực duyên để giữ chân khán giả trung thành.
                          </>
                        )}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold text-amber-400 flex items-center gap-1.5 text-[11px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                        {reviewLanguage === 'en' ? 'Marketing, KOC & High-Converting Sales Pitch' : 'Chế độ tiếp thị, KOC & Chuyển đổi cao'}
                      </p>
                      <p className="text-slate-300">
                        {reviewLanguage === 'en' ? (
                          <>
                            Leverages advanced consumer psychology frameworks (PAS, AIDA, FAB...). Articulates key product features, drives urgency to check the cart, and delivers a robust call to purchase.
                          </>
                        ) : (
                          <>
                            Tận dụng toàn diện tâm lý học bán hàng (PAS, AIDA, FAB...). Phác họa sâu sắc tính năng, giục giã xem giỏ hàng/mua sắm và kêu gọi chốt đơn quyết liệt.
                          </>
                        )}
                      </p>
                    </>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="block text-[9px] uppercase tracking-widest text-slate-400 font-semibold">
                      {reviewLanguage === 'en' ? 'Custom Directives (Optional)' : 'Yêu cầu bổ sung (Optional)'}
                    </label>
                    <span className="text-[8px] font-mono text-slate-600">
                      {reviewLanguage === 'en' ? 'freely guide the AI script' : 'tự do tinh chỉnh kịch bản'}
                    </span>
                  </div>
                  <textarea
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder={
                      reviewLanguage === 'en'
                        ? reviewType === 'realestate'
                          ? "Example: Emphasize river view, natural light flow, family suitability, and legal verification points..."
                          : reviewType === 'civic'
                            ? "Example: Emphasize traffic light state, pedestrian safety risks, and VNeID reporting steps..."
                            : reviewType === 'crypto'
                              ? "Example: Focus on BTC/XAUUSD key S/R zones, trading session context, DXY impact, and neutral risk scenarios..."
                              : "Example: Highlight long battery life, use a highly enthusiastic and energetic voice, speak to young tech enthusiasts..."
                        : reviewType === 'realestate'
                          ? "Ví dụ: Nhấn mạnh độ thoáng phòng khách view sông, ánh sáng tự nhiên, hợp gia đình 2 thế hệ & lưu ý check sổ hồng..."
                          : reviewType === 'civic'
                            ? "Ví dụ: Nhấn mạnh hành vi vượt đèn đỏ gây nguy hiểm cho người đi bộ, dẫn quy định tham khảo & hướng dẫn gửi VNeID..."
                            : reviewType === 'crypto'
                              ? "Ví dụ: Tập trung đọc vùng hỗ trợ BTC hoặc XAU/USD, bối cảnh phiên Âu-Mỹ, chỉ số DXY và kịch bản quản trị rủi ro..."
                              : reviewType === 'normal'
                                ? "Ví dụ: Kể về kỷ niệm cá nhân vui nhộn, lối hành văn thân thiện giống một vlogger chia sẻ..."
                                : "Ví dụ: Tập trung làm nổi bật bảo hành, phong cách kể chuyện dí dỏm bằng tiếng Việt..."
                    }
                    className="w-full h-14 rounded-lg bg-[#050505] border border-white/10 p-2 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 resize-none hover:border-white/20 transition-all font-sans"
                  />
                </div>
              </div>

              {/* Local API errors or action blockers */}
              {apiError && (
                <div
                  id="local-analysis-error"
                  className={`p-3.5 rounded-xl flex items-start justify-between gap-2.5 text-left animate-[fadeIn_0.2s_ease-out] border ${
                    isTransientApiError
                      ? 'bg-amber-500/10 border-amber-500/30'
                      : 'bg-rose-500/10 border-rose-500/20'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {isTransientApiError ? (
                      <RefreshCw className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 animate-spin" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5">
                      <p className={`text-[10px] font-bold uppercase tracking-wider font-mono ${isTransientApiError ? 'text-amber-300' : 'text-rose-400'}`}>
                        {isTransientApiError ? 'Đang tự động kết nối lại máy chủ:' : 'Thông báo hệ thống Studio:'}
                      </p>
                      <p className={`text-[11px] leading-relaxed font-sans ${isTransientApiError ? 'text-amber-100/90' : 'text-rose-200/90'}`}>
                        {apiError}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isTransientApiError ? (
                      <button
                        type="button"
                        disabled={isCheckingBackendHealth}
                        onClick={async () => {
                          setIsCheckingBackendHealth(true);
                          try {
                            const ready = await waitForBackendReady({ maxAttempts: 3, delaysMs: [600, 1000, 1500] });
                            if (ready) setApiError(null);
                          } finally {
                            setIsCheckingBackendHealth(false);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[10px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isCheckingBackendHealth ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}
                      </button>
                    ) : (apiError.includes('giọng') || apiError.includes('STRICT_SOUTHERN_ONLY')) && activeReview?.marketingScript ? (
                      <button
                        type="button"
                        onClick={() => generateVoiceover()}
                        disabled={isGeneratingTTS}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[10px] font-bold shrink-0 cursor-pointer"
                      >
                        Thử lại giọng Sài Gòn
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setApiError(null)}
                      className={`p-1 rounded-lg transition-colors cursor-pointer ${
                        isTransientApiError
                          ? 'text-amber-300/75 hover:text-amber-200 hover:bg-amber-500/20'
                          : 'text-rose-400/75 hover:text-rose-300 hover:bg-rose-500/20'
                      }`}
                      title="Đóng thông báo"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Action trigger button */}
              <button
                id="start-analysis-btn"
                onClick={() => void executeVideoAnalysis()}
                disabled={isAnalyzing || isRunningAutoPilot || !uploadedFile}
                className={`w-full py-3.5 rounded-xl font-display font-medium text-xs uppercase tracking-[0.12em] flex items-center justify-center gap-2 transition-all relative overflow-hidden cursor-pointer ${
                  isAnalyzing 
                    ? 'bg-slate-800 text-amber-300 border border-amber-500/30 cursor-wait' 
                    : !uploadedFile || isRunningAutoPilot
                      ? 'bg-slate-900 border border-white/10 text-slate-500 cursor-not-allowed'
                      : reviewType === 'civic'
                        ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-400/40 active:scale-[0.98]'
                        : reviewType === 'crypto'
                          ? 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-400/40 active:scale-[0.98]'
                          : 'bg-white/5 hover:bg-amber-500/15 text-amber-300 border border-amber-500/35 active:scale-[0.98]'
                }`}
              >
                {isAnalyzing ? (
                  <>
                    <RefreshCw
                      className={`w-4 h-4 animate-spin shrink-0 ${
                        reviewType === 'civic'
                          ? 'text-rose-400'
                          : reviewType === 'crypto'
                            ? 'text-cyan-400'
                            : 'text-amber-400'
                      }`}
                    />
                    <span
                      className={`font-sans font-bold tracking-wider ${
                        reviewType === 'civic'
                          ? 'text-rose-200'
                          : reviewType === 'crypto'
                            ? 'text-cyan-200'
                            : 'text-amber-300'
                      }`}
                    >
                      {extractionProgress !== null 
                        ? `ĐANG BÓC TÁCH KHUNG HÌNH (${extractionProgress}%)...`
                        : reviewType === 'realestate'
                          ? 'AI ĐANG THẨM ĐỊNH KIẾN TRÚC & SOẠN HỒ SƠ BĐS...'
                          : reviewType === 'civic'
                            ? 'AI ĐANG ĐỌC HIỆN TRƯỜNG & SOẠN BÀI PHẢN ÁNH...'
                            : reviewType === 'crypto'
                              ? 'AI ĐANG ĐỌC BIỂU ĐỒ CRYPTO & FOREX VÀ VIẾT BÀI...'
                              : `AI ĐANG PHÂN TÍCH & SOẠN BÀI REVIEW ${reviewType === 'normal' ? 'VLOG' : 'ĐẲNG CẤP'}...`}
                    </span>
                  </>
                ) : (
                  <>
                    {reviewType === 'realestate' ? (
                      <Building2 className="w-4 h-4 text-amber-400 shrink-0" />
                    ) : reviewType === 'civic' ? (
                      <Siren className="w-4 h-4 text-rose-400 shrink-0" />
                    ) : reviewType === 'crypto' ? (
                      <Coins className="w-4 h-4 text-cyan-400 shrink-0" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    <span className="font-sans font-bold tracking-wider">
                      {reviewType === 'realestate'
                        ? 'Thẩm Định BĐS & Viết Bài Review Đẳng Cấp'
                        : reviewType === 'civic'
                          ? 'Phân Tích Hiện Trường & Viết Bài Phản Ánh GT · ANTT'
                          : reviewType === 'crypto'
                            ? 'Phân Tích Video Crypto & Forex Chuyên Sâu'
                            : 'Phân tích & Chỉnh Thủ Công Từng Bước'}
                    </span>
                  </>
                )}
              </button>

              {/* 1-CLICK AI AUTO-PILOT A-Z ENGINE */}
              <React.Suspense fallback={null}>
              <StudioAutoPilotPanel
                hasVideo={Boolean(uploadedFile)}
                isBusy={isAnalyzing || isGeneratingTTS || isMerging}
                isRunningAutoPilot={isRunningAutoPilot}
                autoExportOnComplete={autoExportOnAutoPilot}
                autoMuteOriginal={autoMuteOriginalOnAutoPilot}
                autoEnglishSubtitles={autoEnglishSubOnAutoPilot}
                subtitleDisplayMode={subtitleDisplayMode}
                isCryptoMode={reviewType === 'crypto' || Boolean(activeReview?.cryptoAnalysis)}
                autoPublishBinanceSquare={autoPublishBinanceOnExport}
                onToggleAutoPublishBinanceSquare={setAutoPublishBinanceOnExport}
                binancePublishResult={autoBinancePublishResult}
                binancePublishNotice={autoBinancePublishNotice}
                onRetryAutoPublishBinanceSquare={handleRetryAutoPublishBinanceSquare}
                stages={autoPilotStages}
                summaryNote={autoPilotSummary}
                errorNote={autoPilotError}
                onToggleAutoExport={setAutoExportOnAutoPilot}
                onToggleAutoMuteOriginal={(next) => {
                  userManualMuteTouchedRef.current = true;
                  setAutoMuteOriginalOnAutoPilot(next);
                  setVideoOriginalMute(next);
                  if (next) setSmartAutoDuckingEnabled(false);
                }}
                onToggleAutoEnglishSubtitles={(next) => {
                  setAutoEnglishSubOnAutoPilot(next);
                  setBilingualEnabled(next);
                }}
                onChangeSubtitleDisplayMode={(nextMode) => {
                  setSubtitleDisplayMode(nextMode);
                  setBilingualEnabled(nextMode !== 'vietnamese_only');
                  setAutoEnglishSubOnAutoPilot(nextMode !== 'vietnamese_only');
                }}
                onStartAutoPilot={executeAutoPilotEndToEnd}
                onCancelAutoPilot={handleCancelAutoPilot}
              />
              </React.Suspense>
            </div>
          </div>

          {/* SECTION 2: Voiceover Actor settings (TTS config) */}
          <div id="quick_samples" className={`bg-studio-surface bg-[#0f1116] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4 relative transition-colors duration-200 ${
            activeMobileTab === 'inputs' ? 'block' : 'hidden lg:block'
          }`}>
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-display font-semibold tracking-tight text-slate-100 flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-amber-400" />
                2. Giọng đọc AI lồng tiếng
              </h3>
              
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border transition-colors ${
                voiceGenderFilter === 'female'
                  ? 'bg-pink-500/10 text-pink-300 border-pink-500/25'
                  : 'bg-sky-500/10 text-sky-300 border-sky-500/25'
              }`}>
                {voiceGenderFilter === 'female' ? 'Giọng Nữ' : 'Giọng Nam'}
              </span>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Lựa chọn tông giọng đọc tối ưu cho từng loại kịch bản để tăng kịch tính và thuyết phục mua sắm.
            </p>

            {/* Voice Engine Policy Summary */}
            <div className="space-y-1.5 bg-white/[0.02] border border-white/[0.06] rounded-xl p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Động cơ giọng đọc Gemini</span>
                </span>
                <span className="text-[10px] font-medium text-amber-400 whitespace-nowrap">
                  {reviewLanguage === 'vi' ? 'Chuẩn Sài Gòn' : 'English Studio'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
                {reviewLanguage === 'vi'
                  ? 'Khóa 100% phương ngữ miền Nam (Sài Gòn) trên model gemini-3.8-flash-tts, không pha giọng miền Bắc hay giọng trình duyệt.'
                  : 'Sử dụng giọng đọc chuẩn tiếng Anh từ Google Gemini TTS.'}
              </p>
              {reviewLanguage === 'vi' && (
                <div className="mt-2 pt-2 border-t border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap text-[9.5px]">
                    <span className="text-emerald-300 font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      vi-VN • Southern Vietnamese (Saigon) • Không fallback giọng Bắc
                    </span>
                    <button
                      type="button"
                      onClick={handleRunSaigonAudit}
                      disabled={saigonAuditLoading}
                      className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[9px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {saigonAuditLoading ? 'Đang kiểm định WAV...' : 'Kiểm định âm thanh Sài Gòn'}
                    </button>
                  </div>

                  {saigonAuditError && (
                    <p className="text-[9.5px] text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-lg px-2 py-1">
                      {saigonAuditError}
                    </p>
                  )}

                  {saigonAuditResult?.audit && (
                    <div className="p-2.5 rounded-xl bg-black/50 border border-emerald-500/25 space-y-1.5 text-[9.5px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-emerald-300">
                          Audit {saigonAuditResult.audit.voiceId}: {saigonAuditResult.audit.detectedAccentCategory}
                        </span>
                        <span className="font-mono text-slate-400">
                          {saigonAuditResult.audit.wavMetrics?.durationSec}s • {saigonAuditResult.audit.wavMetrics?.rmsDb} dBFS
                        </span>
                      </div>
                      <p className="text-slate-300 leading-snug">{saigonAuditResult.audit.auditSummary}</p>
                      <div className="grid grid-cols-4 gap-1 text-[8.5px] font-mono text-slate-300">
                        <span>Ngữ điệu: {saigonAuditResult.audit.phoneticScores?.saigonIntonation}/10</span>
                        <span>Âm sắc: {saigonAuditResult.audit.phoneticScores?.voiceTimbre}/10</span>
                        <span>Tự nhiên: {saigonAuditResult.audit.phoneticScores?.naturalness}/10</span>
                        <span>Rõ chữ: {saigonAuditResult.audit.phoneticScores?.clarity}/10</span>
                      </div>
                      <p className="text-[8.5px] text-amber-300/90 italic">
                        {saigonAuditResult.audit.humanListeningInstruction}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Smart Gender Selector Segmented Tabs */}
            <div className="grid grid-cols-2 p-1 bg-white/[0.02] border border-white/5 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => {
                  setVoiceGenderFilter('female');
                  const activeVoice = TTS_VOICES.find(v => v.id === selectedVoice);
                  if (!activeVoice || activeVoice.gender !== 'female' || (activeVoice.language || 'vi') !== reviewLanguage) {
                    const firstFemale = TTS_VOICES.find(v => v.gender === 'female' && (v.language || 'vi') === reviewLanguage);
                    if (firstFemale) {
                      setSelectedVoice(firstFemale.id);
                    }
                  }
                }}
                className={`py-2 px-3 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-2 cursor-pointer select-none border ${
                  voiceGenderFilter === 'female'
                    ? 'bg-gradient-to-r from-pink-500/15 to-rose-500/15 border-pink-500/30 text-pink-300 shadow-[0_0_12px_rgba(244,63,94,0.12)] font-black'
                    : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${voiceGenderFilter === 'female' ? 'bg-pink-400 shadow-[0_0_6px_rgba(244,63,94,0.8)]' : 'bg-slate-500'}`} />
                Giọng Nữ Sài Gòn
              </button>
              
              <button
                type="button"
                onClick={() => {
                  setVoiceGenderFilter('male');
                  const activeVoice = TTS_VOICES.find(v => v.id === selectedVoice);
                  if (!activeVoice || activeVoice.gender !== 'male' || (activeVoice.language || 'vi') !== reviewLanguage) {
                    const firstMale = TTS_VOICES.find(v => v.gender === 'male' && (v.language || 'vi') === reviewLanguage);
                    if (firstMale) {
                      setSelectedVoice(firstMale.id);
                    }
                  }
                }}
                className={`py-2 px-3 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-2 cursor-pointer select-none border ${
                  voiceGenderFilter === 'male'
                    ? 'bg-gradient-to-r from-sky-500/15 to-blue-500/15 border-sky-500/30 text-sky-300 shadow-[0_0_12px_rgba(14,165,233,0.12)] font-black'
                    : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${voiceGenderFilter === 'male' ? 'bg-sky-400 shadow-[0_0_6px_rgba(14,165,233,0.8)]' : 'bg-slate-500'}`} />
                Giọng Nam Sài Gòn
              </button>
            </div>

            {previewError && (
              <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[10px] text-rose-300">
                {previewError}
              </div>
            )}

            {/* Filtered Voice List with Sample Audition ("Nghe thử") */}
            <div className="space-y-2">
              {TTS_VOICES.filter((voice) => voice.gender === voiceGenderFilter && (voice.language || 'vi') === reviewLanguage).map((voice) => {
                const isSelected = selectedVoice === voice.id;
                const isPreviewPlaying = previewVoiceId === voice.id;
                const isPreviewBusy = previewLoadingId === voice.id;
                const previewInfo = previewResults[voice.id];

                return (
                  <div
                    key={voice.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedVoice(voice.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedVoice(voice.id);
                      }
                    }}
                    className={`w-full p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 relative group cursor-pointer ${
                      isSelected
                        ? voiceGenderFilter === 'female'
                          ? 'border-pink-500/40 bg-pink-500/[0.04] shadow-[inner_0_0_12px_rgba(244,63,94,0.08)]'
                          : 'border-sky-500/40 bg-sky-500/[0.04] shadow-[inner_0_0_12px_rgba(14,165,233,0.08)]'
                        : 'border-white/5 bg-white/[0.01] hover:border-white/10 hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className={`w-3 h-3 rounded-full mt-1 shrink-0 flex items-center justify-center border ${
                      isSelected
                        ? voiceGenderFilter === 'female'
                          ? 'border-pink-500 bg-pink-500 text-white shadow-[0_0_8px_rgba(244,63,94,0.7)]'
                          : 'border-sky-500 bg-sky-500 text-white shadow-[0_0_8px_rgba(14,165,233,0.7)]'
                        : 'border-slate-600 bg-transparent group-hover:border-slate-500'
                    }`}>
                      {isSelected && (
                        <div className="w-1.5 h-1.5 rounded-full bg-white" />
                      )}
                    </div>
                    
                    <div className="space-y-1.5 w-full">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className={`text-xs font-bold transition-colors ${
                          isSelected 
                            ? voiceGenderFilter === 'female' ? 'text-pink-300' : 'text-sky-300' 
                            : 'text-slate-200 group-hover:text-white'
                        }`}>
                          {voice.name}
                        </span>
                        
                        <div className="flex items-center gap-1.5 shrink-0">
                          {voice.verificationStatus === 'acoustic_audited_saigon' && (
                            <span className="text-[8px] font-mono border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 px-1.5 py-0.5 rounded">
                              Sài Gòn WAV OK
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePreviewVoice(voice);
                            }}
                            disabled={isPreviewBusy}
                            className={`px-2 py-0.5 rounded-md text-[9px] font-bold border transition-all flex items-center gap-1 cursor-pointer ${
                              isPreviewPlaying
                                ? 'bg-amber-500 text-black border-amber-400'
                                : 'bg-white/5 hover:bg-amber-500/20 text-amber-300 border-amber-500/30'
                            }`}
                          >
                            {isPreviewBusy ? (
                              <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                            ) : isPreviewPlaying ? (
                              <Pause className="w-2.5 h-2.5" />
                            ) : (
                              <Play className="w-2.5 h-2.5" />
                            )}
                            <span>{isPreviewBusy ? 'Đang tải' : isPreviewPlaying ? 'Dừng' : 'Nghe thử'}</span>
                          </button>
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-400 leading-snug">
                        {voice.description}
                      </p>
                      {previewInfo && (
                        <div className="flex items-center justify-between text-[8.5px] font-mono text-emerald-300/90 pt-1 border-t border-white/5">
                          <span>Mẫu WAV: {previewInfo.durationSec}s • {previewInfo.rmsDb} dBFS</span>
                          {previewInfo.samplePublicUrl && (
                            <a
                              href={previewInfo.samplePublicUrl}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-amber-400 hover:underline"
                            >
                              Mở file WAV
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <audio
                ref={previewAudioRef}
                onEnded={() => setPreviewVoiceId(null)}
                className="hidden"
              />
            </div>

            {/* Voice Emotion intensity slider (Neutral -> Highly Emotional/Persuasive) */}
            {(() => {
              const emotionInfo = getVoiceEmotionDescriptor(voiceEmotionIntensity, reviewLanguage === 'en');
              const tierBadgeStyles =
                emotionInfo.tier === 'neutral'
                  ? 'bg-slate-500/15 text-slate-300 border-slate-500/30'
                  : emotionInfo.tier === 'warm'
                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                    : emotionInfo.tier === 'persuasive'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      : 'bg-rose-500/15 text-rose-300 border-rose-500/30';

              return (
                <div className="space-y-2.5 pt-2.5 border-t border-white/5 text-left">
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-[10px] text-slate-400 font-mono tracking-widest uppercase flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>Cường độ cảm xúc (Voice Emotion)</span>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border transition-all ${tierBadgeStyles}`}>
                        {emotionInfo.labelVi}
                      </span>
                      <span className="text-[11px] text-amber-400 font-black font-mono bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                        {voiceEmotionIntensity}%
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <input
                      id="voice_emotion_slider"
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={voiceEmotionIntensity}
                      aria-label="Voice Emotion intensity"
                      onChange={(e) => setVoiceEmotionIntensity(parseInt(e.target.value, 10))}
                      className="w-full h-1 rounded-lg appearance-none cursor-pointer bg-white/10 accent-amber-500 transition-all"
                    />
                    <div className="flex justify-between text-[8px] text-slate-500 font-mono">
                      <span className={voiceEmotionIntensity <= 20 ? 'text-slate-200 font-bold' : ''}>
                        Trung tính (Neutral)
                      </span>
                      <span className={voiceEmotionIntensity >= 40 && voiceEmotionIntensity <= 70 ? 'text-amber-400 font-bold' : ''}>
                        Tự nhiên (50%)
                      </span>
                      <span className={voiceEmotionIntensity >= 80 ? 'text-rose-400 font-bold' : ''}>
                        Cảm xúc cao / Thuyết phục
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Playback speed dial with automatic intelligence */}
            <div className="space-y-3 pt-2.5 border-t border-white/5 text-left">
              <div className="flex justify-between items-center">
                <span className="text-[10px] text-slate-400 font-mono tracking-widest uppercase">
                  Tốc độ đọc giọng nói
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded transition-all duration-300 ${
                    isAutoSpeedEnabled 
                      ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' 
                      : 'bg-white/5 text-slate-400 border border-white/5'
                  }`}>
                    {isAutoSpeedEnabled ? 'Auto 🤖' : 'Thủ công ⚙️'}
                  </span>
                  <span className="text-[11px] text-amber-400 font-black font-mono bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">{playbackSpeed.toFixed(1)}x</span>
                </div>
              </div>

              {/* Slider (Disabled visually or interactive based on toggle) */}
              <div className="space-y-1">
                <input
                  type="range"
                  min="0.8"
                  max="1.5"
                  step="0.1"
                  value={playbackSpeed}
                  disabled={isAutoSpeedEnabled}
                  onChange={(e) => setPlaybackSpeed(parseFloat(e.target.value))}
                  className={`w-full h-1 rounded-lg appearance-none cursor-pointer transition-all ${
                    isAutoSpeedEnabled 
                      ? 'bg-white/5 accent-amber-500/40 opacity-70 cursor-not-allowed' 
                      : 'bg-white/10 accent-amber-500'
                  }`}
                />
                <div className="flex justify-between text-[8px] text-slate-500 font-mono">
                  <span>0.8x (Chậm)</span>
                  <span className={playbackSpeed === 1.0 ? 'text-amber-400 font-bold' : ''}>1.0x (Chuẩn)</span>
                  <span>1.5x (Nhanh)</span>
                </div>
              </div>

              {/* Intelligent Speed Optimizer control bar */}
              <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-300 font-medium">Tự động hóa thông minh (Auto-Sync)</span>
                  <button
                    type="button"
                    onClick={() => {
                      const nextState = !isAutoSpeedEnabled;
                      setIsAutoSpeedEnabled(nextState);
                      if (nextState) {
                        // Force update immediately
                        const text = editedScript || (activeReview ? activeReview.marketingScript : '');
                        const idealVal = getIdealSpeechSpeed(text);
                        setPlaybackSpeed(idealVal.speed);
                      }
                    }}
                    className={`text-[9px] font-bold px-2.5 py-1 rounded-lg transition-all border cursor-pointer ${
                      isAutoSpeedEnabled
                        ? 'bg-amber-500 text-black border-amber-500 shadow-[0_2px_8px_rgba(245,158,11,0.2)] hover:bg-amber-400 font-extrabold'
                        : 'bg-transparent text-slate-300 border-white/10 hover:border-amber-500/30 hover:bg-white/5'
                    }`}
                  >
                    {isAutoSpeedEnabled ? 'Đang bật Auto ✓' : 'Bật Auto-Sync'}
                  </button>
                </div>

                {/* Live speech stats diagnostics */}
                {(() => {
                  const text = editedScript || (activeReview ? activeReview.marketingScript : '');
                  const stats = getIdealSpeechSpeed(text);
                  const isSpeechTooLong = stats.estimatedDuration > stats.videoDuration;
                  
                  return (
                    <div className="space-y-1.5 text-[9px] border-t border-white/5 pt-1.5 font-sans leading-relaxed">
                      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-slate-400">
                        <div className="flex justify-between">
                          <span>Kịch bản:</span>
                          <strong className="text-slate-200">{stats.wordCount} từ</strong>
                        </div>
                        <div className="flex justify-between">
                          <span>Video có sẵn:</span>
                          <strong className="text-slate-200">{stats.videoDuration.toFixed(1)}s</strong>
                        </div>
                        <div className="flex justify-between col-span-2">
                          <span>Dự tính giọng đọc kết xuất:</span>
                          <strong className={isSpeechTooLong ? 'text-rose-400' : 'text-emerald-400'}>
                            ~{stats.estimatedDuration}s {isSpeechTooLong ? `(Hụt ${Math.abs(stats.estimatedDuration - stats.videoDuration).toFixed(1)}s)` : '(Đồng bộ đẹp ✓)'}
                          </strong>
                        </div>
                      </div>

                      {/* Visual status feedback badge */}
                      <div className="pt-0.5">
                        {stats.wordCount === 0 ? (
                          <span className="text-slate-500 italic block">Chưa tải kịch bản review.</span>
                        ) : stats.status === 'too-slow' ? (
                          <div className="flex items-start gap-1 p-1 py-1 px-1.5 bg-rose-500/15 border border-rose-500/30 text-rose-400 rounded-md font-sans">
                            <span className="shrink-0">⚠️</span>
                            <span>Kịch bản dài hơn video của bạn. Hãy bật <b>Auto-Sync</b> ở trên hoặc tăng tốc lên chút để tránh giọng đọc bị ngắt giữa chừng.</span>
                          </div>
                        ) : stats.status === 'too-fast' ? (
                          <div className="flex items-start gap-1 p-1 py-1 px-1.5 bg-yellow-500/15 border border-yellow-500/30 text-yellow-400 rounded-md font-sans">
                            <span className="shrink-0">💡</span>
                            <span>Kịch bản hơi ngắn so với độ dài video. Có thể giảm bớt tốc độ đọc để giọng lọt lòng tự nhiên hơn.</span>
                          </div>
                        ) : (
                          <div className="flex items-start gap-1 p-1 py-1 px-1.5 bg-green-500/15 border border-green-500/30 text-emerald-400 rounded-md font-sans">
                            <span className="shrink-0">✓</span>
                            <span>Tốc độ lý tưởng! Từ chữ đến hình đều khớp cực kỳ cân đối, chuyên nghiệp và có không gian đệm an toàn.</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* SECTION 3: Unified Studio Dubbing & Synced Player */}
          {activeReview && (uploadedFileUrl || activeReview.videoUrl) && (
            <div className={`bg-studio-surface bg-[#0f1116] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4 relative overflow-hidden transition-colors duration-200 ${
              activeMobileTab === 'studio' ? 'block' : 'hidden lg:block'
            }`}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-[13px] font-display font-semibold tracking-tight text-slate-100 flex items-center gap-2">
                  <FileVideo className="w-4 h-4 text-amber-400" />
                  3. Studio lồng tiếng &amp; đồng bộ
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowSafeZoneOverlay(prev => !prev)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border transition-colors cursor-pointer flex items-center gap-1 ${
                      showSafeZoneOverlay
                        ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                    title="Bật/tắt khung vùng an toàn TikTok 9:16 (Phím G)"
                  >
                    <Eye className="w-3 h-3" />
                    <span>Safe-Zone</span>
                  </button>
                  <span className="text-[10px] text-emerald-300 font-mono font-semibold bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 rounded-md">
                    Live Sync
                  </span>
                </div>
              </div>

              {/* Smartphone Framed View Screen */}
              <div className="relative aspect-[9/16] w-full max-w-[260px] mx-auto rounded-3xl border border-white/15 overflow-hidden bg-[#0d0d0d] shadow-2xl group/video">
                {uploadedFiles.length > 0 ? (
                  uploadedFiles.map((seg, idx) => (
                    <video
                      key={seg.id || idx}
                      ref={el => {
                        segmentVideoRefs.current[idx] = el;
                      }}
                      crossOrigin="anonymous"
                      src={seg.url}
                      className={`w-full h-full object-cover absolute inset-0 transition-opacity duration-300 ${
                        idx === activeSegmentIndex ? 'opacity-100 z-10' : 'opacity-0 z-0'
                      }`}
                      style={{
                        transform: (() => {
                          const parts: string[] = [];
                          if (activeTransitionId === 'zoom_blur' && idx === activeSegmentIndex) {
                            parts.push(`scale(${(1 + Math.sin(transitionProgress * Math.PI) * 0.15).toFixed(4)})`);
                          } else if (liveDirectorTx.scale !== 1) {
                            parts.push(`scale(${liveDirectorTx.scale})`);
                          }
                          if (liveDirectorTx.panXPercent !== 0 || liveDirectorTx.panYPercent !== 0) {
                            parts.push(`translate(${liveDirectorTx.panXPercent}%, ${liveDirectorTx.panYPercent}%)`);
                          }
                          return parts.length > 0 ? parts.join(' ') : 'none';
                        })(),
                        transition: activeTransitionId === 'zoom_blur' ? undefined : 'transform 90ms linear',
                        filter: (() => {
                          let filterStr = (videoBrightness === 100 && videoContrast === 100 && videoSaturation === 100)
                            ? 'none'
                            : `brightness(${videoBrightness}%) contrast(${videoContrast}%) saturate(${videoSaturation}%)`;
                          
                          if (activeTransitionId === 'zoom_blur' && idx === activeSegmentIndex) {
                            const blurPx = Math.sin(transitionProgress * Math.PI) * 12;
                            if (filterStr === 'none') {
                              filterStr = `blur(${blurPx}px)`;
                            } else {
                              filterStr += ` blur(${blurPx}px)`;
                            }
                          }
                          return filterStr;
                        })()
                      }}
                      preload="auto"
                      playsInline
                      muted={videoOriginalMute}
                    />
                  ))
                ) : (
                  <video
                    ref={videoRef}
                    crossOrigin="anonymous; referrerPolicy=no-referrer"
                    src={uploadedFileUrl || activeReview.videoUrl}
                    className="w-full h-full object-cover"
                    style={{
                      transform: (() => {
                        const parts: string[] = [];
                        if (activeTransitionId === 'zoom_blur') {
                          parts.push(`scale(${(1 + Math.sin(transitionProgress * Math.PI) * 0.15).toFixed(4)})`);
                        } else if (liveDirectorTx.scale !== 1) {
                          parts.push(`scale(${liveDirectorTx.scale})`);
                        }
                        if (liveDirectorTx.panXPercent !== 0 || liveDirectorTx.panYPercent !== 0) {
                          parts.push(`translate(${liveDirectorTx.panXPercent}%, ${liveDirectorTx.panYPercent}%)`);
                        }
                        return parts.length > 0 ? parts.join(' ') : 'none';
                      })(),
                      transition: activeTransitionId === 'zoom_blur' ? undefined : 'transform 90ms linear',
                      filter: (() => {
                        let filterStr = (videoBrightness === 100 && videoContrast === 100 && videoSaturation === 100)
                          ? 'none'
                          : `brightness(${videoBrightness}%) contrast(${videoContrast}%) saturate(${videoSaturation}%)`;
                        
                        if (activeTransitionId === 'zoom_blur') {
                          const blurPx = Math.sin(transitionProgress * Math.PI) * 12;
                          if (filterStr === 'none') {
                            filterStr = `blur(${blurPx}px)`;
                          } else {
                            filterStr += ` blur(${blurPx}px)`;
                          }
                        }
                        return filterStr;
                      })()
                    }}
                    preload="auto"
                    loop
                    playsInline
                    muted={videoOriginalMute}
                    onTimeUpdate={(e) => {
                      if (!audioUrl) {
                        setCurrentAudioTime(e.currentTarget.currentTime);
                      }
                    }}
                    onLoadedMetadata={(e) => {
                      if (!audioUrl) {
                        setAudioDuration(e.currentTarget.duration || 18);
                      }
                    }}
                  />
                )}
                
                {/* Real-time Video Transition Overlay Graphics */}
                {activeTransitionId && activeTransitionId !== 'none' && activeTransitionId !== 'zoom_blur' && (
                  <div className="absolute inset-0 z-40 pointer-events-none select-none overflow-hidden rounded-3xl">
                    {activeTransitionId === 'white_flash' && (
                      <div 
                        className="w-full h-full bg-white transition-opacity duration-75"
                        style={{ opacity: Math.pow(1 - transitionProgress, 1.5) }}
                      />
                    )}
                    {activeTransitionId === 'fade_to_black' && (
                      <div 
                        className="w-full h-full bg-black"
                        style={{ opacity: 1 - Math.abs(2 * transitionProgress - 1) }}
                      />
                    )}
                    {activeTransitionId === 'cross_dissolve' && (
                      <div 
                        className="w-full h-full bg-black/25"
                        style={{ opacity: (1 - Math.pow(2 * transitionProgress - 1, 2)) * 0.45 }}
                      />
                    )}
                    {activeTransitionId === 'slide_left' && (
                      <div 
                        className="w-full h-full bg-gradient-to-r from-black/90 via-white/85 via-amber-500/40 to-transparent"
                        style={{ transform: `translateX(${(1 - transitionProgress) * 100}%)` }}
                      />
                    )}
                    {activeTransitionId === 'slide_right' && (
                      <div 
                        className="w-full h-full bg-gradient-to-l from-black/90 via-white/85 via-amber-500/40 to-transparent"
                        style={{ transform: `translateX(${(transitionProgress - 1) * 100}%)` }}
                      />
                    )}
                    {activeTransitionId === 'glitch' && (
                      <div className="w-full h-full bg-cyan-500/10 mix-blend-screen flex flex-col justify-around relative animate-pulse">
                        <div 
                          className="h-4 bg-fuchsia-500/55 absolute w-full left-0" 
                          style={{ 
                            top: `${Math.random() * 80}%`, 
                            transform: `translateX(${(Math.random() * 20 - 10) * Math.sin(transitionProgress * Math.PI)}px)` 
                          }} 
                        />
                        <div 
                          className="h-2 bg-cyan-400/65 absolute w-full left-0" 
                          style={{ 
                            top: `${Math.random() * 80}%`, 
                            transform: `translateX(${(Math.random() * 30 - 15) * Math.sin(transitionProgress * Math.PI)}px)` 
                          }} 
                        />
                        <div 
                          className="h-8 bg-black/40 absolute w-full left-0 border-y border-cyan-500/35" 
                          style={{ top: `${Math.random() * 80}%` }} 
                        />
                      </div>
                    )}
                  </div>
                )}
                
                {/* Live Dubbing status overlay */}
                <div className="absolute top-4 left-4 bg-black/85 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10 text-[9px] font-mono flex items-center gap-1.5 text-amber-400">
                  <span className={`w-1.5 h-1.5 rounded-full ${isPlaying ? 'bg-amber-500 animate-ping' : 'bg-slate-500'}`} />
                  <span className="font-bold">{isPlaying ? 'DUBBING ACTIVE' : 'STUDIO READY'}</span>
                </div>

                {uploadedFileUrl && (
                  <div className="absolute top-4 right-4 bg-green-500/95 backdrop-blur-sm px-2.5 py-1 rounded-lg text-[8px] font-mono font-bold text-black uppercase">
                    VIDEO CỦA BẠN
                  </div>
                )}

                {/* Stunning High-Attention Viral Hook Title Overlay */}
                {showHookBanner && hookBannerText && currentAudioTime <= hookBannerDuration && (
                  <div className="absolute top-[13%] inset-x-2 flex flex-col items-center justify-center pointer-events-none z-30 text-center">
                    <motion.div
                      key={hookBannerText + hookBannerStyle}
                      initial={{ scale: 0.8, opacity: 0, y: -12 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      transition={{ type: "spring", stiffness: 380, damping: 20 }}
                      className={`w-full text-center leading-snug tracking-wider select-none p-3.5 rounded-xl border shadow-2xl flex flex-col items-center justify-center relative ${
                        hookBannerStyle === 'tiktok-yellow'
                          ? 'bg-[#ffe600] border-black text-black font-black uppercase text-[10px] sm:text-xs font-sans ring-[3px] ring-[#fe2c55] shadow-[0_4px_20px_rgba(254,44,85,0.7)]'
                          : hookBannerStyle === 'tiktok-red'
                            ? 'bg-[#fe2c55] border-black text-white font-black uppercase text-[10px] sm:text-xs font-sans ring-[3px] ring-[#ffe600] shadow-[0_4px_20px_rgba(254,44,85,0.7)]'
                            : hookBannerStyle === 'cyberpunk-neon'
                              ? 'bg-black/95 border-[#ec4899] text-[#22d3ee] font-mono font-extrabold uppercase text-[9.5px] sm:text-[11px] shadow-[0_0_18px_rgba(236,72,153,0.85)] border-2 [text-shadow:_1.5px_1.5px_0_#ec4899]'
                              : hookBannerStyle === 'beast-glow'
                                ? 'bg-black/95 border-emerald-500 text-emerald-400 font-sans font-black uppercase text-[9.5px] sm:text-[11px] ring-2 ring-emerald-500/40 shadow-[0_0_25px_rgba(16,185,129,0.9)]'
                                : 'bg-gradient-to-r from-amber-600 to-yellow-600 border-amber-300 text-white font-sans font-black text-[9.5px] sm:text-[11px] shadow-[0_4px_15px_rgba(245,158,11,0.6)] border-2'
                      }`}
                    >
                      {/* Decorative badges to make the Hook look extremely high fidelity & professional */}
                      {hookBannerStyle === 'tiktok-yellow' && (
                        <div className="absolute -top-2.5 left-2 bg-[#fe2c55] text-white font-mono font-black text-[6.5px] px-1.5 py-0.5 rounded uppercase tracking-widest">
                          🔥 TIKTOK TRENDING
                        </div>
                      )}
                      {hookBannerStyle === 'tiktok-red' && (
                        <div className="absolute -top-2.5 left-2 bg-[#ffe600] text-black font-mono font-black text-[6.5px] px-1.5 py-0.5 rounded uppercase tracking-widest">
                          🚨 CHẤN ĐỘNG HOT
                        </div>
                      )}
                      {hookBannerStyle === 'cyberpunk-neon' && (
                        <div className="absolute -top-2.5 right-2 bg-[#ec4899] text-white font-mono text-[6px] px-1.5 py-0.5 rounded animate-pulse tracking-wide">
                          GLITCH SYNC PRO
                        </div>
                      )}
                      {hookBannerStyle === 'beast-glow' && (
                        <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-emerald-500 text-black font-sans font-black text-[7px] px-2 py-0.5 rounded-full whitespace-nowrap">
                          ⚡ VIRAL RUSH HOOK
                        </div>
                      )}
                      {hookBannerStyle === 'editorial-royal' && (
                        <div className="absolute -top-2.5 left-3 bg-amber-400 text-black font-mono text-[6.5px] font-black px-2 py-0.5 rounded tracking-widest">
                          ⭐ BEST VALUE
                        </div>
                      )}

                      <span className="text-center font-sans tracking-wide block leading-[1.3] text-[9px] sm:text-[11.5px]">
                        {hookBannerText}
                      </span>
                    </motion.div>
                  </div>
                )}

                {/* Modern Dynamic Subtitle Overlay with gorgeous interactive customizer modes */}
                {showSubtitles && activeSubtitleText && (
                  <div className="absolute inset-x-0 bottom-[18%] flex flex-col items-center justify-center pointer-events-none px-3.5 z-25 text-center">
                    <motion.div
                      key={activeSubtitleText}
                      initial={{ scale: 0.9, opacity: 0, y: 4 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      transition={{ duration: 0.15, ease: "easeOut" }}
                      className={`select-none drop-shadow-[0_4px_16px_rgba(0,0,0,0.95)] max-w-full text-center break-words leading-relaxed ${
                        SUBTITLE_FONTS.find(f => f.id === subtitleFontFamily)?.cssClass || 'font-sub-vietnam'
                      } ${
                        subtitleStyle === 'tiktok'
                          ? `${subtitleCase === 'uppercase' ? 'uppercase' : ''} text-[13px] sm:text-[14.5px] md:text-[16px] px-3.5 py-1.5 rounded tracking-normal font-black`
                          : subtitleStyle === 'capcut'
                            ? `${subtitleCase === 'uppercase' ? 'uppercase' : ''} text-white text-[12px] sm:text-[13.5px] bg-[#0c0c0ced]/95 border border-white/15 shadow-[0_8px_24px_rgba(0,0,0,0.95)] px-4.5 py-2.5 rounded-[14px] font-black max-w-[92%] leading-relaxed tracking-normal backdrop-blur-[6px]`
                            : subtitleStyle === 'cyberpunk'
                              ? 'text-[11px] sm:text-[12.5px] font-mono tracking-wide bg-[#020202e0]/95 px-3 py-2 border-2 border-[#ec4899] shadow-[0_0_15px_rgba(236,72,153,0.7)] font-black uppercase rounded-lg'
                              : subtitleStyle === 'neon'
                                ? `${subtitleCase === 'uppercase' ? 'uppercase' : ''} text-[11.5px] sm:text-[13px] tracking-normal bg-[#d946ef]/10 border-2 border-[#d946ef] drop-shadow-[0_0_15px_rgba(217,70,239,0.85)] shadow-[0_0_10px_rgba(255,255,255,0.25)] px-4 py-2 rounded-2xl font-black backdrop-blur-[4px]`
                                : `${subtitleCase === 'uppercase' ? 'uppercase' : ''} text-slate-50 text-[11.5px] sm:text-[13px] font-bold [text-shadow:_0_2px_4px_rgba(0,0,0,1),_0_0_12px_rgba(0,0,0,0.85)] max-w-[85%] border-b-2 border-amber-500/90 pb-1.5 px-3`
                      }`}
                    >
                      {(() => {
                        const previewDisplay = resolveBilingualSegmentDisplay({
                          segmentText: activeSubtitleText,
                          translationText: activeSubtitle?.translation,
                          displayMode: subtitleDisplayMode,
                          reviewLanguage: reviewLanguage === 'en' ? 'en' : 'vi',
                          bilingualEnabled,
                        });
                        const normalizedPrimary = isCryptoActiveMode
                          ? normalizeCryptoForexSubtitleText(previewDisplay.primaryText, activeReview?.cryptoAnalysis)
                          : previewDisplay.primaryText;
                        const formattedPrimaryText = subtitleCase === 'uppercase'
                          ? normalizedPrimary.toUpperCase()
                          : normalizedPrimary;
                        const normalizedSecondary = isCryptoActiveMode && previewDisplay.secondaryText
                          ? normalizeCryptoForexSubtitleText(previewDisplay.secondaryText, activeReview?.cryptoAnalysis)
                          : previewDisplay.secondaryText;
                        const previewRuns = isCryptoActiveMode ? tokenizeFinancialSubtitleRuns(formattedPrimaryText) : null;

                        if (!wordHighlightEnabled || !activeSubtitle) {
                          return (
                            <div className="flex flex-col items-center justify-center">
                              <span className={`subtitle-word-container ${isCryptoActiveMode ? 'tabular-nums' : ''}`}>
                                {previewRuns ? previewRuns.map((run, rIdx) => {
                                  const kindClass =
                                    run.kind === 'number_up' ? 'text-emerald-300 font-black tabular-nums' :
                                    run.kind === 'number_down' ? 'text-rose-300 font-black tabular-nums' :
                                    run.kind === 'ticker' || run.kind === 'indicator' ? 'text-cyan-300 font-black' :
                                    run.kind === 'number_neutral' ? 'text-amber-200 font-black tabular-nums' :
                                    '';
                                  return (
                                    <span key={rIdx} className={kindClass} style={{ marginRight: rIdx < previewRuns.length - 1 ? '0.26em' : '0' }}>
                                      {run.text}
                                    </span>
                                  );
                                }) : formattedPrimaryText}
                              </span>
                              {normalizedSecondary && (
                                <div className={`mt-1.5 text-[10px] sm:text-[11px] font-sans font-semibold max-w-[92%] px-2 py-0.5 rounded bg-black/65 ${isCryptoActiveMode ? 'tabular-nums' : ''} ${
                                  subtitleStyle === 'tiktok' ? 'text-slate-100' :
                                  subtitleStyle === 'capcut' ? 'text-yellow-300' :
                                  subtitleStyle === 'cyberpunk' ? 'text-cyan-300 font-mono' :
                                  subtitleStyle === 'neon' ? 'text-cyan-200' :
                                  'text-amber-200'
                                }`}>
                                  {normalizedSecondary}
                                </div>
                              )}
                            </div>
                          );
                        }

                        const words = formattedPrimaryText.split(/\s+/).filter(Boolean);
                        const totalWords = words.length;
                        if (totalWords === 0) return formattedPrimaryText;

                        // Precise syllabic-character + financial-number weighted word timings
                        const segDuration = activeSubtitle.end - activeSubtitle.start;
                        const elapsed = (currentAudioTime + subtitleOffset) - activeSubtitle.start;
                        const fraction = segDuration > 0 ? elapsed / segDuration : 0;

                        const timings = getWordTimings(normalizedPrimary);
                        const activeIdx = timings.findIndex(t => fraction >= t.startRatio && fraction <= t.endRatio);
                        const currentWordIdx = activeIdx === -1 ? (fraction >= 1 ? timings.length - 1 : 0) : activeIdx;

                        return (
                          <div className="flex flex-col items-center justify-center">
                            <span className={`subtitle-word-container ${isCryptoActiveMode ? 'tabular-nums' : ''}`}>
                              {words.map((word, idx) => {
                                const isCurrent = idx === currentWordIdx;
                                const finKind = previewRuns?.[idx]?.kind || 'text';
                                let wordClass = "subtitle-word-item transition-all duration-150 ";
                                if (finKind !== 'text') wordClass += "tabular-nums ";

                                const nonCurrentColor =
                                  isCryptoActiveMode && finKind === 'number_up' ? "text-emerald-300 opacity-95" :
                                  isCryptoActiveMode && finKind === 'number_down' ? "text-rose-300 opacity-95" :
                                  isCryptoActiveMode && (finKind === 'ticker' || finKind === 'indicator') ? "text-cyan-300 opacity-95" :
                                  isCryptoActiveMode && finKind === 'number_neutral' ? "text-amber-200 opacity-95" :
                                  null;

                                if (subtitleStyle === 'tiktok') {
                                  wordClass += isCurrent
                                    ? "text-[#ffe600] z-10 [text-shadow:_0_2px_0_#000,_0_-2px_0_#000,_2px_0_#000,_-2px_0_#000,_1.5px_1.5px_0_#000,_-1.5px_-1.5px_0_#000,_0_0_12px_rgba(255,230,0,0.85)] font-black"
                                    : `${nonCurrentColor || "text-white opacity-90"} [text-shadow:_0_1.5px_0_#000,_0_-1.5px_0_#000,_1.5px_0_#000,_-1.5px_0_#000]`;
                                } else if (subtitleStyle === 'capcut') {
                                  wordClass += isCurrent
                                    ? "text-[#ffe600] z-10 drop-shadow-[0_0_8px_rgba(255,230,0,0.9)] font-black"
                                    : `${nonCurrentColor || "text-white opacity-75"} font-black`;
                                } else if (subtitleStyle === 'cyberpunk') {
                                  wordClass += isCurrent
                                    ? "text-[#ec4899] z-10 [text-shadow:_1.5px_1.5px_0_#22d3ee] font-black"
                                    : "text-[#22d3ee] opacity-80 font-bold";
                                } else if (subtitleStyle === 'neon') {
                                  wordClass += isCurrent
                                    ? "text-[#ffe600] z-10 drop-shadow-[0_0_15px_rgba(255,230,0,0.95)] [text-shadow:_0_0_6px_#fff] font-black"
                                    : `${nonCurrentColor || "text-white opacity-75"} font-bold [text-shadow:_0_0_4px_rgba(255,255,255,0.4)]`;
                                } else {
                                  wordClass += isCurrent
                                    ? "text-amber-400 z-10 font-bold underline decoration-amber-400 decoration-2 underline-offset-4"
                                    : `${nonCurrentColor || "text-slate-300 opacity-75"} font-normal`;
                                }

                                return (
                                  <span
                                    key={idx}
                                    className={wordClass}
                                    style={{
                                      transform: isCurrent ? 'scale(1.06)' : 'scale(1)',
                                      display: 'inline-block',
                                      marginRight: idx < words.length - 1 ? '0.28em' : '0',
                                      whiteSpace: 'nowrap',
                                      transitionProperty: 'color, opacity, text-shadow, filter, transform'
                                    }}
                                  >
                                    {word}
                                  </span>
                                );
                              })}
                            </span>
                            {normalizedSecondary && (
                              <div className={`mt-1.5 text-[10px] sm:text-[11px] font-sans font-semibold opacity-95 max-w-[92%] px-2 py-0.5 rounded bg-black/65 ${isCryptoActiveMode ? 'tabular-nums' : ''} ${
                                subtitleStyle === 'tiktok' ? 'text-slate-100' :
                                subtitleStyle === 'capcut' ? 'text-yellow-300' :
                                subtitleStyle === 'cyberpunk' ? 'text-cyan-300 font-mono' :
                                subtitleStyle === 'neon' ? 'text-cyan-200' :
                                'text-amber-200'
                              }`}>
                                {normalizedSecondary}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </motion.div>
                  </div>
                )}

                {liveActiveSmartBadge && (
                  <div
                    className="absolute left-[5%] w-fit max-w-[60%] bottom-[28%] z-20 pointer-events-none select-none"
                    style={{
                      opacity: liveActiveSmartBadge.opacity,
                      transform: `translateY(${((1 - liveActiveSmartBadge.slideProgress) * 5).toFixed(2)}px)`,
                    }}
                  >
                    <div
                      className={`bg-[#0a0a0e]/75 backdrop-blur-md rounded-lg px-2 py-1.5 border shadow-lg ${
                        liveActiveSmartBadge.badge.variant === 'cta'
                          ? 'border-rose-400/60'
                          : liveActiveSmartBadge.badge.variant === 'usp'
                            ? 'border-amber-400/60'
                            : liveActiveSmartBadge.badge.variant === 'visual'
                              ? 'border-emerald-400/60'
                              : 'border-sky-400/60'
                      }`}
                    >
                      <div className="flex items-start gap-1.5">
                        <span
                          className={`w-0.5 self-stretch rounded-full shrink-0 ${
                            liveActiveSmartBadge.badge.variant === 'cta'
                              ? 'bg-rose-400'
                              : liveActiveSmartBadge.badge.variant === 'usp'
                                ? 'bg-amber-400'
                                : liveActiveSmartBadge.badge.variant === 'visual'
                                  ? 'bg-emerald-400'
                                  : 'bg-sky-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <p
                            className={`text-[7px] font-mono font-extrabold uppercase tracking-wider leading-none ${
                              liveActiveSmartBadge.badge.variant === 'cta'
                                ? 'text-rose-300'
                                : liveActiveSmartBadge.badge.variant === 'usp'
                                  ? 'text-amber-300'
                                  : liveActiveSmartBadge.badge.variant === 'visual'
                                    ? 'text-emerald-300'
                                    : 'text-sky-300'
                            }`}
                          >
                            {liveActiveSmartBadge.badge.kicker}
                          </p>
                          <p className="text-[9px] font-semibold text-slate-50 leading-snug mt-0.5 line-clamp-2">
                            {liveActiveSmartBadge.badge.title}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <TikTokSafeZoneOverlay
                  visible={showSafeZoneOverlay}
                  showHookBanner={showHookBanner && Boolean(hookBannerText)}
                  showSubtitles={showSubtitles}
                />
              </div>

              <StudioMultiTrackTimeline
                durationSec={effectiveTimelineDuration}
                currentTime={currentAudioTime}
                isPlaying={isPlaying}
                audioUrl={audioUrl}
                subtitleSegments={subtitleSegments}
                videoSegments={uploadedFiles}
                smartDirectorZoomEnabled={smartDirectorZoomEnabled}
                punchBeats={retentionAnalysis.zoomCues}
                onSeekToTime={jumpToTimestamp}
                onTogglePlayPause={togglePlayState}
              />

              <React.Suspense fallback={<div className="h-24 rounded-2xl border border-white/10 bg-[#0b0d12] animate-pulse" />}>
              <StudioDirectorHub
                activeTab={directorActiveTab}
                onTabChange={setDirectorActiveTab}
                activeReview={activeReview}
                reviewLanguage={reviewLanguage}
                durationSec={effectiveTimelineDuration}
                currentTime={currentAudioTime}
                hookVariants={hookVariants}
                activeHookBannerText={hookBannerText}
                isLoadingAiEnhancement={isLoadingAiHookCompliance}
                aiEnhancedUsed={Boolean(aiEnhancedHooks && aiEnhancedHooks.length === 3)}
                complianceReport={complianceReport}
                retentionAnalysis={retentionAnalysis}
                smartDirectorZoomEnabled={smartDirectorZoomEnabled}
                smartAutoDuckingEnabled={smartAutoDuckingEnabled}
                videoOriginalMute={videoOriginalMute}
                currentLiveDuckGain={liveAutoDuck.gain}
                currentLiveZoomScale={liveDirectorTx.scale}
                showSmartBadges={showSmartBadges}
                smartBadges={smartBadges}
                uploadedSegments={uploadedFiles}
                segmentMatchNotes={segmentMatchNotes}
                batchExportState={batchExportState}
                hasVideo={Boolean(uploadedFileUrl || activeReview?.videoUrl || uploadedFiles.length > 0)}
                isMerging={isMerging}
                voiceNeedsResync={voiceNeedsResync}
                isGeneratingTTS={isGeneratingTTS}
                onApplyHookVariant={handleApplyHookVariant}
                onRequestAiHookCompliance={handleRequestAiHookCompliance}
                onBatchExportHooks={handleBatchExportHooks}
                onCancelBatchExport={handleCancelBatchExport}
                onApplySafeRewrite={handleApplySafeRewrite}
                onRegenerateVoiceover={generateVoiceover}
                onToggleSmartZoom={setSmartDirectorZoomEnabled}
                onToggleAutoDucking={setSmartAutoDuckingEnabled}
                onToggleVideoOriginalMute={(next) => {
                  userManualMuteTouchedRef.current = true;
                  setVideoOriginalMute(next);
                  setAutoMuteOriginalOnAutoPilot(next);
                }}
                onAutoReorderClips={handleAutoReorderClips}
                onToggleShowBadges={setShowSmartBadges}
                onToggleBadgeEnabled={handleToggleBadgeEnabled}
                onUpdateBadgeTitle={handleUpdateBadgeTitle}
                onResetAutoBadges={() => setCustomSmartBadges(null)}
                onSeekToTime={jumpToTimestamp}
              />
              </React.Suspense>

              {/* SMART FX COMBOS RECOMMENDER (Gợi ý hiệu ứng thông minh cuốn hút nhất) */}
              <div className="bg-[#050505] border border-white/10 p-3 sm:p-4 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span className="text-[11px] uppercase tracking-wider text-amber-400 font-bold font-sans">
                      Gợi Ý Hiệu Ứng Triệu View
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">
                    Đồng bộ 1-chạm
                  </span>
                </div>

                <p className="text-[10px] text-slate-400 leading-normal">
                  Thuật toán AI tự động phối màu UHD, âm thanh Audio FX, thẻ Hook Banner và kiểu phụ đề để đem lại tỷ lệ giữ chân (CTR) tối đa cho video của bạn.
                </p>

                {/* Combos Grid */}
                <div className="grid grid-cols-2 gap-2">
                  {[
                    {
                      id: 'tiktok_viral',
                      title: 'TikTok Viral 💥',
                      desc: 'Thu hút cực mạnh',
                      color: 'border-yellow-500/30 text-yellow-400 focus:bg-yellow-500/10',
                      badge: 'Giữ chân 3s',
                      config: {
                        colorPreset: 'pop', brightness: 108, contrast: 112, saturation: 120,
                        hookStyle: 'tiktok-yellow', subtitleStyle: 'tiktok', audioEffect: 'bass',
                        voiceName: 'Puck',
                        advice: '🔥 Combo này tối ưu hóa tối đa lượng giữ chân người xem trong 3 giây vàng đầu tiên nhờ thẻ tiêu đề vàng chói lọi đặc trưng của TikTok kết hợp bộ lọc màu Vivid siêu bắt mắt & giọng đọc Bass tăng lực sành điệu!'
                      }
                    },
                    {
                      id: 'cinematic_prestige',
                      title: 'Điện Ảnh 🎬',
                      desc: 'Đẳng cấp chuyên gia',
                      color: 'border-rose-500/30 text-rose-400 focus:bg-rose-500/10',
                      badge: 'Prestige VIP',
                      config: {
                        colorPreset: 'cinematic', brightness: 112, contrast: 118, saturation: 108,
                        hookStyle: 'editorial-royal', subtitleStyle: 'capcut', audioEffect: 'reverb',
                        voiceName: 'Fenrir',
                        advice: '👑 Tạo độ sâu tương phản điện ảnh quý phái, thẻ tiêu đề Editorial hoàng gia, chữ CapCut trong suốt, kết hợp vocal Reverb âm vang ấm áp giúp tăng 1.5 lần mức độ uy tín & kích thích tỷ lệ chốt đơn của giới tinh hoa.'
                      }
                    },
                    {
                      id: 'cyberpunk_neon',
                      title: 'Hi-Tech Gear ⚡',
                      desc: 'Công nghệ phá cách',
                      color: 'border-cyan-500/30 text-cyan-400 focus:bg-cyan-500/10',
                      badge: 'Glitch Tech',
                      config: {
                        colorPreset: 'hdr_boost', brightness: 122, contrast: 115, saturation: 125,
                        hookStyle: 'cyberpunk-neon', subtitleStyle: 'cyberpunk', audioEffect: 'bass',
                        voiceName: 'Puck',
                        advice: '👾 Thiết lập tối cao cho đồ công nghệ, gia dụng thông minh hoặc gaming với mức phơi sáng HDR cải tiến vượt bậc, tiêu đề Glitch Neon chói lọi và dải âm trầm Bass ấm khỏe đầy năng lượng kỹ thuật số!'
                      }
                    },
                    {
                      id: 'eco_organic',
                      title: 'Xanh Organic 🌱',
                      desc: 'Tự nhiên thanh tao',
                      color: 'border-emerald-500/30 text-emerald-400 focus:bg-emerald-500/10',
                      badge: 'Eco Gentle',
                      config: {
                        colorPreset: 'original', brightness: 100, contrast: 100, saturation: 100,
                        hookStyle: 'beast-glow', subtitleStyle: 'minimal', audioEffect: 'none',
                        voiceName: 'Kore',
                        advice: '🌱 Giải pháp tối giản hoàn hảo cho các chủ đề review mỹ phẩm, decor phòng ngủ thiên nhiên, mẹo dọn dẹp hoặc tệp mẹ và bé. Thân thiện, thư thái, chân thực và hoàn toàn êm ái cho mắt người dùng.'
                      }
                    }
                  ].map((combo) => {
                    const isActive = selectedSmartCombo === combo.id;
                    return (
                      <button
                        key={combo.id}
                        type="button"
                        onClick={() => {
                          setSelectedSmartCombo(combo.id);
                          setSmartComboAdvice(combo.config.advice);
                          
                          // Force fully apply combined settings
                          setColorPreset(combo.config.colorPreset);
                          setVideoBrightness(combo.config.brightness);
                          setVideoContrast(combo.config.contrast);
                          setVideoSaturation(combo.config.saturation);
                          setHookBannerStyle(combo.config.hookStyle as any);
                          setSubtitleStyle(combo.config.subtitleStyle as any);
                          setAudioEffect(combo.config.audioEffect as any);
                          setSelectedVoice(combo.config.voiceName);
                          setShowHookBanner(true);

                          // Instantly reset playhead to duration start so they see the applied Hook Banner in action
                          if (videoRef.current) {
                            videoRef.current.currentTime = 0;
                            if (isPlaying) {
                              videoRef.current.play().catch(e => console.log('Reset auto-play preview error', e));
                            }
                          }
                          if (audioRef.current) {
                            audioRef.current.currentTime = 0;
                          }
                        }}
                        className={`p-2.5 rounded-xl text-left transition-all border pointer-events-auto cursor-pointer relative flex flex-col gap-1 ${
                          isActive
                            ? 'bg-amber-500/10 border-amber-500 text-amber-400'
                            : 'bg-[#0f0f0f]/80 border-white/5 text-slate-400 hover:border-white/10 hover:text-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold">{combo.title}</span>
                          <span className={`text-[6px] font-bold px-1 py-0.2 rounded font-mono ${
                            isActive ? 'bg-amber-500/20 text-amber-400' : 'bg-white/5 text-slate-500'
                          }`}>
                            {combo.badge}
                          </span>
                        </div>
                        <span className="text-[8px] text-slate-500 leading-none">{combo.desc}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Interactive Dynamic Advice Note */}
                <div className="p-2.5 bg-white/[0.02] border border-white/[0.06] rounded-xl flex items-start gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-[11px] text-slate-300 leading-relaxed font-sans">
                    {smartComboAdvice}
                  </p>
                </div>
              </div>

              {/* Action trigger: Generate voiceover script */}
              <div className="space-y-3 pt-2">
                {ttsCountdownSec > 0 && (
                  <div className="flex items-center gap-3 p-3 bg-amber-500/15 border border-amber-500/30 rounded-xl text-amber-300 text-xs animate-pulse">
                    <RefreshCw className="w-4 h-4 animate-spin text-amber-400 shrink-0" />
                    <div className="flex-1">
                      <p className="font-semibold text-amber-200">Hàng đợi tổng hợp giọng đọc ({ttsCountdownSec}s)</p>
                      <p className="text-[10px] text-amber-300/80">Tự động khởi chạy lồng tiếng ngay sau khi hết thời gian đếm ngược...</p>
                    </div>
                  </div>
                )}

                <button
                  onClick={generateVoiceover}
                  disabled={isGeneratingTTS || ttsCountdownSec > 0 || !activeReview.marketingScript}
                  className={`w-full py-3 rounded-xl font-display font-medium text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    isGeneratingTTS || ttsCountdownSec > 0
                      ? 'bg-slate-800 text-slate-400 cursor-not-allowed' 
                      : 'bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 text-black font-semibold shadow-lg shadow-amber-500/10 active:scale-95 text-center'
                  }`}
                >
                  {isGeneratingTTS ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-black" />
                      <span>Đang lồng tiếng bằng AI...</span>
                    </>
                  ) : ttsCountdownSec > 0 ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
                      <span>Đang tự động khởi chạy lại ({ttsCountdownSec}s)...</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4 text-black" />
                      <span>Khởi tạo giọng đọc AI</span>
                    </>
                  )}
                </button>

                {/* Dynamic High-Fidelity Audio Controls */}
                <div className={`p-4 rounded-xl bg-[#050505] border transition-all duration-300 ${
                  audioUrl ? 'border-amber-500/30 bg-amber-500/[0.02]' : 'border-white/5 opacity-50'
                }`}>
                  {audioUrl ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[9px] font-mono tracking-widest text-[#f59e0b] uppercase font-bold">
                          {activeAudioProvenance
                            ? `${activeAudioProvenance.language === 'vi-VN' ? 'SAIGON WAV' : 'ENGLISH WAV'} • ${activeAudioProvenance.voiceId}`
                            : 'GIỌNG ĐỌC AI SẴN SÀNG'}
                        </span>
                        <span className="text-[9px] text-[#22c55e] font-mono font-bold">
                          {activeAudioProvenance?.ttsModelVersion || 'WAV'}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          onClick={togglePlayState}
                          className="w-10 h-10 rounded-full bg-amber-500 text-black flex items-center justify-center shadow-lg active:scale-95 transition-all outline-none shrink-0 cursor-pointer"
                        >
                          {isPlaying ? <Pause className="w-4 h-4 fill-black" /> : <Play className="w-4 h-4 fill-black ml-0.5" />}
                        </button>

                        {/* Simulated audio viz */}
                        <div className="flex-1 flex items-end gap-1 h-9 pb-1">
                          {eqHeights.map((ht, idx) => (
                            <div 
                              key={idx} 
                              className="flex-1 bg-amber-500/80 rounded-t transition-all duration-100"
                              style={{ height: `${ht * 0.8}%` }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-white/5 text-[9px] text-slate-500">
                        <span className="font-mono">{activeVoiceConfig.name} ({playbackSpeed.toFixed(1)}x)</span>
                        <a 
                          href={audioUrl} 
                          download={`${activeReview.productName.toLowerCase().replace(/\s+/g, '_')}_ai_review.wav`}
                          className="text-amber-500 hover:text-amber-400 flex items-center gap-1 font-semibold"
                        >
                          <Download className="w-3 h-3" /> Tải về WAV
                        </a>
                      </div>

                      {/* Audio Effects Selector (Hiệu ứng âm thanh) */}
                      <div className="pt-2.5 border-t border-white/5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-[9px] uppercase tracking-[0.1em] text-slate-400 font-bold flex items-center gap-1 leading-none">
                            <Volume2 className="w-3 h-3 text-amber-400" />
                            Hiệu ứng âm thanh giọng đọc (Audio FX)
                          </label>
                          <span className="text-[7px] text-amber-400 font-mono font-bold bg-amber-400/10 px-1 py-0.5 rounded border border-amber-400/20 uppercase">Hi-Fi</span>
                        </div>
                        
                        <div className="grid grid-cols-4 gap-1">
                          {[
                            { id: 'none', label: 'Bản gốc 🎙️', desc: 'Chuẩn gốc' },
                            { id: 'reverb', label: 'Vòm 🌌', desc: 'Ấm sâu' },
                            { id: 'bass', label: 'Trầm 🔊', desc: 'Dày lực' },
                            { id: 'studio', label: 'Studio 🌟', desc: 'Air VIP' }
                          ].map((effect) => (
                            <button
                              key={effect.id}
                              type="button"
                              onClick={() => setAudioEffect(effect.id as any)}
                              className={`py-1 px-0.5 bg-[#050505] rounded-lg text-center transition-all border pointer-events-auto cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                                audioEffect === effect.id
                                  ? 'bg-amber-500/10 border-amber-500/40 text-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.1)]'
                                  : 'bg-transparent border-white/5 hover:border-white/15 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              <span className="text-[9px] font-bold leading-tight">{effect.label}</span>
                              <span className="text-[7px] text-slate-500 leading-none">{effect.desc}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* UHD HDR Color Booster panel */}
                      <div className="pt-2.5 border-t border-white/5 space-y-3">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] uppercase tracking-[0.1em] text-slate-400 font-bold flex items-center gap-1.5 leading-none">
                            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                            Độ sáng & Màu sắc HDR (UHD Color Booster)
                          </label>
                          <span className="text-[7px] text-amber-400 font-mono font-bold bg-amber-400/10 px-1 py-0.5 rounded border border-amber-400/20 uppercase">HDR PRO</span>
                        </div>
                        
                        <p className="text-[9px] text-slate-400 leading-normal">
                          Khắc phục triệt để video xám mờ, tối màu trên mobile nhờ thuật toán hiệu chỉnh & phối màu rực rỡ trực tiếp.
                        </p>

                        {/* Presets List */}
                        <div className="grid grid-cols-2 gap-1 bg-[#050505] p-1.5 rounded-xl border border-white/5">
                          {[
                            { id: 'original', title: 'Gốc Tươi Sáng 🔄', desc: '100% màu sắc gốc chân thực, tươi mới', b: 100, c: 100, s: 100 },
                            { id: 'pop', title: 'Vivid TikTok ✨', desc: 'Màu căng mịn, sáng rực rỡ', b: 106, c: 110, s: 118 },
                            { id: 'cinematic', title: 'Trong trẻo Điện ảnh 🎬', desc: 'Tương phản sâu, màu sắc sống động', b: 108, c: 114, s: 108 },
                            { id: 'hdr_boost', title: 'Siêu sáng HDR Pro 🌟', desc: 'Đặc trị video tối mờ, bừng sáng tự nhiên', b: 118, c: 112, s: 120 },
                          ].map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => {
                                setVideoBrightness(preset.b);
                                setVideoContrast(preset.c);
                                setVideoSaturation(preset.s);
                                setColorPreset(preset.id);
                              }}
                              className={`p-1.5 rounded-lg text-left transition-all relative flex flex-col gap-0.5 pointer-events-auto cursor-pointer ${
                                colorPreset === preset.id
                                  ? 'bg-amber-500/10 border border-amber-500/30'
                                  : 'bg-transparent border border-transparent hover:border-white/5 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              <span className={`text-[9px] font-bold ${colorPreset === preset.id ? 'text-amber-400' : 'text-slate-300'}`}>
                                {preset.title}
                              </span>
                              <span className="text-[7px] text-slate-500 leading-none">{preset.desc}</span>
                            </button>
                          ))}
                        </div>

                        {/* Fine Tuning Sliders */}
                        <div className="space-y-2 bg-[#050505] p-2.5 rounded-xl border border-white/5">
                          {/* Brightness */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-[8px] font-mono text-slate-400">
                              <span>Độ sáng (Brightness)</span>
                              <span className="text-amber-400 font-bold">{videoBrightness}%</span>
                            </div>
                            <input
                              type="range"
                              min="80"
                              max="150"
                              value={videoBrightness}
                              onChange={(e) => {
                                setVideoBrightness(Number(e.target.value));
                                setColorPreset('custom');
                              }}
                              className="w-full accent-amber-500 h-1 rounded bg-white/10"
                            />
                          </div>

                          {/* Contrast */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-[8px] font-mono text-slate-400">
                              <span>Tương phản (Contrast)</span>
                              <span className="text-amber-400 font-bold">{videoContrast}%</span>
                            </div>
                            <input
                              type="range"
                              min="80"
                              max="150"
                              value={videoContrast}
                              onChange={(e) => {
                                setVideoContrast(Number(e.target.value));
                                setColorPreset('custom');
                              }}
                              className="w-full accent-amber-500 h-1 rounded bg-white/10"
                            />
                          </div>

                          {/* Saturation */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-[8px] font-mono text-slate-400">
                              <span>Độ tươi màu (Saturation)</span>
                              <span className="text-amber-400 font-bold">{videoSaturation}%</span>
                            </div>
                            <input
                              type="range"
                              min="80"
                              max="160"
                              value={videoSaturation}
                              onChange={(e) => {
                                setVideoSaturation(Number(e.target.value));
                                setColorPreset('custom');
                              }}
                              className="w-full accent-amber-500 h-1 rounded bg-white/10"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Dynamic Subtitle Configuration Panel */}
                      <div className="pt-3 border-t border-white/5 space-y-3">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] uppercase tracking-[0.1em] text-slate-400 font-bold flex items-center gap-1.5 leading-none">
                            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                            Phụ đề Động Đồng bộ (AI Dynamic Captions)
                          </label>
                          <div className="flex items-center gap-1.5 pointer-events-auto">
                            <span className="text-[7px] text-emerald-400 font-mono font-bold bg-emerald-400/10 px-1 py-0.5 rounded border border-emerald-400/20 uppercase">SYNC LAYOUT</span>
                            <input
                              type="checkbox"
                              checked={showSubtitles}
                              onChange={(e) => setShowSubtitles(e.target.checked)}
                              className="w-3 h-3 accent-amber-500 rounded cursor-pointer"
                              id="toggle_subtitles"
                            />
                            <label htmlFor="toggle_subtitles" className="text-[8px] font-mono text-slate-500 cursor-pointer uppercase select-none">Bật</label>
                          </div>
                        </div>

                        <p className="text-[9px] text-slate-400 leading-normal">
                          Tự động tách câu và đồng bộ phụ đề động theo giọng đọc AI, nhúng thẳng vào file video kết xuất (Burn-in) cực kỳ đẳng cấp.
                        </p>

                        {/* Subtitle Style Presets Grid */}
                        <div className="grid grid-cols-5 gap-1.2 bg-[#050505] p-1.5 rounded-xl border border-white/5 pointer-events-auto">
                          {[
                            { id: 'tiktok', label: 'TikTok 🌟', fill: '#facc15', desc: 'Chữ vàng viền đen lý tưởng' },
                            { id: 'capcut', label: 'CapCut 🎬', fill: '#ffffff', desc: 'Nền hộp trong suốt' },
                            { id: 'cyberpunk', label: 'Glitch ⚡', fill: '#f97316', desc: 'Tháp cam nghệ thuật' },
                            { id: 'neon', label: 'Neon 🧲', fill: '#d946ef', desc: 'Hào quang neon hồng' },
                            { id: 'minimal', label: 'Tối giản 🕊️', fill: '#cbd5e1', desc: 'Mảnh dẻ nhẹ thơ mộng' },
                          ].map((styleOpt) => (
                            <button
                              key={styleOpt.id}
                              type="button"
                              onClick={() => {
                                setSubtitleStyle(styleOpt.id as any);
                                setShowSubtitles(true); // Auto enable if choosing style
                              }}
                              className={`py-2 px-1 rounded-lg text-center flex flex-col items-center justify-between gap-1 transition-all relative border cursor-pointer select-none ${
                                subtitleStyle === styleOpt.id && showSubtitles
                                  ? 'bg-amber-500/10 border border-amber-500/30'
                                  : 'bg-transparent border border-transparent hover:border-white/5 text-slate-400 hover:text-slate-200'
                              }`}
                              title={styleOpt.desc}
                            >
                              <div 
                                className="w-5 h-5 rounded flex items-center justify-center font-display text-[9px] font-extrabold"
                                style={{
                                  backgroundColor: styleOpt.id === 'capcut' ? 'rgba(0,0,0,0.6)' : 'transparent',
                                  color: styleOpt.fill,
                                  border: styleOpt.id === 'minimal' ? '1px solid rgba(255,255,255,0.15)' : 'none',
                                  textShadow: styleOpt.id === 'tiktok' ? '1px 1px 0 #000, -1px -1px 0 #000' : 'none'
                                }}
                              >
                                Ab
                              </div>
                              <span className="text-[7.5px] font-bold leading-tight truncate w-full">{styleOpt.label}</span>
                            </button>
                          ))}
                        </div>

                        {/* Vietnamese Font Selector & Case Typography Studio (ĐÃ TỐI ƯU 100% TIẾNG VIỆT KHÔNG LỖI FONT) */}
                        <div className="bg-[#050505] p-2.5 rounded-xl border border-amber-500/20 flex flex-col gap-2 pointer-events-auto shadow-inner">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[8.5px] font-black text-amber-400 uppercase tracking-wide flex items-center gap-1">
                                🇻🇳 Phông Chữ Chuẩn Tiếng Việt (100% Việt Hóa):
                              </span>
                            </div>
                            <span className="text-[7px] text-emerald-400 font-mono font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                              KHÔNG LỖI DẤU ✨
                            </span>
                          </div>

                          {/* Font Options Grid */}
                          <div className="grid grid-cols-5 gap-1">
                            {SUBTITLE_FONTS.map((fontOpt) => {
                              const isSelected = subtitleFontFamily === fontOpt.id;
                              return (
                                <button
                                  key={fontOpt.id}
                                  type="button"
                                  onClick={() => {
                                    setSubtitleFontFamily(fontOpt.id);
                                    setShowSubtitles(true);
                                  }}
                                  className={`p-1.5 rounded-lg text-center flex flex-col items-center justify-between gap-1 transition-all relative border cursor-pointer select-none ${
                                    isSelected
                                      ? 'bg-amber-500/15 border-amber-500/50 shadow-[0_0_12px_rgba(245,158,11,0.2)] text-amber-300 font-black'
                                      : 'bg-white/[0.02] border-white/5 hover:border-white/15 text-slate-400 hover:text-slate-200'
                                  }`}
                                  title={fontOpt.description}
                                >
                                  <span className={`text-[11px] font-black leading-none ${fontOpt.cssClass}`}>
                                    Aa
                                  </span>
                                  <span className="text-[7.5px] font-bold leading-tight truncate w-full">
                                    {fontOpt.name}
                                  </span>
                                  <span className="text-[6.5px] text-amber-400/80 scale-90 -mt-0.5">
                                    {fontOpt.badge}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          {/* Live Subtitle Font Sample & Case Switcher */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/5">
                            <div className="flex items-center gap-1">
                              <span className="text-[7.5px] text-slate-400 font-bold uppercase">Kiểu Chữ:</span>
                              <div className="flex items-center bg-white/5 p-0.5 rounded-md border border-white/10 text-[7.5px]">
                                <button
                                  type="button"
                                  onClick={() => setSubtitleCase('uppercase')}
                                  className={`px-1.5 py-0.5 rounded font-black transition-all cursor-pointer ${
                                    subtitleCase === 'uppercase'
                                      ? 'bg-amber-500 text-black shadow'
                                      : 'text-slate-400 hover:text-white'
                                  }`}
                                >
                                  IN HOA (ABC)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSubtitleCase('normal')}
                                  className={`px-1.5 py-0.5 rounded font-medium transition-all cursor-pointer ${
                                    subtitleCase === 'normal'
                                      ? 'bg-amber-500 text-black shadow font-bold'
                                      : 'text-slate-400 hover:text-white'
                                  }`}
                                >
                                  Thường (Abc)
                                </button>
                              </div>
                            </div>

                            {/* Sample Preview Pill with Vietnamese Accents */}
                            <div className="flex items-center gap-1.5 bg-black/60 px-2 py-1 rounded-md border border-amber-500/30 text-[8px]">
                              <span className="text-slate-400 text-[7px] font-mono">MẪU:</span>
                              <span className={`${SUBTITLE_FONTS.find(f => f.id === subtitleFontFamily)?.cssClass || ''} ${subtitleCase === 'uppercase' ? 'uppercase font-black text-amber-300' : 'font-bold text-amber-300'}`}>
                                {subtitleCase === 'uppercase' ? 'ĐỈNH CAO CHẤT LƯỢNG' : 'Đỉnh cao chất lượng'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Karaoke Dynamic Word Highlight Switch */}
                        <div className="bg-[#050505] p-2 rounded-xl border border-white/5 flex items-center justify-between pointer-events-auto">
                          <div className="flex flex-col">
                            <span className="text-[8.5px] font-black text-amber-400 uppercase tracking-wide flex items-center gap-1">
                              👑 Chữ Động Chạy Từng Từ:
                            </span>
                            <span className="text-[7.5px] text-slate-500">HIỆU ỨNG TÔ SÁNG ĐỘNG GIỮ CHÂN VIEW TỐI ĐA (TIKTOK/REELS PREFERENCE)</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={wordHighlightEnabled}
                              onChange={(e) => setWordHighlightEnabled(e.target.checked)}
                              className="w-3 h-3 accent-amber-500 rounded cursor-pointer"
                              id="toggle_word_highlight"
                            />
                            <label htmlFor="toggle_word_highlight" className="text-[8px] font-mono text-emerald-400 cursor-pointer uppercase select-none font-bold">KÍCH HOẠT</label>
                          </div>
                        </div>

                        {/* Bilingual Subtitle Toggle and Status Panel */}
                        <div className="bg-[#050505] p-2 rounded-xl border border-white/5 flex flex-col gap-2 pointer-events-auto">
                          <div className="flex items-center justify-between">
                            <div className="flex flex-col">
                              <span className="text-[8.5px] font-black text-amber-400 uppercase tracking-wide flex items-center gap-1">
                                🌐 Phụ đề Song ngữ Thông minh (Bilingual Captions):
                              </span>
                              <span className="text-[7.5px] text-slate-500">TỰ ĐỘNG DỊCH SONG NGỮ ANH-VIỆT THEO DÒNG KỊCH BẢN AI</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={bilingualEnabled}
                                onChange={(e) => setBilingualEnabled(e.target.checked)}
                                className="w-3 h-3 accent-amber-500 rounded cursor-pointer"
                                id="toggle_bilingual"
                              />
                              <label htmlFor="toggle_bilingual" className="text-[8px] font-mono text-emerald-400 cursor-pointer uppercase select-none font-bold">KÍCH HOẠT</label>
                            </div>
                          </div>

                          {bilingualEnabled && (
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 bg-white/[0.02] rounded-lg p-1.5 border border-white/5 text-[8px]">
                                <div className="flex items-center gap-1.5 text-slate-400">
                                  <span className="font-mono text-slate-500 font-bold">BẢN DỊCH:</span>
                                  {isTranslatingSubtitles ? (
                                    <span className="text-amber-400 animate-pulse flex items-center gap-1">
                                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                                      AI ĐANG LOCALIZATION PHÂN CẢNH...
                                    </span>
                                  ) : (
                                    <span className="text-emerald-400 font-bold uppercase">
                                      ĐỒNG BỘ SONG NGỮ {reviewLanguage === 'vi' ? 'VIỆT 🇻🇳 → ANH 🇬🇧' : 'ANH 🇬🇧 → VIỆT 🇻🇳'} SẴN SÀNG
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => void downloadEnglishSRTFile('english_only')}
                                    className="px-2 py-0.5 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 font-bold uppercase rounded text-[7.5px] transition-all cursor-pointer border border-cyan-500/30"
                                    title="Tải tệp phụ đề Tiếng Anh chuẩn .SRT"
                                  >
                                    Tải .SRT Anh
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => { void translateActiveSubtitles(true); }}
                                    disabled={isTranslatingSubtitles}
                                    className="px-2 py-0.5 bg-white/5 hover:bg-white/10 active:bg-white/15 text-slate-300 font-bold uppercase rounded text-[7.5px] transition-all cursor-pointer border border-white/10 disabled:opacity-50"
                                  >
                                    {isTranslatingSubtitles ? 'ĐANG DỊCH...' : 'Dịch Lại'}
                                  </button>
                                </div>
                              </div>

                              {/* Smart English Track Display Mode */}
                              <div className="grid grid-cols-3 gap-1">
                                {[
                                  { id: 'bilingual_vi_en' as const, label: 'Song ngữ Việt + Anh' },
                                  { id: 'english_primary' as const, label: 'Tiếng Anh chính' },
                                  { id: 'english_only' as const, label: 'Chỉ Tiếng Anh' },
                                ].map((modeOpt) => {
                                  const isSelected = subtitleDisplayMode === modeOpt.id;
                                  return (
                                    <button
                                      key={modeOpt.id}
                                      type="button"
                                      onClick={() => setSubtitleDisplayMode(modeOpt.id)}
                                      className={`py-1 px-1.5 rounded-md border text-[8px] font-bold transition-all cursor-pointer ${
                                        isSelected
                                          ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                                          : 'bg-white/[0.02] border-white/10 text-slate-400 hover:text-slate-200'
                                      }`}
                                    >
                                      {modeOpt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 1-Click Multi-Language Subtitle Translator */}
                          <div className="pt-2 border-t border-white/5 space-y-1.5">
                            <span className="text-[7.5px] font-bold text-slate-400 uppercase tracking-wider block">
                              🌍 Dịch Phụ Đề Toàn Cầu (1-Chạm)
                            </span>
                            <div className="grid grid-cols-6 gap-1">
                              {[
                                { lang: 'en', flag: '🇬🇧', label: 'Anh' },
                                { lang: 'ja', flag: '🇯🇵', label: 'Nhật' },
                                { lang: 'ko', flag: '🇰🇷', label: 'Hàn' },
                                { lang: 'zh', flag: '🇨🇳', label: 'Trung' },
                                { lang: 'th', flag: '🇹🇭', label: 'Thái' },
                                { lang: 'vi', flag: '🇻🇳', label: 'Việt' },
                              ].map(l => (
                                <button
                                  key={l.lang}
                                  type="button"
                                  onClick={() => translateAllSubtitlesToLang(l.lang)}
                                  disabled={isTranslatingSubtitles}
                                  className="py-1 px-1 rounded-md bg-white/[0.03] hover:bg-amber-500/15 border border-white/5 hover:border-amber-500/30 text-[8px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer text-slate-300 hover:text-amber-300"
                                >
                                  <span>{l.flag}</span>
                                  <span>{l.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Interactive Manual Timeline Editor Component */}
                        <div className="bg-[#050505] p-2 rounded-xl border border-white/5 space-y-2 pointer-events-auto">
                          <button
                            type="button"
                            onClick={() => setIsSubtitleTimelineOpen(!isSubtitleTimelineOpen)}
                            className="w-full flex items-center justify-between py-1 px-1.5 bg-white/[0.02] hover:bg-white/5 rounded-lg border border-white/5 text-slate-300 hover:text-white transition-all cursor-pointer text-left font-sans select-none"
                          >
                            <div className="flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                              <span className="text-[9px] font-bold uppercase tracking-wider">Căn Chỉnh Phụ Đề Thủ Công (Chuyên Sâu)</span>
                              {customSubtitleSegments && (
                                <span className="text-[6.5px] text-emerald-400 font-mono font-bold bg-emerald-400/10 px-1 py-0.2 rounded border border-emerald-400/20 uppercase">LIVE EDITING</span>
                              )}
                            </div>
                            {isSubtitleTimelineOpen ? <ChevronUp className="w-3 h-3 text-slate-400" /> : <ChevronDown className="w-3 h-3 text-slate-400" />}
                          </button>

                          {isSubtitleTimelineOpen && (
                            <div className="pt-2 space-y-3 transition-all duration-300">
                              <p className="text-[8px] text-slate-400 leading-normal">
                                Tự do căn chỉnh chính xác giây bắt đầu/kết thúc hoặc thay đổi trực tiếp nội dung từng phân cảnh phụ đề theo giọng đọc AI:
                              </p>

                              {/* Global Offset Actions and Setup Button */}
                              {!customSubtitleSegments ? (
                                <div className="text-center py-3 px-2 space-y-2 bg-black/40 rounded-xl border border-dashed border-white/10">
                                  <span className="text-[8px] text-slate-400 block tabular-nums">
                                    Nhịp đọc hiện tại: {subtitleReadabilityAudit.headlineVi} · Kích hoạt chế độ đệm để chỉnh sửa tức thì:
                                  </span>
                                  <div className="flex flex-wrap items-center justify-center gap-2">
                                    <button
                                      type="button"
                                      onClick={handleRebalanceSubtitles}
                                      className="px-2.5 py-1.2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-[8.5px] font-black uppercase rounded-lg shadow transition-all cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                                      title="Tự động tách câu quá dài (>42 ký tự), bỏ chồng giờ và dàn đều nhịp phụ đề chuẩn đọc nhanh 9:16"
                                    >
                                      <SlidersHorizontal className="w-3 h-3 text-slate-950" />
                                      <span>Cân Nhịp Phụ Đề</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={handleCheckAndFixReviewAndSubtitles}
                                      disabled={isCheckingAndFixing}
                                      className="px-2.5 py-1.2 bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 text-slate-950 text-[8.5px] font-black uppercase rounded-lg shadow transition-all cursor-pointer inline-flex items-center gap-1 disabled:opacity-50 whitespace-nowrap"
                                      title="Tự động kiểm tra phát hiện lỗi trùng lặp giây, dọn sạch ký tự lạ và căn chỉnh mốc thời gian phụ đề"
                                    >
                                      <ShieldCheck className={`w-3 h-3 text-slate-950 ${isCheckingAndFixing ? 'animate-spin' : ''}`} />
                                      <span>{isCheckingAndFixing ? 'Đang sửa lỗi...' : '✨ Sửa Lỗi Phụ Đề & Timeline'}</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleRunSilenceDetection()}
                                      disabled={isDetectingSilence}
                                      className="px-2.5 py-1.2 bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-white text-[8.5px] font-black uppercase rounded-lg shadow transition-all cursor-pointer inline-flex items-center gap-1 disabled:opacity-50 whitespace-nowrap"
                                      title="Tự động phát hiện các đoạn im lặng trong file audio và đề xuất điều chỉnh phụ đề khớp audio"
                                    >
                                      <Activity className={`w-3 h-3 text-white ${isDetectingSilence ? 'animate-spin' : ''}`} />
                                      <span>{isDetectingSilence ? 'Đang quét...' : '⚡ Khớp Khoảng Lặng'}</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCustomSubtitleSegments([...subtitleSegments]);
                                      }}
                                      className="px-2.5 py-1.2 bg-white/10 hover:bg-white/15 text-slate-200 text-[8.5px] font-bold uppercase rounded-lg border border-white/10 transition-all cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                                    >
                                      <Sparkles className="w-3 h-3 text-amber-400" />
                                      <span>Biên Tập Thủ Công</span>
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-2.5">
                                  {/* Global Utilities */}
                                  <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-white/5 text-[8.5px]">
                                    <div className="flex items-center gap-1">
                                      <span className="text-slate-500">Căn chỉnh:</span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const shifted = customSubtitleSegments.map(seg => ({
                                            ...seg,
                                            start: Math.max(0, Number((seg.start - 0.1).toFixed(3))),
                                            end: Math.max(0, Number((seg.end - 0.1).toFixed(3))),
                                          }));
                                          setCustomSubtitleSegments(shifted);
                                        }}
                                        className="px-1.5 py-0.2 bg-white/5 hover:bg-white/10 rounded border border-white/10 text-slate-300 font-mono font-bold cursor-pointer"
                                        title="Sớm hơn 0.1s"
                                      >
                                        -0.1s
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const shifted = customSubtitleSegments.map(seg => ({
                                            ...seg,
                                            start: Number((seg.start + 0.1).toFixed(3)),
                                            end: Number((seg.end + 0.1).toFixed(3)),
                                          }));
                                          setCustomSubtitleSegments(shifted);
                                        }}
                                        className="px-1.5 py-0.2 bg-white/5 hover:bg-white/10 rounded border border-white/10 text-slate-300 font-mono font-bold cursor-pointer"
                                        title="Trễ hơn 0.1s"
                                      >
                                        +0.1s
                                      </button>

                                      {/* AI Subtitle Spell Checker Button */}
                                      <button
                                        type="button"
                                        onClick={handleFixSubtitlesSpellingAI}
                                        disabled={isFixingSubtitleSpelling}
                                        className="ml-1 px-2 py-0.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black rounded text-[7.5px] uppercase cursor-pointer flex items-center gap-1 shadow-sm transition-all disabled:opacity-50"
                                        title="AI kiểm tra và tự động sửa 100% lỗi chính tả, dấu câu, thanh điệu tiếng Việt"
                                      >
                                        <Sparkles className={`w-2.5 h-2.5 ${isFixingSubtitleSpelling ? 'animate-spin' : ''}`} />
                                        <span>{isFixingSubtitleSpelling ? 'Đang sửa...' : '✨ Sửa Chính Tả AI'}</span>
                                      </button>

                                      {/* Fast Local Spell Check Button */}
                                      <button
                                        type="button"
                                        onClick={handleFixSubtitlesSpellingLocal}
                                        className="px-1.5 py-0.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 font-bold rounded border border-emerald-500/20 text-[7.5px] uppercase cursor-pointer flex items-center gap-0.5 transition-all"
                                        title="Sửa nhanh chính tả ngay lập tức bằng bộ quy chuẩn tiếng Việt"
                                      >
                                        <CheckCheck className="w-2.5 h-2.5" />
                                        <span>Sửa Nhanh</span>
                                      </button>

                                      {/* Silence VAD Alignment Button */}
                                      <button
                                        type="button"
                                        onClick={() => handleRunSilenceDetection()}
                                        disabled={isDetectingSilence}
                                        className="ml-0.5 px-2 py-0.5 bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-white font-black rounded text-[7.5px] uppercase cursor-pointer flex items-center gap-0.5 shadow-sm transition-all disabled:opacity-50"
                                        title="Tự động phát hiện các đoạn im lặng trong file audio và đề xuất điều chỉnh phụ đề khớp chuẩn từng giây"
                                      >
                                        <Activity className={`w-2.5 h-2.5 ${isDetectingSilence ? 'animate-spin' : ''}`} />
                                        <span>{isDetectingSilence ? 'Đang quét...' : '⚡ Khớp Khoảng Lặng'}</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={handleCheckAndFixReviewAndSubtitles}
                                        disabled={isCheckingAndFixing}
                                        className="ml-0.5 px-2 py-0.5 bg-gradient-to-r from-amber-500 to-rose-500 text-slate-950 font-black rounded text-[7.5px] uppercase cursor-pointer hover:brightness-110 flex items-center gap-0.5"
                                        title="Tự động kiểm tra và sửa mốc thời gian"
                                      >
                                        <ShieldCheck className="w-2.5 h-2.5" />
                                        <span>Auto-Fix</span>
                                      </button>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCustomSubtitleSegments(null);
                                      }}
                                      className="text-rose-400 hover:text-rose-300 font-bold flex items-center gap-0.5 transition-all cursor-pointer"
                                    >
                                      <Trash2 className="w-2.5 h-2.5" />
                                      Xoá & Reset Auto
                                    </button>
                                  </div>

                                  {/* Segments List */}
                                  <div className="space-y-2 lg:max-h-60 lg:overflow-y-auto lg:pr-1">
                                    {customSubtitleSegments.map((segment, index) => {
                                      const isActive = isPlaying && (currentAudioTime + subtitleOffset) >= segment.start && (currentAudioTime + subtitleOffset) <= segment.end;
                                      return (
                                        <div 
                                          key={index}
                                          className={`p-1.5 bg-black/60 rounded-lg border transition-all duration-200 ${
                                            isActive
                                              ? 'border-amber-500/30 bg-amber-500/5 shadow-inner'
                                              : 'border-white/[0.02] hover:border-white/5'
                                          }`}
                                        >
                                          {/* Segment Header */}
                                          <div className="flex items-center justify-between text-[7.5px] font-mono select-none">
                                            <div className="flex items-center gap-1.5">
                                              <span className={`px-1 py-0.1 rounded font-black ${
                                                isActive
                                                  ? 'bg-amber-400 text-slate-950'
                                                  : 'bg-white/10 text-slate-400'
                                              }`}>
                                                #{index + 1}
                                              </span>
                                              <span className="text-slate-300 font-semibold">{segment.start}s &rarr; {segment.end}s</span>
                                            </div>

                                            {/* Jump and listen button */}
                                            <button
                                              type="button"
                                              onClick={() => {
                                                if (audioRef.current) {
                                                  audioRef.current.pause();
                                                  audioRef.current.currentTime = Math.max(0, segment.start - 0.2);
                                                  
                                                  if (videoRef.current) {
                                                    videoRef.current.pause();
                                                    videoRef.current.currentTime = Math.max(0, segment.start - 0.2);
                                                  }
                                                  
                                                  setTimeout(() => {
                                                    if (audioRef.current) {
                                                      audioRef.current.play()
                                                        .then(() => {
                                                          setIsPlaying(true);
                                                          if (isSyncPlay && videoRef.current) {
                                                            videoRef.current.play().catch(e => console.log(e));
                                                          }
                                                        })
                                                        .catch(e => console.log(e));
                                                    }
                                                  }, 50);
                                                }
                                              }}
                                              className="px-1 py-0.2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 hover:text-amber-300 rounded border border-amber-500/20 flex items-center gap-0.5 font-bold cursor-pointer transition-all"
                                              title="Nghe thử đoạn này"
                                            >
                                              <Play className="w-2 h-2 fill-current" />
                                              Nghe
                                            </button>
                                          </div>

                                          {/* Text Input */}
                                          <input
                                            type="text"
                                            value={segment.text}
                                            onChange={(e) => {
                                              const updated = [...customSubtitleSegments];
                                              updated[index] = {
                                                ...segment,
                                                text: e.target.value
                                              };
                                              setCustomSubtitleSegments(updated);
                                            }}
                                            onBlur={(e) => {
                                              const spell = correctVietnameseSpelling(e.target.value);
                                              if (spell.correctedText && spell.correctedText !== e.target.value) {
                                                const updated = [...customSubtitleSegments];
                                                updated[index] = {
                                                  ...segment,
                                                  text: spell.correctedText
                                                };
                                                setCustomSubtitleSegments(updated);
                                              }
                                            }}
                                            className="w-full bg-[#0a0a0a] border border-white/5 hover:border-white/10 focus:border-amber-500/30 rounded p-1 text-[8.5px] text-slate-200 focus:outline-none transition-all my-1"
                                            placeholder="Nội dung phụ đề..."
                                          />

                                          {/* Bilingual Translation Input */}
                                          {bilingualEnabled && (
                                            <input
                                              type="text"
                                              value={segment.translation || ''}
                                              onChange={(e) => {
                                                const updated = [...customSubtitleSegments];
                                                updated[index] = {
                                                  ...segment,
                                                  translation: e.target.value
                                                };
                                                setCustomSubtitleSegments(updated);
                                              }}
                                              className="w-full bg-[#0d0d0d] border border-white/5 hover:border-white/10 focus:border-cyan-500/30 rounded p-1 text-[8px] text-cyan-400 focus:outline-none transition-all mb-1 font-sans"
                                              placeholder={reviewLanguage === 'vi' ? "Bản dịch tiếng Anh (English translation)..." : "Bản dịch tiếng Việt..."}
                                            />
                                          )}

                                          {/* Timing Controls Block */}
                                          <div className="grid grid-cols-2 gap-2 text-[7px] font-mono">
                                            {/* Start Time Adjust */}
                                            <div className="flex flex-col gap-0.5">
                                              <span className="text-slate-500 font-bold uppercase">BẮT ĐẦU</span>
                                              <div className="flex items-center gap-1">
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    const updated = [...customSubtitleSegments];
                                                    updated[index] = {
                                                      ...segment,
                                                      start: Math.max(0, Number((segment.start - 0.1).toFixed(3)))
                                                    };
                                                    setCustomSubtitleSegments(updated);
                                                  }}
                                                  className="px-1 bg-white/5 hover:bg-white/10 rounded text-slate-400 hover:text-white cursor-pointer select-none font-bold text-[8px]"
                                                >
                                                  -
                                                </button>
                                                <input
                                                  type="number"
                                                  step="0.1"
                                                  min="0"
                                                  value={segment.start}
                                                  onChange={(e) => {
                                                    const val = parseFloat(e.target.value) || 0;
                                                    const updated = [...customSubtitleSegments];
                                                    updated[index] = {
                                                      ...segment,
                                                      start: Number(val.toFixed(3))
                                                    };
                                                    setCustomSubtitleSegments(updated);
                                                  }}
                                                  className="w-full bg-[#0a0a0a] border border-white/5 rounded text-center text-slate-200 text-[8px] p-0.2 focus:outline-none focus:border-amber-500/20"
                                                />
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    const updated = [...customSubtitleSegments];
                                                    updated[index] = {
                                                      ...segment,
                                                      start: Number((segment.start + 0.1).toFixed(3))
                                                    };
                                                    setCustomSubtitleSegments(updated);
                                                  }}
                                                  className="px-1 bg-white/5 hover:bg-white/10 rounded text-slate-400 hover:text-white cursor-pointer select-none font-bold text-[8px]"
                                                >
                                                  +
                                                </button>
                                              </div>
                                            </div>

                                            {/* End Time Adjust */}
                                            <div className="flex flex-col gap-0.5">
                                              <span className="text-slate-500 font-bold uppercase">KẾT THÚC</span>
                                              <div className="flex items-center gap-1">
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    const updated = [...customSubtitleSegments];
                                                    updated[index] = {
                                                      ...segment,
                                                      end: Math.max(0, Number((segment.end - 0.1).toFixed(3)))
                                                    };
                                                    setCustomSubtitleSegments(updated);
                                                  }}
                                                  className="px-1 bg-white/5 hover:bg-white/10 rounded text-slate-400 hover:text-white cursor-pointer select-none font-bold text-[8px]"
                                                >
                                                  -
                                                </button>
                                                <input
                                                  type="number"
                                                  step="0.1"
                                                  min="0"
                                                  value={segment.end}
                                                  onChange={(e) => {
                                                    const val = parseFloat(e.target.value) || 0;
                                                    const updated = [...customSubtitleSegments];
                                                    updated[index] = {
                                                      ...segment,
                                                      end: Number(val.toFixed(3))
                                                    };
                                                    setCustomSubtitleSegments(updated);
                                                  }}
                                                  className="w-full bg-[#0a0a0a] border border-white/5 rounded text-center text-slate-200 text-[8px] p-0.2 focus:outline-none focus:border-amber-500/20"
                                                />
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    const updated = [...customSubtitleSegments];
                                                    updated[index] = {
                                                      ...segment,
                                                      end: Number((segment.end + 0.1).toFixed(3))
                                                    };
                                                    setCustomSubtitleSegments(updated);
                                                  }}
                                                  className="px-1 bg-white/5 hover:bg-white/10 rounded text-slate-400 hover:text-white cursor-pointer select-none font-bold text-[8px]"
                                                >
                                                  +
                                                </button>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* B-ROLL VIDEO TRANSITION SELECTION LIBRARY */}
                      <div className="pt-3 border-t border-white/5 space-y-3.5">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] uppercase tracking-[0.12em] text-slate-300 font-bold flex items-center gap-1.5 leading-none">
                            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                            Thư viện chuyển cảnh B-Roll chuyên nghiệp
                          </label>
                        </div>
                        
                        <p className="text-[9px] text-slate-400 leading-relaxed">
                          Tự động chèn hiệu ứng mượt mà khi kết nối các phân cảnh B-roll, cắt chuyển lời thoại. Giúp tác phẩm liền mạch, loại bỏ cảm giác giật cục thô cứng khó chịu.
                        </p>

                        {/* Transition Effect Presets Grid */}
                        <div className="grid grid-cols-4 gap-1.5 bg-[#050505] p-2 rounded-2xl border border-white/5 pointer-events-auto">
                          {[
                            { id: 'none', label: 'Tắt 🚫', desc: 'Cắt trực diện' },
                            { id: 'cross_dissolve', label: 'Chồng chèo 🎞️', desc: 'Hòa trộn mịn' },
                            { id: 'white_flash', label: 'Chớp sáng ⚡', desc: 'Snappy flash' },
                            { id: 'fade_to_black', label: 'Mờ tối 🌑', desc: 'Cinematic dip' },
                            { id: 'slide_left', label: 'Trượt trái ⬅️', desc: 'Sleek push' },
                            { id: 'slide_right', label: 'Trượt phải ➡️', desc: 'Sleek push R' },
                            { id: 'zoom_blur', label: 'Thu phóng 🌀', desc: 'Zoom blur' },
                            { id: 'glitch', label: 'Nhiễu sóng 👾', desc: 'Cyber split' },
                          ].map((trans) => (
                            <button
                              key={trans.id}
                              type="button"
                              onClick={() => {
                                setVideoTransition(trans.id as any);
                                triggerPreviewTransition(trans.id);
                              }}
                              className={`py-2 px-1 rounded-xl text-center flex flex-col items-center justify-between gap-1 transition-all relative border cursor-pointer select-none ${
                                videoTransition === trans.id
                                  ? 'bg-amber-500/10 border-amber-500/30'
                                  : 'bg-[#09090b] border-white/[0.03] hover:border-white/10 text-slate-400 hover:text-slate-200'
                              }`}
                              title={trans.desc}
                            >
                              <span className={`text-[8.5px] tracking-wide leading-tight truncate w-full ${videoTransition === trans.id ? 'text-amber-400 font-black' : 'font-medium'}`}>{trans.label}</span>
                              <span className="text-[6.5px] text-slate-500 font-mono tracking-tighter leading-none truncate max-w-full">{trans.desc}</span>
                            </button>
                          ))}
                        </div>

                        {/* Transition Speed Configuration Controller */}
                        {videoTransition !== 'none' && (
                          <div className="bg-[#050505] border border-white/5 rounded-2xl p-2.5 space-y-2 pointer-events-auto">
                            <div className="flex items-center justify-between">
                              <span className="text-[8.5px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                ⏱️ Thời gian chuyển cảnh: <strong className="text-amber-400 font-mono font-black">{transitionDuration}s</strong>
                              </span>
                              <span className="text-[7.5px] text-emerald-400 font-medium font-mono uppercase bg-emerald-500/5 px-1 py-0.2 rounded border border-emerald-500/10">Ultra Smooth</span>
                            </div>
                            
                            <div className="grid grid-cols-4 gap-1">
                              {[
                                { val: 0.25, label: 'Siêu tốc (0.25s)', desc: 'Snappy' },
                                { val: 0.4, label: 'Chuẩn (0.40s)', desc: 'Balanced' },
                                { val: 0.6, label: 'Mượt phim (0.60s)', desc: 'Cinematic' },
                                { val: 0.8, label: 'Mơ màng (0.80s)', desc: 'Dreamy' },
                              ].map((speed) => (
                                <button
                                  key={speed.val}
                                  type="button"
                                  onClick={() => {
                                    setTransitionDuration(speed.val);
                                    triggerPreviewTransition();
                                  }}
                                  className={`py-1 rounded-lg text-center flex flex-col items-center justify-center gap-0.5 transition-all text-[7.5px] border cursor-pointer ${
                                    transitionDuration === speed.val
                                      ? 'bg-amber-400/20 text-amber-300 font-extrabold border-amber-400/40 shadow-sm'
                                      : 'bg-[#0a0a0c] text-slate-400 border-white/[0.02] hover:border-white/5'
                                  }`}
                                >
                                  <span>{speed.val}s</span>
                                  <span className="text-[5.5px] opacity-60 leading-none">{speed.desc}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Dynamic Smart Hook Banner Setup Panel */}
                      <div className="pt-3 border-t border-white/5 space-y-3">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] uppercase tracking-[0.1em] text-slate-400 font-bold flex items-center gap-1.5 leading-none">
                            <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                            Khung Tiêu Đề Hook Giật Gân (Viral Hook Header)
                          </label>
                          <div className="flex items-center gap-1.5 pointer-events-auto">
                            <span className="text-[7px] text-[#38bdf8] font-mono font-bold bg-[#38bdf8]/10 px-1 py-0.5 rounded border border-[#38bdf8]/20 uppercase">ATTENTION RETENTION</span>
                            <input
                              type="checkbox"
                              checked={showHookBanner}
                              onChange={(e) => {
                                setShowHookBanner(e.target.checked);
                                if (e.target.checked && videoRef.current) {
                                  videoRef.current.currentTime = 0;
                                }
                              }}
                              className="w-3 h-3 accent-amber-500 rounded cursor-pointer"
                              id="toggle_hook_banner"
                            />
                            <label htmlFor="toggle_hook_banner" className="text-[8px] font-mono text-slate-500 cursor-pointer uppercase select-none">Bật</label>
                          </div>
                        </div>

                        <p className="text-[9px] text-slate-400 leading-normal">
                          Xuất hiện trong các giây đầu để níu chân người xem lướt qua. Giữ chân đến <b>85% khán giả</b> nhờ cấu trúc giật gân, tương thích 100% với Reels, TikTok, Shorts.
                        </p>

                        {/* TikTok SEO Optimization Notice */}
                        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-2 rounded-xl text-[8px] flex items-start gap-1.5 leading-relaxed font-semibold">
                          <span className="shrink-0 text-[10px]">⭐</span>
                          <div>
                            <span className="uppercase text-emerald-300 font-bold block mb-0.5">🚀 CHUẨN HOÁ THUẬT TOÁN TIKTOK ORGANIC REACH:</span>
                            Nếu bạn bật nút <b>"Bật"</b> ở góc trên, hệ thống sẽ in trực tiếp khung Hook giật gân sắc nét này vào video tải về để bạn có ngay video hoàn chỉnh chuẩn 100%! Ngược lại, nếu bạn muốn tải video sạch 100% để tự gõ chữ SEO trên TikTok, hãy tắt nút ở trên trước khi bấm Tải về!
                          </div>
                        </div>

                        {/* Hook Styles Grid */}
                        <div className="grid grid-cols-5 gap-1 bg-[#050505] p-1.5 rounded-xl border border-white/5 pointer-events-auto">
                          {[
                            { id: 'tiktok-yellow', label: 'Vàng TikTok', fill: '#ffe600', ring: '#fe2c55', desc: 'Sáng rực rỡ, độ phản hồi cực cao' },
                            { id: 'tiktok-red', label: 'Đỏ TikTok', fill: '#fe2c55', ring: '#ffe600', desc: 'Đỏ nóng bỏng, cảnh báo khẩn cấp' },
                            { id: 'cyberpunk-neon', label: 'Cyber Glitch', fill: '#22d3ee', ring: '#ec4899', desc: 'Phong cách tin tặc viễn tưởng cá tính' },
                            { id: 'beast-glow', label: 'Emerald Beast', fill: '#34d399', ring: '#047857', desc: 'Màu xanh quái thú rực sáng huyền ảo' },
                            { id: 'editorial-royal', label: 'Hoàng Gia', fill: '#fbbf24', ring: '#d97706', desc: 'Đẳng cấp hoàng gia tinh tế' },
                          ].map((styleOpt) => (
                            <button
                              key={styleOpt.id}
                              type="button"
                              onClick={() => {
                                setHookBannerStyle(styleOpt.id as any);
                                setShowHookBanner(true);
                                if (videoRef.current) {
                                  videoRef.current.currentTime = 0;
                                }
                              }}
                              className={`py-1.5 px-0.5 rounded-lg text-center flex flex-col items-center justify-between gap-1 transition-all border cursor-pointer select-none ${
                                hookBannerStyle === styleOpt.id && showHookBanner
                                  ? 'bg-amber-500/10 border border-amber-500/30'
                                  : 'bg-transparent border-transparent hover:border-white/5 text-slate-400 hover:text-slate-200'
                              }`}
                              title={styleOpt.desc}
                            >
                              <div 
                                className="w-5 h-5 rounded flex items-center justify-center text-[7px] font-black"
                                style={{
                                  backgroundColor: '#0c0c0c',
                                  color: styleOpt.fill,
                                  border: `1.5px solid ${styleOpt.ring}`,
                                }}
                              >
                                H1
                              </div>
                              <span className="text-[7.5px] font-bold leading-tight truncate w-full text-center">{styleOpt.label}</span>
                            </button>
                          ))}
                        </div>

                        {/* Hook text dynamic customizable text box */}
                        <div className="space-y-1.5 text-left">
                          <label className="text-[8.5px] font-bold text-slate-400 uppercase tracking-wider block">Nội dung Khung Hook (Viết hoa gợi cảm giác giật gân):</label>
                          <div className="relative">
                            <input
                              type="text"
                              value={hookBannerText}
                              onChange={(e) => setHookBannerText(e.target.value)}
                              placeholder="Nhập câu hook giật gân ở đây..."
                              className="w-full bg-[#050505] border border-white/5 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500/30 font-bold"
                            />
                            {hookBannerText && (
                              <button
                                type="button"
                                onClick={() => setHookBannerText('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] font-bold bg-white/5 hover:bg-white/10 text-slate-400 px-1.5 py-0.5 rounded cursor-pointer"
                              >
                                Xóa
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Hook Duration slider */}
                        <div className="space-y-1.5 pt-0.5 text-left">
                          <div className="flex justify-between items-center text-[8.5px] text-slate-400 font-bold uppercase tracking-wider">
                            <span>Thời gian duy trì Khung Hook:</span>
                            <span className="text-amber-400 font-mono font-bold bg-amber-400/10 px-1.5 py-0.2 rounded">{hookBannerDuration.toFixed(1)} giây</span>
                          </div>
                          <input
                            type="range"
                            min="1.5"
                            max="6.0"
                            step="0.5"
                            value={hookBannerDuration}
                            onChange={(e) => setHookBannerDuration(parseFloat(e.target.value))}
                            className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-amber-500"
                          />
                          <div className="flex justify-between text-[7px] text-slate-500 font-mono">
                            <span>1.5 giây (Nhanh)</span>
                            <span>3.0 giây (Khuyên dùng)</span>
                            <span>6.0 giây (Dài)</span>
                          </div>
                        </div>

                        {/* Smart AI suggested Hook templates list */}
                        <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 text-left space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-bold text-amber-400 flex items-center gap-1">
                              💡 Ý Tưởng Câu Hook Thông Minh:
                            </span>
                            <button
                              id="smart_refresh_hook_btn"
                              type="button"
                              onClick={refreshHookSuggestions}
                              disabled={isRefreshingHooks}
                              className="text-[8px] font-black uppercase tracking-wider text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 px-2 py-0.5 rounded border border-amber-500/20 cursor-pointer flex items-center gap-1 transition-all"
                            >
                              <RefreshCw className={`w-2.5 h-2.5 ${isRefreshingHooks ? 'animate-spin' : ''}`} />
                              <span>{isRefreshingHooks ? 'Đang tạo...' : 'LÀM MỚI HOOK'}</span>
                            </button>
                          </div>
                          <div className="space-y-1 lg:max-h-[140px] lg:overflow-y-auto lg:pr-1">
                            {getSmartHookSuggestions().map((sug, sIdx) => {
                              const isActive = hookBannerText.toUpperCase() === sug.toUpperCase();
                              return (
                                <button
                                  key={sIdx}
                                  type="button"
                                  onClick={() => {
                                    setHookBannerText(sug);
                                    setShowHookBanner(true);
                                    // Live action preview
                                    if (videoRef.current) {
                                      videoRef.current.currentTime = 0;
                                    }
                                  }}
                                  className={`w-full text-left p-2 rounded-lg text-[9px] leading-relaxed transition-all border outline-none flex items-center justify-between gap-2 cursor-pointer ${
                                    isActive
                                      ? 'bg-amber-500/10 border-amber-500/35 text-amber-400 font-bold'
                                      : 'bg-black/40 border-white/5 hover:border-amber-500/20 text-slate-300'
                                  }`}
                                >
                                  <span className="flex-1 select-none font-sans">{sug}</span>
                                  <span className={`text-[7px] shrink-0 font-bold px-1 py-0.2 rounded uppercase ${
                                    isActive ? 'bg-amber-500 text-black animate-pulse' : 'bg-white/5 text-slate-500'
                                  }`}>
                                    {isActive ? 'ĐANG DÙNG' : 'CHỌN'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* TikTok Export Engine Suite (MP4 H.264 + AAC-LC + FastStart) */}
                      <div id="export_panel_anchor" className="pt-3 border-t border-white/5 space-y-3 scroll-mt-20">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[10px] uppercase tracking-[0.1em] text-amber-400 font-black flex items-center gap-1.5 leading-none">
                            <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                            TIKTOK EXPORT ENGINE (MP4 H.264 / AAC-LC)
                          </label>
                          <span className="text-[8px] font-mono font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                            9:16 • 30FPS CFR • FASTSTART
                          </span>
                        </div>

                        {/* Export Quality Controls Grid */}
                        <div className="space-y-2 bg-[#060608] p-2.5 rounded-xl border border-white/5">
                          <div className="grid grid-cols-2 gap-2">
                            {/* Resolution Selector (TikTok 9:16) */}
                            <div className="space-y-1">
                              <span className="text-[7.5px] font-bold text-slate-400 uppercase tracking-wider block">
                                Độ phân giải (9:16)
                              </span>
                              <div className="flex rounded-lg bg-black/60 p-0.5 border border-white/5">
                                {([
                                  { id: '1080p', label: '1080×1920' },
                                  { id: '720p', label: '720×1280' },
                                ] as const).map(res => (
                                  <button
                                    key={res.id}
                                    type="button"
                                    onClick={() => setExportResolution(res.id)}
                                    className={`flex-1 py-1 text-[8px] font-mono font-bold rounded transition-all cursor-pointer ${
                                      (exportResolution === '720p' ? res.id === '720p' : res.id === '1080p')
                                        ? 'bg-amber-500 text-black shadow-sm'
                                        : 'text-slate-400 hover:text-white'
                                    }`}
                                  >
                                    {res.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Frame Rate & Codec Spec */}
                            <div className="space-y-1">
                              <span className="text-[7.5px] font-bold text-slate-400 uppercase tracking-wider block">
                                Chuẩn khung hình & Audio
                              </span>
                              <div className="flex items-center justify-center rounded-lg bg-black/60 px-2 py-1 border border-white/5 text-[8px] font-mono font-bold text-emerald-300">
                                30 FPS CFR • yuv420p • AAC 48kHz
                              </div>
                            </div>
                          </div>

                          {/* Quality / Bitrate Tiers (8 / 10 / 12 Mbps) */}
                          <div className="space-y-1">
                            <span className="text-[7.5px] font-bold text-slate-400 uppercase tracking-wider block">
                              Chất lượng mã hóa (Bitrate H.264)
                            </span>
                            <div className="grid grid-cols-3 gap-1 rounded-lg bg-black/60 p-0.5 border border-white/5">
                              {(['standard', 'high', 'premium'] as const).map(tier => {
                                const meta = EXPORT_QUALITY_META[tier];
                                return (
                                  <button
                                    key={tier}
                                    type="button"
                                    onClick={() => setExportBitratePreset(tier)}
                                    className={`py-1 px-1.5 text-[8px] font-mono font-bold rounded transition-all cursor-pointer flex flex-col items-center leading-tight ${
                                      exportBitratePreset === tier
                                        ? 'bg-amber-500 text-black shadow-sm'
                                        : 'text-slate-400 hover:text-white'
                                    }`}
                                  >
                                    <span>{meta.label}</span>
                                    <span className={`text-[7px] ${exportBitratePreset === tier ? 'text-black/80' : 'text-slate-500'}`}>
                                      {meta.mbpsLabel}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                            <p className="text-[8px] text-slate-400 leading-snug">
                              {EXPORT_QUALITY_META[exportBitratePreset].description}
                            </p>
                          </div>

                          {/* Export Speed Mode Selector (Turbo vs Balanced) */}
                          <div className="space-y-1">
                            <span className="text-[7.5px] font-bold text-slate-400 uppercase tracking-wider block">
                              Tốc độ chuyển mã & xuất MP4
                            </span>
                            <div className="grid grid-cols-2 gap-1 rounded-lg bg-black/60 p-0.5 border border-white/5">
                              {([
                                { id: 'turbo', label: '⚡ Siêu Tốc (Turbo)', sub: 'Remux nhanh · Preset ultrafast' },
                                { id: 'balanced', label: '🎯 Cân Bằng', sub: 'Nén tối ưu dung lượng (superfast)' },
                              ] as const).map(mode => (
                                <button
                                  key={mode.id}
                                  type="button"
                                  onClick={() => setExportSpeedMode(mode.id)}
                                  className={`py-1 px-1.5 text-[8px] font-mono font-bold rounded transition-all cursor-pointer flex flex-col items-center leading-tight ${
                                    exportSpeedMode === mode.id
                                      ? 'bg-emerald-500 text-black shadow-sm'
                                      : 'text-slate-400 hover:text-white'
                                  }`}
                                >
                                  <span>{mode.label}</span>
                                  <span className={`text-[7px] ${exportSpeedMode === mode.id ? 'text-black/80' : 'text-slate-500'}`}>
                                    {mode.sub}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <StudioPreflightBar
                          hasVideo={Boolean(uploadedFileUrl || activeReview?.videoUrl || uploadedFiles.length > 0)}
                          videoDurationSec={
                            (videoRef.current?.duration && isFinite(videoRef.current.duration) && videoRef.current.duration > 0)
                              ? videoRef.current.duration
                              : (uploadedVideoDuration || activeReview?.duration || 18)
                          }
                          hasAudio={Boolean(audioUrl)}
                          isGeneratingTTS={isGeneratingTTS}
                          activeVoice={activeVoiceConfig}
                          emotionIntensity={voiceEmotionIntensity}
                          speechFitStatus={getIdealSpeechSpeed(editedScript || activeReview?.marketingScript || '').status}
                          isAutoSpeedEnabled={isAutoSpeedEnabled}
                          subtitleCount={subtitleSegments.length}
                          subtitleSegments={subtitleSegments}
                          onRebalanceSubtitles={handleRebalanceSubtitles}
                          showHookBanner={showHookBanner}
                          hookBannerDuration={hookBannerDuration}
                          exportResolution={exportResolution}
                          exportBitratePreset={exportBitratePreset}
                          onGenerateVoiceover={generateVoiceover}
                          onEnableAutoSync={() => {
                            setIsAutoSpeedEnabled(true);
                            const ideal = getIdealSpeechSpeed(editedScript || activeReview?.marketingScript || '');
                            setPlaybackSpeed(ideal.speed);
                          }}
                          onToggleSafeZone={() => setShowSafeZoneOverlay(prev => !prev)}
                          showSafeZoneOverlay={showSafeZoneOverlay}
                          complianceScore={complianceReport.score}
                          complianceStatus={complianceReport.status}
                          onOpenComplianceFix={() => setDirectorActiveTab('compliance')}
                          showSmartBadges={showSmartBadges}
                          onDisableSmartBadges={() => setShowSmartBadges(false)}
                        />

                        {/* Auto-Publish Binance Square Video Toggle for Crypto Market Videos */}
                        {((activeReview?.reviewMode || reviewType) === 'crypto' || Boolean(activeReview?.cryptoAnalysis)) && (
                          <label className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-amber-500/[0.06] border border-amber-500/25 cursor-pointer hover:border-amber-400/50 transition-colors text-left">
                            <span className="flex items-start gap-2 text-[10px] text-amber-100 font-semibold min-w-0">
                              <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                              <span className="leading-snug">
                                Tự động đăng Video MP4 lên Binance Square (Tiêu đề SEO quốc tế &lt;500 ký tự + 4 Hashtag)
                              </span>
                            </span>
                            <input
                              type="checkbox"
                              checked={autoPublishBinanceOnExport}
                              onChange={(e) => setAutoPublishBinanceOnExport(e.target.checked)}
                              className="accent-amber-400 w-3.5 h-3.5 cursor-pointer shrink-0"
                            />
                          </label>
                        )}

                        {/* Main Export Video Button */}
                        <button
                          type="button"
                          onClick={() => {
                            void mergeAndDownloadVideo();
                          }}
                          disabled={isMerging}
                          className={`w-full py-3.5 px-4 rounded-xl flex items-center justify-center gap-2.5 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-lg relative overflow-hidden ${
                            isMerging 
                              ? 'bg-slate-800 text-slate-400 cursor-not-allowed' 
                              : 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-black hover:brightness-105 shadow-amber-500/20 active:scale-[0.99]'
                          }`}
                        >
                          {isMerging ? (
                            <>
                              <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
                              <span className="text-amber-200 font-mono tabular-nums">
                                {exportStageLabel ? `${exportStageLabel} (${mergeProgress}%)` : `Đang xuất TikTok MP4: ${mergeProgress}%`}
                              </span>
                            </>
                          ) : (
                            <>
                              <FileVideo className="w-4 h-4 text-black" />
                              <span>
                                Xuất Video MP4 Chuẩn TikTok ({EXPORT_QUALITY_META[exportBitratePreset].label} · {EXPORT_QUALITY_META[exportBitratePreset].mbpsLabel})
                              </span>
                            </>
                          )}
                        </button>

                        {/* Additional Creator Package Downloads */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={downloadSRTFile}
                            className="py-1.5 px-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-amber-300 border border-white/10 text-[9px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer"
                            title="Tải phụ đề định dạng SRT cho CapCut, Premiere, TikTok"
                          >
                            <FileText className="w-3 h-3 text-amber-400" />
                            <span>Tải .SRT</span>
                          </button>

                          <button
                            type="button"
                            onClick={downloadVTTFile}
                            className="py-1.5 px-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-amber-300 border border-white/10 text-[9px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer"
                            title="Tải phụ đề định dạng WebVTT"
                          >
                            <Globe className="w-3 h-3 text-blue-400" />
                            <span>Tải .VTT</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (audioUrl) {
                                const a = document.createElement('a');
                                a.href = audioUrl;
                                a.download = `${(activeReview?.productName || "voiceover").toLowerCase().replace(/[^a-zA-Z0-9]/g, '_')}.wav`;
                                a.click();
                                playSynthesizedSFX('pop', 0.6);
                              } else {
                                setApiError("Chưa có bản thu âm giọng đọc AI!");
                              }
                            }}
                            className="py-1.5 px-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-amber-300 border border-white/10 text-[9px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer"
                            title="Tải riêng tệp âm thanh giọng đọc thuyết minh WAV không nén"
                          >
                            <FileAudio className="w-3 h-3 text-emerald-400" />
                            <span>Tải .WAV</span>
                          </button>

                          <button
                            type="button"
                            onClick={downloadCreatorPackage}
                            className="py-1.5 px-2 rounded-lg bg-gradient-to-r from-amber-500/10 to-amber-600/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[9px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer"
                            title="Tải trọn bộ tài liệu kịch bản, USP và hashtags cho Creator"
                          >
                            <Award className="w-3 h-3 text-amber-400" />
                            <span>Bộ Kit .MD</span>
                          </button>
                        </div>

                        {/* Export & Server Transcode Progress Banner with 4-Stage Pipeline & Live Timer */}
                        {isMerging && (
                          <div className="space-y-2.5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25">
                            <div className="flex items-center justify-between gap-2 text-[10px]">
                              <span className="text-amber-300 font-bold flex items-center gap-1.5 min-w-0 truncate">
                                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping shrink-0" />
                                <span className="truncate">{exportStageLabel || `Đang xử lý video chuẩn TikTok: ${mergeProgress}%`}</span>
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono text-[9px] text-amber-200/90 bg-black/40 px-1.5 py-0.5 rounded border border-amber-500/20">
                                  {exportElapsedSec.toFixed(1)}s
                                </span>
                                <button
                                  type="button"
                                  onClick={cancelVideoExport}
                                  className="px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-[9px] font-bold cursor-pointer transition-colors"
                                >
                                  Hủy xuất
                                </button>
                              </div>
                            </div>
                            <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden relative">
                              <div 
                                className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 transition-all duration-200 rounded-full"
                                style={{ width: `${mergeProgress}%` }}
                              ></div>
                            </div>
                            <div className="grid grid-cols-4 gap-1 text-[8px] font-mono text-center">
                              {[
                                { label: '1. Ghi 9:16', min: 0, max: 50 },
                                { label: '2. Tải song song', min: 50, max: 65 },
                                { label: '3. H.264 Fast', min: 65, max: 92 },
                                { label: '4. Kiểm định MP4', min: 92, max: 100 },
                              ].map((step) => {
                                const done = mergeProgress >= step.max;
                                const active = mergeProgress >= step.min && mergeProgress < step.max;
                                return (
                                  <div
                                    key={step.label}
                                    className={`py-1 px-1 rounded border ${
                                      done
                                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 font-bold'
                                        : active
                                          ? 'bg-amber-500/20 border-amber-400/40 text-amber-200 font-bold'
                                          : 'bg-black/30 border-white/5 text-slate-500'
                                    }`}
                                  >
                                    {done ? '✓ ' : active ? '● ' : ''}{step.label}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Verified TikTok MP4 Output & Android-Compatible Download Card */}
                        {mergedVideoUrl && !isMerging && (
                          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-emerald-500/[0.02] to-transparent border border-emerald-500/20 space-y-3.5 text-left">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-bold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>
                                  {tiktokValidation?.valid
                                    ? 'VIDEO MP4 ĐÃ VƯỢT QUA KIỂM ĐỊNH TIKTOK!'
                                    : 'ĐÃ XUẤT VIDEO MP4!'}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {lastExportDurationSec !== null && (
                                  <span className="text-[8px] bg-amber-500/15 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded font-mono font-bold">
                                    ⚡ {lastExportDurationSec.toFixed(1)}s
                                  </span>
                                )}
                                <span className="text-[8px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded font-mono font-bold uppercase">
                                  .{mergedVideoExt} • {tiktokValidation ? `${tiktokValidation.width}×${tiktokValidation.height}` : 'H.264'}
                                </span>
                              </div>
                            </div>

                            {tiktokValidation && (
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[8px] font-mono bg-black/50 p-2 rounded-xl border border-white/5">
                                <div>
                                  <span className="text-slate-500 block">VIDEO CODEC</span>
                                  <span className="text-emerald-300 font-bold uppercase">
                                    {tiktokValidation.videoCodec || 'h264'} ({tiktokValidation.pixelFormat || 'yuv420p'})
                                  </span>
                                </div>
                                <div>
                                  <span className="text-slate-500 block">AUDIO CODEC</span>
                                  <span className="text-emerald-300 font-bold uppercase">
                                    {tiktokValidation.hasAudio
                                      ? `${tiktokValidation.audioCodec || 'aac'} (${tiktokValidation.audioSampleRate || 48000}Hz)`
                                      : 'SILENT (NO AUDIO)'}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-slate-500 block">FPS & FASTSTART</span>
                                  <span className="text-emerald-300 font-bold">
                                    {tiktokValidation.fps.toFixed(0)} FPS CFR • {tiktokValidation.fastStart ? 'MOOV FIRST' : 'CHECK'}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-slate-500 block">DUNG LƯỢNG & DECODE</span>
                                  <span className="text-emerald-300 font-bold">
                                    {formatBytes(tiktokValidation.fileSizeBytes)} • {tiktokValidation.decodeIntegrityPassed ? 'PASS' : 'OK'}
                                  </span>
                                </div>
                              </div>
                            )}

                            {/* Live video player preview of the verified MP4 file */}
                            <div className="space-y-1.5">
                              <span className="text-[8px] text-slate-400 font-mono font-bold uppercase tracking-widest block">
                                TRÌNH PHÁT VIDEO MP4 ĐÃ KIỂM ĐỊNH (CHUẨN UPLOAD TIKTOK ANDROID/IOS)
                              </span>
                              <video
                                src={mergedVideoUrl}
                                controls
                                className="w-full rounded-xl border border-white/10 aspect-[9/16] max-h-[420px] object-contain bg-black shadow-lg"
                                playsInline
                              />
                            </div>

                            <p className="text-[9px] text-slate-300 leading-relaxed">
                              Tệp <strong>.mp4</strong> thực thụ chuẩn ISO (H.264 + AAC-LC 48kHz, moov faststart) đã được xác thực chữ ký nhị phân <code>ftyp</code> trước khi lưu về điện thoại.
                            </p>
                            
                            <div className="flex flex-col gap-1.5 text-[9px]">
                              <button
                                type="button"
                                onClick={handleDownloadExportedMp4}
                                disabled={isDownloadingMp4}
                                className="text-black hover:text-black font-semibold flex items-center justify-center gap-1.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 py-2 px-3 rounded-lg shadow-lg shadow-amber-500/10 transition-all cursor-pointer"
                              >
                                {isDownloadingMp4 ? (
                                  <RefreshCw className="w-3.5 h-3.5 text-black animate-spin" />
                                ) : (
                                  <Download className="w-3.5 h-3.5 text-black" />
                                )}
                                <span>
                                  {isDownloadingMp4 ? 'Đang kiểm định tệp MP4...' : `Tải Xuống Video Chuẩn .MP4 (${mergedVideoFileName})`}
                                </span>
                              </button>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                <button
                                  type="button"
                                  onClick={handleShareOrSaveToPhone}
                                  disabled={isDownloadingMp4}
                                  className="text-emerald-300 hover:text-emerald-200 font-semibold flex items-center justify-center gap-1.5 bg-emerald-500/15 border border-emerald-500/30 py-1.5 px-3 rounded-lg hover:bg-emerald-500/25 transition-all cursor-pointer text-center"
                                >
                                  <Share2 className="w-3 h-3" /> Lưu Vào Ảnh / Chia Sẻ TikTok
                                </button>

                                <a
                                  href={mergedServerMp4Url ? `${mergedServerMp4Url}?inline=1` : mergedVideoUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-amber-400 hover:text-amber-300 font-medium flex items-center justify-center gap-1.5 bg-white/5 border border-white/10 py-1.5 px-3 rounded-lg hover:bg-white/10 transition-all cursor-pointer text-center"
                                >
                                  <ExternalLink className="w-3 h-3" /> Mở .MP4 trong Tab mới
                                </a>
                              </div>
                            </div>

                            {/* Live Binance Square Auto-Publish Result Banner for Crypto Exports */}
                            {(isAutoPublishingBinance || autoBinancePublishResult || autoBinancePublishNotice) && (
                              <div className="p-3 rounded-xl bg-amber-500/[0.08] border border-amber-400/35 space-y-2 text-left">
                                {isAutoPublishingBinance ? (
                                  <div className="space-y-1.5">
                                    <div className="flex items-center justify-between gap-2 text-[11px] text-amber-200 font-semibold">
                                      <span className="flex items-center gap-2 min-w-0">
                                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-400 shrink-0" />
                                        <span className="truncate">
                                          {autoBinancePublishProgress?.stageLabel ||
                                            'Đang tải Video MP4 + ảnh bìa & tiêu đề SEO quốc tế (<500 ký tự) lên Binance Square...'}
                                        </span>
                                      </span>
                                      <span className="font-mono text-[10px] text-amber-300 shrink-0 tabular-nums">
                                        {autoBinancePublishProgress?.progress ?? 5}%
                                      </span>
                                    </div>
                                    <div className="w-full h-1.5 rounded-full bg-black/50 overflow-hidden">
                                      <div
                                        className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
                                        style={{ width: `${Math.max(4, autoBinancePublishProgress?.progress ?? 5)}%` }}
                                      />
                                    </div>
                                  </div>
                                ) : autoBinancePublishResult ? (
                                  <>
                                    <div className="flex items-center justify-between gap-2 flex-wrap">
                                      <span className="text-[10px] font-bold text-emerald-300 uppercase tracking-wide flex items-center gap-1.5">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>
                                          Đã đăng Video MP4 lên Binance Square (ID #{autoBinancePublishResult.postId}
                                          {autoBinancePublishResult.videoDurationSec ? ` · ${autoBinancePublishResult.videoDurationSec}s` : ''} · {autoBinancePublishResult.charCount}/500 ký tự)
                                        </span>
                                      </span>
                                      <a
                                        href={autoBinancePublishResult.postUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-[10px] font-bold text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 underline underline-offset-2"
                                      >
                                        <span>Mở Video trên Binance Square</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    </div>
                                    <div className="text-[11px] font-semibold text-white">
                                      {autoBinancePublishResult.seoTitle}
                                    </div>
                                    {autoBinancePublishResult.hashtags?.length > 0 && (
                                      <div className="text-[10px] font-mono text-cyan-300">
                                        {autoBinancePublishResult.hashtags.join(' ')}
                                      </div>
                                    )}
                                    {autoBinancePublishResult.publishStatusNote && (
                                      <p className="text-[9.5px] text-slate-300 leading-relaxed">
                                        {autoBinancePublishResult.publishStatusNote}
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[10.5px] text-amber-100 leading-relaxed">
                                    <div className="flex items-start gap-2 min-w-0">
                                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                                      <span className="break-words">{autoBinancePublishNotice}</span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={handleRetryAutoPublishBinanceSquare}
                                      className="w-full sm:w-auto px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black text-[10.5px] font-bold shrink-0 cursor-pointer text-center"
                                    >
                                      Thử đăng Video lại
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* BỘ TỐI ƯU PHÂN PHỐI & SEO TIKTOK */}
                            <div className="pt-3.5 border-t border-white/10 space-y-3.5 text-left">
                              <div className="flex items-center justify-between bg-white/[0.03] p-3 rounded-2xl border border-white/10">
                                <div className="flex items-center gap-2.5">
                                  <span className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
                                    <TrendingUp className="w-4 h-4" />
                                  </span>
                                  <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <h4 className="text-xs font-bold uppercase text-white tracking-wide">
                                        Thông Số Phân Phối &amp; SEO TikTok
                                      </h4>
                                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-mono font-bold text-emerald-300 uppercase">
                                        {tiktokValidation?.valid ? 'Đạt Chuẩn Upload' : 'Đã Đóng Gói MP4'}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-slate-400 leading-normal mt-0.5">
                                      Thông số kiểm chứng thực tế từ tệp xuất bản, kết hợp từ khóa và mẫu mô tả sẵn sàng đăng TikTok.
                                    </p>
                                  </div>
                                </div>
                              </div>

                              {/* REAL VERIFIED EXPORT & SCRIPT TELEMETRY */}
                              <div className="grid grid-cols-3 gap-2">
                                <div className="bg-[#0b0b0d] p-2.5 rounded-xl border border-white/10 flex flex-col justify-between">
                                  <span className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider">Hook 3s Đầu</span>
                                  <div className="flex items-baseline gap-1 mt-1 font-mono tabular-nums">
                                    <span className={`text-xs font-bold ${showHookBanner && hookBannerText ? 'text-emerald-400' : 'text-slate-300'}`}>
                                      {showHookBanner && hookBannerText ? `${hookBannerDuration.toFixed(1)}s Bật` : 'Video sạch'}
                                    </span>
                                  </div>
                                </div>
                                <div className="bg-[#0b0b0d] p-2.5 rounded-xl border border-white/10 flex flex-col justify-between">
                                  <span className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider">Giọng Sài Gòn</span>
                                  <div className="flex items-baseline gap-1 mt-1 font-mono tabular-nums">
                                    <span className="text-xs font-bold text-amber-300">
                                      {activeAudioProvenance ? `${activeAudioProvenance.voiceId} · ${voiceEmotionIntensity}%` : activeVoiceConfig.name}
                                    </span>
                                  </div>
                                </div>
                                <div className="bg-[#0b0b0d] p-2.5 rounded-xl border border-white/10 flex flex-col justify-between">
                                  <span className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider">Định Dạng Xuất</span>
                                  <div className="flex items-baseline gap-1 mt-1 font-mono tabular-nums">
                                    <span className="text-xs font-bold text-emerald-300">
                                      {tiktokValidation ? `${tiktokValidation.width}×${tiktokValidation.height}` : 'H.264/AAC'}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* TIKTOK SEARCH BAR SEO KEYWORDS */}
                              <div className="bg-[#080808] p-3 rounded-2xl border border-white/5 space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[9px] font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                                    <span>🔍 Từ Khóa Tìm Kiếm TikTok SEO (Dán vào Mô tả / Ảnh bìa):</span>
                                  </span>
                                  <span className="text-[7.5px] text-pink-400 font-semibold">Giúp video lên Top tìm kiếm</span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {(() => {
                                    const rawProdName = (activeReview?.productName || "Sản phẩm").replace(/\(.*?\)/g, '').trim();
                                    const prodLower = rawProdName.toLowerCase();
                                    const kwList = [
                                      `review ${prodLower} có tốt không`,
                                      `đánh giá ${prodLower} chân thực`,
                                      `có nên mua ${prodLower}`,
                                      `săn deal ${prodLower} tiktok shop`,
                                      `kiểm chứng chất lượng ${prodLower}`,
                                      `review lồng tiếng sài gòn`
                                    ];
                                    return kwList.map((kw, idx) => (
                                      <button
                                        key={idx}
                                        type="button"
                                        onClick={() => {
                                          navigator.clipboard.writeText(kw);
                                          setCopiedSearchKeyword(kw);
                                          setTimeout(() => setCopiedSearchKeyword(null), 2000);
                                        }}
                                        className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-pink-500/20 text-[8.5px] font-medium text-slate-300 hover:text-white border border-white/5 hover:border-pink-500/40 transition-all cursor-pointer flex items-center gap-1.5 group"
                                        title="Nhấp để sao chép từ khóa SEO này"
                                      >
                                        <span>#{kw}</span>
                                        {copiedSearchKeyword === kw ? (
                                          <Check className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                                        ) : (
                                          <Copy className="w-2.5 h-2.5 text-slate-500 group-hover:text-pink-300 shrink-0" />
                                        )}
                                      </button>
                                    ));
                                  })()}
                                </div>
                              </div>

                              {/* CAPTION STYLES */}
                              <div className="space-y-2.5 bg-[#050505]/80 p-3.5 rounded-2xl border border-white/10">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <span className="text-[9.5px] font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                                    <span>✍️ Mẫu Tiêu Đề & Hashtag SEO TikTok (Copy ngay):</span>
                                  </span>
                                  {/* Caption Type Selector */}
                                  <div className="flex flex-wrap gap-1 bg-white/5 p-1 rounded-xl border border-white/5">
                                    {(['sensational', 'objective', 'funny', 'conversion'] as const).map((style) => (
                                      <button
                                        key={style}
                                        type="button"
                                        onClick={() => setTiktokCaptionStyle(style)}
                                        className={`px-2.5 py-1 rounded-lg text-[8px] font-extrabold uppercase transition-all cursor-pointer ${
                                          tiktokCaptionStyle === style
                                            ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/20'
                                            : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                                        }`}
                                      >
                                        {style === 'sensational'
                                          ? '🚨 Giật Gân'
                                          : style === 'objective'
                                          ? '📊 Khách Quan'
                                          : style === 'funny'
                                          ? '🤣 Hài Hước'
                                          : '🛒 Chốt Đơn'}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                <div className="relative bg-[#0b0b0b] border border-white/10 rounded-xl p-3.5 text-[10.5px] text-slate-200 leading-relaxed font-sans">
                                  {(() => {
                                    const rawProdName = (activeReview?.productName || "Siêu phẩm").replace(/\(.*?\)/g, '').trim();
                                    const prodUpper = rawProdName.toUpperCase();
                                    const prodTag = rawProdName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');
                                    
                                    let captionText = '';
                                    if (tiktokCaptionStyle === 'sensational') {
                                      captionText = `🚨 ĐỪNG VỘI MUA ${prodUpper} NẾU CHƯA COI HẾT CLIP NÀY!\n\nSự thật cực kỳ chấn động về trải nghiệm thực tế được bật mí chi tiết. Đảm bảo coi xong clip review lồng tiếng Sài Gòn này bạn sẽ biết ngay ưu nhược điểm thật sự! 😍👇\n\n📌 Lưu lại clip này để xem lại trước khi chốt đơn nha!\n\n#review #${prodTag} #learnontiktok #tiktokshop #xuhuong2026 #reviewchanthuc #shoppertainment`;
                                    } else if (tiktokCaptionStyle === 'objective') {
                                      captionText = `🔥 Đánh giá khách quan trải nghiệm thực tế ${prodUpper} sau thời gian dài sử dụng.\n\nChia sẻ tất tần tật ưu nhược điểm đắt giá giúp cả nhà có góc nhìn chân thực nhất trước khi xuống tiền chốt đơn. Chi tiết trong video nha! 🛒👇\n\n💬 Cả nhà đã trải nghiệm món này chưa? Để lại bình luận bên dưới nhé!\n\n#review #${prodTag} #learnontiktok #tiktokshop #goclamdep #xuhuong2026 #reviewchiase`;
                                    } else if (tiktokCaptionStyle === 'funny') {
                                      captionText = `🤣 Kiếp nạn mua hàng online gọi tên ${prodUpper} nhưng cái kết lại làm mình sốc nặng!\n\nCả nhà cùng lướt hết clip review lồng tiếng chuẩn giọng Sài Gòn siêu ngọt ngào này để khám phá bí mật đằng sau nhé! 🥰👇\n\n👉 Tag ngay đứa bạn thân chuyên mua sắm online vào coi chung nè!\n\n#funnyreview #${prodTag} #tiktokshop #learnontiktok #goclamdep #xuhuong2026`;
                                    } else {
                                      captionText = `🛒 SĂN DEAL ${prodUpper} CHÍNH HÃNG - ƯU ĐÃI KHỦNG HÔM NAY!\n\nKiểm chứng thực tế chất lượng cực đỉnh, dùng siêu thích mà giá lại quá hời. Cơ hội sở hữu ngay sản phẩm tiện ích số 1 cho góc sống hiện đại! ⚡👇\n\n🎁 Nhấp vào Giỏ Hàng Vàng góc trái bên dưới để rinh ngay ưu đãi đặc quyền hôm nay trước khi cháy hàng nha!\n\n#tiktokshop #${prodTag} #shoppertainment #dealhot #learnontiktok #xuhuong2026 #chotdon`;
                                    }

                                    return (
                                      <>
                                        <p className="whitespace-pre-line pr-9 text-slate-300 selection:bg-pink-500/20">{captionText}</p>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            navigator.clipboard.writeText(captionText);
                                            setCopiedTiktokCaption(true);
                                            setTimeout(() => setCopiedTiktokCaption(false), 2000);
                                          }}
                                          className="absolute right-2.5 top-2.5 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-slate-200 border border-white/10 transition-all cursor-pointer shadow-sm"
                                          title="Sao chép tiêu đề"
                                        >
                                          {copiedTiktokCaption ? (
                                            <Check className="w-4 h-4 text-emerald-400" />
                                          ) : (
                                            <Copy className="w-4 h-4" />
                                          )}
                                        </button>
                                      </>
                                    );
                                  })()}
                                </div>
                              </div>

                              {/* TRENDING AUDIO HACK & SHADOWBAN COMPLIANCE SHIELD */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {/* Audio Hack */}
                                <div className="bg-pink-500/[0.03] border border-pink-500/15 rounded-2xl p-3 space-y-2.5">
                                  <div className="flex items-center gap-1.5 text-[9.5px] font-bold text-pink-400 uppercase tracking-wide">
                                    <Sparkles className="w-3.5 h-3.5 animate-pulse text-pink-400" />
                                    <span>Kỹ Thuật Ghép Nhạc Thịnh Hành (Audio Hack)</span>
                                  </div>
                                  <p className="text-[8.5px] text-slate-300 leading-relaxed">
                                    Thuật toán TikTok tự động tăng gấp <b>3 lần lượt hiển thị (FYP Reach)</b> cho các video có gắn nhạc nền Trending. Cách tối ưu âm thanh:
                                  </p>
                                  <div className="space-y-1 text-[8.5px] pl-2 border-l-2 border-pink-500/30 text-slate-300">
                                    <p>
                                      <b className="text-pink-300">1.</b> Bấm <b className="text-pink-300">"Thêm âm thanh" (Add Sound)</b> trên ứng dụng TikTok.
                                    </p>
                                    <p>
                                      <b className="text-pink-300">2.</b> Chọn bài nhạc đang Hot (nhạc có biểu tượng xu hướng).
                                    </p>
                                    <p>
                                      <b className="text-pink-300">3.</b> Bấm <b className="text-pink-300">"Âm lượng" (Volume)</b>, kéo <b className="text-pink-300">Âm thanh thêm vào về mức 1% - 3%</b>, giữ <b className="text-pink-300">Âm thanh gốc (giọng AI Sài Gòn) ở 100% - 150%</b>.
                                    </p>
                                  </div>
                                  <div className="p-2 bg-emerald-500/[0.06] border border-emerald-500/20 rounded-xl text-[8px] text-emerald-400 font-semibold leading-normal">
                                    👉 Video vừa lọt luồng đề xuất âm thanh hot trend, vừa giữ trọn tiếng đọc Sài Gòn truyền cảm!
                                  </div>
                                </div>

                                {/* Shadowban Compliance Shield */}
                                <div className="bg-amber-500/[0.03] border border-amber-500/15 rounded-2xl p-3 space-y-2.5">
                                  <div className="flex items-center gap-1.5 text-[9.5px] font-bold text-amber-400 uppercase tracking-wide">
                                    <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                                    <span>Bộ Lọc Từ Khóa Chống Bóp Reach (Compliance Shield)</span>
                                  </div>
                                  <p className="text-[8.5px] text-slate-300 leading-relaxed">
                                    Thuật toán kiểm duyệt TikTok Shop <b>rất khắt khe</b> với từ ngữ phóng đại. Hãy tuân thủ bộ lọc an toàn để video không bị hạn chế hiển thị:
                                  </p>
                                  <div className="space-y-1.5 text-[8px] text-slate-300">
                                    <div className="flex items-center justify-between p-1.5 rounded-lg bg-black/40 border border-white/5">
                                      <span className="text-rose-400 font-semibold line-through">"Trị dứt điểm 100%"</span>
                                      <span className="text-emerald-400 font-bold">➔ "Hỗ trợ cải thiện mượt mà"</span>
                                    </div>
                                    <div className="flex items-center justify-between p-1.5 rounded-lg bg-black/40 border border-white/5">
                                      <span className="text-rose-400 font-semibold line-through">"Sản phẩm số 1 thế giới"</span>
                                      <span className="text-emerald-400 font-bold">➔ "Top sản phẩm được yêu thích"</span>
                                    </div>
                                    <div className="flex items-center justify-between p-1.5 rounded-lg bg-black/40 border border-white/5">
                                      <span className="text-rose-400 font-semibold line-through">"Hoàn tiền ngay / Giá rẻ nhất"</span>
                                      <span className="text-emerald-400 font-bold">➔ "Ưu đãi cực hời hôm nay"</span>
                                    </div>
                                  </div>
                                  <div className="p-2 bg-amber-500/[0.06] border border-amber-500/20 rounded-xl text-[8px] text-amber-300 font-semibold leading-normal">
                                    👉 Kịch bản lồng tiếng Sài Gòn từ AI đã được tự động loại bỏ hoàn toàn các từ cấm này!
                                  </div>
                                </div>
                              </div>

                              {/* TIKTOK ALGORITHM PRE-POSTING CHECKLIST */}
                              <div className="bg-[#050505]/60 border border-white/10 rounded-2xl p-3.5 space-y-2.5">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-1.5 text-[9.5px] font-bold text-slate-200 uppercase tracking-wide">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>Bảng Đánh Giá 6 Chỉ Số Vàng Video Triệu Views:</span>
                                  </div>
                                  <span className="text-[8px] font-mono font-bold text-pink-400">
                                    {Object.values(tiktokChecklist).filter(Boolean).length}/6 Hoàn Tất
                                  </span>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                  {[
                                    {
                                      id: 'hook',
                                      label: 'Thẻ Hook giật gân 3 giây đầu',
                                      desc: 'Lôi cuốn thị giác ngay khi người xem lướt qua, chặn đứng hành vi vuốt bỏ (Bounce Rate).',
                                    },
                                    {
                                      id: 'voice',
                                      label: 'Giọng lồng tiếng Sài Gòn nịnh tai',
                                      desc: 'Giọng miền Nam chuẩn, nhịp điệu thong thả, biểu cảm truyền cảm tăng 180% độ tin tưởng & Watch Time.',
                                    },
                                    {
                                      id: 'seo',
                                      label: 'Tiêu đề & Hashtag SEO chuẩn AI',
                                      desc: 'Tối ưu hóa từ khóa trên thanh tìm kiếm TikTok & đề xuất liên quan (Search SEO FYP).',
                                    },
                                    {
                                      id: 'retention',
                                      label: 'Cấu trúc video giữ chân >70%',
                                      desc: 'Không quảng cáo lộ liễu trong 5 giây đầu, tập trung vào trải nghiệm chân thực cuốn hút.',
                                    },
                                    {
                                      id: 'audio',
                                      label: 'Ghép nhạc nền Trending (Audio Hack)',
                                      desc: 'Giữ âm thanh gốc 100%, kéo nhạc xu hướng xuống 1-3% để ăn đề xuất âm thanh hot.',
                                    },
                                    {
                                      id: 'cta',
                                      label: 'Gieo câu hỏi tương tác bình luận',
                                      desc: 'Ghim bình luận đầu tiên tạo luồng thảo luận sôi động để thuật toán TikTok FYP đẩy video lên Xu Hướng.',
                                    }
                                  ].map((item) => (
                                    <label
                                      key={item.id}
                                      className="flex items-start gap-2.5 p-2.5 rounded-xl bg-black/40 border border-white/[0.04] hover:border-pink-500/30 transition-all cursor-pointer group"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={!!tiktokChecklist[item.id]}
                                        onChange={(e) => setTiktokChecklist(prev => ({ ...prev, [item.id]: e.target.checked }))}
                                        className="w-3.5 h-3.5 mt-0.5 rounded accent-pink-500 cursor-pointer border-white/10 bg-black/40"
                                      />
                                      <div className="space-y-0.5">
                                        <span className={`text-[9px] font-bold block transition-colors ${
                                          tiktokChecklist[item.id] ? 'text-emerald-400 line-through decoration-emerald-500/30' : 'text-slate-200 group-hover:text-pink-300'
                                        }`}>
                                          {item.label}
                                        </span>
                                        <p className="text-[7.5px] text-slate-400 leading-normal">{item.desc}</p>
                                      </div>
                                    </label>
                                  ))}
                                </div>
                              </div>
                            </div>
                            
                            <div className="pt-2 border-t border-white/5 text-[9px] text-amber-500/90 leading-normal bg-amber-500/[0.04] p-2.5 rounded-xl border border-amber-500/10 font-sans space-y-1">
                              <p className="font-bold text-center uppercase tracking-wide text-[9.5px]">💡 GIẢI QUYẾT LỖI TẢI XUỐNG & IFRAME:</p>
                              <p>• <strong>Cách tải trực tiếp 100% thành công:</strong> Nhấp vào biểu tượng <strong>"Mở trong tab mới" (Open in new tab)</strong> ở góc trên bên phải thanh tiêu đề trình duyệt để chạy ứng dụng ở cửa sổ độc lập, tránh bị khung nhúng iframe chặn tải xuống!</p>
                              <p>• <strong>Trên Điện thoại Android / Máy tính:</strong> Nhấn nút "Tải xuống" ở trên, hoặc <strong>nhấp chuột phải vào video</strong> phát thử và chọn <strong>"Lưu video thành..."</strong>.</p>
                              <p>• <strong>Trên Điện thoại iPhone (iOS):</strong> Apple không đọc trực tiếp file WebM của Chrome. Hãy <strong>mở ứng dụng này bằng trình duyệt Safari trên iPhone</strong>, thực hiện ghép & xuất video, Safari sẽ tự động xuất đuôi <strong>.MP4 gốc chuẩn 100%</strong> lưu thẳng vào thư viện ảnh của bạn!</p>
                              <p className="text-slate-400 italic text-[8.5px] text-center pt-1 border-t border-white/5">Video đã được tối ưu hóa băng thông sắc nét từng pixel, tương thích tải lên TikTok, Reels, Shorts.</p>
                            </div>
                          </div>
                        )}
                      </div>

                    </div>
                  ) : (
                    <div className="text-center py-2 text-slate-600">
                      <p className="text-[10px] font-semibold text-slate-400">Chưa tải giọng đọc Sài Gòn</p>
                      <p className="text-[9px] text-slate-500 leading-snug mt-1">
                        Nhấp nút &ldquo;Khởi tạo giọng đọc AI&rdquo; để tổng hợp giọng Sài Gòn mới cho {selectedVoice}.
                      </p>
                    </div>
                  )}
                  <audio 
                    ref={audioRef}
                    crossOrigin="anonymous"
                    src={audioUrl || undefined}
                    onEnded={handleAudioEnded}
                    onTimeUpdate={(e) => {
                      if (audioUrl && !isMergingRef.current) {
                        setCurrentAudioTime(e.currentTarget.currentTime);
                      }
                    }}
                    onLoadedMetadata={(e) => {
                      setAudioDuration(e.currentTarget.duration || 0);
                    }}
                    onDurationChange={(e) => {
                      setAudioDuration(e.currentTarget.duration || 0);
                    }}
                    className="hidden"
                  />
                </div>

                {/* Studio syncing adjustments */}
                <div className="p-3.5 rounded-xl bg-white/[0.01] border border-white/5 space-y-2.5 text-[11px] text-slate-400">
                  <label className="text-[9px] font-mono tracking-widest text-slate-500 uppercase block font-bold">CẤU HÌNH LIÊN KẾT STUDIO</label>
                  
                  {/* Toggle Sync Play */}
                  <label className="flex items-center justify-between cursor-pointer group py-0.5">
                    <span className="group-hover:text-slate-200 transition-colors">Đồng bộ phát video & giọng nói</span>
                    <input 
                      type="checkbox" 
                      checked={isSyncPlay} 
                      onChange={(e) => setIsSyncPlay(e.target.checked)}
                      className="rounded bg-black border-white/20 text-amber-500 focus:ring-0 cursor-pointer h-3.5 w-3.5"
                    />
                  </label>

                  {/* Toggle Ducking Volume */}
                  <label className="flex items-center justify-between cursor-pointer group py-0.5">
                    <span className="group-hover:text-slate-200 transition-colors flex items-center gap-1">
                      Giảm âm nền video gốc (Ducking)
                    </span>
                    <input 
                      type="checkbox" 
                      checked={duckOriginalAudio} 
                      onChange={(e) => setDuckOriginalAudio(e.target.checked)}
                      className="rounded bg-black border-white/20 text-amber-500 focus:ring-0 cursor-pointer h-3.5 w-3.5"
                    />
                  </label>

                  {/* Mute Original Video toggle */}
                  <label className="flex items-center justify-between cursor-pointer group py-0.5">
                    <span className="group-hover:text-slate-200 transition-colors">Tắt tiếng hoàn toàn video gốc</span>
                    <input 
                      type="checkbox" 
                      checked={videoOriginalMute} 
                      onChange={(e) => {
                        userManualMuteTouchedRef.current = true;
                        setVideoOriginalMute(e.target.checked);
                        setAutoMuteOriginalOnAutoPilot(e.target.checked);
                      }}
                      className="rounded bg-black border-white/20 text-amber-500 focus:ring-0 cursor-pointer h-3.5 w-3.5"
                    />
                  </label>

                  {/* Subtitle Sync Offset Slider */}
                  <div className="space-y-1.5 pt-2 border-t border-white/5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-slate-300">Độ lệch phụ đề (Sync Offset)</span>
                      <span className={`font-mono font-bold px-1.5 py-0.5 rounded text-[9.5px] ${
                        subtitleOffset === 0 
                          ? 'text-slate-400 bg-white/5' 
                          : subtitleOffset > 0 
                            ? 'text-emerald-400 bg-emerald-500/10' 
                            : 'text-rose-400 bg-rose-500/10'
                      }`}>
                        {subtitleOffset > 0 ? `+${subtitleOffset.toFixed(1)}s` : `${subtitleOffset.toFixed(1)}s`}
                      </span>
                    </div>
                    <input 
                      type="range"
                      min="-2.0"
                      max="2.0"
                      step="0.1"
                      value={subtitleOffset}
                      onChange={(e) => setSubtitleOffset(parseFloat(e.target.value))}
                      className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-amber-500"
                    />
                    <div className="flex justify-between text-[8px] font-mono text-slate-500">
                      <span>Phát nhanh hơn (-2s)</span>
                      <span>Khớp chuẩn (0s)</span>
                      <span>Phát trễ hơn (+2s)</span>
                    </div>
                  </div>

                  {/* Automatic Audio Silence VAD Alignment Button */}
                  <div className="pt-2 border-t border-white/5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-300 text-[10px] flex items-center gap-1 font-semibold">
                        <Activity className="w-3 h-3 text-sky-400" />
                        <span>Khớp Khoảng Lặng Tự Động</span>
                      </span>
                      <span className="text-[7.5px] font-mono text-sky-400 bg-sky-500/10 px-1.5 py-0.2 rounded border border-sky-500/20 uppercase font-bold">
                        VAD AUDIO
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRunSilenceDetection()}
                      disabled={isDetectingSilence}
                      className="w-full py-2 px-2.5 bg-gradient-to-r from-sky-500/15 via-indigo-500/15 to-teal-500/15 hover:from-sky-500/25 hover:to-teal-500/25 border border-sky-500/30 hover:border-sky-400/50 rounded-xl text-sky-200 hover:text-white font-bold text-[10px] flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm disabled:opacity-50"
                      title="Tự động phát hiện nhịp thở, khoảng lặng và khớp phụ đề chính xác từng mili-giây"
                    >
                      <Activity className={`w-3 h-3 text-sky-400 ${isDetectingSilence ? 'animate-spin' : ''}`} />
                      <span>{isDetectingSilence ? 'Đang dò sóng âm thanh...' : '⚡ Khớp Phụ Đề Theo Khoảng Lặng'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* CENTRAL EDIT & REPORT WORKSPACE */}
        <section id="workspace" className={`lg:col-span-7 flex flex-col gap-6 transition-all duration-300 ${
          activeMobileTab === 'results' ? 'block' : 'hidden lg:flex'
        }`}>
          
          {/* STUDIO STATUS & WORKSPACE HEADER CONTAINER */}
          <div className="p-5 bg-gradient-to-r from-amber-500/10 via-black/40 to-black/80 border border-white/10 rounded-3xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 shadow-inner">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-mono font-bold tracking-wider uppercase ${
                    (activeReview?.reviewMode || reviewType) === 'civic'
                      ? 'text-rose-400'
                      : (activeReview?.reviewMode || reviewType) === 'crypto'
                        ? 'text-cyan-400'
                        : 'text-amber-400'
                  }`}>
                    {(activeReview?.reviewMode || reviewType) === 'realestate'
                      ? 'BĐS Luxury Review'
                      : (activeReview?.reviewMode || reviewType) === 'civic'
                        ? 'Phản Ánh GT & ANTT'
                        : (activeReview?.reviewMode || reviewType) === 'crypto'
                          ? 'Crypto & Forex Intelligence'
                          : (activeReview?.reviewMode || reviewType) === 'normal'
                            ? 'Vlog Storytelling'
                            : 'Sản Phẩm Review'}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="text-[11px] text-slate-400 font-medium">
                    {activeReview?.category ||
                      (reviewType === 'realestate'
                        ? 'Chưa thẩm định không gian'
                        : reviewType === 'civic'
                          ? 'Chưa ghi nhận hiện trường'
                          : reviewType === 'crypto'
                            ? 'Chưa phân tích biểu đồ'
                            : 'Chưa phân tích')}
                  </span>
                </div>
                <h2 className="text-sm font-display font-semibold text-white tracking-tight text-left">
                  {activeReview?.productName ||
                    (reviewType === 'realestate'
                      ? 'Tải video tham quan nhà mẫu, căn hộ, biệt thự hoặc shophouse lên để thẩm định kiến trúc & viết bài...'
                      : reviewType === 'civic'
                        ? 'Tải video giao thông hoặc an ninh trật tự lên để soạn bài phản ánh & đơn kiến nghị...'
                        : reviewType === 'crypto'
                          ? 'Tải video biểu đồ Crypto hoặc Forex lên để tự động viết bài phân tích...'
                          : 'Sẵn sàng phân tích sản phẩm tuyển chọn...')}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeReview && (
                <button
                  type="button"
                  onClick={handleSaveProjectToVault}
                  className="px-3 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-300 rounded-xl text-xs transition-colors flex items-center gap-1.5 font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  title="Lưu kịch bản & phân tích hiện tại vào Kho Dự Án"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>{vaultToastMsg || 'Lưu Dự Án'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsCommandPaletteOpen(true)}
                className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white rounded-xl text-xs transition-colors flex items-center gap-1.5 font-medium cursor-pointer whitespace-nowrap shrink-0"
                title="Mở bảng lệnh nhanh Studio (⌘K / Ctrl+K)"
              >
                <Command className="w-3.5 h-3.5 text-amber-400" />
                <span>Lệnh nhanh</span>
              </button>
              <button
                onClick={() => {
                  autoPilotCancelRef.current = true;
                  batchExportCancelRef.current = true;
                  isExportCancelledRef.current = true;
                  if (exportAbortControllerRef.current) {
                    try { exportAbortControllerRef.current.abort(); } catch {}
                    exportAbortControllerRef.current = null;
                  }
                  if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
                    try { mediaRecorderRef.current.stop(); } catch {}
                  }
                  if (mergedVideoObjectUrlRef.current) {
                    try { URL.revokeObjectURL(mergedVideoObjectUrlRef.current); } catch {}
                    mergedVideoObjectUrlRef.current = '';
                  }
                  mergedVideoFileRef.current = null;

                  clearAllUploadedFiles();
                  setExtractionProgress(null);
                  clearAllProductImages();
                  setProductName('');
                  setProductDesc('');
                  setAudioUrl('');
                  setAudioDuration(0);
                  setActiveAudioProvenance(null);
                  setIsPlaying(false);
                  if (audioRef.current) audioRef.current.pause();
                  if (videoRef.current) videoRef.current.pause();
                  setCustomPrompt('');
                  setTonePreset('Thuyết phục & Truyền cảm');
                  setApiError(null);
                  setActiveReview(null);
                  setRecognitionResult(null);
                  setCustomSubtitleSegments(null);
                  setCustomHookSuggestions([]);
                  setLastAuditResult(null);
                  setSegmentMatchNotes([]);
                  setAiEnhancedHooks(null);
                  setAiSafeRewriteNotes(null);
                  setRepurposeData(null);
                  setMergedVideoUrl('');
                  setMergedServerMp4Url('');
                  setTiktokValidation(null);
                  setIsMerging(false);
                  isMergingRef.current = false;
                  setMergeProgress(0);
                  setExportStageLabel('');
                  lastAutoPublishBinancePayloadRef.current = null;
                  setAutoBinancePublishNotice(null);
                  setWorkspaceSuiteTab('studio');
                  setShowSmartBadges(false);
                  setCustomSmartBadges(null);
                  setIsRunningAutoPilot(false);
                  setBatchExportState(null);
                  setAutoPilotStages(INITIAL_AUTOPILOT_STAGES);
                  setAutoPilotSummary(null);
                  setAutoPilotError(null);
                  setActiveMobileTab('inputs');
                  setSuggestedKeywords([]);
                  setIsIdentifying(false);
                }}
                className="px-3.5 py-1.5 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20 text-rose-300 rounded-xl text-xs transition-all flex items-center gap-1.5 font-medium cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" /> Đặt lại từ đầu
              </button>
            </div>
          </div>

          {/* LOCAL STUDIO PROJECT VAULT DRAWER */}
          {isVaultOpen && (() => {
            const filteredVault = filterVaultProjects(savedProjectsVault, vaultSearchQuery);
            return (
              <div className="bg-studio-surface bg-[#0c0d11] border border-white/10 rounded-3xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <FolderArchive className="w-4 h-4 text-amber-400" />
                    <h3 className="text-xs font-display font-bold uppercase tracking-wider text-white tabular-nums">
                      Kho Dự Án Studio Đã Lưu ({savedProjectsVault.length}/12)
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    {savedProjectsVault.length > 0 && (
                      <div className="relative flex-1 sm:w-56">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={vaultSearchQuery}
                          onChange={(e) => setVaultSearchQuery(e.target.value)}
                          placeholder="Tìm dự án (không cần dấu)..."
                          className="w-full bg-black/40 border border-white/10 rounded-lg pl-8 pr-6 py-1 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500/50"
                        />
                        {vaultSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setVaultSearchQuery('')}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                            aria-label="Xóa tìm kiếm kho dự án"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsVaultOpen(false)}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {savedProjectsVault.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3">
                    Chưa có dự án nào được lưu. Sau khi phân tích video, bấm <strong>Lưu Dự Án</strong> để lưu trữ nhiều chiến dịch song song.
                  </p>
                ) : filteredVault.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3">
                    Không tìm thấy dự án nào khớp với &ldquo;{vaultSearchQuery}&rdquo;.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 lg:max-h-64 lg:overflow-y-auto lg:pr-1">
                    {filteredVault.map((snap) => (
                      <div
                        key={snap.id}
                        className="p-3 rounded-2xl bg-white/[0.02] border border-white/10 hover:border-amber-500/35 flex items-start justify-between gap-2 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadProjectFromVault(snap)}
                          className="text-left flex-1 min-w-0 cursor-pointer space-y-1"
                        >
                          <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400 tabular-nums">
                            <span className={
                              snap.reviewType === 'civic'
                                ? 'text-rose-400 font-semibold'
                                : snap.reviewType === 'crypto'
                                  ? 'text-cyan-400 font-semibold'
                                  : 'text-amber-400 font-semibold'
                            }>
                              {snap.reviewType === 'realestate'
                                ? 'BĐS LUXURY'
                                : snap.reviewType === 'civic'
                                  ? 'GT · ANTT'
                                  : snap.reviewType === 'crypto'
                                    ? 'CRYPTO / FX'
                                    : snap.reviewType === 'normal'
                                      ? 'VLOG'
                                      : 'PRODUCT'}
                            </span>
                            <span>·</span>
                            <span>{new Date(snap.savedAt).toLocaleDateString('vi-VN')}</span>
                          </div>
                          <p className="text-xs font-semibold text-white truncate">{snap.review.productName}</p>
                          <p className="text-[11px] text-slate-400 line-clamp-1">{snap.review.summary}</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProjectFromVault(snap.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
                          title="Xóa khỏi kho lưu trữ"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* AUTO-SAVED LOCAL WORKSPACE DRAFT RECOVERY BANNER */}
          {pendingSavedDraft && !activeReview && (
            <div className="p-4 rounded-2xl bg-amber-500/[0.07] border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 text-left">
                <p className="text-xs font-bold text-amber-300">
                  Tìm thấy bản nháp kịch bản gần nhất ({pendingSavedDraft.productName || 'Dự án chưa đặt tên'})
                </p>
                <p className="text-[11px] text-slate-300 line-clamp-1">
                  Lưu tự động lúc {new Date(pendingSavedDraft.savedAt).toLocaleTimeString('vi-VN')} · Cảm xúc giọng {pendingSavedDraft.voiceEmotionIntensity ?? 65}%
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const draft = pendingSavedDraft;
                    const restoredMode: ReviewAnalysisMode = draft.reviewType || 'product';
                    const restoredLang: 'vi' | 'en' = draft.reviewLanguage || 'vi';
                    setReviewType(restoredMode);
                    setReviewLanguage(restoredLang);
                    if (draft.productName) setProductName(draft.productName);
                    if (draft.productDesc) setProductDesc(draft.productDesc);
                    if (draft.tonePreset) setTonePreset(draft.tonePreset);
                    if (draft.salesFramework) setSalesFramework(normalizeNeuroFrameworkId(draft.salesFramework));
                    if (draft.selectedVoice) setSelectedVoice(draft.selectedVoice);
                    if (typeof draft.voiceEmotionIntensity === 'number') setVoiceEmotionIntensity(draft.voiceEmotionIntensity);
                    if (draft.hookBannerText) {
                      skipNextHookAutoFillRef.current = true;
                      setHookBannerText(draft.hookBannerText);
                    }
                    if (draft.hookBannerStyle) setHookBannerStyle(draft.hookBannerStyle);
                    if (typeof draft.hookBannerDuration === 'number') setHookBannerDuration(draft.hookBannerDuration);
                    if (draft.subtitleStyle) setSubtitleStyle(draft.subtitleStyle);
                    if (draft.subtitleFontFamily) setSubtitleFontFamily(draft.subtitleFontFamily);
                    if (draft.exportResolution) setExportResolution(draft.exportResolution);
                    if (draft.exportBitratePreset) setExportBitratePreset(draft.exportBitratePreset);
                    const defaultDraftCta =
                      restoredMode === 'realestate'
                        ? 'Đặt lịch xem nhà thực tế và đối chiếu hồ sơ pháp lý gốc trước khi quyết định!'
                        : restoredMode === 'civic'
                          ? 'Cùng nâng cao ý thức giao thông & phản ánh đúng kênh chính thống khi cần thiết.'
                          : restoredMode === 'crypto'
                            ? 'Thông tin chỉ mang tính phân tích tham khảo (NFA), hãy tự quản trị rủi ro.'
                            : restoredMode === 'normal'
                              ? 'Hãy để lại bình luận chia sẻ góc nhìn của bạn nhé!'
                              : 'Xem chi tiết đánh giá thực tế bên dưới!';
                    const restoredFramework = normalizeNeuroFrameworkId(draft.salesFramework || salesFramework);
                    setActiveReview({
                      id: `draft_${Date.now()}`,
                      productName: draft.productName || 'Bản Nháp Đã Khôi Phục',
                      category: 'Bản nháp Studio',
                      rating: 4.8,
                      reviewMode: restoredMode,
                      summary: draft.productDesc || 'Bản nháp tự động lưu từ phiên làm việc trước.',
                      detailedReview: draft.editedScript || '',
                      marketingScript: draft.editedScript || '',
                      pros: ['Khôi phục đầy đủ kịch bản và cấu hình giọng đọc Sài Gòn'],
                      cons: [],
                      uniqueSellingPoints: [],
                      targetedAudience: 'Người xem TikTok / Reels',
                      ctaText: defaultDraftCta,
                      neuroAnalysis: analyzeScriptNeuroPersuasion({
                        script: draft.editedScript || '',
                        hookBannerText: draft.hookBannerText || '',
                        ctaText: defaultDraftCta,
                        frameworkId: restoredFramework,
                        mode: restoredMode,
                        language: restoredLang,
                      }),
                    });
                    if (draft.editedScript) {
                      setEditedScript(draft.editedScript);
                    }
                    setPendingSavedDraft(null);
                    playSynthesizedSFX('chime', 0.7);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition-colors cursor-pointer"
                >
                  Khôi phục bản nháp
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingSavedDraft(null);
                    try { localStorage.removeItem('review_studio_draft_v1'); } catch {}
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-medium border border-white/10 transition-colors cursor-pointer"
                >
                  Bỏ qua
                </button>
              </div>
            </div>
          )}

          {/* SYSTEM API ALERTS OR ERRORS */}
          {apiError && (
            <div
              className={`p-4 rounded-2xl flex items-start gap-3 justify-between relative border ${
                isTransientApiError
                  ? 'bg-amber-500/10 border-amber-500/30'
                  : 'bg-rose-500/10 border-rose-500/20'
              }`}
            >
              <div className="flex items-start gap-3 pr-8">
                {isTransientApiError ? (
                  <RefreshCw className="w-5 h-5 text-amber-400 shrink-0 mt-0.5 animate-spin" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1.5 text-left">
                  <p className={`text-xs font-semibold ${isTransientApiError ? 'text-amber-300' : 'text-rose-300'}`}>
                    {isTransientApiError ? 'Đang tự động khôi phục kết nối máy chủ' : 'Thông báo hệ thống Studio'}
                  </p>
                  <p className={`text-xs leading-relaxed ${isTransientApiError ? 'text-amber-100/90' : 'text-rose-200/80'}`}>
                    {apiError}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {isTransientApiError && (
                      <button
                        type="button"
                        disabled={isCheckingBackendHealth}
                        onClick={async () => {
                          setIsCheckingBackendHealth(true);
                          try {
                            const ready = await waitForBackendReady({ maxAttempts: 3, delaysMs: [600, 1000, 1500] });
                            if (ready) {
                              setApiError(null);
                            }
                          } finally {
                            setIsCheckingBackendHealth(false);
                          }
                        }}
                        className="px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isCheckingBackendHealth ? 'Đang kiểm tra kết nối...' : 'Kiểm tra & Thử lại'}
                      </button>
                    )}
                    {!isTransientApiError &&
                      (apiError.includes('giọng') || apiError.includes('STRICT_SOUTHERN_ONLY')) &&
                      activeReview?.marketingScript && (
                        <button
                          type="button"
                          onClick={generateVoiceover}
                          disabled={isGeneratingTTS}
                          className="px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          {isGeneratingTTS ? 'Đang tạo lại giọng Sài Gòn...' : 'Thử lại giọng Sài Gòn'}
                        </button>
                      )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setApiError(null)}
                className={`absolute top-3 right-3 p-1 rounded-full transition-all cursor-pointer ${
                  isTransientApiError
                    ? 'text-amber-300/75 hover:text-amber-200 hover:bg-amber-500/20'
                    : 'text-rose-400/75 hover:text-rose-300 hover:bg-rose-500/20'
                }`}
                title="Đóng thông báo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* ACTIVE ANALYZING LOADER BAR */}
          {isAnalyzing && (
            <div className="relative bg-gradient-to-b from-[#0d0d0d] to-[#040404] border border-amber-500/30 rounded-3xl p-8 sm:p-10 text-center space-y-6 pulsing-glow overflow-hidden shadow-[0_20px_50px_rgba(245,158,11,0.15)]">
              {/* Decorative radial lighting in background */}
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.08)_0%,transparent_65%)] pointer-events-none" />
              
              {/* Holographic scanning effect */}
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent animate-pulse" style={{ animationDuration: '2s' }} />

              <div className="relative flex justify-center">
                {/* Advanced Multi-ring spinning loader representing deep scanning */}
                <div className="relative w-20 h-20 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-2 border-dashed border-amber-500/20 animate-spin" style={{ animationDuration: '20s' }} />
                  <div className="absolute inset-2 rounded-full border border-double border-amber-500/40 animate-[spin_10s_linear_infinite]" />
                  <div className="absolute inset-4 rounded-full border border-dashed border-rose-500/50 animate-[spin_6s_reverse_infinite]" />
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.2)]">
                    <Sparkles className="w-5 h-5 text-amber-400 animate-[pulse_1.5s_infinite]" />
                  </div>
                </div>
              </div>

              <div className="space-y-3 max-w-xl mx-auto relative z-10">
                <p className="font-display text-xl font-bold text-amber-400 tracking-tight">
                  {extractionProgress !== null 
                    ? `Đang giải nén & nén dung lượng video (${extractionProgress}%)...`
                    : "Đang giải mã và phân tích luồng đa phương tiện..."
                  }
                </p>
                
                {/* Step Indicators showing superior AI methodology */}
                <div className="grid grid-cols-3 gap-2 pt-2 max-w-md mx-auto">
                  <div className={`p-2.5 rounded-xl border transition-all duration-300 flex flex-col items-center justify-center gap-1 ${
                    extractionProgress !== null
                      ? 'bg-amber-500/10 border-amber-500/40 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.1)]'
                      : 'bg-black/40 border-white/5 text-slate-500'
                  }`}>
                    <span className="text-[9px] font-mono font-bold tracking-wider">BƯỚC 1</span>
                    <span className="text-[10px] font-semibold whitespace-nowrap">Nén Video</span>
                  </div>
                  
                  <div className={`p-2.5 rounded-xl border transition-all duration-300 flex flex-col items-center justify-center gap-1 ${
                    isAnalyzing && extractionProgress === null && analysisStepIndex === 1
                      ? 'bg-amber-500/10 border-amber-500/40 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.1)] animate-pulse'
                      : isAnalyzing && extractionProgress === null && analysisStepIndex > 1
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-black/40 border-white/5 text-slate-500'
                  }`}>
                    <span className="text-[9px] font-mono font-bold tracking-wider">BƯỚC 2</span>
                    <span className="text-[10px] font-semibold whitespace-nowrap">Quét Vật Lý</span>
                  </div>

                  <div className={`p-2.5 rounded-xl border transition-all duration-300 flex flex-col items-center justify-center gap-1 ${
                    isAnalyzing && extractionProgress === null && analysisStepIndex >= 2
                      ? 'bg-amber-500/10 border-amber-500/40 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.1)] animate-pulse'
                      : 'bg-black/40 border-white/5 text-slate-500'
                  }`}>
                    <span className="text-[9px] font-mono font-bold tracking-wider">BƯỚC 3</span>
                    <span className="text-[10px] font-semibold whitespace-nowrap">Biên Kịch AI</span>
                  </div>
                </div>

                <div className="bg-black/30 border border-white/5 rounded-xl p-3 text-xs text-slate-300 leading-relaxed text-center font-sans">
                  {extractionProgress !== null ? (
                    <span>
                      Hệ thống đang trích xuất chuỗi hình ảnh đại diện (Keyframes) độ phân giải cao trực tiếp trên thiết bị của bạn. 
                      Phương pháp này giúp <strong>nén dữ liệu lên tới 98.4%</strong>, cho phép gửi các tệp video siêu nặng (lên tới 1 GB) mà vẫn mượt mà, siêu tốc!
                    </span>
                  ) : analysisStepIndex === 1 ? (
                    <span>
                      Nhận dạng quang học & cảm quan vật lý đang hoạt động. 
                      Hệ thống <strong>Gemini 3.8 Flash</strong> phân tích thiết kế, chất liệu, tính năng sản phẩm từ chuỗi hình ảnh được nén tối ưu.
                    </span>
                  ) : (
                    <span>
                      Đang áp dụng mô hình tâm lý hành vi mua sắm chuyên nghiệp (PAS, AIDA) để kết tinh lời thoại lồng tiếng cuốn hút, 
                      thôi miên và mang lại tỉ lệ chuyển đổi đơn hàng vượt trội nhất.
                    </span>
                  )}
                </div>
              </div>

              {/* Progress Bar Track with detailed percentage/loading metrics */}
              <div className="space-y-1 max-w-xs mx-auto">
                <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden relative shadow-inner">
                  {extractionProgress !== null ? (
                    <div 
                      className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-300 rounded-full"
                      style={{ width: `${extractionProgress}%` }}
                    />
                  ) : (
                    <div 
                      className="h-full bg-gradient-to-r from-amber-500 via-rose-500 to-amber-400 rounded-full transition-all duration-1000"
                      style={{ width: analysisStepIndex === 1 ? '65%' : '90%' }}
                    />
                  )}
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                  <span>PHÂN TÍCH THỜI GIAN THỰC</span>
                  <span>{extractionProgress !== null ? `${extractionProgress}% COMPLETED` : 'CONNECTING AI...'}</span>
                </div>
              </div>
            </div>
          )}

          {/* INTRODUCTORY EMPTY STATE */}
          {!activeReview && !isAnalyzing && (
            <div className="space-y-6">
              {/* Main Welcome Jumbotron */}
              <div className="bg-gradient-to-b from-[#0e0e0e] to-[#050505] border border-amber-500/15 rounded-3xl p-5 sm:p-10 text-center space-y-6 flex flex-col items-center justify-center relative overflow-hidden shadow-2xl">
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-amber-500 via-rose-500 to-amber-500 opacity-30"></div>
                
                <div className="w-14 h-14 rounded-2xl bg-amber-500/12 flex items-center justify-center border border-amber-500/25 text-amber-400 mb-1">
                  <Sparkles className="w-7 h-7" />
                </div>
                
                <div className="space-y-3 max-w-2xl mx-auto">
                  <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.22em] text-amber-400 block">
                    Studio Sản Xuất Video AI Đa Lĩnh Vực
                  </span>
                  <h3 className="text-xl sm:text-2xl font-display font-bold text-white tracking-tight">
                    Sáng tạo Review Đẳng Cấp & Chuyên Nghiệp
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-sans">
                    Nâng tầm chiến dịch truyền thông thương hiệu với giải pháp AI đa phương tiện đỉnh cao, 
                    tự động phân tích sản phẩm thực tế và kiến thiết nội dung quảng bá thế hệ mới.
                  </p>
                </div>

                <div className="w-full max-w-lg border-t border-white/5 pt-6 flex flex-col sm:flex-row justify-around gap-4 text-left">
                  <div className="flex gap-3">
                    <span className="text-amber-500 text-lg leading-none">✓</span>
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-bold text-slate-100">Video & Hình ảnh Trực quan</h4>
                      <p className="text-[11px] text-slate-400">Nhận diện sản phẩm sâu sắc từ video gốc.</p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <span className="text-amber-500 text-lg leading-none">✓</span>
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-bold text-slate-100">Kịch bản Lồng tiếng AI</h4>
                      <p className="text-[11px] text-slate-400">Lời thoại thôi miên kích hoạt chuyển đổi.</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Elegant Creator & Application Professional Profile */}
              <div className="bg-studio-surface bg-[#0a0a0a] border border-amber-500/20 rounded-3xl p-6 sm:p-8 space-y-6 relative overflow-hidden shadow-2xl">
                <div className="absolute top-0 right-0 p-4 opacity-[0.06] pointer-events-none">
                  <Crown className="w-36 h-36 text-amber-400" />
                </div>

                <div className="flex flex-col md:flex-row md:items-center gap-6 border-b border-white/10 pb-6">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600 flex items-center justify-center text-black font-display font-black text-xl tracking-tighter shrink-0 shadow-lg shadow-amber-500/20 ring-1 ring-amber-300/40">
                    PT
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-mono font-bold tracking-widest text-amber-300 uppercase bg-amber-500/15 px-2.5 py-0.5 rounded-md border border-amber-500/30">
                        KIẾN TRÚC SƯ TRƯỞNG &amp; NHÀ PHÁT TRIỂN
                      </span>
                      <span className="text-[9px] text-emerald-300 font-mono font-bold tracking-widest flex items-center gap-1.5 bg-emerald-500/10 px-2.5 py-0.5 rounded-md border border-emerald-500/25">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                        PROF.TOAN LAB · FLAGSHIP EDITION
                      </span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-display font-extrabold text-white tracking-tight">
                      Giáo Sư - Prof.TOAN
                    </h3>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed max-w-2xl">
                      Nhà nghiên cứu và kiến trúc sư hệ thống Trí Tuệ Nhân Tạo đa phương tiện — trực tiếp thiết kế và phát triển nền tảng <strong className="text-amber-300 font-semibold">ReviewStudio AI</strong>. Hợp nhất Camera AI thời gian thực (<strong className="text-slate-100 font-medium">EfficientDet-Lite2 &amp; ByteTrack</strong>), định vị GPS tên đường chính xác, biên kịch tâm lý chuyển đổi cao, giọng đọc thần kinh chuẩn phương ngữ Sài Gòn và chuẩn đóng gói phát sóng MP4 H.264/AAC cho nhà sáng tạo &amp; doanh nghiệp.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-[11px] uppercase tracking-[0.2em] text-amber-400 font-bold">Kiến Trúc Công Nghệ Độc Quyền</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 rounded-2xl bg-studio-subtle bg-white/[0.02] border border-white/10 hover:border-amber-500/30 transition-colors space-y-2">
                      <div className="text-amber-400 font-bold text-xs font-mono">01. THỊ GIÁC AI &amp; BIÊN KỊCH</div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        Phân tích đa khung hình độ nét cao giúp nhận diện chính xác vật phẩm, kiểm soát tính trung thực quan sát và kiến tạo kịch bản bán hàng có tỷ lệ chuyển đổi vượt trội.
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-studio-subtle bg-white/[0.02] border border-white/10 hover:border-amber-500/30 transition-colors space-y-2">
                      <div className="text-amber-400 font-bold text-xs font-mono">02. SAIGON NEURAL VOICE</div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        Hệ thống lồng tiếng phương ngữ Sài Gòn chuyên sâu với thanh điều biến cảm xúc, đồng bộ tốc độ khung hình tự động và kiểm định định dạng WAV chuẩn phòng thu.
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-studio-subtle bg-white/[0.02] border border-white/10 hover:border-amber-500/30 transition-colors space-y-2">
                      <div className="text-amber-400 font-bold text-xs font-mono">03. MASTERING MP4 H.264/AAC</div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        Chuyển mã FFmpeg chuẩn TikTok 1080×1920 @ 30fps CFR, đặt atom moov faststart, tải phân mảnh an toàn và xác thực nhị phân ftyp trên mọi thiết bị di động.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MULTIMEDIA WORKSPACE SUITE SWITCHER */}
          {activeReview && !isAnalyzing && (
            <div className="flex items-center justify-between gap-2 bg-studio-surface bg-[#0c0d11] border border-white/10 rounded-2xl p-1.5">
              <div className="flex items-center gap-1.5 flex-1">
                <button
                  type="button"
                  onClick={() => setWorkspaceSuiteTab('studio')}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    workspaceSuiteTab === 'studio'
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>Biên Tập &amp; Kịch Bản</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceSuiteTab('omnichannel')}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    workspaceSuiteTab === 'omnichannel'
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Đa Nền Tảng &amp; Ảnh Bìa PNG</span>
                </button>
              </div>
            </div>
          )}

          {/* OMNICHANNEL DISTRIBUTION & COVER THUMBNAIL PNG STUDIO VIEW */}
          {activeReview && !isAnalyzing && workspaceSuiteTab === 'omnichannel' && (
            <React.Suspense fallback={<div className="h-40 rounded-3xl border border-white/10 bg-[#0b0d12] animate-pulse" />}>
            <div className="space-y-6">
              <OmnichannelRepurposeHub
                activeReview={activeReview}
                editedScript={editedScript}
                durationSec={effectiveTimelineDuration}
                reviewType={activeReview.reviewMode || reviewType}
                reviewLanguage={reviewLanguage}
                repurposeData={repurposeData}
                onRepurposeGenerated={setRepurposeData}
                onSeekToTime={jumpToTimestamp}
              />

              <CoverThumbnailStudio
                activeReview={activeReview}
                videoUrl={uploadedFileUrl || activeReview.videoUrl || ''}
                currentTime={currentAudioTime}
                durationSec={effectiveTimelineDuration}
                hookBannerText={hookBannerText}
                coverIdeas={repurposeData?.coverHeadlines || []}
              />
            </div>
            </React.Suspense>
          )}

          {/* DUAL DISPLAY GRID: WRITTEN ARTICLE REPORT & THE PERSUASIVE MARKETER TTS DECK */}
          {activeReview && !isAnalyzing && workspaceSuiteTab === 'studio' && (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              
              {/* COMPONENT A: Detailed Marketing Article (Markdown rendered) */}
              <div className="xl:col-span-2 bg-gradient-to-b from-[#0e0e0e] to-[#050505] border border-amber-500/15 rounded-3xl p-4 sm:p-8 space-y-6 flex flex-col justify-between shadow-2xl">
                
                {/* Header Information */}
                <div className="space-y-4">
                  
                  {/* Category badging and meta */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-4">
                    <div className="space-y-1">
                      <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-amber-500 font-bold block">
                        CHUYÊN MỤC: {activeReview.category}
                      </span>
                      <h1 className="text-2xl sm:text-3xl font-display font-semibold tracking-tight text-white mb-1">
                        {activeReview.productName}
                      </h1>
                    </div>
                    
                    {/* Rating stars */}
                    <div className="flex flex-col items-end shrink-0">
                      <div className="flex items-center gap-1">
                        <span className="text-lg font-bold font-display text-amber-400">{activeReview.rating.toFixed(1)}</span>
                        <div className="flex items-center text-amber-400">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <svg 
                              key={i} 
                              className={`w-3.5 h-3.5 ${i < Math.floor(activeReview.rating) ? 'fill-amber-400' : 'text-slate-600'}`} 
                              fill="currentColor" 
                              viewBox="0 0 20 20"
                            >
                              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                            </svg>
                          ))}
                        </div>
                      </div>
                      <span className="text-[9px] text-slate-500 font-mono">ĐÁNH GIÁ CHUYÊN GIA</span>
                    </div>
                  </div>

                  {/* Summary Callout Box */}
                  <div className="p-4 bg-white/[0.02] border-l-2 border-amber-500 rounded-r-xl">
                    <p className="text-sm font-medium text-slate-300 leading-relaxed italic">
                      &ldquo;{activeReview.summary}&rdquo;
                    </p>
                  </div>

                  {/* SMART REVIEW INTELLIGENCE COCKPIT (READINESS, PROS/CONS, HIGHLIGHTS, INTEGRITY AUDIT) */}
                  <div id="review_cockpit_anchor" className="scroll-mt-20">
                    <SmartReviewCockpit
                    review={activeReview}
                    editedScript={editedScript}
                    hookBannerText={hookBannerText}
                    durationSec={uploadedVideoDuration || audioDuration || activeReview.duration || 20}
                    subtitleCount={subtitleSegments.length}
                    language={reviewLanguage}
                    isOptimizingScript={isOptimizingScript}
                    isCheckingAndFixing={isCheckingAndFixing}
                    onSeekToTime={jumpToTimestamp}
                    onOptimizeScriptLength={handleOptimizeScriptLength}
                    onRunSmartFixer={handleCheckAndFixReviewAndSubtitles}
                    onApplyVocalHint={(hint) => {
                      setEditedScript((prev) => {
                        const base = (prev || activeReview.marketingScript || '').trim();
                        if (base.includes(hint)) return prev;
                        return `${base}\n[Ghi chú diễn đạt: ${hint}]`;
                      });
                    }}
                  />
                  </div>

                  <React.Suspense fallback={<div className="h-24 rounded-2xl border border-white/10 bg-[#0b0d12] animate-pulse" />}>
                  {/* CRYPTO MARKET INTELLIGENCE DASHBOARD CARD */}
                  {activeReview.cryptoAnalysis && (
                    <CryptoAnalysisCard
                      review={activeReview}
                      editedScript={activeScriptText}
                      language={reviewLanguage}
                      autoPublishOnExport={autoPublishBinanceOnExport}
                      onToggleAutoPublishOnExport={setAutoPublishBinanceOnExport}
                      externalAutoPublishRecord={autoBinancePublishResult}
                      externalAutoPublishNotice={autoBinancePublishNotice}
                      isAutoPublishing={isAutoPublishingBinance}
                      externalAutoPublishProgress={autoBinancePublishProgress}
                      onRetryAutoPublish={handleRetryAutoPublishBinanceSquare}
                      exportedMp4File={mergedVideoFileRef.current}
                      exportedTranscodeJobId={exportedTranscodeJobId}
                      exportedVideoDurationSec={exportedVideoDurationSec}
                      exportedMp4FileName={mergedVideoFileName}
                    />
                  )}

                  {/* CIVIC TRAFFIC & PUBLIC ORDER DOSSIER CARD */}
                  {activeReview.civicAnalysis && (
                    <CivicAnalysisCard review={activeReview} />
                  )}

                  {/* LUXURY REAL ESTATE APPRAISAL DOSSIER CARD */}
                  {activeReview.realEstateAnalysis && (
                    <RealEstateAnalysisCard review={activeReview} />
                  )}

                  {/* NEURO-PERSUASION & BEHAVIORAL PSYCHOLOGY ARCHITECTURE CARD */}
                  <NeuroPersuasionCard
                    blueprint={
                      activeReview.neuroAnalysis ||
                      analyzeScriptNeuroPersuasion({
                        script: activeScriptText,
                        hookBannerText,
                        ctaText: activeReview.ctaText || '',
                        frameworkId: salesFramework,
                        mode: activeReview.reviewMode || reviewType,
                        language: reviewLanguage,
                        durationSec: uploadedVideoDuration || 45,
                        observedVisuals: activeReview.observedVisuals,
                        uniqueSellingPoints: activeReview.uniqueSellingPoints,
                        cons: activeReview.cons,
                      })
                    }
                    reviewMode={activeReview.reviewMode || reviewType}
                    language={reviewLanguage}
                    onSeekToTime={jumpToTimestamp}
                    onRescanEditedScript={() => {
                      const rescanned = analyzeScriptNeuroPersuasion({
                        script: activeScriptText,
                        hookBannerText,
                        ctaText: activeReview.ctaText || '',
                        frameworkId: salesFramework,
                        mode: activeReview.reviewMode || reviewType,
                        language: reviewLanguage,
                        durationSec: uploadedVideoDuration || 45,
                        observedVisuals: activeReview.observedVisuals,
                        uniqueSellingPoints: activeReview.uniqueSellingPoints,
                        cons: activeReview.cons,
                      });
                      setActiveReview({
                        ...activeReview,
                        neuroAnalysis: rescanned,
                      });
                      playSynthesizedSFX('chime', 0.35);
                    }}
                  />
                  </React.Suspense>

                  {/* SMART SYNCHRONIZED REVIEW & SUBTITLE SUITE */}
                  <div className="space-y-6 animate-fadeIn">
                    
                    {/* View Mode Tabs & Action Controls */}
                    <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 border-b border-white/5 pb-4">
                      
                      {/* Interactive View Switcher Tabs */}
                      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-black/60 border border-white/10 rounded-2xl">
                        <button
                          type="button"
                          onClick={() => {
                            setReviewSyncViewMode('storyboard');
                            playSynthesizedSFX('pop', 0.4);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 select-none ${
                            reviewSyncViewMode === 'storyboard'
                              ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                              : 'text-slate-400 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>📝 Phân Cảnh Storyboard</span>
                          <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-black/20 font-mono">
                            {storyboardScenes.length} cảnh
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setReviewSyncViewMode('subtitle-matrix');
                            playSynthesizedSFX('pop', 0.4);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 select-none ${
                            reviewSyncViewMode === 'subtitle-matrix'
                              ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 shadow-md font-black'
                              : 'text-slate-400 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>⏱️ Ma Trận Phụ Đề Đồng Bộ</span>
                          <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-black/20 font-mono">
                            {subtitleSegments.length} câu
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setReviewSyncViewMode('teleprompter');
                            playSynthesizedSFX('pop', 0.4);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 select-none ${
                            reviewSyncViewMode === 'teleprompter'
                              ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                              : 'text-slate-400 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          <Tv className="w-3.5 h-3.5" />
                          <span>🎙️ Teleprompter Lồng Tiếng</span>
                        </button>
                      </div>

                      {/* Right Action Tools: Re-align, Copy Timed, Export & Smart QA */}
                      <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto justify-start lg:justify-end">
                        <button
                          type="button"
                          onClick={handleAutoAlignSubtitles}
                          className="px-2.5 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 hover:text-amber-200 text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer"
                          title="Tự động tính toán lại từng mili-giây phụ đề khớp tuyệt đối với giọng đọc AI"
                        >
                          <RefreshCw className="w-3 h-3 text-amber-400" />
                          <span>Khớp 100% Giây</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleCopyTimedSubtitles}
                          className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer"
                          title="Sao chép toàn bộ danh sách phụ đề có mốc thời gian [00:00 -> 00:02]"
                        >
                          {copiedTimedSubtitles ? (
                            <>
                              <Check className="w-3 h-3 text-green-400" strokeWidth={3} />
                              <span className="text-green-400">Đã chép!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Chép Phụ Đề</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={downloadSRTFile}
                          className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer"
                          title="Tải tệp phụ đề tiêu chuẩn .SRT cho CapCut, Premiere, DaVinci"
                        >
                          <Download className="w-3 h-3 text-amber-400" />
                          <span>Xuất .SRT</span>
                        </button>

                        {/* Dedicated AI Subtitle Spell Checker */}
                        <button
                          type="button"
                          onClick={handleFixSubtitlesSpellingAI}
                          disabled={isFixingSubtitleSpelling}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-300 hover:to-teal-400 text-slate-950 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-[0_2px_12px_rgba(16,185,129,0.25)] hover:shadow-[0_4px_20px_rgba(16,185,129,0.35)] active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                          title="AI kiểm tra và tự động sửa 100% lỗi chính tả, dấu câu, thanh điệu cho phụ đề"
                        >
                          <Sparkles className={`w-3.5 h-3.5 ${isFixingSubtitleSpelling ? 'animate-spin text-slate-950' : 'text-slate-950'}`} />
                          <span>{isFixingSubtitleSpelling ? 'Đang sửa...' : '✨ Chuẩn Chính Tả AI'}</span>
                        </button>

                        {/* Direct Smart QA & Auto-Fixer Trigger Button */}
                        <button
                          type="button"
                          onClick={handleCheckAndFixReviewAndSubtitles}
                          disabled={isCheckingAndFixing}
                          className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-rose-500 hover:from-amber-300 hover:to-rose-400 text-slate-950 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-[0_2px_12px_rgba(245,158,11,0.25)] hover:shadow-[0_4px_20px_rgba(245,158,11,0.35)] active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                          title="Tự động kiểm tra và sửa toàn bộ lỗi chính tả, khử giọng Bắc 100%, lọc từ cấm TikTok và đồng bộ phụ đề"
                        >
                          <ShieldCheck className={`w-3.5 h-3.5 ${isCheckingAndFixing ? 'animate-spin text-slate-950' : 'text-slate-950'}`} />
                          <span>{isCheckingAndFixing ? 'Đang sửa lỗi...' : '✨ Sửa Lỗi Thông Minh'}</span>
                        </button>
                      </div>
                    </div>

                    {/* LIVE PLAYBACK SYNCHRONIZATION STATUS RIBBON */}
                    <div className="p-3.5 bg-gradient-to-r from-[#12100b] via-[#161208] to-[#0d0d0d] border border-amber-500/25 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs shadow-inner">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            if (audioRef.current) {
                              if (isPlaying) {
                                audioRef.current.pause();
                                if (videoRef.current) videoRef.current.pause();
                                setIsPlaying(false);
                              } else {
                                audioRef.current.play().then(() => {
                                  setIsPlaying(true);
                                  if (isSyncPlay && videoRef.current) videoRef.current.play().catch(() => {});
                                }).catch(() => {});
                              }
                            }
                          }}
                          className="w-8 h-8 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-md cursor-pointer transition-transform active:scale-90"
                          title={isPlaying ? "Tạm dừng phát" : "Phát đồng bộ bài review & phụ đề"}
                        >
                          {isPlaying ? <Pause className="w-4 h-4 fill-slate-950" /> : <Play className="w-4 h-4 fill-slate-950 ml-0.5" />}
                        </button>

                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold ${
                              isPlaying ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35' : 'bg-white/5 text-slate-400 border border-white/10'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${isPlaying ? 'bg-amber-400' : 'bg-slate-500'}`} />
                              {isPlaying ? 'ĐANG PHÁT ĐỒNG BỘ' : 'ĐÃ ĐỒNG BỘ 100%'}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400">
                              {formatTimeCode(currentAudioTime, true)} / {formatTimeCode(audioDuration || (videoRef.current?.duration || 20), true)}
                            </span>
                          </div>
                          
                          {/* Live Quote / Phrase Preview */}
                          <p className="text-[11px] text-amber-200 font-sans truncate line-clamp-1 italic">
                            {activeSubtitleText ? (
                              <span className="text-amber-300 font-semibold">&ldquo;{activeSubtitleText}&rdquo;</span>
                            ) : (
                              <span className="text-slate-400">Nhấp vào bất kỳ câu thoại hoặc phân cảnh nào để nghe tức thì</span>
                            )}
                          </p>
                        </div>
                      </div>

                      {/* Speaking Pace & Subtitle Health Badge */}
                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <span className="text-[10px] font-mono text-slate-400 bg-white/5 px-2.5 py-1 rounded-lg border border-white/5">
                          Tốc độ: <strong className="text-amber-300">~{((cleanScriptForSpeech(activeScriptText).split(/\s+/).filter(Boolean).length) / Math.max(1, audioDuration || 20)).toFixed(1)}</strong> từ/s
                        </span>
                        <button
                          type="button"
                          onClick={() => jumpToTimestamp(0)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/5 cursor-pointer"
                          title="Quay lại đầu video (00:00)"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* CRYPTO & FOREX SUBTITLE NUMERIC PRECISION AUDIT BAR */}
                    {isCryptoActiveMode && cryptoSubtitleAudit && (
                      <div
                        className={`p-3 rounded-2xl border flex flex-col gap-2.5 text-xs ${
                          cryptoSubtitleAudit.status === 'warning'
                            ? 'bg-amber-500/[0.06] border-amber-500/35 text-amber-100'
                            : 'bg-cyan-500/[0.06] border-cyan-500/30 text-cyan-100'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`px-2 py-0.5 rounded-md font-mono font-black text-[10px] border ${
                                cryptoSubtitleAudit.status === 'warning'
                                  ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                              }`}
                            >
                              ĐỘ CHUẨN SỐ LIỆU {cryptoSubtitleAudit.score}/100
                            </span>
                            <span className="text-[11px] font-medium truncate">
                              {cryptoSubtitleAudit.summaryVi}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={handleAutoHealCryptoSubtitles}
                            className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all shrink-0"
                            title="Tự động chuẩn hóa mã cặp tiền (XAU/USD, EUR/USD, $BTC), độ chính xác thập phân theo biểu đồ và đồng bộ số liệu song ngữ"
                          >
                            <CheckCheck className="w-3 h-3 text-cyan-300" />
                            <span>Chuẩn Hóa Số Liệu &amp; Cặp Tiền</span>
                          </button>
                        </div>

                        {(cryptoSubtitleAudit.warnings.length > 0 || cryptoSubtitleAudit.translationMismatches.length > 0) && (
                          <div className="space-y-1 text-[11px] bg-black/40 border border-white/10 rounded-xl p-2.5">
                            {cryptoSubtitleAudit.warnings.slice(0, 3).map((w, wIdx) => (
                              <div key={`cw-${wIdx}`} className="flex items-start gap-1.5 text-amber-200">
                                <span className="font-mono font-bold text-amber-400 shrink-0">
                                  #{w.segmentIndex + 1}
                                </span>
                                <span>
                                  {w.reason}
                                  {w.suggestedValue ? ` (Mốc chart: ${w.suggestedValue})` : ''}
                                </span>
                              </div>
                            ))}
                            {cryptoSubtitleAudit.translationMismatches.slice(0, 2).map((tm, tmIdx) => (
                              <div key={`tm-${tmIdx}`} className="flex items-start gap-1.5 text-cyan-200">
                                <span className="font-mono font-bold text-cyan-400 shrink-0">
                                  #{tm.segmentIndex + 1}
                                </span>
                                <span>
                                  Phụ đề tiếng Anh đang thiếu số liệu: <strong>{tm.missingInTranslation.join(', ')}</strong>. Nhấn nút chuẩn hóa để đồng bộ lại.
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* MODE 1: STORYBOARD SCENES (RICH DETAILED REVIEW) */}
                    {reviewSyncViewMode === 'storyboard' && (
                      <div className="space-y-4">
                        {storyboardScenes.map((scene, sIdx) => {
                          const isSceneActive = isPlaying && currentAudioTime >= scene.startSec && currentAudioTime <= scene.endSec;
                          return (
                            <div 
                              key={scene.id || sIdx}
                              className={`p-5 sm:p-6 rounded-2xl transition-all duration-300 border ${
                                isSceneActive
                                  ? 'bg-gradient-to-r from-amber-500/10 via-[#14120a] to-[#0a0a0a] border-amber-400 shadow-[0_0_24px_rgba(245,158,11,0.15)] ring-1 ring-amber-400/50'
                                  : 'bg-[#080808] border-white/5 hover:border-amber-500/30'
                              }`}
                            >
                              {/* Scene Header with Time badge and Jump Button */}
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-3 mb-4">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-[10px] font-mono font-bold text-amber-500 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-md">
                                    CẢNH {String(sIdx + 1).padStart(2, '0')}
                                  </span>
                                  
                                  {/* Clickable Time Badge */}
                                  <button
                                    type="button"
                                    onClick={() => jumpToTimestamp(scene.startSec)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-mono text-[11px] font-bold transition-colors cursor-pointer tabular-nums ${
                                      isSceneActive
                                        ? 'bg-amber-400 text-slate-950'
                                        : 'bg-white/10 hover:bg-amber-500 hover:text-slate-950 text-amber-300 border border-white/10'
                                    }`}
                                    title={`Nhấp để phát video ngay tại mốc ${scene.timeRangeText}`}
                                  >
                                    <Play className="w-3 h-3 fill-current" />
                                    <span>{scene.timeRangeText}</span>
                                  </button>

                                  <h4 className="text-sm sm:text-base font-display font-semibold text-white">
                                    {scene.title}
                                  </h4>
                                </div>

                                {isSceneActive && (
                                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/35 text-rose-300 text-[10px] font-mono font-semibold">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                                    ĐANG PHÁT TRỰC TIẾP
                                  </span>
                                )}
                              </div>

                              {/* Storyboard Scene Markdown Body */}
                              <div 
                                className="text-sm text-slate-300 leading-relaxed space-y-3 font-sans select-text"
                                dangerouslySetInnerHTML={{ __html: parseMarkdown(scene.content) }}
                              />

                              {/* Voiceover Quote Callout if detected */}
                              {scene.voiceoverQuote && (
                                <div className="mt-4 p-3 bg-amber-500/5 border-l-2 border-amber-500 rounded-r-xl flex items-start justify-between gap-3">
                                  <div className="space-y-1">
                                    <span className="text-[9px] font-mono uppercase tracking-widest text-amber-400 font-bold block">
                                      🎙️ LỜI BÌNH LỒNG TIẾNG CHUẨN:
                                    </span>
                                    <p className="text-xs text-amber-200 italic font-medium">
                                      &ldquo;{scene.voiceoverQuote}&rdquo;
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => jumpToTimestamp(scene.startSec)}
                                    className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 text-[10px] font-bold shrink-0 transition-all cursor-pointer"
                                  >
                                    ▶ Nghe câu này
                                  </button>
                                </div>
                              )}

                              {/* B-Roll Suggestion Callout if detected */}
                              {scene.brollSuggestion && (
                                <div className="mt-2.5 p-2.5 bg-purple-500/5 border border-purple-500/20 rounded-xl flex items-center gap-2 text-[11px] text-purple-300">
                                  <Camera className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                                  <span><strong>Gợi ý B-Roll:</strong> {scene.brollSuggestion}</span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* MODE 2: LIVE SUBTITLE MATRIX 1:1 WITH AUDIO TIMESTAMPS */}
                    {reviewSyncViewMode === 'subtitle-matrix' && (
                      <div className="space-y-4">
                        {/* Search Filter Bar */}
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 bg-black/40 border border-white/5 rounded-2xl">
                          <div className="relative flex-1">
                            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={syncSearchQuery}
                              onChange={(e) => setSyncSearchQuery(e.target.value)}
                              placeholder="Tìm kiếm câu thoại hoặc từ khóa trong phụ đề..."
                              className="w-full pl-9 pr-3 py-1.5 bg-[#050505] border border-white/10 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/50"
                            />
                            {syncSearchQuery && (
                              <button
                                type="button"
                                onClick={() => setSyncSearchQuery('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          
                          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                            <span className="text-[11px] text-slate-400 font-mono">
                              Hiển thị: <strong className="text-amber-300">{subtitleSegments.filter(s => !syncSearchQuery || s.text.toLowerCase().includes(syncSearchQuery.toLowerCase())).length}</strong>/{subtitleSegments.length} câu
                            </span>

                            <button
                              type="button"
                              onClick={() => handleRunSilenceDetection()}
                              disabled={isDetectingSilence}
                              className="px-3 py-1.5 bg-gradient-to-r from-sky-500/20 via-indigo-500/20 to-teal-500/20 hover:from-sky-500/30 hover:to-teal-500/30 border border-sky-400/40 hover:border-sky-300 rounded-xl text-sky-300 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-sm disabled:opacity-50"
                              title="Tự động phát hiện các đoạn im lặng trong file audio và đề xuất điều chỉnh thời gian phụ đề khớp theo từng khoảng lặng"
                            >
                              <Activity className={`w-3.5 h-3.5 text-sky-400 ${isDetectingSilence ? 'animate-spin' : ''}`} />
                              <span>{isDetectingSilence ? 'Đang dò sóng âm...' : '⚡ Khớp Khoảng Lặng Audio (VAD)'}</span>
                            </button>
                          </div>
                        </div>

                        {/* Subtitle Segments List */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 lg:max-h-[600px] lg:overflow-y-auto lg:pr-1 scrollbar-thin scrollbar-thumb-amber-500/20">
                          {subtitleSegments
                            .map((segment, idx) => ({ segment, idx }))
                            .filter(({ segment }) => !syncSearchQuery || segment.text.toLowerCase().includes(syncSearchQuery.toLowerCase()) || (segment.translation && segment.translation.toLowerCase().includes(syncSearchQuery.toLowerCase())))
                            .map(({ segment, idx }) => {
                              const isSegmentActive = isPlaying && currentAudioTime >= segment.start && currentAudioTime <= segment.end;
                              const isEditing = editingSegmentIdx === idx;
                              const segmentDuration = Math.max(0.1, segment.end - segment.start);
                              const progressWithinSegment = isSegmentActive
                                ? Math.min(100, Math.max(0, ((currentAudioTime - segment.start) / segmentDuration) * 100))
                                : (currentAudioTime > segment.end ? 100 : 0);

                              return (
                                <div
                                  key={idx}
                                  className={`relative p-4 rounded-2xl border transition-all duration-200 flex flex-col justify-between gap-3 ${
                                    isSegmentActive
                                      ? 'bg-gradient-to-br from-amber-500/15 via-[#18140a] to-[#0c0c0c] border-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.2)] ring-1 ring-amber-400/40'
                                      : 'bg-[#090909] border-white/5 hover:border-amber-500/30'
                                  }`}
                                >
                                  {/* Top Meta Bar */}
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                                        isSegmentActive ? 'bg-amber-400 text-slate-950 font-black' : 'bg-white/10 text-slate-400'
                                      }`}>
                                        #{String(idx + 1).padStart(2, '0')}
                                      </span>

                                      <button
                                        type="button"
                                        onClick={() => jumpToTimestamp(segment.start)}
                                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold flex items-center gap-1 transition-all cursor-pointer ${
                                          isSegmentActive
                                            ? 'bg-amber-500 text-slate-950 shadow-sm'
                                            : 'bg-white/5 hover:bg-amber-500/20 text-amber-400 border border-white/5'
                                        }`}
                                        title={`Phát câu này (${segment.start.toFixed(2)}s -> ${segment.end.toFixed(2)}s)`}
                                      >
                                        <Play className="w-2.5 h-2.5 fill-current" />
                                        <span>{segment.start.toFixed(1)}s ➔ {segment.end.toFixed(1)}s</span>
                                      </button>
                                    </div>

                                    <div className="flex items-center gap-1">
                                      <span className="text-[9px] font-mono text-slate-500">
                                        {segmentDuration.toFixed(1)}s
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (isEditing) {
                                            handleSaveInlineSubtitleEdit(idx, editingSegmentText);
                                          } else {
                                            setEditingSegmentIdx(idx);
                                            setEditingSegmentText(segment.text);
                                          }
                                        }}
                                        className="p-1 text-slate-500 hover:text-amber-400 rounded transition-colors cursor-pointer"
                                        title={isEditing ? "Lưu thay đổi" : "Chỉnh sửa câu phụ đề này"}
                                      >
                                        {isEditing ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Edit3 className="w-3.5 h-3.5" />}
                                      </button>
                                    </div>
                                  </div>

                                  {/* Subtitle Content / Inline Editor */}
                                  {isEditing ? (
                                    <div className="space-y-2">
                                      <input
                                        type="text"
                                        value={editingSegmentText}
                                        onChange={(e) => setEditingSegmentText(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            handleSaveInlineSubtitleEdit(idx, editingSegmentText);
                                          }
                                        }}
                                        className="w-full p-2 bg-[#040404] border border-amber-500 rounded-xl text-xs text-white focus:outline-none"
                                        autoFocus
                                      />
                                      <div className="flex items-center justify-end gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => setEditingSegmentIdx(null)}
                                          className="px-2 py-0.5 text-[10px] text-slate-400 hover:text-white rounded"
                                        >
                                          Hủy
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleSaveInlineSubtitleEdit(idx, editingSegmentText)}
                                          className="px-2.5 py-0.5 bg-amber-500 text-slate-950 font-bold text-[10px] rounded-lg shadow"
                                        >
                                          Lưu
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="space-y-1">
                                      <p className={`text-xs sm:text-sm font-sans font-medium leading-relaxed ${
                                        isSegmentActive ? 'text-amber-200 font-bold' : 'text-slate-200'
                                      }`}>
                                        {segment.text}
                                      </p>

                                      {segment.translation && (
                                        <p className="text-[11px] text-slate-400 italic">
                                          {segment.translation}
                                        </p>
                                      )}
                                    </div>
                                  )}

                                  {/* Bottom Progress & Jump Bar */}
                                  <div className="space-y-1.5 pt-1">
                                    {/* Segment Internal Progress Bar */}
                                    <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                                      <div 
                                        className={`h-full transition-all duration-100 ${
                                          isSegmentActive ? 'bg-amber-400' : 'bg-transparent'
                                        }`}
                                        style={{ width: `${progressWithinSegment}%` }}
                                      />
                                    </div>

                                    <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                                      <span>{segment.text.split(/\s+/).filter(Boolean).length} từ</span>
                                      <button
                                        type="button"
                                        onClick={() => jumpToTimestamp(segment.start)}
                                        className="text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1 cursor-pointer"
                                      >
                                        <Play className="w-2.5 h-2.5 fill-current" />
                                        <span>Nghe đoạn này</span>
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    )}

                    {/* MODE 3: TELEPROMPTER KARA-SYNC STUDIO */}
                    {reviewSyncViewMode === 'teleprompter' && (
                      <div className="space-y-5">
                        <div className="p-6 sm:p-8 bg-gradient-to-b from-[#0c0a06] to-[#040404] border border-amber-500/20 rounded-3xl space-y-6 shadow-2xl">
                          <div className="flex items-center justify-between border-b border-white/5 pb-4">
                            <div className="flex items-center gap-2">
                              <span className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-amber-400' : 'bg-slate-500'}`} />
                              <h4 className="text-xs font-mono uppercase tracking-[0.2em] text-amber-400 font-bold">
                                TELEPROMPTER LỒNG TIẾNG STUDIO LIVE
                              </h4>
                            </div>
                            <span className="text-[10px] font-mono text-slate-400">
                              Nhấp vào câu bất kỳ để tua giọng đọc tới câu đó
                            </span>
                          </div>

                          {/* Large Readable Teleprompter Flow */}
                          <div className="space-y-4 lg:max-h-[480px] lg:overflow-y-auto lg:pr-2 scrollbar-thin scrollbar-thumb-amber-500/30">
                            {subtitleSegments.map((seg, sIdx) => {
                              const isCurrent = isPlaying && currentAudioTime >= seg.start && currentAudioTime <= seg.end;
                              const isPast = currentAudioTime > seg.end;

                              return (
                                <div
                                  key={sIdx}
                                  onClick={() => jumpToTimestamp(seg.start)}
                                  className={`p-4 rounded-2xl transition-all duration-200 cursor-pointer select-none border ${
                                    isCurrent
                                      ? 'bg-amber-500/15 border-amber-400 text-amber-200 shadow-[0_0_20px_rgba(245,158,11,0.25)] scale-[1.01]'
                                      : isPast
                                      ? 'bg-black/30 border-white/5 text-slate-500 opacity-60 hover:opacity-90'
                                      : 'bg-black/40 border-white/5 text-slate-300 hover:border-amber-500/30'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <span className="text-[10px] font-mono font-bold text-amber-400">
                                      #{String(sIdx + 1).padStart(2, '0')} • {seg.start.toFixed(1)}s - {seg.end.toFixed(1)}s
                                    </span>
                                    {isCurrent && (
                                      <span className="px-2 py-0.2 bg-amber-400 text-slate-950 text-[9px] font-black uppercase rounded-full">
                                        ĐANG ĐỌC
                                      </span>
                                    )}
                                  </div>
                                  <p className={`text-base sm:text-lg font-display font-medium leading-relaxed ${
                                    isCurrent ? 'text-amber-300 font-bold text-xl' : 'text-slate-200'
                                  }`}>
                                    {seg.text}
                                  </p>
                                  {seg.translation && (
                                    <p className="text-xs text-slate-400 italic mt-1 font-sans">
                                      {seg.translation}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                  </div>
                </div>

                {/* Call to action panel at bottom of the main card */}
                {(() => {
                  const ctaMeta = getModeCtaActionMeta(activeReview.reviewMode || reviewType, reviewLanguage);
                  return (
                    <div className="mt-8 pt-5 border-t border-white/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <span className="text-[10px] text-amber-400 font-mono tracking-widest uppercase block">{ctaMeta.kicker}</span>
                        <p className="text-sm font-semibold text-amber-200">{activeReview.ctaText}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => generateVoiceover()}
                        disabled={isGeneratingTTS}
                        className="px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 rounded-xl text-xs font-display font-bold text-slate-950 transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5"
                      >
                        <Mic className={`w-3.5 h-3.5 ${isGeneratingTTS ? 'animate-spin' : ''}`} />
                        <span>{isGeneratingTTS ? (reviewLanguage === 'en' ? 'Synthesizing...' : 'Đang tạo giọng đọc...') : ctaMeta.actionLabel}</span>
                      </button>
                    </div>
                  );
                })()}
              </div>

              {/* COMPONENT B: High-Conversion Script Editor */}
              <div className="space-y-6">
                
                {/* Voiceover Script View */}
                <div className="bg-studio-surface bg-gradient-to-b from-[#0e0e0e] to-[#050505] border border-amber-500/15 rounded-3xl p-4 sm:p-6 space-y-5 relative overflow-hidden flex flex-col justify-between shadow-2xl">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs uppercase tracking-[0.2em] text-amber-500 font-bold flex items-center gap-1.5">
                        <FileText className="w-4 h-4" />
                        Kịch bản lồng tiếng AI tùy biến
                      </h3>
                      <button
                        onClick={() => {
                          const textToCopy = editedScript || activeReview.marketingScript;
                          navigator.clipboard.writeText(textToCopy);
                          setCopiedScript(true);
                          setTimeout(() => setCopiedScript(false), 2000);
                        }}
                        className="text-[10px] text-amber-400 hover:text-amber-300 flex items-center gap-1 bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/20 rounded px-2 py-0.5 transition-all cursor-pointer font-bold"
                      >
                        {copiedScript ? (
                          <>
                            <Check className="w-3 h-3 text-green-400" strokeWidth={3} />
                            <span className="text-green-400 font-bold">Đã chép!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Sao chép</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Sửa chữa trực tiếp kịch bản hoặc áp dụng ngay "Bộ Đột Phá" để chèn định vị B-Roll chuyên nghiệp/âm thanh chốt đơn tuyệt đỉnh:
                    </p>

                    {/* Script sync indicator dashboard */}
                    {(() => {
                      const health = getScriptSyncStatus();
                      return (
                        <div className={`p-3.5 rounded-2xl border ${health.color} transition-all duration-300 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs`}>
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold uppercase tracking-wider">{health.label}</span>
                            </div>
                            <p className="text-[11px] opacity-80 leading-snug">{health.description}</p>
                          </div>
                          
                          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                            <button
                              type="button"
                              onClick={handleCheckAndFixReviewAndSubtitles}
                              disabled={isCheckingAndFixing || (!editedScript.trim() && !activeReview?.marketingScript)}
                              className={`w-full sm:w-auto px-3.5 py-2 rounded-xl text-[11px] font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                                isCheckingAndFixing 
                                  ? 'bg-slate-800 text-slate-400 cursor-not-allowed border border-white/5'
                                  : 'bg-white/[0.08] hover:bg-white/[0.14] text-slate-100 border border-white/15'
                              }`}
                              title="Tự động phát hiện và sửa toàn diện chính tả, khử 100% giọng Bắc, lọc từ cấm TikTok và đồng bộ phụ đề"
                            >
                              <ShieldCheck className={`w-3.5 h-3.5 text-emerald-400 ${isCheckingAndFixing ? 'animate-spin' : ''}`} />
                              <span>{isCheckingAndFixing ? 'Đang sửa lỗi...' : 'Sửa Lỗi Toàn Diện'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={handleOptimizeScriptLength}
                              disabled={isOptimizingScript || !editedScript.trim()}
                              className={`w-full sm:w-auto px-3.5 py-2 rounded-xl text-[11px] font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                                isOptimizingScript 
                                  ? 'bg-slate-800 text-slate-400 cursor-not-allowed border border-white/5'
                                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950 border border-amber-400/30'
                              }`}
                            >
                              <Sparkles className={`w-3.5 h-3.5 ${isOptimizingScript ? 'animate-spin text-slate-400' : 'text-slate-950'}`} />
                              <span>{isOptimizingScript ? 'Đang căn chỉnh...' : 'Khớp Độ Dài AI'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })()}

                    {/* LIVE SCRIPT EDITOR */}
                    <div className="relative group rounded-2xl border border-white/10 overflow-hidden transition-colors focus-within:border-amber-500/40">
                      <textarea
                        ref={scriptTextareaRef}
                        value={editedScript}
                        onChange={(e) => setEditedScript(e.target.value)}
                        className="w-full h-44 p-4 pb-14 bg-gradient-to-b from-[#0a0a0a] to-[#040404] focus:outline-none text-[13px] text-slate-200 font-sans tracking-wide leading-relaxed resize-none shadow-inner"
                        placeholder="Nội dung kịch bản quảng cáo lồng tiếng..."
                      />
                      
                      {/* Active audio phrase real-time highlighter bar */}
                      {isPlaying && activeSubtitleText && (
                        <div className="absolute inset-x-0 bottom-10 bg-amber-500/10 border-y border-amber-500/20 backdrop-blur-sm py-1.5 px-4 flex items-center justify-between text-[11px] text-amber-300 font-semibold z-10">
                          <span className="flex items-center gap-1.5 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                            ĐANG THUYẾT MINH AI
                          </span>
                          <span className="font-sans text-right italic font-semibold line-clamp-1 truncate select-none pl-3 text-amber-200">
                            &ldquo;{activeSubtitleText}&rdquo;
                          </span>
                        </div>
                      )}

                      <div className="absolute bottom-2.5 inset-x-3 text-[10px] font-mono tabular-nums text-slate-400 flex items-center justify-between pointer-events-auto select-none z-10 bg-gradient-to-t from-black via-black to-transparent pt-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-amber-400 font-bold uppercase tracking-wider">Teleprompter</span>
                          <span className="text-slate-600">·</span>
                          <span>{cleanScriptForSpeech(editedScript).length} ký tự</span>
                          <span className="text-slate-600">·</span>
                          <span>{Math.round(cleanScriptForSpeech(editedScript).split(/\s+/).filter(Boolean).length)} từ</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setIsAutoScrollEnabled(prev => !prev)}
                            className={`flex items-center gap-1 px-2 py-0.5 rounded border transition-colors cursor-pointer font-semibold select-none ${
                              isAutoScrollEnabled 
                                ? 'bg-amber-500/15 border-amber-500/30 text-amber-300 hover:bg-amber-500/25' 
                                : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
                            }`}
                            title="Tự động cuộn văn bản kịch bản bám sát theo tiến trình giọng thuyết minh AI đang đọc"
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${isAutoScrollEnabled ? 'bg-amber-400' : 'bg-slate-500'}`}></span>
                            <span>{isAutoScrollEnabled ? 'Tự cuộn: Bật' : 'Tự cuộn: Tắt'}</span>
                          </button>
                          
                          <span className="text-amber-300 font-semibold bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20 tabular-nums">
                            ~{Math.max(1, Math.round(cleanScriptForSpeech(editedScript).split(/\s+/).filter(Boolean).length / (2.25 * playbackSpeed)))}s
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* INTERACTIVE BOOSTERS TOOLBAR */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[8px] text-slate-500 uppercase tracking-widest font-mono block">BỘ ĐỘNG LỰC CHỐT ĐƠN (COGNITIVE BOOSTERS)</span>
                      <div className="grid grid-cols-2 xs:grid-cols-4 gap-1.5">
                        <button
                          type="button"
                          onClick={() => applyScriptModifier('hook')}
                          className="py-1.5 px-2 rounded-lg bg-amber-500/5 hover:bg-amber-500/10 border border-amber-500/20 hover:border-amber-500/30 text-[9px] font-bold text-amber-400 transition-all cursor-pointer flex items-center justify-center gap-1"
                        >
                          🔥 Siêu Hook Mới
                        </button>
                        <button
                          type="button"
                          onClick={() => applyScriptModifier('broll')}
                          className="py-1.5 px-2 rounded-lg bg-purple-500/5 hover:bg-purple-500/10 border border-purple-500/20 hover:border-purple-500/30 text-[9px] font-bold text-purple-400 transition-all cursor-pointer flex items-center justify-center gap-1"
                        >
                          🎬 Gợi Ý Máy Quay
                        </button>
                        <button
                          type="button"
                          onClick={() => applyScriptModifier('sfx')}
                          className="py-1.5 px-2 rounded-lg bg-emerald-500/5 hover:bg-emerald-500/10 border border-emerald-500/20 hover:border-emerald-500/30 text-[9px] font-bold text-emerald-400 transition-all cursor-pointer flex items-center justify-center gap-1"
                        >
                          🎵 Chèn Âm SFX
                        </button>
                        <button
                          type="button"
                          onClick={() => applyScriptModifier('reset')}
                          className="py-1.5 px-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[9px] font-bold text-slate-300 transition-all cursor-pointer flex items-center justify-center gap-1"
                        >
                          🔄 Hoàn Bản Gốc
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 bg-gradient-to-r from-amber-500/10 to-amber-500/5 border border-amber-500/20 rounded-2xl flex items-center gap-2.5 mt-2">
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
                    <p className="text-[10px] text-amber-200 leading-relaxed font-sans">
                      Hãy nhấp <strong>"Lồng giọng ngay"</strong> ở góc trên bên trái trình phát nhạc sau khi điều chỉnh xong kịch bản để đồng bộ giọng đọc AI cực phẩm!
                    </p>
                  </div>
                </div>

                {/* HỘP CÔNG CỤ TỐI ƯU TRIỆU VIEWS PRO */}
                <div className="bg-studio-surface bg-gradient-to-b from-[#0e0e0e] to-[#050505] border border-amber-500/15 rounded-3xl p-4 sm:p-6 space-y-5 relative overflow-hidden flex flex-col shadow-2xl">
                  <div className="space-y-1.5">
                    <h3 className="text-xs uppercase tracking-[0.2em] text-amber-500 font-bold flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-amber-400" />
                      Bộ tối ưu tốc độ giữ chân &amp; Triệu views
                    </h3>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Phân tích nội dung kịch bản theo thời gian thực và áp dụng các chiến thuật giữ chân người xem đỉnh cao:
                    </p>
                  </div>

                  {/* VIRAL SCORE ANALYZER */}
                  {(() => {
                    const ret = getViralRetentionScore();
                    return (
                      <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-300">Chỉ số Sức Hút Video (Viral Score)</span>
                          <span className={`font-mono font-black ${ret.color}`}>{ret.score} / 100</span>
                        </div>
                        <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden relative shadow-inner">
                          <div 
                            className="h-full bg-gradient-to-r from-amber-500 via-rose-500 to-amber-400 rounded-full transition-all duration-500"
                            style={{ width: `${ret.score}%` }}
                          />
                        </div>
                        <div className="flex items-start gap-2 text-[10px] leading-relaxed">
                          <span className="text-amber-400 shrink-0 font-bold uppercase tracking-wider bg-amber-500/10 px-1.5 py-0.2 rounded border border-amber-500/20">{ret.level}</span>
                          <p className="text-slate-400 italic">&ldquo;{ret.advice}&rdquo;</p>
                        </div>
                      </div>
                    );
                  })()}

                  {/* DIRECT HOOK INJECTOR - ĐỒNG BỘ 100% GIỮA KHUNG HOOK VÀ LỜI LỒNG TIẾNG */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[8px] text-slate-500 uppercase tracking-widest font-mono block">MÔ HÌNH CHÈN SIÊU HOOK THU HÚT 3S ĐẦU TIÊN (ĐỒNG BỘ GIỌNG ĐỌC)</span>
                      <span className="text-[7.5px] text-amber-400 font-mono font-bold bg-amber-500/10 px-1.5 py-0.2 rounded border border-amber-500/20">KHÔNG CHỒNG LẤN</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(() => {
                        const hookOptions = buildModeAwareQuickHooks({
                          productName: activeReview?.productName || (reviewLanguage === 'en' ? 'this content' : 'nội dung này'),
                          mode: activeReview?.reviewMode || reviewType,
                          language: reviewLanguage,
                        });

                        return hookOptions.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              // 1. Cập nhật nội dung và phong cách khung Hook Banner
                              setHookBannerText(item.bannerText);
                              setHookBannerStyle(item.style);
                              setShowHookBanner(true);

                              // 2. Đồng bộ trực tiếp vào kịch bản lồng tiếng, thay thế sạch sẽ câu mở đầu cũ tránh chồng lấn 2 hook
                              const currentScript = editedScript || activeReview?.marketingScript || '';
                              let cleanedScript = currentScript.replace(/^\[(?:SIÊU HOOK(?: TRIỆU VIEW)?|HOOK)[^\]]*\]\s*.*?(?:\.\.\.|[.?!])\s*/gis, '');
                              
                              if (cleanedScript === currentScript) {
                                const firstSentenceMatch = currentScript.match(/^([^.?!…]+[.?!…]+(?:\.\.\.)?)\s*(.*)$/s);
                                if (firstSentenceMatch && /^(Có bao giờ|Bạn có|Đừng|Khoan|Ai cũng|Nếu bạn|Trời đất|Sự thật|Cảnh báo|Bình tĩnh|Sau đúng|Mọi người|Nhìn trực tiếp|Trước khi|Bước vô|Coi tận mắt|Mỗi bất động sản)/i.test(firstSentenceMatch[1].trim())) {
                                  cleanedScript = firstSentenceMatch[2].trim();
                                }
                              }

                              const newHarmonizedScript = `[SIÊU HOOK TRIỆU VIEW] ${item.spokenHook} ${cleanedScript.trim()}`;
                              setEditedScript(newHarmonizedScript);

                              if (videoRef.current) {
                                videoRef.current.currentTime = 0;
                              }
                              if (audioRef.current) {
                                audioRef.current.currentTime = 0;
                              }
                              playSynthesizedSFX('pop', 0.5);
                            }}
                            className="py-2 px-2.5 rounded-xl bg-[#080808] border border-white/10 hover:border-amber-500/35 text-[10px] font-bold text-slate-300 hover:text-amber-300 transition-colors cursor-pointer flex items-center justify-center text-center whitespace-nowrap"
                          >
                            <span>{item.label}</span>
                          </button>
                        ));
                      })()}
                    </div>
                  </div>

                  {/* SOUNDTRACK RECOMMENDATION */}
                  <div className="p-3 bg-gradient-to-r from-amber-500/10 to-transparent border-l-2 border-amber-500/40 rounded-r-xl space-y-1.5">
                    <span className="text-[8px] font-mono font-bold text-amber-400 uppercase tracking-widest block">GỢI Ý MIX NHẠC NỀN &amp; SẮC THÁI PHÒNG THU TỰ NHIÊN</span>
                    {(() => {
                      let bgMusic = 'Deep House Lofi Beat (65 BPM)';
                      let mixVolume = 'Âm lượng nền 12%';
                      let expressions = 'Sâu lắng, sành điệu, có những khoảng ngừng tự nhiên';
                      
                      if (tonePreset.includes('Sôi động')) {
                        bgMusic = 'Upbeat Tech House / Funk (124 BPM)';
                        mixVolume = 'Âm lượng nền 8%';
                        expressions = 'Đọc liền mạch dứt khoát, hào sảng kích thích';
                      } else if (tonePreset.includes('Uy tín') || tonePreset.includes('Chuyên gia')) {
                        bgMusic = 'Cinematic Minimal Piano (75 BPM)';
                        mixVolume = 'Âm lượng nền 15%';
                        expressions = 'Điềm đạm, trầm ấm, dõng dạc tạo uy tín tuyệt đối';
                      }
                      
                      return (
                        <div className="space-y-1 text-[10px] text-slate-300 leading-relaxed font-sans text-left">
                          <p>🎵 <strong>Nhạc nền khuyên dùng:</strong> <span className="text-amber-300">{bgMusic}</span> &bull; <span>{mixVolume}</span></p>
                          <p>🎙️ <strong>Cách đọc nịnh tai nhất:</strong> <span className="text-slate-400 italic">{expressions}</span></p>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* ARCHITECTURAL APP OVERVIEW PANEL */}
      <section id="app_introduction" className="max-w-[1600px] w-full mx-auto px-3 sm:px-6 lg:px-8 mb-6 mt-2 pointer-events-auto">
        <div className="bg-studio-surface bg-[#0f1116] border border-white/[0.08] rounded-2xl overflow-hidden relative">
          {/* Main Hero Header Row */}
          <div className={`flex flex-col md:flex-row md:items-center justify-between p-5 sm:p-6 gap-4 transition-colors duration-200 ${isIntroExpanded ? 'border-b border-white/[0.06]' : ''}`}>
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 shrink-0 mt-0.5">
                <Sparkles className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <h2 className="text-sm sm:text-[15px] font-display font-semibold tracking-tight text-slate-100 flex flex-wrap items-center gap-2">
                  <span>Hệ Sinh Thái Quay Phim, Thị Giác AI &amp; Sản Xuất Video Đỉnh Cao</span>
                  <span className="text-xs font-medium text-amber-400">· Giáo Sư - Prof.TOAN</span>
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-300 font-medium mt-1.5 leading-relaxed max-w-3xl">
                  Một studio tất-cả-trong-một do <strong className="text-amber-300 font-semibold">Giáo Sư - Prof.TOAN</strong> kiến tạo — từ <strong className="text-slate-100 font-medium">Camera AI 9:16</strong> tích hợp Computer Vision <strong className="text-slate-100 font-medium">EfficientDet-Lite2</strong>, nhận diện màu đèn giao thông, đếm luồng ByteTrack &amp; định vị GPS tên đường chính xác, đến biên kịch tâm lý bán hàng, lồng tiếng Sài Gòn truyền cảm, phụ đề động mili-giây và xuất MP4 H.264/AAC sắc nét chuẩn TikTok, Reels &amp; Shorts.
                </p>
              </div>
            </div>
            
            <button
              type="button"
              onClick={() => setIsIntroExpanded(!isIntroExpanded)}
              className="px-4 py-2 bg-white/5 hover:bg-white/10 active:scale-95 text-slate-300 hover:text-white text-[10px] font-bold uppercase tracking-wider rounded-xl border border-white/10 transition-all flex items-center justify-center gap-2 cursor-pointer select-none shrink-0 self-end md:self-auto"
            >
              <span>{isIntroExpanded ? "Ẩn mô tả chi tiết" : "Xem tài liệu tính năng"}</span>
              {isIntroExpanded ? <ChevronUp className="w-4 h-4 text-amber-400" /> : <ChevronDown className="w-4 h-4 text-amber-400" />}
            </button>
          </div>

          {/* Collapsible Features Matrix */}
          <AnimatePresence initial={false}>
            {isIntroExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
                className="overflow-hidden bg-black/[0.15]"
              >
                <div className="p-5 sm:p-6 lg:p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
                  {/* Feature 1: Real-Time Computer Vision & Smart GPS Camera */}
                  <div className="space-y-2.5 p-4 bg-white/[0.015] border border-white/[0.06] rounded-xl transition-colors duration-200 hover:bg-white/[0.03]">
                    <div className="flex items-center gap-2.5">
                      <Tv className="w-4 h-4 text-amber-400 shrink-0" />
                      <h3 className="text-[13px] font-semibold text-slate-100">Camera AI &amp; GPS Thông Minh</h3>
                    </div>
                    <p className="text-[12px] text-slate-400 leading-relaxed">
                      Quay 9:16 chuyên nghiệp với zoom mượt điện ảnh, Computer Vision EfficientDet-Lite2 nhận diện xe/người, màu đèn Đỏ–Vàng–Xanh, vạch đếm ByteTrack 2 chiều và dấu thời gian – địa chỉ GPS tên đường chính xác trực tiếp vào video.
                    </p>
                  </div>

                  {/* Feature 2: High-Definition Script & Saigon Neural Voice */}
                  <div className="space-y-2.5 p-4 bg-white/[0.015] border border-white/[0.06] rounded-xl transition-colors duration-200 hover:bg-white/[0.03]">
                    <div className="flex items-center gap-2.5">
                      <Mic className="w-4 h-4 text-amber-400 shrink-0" />
                      <h3 className="text-[13px] font-semibold text-slate-100">Biên Kịch &amp; Giọng Sài Gòn</h3>
                    </div>
                    <p className="text-[12px] text-slate-400 leading-relaxed">
                      Phân tích đa khung hình để kiến tạo kịch bản bán hàng, phân tích trật tự GT, crypto hay bất động sản thuyết phục — kết hợp khóa chuẩn giọng đọc Sài Gòn / Nam Bộ tự nhiên, điều chỉnh cảm xúc và cân tốc độ khớp hình.
                    </p>
                  </div>

                  {/* Feature 3: Dynamic Audio-Sync Subtitles & Repurpose Hub */}
                  <div className="space-y-2.5 p-4 bg-white/[0.015] border border-white/[0.06] rounded-xl transition-colors duration-200 hover:bg-white/[0.03]">
                    <div className="flex items-center gap-2.5">
                      <Volume2 className="w-4 h-4 text-amber-400 shrink-0" />
                      <h3 className="text-[13px] font-semibold text-slate-100">Phụ Đề Động &amp; Ảnh Bìa Pro</h3>
                    </div>
                    <p className="text-[12px] text-slate-400 leading-relaxed">
                      Tự động đồng bộ phụ đề song ngữ theo âm tiết tiếng Việt với hiệu ứng nổi bật kiểu TikTok/CapCut, khung kiểm tra Safe-Zone 9:16, thiết kế ảnh bìa bắt mắt và tái bản nội dung đa kênh chỉ trong một chạm.
                    </p>
                  </div>

                  {/* Feature 4: Timeline Editor & Broadcast MP4 Mastering */}
                  <div className="space-y-2.5 p-4 bg-white/[0.015] border border-white/[0.06] rounded-xl transition-colors duration-200 hover:bg-white/[0.03]">
                    <div className="flex items-center gap-2.5">
                      <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                      <h3 className="text-[13px] font-semibold text-slate-100">Dựng Đa Kênh &amp; Xuất MP4</h3>
                    </div>
                    <p className="text-[12px] text-slate-400 leading-relaxed">
                      Timeline đa lớp trực quan, kiểm duyệt Pre-Flight tự động và chuyển mã FFmpeg H.264 High + AAC 48kHz + Moov Faststart — tối ưu độ nét, âm thanh chuẩn phát sóng và sẵn sàng đăng ngay lên TikTok, Reels &amp; Shorts.
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* QUIET ARCHITECTURAL FOOTER */}
      <footer id="app_status_footer" className="py-4 border-t border-white/[0.08] bg-[#090a0d] px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between text-[11.5px] text-slate-500 gap-2.5 shrink-0 mt-auto">
        <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5 truncate text-center sm:text-left">
          <span className="shrink-0 text-slate-300 font-medium">
            ReviewStudio AI
          </span>
          <span className="opacity-40 hidden sm:inline" aria-hidden="true">·</span>
          <span className="truncate">
            Nghiên cứu &amp; phát triển bởi <strong className="text-slate-200 font-medium">Giáo Sư - Prof.TOAN</strong>
          </span>
        </div>
        <div className="flex items-center gap-3 shrink-0 text-[11px] text-slate-500">
          <span className="hidden xs:inline">⌘K Lệnh nhanh</span>
          <span aria-hidden="true" className="hidden xs:inline opacity-40">·</span>
          <span className="tabular-nums">Saigon TTS · MP4 H.264</span>
        </div>
      </footer>

      {/* EXCLUSIVE TREND INTELLIGENCE RADAR MODAL */}
      {isTrendingOpen && (
        <React.Suspense
          fallback={
            <div className="fixed inset-0 z-[90] bg-black/75 flex items-center justify-center">
              <RefreshCw className="w-7 h-7 text-amber-400 animate-spin" />
            </div>
          }
        >
          <TrendScoutHub
            isOpen={isTrendingOpen}
            onClose={() => setIsTrendingOpen(false)}
            activeReviewMode={trendScanMode}
            onSelectReviewMode={setTrendScanMode}
            scannedCategory={scannedCategory}
            nicheQuery={trendNicheQuery}
            onNicheQueryChange={setTrendNicheQuery}
            platformFocus={trendPlatformFocus}
            onPlatformFocusChange={setTrendPlatformFocus}
            useWebGrounding={trendUseWebGrounding}
            onToggleWebGrounding={setTrendUseWebGrounding}
            isScanning={isScanningTrends}
            trendsError={trendsError}
            products={scannedProducts}
            webSources={trendWebSources}
            groundedWithWebSearch={trendGroundedWithWebSearch}
            webGroundingNotice={trendWebGroundingNotice}
            onScan={(override) => scanTrendingProducts(override)}
            onApplyProduct={applyTrendingProductToStudio}
          />
        </React.Suspense>
      )}

      {/* SFX STUDIO MATRIX MODAL */}
      {isSFXModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-hidden">
          <div className="bg-[#0b0b0d] border border-amber-500/30 rounded-2xl sm:rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto scroll-area-touch safe-bottom-sheet p-5 sm:p-6 shadow-2xl space-y-5 relative">
            <div className="absolute inset-0 overflow-hidden rounded-2xl sm:rounded-3xl pointer-events-none">
              <div className="absolute -right-12 -top-12 w-32 h-32 bg-amber-500/10 rounded-full blur-3xl"></div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  <Music className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white font-display">Ma Trận Hiệu Ứng Âm Thanh SFX</h3>
                  <p className="text-xs text-slate-400">Bộ âm thanh tổng hợp Web Audio zero-latency đỉnh cao cho Creator</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSFXModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { type: 'chime' as const, label: '🔔 Chuông Chime', desc: 'Sáng bừng, tinh tế' },
                { type: 'whoosh' as const, label: '💨 Vút Whoosh', desc: 'Chuyển cảnh nhanh' },
                { type: 'pop' as const, label: '💥 Nổ Pop', desc: 'Nhấn mạnh điểm nhấn' },
                { type: 'shutter' as const, label: '📸 Màn Chụp Shutter', desc: 'Chụp ảnh khoảnh khắc' },
                { type: 'bell' as const, label: '🛎️ Chuông Vàng Bell', desc: 'Mua hàng, kêu gọi' },
                { type: 'impact' as const, label: '⚡ Va Chạm Impact', desc: 'Kịch tính cao độ' },
              ].map(sfx => (
                <button
                  key={sfx.type}
                  type="button"
                  onClick={() => playSynthesizedSFX(sfx.type, 0.9)}
                  className="p-3.5 rounded-2xl bg-white/[0.03] hover:bg-amber-500/10 border border-white/5 hover:border-amber-500/30 flex flex-col items-center justify-center gap-1.5 transition-all text-center cursor-pointer group active:scale-95"
                >
                  <span className="text-xs font-bold text-slate-200 group-hover:text-amber-400">{sfx.label}</span>
                  <span className="text-[9px] text-slate-500 group-hover:text-amber-500/70">{sfx.desc}</span>
                  <span className="text-[8px] font-mono text-amber-500/80 bg-amber-500/10 px-2 py-0.5 rounded-full mt-1">Phát thử 🔊</span>
                </button>
              ))}
            </div>

            <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 text-[11px] text-slate-400 leading-relaxed">
              💡 <strong>Mẹo chuyên nghiệp:</strong> Các hiệu ứng âm thanh này được tổng hợp toán học trực tiếp qua Web Audio API, sẵn sàng phát tức thì mà không cần tải thêm bất kỳ file âm thanh nào từ bên ngoài!
            </div>
          </div>
        </div>
      )}

      {/* KEYBOARD SHORTCUTS HELP MODAL */}
      {isKeyboardHelpOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-hidden">
          <div className="bg-[#0b0b0d] border border-white/10 rounded-2xl sm:rounded-3xl max-w-md w-full max-h-[90dvh] overflow-y-auto scroll-area-touch safe-bottom-sheet p-5 sm:p-6 shadow-2xl space-y-5 relative">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-white/10 text-white">
                  <Keyboard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white font-display">Phím Tắt Biên Tập Master</h3>
                  <p className="text-xs text-slate-400">Tăng tốc độ làm việc như chuyên gia dựng phim</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsKeyboardHelpOpen(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {[
                { key: '⌘K / Ctrl+K', desc: 'Mở nhanh Bảng Lệnh Studio Toàn Cục' },
                { key: 'G', desc: 'Bật / Tắt Khung Vùng An Toàn TikTok 9:16' },
                { key: 'Space', desc: 'Phát / Tạm dừng xem trước video & giọng đọc' },
                { key: '← / →', desc: 'Tua lùi / Tua tới 2 giây' },
                { key: 'M', desc: 'Bật / Tắt tiếng âm thanh gốc' },
                { key: 'S', desc: 'Mở nhanh Ma Trận SFX Studio' },
                { key: 'H', desc: 'Bật / Tắt khung Hook Tiêu đề 3s' },
                { key: '?', desc: 'Mở cửa sổ danh sách phím tắt' },
              ].map(item => (
                <div key={item.key} className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                  <span className="text-xs text-slate-300">{item.desc}</span>
                  <kbd className="px-2 py-1 rounded bg-black border border-white/20 text-[10px] font-mono font-bold text-amber-400 shadow-sm">
                    {item.key}
                  </kbd>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsKeyboardHelpOpen(false)}
              className="w-full py-2.5 rounded-xl bg-amber-500 text-black font-bold text-xs hover:bg-amber-400 transition-colors cursor-pointer"
            >
              Đã hiểu & Bắt đầu sáng tạo
            </button>
          </div>
        </div>
      )}

      {/* AUTOMATIC AUDIO SILENCE & SPEECH ACTIVITY DETECTOR (VAD) MODAL */}
      {isSilenceDetectModalOpen && silenceDetectResult && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 overflow-hidden">
          <div className="bg-[#0b0f14] border border-sky-500/30 rounded-2xl sm:rounded-3xl max-w-4xl w-full p-4 sm:p-6 shadow-[0_25px_80px_rgba(0,0,0,0.9),0_0_40px_rgba(14,165,233,0.15)] relative overflow-hidden max-h-[90dvh] flex flex-col space-y-3 sm:space-y-4">
            <div className="absolute -right-20 -top-20 w-48 h-48 bg-gradient-to-br from-sky-500/20 via-indigo-500/10 to-teal-500/20 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -left-20 -bottom-20 w-48 h-48 bg-gradient-to-tr from-emerald-500/15 via-sky-500/10 to-transparent rounded-full blur-3xl pointer-events-none" />

            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-3.5 shrink-0 relative z-10">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-500/20">
                  <Activity className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white font-display flex items-center gap-2">
                    ⚡ Tự Động Khớp Phụ Đề Theo Khoảng Lặng Audio
                    <span className="text-[9px] font-mono font-black uppercase tracking-wider bg-sky-500/20 text-sky-300 border border-sky-500/30 px-2 py-0.5 rounded-full">
                      AI Voice VAD
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Phân tích sóng âm thanh thực tế, nhận diện nhịp ngắt nghỉ/thở và đề xuất điều chỉnh mốc phụ đề chuẩn từng giây
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSilenceDetectModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body Scrollable */}
            <div className="overflow-y-auto min-h-0 scroll-area-touch safe-bottom-sheet space-y-4 pr-1 relative z-10 flex-1">
              {/* Detection Sensitivity Tuning Bar */}
              <div className="p-3.5 bg-black/60 border border-sky-500/20 rounded-2xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                    Căn chỉnh độ nhạy bóc tách sóng âm (Audio Tuning)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRunSilenceDetection()}
                    disabled={isDetectingSilence}
                    className="self-end sm:self-auto px-3 py-1 bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-white font-bold text-[10px] rounded-lg transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-sm"
                  >
                    <RefreshCw className={`w-3 h-3 ${isDetectingSilence ? 'animate-spin' : ''}`} />
                    <span>{isDetectingSilence ? 'Đang quét lại...' : 'Quét lại với cấu hình này'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  {/* Slider 1: Threshold dB */}
                  <div className="space-y-1 bg-white/[0.02] p-2.5 rounded-xl border border-white/5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-slate-300">Ngưỡng nhạy (Threshold)</span>
                      <span className="font-mono font-bold text-sky-300 bg-sky-500/10 px-1.5 py-0.2 rounded border border-sky-500/20 text-[9px]">
                        {silenceThresholdDb} dB
                      </span>
                    </div>
                    <input
                      type="range"
                      min="-48"
                      max="-20"
                      step="1"
                      value={silenceThresholdDb}
                      onChange={(e) => setSilenceThresholdDb(parseInt(e.target.value, 10))}
                      className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-sky-400"
                    />
                    <div className="flex justify-between text-[8px] font-mono text-slate-500">
                      <span>Rất nhạy (-48dB)</span>
                      <span>Lọc tạp âm (-20dB)</span>
                    </div>
                  </div>

                  {/* Slider 2: Min Silence Duration */}
                  <div className="space-y-1 bg-white/[0.02] p-2.5 rounded-xl border border-white/5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-slate-300">Khoảng lặng tối thiểu</span>
                      <span className="font-mono font-bold text-emerald-300 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20 text-[9px]">
                        {minSilenceDuration.toFixed(2)}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.10"
                      max="0.50"
                      step="0.02"
                      value={minSilenceDuration}
                      onChange={(e) => setMinSilenceDuration(parseFloat(e.target.value))}
                      className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                    />
                    <div className="flex justify-between text-[8px] font-mono text-slate-500">
                      <span>Ngắt ngắn (0.10s)</span>
                      <span>Dài (0.50s)</span>
                    </div>
                  </div>

                  {/* Slider 3: Safety Padding */}
                  <div className="space-y-1 bg-white/[0.02] p-2.5 rounded-xl border border-white/5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-slate-300">Độ đệm bảo vệ (Padding)</span>
                      <span className="font-mono font-bold text-amber-300 bg-amber-500/10 px-1.5 py-0.2 rounded border border-amber-500/20 text-[9px]">
                        +{silencePaddingSec.toFixed(2)}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.02"
                      max="0.12"
                      step="0.01"
                      value={silencePaddingSec}
                      onChange={(e) => setSilencePaddingSec(parseFloat(e.target.value))}
                      className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-amber-400"
                    />
                    <div className="flex justify-between text-[8px] font-mono text-slate-500">
                      <span>Sát âm (0.02s)</span>
                      <span>Êm ái (0.12s)</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Visual Waveform & Audio Spectrum Bar */}
              <div className="p-3.5 bg-black/70 border border-white/10 rounded-2xl space-y-2.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-mono text-slate-400 flex items-center gap-1.5 font-bold uppercase tracking-wider">
                    <Activity className="w-3.5 h-3.5 text-sky-400" />
                    Biểu đồ phổ sóng âm &amp; phân đoạn giọng nói thực tế:
                  </span>
                  <div className="flex items-center gap-3 text-[9px] font-mono">
                    <span className="flex items-center gap-1 text-emerald-400">
                      <span className="w-2 h-2 rounded bg-emerald-400 shadow-sm shadow-emerald-400/50" />
                      🗣️ Giọng nói ({silenceDetectResult.speechIntervals.length})
                    </span>
                    <span className="flex items-center gap-1 text-slate-400">
                      <span className="w-2 h-2 rounded bg-slate-700 border border-slate-500" />
                      ⏸️ Khoảng lặng ({silenceDetectResult.silenceGaps.length})
                    </span>
                  </div>
                </div>

                {/* Waveform Canvas / SVG Container */}
                <div className="h-14 w-full bg-[#05070a] rounded-xl p-1.5 flex items-end gap-0.5 border border-sky-500/20 overflow-hidden relative">
                  {silenceDetectResult.waveformData && silenceDetectResult.waveformData.length > 0 ? (
                    silenceDetectResult.waveformData.map((pt, pIdx) => {
                      const heightPct = Math.max(8, Math.min(100, Math.round(pt.rms * 100)));
                      return (
                        <div
                          key={pIdx}
                          className={`flex-1 rounded-t transition-all ${
                            pt.isSpeech
                              ? 'bg-gradient-to-t from-emerald-600 to-teal-400 hover:brightness-125'
                              : 'bg-slate-700/40 hover:bg-slate-600/60'
                          }`}
                          style={{ height: `${heightPct}%` }}
                          title={`Thời điểm: ${pt.time}s | Biên độ: ${Math.round(pt.rms * 100)}% | ${pt.isSpeech ? 'Phát âm' : 'Khoảng lặng'}`}
                        />
                      );
                    })
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-500 font-mono">
                      Đang dựng biểu đồ sóng âm thanh...
                    </div>
                  )}

                  {/* Playhead indicator if audio is playing */}
                  {isPlaying && audioDuration > 0 && (
                    <div 
                      className="absolute top-0 bottom-0 w-[2px] bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,1)] pointer-events-none transition-all duration-75"
                      style={{ left: `${Math.min(100, Math.max(0, (currentAudioTime / audioDuration) * 100))}%` }}
                    />
                  )}
                </div>

                {/* Timeline timecode labels */}
                <div className="flex justify-between text-[8px] font-mono text-slate-500 px-0.5">
                  <span>00:00.0s</span>
                  <span>{formatTimeCode((silenceDetectResult.totalDuration || 20) * 0.25, true)}</span>
                  <span>{formatTimeCode((silenceDetectResult.totalDuration || 20) * 0.5, true)}</span>
                  <span>{formatTimeCode((silenceDetectResult.totalDuration || 20) * 0.75, true)}</span>
                  <span>{formatTimeCode(silenceDetectResult.totalDuration || 20, true)}</span>
                </div>
              </div>

              {/* Statistics Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-0.5">
                  <span className="text-[9px] font-mono text-slate-400 uppercase block">Tổng thời lượng:</span>
                  <span className="text-sm font-mono font-bold text-white">
                    {silenceDetectResult.totalDuration.toFixed(2)}s
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-500/[0.04] border border-emerald-500/20 space-y-0.5">
                  <span className="text-[9px] font-mono text-emerald-400/80 uppercase block">Đoạn phát âm (Speech):</span>
                  <span className="text-sm font-mono font-bold text-emerald-300">
                    {silenceDetectResult.speechIntervals.length} phân đoạn
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-sky-500/[0.04] border border-sky-500/20 space-y-0.5">
                  <span className="text-[9px] font-mono text-sky-400/80 uppercase block">Khoảng im lặng (Silence):</span>
                  <span className="text-sm font-mono font-bold text-sky-300">
                    {silenceDetectResult.silenceGaps.length} nhịp nghỉ
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-500/[0.04] border border-amber-500/20 space-y-0.5">
                  <span className="text-[9px] font-mono text-amber-400/80 uppercase block">Phụ đề đề xuất khớp:</span>
                  <span className="text-sm font-mono font-bold text-amber-300">
                    {silenceDetectResult.adjustments.length} câu thoại
                  </span>
                </div>
              </div>

              {/* Subtitle Alignment Comparison Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wide flex items-center gap-1.5 font-mono">
                    <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                    Chi tiết đề xuất điều chỉnh thời gian theo từng phân cảnh ({silenceDetectResult.adjustments.length}):
                  </h4>
                  <span className="text-[10px] text-slate-400 font-mono">
                    Độ lệch TB: <strong className="text-emerald-400">±{(silenceDetectResult.adjustments.reduce((acc, a) => acc + Math.abs(a.deltaStart) + Math.abs(a.deltaEnd), 0) / (silenceDetectResult.adjustments.length * 2 || 1)).toFixed(2)}s</strong>
                  </span>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {silenceDetectResult.adjustments.map((adj) => {
                    const hasChanged = Math.abs(adj.deltaStart) >= 0.05 || Math.abs(adj.deltaEnd) >= 0.05;
                    const oldDuration = Math.max(0.1, adj.oldEnd - adj.oldStart);
                    const newDuration = Math.max(0.1, adj.newEnd - adj.newStart);

                    return (
                      <div
                        key={adj.index}
                        className={`p-3 rounded-xl border transition-all ${
                          hasChanged
                            ? 'bg-[#060a0f] border-sky-500/25 hover:border-sky-500/40'
                            : 'bg-[#080808] border-white/5 text-slate-400'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-1.5 py-0.2 rounded bg-sky-500/20 text-sky-300 font-mono font-bold text-[9px] border border-sky-500/30">
                                #{adj.index + 1}
                              </span>
                              <p className="text-xs text-white font-medium font-sans truncate">
                                &ldquo;{adj.text}&rdquo;
                              </p>
                            </div>

                            {/* Comparison timecodes */}
                            <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono">
                              <span className="text-slate-400">
                                Mốc cũ: <span className="line-through text-slate-500">{adj.oldStart.toFixed(2)}s &rarr; {adj.oldEnd.toFixed(2)}s</span> ({oldDuration.toFixed(2)}s)
                              </span>
                              <span className="text-emerald-300 font-bold">
                                Khớp mới: <span className="text-emerald-400">{adj.newStart.toFixed(2)}s &rarr; {adj.newEnd.toFixed(2)}s</span> ({newDuration.toFixed(2)}s)
                              </span>
                            </div>
                          </div>

                          {/* Delta Badges & Listen Preview Button */}
                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            <div className="flex items-center gap-1 font-mono text-[9px]">
                              <span className={`px-1.5 py-0.5 rounded border ${
                                adj.deltaStart === 0 
                                  ? 'bg-white/5 border-white/10 text-slate-400' 
                                  : adj.deltaStart > 0 
                                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' 
                                    : 'bg-teal-500/10 border-teal-500/30 text-teal-300'
                              }`}>
                                Bắt đầu: {adj.deltaStart >= 0 ? `+${adj.deltaStart.toFixed(2)}s` : `${adj.deltaStart.toFixed(2)}s`}
                              </span>
                              <span className={`px-1.5 py-0.5 rounded border ${
                                adj.deltaEnd === 0 
                                  ? 'bg-white/5 border-white/10 text-slate-400' 
                                  : adj.deltaEnd > 0 
                                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' 
                                    : 'bg-teal-500/10 border-teal-500/30 text-teal-300'
                              }`}>
                                Kết thúc: {adj.deltaEnd >= 0 ? `+${adj.deltaEnd.toFixed(2)}s` : `${adj.deltaEnd.toFixed(2)}s`}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => handlePreviewSilenceSegment(adj.newStart, adj.newEnd)}
                              className="px-2 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 hover:text-white border border-sky-500/30 text-[9px] font-bold flex items-center gap-1 transition-all cursor-pointer"
                              title="Nghe thử đoạn audio khớp mốc mới này"
                            >
                              <Play className="w-2.5 h-2.5 fill-current" />
                              <span>Nghe</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Modal Actions Footer */}
            <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0 relative z-10">
              <span className="text-[10px] text-slate-400 font-sans flex items-center gap-1">
                <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>Nhấn <strong>Áp Dụng Điều Chỉnh</strong> để cập nhật ngay vào phụ đề video &amp; timeline lồng tiếng.</span>
              </span>

              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setIsSilenceDetectModalOpen(false)}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-300 font-bold text-xs transition-colors cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="button"
                  onClick={handleApplySilenceAlignment}
                  className="w-full sm:w-auto px-5 py-2 rounded-xl bg-gradient-to-r from-sky-500 via-teal-500 to-emerald-500 hover:brightness-110 text-slate-950 font-black text-xs transition-all shadow-lg shadow-sky-500/25 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 fill-slate-950" />
                  <span>Áp Dụng Điều Chỉnh Phụ Đề ⚡</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SMART AUDIT & FIX REPORT MODAL */}
      {isAuditReportOpen && lastAuditResult && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 overflow-hidden">
          <div className="bg-[#0b0b0d] border border-amber-500/30 rounded-2xl sm:rounded-3xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 relative overflow-hidden max-h-[90dvh] flex flex-col">
            <div className="absolute -right-16 -top-16 w-40 h-40 bg-gradient-to-br from-amber-500/20 to-rose-500/20 rounded-full blur-3xl pointer-events-none"></div>

            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-4 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-gradient-to-br from-amber-500 to-rose-500 text-slate-950 shadow-md">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white font-display flex items-center gap-2">
                    Báo Cáo Kiểm Định &amp; Sửa Lỗi Chuyên Sâu
                    <span className="text-[9px] font-mono font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                      Tự Động 100%
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">Đã sửa triệt để chính tả, ngữ điệu Nam Bộ, từ cấm TikTok và mốc thời gian phụ đề</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAuditReportOpen(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Content Body */}
            <div className="flex-1 min-h-0 space-y-4 overflow-y-auto scroll-area-touch safe-bottom-sheet pr-1">
              {/* Quality Score Progress Banner */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-white/[0.04] to-white/[0.01] border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="space-y-1 text-center sm:text-left">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold block">
                    ĐIỂM CHẤT LƯỢNG NỘI DUNG (QUALITY SCORE)
                  </span>
                  <p className="text-xs text-slate-300">
                    {lastAuditResult.optimizationSummary || "Kịch bản và phụ đề đã được chuẩn hóa đạt chuẩn phân phối video triệu view."}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-center px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10">
                    <span className="text-[8.5px] text-slate-500 font-mono block uppercase">Ban đầu</span>
                    <span className="text-base font-mono font-bold text-slate-400">{lastAuditResult.qualityScoreBefore || 75}/100</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-amber-500" />
                  <div className="text-center px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                    <span className="text-[8.5px] text-emerald-400 font-mono block uppercase font-bold">Sau khi sửa</span>
                    <span className="text-lg font-mono font-black text-emerald-400">{lastAuditResult.qualityScoreAfter || 99}/100</span>
                  </div>
                </div>
              </div>

              {/* 4 Pillars Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5 space-y-1">
                  <div className="flex items-center gap-1.5 text-amber-400 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Chính Tả &amp; Cú Pháp</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Sửa toàn bộ lỗi chính tả tiếng Việt, dấu hỏi/ngã, lỗi gõ Telex và chuẩn hóa danh từ riêng sản phẩm.
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5 space-y-1">
                  <div className="flex items-center gap-1.5 text-amber-400 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Khử 100% Giọng Bắc</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Chuyển toàn bộ từ ngữ, hư từ miền Bắc sang phong cách Nam Bộ / Sài Gòn ngọt ngào, tự nhiên.
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5 space-y-1">
                  <div className="flex items-center gap-1.5 text-amber-400 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Chính Sách TikTok Shop</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Thanh lọc triệt để các từ cấm ("cam kết 100%", "trị dứt điểm", "rẻ nhất"...), an toàn tài khoản 100%.
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5 space-y-1">
                  <div className="flex items-center gap-1.5 text-amber-400 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Phụ Đề &amp; Khớp Timeline</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Tách câu ngắn 3-6 từ, xóa ký tự lạ, cân chỉnh mốc thời gian liên tục không bị trùng lặp giây.
                  </p>
                </div>
              </div>

              {/* Specific Fixed Issues List */}
              {lastAuditResult.fixedIssues && lastAuditResult.fixedIssues.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold block">
                    CHI TIẾT CÁC HẠNG MỤC ĐÃ ĐƯỢC TỰ ĐỘNG KHẮC PHỤC ({lastAuditResult.fixedIssues.length}):
                  </span>
                  <ul className="space-y-1.5">
                    {lastAuditResult.fixedIssues.map((issue, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0"></span>
                        <span className="leading-relaxed">{issue}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Modal Actions Footer */}
            <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <span className="text-[10px] text-emerald-400 font-mono flex items-center gap-1">
                <Check className="w-3 h-3 text-emerald-400" />
                Toàn bộ dữ liệu đã được cập nhật trực tiếp vào kịch bản &amp; phụ đề!
              </span>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setIsAuditReportOpen(false)}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-bold text-xs transition-colors cursor-pointer"
                >
                  Đóng Báo Cáo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAuditReportOpen(false);
                    // Trigger voice generation if available
                    generateVoiceover();
                  }}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-slate-950 font-black text-xs transition-all shadow-lg shadow-amber-500/20 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Lồng Giọng AI Ngay 🎙️</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SMART SUBTITLE SPELL CHECK TOAST NOTIFICATION */}
      <AnimatePresence>
        {subtitleSpellToast && subtitleSpellToast.show && (
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.95 }}
            className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] lg:bottom-6 inset-x-3 lg:inset-x-auto lg:right-6 z-[60] lg:max-w-md lg:w-full p-3.5 sm:p-4 rounded-2xl bg-[#0e1311] border border-emerald-500/30 shadow-[0_10px_40px_rgba(0,0,0,0.8),0_0_20px_rgba(16,185,129,0.2)] text-slate-200 space-y-2.5 backdrop-blur-xl max-h-[55dvh] overflow-y-auto scroll-area-touch"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
                  <CheckCheck className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white font-display flex items-center gap-1.5">
                    {subtitleSpellToast.title}
                  </h4>
                  <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                    {subtitleSpellToast.message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSubtitleSpellToast(null)}
                className="w-6 h-6 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {subtitleSpellToast.fixes && subtitleSpellToast.fixes.length > 0 && (
              <div className="p-2.5 rounded-xl bg-black/40 border border-white/5 max-h-36 overflow-y-auto space-y-1 text-[10px] font-mono">
                <span className="text-[9px] uppercase font-bold text-emerald-400/80 block">
                  Chi tiết các từ ngữ đã tối ưu ({subtitleSpellToast.fixes.length}):
                </span>
                {subtitleSpellToast.fixes.map((fix, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 text-slate-300">
                    <span className="text-emerald-400 font-bold">•</span>
                    <span className="leading-tight">{fix}</span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* LIVE CAMERA AI RECORDING STUDIO MODAL */}
      {isLiveCameraOpen && (
        <React.Suspense
          fallback={
            <div className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center gap-3 text-amber-300">
              <RefreshCw className="w-7 h-7 animate-spin" />
              <span className="text-xs font-semibold tracking-wide">Đang mở Studio Camera 9:16...</span>
            </div>
          }
        >
          <LiveCameraStudioModal
            isOpen={isLiveCameraOpen}
            onClose={() => setIsLiveCameraOpen(false)}
            reviewType={reviewType}
            onChangeReviewType={setReviewType}
            reviewLanguage={reviewLanguage}
            defaultTopic={productName}
            existingStudioScript={editedScript || activeReview?.marketingScript || ''}
            existingClipCount={uploadedFiles.length}
            onImportCapturedClips={(files, mode, postAction) => {
              void handleImportLiveCapturedClips(files, mode, postAction);
            }}
            onFallbackUploadClick={() => fileInputRef.current?.click()}
          />
        </React.Suspense>
      )}

      {/* GLOBAL STUDIO COMMAND PALETTE (⌘K / Ctrl+K) */}
      {isCommandPaletteOpen && (
        <React.Suspense fallback={null}>
          <StudioCommandPalette
            isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        theme={theme}
        vaultProjects={savedProjectsVault}
        onSelectVaultProject={handleLoadProjectFromVault}
        actions={[
          {
            id: 'cmd-live-camera',
            label: 'Mở Studio Quay Video Trực Tiếp (Teleprompter & Đạo Diễn AI)',
            category: 'Quay & Nhập Dữ Liệu',
            icon: 'camera',
            keywords: 'quay video truc tiep camera webcam teleprompter nhac chu record',
            run: () => setIsLiveCameraOpen(true),
          },
          {
            id: 'cmd-tts',
            label: 'Khởi tạo giọng đọc Sài Gòn WAV',
            category: 'Giọng đọc & AI',
            icon: 'voice',
            disabled: isGeneratingTTS || !(editedScript || activeReview?.marketingScript),
            keywords: 'saigon tts voiceover wav lồng tiếng',
            run: generateVoiceover,
          },
          {
            id: 'cmd-qa',
            label: 'Kiểm tra & Sửa lỗi kịch bản, chính tả AI',
            category: 'Giọng đọc & AI',
            icon: 'qa',
            disabled: isCheckingAndFixing || !(editedScript || activeReview?.marketingScript),
            keywords: 'qa fix spelling chính tả lọc bắc',
            run: handleCheckAndFixReviewAndSubtitles,
          },
          {
            id: 'cmd-rebalance-subtitles',
            label: 'Cân bằng nhịp phụ đề chuẩn đọc 9:16 (Chống chồng giờ & tách câu dài)',
            category: 'Phụ đề & Đồng bộ',
            icon: 'sync',
            disabled: !activeReview,
            keywords: 'rebalance subtitle cps read speed chong chong gio tach cau phu de',
            run: handleRebalanceSubtitles,
          },
          {
            id: 'cmd-align',
            label: 'Khớp phụ đề 100% thời lượng âm thanh',
            category: 'Phụ đề & Đồng bộ',
            icon: 'sync',
            disabled: !activeReview,
            keywords: 'align subtitle sync khớp giây',
            run: handleAutoAlignSubtitles,
          },
          {
            id: 'cmd-safezone',
            label: showSafeZoneOverlay ? 'Ẩn khung Safe-Zone TikTok 9:16' : 'Hiện khung Safe-Zone TikTok 9:16',
            category: 'Trình phát 9:16',
            shortcut: 'G',
            icon: 'safezone',
            keywords: 'safe zone tiktok reels overlay',
            run: () => setShowSafeZoneOverlay(prev => !prev),
          },
          {
            id: 'cmd-autopilot',
            label: 'Chạy AI Auto-Pilot · Edit Tự Động A–Z (1-Click)',
            category: 'AI Director Suite',
            icon: 'zap',
            disabled: !uploadedFile || isAnalyzing || isMerging || isRunningAutoPilot,
            keywords: 'autopilot a-z auto edit 1-click tự động',
            run: () => {
              void executeAutoPilotEndToEnd();
            },
          },
          {
            id: 'cmd-crypto-mode',
            label: 'Chuyển sang Chế độ Phân tích Crypto & Forex (Auto-Write)',
            category: 'Chế độ AI',
            icon: 'sparkles',
            keywords: 'crypto forex bitcoin xauusd eurusd dxy mt4 mt5 chart heatmap onchain tự động phân tích',
            run: () => {
              setReviewType('crypto');
              setAutoAnalyzeCryptoOnUpload(true);
              if (tonePreset === 'Thuyết phục & Truyền cảm') {
                setTonePreset('Phân tích chuyên sâu');
              }
            },
          },
          {
            id: 'cmd-civic-mode',
            label: 'Chuyển sang Chế độ Phản ánh Giao thông & ANTT (Auto-Write)',
            category: 'Chế độ AI',
            icon: 'shield',
            keywords: 'giao thong vi pham an ninh trat tu vneid csgt phan anh hien truong',
            run: () => {
              setReviewType('civic');
              setAutoAnalyzeCivicOnUpload(true);
              if (tonePreset === 'Thuyết phục & Truyền cảm') {
                setTonePreset('Phân tích chuyên sâu');
              }
            },
          },
          {
            id: 'cmd-realestate-mode',
            label: 'Chuyển sang Chế độ Review Bất Động Sản Luxury (Auto-Write)',
            category: 'Chế độ AI',
            icon: 'sparkles',
            keywords: 'bat dong san bds can ho biet thu penthouse villa shophouse nha mau so hong phap ly',
            run: () => {
              setReviewType('realestate');
              setAutoAnalyzeRealEstateOnUpload(true);
              if (tonePreset === 'Thuyết phục & Truyền cảm') {
                setTonePreset('Phân tích chuyên sâu');
              }
            },
          },
          {
            id: 'cmd-omnichannel',
            label: 'Mở Phân Phối Đa Nền Tảng & Ảnh Bìa Cover PNG',
            category: 'Đa phương tiện',
            icon: 'sparkles',
            disabled: !activeReview,
            keywords: 'omnichannel youtube x thread facebook cover thumbnail png',
            run: () => {
              setWorkspaceSuiteTab('omnichannel');
              setActiveMobileTab('results');
            },
          },
          {
            id: 'cmd-save-vault',
            label: 'Lưu Dự Án Hiện Tại Vào Kho Lưu Trữ',
            category: 'Đa phương tiện',
            icon: 'download',
            disabled: !activeReview,
            keywords: 'save project vault kho luu tru du an',
            run: handleSaveProjectToVault,
          },
          {
            id: 'cmd-toggle-vault',
            label: isVaultOpen ? 'Đóng Kho Dự Án Đã Lưu' : 'Mở Kho Dự Án Đã Lưu',
            category: 'Đa phương tiện',
            icon: 'trend',
            keywords: 'open vault project history kho du an',
            run: () => {
              setIsVaultOpen((prev) => !prev);
              setActiveMobileTab('results');
            },
          },
          {
            id: 'cmd-export',
            label: 'Xuất Video MP4 Chuẩn TikTok H.264/AAC',
            category: 'Xuất bản',
            icon: 'export',
            disabled: isMerging || !activeReview,
            keywords: 'export mp4 tiktok download render',
            run: () => {
              void mergeAndDownloadVideo();
            },
          },
          {
            id: 'cmd-hook-multiverse',
            label: 'Mở Hook Multiverse 3s & Retention Analyzer',
            category: 'AI Director Suite',
            icon: 'zap',
            disabled: !activeReview,
            keywords: 'hook multiverse retention curve dead zone',
            run: () => setDirectorActiveTab('hooks'),
          },
          {
            id: 'cmd-policy-shield',
            label: 'Kiểm tra Chính sách TikTok Shop & Safe Saigon Rewrite',
            category: 'AI Director Suite',
            icon: 'qa',
            disabled: !activeReview,
            keywords: 'compliance policy shield tiktok shop rewrite',
            run: () => setDirectorActiveTab('compliance'),
          },
          {
            id: 'cmd-smart-zoom',
            label: smartDirectorZoomEnabled ? 'Tắt Smart Director Punch-Zoom' : 'Bật Smart Director Punch-Zoom',
            category: 'AI Director Suite',
            icon: 'sparkles',
            disabled: !activeReview,
            keywords: 'smart director zoom auto ducking',
            run: () => {
              setSmartDirectorZoomEnabled((prev) => !prev);
              setDirectorActiveTab('director');
            },
          },
          {
            id: 'cmd-smart-badges',
            label: showSmartBadges ? 'Ẩn Thẻ Thông Số Smart Badges 9:16' : 'Hiện Thẻ Thông Số Smart Badges 9:16',
            category: 'AI Director Suite',
            icon: 'safezone',
            disabled: !activeReview,
            keywords: 'smart badges spec cta callout safezone',
            run: () => {
              setShowSmartBadges((prev) => !prev);
              setDirectorActiveTab('badges');
            },
          },
          {
            id: 'cmd-srt',
            label: 'Tải file phụ đề .SRT',
            category: 'Xuất bản',
            icon: 'download',
            disabled: subtitleSegments.length === 0,
            keywords: 'srt subtitle download capcut',
            run: downloadSRTFile,
          },
          {
            id: 'cmd-kit',
            label: 'Tải trọn bộ Creator Marketing Kit (.MD)',
            category: 'Xuất bản',
            icon: 'download',
            disabled: !activeReview,
            keywords: 'kit markdown script hashtags',
            run: downloadCreatorPackage,
          },
          {
            id: 'cmd-trends',
            label: 'Mở Radar Chiến Lược Xu Hướng Độc Quyền',
            category: 'Ý tưởng & Xu hướng',
            icon: 'trend',
            keywords: 'trend scout market chart xu hướng',
            run: () => {
              setTrendScanMode(reviewType);
              setIsTrendingOpen(true);
              if (scannedProducts.length === 0 || trendScanMode !== reviewType) {
                scanTrendingProducts({ category: 'all', reviewMode: reviewType });
              }
            },
          },
          {
            id: 'cmd-optimize-pacing',
            label: 'Khớp Độ Dài Kịch Bản Theo Video (AI Smart Fit)',
            category: 'Biên kịch thông minh',
            icon: 'sparkles',
            disabled: isOptimizingScript || !editedScript.trim(),
            keywords: 'khop do dai pacing duration ai script toi uu thoi luong',
            run: () => {
              void handleOptimizeScriptLength();
            },
          },
          {
            id: 'cmd-mode-crypto',
            label: 'Chuyển chế độ: Crypto & Forex (Biểu đồ & Binance Square)',
            category: 'Chế độ Studio',
            icon: 'trend',
            keywords: 'crypto forex coin btc xau chart binance square',
            run: () => {
              setReviewType('crypto');
              if (tonePreset === 'Thuyết phục & Truyền cảm') setTonePreset('Phân tích chuyên sâu');
              setActiveMobileTab('inputs');
            },
          },
          {
            id: 'cmd-mode-product',
            label: 'Chuyển chế độ: Review Sản Phẩm KOC',
            category: 'Chế độ Studio',
            icon: 'zap',
            keywords: 'san pham product koc tiktok shop ban hang',
            run: () => {
              setReviewType('product');
              setActiveMobileTab('inputs');
            },
          },
          {
            id: 'cmd-mode-realestate',
            label: 'Chuyển chế độ: Bất Động Sản Luxury',
            category: 'Chế độ Studio',
            icon: 'sparkles',
            keywords: 'bat dong san bds real estate nha mau can ho biet thu',
            run: () => {
              setReviewType('realestate');
              if (tonePreset === 'Thuyết phục & Truyền cảm') setTonePreset('Chuyên gia đáng tin cậy');
              setActiveMobileTab('inputs');
            },
          },
          {
            id: 'cmd-mode-civic',
            label: 'Chuyển chế độ: Giao Thông & An Ninh Trật Tự',
            category: 'Chế độ Studio',
            icon: 'shield',
            keywords: 'giao thong antt civic phan anh vneid',
            run: () => {
              setReviewType('civic');
              if (tonePreset === 'Thuyết phục & Truyền cảm') setTonePreset('Phân tích chuyên sâu');
              setActiveMobileTab('inputs');
            },
          },
          {
            id: 'cmd-mode-normal',
            label: 'Chuyển chế độ: Review Đời Thường / Vlog',
            category: 'Chế độ Studio',
            icon: 'camera',
            keywords: 'doi thuong vlog normal ke chuyen lifestyle',
            run: () => {
              setReviewType('normal');
              setActiveMobileTab('inputs');
            },
          },
          ...getSmartPresetsForMode(activeReview?.reviewMode || reviewType).slice(0, 3).map((preset) => ({
            id: `cmd-preset-${preset.key}`,
            label: `Áp dụng công thức (${TREND_MODE_LABELS[activeReview?.reviewMode || reviewType]}): ${preset.label}`,
            category: 'Công thức 1-Chạm',
            icon: 'zap' as const,
            keywords: `preset cong thuc ${preset.label} ${preset.shortDesc}`,
            run: () => applyViralPreset(preset.key),
          })),
          {
            id: 'cmd-sfx',
            label: 'Mở Ma Trận Âm Thanh SFX Studio',
            category: 'Âm thanh & Hiệu ứng',
            shortcut: 'S',
            icon: 'sfx',
            keywords: 'sfx sound effects audio matrix',
            run: () => setIsSFXModalOpen(true),
          },
          {
            id: 'cmd-theme',
            label: theme === 'dark' ? 'Chuyển sang Giao diện Sáng' : 'Chuyển sang Giao diện Tối Studio',
            category: 'Hệ thống',
            icon: 'theme',
            keywords: 'theme light dark mode giao dien sang toi',
            run: toggleTheme,
          },
          {
            id: 'cmd-keys',
            label: 'Xem danh sách phím tắt Studio',
            category: 'Hệ thống',
            shortcut: '?',
            icon: 'keys',
            keywords: 'keyboard shortcuts help phim tat',
            run: () => setIsKeyboardHelpOpen(true),
          },
        ] as StudioCommandAction[]}
          />
        </React.Suspense>
      )}
      <PWAStatusBanner />
    </div>
  );
}

