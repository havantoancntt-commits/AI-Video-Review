import { cleanSpeechWordsCount } from './reviewIntelligenceEngine';
import { protectFinancialTokens, restoreFinancialTokens } from './cryptoSubtitleEngine';
import type { ReviewAnalysisMode, StudioProjectSnapshot, SubtitleSegment } from './types';

export type StudioPresetKey =
  | 'tiktok-viral'
  | 'luxury-aesthetic'
  | 'tech-unboxing'
  | 'flash-sale'
  | 'organic-asmr';

export type StudioPresetIconKind =
  | 'zap'
  | 'gem'
  | 'cpu'
  | 'bag'
  | 'sparkles'
  | 'chart'
  | 'shield'
  | 'building'
  | 'film';

export interface SmartStudioPreset {
  key: StudioPresetKey;
  label: string;
  shortDesc: string;
  icon: StudioPresetIconKind;
  hookBannerStyle:
    | 'tiktok-yellow'
    | 'tiktok-red'
    | 'cyberpunk-neon'
    | 'beast-glow'
    | 'editorial-royal';
  subtitleStyle: 'tiktok' | 'capcut' | 'cyberpunk' | 'neon' | 'minimal';
  audioEffect: 'none' | 'bass' | 'reverb' | 'studio';
  wordHighlightEnabled: boolean;
  colorPreset: 'original' | 'vibrant' | 'warm' | 'cool' | 'cinematic';
  recommendedTone: string;
  sfxKind: 'chime' | 'whoosh' | 'shutter' | 'bell' | 'pop';
  accentClass: string;
}

export interface ScriptPacingFitReport {
  wordCount: number;
  charCount: number;
  estimatedSpeechSec: number;
  targetDurationSec: number;
  effectiveWps: number;
  deltaSec: number;
  fitPercent: number;
  recommendedMinWords: number;
  recommendedMaxWords: number;
  status: 'empty' | 'optimal' | 'too_long' | 'too_short';
  headlineVi: string;
  guidanceVi: string;
}

/**
 * Normalizes Vietnamese and Latin strings by stripping diacritics and collapsing spaces
 * so quick search works seamlessly whether the user types "xuat video" or "Xuất Video".
 */
export function normalizeVietnameseSearch(input: string): string {
  if (!input) return '';
  return input
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Diacritic-insensitive multi-token matcher across any number of candidate text fields.
 */
export function matchesSmartQuery(
  query: string,
  ...fields: Array<string | undefined | null>
): boolean {
  const normalizedQuery = normalizeVietnameseSearch(query);
  if (!normalizedQuery) return true;
  const tokens = normalizedQuery.split(' ').filter(Boolean);
  if (tokens.length === 0) return true;

  const haystack = normalizeVietnameseSearch(fields.filter(Boolean).join(' '));
  return tokens.every((token) => haystack.includes(token));
}

/**
 * Filters locally saved Studio projects using diacritic-insensitive search across
 * title, summary, mode label, and edited script.
 */
export function filterVaultProjects(
  vault: StudioProjectSnapshot[],
  query: string
): StudioProjectSnapshot[] {
  if (!Array.isArray(vault)) return [];
  if (!query.trim()) return vault;
  return vault.filter((snap) =>
    matchesSmartQuery(
      query,
      snap.review?.productName,
      snap.review?.summary,
      snap.review?.category,
      snap.reviewType,
      snap.editedScript
    )
  );
}

/**
 * Returns 5 mode-aware 1-click production recipes tailored to the active analysis domain
 * (Crypto/Forex, Real Estate, Civic/Traffic, Vlog/Normal, or Product KOC).
 */
export function getSmartPresetsForMode(mode: ReviewAnalysisMode): SmartStudioPreset[] {
  if (mode === 'crypto') {
    return [
      {
        key: 'tiktok-viral',
        label: 'Alpha Nhanh 3s',
        shortDesc: 'Hook vàng tương phản cao, phụ đề từng nhịp, bass rõ lực cho bản tin chart.',
        icon: 'zap',
        hookBannerStyle: 'tiktok-yellow',
        subtitleStyle: 'tiktok',
        audioEffect: 'bass',
        wordHighlightEnabled: true,
        colorPreset: 'vibrant',
        recommendedTone: 'Phân tích chuyên sâu',
        sfxKind: 'chime',
        accentClass: 'bg-amber-400 text-slate-950 border-amber-300',
      },
      {
        key: 'tech-unboxing',
        label: 'Chart Neon 4K',
        shortDesc: 'Phối màu lạnh sắc nét cho biểu đồ nến & chỉ báo kỹ thuật ban đêm.',
        icon: 'chart',
        hookBannerStyle: 'cyberpunk-neon',
        subtitleStyle: 'cyberpunk',
        audioEffect: 'none',
        wordHighlightEnabled: true,
        colorPreset: 'cool',
        recommendedTone: 'Phân tích chuyên sâu',
        sfxKind: 'shutter',
        accentClass: 'bg-cyan-400 text-slate-950 border-cyan-300',
      },
      {
        key: 'luxury-aesthetic',
        label: 'Định Chế Pro',
        shortDesc: 'Phong cách Institutional tối giản sang trọng, giọng phòng thu điềm tĩnh.',
        icon: 'gem',
        hookBannerStyle: 'editorial-royal',
        subtitleStyle: 'capcut',
        audioEffect: 'reverb',
        wordHighlightEnabled: true,
        colorPreset: 'cinematic',
        recommendedTone: 'Chuyên gia đáng tin cậy',
        sfxKind: 'whoosh',
        accentClass: 'bg-amber-500 text-slate-950 border-amber-400',
      },
      {
        key: 'flash-sale',
        label: 'Cảnh Báo Biến Động',
        shortDesc: 'Hook đỏ nổi bật vùng thanh khoản & rủi ro cần chú ý tức thì.',
        icon: 'shield',
        hookBannerStyle: 'tiktok-red',
        subtitleStyle: 'tiktok',
        audioEffect: 'bass',
        wordHighlightEnabled: true,
        colorPreset: 'warm',
        recommendedTone: 'Sôi động & Hài hước',
        sfxKind: 'chime',
        accentClass: 'bg-rose-500 text-white border-rose-400',
      },
      {
        key: 'organic-asmr',
        label: 'Biểu Đồ Gốc',
        shortDesc: 'Giữ nguyên màu sàn giao dịch 100%, phụ đề gọn không che thanh giá.',
        icon: 'sparkles',
        hookBannerStyle: 'beast-glow',
        subtitleStyle: 'minimal',
        audioEffect: 'none',
        wordHighlightEnabled: false,
        colorPreset: 'original',
        recommendedTone: 'Phân tích chuyên sâu',
        sfxKind: 'bell',
        accentClass: 'bg-emerald-500 text-slate-950 border-emerald-400',
      },
    ];
  }

  if (mode === 'realestate') {
    return [
      {
        key: 'luxury-aesthetic',
        label: 'Kiến Trúc 4K',
        shortDesc: 'Tông điện ảnh ấm, phụ đề tinh tế tôn chiều sâu không gian & ánh sáng.',
        icon: 'building',
        hookBannerStyle: 'editorial-royal',
        subtitleStyle: 'capcut',
        audioEffect: 'reverb',
        wordHighlightEnabled: true,
        colorPreset: 'cinematic',
        recommendedTone: 'Chuyên gia đáng tin cậy',
        sfxKind: 'whoosh',
        accentClass: 'bg-amber-500 text-slate-950 border-amber-400',
      },
      {
        key: 'tiktok-viral',
        label: 'Hook Xem Nhà 3s',
        shortDesc: 'Giữ chân ngay 3 giây đầu khi bước vào phòng khách & tầm view chính.',
        icon: 'zap',
        hookBannerStyle: 'tiktok-yellow',
        subtitleStyle: 'tiktok',
        audioEffect: 'bass',
        wordHighlightEnabled: true,
        colorPreset: 'vibrant',
        recommendedTone: 'Thuyết phục & Truyền cảm',
        sfxKind: 'chime',
        accentClass: 'bg-amber-400 text-slate-950 border-amber-300',
      },
      {
        key: 'tech-unboxing',
        label: 'Thẩm Định Chi Tiết',
        shortDesc: 'Tông màu trung thực soi vật liệu bàn giao, hướng nắng và thông số.',
        icon: 'cpu',
        hookBannerStyle: 'cyberpunk-neon',
        subtitleStyle: 'cyberpunk',
        audioEffect: 'none',
        wordHighlightEnabled: true,
        colorPreset: 'cool',
        recommendedTone: 'Phân tích chuyên sâu',
        sfxKind: 'shutter',
        accentClass: 'bg-cyan-400 text-slate-950 border-cyan-300',
      },
      {
        key: 'flash-sale',
        label: 'Điểm Nhấn Đầu Tư',
        shortDesc: 'Hook đỏ nhấn mạnh tiềm năng khai thác dòng tiền & lưu ý pháp lý.',
        icon: 'bag',
        hookBannerStyle: 'tiktok-red',
        subtitleStyle: 'tiktok',
        audioEffect: 'bass',
        wordHighlightEnabled: true,
        colorPreset: 'warm',
        recommendedTone: 'Chuyên gia đáng tin cậy',
        sfxKind: 'chime',
        accentClass: 'bg-rose-500 text-white border-rose-400',
      },
      {
        key: 'organic-asmr',
        label: 'Không Gian Gốc',
        shortDesc: 'Giữ màu sắc tự nhiên và âm thanh môi trường thực tế khi quay walkthrough.',
        icon: 'sparkles',
        hookBannerStyle: 'beast-glow',
        subtitleStyle: 'minimal',
        audioEffect: 'none',
        wordHighlightEnabled: false,
        colorPreset: 'original',
        recommendedTone: 'Tâm sự chân thành',
        sfxKind: 'bell',
        accentClass: 'bg-emerald-500 text-slate-950 border-emerald-400',
      },
    ];
  }

  if (mode === 'civic') {
    return [
      {
        key: 'flash-sale',
        label: 'Cảnh Báo Hiện Trường',
        shortDesc: 'Hook đỏ rõ ràng phản ánh tình huống giao thông & an toàn công cộng.',
        icon: 'shield',
        hookBannerStyle: 'tiktok-red',
        subtitleStyle: 'tiktok',
        audioEffect: 'bass',
        wordHighlightEnabled: true,
        colorPreset: 'vibrant',
        recommendedTone: 'Phân tích chuyên sâu',
        sfxKind: 'chime',
        accentClass: 'bg-rose-500 text-white border-rose-400',
      },
      {
        key: 'tiktok-viral',
        label: 'Điểm Tin Nhanh',
        shortDesc: 'Phụ đề từng chữ rõ ràng để người xem nắm ngay diễn biến trong 3 giây đầu.',
        icon: 'zap',
        hookBannerStyle: 'tiktok-yellow',
        subtitleStyle: 'tiktok',
        audioEffect: 'none',
        wordHighlightEnabled: true,
        colorPreset: 'vibrant',
        recommendedTone: 'Chuyên gia đáng tin cậy',
        sfxKind: 'pop',
        accentClass: 'bg-amber-400 text-slate-950 border-amber-300',
      },
      {
        key: 'tech-unboxing',
        label: 'Phân Tích Góc Quay',
        shortDesc: 'Tăng độ sắc nét biển báo, vạch kẻ đường và mốc thời gian hiện trường.',
        icon: 'cpu',
        hookBannerStyle: 'cyberpunk-neon',
        subtitleStyle: 'cyberpunk',
        audioEffect: 'none',
        wordHighlightEnabled: true,
        colorPreset: 'cool',
        recommendedTone: 'Phân tích chuyên sâu',
        sfxKind: 'shutter',
        accentClass: 'bg-cyan-400 text-slate-950 border-cyan-300',
      },
      {
        key: 'luxury-aesthetic',
        label: 'Phóng Sự Chỉnh Chu',
        shortDesc: 'Bố cục editorial điềm đạm, khách quan chuẩn mực truyền thông cộng đồng.',
        icon: 'film',
        hookBannerStyle: 'editorial-royal',
        subtitleStyle: 'capcut',
        audioEffect: 'none',
        wordHighlightEnabled: true,
        colorPreset: 'cinematic',
        recommendedTone: 'Chuyên gia đáng tin cậy',
        sfxKind: 'whoosh',
        accentClass: 'bg-amber-500 text-slate-950 border-amber-400',
      },
      {
        key: 'organic-asmr',
        label: 'Tư Liệu Gốc Sạch',
        shortDesc: 'Bảo toàn nguyên bản khung hình & âm thanh hiện trường phục vụ đối chiếu.',
        icon: 'sparkles',
        hookBannerStyle: 'beast-glow',
        subtitleStyle: 'minimal',
        audioEffect: 'none',
        wordHighlightEnabled: false,
        colorPreset: 'original',
        recommendedTone: 'Phân tích chuyên sâu',
        sfxKind: 'bell',
        accentClass: 'bg-emerald-500 text-slate-950 border-emerald-400',
      },
    ];
  }

  if (mode === 'normal') {
    return [
      {
        key: 'tiktok-viral',
        label: 'Story Giữ Chân',
        shortDesc: 'Nhịp kể chuyện lôi cuốn, phụ đề từng từ giữ mắt người xem tới giây cuối.',
        icon: 'zap',
        hookBannerStyle: 'tiktok-yellow',
        subtitleStyle: 'tiktok',
        audioEffect: 'bass',
        wordHighlightEnabled: true,
        colorPreset: 'vibrant',
        recommendedTone: 'Tâm sự chân thành',
        sfxKind: 'chime',
        accentClass: 'bg-amber-400 text-slate-950 border-amber-300',
      },
      {
        key: 'luxury-aesthetic',
        label: 'Điện Ảnh Vlog',
        shortDesc: 'Màu phim ấm chiều sâu, phụ đề CapCut thanh lịch & giọng trầm ấm.',
        icon: 'film',
        hookBannerStyle: 'editorial-royal',
        subtitleStyle: 'capcut',
        audioEffect: 'reverb',
        wordHighlightEnabled: true,
        colorPreset: 'cinematic',
        recommendedTone: 'Thuyết phục & Truyền cảm',
        sfxKind: 'whoosh',
        accentClass: 'bg-amber-500 text-slate-950 border-amber-400',
      },
      {
        key: 'organic-asmr',
        label: 'Đời Thường Gốc',
        shortDesc: 'Tối giản tuyệt đối, giữ âm thanh không gian tự nhiên và phụ đề gọn.',
        icon: 'sparkles',
        hookBannerStyle: 'beast-glow',
        subtitleStyle: 'minimal',
        audioEffect: 'none',
        wordHighlightEnabled: false,
        colorPreset: 'original',
        recommendedTone: 'Tâm sự chân thành',
        sfxKind: 'bell',
        accentClass: 'bg-emerald-500 text-slate-950 border-emerald-400',
      },
      {
        key: 'tech-unboxing',
        label: 'Cận Cảnh Sắc Nét',
        shortDesc: 'Nổi bật chi tiết khung hình chuyển động nhanh với phụ đề nổi khối.',
        icon: 'cpu',
        hookBannerStyle: 'cyberpunk-neon',
        subtitleStyle: 'cyberpunk',
        audioEffect: 'none',
        wordHighlightEnabled: true,
        colorPreset: 'cool',
        recommendedTone: 'Phân tích chuyên sâu',
        sfxKind: 'shutter',
        accentClass: 'bg-cyan-400 text-slate-950 border-cyan-300',
      },
      {
        key: 'flash-sale',
        label: 'Điểm Nhấn Kịch Tính',
        shortDesc: 'Hook đỏ tạo tò mò cao cho các tình huống bất ngờ trong clip.',
        icon: 'bag',
        hookBannerStyle: 'tiktok-red',
        subtitleStyle: 'tiktok',
        audioEffect: 'bass',
        wordHighlightEnabled: true,
        colorPreset: 'warm',
        recommendedTone: 'Sôi động & Hài hước',
        sfxKind: 'chime',
        accentClass: 'bg-rose-500 text-white border-rose-400',
      },
    ];
  }

  // Default: mode === 'product'
  return [
    {
      key: 'tiktok-viral',
      label: 'TikTok Mega Viral',
      shortDesc: 'Hook vàng neon giữ chân 3s đầu, phụ đề từng chữ, bass sống động.',
      icon: 'zap',
      hookBannerStyle: 'tiktok-yellow',
      subtitleStyle: 'tiktok',
      audioEffect: 'bass',
      wordHighlightEnabled: true,
      colorPreset: 'vibrant',
      recommendedTone: 'Thuyết phục & Truyền cảm',
      sfxKind: 'chime',
      accentClass: 'bg-amber-400 text-slate-950 border-amber-300',
    },
    {
      key: 'luxury-aesthetic',
      label: 'Luxury 4K',
      shortDesc: 'Tông màu Cinematic ấm, phụ đề CapCut tinh tế, âm thanh phòng thu.',
      icon: 'gem',
      hookBannerStyle: 'editorial-royal',
      subtitleStyle: 'capcut',
      audioEffect: 'reverb',
      wordHighlightEnabled: true,
      colorPreset: 'cinematic',
      recommendedTone: 'Chuyên gia đáng tin cậy',
      sfxKind: 'whoosh',
      accentClass: 'bg-amber-500 text-slate-950 border-amber-400',
    },
    {
      key: 'tech-unboxing',
      label: 'Tech Master',
      shortDesc: 'Phong cách Cyberpunk sắc nét chi tiết, tông lạnh công nghệ, SFX shutter.',
      icon: 'cpu',
      hookBannerStyle: 'cyberpunk-neon',
      subtitleStyle: 'cyberpunk',
      audioEffect: 'none',
      wordHighlightEnabled: true,
      colorPreset: 'cool',
      recommendedTone: 'Phân tích chuyên sâu',
      sfxKind: 'shutter',
      accentClass: 'bg-cyan-400 text-slate-950 border-cyan-300',
    },
    {
      key: 'flash-sale',
      label: 'Flash Sale',
      shortDesc: 'Hook đỏ thúc đẩy chuyển đổi, màu ấm nổi bật CTA giỏ hàng.',
      icon: 'bag',
      hookBannerStyle: 'tiktok-red',
      subtitleStyle: 'tiktok',
      audioEffect: 'bass',
      wordHighlightEnabled: true,
      colorPreset: 'warm',
      recommendedTone: 'Sôi động & Hài hước',
      sfxKind: 'chime',
      accentClass: 'bg-rose-500 text-white border-rose-400',
    },
    {
      key: 'organic-asmr',
      label: 'Organic ASMR',
      shortDesc: 'Tối giản chân thực, giữ nguyên chất liệu hình ảnh & âm thanh gốc.',
      icon: 'sparkles',
      hookBannerStyle: 'beast-glow',
      subtitleStyle: 'minimal',
      audioEffect: 'none',
      wordHighlightEnabled: false,
      colorPreset: 'original',
      recommendedTone: 'Tâm sự chân thành',
      sfxKind: 'bell',
      accentClass: 'bg-emerald-500 text-slate-950 border-emerald-400',
    },
  ];
}

/**
 * Calibrates spoken script pacing against actual video duration & playback speed,
 * returning exact speech duration, temporal delta, fit percentage, and action guidance.
 */
export function analyzeScriptPacingFit(params: {
  scriptText: string;
  durationSec: number;
  speechSpeed?: number;
  language?: 'vi' | 'en';
}): ScriptPacingFitReport {
  const { scriptText, durationSec, speechSpeed = 1.0, language = 'vi' } = params;
  const trimmed = (scriptText || '').trim();
  const safeDuration = Math.max(5, Math.round((durationSec > 0 ? durationSec : 18) * 10) / 10);
  const clampedSpeed = Math.max(0.75, Math.min(1.5, Number.isFinite(speechSpeed) ? speechSpeed : 1.0));
  const baseWps = language === 'en' ? 2.35 : 2.25;
  const effectiveWps = Math.round(baseWps * clampedSpeed * 100) / 100;

  const wordCount = cleanSpeechWordsCount(trimmed);
  const charCount = trimmed.length;
  const recommendedMinWords = Math.max(12, Math.round(safeDuration * (effectiveWps * 0.85)));
  const recommendedMaxWords = Math.max(recommendedMinWords + 4, Math.round(safeDuration * (effectiveWps * 1.02)));

  if (wordCount === 0) {
    return {
      wordCount: 0,
      charCount: 0,
      estimatedSpeechSec: 0,
      targetDurationSec: safeDuration,
      effectiveWps,
      deltaSec: -safeDuration,
      fitPercent: 0,
      recommendedMinWords,
      recommendedMaxWords,
      status: 'empty',
      headlineVi: 'Chưa có kịch bản thoại',
      guidanceVi: `Khung hình ${safeDuration.toFixed(0)}s cần khoảng ${recommendedMinWords}–${recommendedMaxWords} từ để khớp nhịp.`,
    };
  }

  const estimatedSpeechSec = Math.round((wordCount / effectiveWps) * 10) / 10;
  const targetFinishSec = safeDuration * 0.92;
  const deltaSec = Math.round((estimatedSpeechSec - safeDuration) * 10) / 10;

  const deviationRatio = Math.abs(estimatedSpeechSec - targetFinishSec) / safeDuration;
  const fitPercent = Math.round(Math.max(0, Math.min(100, (1 - deviationRatio * 1.15) * 100)));

  let status: ScriptPacingFitReport['status'] = 'optimal';
  if (estimatedSpeechSec > safeDuration * 1.03 || wordCount > recommendedMaxWords) {
    status = 'too_long';
  } else if (estimatedSpeechSec < safeDuration * 0.72 || wordCount < recommendedMinWords) {
    status = 'too_short';
  }

  if (status === 'optimal') {
    return {
      wordCount,
      charCount,
      estimatedSpeechSec,
      targetDurationSec: safeDuration,
      effectiveWps,
      deltaSec,
      fitPercent: Math.max(85, fitPercent),
      recommendedMinWords,
      recommendedMaxWords,
      status,
      headlineVi: `Khớp nhịp ${Math.max(85, fitPercent)}%`,
      guidanceVi: `${wordCount} từ (~${estimatedSpeechSec.toFixed(1)}s thoại) vừa vặn với video ${safeDuration.toFixed(1)}s ở tốc độ ${clampedSpeed.toFixed(2)}x.`,
    };
  }

  if (status === 'too_long') {
    const excessWords = Math.max(1, wordCount - recommendedMaxWords);
    return {
      wordCount,
      charCount,
      estimatedSpeechSec,
      targetDurationSec: safeDuration,
      effectiveWps,
      deltaSec,
      fitPercent,
      recommendedMinWords,
      recommendedMaxWords,
      status,
      headlineVi: `Dư ~${excessWords} từ (+${Math.max(0.1, deltaSec).toFixed(1)}s)`,
      guidanceVi: `Lời thoại ước tính ${estimatedSpeechSec.toFixed(1)}s vượt khung ${safeDuration.toFixed(1)}s — nên bấm Khớp Độ Dài AI hoặc tăng Auto-Sync.`,
    };
  }

  const missingWords = Math.max(1, recommendedMinWords - wordCount);
  return {
    wordCount,
    charCount,
    estimatedSpeechSec,
    targetDurationSec: safeDuration,
    effectiveWps,
    deltaSec,
    fitPercent,
    recommendedMinWords,
    recommendedMaxWords,
    status,
    headlineVi: `Thiếu ~${missingWords} từ (${deltaSec.toFixed(1)}s)`,
    guidanceVi: `Lời thoại ước tính ${estimatedSpeechSec.toFixed(1)}s sẽ kết thúc sớm trước video ${safeDuration.toFixed(1)}s — có thể mở rộng ý bằng AI.`,
  };
}

export interface SubtitleRhythmAudit {
  segmentCount: number;
  overlapCount: number;
  flashCount: number;
  denseCount: number;
  averageCps: number;
  peakCps: number;
  status: 'empty' | 'optimal' | 'needs_tuning';
  headlineVi: string;
  guidanceVi: string;
}

/**
 * Evaluates subtitle timing continuity, flash cues (<0.55s), reading speed (CPS),
 * and mobile line density (>44 chars) across all active subtitle segments.
 */
export function analyzeSubtitleReadability(
  segments: SubtitleSegment[],
  targetDurationSec?: number
): SubtitleRhythmAudit {
  if (!Array.isArray(segments) || segments.length === 0) {
    return {
      segmentCount: 0,
      overlapCount: 0,
      flashCount: 0,
      denseCount: 0,
      averageCps: 0,
      peakCps: 0,
      status: 'empty',
      headlineVi: 'Chưa có phụ đề',
      guidanceVi: 'Phân tích video hoặc nhập kịch bản để tạo timeline phụ đề tự động.',
    };
  }

  let overlapCount = 0;
  let flashCount = 0;
  let denseCount = 0;
  let totalChars = 0;
  let totalDur = 0;
  let peakCps = 0;

  const sorted = [...segments].sort((a, b) => a.start - b.start);
  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    const cleanText = String(cur.text || '').trim();
    const dur = Math.max(0.05, Number((cur.end - cur.start).toFixed(3)));
    if (i > 0 && cur.start < sorted[i - 1].end - 0.01) {
      overlapCount += 1;
    }
    if (dur < 0.55) {
      flashCount += 1;
    }
    const cps = cleanText.length / dur;
    if (cps > peakCps) peakCps = cps;
    if (cleanText.length > 44 || cps > 20) {
      denseCount += 1;
    }
    totalChars += cleanText.length;
    totalDur += dur;
  }

  const effectiveDur = targetDurationSec && targetDurationSec > 0 ? Math.max(totalDur, 0.5) : Math.max(totalDur, 0.5);
  const averageCps = Math.round((totalChars / effectiveDur) * 10) / 10;
  const roundedPeak = Math.round(peakCps * 10) / 10;

  const issues: string[] = [];
  if (overlapCount > 0) issues.push(`${overlapCount} câu chồng mốc giờ`);
  if (flashCount > 0) issues.push(`${flashCount} câu lướt quá nhanh (<0.55s)`);
  if (denseCount > 0) issues.push(`${denseCount} câu quá dài (>44 ký tự hoặc >20 CPS)`);

  if (issues.length === 0) {
    return {
      segmentCount: sorted.length,
      overlapCount: 0,
      flashCount: 0,
      denseCount: 0,
      averageCps,
      peakCps: roundedPeak,
      status: 'optimal',
      headlineVi: `${sorted.length} câu · ${averageCps.toFixed(1)} ký tự/giây`,
      guidanceVi: `Nhịp phụ đề chuẩn đọc nhanh 9:16 (tối đa ${roundedPeak.toFixed(1)} CPS, không chồng giờ).`,
    };
  }

  return {
    segmentCount: sorted.length,
    overlapCount,
    flashCount,
    denseCount,
    averageCps,
    peakCps: roundedPeak,
    status: 'needs_tuning',
    headlineVi: issues[0],
    guidanceVi: `Phát hiện ${issues.join(', ')}. Bấm Cân nhịp phụ đề để tách câu an toàn & dàn đều thời lượng.`,
  };
}

function splitLongCuePreservingTokens(text: string, maxCharsPerCue: number): string[] {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length <= maxCharsPerCue) return clean ? [clean] : [];

  const { maskedText, tokens } = protectFinancialTokens(clean);
  const words = maskedText.split(/\s+/).filter(Boolean);
  if (words.length <= 2) return [clean];

  const restoredLength = (slice: string[]) =>
    restoreFinancialTokens(slice.join(' '), tokens).length;

  const chunks: string[] = [];
  let current: string[] = [];

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = [...current, word];
    const candidateLen = restoredLength(candidate);

    if (current.length > 0 && candidateLen > maxCharsPerCue) {
      chunks.push(restoreFinancialTokens(current.join(' '), tokens).trim());
      current = [word];
    } else {
      current = candidate;
      const restoredWord = restoreFinancialTokens(word, tokens);
      const hasClausePause = /[,;:\u2014]$/.test(restoredWord);
      if (
        hasClausePause &&
        restoredLength(current) >= Math.max(16, Math.floor(maxCharsPerCue * 0.52)) &&
        i < words.length - 1
      ) {
        chunks.push(restoreFinancialTokens(current.join(' '), tokens).trim());
        current = [];
      }
    }
  }

  if (current.length > 0) {
    const tailText = restoreFinancialTokens(current.join(' '), tokens).trim();
    if (chunks.length > 0 && current.length <= 2 && chunks[chunks.length - 1].length + tailText.length + 1 <= maxCharsPerCue + 6) {
      chunks[chunks.length - 1] = `${chunks[chunks.length - 1]} ${tailText}`.trim();
    } else {
      chunks.push(tailText);
    }
  }

  return chunks.filter(Boolean);
}

/**
 * Rebalances subtitle timing and splits overly dense lines without breaking atomic
 * Crypto/Forex prices, tickers, or ratios ($67,450.25, +3.42%, XAU/USD, 1:2.5).
 */
export function rebalanceSubtitleRhythm(
  segments: SubtitleSegment[],
  targetDurationSec: number,
  options?: { isCryptoMode?: boolean; maxCharsPerCue?: number }
): SubtitleSegment[] {
  if (!Array.isArray(segments) || segments.length === 0) return [];

  const maxChars = Math.max(26, Math.min(54, options?.maxCharsPerCue ?? 42));
  const sorted = [...segments].sort((a, b) => a.start - b.start);

  const expanded: Array<{ text: string; translation?: string }> = [];
  for (const seg of sorted) {
    const rawText = String(seg.text || '').replace(/\s+/g, ' ').trim();
    if (!rawText) continue;
    const parts = splitLongCuePreservingTokens(rawText, maxChars);
    for (let idx = 0; idx < parts.length; idx++) {
      expanded.push({
        text: parts[idx],
        translation: idx === 0 && parts.length === 1 ? seg.translation : undefined,
      });
    }
  }

  if (expanded.length === 0) return [];

  const naturalTotal = sorted.reduce((acc, s) => Math.max(acc, s.end), 0);
  const safeDuration = Math.max(
    expanded.length * 0.3,
    targetDurationSec > 0 ? targetDurationSec : naturalTotal > 0 ? naturalTotal : expanded.length * 1.8
  );

  const minFloor = Math.min(0.65, (safeDuration / expanded.length) * 0.6);
  const weights = expanded.map((item) => {
    const cleanLen = Math.max(6, item.text.length);
    const pauseBonus = /[.!?…]$/.test(item.text) ? 6 : /[,;:]$/.test(item.text) ? 3 : 0;
    return cleanLen + pauseBonus;
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0) || expanded.length;
  const distributable = Math.max(0, safeDuration - minFloor * expanded.length);

  let cursor = 0;
  return expanded.map((item, index) => {
    const isLast = index === expanded.length - 1;
    const rawDur = minFloor + distributable * (weights[index] / totalWeight);
    const start = Number(cursor.toFixed(3));
    const end = isLast
      ? Number(safeDuration.toFixed(3))
      : Number(Math.min(safeDuration, cursor + rawDur).toFixed(3));
    cursor = end;
    return {
      start,
      end: Math.max(Number((start + 0.25).toFixed(3)), end),
      text: item.text,
      ...(item.translation ? { translation: item.translation } : {}),
    };
  });
}

export type WorkflowNextActionId =
  | 'upload_video'
  | 'analyze_video'
  | 'generate_tts'
  | 'rebalance_subtitles'
  | 'fit_script_timing'
  | 'fix_compliance'
  | 'export_mp4'
  | 'completed';

export type WorkflowStageState = 'pending' | 'active' | 'done' | 'attention';

export interface SmartProductionAudit {
  completionPercent: number;
  stages: Array<{
    id: 'source' | 'analysis' | 'voice_sub' | 'export';
    stepNumber: 1 | 2 | 3 | 4;
    label: string;
    state: WorkflowStageState;
    detail: string;
  }>;
  nextBestActionId: WorkflowNextActionId;
  nextBestActionLabel: string;
  nextBestActionHint: string;
}

/**
 * Computes live 4-stage Studio completion progress and single crisp Next-Best-Action recommendation
 * from real video, script pacing, Saigon TTS WAV, subtitle readability, compliance, and export state.
 */
export function buildSmartProductionAudit(params: {
  hasVideo: boolean;
  hasReview: boolean;
  hasAudio: boolean;
  pacingStatus: ScriptPacingFitReport['status'];
  isAutoSpeedEnabled: boolean;
  subtitleAudit: SubtitleRhythmAudit;
  complianceStatus: 'SAFE' | 'WARNING' | 'HIGH_RISK';
  hasExportedMp4: boolean;
}): SmartProductionAudit {
  const {
    hasVideo,
    hasReview,
    hasAudio,
    pacingStatus,
    isAutoSpeedEnabled,
    subtitleAudit,
    complianceStatus,
    hasExportedMp4,
  } = params;

  const pacingReady = pacingStatus === 'optimal' || isAutoSpeedEnabled;
  const subReady = subtitleAudit.status === 'optimal';
  const voiceSubDone = hasAudio && subReady;

  const sourceState: WorkflowStageState = hasVideo ? 'done' : 'active';
  const analysisState: WorkflowStageState = !hasVideo
    ? 'pending'
    : !hasReview
      ? 'active'
      : complianceStatus === 'HIGH_RISK' || !pacingReady
        ? 'attention'
        : 'done';
  const voiceSubState: WorkflowStageState = !hasReview
    ? 'pending'
    : voiceSubDone
      ? 'done'
      : 'attention';
  const exportState: WorkflowStageState = !hasReview
    ? 'pending'
    : hasExportedMp4
      ? 'done'
      : hasAudio
        ? 'active'
        : 'pending';

  let nextBestActionId: WorkflowNextActionId = 'upload_video';
  let nextBestActionLabel = 'Tải Video 9:16';
  let nextBestActionHint = 'Thêm clip nguồn hoặc chạy AI Auto-Pilot A–Z để tự dựng trọn gói.';

  if (!hasVideo) {
    nextBestActionId = 'upload_video';
    nextBestActionLabel = 'Tải Video 9:16';
    nextBestActionHint = 'Chọn video từ thiết bị hoặc quay trực tiếp bằng Teleprompter.';
  } else if (!hasReview) {
    nextBestActionId = 'analyze_video';
    nextBestActionLabel = 'Phân Tích Video AI';
    nextBestActionHint = 'AI quét khung hình thực tế và soạn kịch bản chuẩn chuyển đổi.';
  } else if (complianceStatus === 'HIGH_RISK') {
    nextBestActionId = 'fix_compliance';
    nextBestActionLabel = 'Chuẩn Hóa Chính Sách';
    nextBestActionHint = 'Phát hiện từ khóa nhạy cảm cần thay thế an toàn trước khi xuất.';
  } else if (!hasAudio) {
    nextBestActionId = 'generate_tts';
    nextBestActionLabel = 'Tạo Giọng Sài Gòn';
    nextBestActionHint = 'Tổng hợp thuyết minh WAV chuẩn phương ngữ miền Nam.';
  } else if (subtitleAudit.status === 'needs_tuning') {
    nextBestActionId = 'rebalance_subtitles';
    nextBestActionLabel = 'Cân Nhịp Phụ Đề';
    nextBestActionHint = subtitleAudit.headlineVi;
  } else if (!pacingReady) {
    nextBestActionId = 'fit_script_timing';
    nextBestActionLabel = 'Khớp Thời Lượng AI';
    nextBestActionHint = 'Điều chỉnh kịch bản vừa khít với thời lượng video.';
  } else if (!hasExportedMp4) {
    nextBestActionId = 'export_mp4';
    nextBestActionLabel = 'Xuất MP4 Chuẩn TikTok';
    nextBestActionHint = 'Mọi thông số đã đạt chuẩn — sẵn sàng chuyển mã H.264/AAC.';
  } else {
    nextBestActionId = 'completed';
    nextBestActionLabel = 'Đã Hoàn Tất MP4';
    nextBestActionHint = 'Video đã kiểm định xong — sẵn sàng tải về hoặc đăng đa nền tảng.';
  }

  let completedScore = 0;
  if (hasVideo) completedScore += 25;
  if (hasReview) completedScore += 25;
  if (hasAudio) completedScore += 20;
  if (subReady) completedScore += 10;
  if (hasExportedMp4) completedScore += 20;

  return {
    completionPercent: Math.min(100, completedScore),
    stages: [
      {
        id: 'source',
        stepNumber: 1,
        label: 'Nguồn Video',
        state: sourceState,
        detail: hasVideo ? 'Đã nạp clip' : 'Chưa có clip',
      },
      {
        id: 'analysis',
        stepNumber: 2,
        label: 'Kịch Bản AI',
        state: analysisState,
        detail: !hasReview
          ? 'Chờ phân tích'
          : complianceStatus === 'HIGH_RISK'
            ? 'Cần lọc từ'
            : pacingReady
              ? 'Chuẩn nhịp'
              : 'Cần khớp giây',
      },
      {
        id: 'voice_sub',
        stepNumber: 3,
        label: 'Giọng & Phụ Đề',
        state: voiceSubState,
        detail: !hasReview
          ? 'Chờ kịch bản'
          : !hasAudio
            ? 'Chưa có WAV'
            : subReady
              ? `${subtitleAudit.averageCps.toFixed(1)} CPS`
              : 'Lệch nhịp sub',
      },
      {
        id: 'export',
        stepNumber: 4,
        label: 'Kiểm Định MP4',
        state: exportState,
        detail: hasExportedMp4 ? 'Đã xuất MP4' : hasAudio ? 'Sẵn sàng xuất' : 'Chờ hoàn thiện',
      },
    ],
    nextBestActionId,
    nextBestActionLabel,
    nextBestActionHint,
  };
}

