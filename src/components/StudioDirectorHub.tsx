import React, { useState } from 'react';
import {
  Sparkles,
  ShieldCheck,
  ShieldAlert,
  Wand2,
  Clapperboard,
  Volume2,
  Tag,
  Layers,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Download,
  X,
  ArrowUpDown,
  RotateCcw,
  Zap,
  VolumeX,
} from 'lucide-react';
import { ReviewReport, UploadedVideoSegment } from '../types';
import {
  ComplianceReport,
  HookVariantOption,
  RetentionAnalysisResult,
  SmartBadgeOverlay,
  SegmentMatchNote,
} from '../proDirectorEngine';

export type DirectorHubTab = 'hooks' | 'compliance' | 'director' | 'badges';

interface StudioDirectorHubProps {
  activeTab: DirectorHubTab;
  onTabChange: (tab: DirectorHubTab) => void;
  activeReview: ReviewReport | null;
  reviewLanguage: 'vi' | 'en';
  durationSec: number;
  currentTime: number;
  hookVariants: HookVariantOption[];
  activeHookBannerText: string;
  isLoadingAiEnhancement: boolean;
  aiEnhancedUsed: boolean;
  complianceReport: ComplianceReport;
  retentionAnalysis: RetentionAnalysisResult;
  smartDirectorZoomEnabled: boolean;
  smartAutoDuckingEnabled: boolean;
  videoOriginalMute: boolean;
  currentLiveDuckGain: number;
  currentLiveZoomScale: number;
  showSmartBadges: boolean;
  smartBadges: SmartBadgeOverlay[];
  uploadedSegments: UploadedVideoSegment[];
  segmentMatchNotes: SegmentMatchNote[];
  batchExportState: {
    running: boolean;
    currentIndex: number;
    total: number;
    currentLabel: string;
  } | null;
  hasVideo: boolean;
  isMerging: boolean;
  voiceNeedsResync: boolean;
  isGeneratingTTS: boolean;
  onApplyHookVariant: (variant: HookVariantOption) => void;
  onRequestAiHookCompliance: () => void;
  onBatchExportHooks: () => void;
  onCancelBatchExport: () => void;
  onApplySafeRewrite: () => void;
  onRegenerateVoiceover: () => void;
  onToggleSmartZoom: (val: boolean) => void;
  onToggleAutoDucking: (val: boolean) => void;
  onToggleVideoOriginalMute: (val: boolean) => void;
  onAutoReorderClips: () => void;
  onToggleShowBadges: (val: boolean) => void;
  onToggleBadgeEnabled: (badgeId: string) => void;
  onUpdateBadgeTitle: (badgeId: string, title: string) => void;
  onResetAutoBadges: () => void;
  onSeekToTime: (sec: number) => void;
}

const LOCATION_LABELS: Record<string, string> = {
  script: 'Kịch bản',
  subtitles: 'Phụ đề',
  hook: 'Hook 3s',
  cta: 'CTA',
};

const VARIANT_META: Record<string, { label: string; pillClass: string }> = {
  usp: { label: 'USP', pillClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  spec: { label: 'CHI TIẾT', pillClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  visual: { label: 'KHUNG HÌNH', pillClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  cta: { label: 'CTA', pillClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
};

export const StudioDirectorHub: React.FC<StudioDirectorHubProps> = ({
  activeTab,
  onTabChange,
  activeReview,
  durationSec,
  currentTime,
  hookVariants,
  activeHookBannerText,
  isLoadingAiEnhancement,
  aiEnhancedUsed,
  complianceReport,
  retentionAnalysis,
  smartDirectorZoomEnabled,
  smartAutoDuckingEnabled,
  videoOriginalMute,
  currentLiveDuckGain,
  currentLiveZoomScale,
  showSmartBadges,
  smartBadges,
  uploadedSegments,
  segmentMatchNotes,
  batchExportState,
  hasVideo,
  isMerging,
  voiceNeedsResync,
  isGeneratingTTS,
  onApplyHookVariant,
  onRequestAiHookCompliance,
  onBatchExportHooks,
  onCancelBatchExport,
  onApplySafeRewrite,
  onRegenerateVoiceover,
  onToggleSmartZoom,
  onToggleAutoDucking,
  onToggleVideoOriginalMute,
  onAutoReorderClips,
  onToggleShowBadges,
  onToggleBadgeEnabled,
  onUpdateBadgeTitle,
  onResetAutoBadges,
  onSeekToTime,
}) => {
  const [hoveredBucketIdx, setHoveredBucketIdx] = useState<number | null>(null);

  if (!activeReview) return null;

  const safeDuration = Math.max(4, durationSec || 18);
  const buckets = retentionAnalysis.buckets;

  const complianceToneClass =
    complianceReport.status === 'SAFE'
      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
      : complianceReport.status === 'WARNING'
        ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
        : 'bg-rose-500/10 border-rose-500/30 text-rose-300';

  // Build responsive SVG polyline points for Retention Curve
  const svgW = 360;
  const svgH = 92;
  const padX = 8;
  const padY = 10;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;

  const points = buckets.map((b, i) => {
    const x = padX + (buckets.length <= 1 ? 0 : (i / (buckets.length - 1)) * plotW);
    const norm = (b.engagementScore - 20) / 80;
    const y = padY + plotH - Math.max(0, Math.min(1, norm)) * plotH;
    return { x, y, b };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = points.length
    ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(svgH - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(svgH - padY).toFixed(1)} Z`
    : '';
  const playheadX = padX + Math.max(0, Math.min(1, currentTime / safeDuration)) * plotW;

  const tabs: Array<{ id: DirectorHubTab; label: string; badge?: string; alert?: boolean }> = [
    {
      id: 'hooks',
      label: 'Hook & Nhịp',
      badge: `${retentionAnalysis.retentionScore}`,
    },
    {
      id: 'compliance',
      label: 'Chính sách',
      badge: `${complianceReport.score}`,
      alert: complianceReport.status === 'HIGH_RISK',
    },
    {
      id: 'director',
      label: 'Đạo diễn',
      badge: smartDirectorZoomEnabled ? `${retentionAnalysis.zoomCues.length}Z` : 'OFF',
    },
    {
      id: 'badges',
      label: 'Thẻ Smart',
      badge: showSmartBadges ? `${smartBadges.filter((b) => b.enabled).length} ON` : 'SẠCH',
    },
  ];

  return (
    <div
      id="studio_director_hub"
      className="bg-studio-surface bg-[#09090c] border border-amber-500/20 rounded-2xl p-3.5 sm:p-4 space-y-3.5 shadow-xl text-left"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            <Clapperboard className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-300 truncate">
              AI Director Suite · 4 Độc Quyền
            </h4>
            <p className="text-[9.5px] text-slate-400 truncate">
              Hook A/B · Policy Shield · Punch-Zoom &amp; Auto-Duck · Smart Badges
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRequestAiHookCompliance}
          disabled={isLoadingAiEnhancement}
          className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold border transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
            isLoadingAiEnhancement
              ? 'bg-slate-800 border-white/10 text-slate-400 cursor-not-allowed'
              : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/35 text-amber-300'
          }`}
          title="Dùng AI phân tích sâu Hook 3s & chuẩn hóa ngôn từ TikTok Shop"
        >
          <Sparkles className={`w-3 h-3 ${isLoadingAiEnhancement ? 'animate-spin' : ''}`} />
          <span>{isLoadingAiEnhancement ? 'Đang tối ưu AI...' : aiEnhancedUsed ? 'Làm mới AI' : 'AI Tối Ưu Sâu'}</span>
        </button>
      </div>

      {/* Segmented Navigation */}
      <div className="grid grid-cols-4 gap-1 bg-studio-subtle bg-[#050507] p-1 rounded-xl border border-white/10">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 ${
                isActive
                  ? 'bg-amber-500 text-black shadow-sm'
                  : tab.alert
                    ? 'text-rose-300 hover:bg-rose-500/10'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="truncate">{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`px-1 py-0.2 rounded text-[8.5px] font-mono tabular-nums ${
                    isActive
                      ? 'bg-black/20 text-black font-black'
                      : tab.alert
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: HOOK MULTIVERSE & RETENTION CURVE */}
      {activeTab === 'hooks' && (
        <div className="space-y-3">
          {/* 3 Hook Variants */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                3 Biến Thể Hook 3s Đầu (Đồng bộ Banner + Thoại)
              </span>
              {aiEnhancedUsed && (
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  AI Enhanced
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              {hookVariants.map((variant) => {
                const isSelected = activeHookBannerText.trim() === variant.hookBannerText.trim();
                return (
                  <div
                    key={variant.id}
                    className={`p-2.5 rounded-xl border transition-all space-y-1.5 ${
                      isSelected
                        ? 'bg-amber-500/10 border-amber-400/50'
                        : 'bg-studio-subtle bg-[#060608] border-white/10 hover:border-amber-500/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[9.5px] font-mono font-bold text-amber-300 uppercase">
                        {variant.badgeLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => onApplyHookVariant(variant)}
                        className={`px-2 py-1 rounded-lg text-[9.5px] font-bold cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-amber-500 hover:bg-amber-400 text-black'
                        }`}
                      >
                        {isSelected ? 'Đang áp dụng' : 'Áp dụng ngay'}
                      </button>
                    </div>
                    <p className="text-[10.5px] font-bold text-white leading-snug">
                      &ldquo;{variant.hookBannerText}&rdquo;
                    </p>
                    <p className="text-[9.5px] text-slate-300 leading-snug">
                      Thoại mở đầu: <span className="italic text-slate-200">{variant.spokenOpening}</span>
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Batch Export 3 Hook Variants */}
          <div className="p-2.5 rounded-xl bg-studio-subtle bg-[#060608] border border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <p className="text-[10px] font-bold text-slate-200">
                  Xuất Hàng Loạt 3 Biến Thể Hook (.MP4)
                </p>
                <p className="text-[9px] text-slate-400">
                  Tự động xuất tuần tự 3 file MP4 H.264/AAC khác Hook để test hiệu suất TikTok Ads.
                </p>
              </div>
              {batchExportState?.running ? (
                <button
                  type="button"
                  onClick={onCancelBatchExport}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-[9.5px] font-bold cursor-pointer flex items-center gap-1"
                >
                  <X className="w-3 h-3" />
                  <span>Dừng ({batchExportState.currentIndex}/{batchExportState.total})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onBatchExportHooks}
                  disabled={!hasVideo || isMerging}
                  className={`px-2.5 py-1.5 rounded-lg text-[9.5px] font-bold flex items-center gap-1.5 transition-colors ${
                    !hasVideo || isMerging
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      : 'bg-white/10 hover:bg-amber-500 hover:text-black text-amber-300 border border-amber-500/30 cursor-pointer'
                  }`}
                >
                  <Download className="w-3 h-3" />
                  <span>Xuất 3 bản MP4</span>
                </button>
              )}
            </div>
            {batchExportState?.running && (
              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-mono tabular-nums text-amber-300">
                  <span>{batchExportState.currentLabel}</span>
                  <span>
                    {batchExportState.currentIndex}/{batchExportState.total}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-300"
                    style={{
                      width: `${Math.round((batchExportState.currentIndex / Math.max(1, batchExportState.total)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Retention Curve & Dead-Zone Guard */}
          <div className="p-2.5 rounded-xl bg-studio-subtle bg-[#060608] border border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-slate-200">
                Đường Cong Giữ Chân &amp; Vùng Chết (&gt; 2.5s)
              </span>
              <span className="text-[10px] font-mono tabular-nums font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                {retentionAnalysis.retentionScore}/100
              </span>
            </div>

            <div className="relative rounded-lg bg-black/50 border border-white/5 p-1.5">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-24 cursor-pointer select-none"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left - 8) / Math.max(1, rect.width - 16)));
                  onSeekToTime(Number((ratio * safeDuration).toFixed(2)));
                }}
              >
                <defs>
                  <linearGradient id="retentionFillGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Dead-zone highlight bands */}
                {retentionAnalysis.deadZones.map((dz, idx) => {
                  const x1 = padX + (dz.startSec / safeDuration) * plotW;
                  const x2 = padX + (dz.endSec / safeDuration) * plotW;
                  return (
                    <rect
                      key={idx}
                      x={x1}
                      y={padY}
                      width={Math.max(4, x2 - x1)}
                      height={plotH}
                      fill="rgba(244, 63, 94, 0.16)"
                      stroke="rgba(244, 63, 94, 0.35)"
                      strokeDasharray="3 2"
                    />
                  );
                })}

                {areaPath && <path d={areaPath} fill="url(#retentionFillGrad)" />}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Zoom cue dots */}
                {points.map(
                  (pt, idx) =>
                    pt.b.hasZoomBeat && (
                      <circle
                        key={`z-${idx}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={hoveredBucketIdx === idx ? 4 : 2.6}
                        fill="#34d399"
                        onMouseEnter={() => setHoveredBucketIdx(idx)}
                        onMouseLeave={() => setHoveredBucketIdx(null)}
                      />
                    )
                )}

                {/* Playhead line */}
                <line
                  x1={playheadX}
                  y1={padY - 2}
                  x2={playheadX}
                  y2={svgH - padY + 2}
                  stroke="#38bdf8"
                  strokeWidth="1.5"
                />
              </svg>

              <div className="flex items-center justify-between text-[8.5px] font-mono tabular-nums text-slate-400 px-1 pt-0.5">
                <span>0.0s (Hook)</span>
                <span className="text-emerald-400">● {retentionAnalysis.zoomCues.length} Punch-Zoom</span>
                <span className="text-rose-400">■ {retentionAnalysis.deadZones.length} Vùng lặng</span>
                <span>{safeDuration.toFixed(1)}s</span>
              </div>
            </div>

            <p className="text-[9.5px] text-slate-300 leading-snug">{retentionAnalysis.summaryVi}</p>

            {retentionAnalysis.deadZones.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {retentionAnalysis.deadZones.map((dz, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSeekToTime(dz.startSec)}
                    className="px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-[9px] font-mono tabular-nums text-rose-300 cursor-pointer"
                    title={dz.adviceVi}
                  >
                    Nhảy tới khoảng lặng {dz.startSec.toFixed(1)}s–{dz.endSec.toFixed(1)}s
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: TIKTOK SHOP POLICY SHIELD */}
      {activeTab === 'compliance' && (
        <div className="space-y-3">
          <div className={`p-3 rounded-xl border space-y-2 ${complianceToneClass}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {complianceReport.status === 'SAFE' ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide">
                    {complianceReport.status === 'SAFE'
                      ? 'An Toàn Chính Sách TikTok Shop'
                      : complianceReport.status === 'WARNING'
                        ? 'Cảnh Báo Từ Ngữ Nhạy Cảm Nhẹ'
                        : 'Cảnh Báo Rủi Ro Cao / Bóp Reach'}
                  </p>
                  <p className="text-[9.5px] opacity-90">{complianceReport.summaryVi}</p>
                </div>
              </div>
              <span className="text-sm font-mono tabular-nums font-black shrink-0">
                {complianceReport.score}/100
              </span>
            </div>

            {complianceReport.findings.length > 0 && (
              <button
                type="button"
                onClick={onApplySafeRewrite}
                className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Chuẩn Hóa An Toàn TikTok Shop (Giữ Giọng Sài Gòn)</span>
              </button>
            )}
          </div>

          {voiceNeedsResync && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-2">
              <p className="text-[9.5px] text-amber-200 leading-snug">
                Kịch bản vừa được cập nhật an toàn/Hook mới — cần đồng bộ lại file giọng đọc WAV.
              </p>
              <button
                type="button"
                onClick={onRegenerateVoiceover}
                disabled={isGeneratingTTS}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-[9.5px] font-bold shrink-0 cursor-pointer flex items-center gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${isGeneratingTTS ? 'animate-spin' : ''}`} />
                <span>{isGeneratingTTS ? 'Đang tạo...' : 'Đồng bộ giọng'}</span>
              </button>
            </div>
          )}

          {complianceReport.findings.length === 0 ? (
            <div className="p-3 rounded-xl bg-studio-subtle bg-[#060608] border border-emerald-500/20 flex items-center gap-2.5 text-[10px] text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Không phát hiện từ khóa cấm y khoa, cam kết 100%, so sánh nhất hay điều hướng ngoài sàn.
              </span>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {complianceReport.findings.map((finding, idx) => (
                <div
                  key={`${finding.ruleId}-${finding.location}-${idx}`}
                  className="p-2.5 rounded-xl bg-studio-subtle bg-[#060608] border border-white/10 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 ${
                          finding.severity === 'high' ? 'text-rose-400' : 'text-amber-400'
                        }`}
                      />
                      <span className="text-[10px] font-bold text-white">{finding.category}</span>
                    </div>
                    <span className="text-[8.5px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
                      {LOCATION_LABELS[finding.location] || finding.location}
                    </span>
                  </div>
                  <p className="text-[9.5px] text-rose-300 font-mono">
                    Phát hiện: &ldquo;{finding.matchedText}&rdquo; {finding.count > 1 ? `(×${finding.count})` : ''}
                  </p>
                  <p className="text-[9.5px] text-slate-400">{finding.reasonVi}</p>
                  <p className="text-[9.5px] text-emerald-300">
                    Đề xuất Sài Gòn: &ldquo;{finding.replacementSaigon}&rdquo;
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SMART DIRECTOR (PUNCH-IN ZOOM + AUTO-DUCKING + CLIP ORDER) */}
      {activeTab === 'director' && (
        <div className="space-y-2.5">
          {/* Punch-In Zoom Control */}
          <div className="p-3 rounded-xl bg-studio-subtle bg-[#060608] border border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-[10.5px] font-bold text-white flex items-center gap-1.5">
                  <Clapperboard className="w-3.5 h-3.5 text-amber-400" />
                  <span>Smart Punch-In Zoom (1.0x → 1.09x)</span>
                </p>
                <p className="text-[9px] text-slate-400">
                  Tự động đẩy máy mượt theo Hook 3s, vùng lặng và điểm USP trong cả Live Preview &amp; MP4.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleSmartZoom(!smartDirectorZoomEnabled)}
                className={`px-2.5 py-1 rounded-lg text-[9.5px] font-mono font-bold border cursor-pointer shrink-0 ${
                  smartDirectorZoomEnabled
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-white/5 border-white/15 text-slate-400'
                }`}
              >
                {smartDirectorZoomEnabled ? 'BẬT' : 'TẮT'}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[9px] font-mono tabular-nums">
              <span className="px-2 py-0.5 rounded bg-black/50 border border-white/10 text-amber-300">
                Scale live: {currentLiveZoomScale.toFixed(3)}x
              </span>
              {retentionAnalysis.zoomCues.map((cue) => (
                <button
                  key={cue.id}
                  type="button"
                  onClick={() => onSeekToTime(cue.startSec)}
                  className="px-2 py-0.5 rounded bg-white/5 hover:bg-amber-500/20 border border-white/10 text-slate-300 hover:text-amber-300 cursor-pointer"
                  title={cue.reason}
                >
                  {cue.startSec.toFixed(1)}s ({cue.targetScale.toFixed(2)}x)
                </button>
              ))}
            </div>
          </div>

          {/* Sidechain Auto-Ducking & Smart Original Audio Mute */}
          <div className="p-3 rounded-xl bg-studio-subtle bg-[#060608] border border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-[10.5px] font-bold text-white flex items-center gap-1.5">
                  {videoOriginalMute ? (
                    <VolumeX className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                  )}
                  <span>Âm Thanh Gốc &amp; Auto-Ducking</span>
                </p>
                <p className="text-[9px] text-slate-400">
                  {videoOriginalMute
                    ? 'Đang tắt hoàn toàn tiếng clip gốc để giọng AI Sài Gòn sắc nét tuyệt đối.'
                    : 'Khi AI đọc thoại: giảm nền gốc còn 10%. Khoảng nghỉ B-roll: tự nâng lên 65%.'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleVideoOriginalMute(!videoOriginalMute)}
                  className={`px-2 py-1 rounded-lg text-[9.5px] font-mono font-bold border cursor-pointer ${
                    videoOriginalMute
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-white/5 border-white/15 text-slate-300 hover:border-amber-400/40'
                  }`}
                >
                  {videoOriginalMute ? 'ĐÃ TẮT GỐC' : 'TẮT ÂM GỐC'}
                </button>
                {!videoOriginalMute && (
                  <button
                    type="button"
                    onClick={() => onToggleAutoDucking(!smartAutoDuckingEnabled)}
                    className={`px-2 py-1 rounded-lg text-[9.5px] font-mono font-bold border cursor-pointer ${
                      smartAutoDuckingEnabled
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-white/5 border-white/15 text-slate-400'
                    }`}
                  >
                    {smartAutoDuckingEnabled ? 'DUCK BẬT' : 'DUCK TẮT'}
                  </button>
                )}
              </div>
            </div>
            <div className="text-[9px] font-mono tabular-nums text-slate-300">
              {videoOriginalMute
                ? 'Âm thanh gốc: Tắt (0% · Không tạp âm)'
                : `Gain âm gốc thời gian thực: ${Math.round(currentLiveDuckGain * 100)}%`}
            </div>
          </div>

          {/* Semantic Multi-Clip Reorder */}
          <div className="p-3 rounded-xl bg-studio-subtle bg-[#060608] border border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10.5px] font-bold text-white flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-sky-400" />
                  <span>Tự Sắp Xếp Clip Theo Mạch Kịch Bản</span>
                </p>
                <p className="text-[9px] text-slate-400">
                  Mở hộp/Hook → Cận cảnh → Test thực tế → Kết quả &amp; CTA.
                </p>
              </div>
              <button
                type="button"
                onClick={onAutoReorderClips}
                disabled={uploadedSegments.length < 2}
                className={`px-2.5 py-1.5 rounded-lg text-[9.5px] font-bold flex items-center gap-1 shrink-0 ${
                  uploadedSegments.length < 2
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 cursor-pointer'
                }`}
              >
                <ArrowUpDown className="w-3 h-3" />
                <span>Khớp thứ tự ({uploadedSegments.length})</span>
              </button>
            </div>

            {segmentMatchNotes.length > 0 && (
              <div className="space-y-1">
                {segmentMatchNotes.map((note, idx) => (
                  <div
                    key={note.segmentId}
                    className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-black/40 border border-white/5 text-[9px]"
                  >
                    <span className="font-mono text-slate-300 truncate">
                      #{idx + 1} {note.fileName}
                    </span>
                    <span className="text-sky-300 font-semibold shrink-0">{note.assignedBeatLabel}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: VOICE-TRIGGERED SMART SPEC / CTA BADGES */}
      {activeTab === 'badges' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-[10.5px] font-bold text-white">
                Thẻ Thông Số &amp; CTA Trong Safe-Zone 9:16
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onResetAutoBadges}
                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[9.5px] text-slate-300 cursor-pointer flex items-center gap-1"
                title="Khôi phục tự động khớp theo USP & phụ đề"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Tạo lại</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleShowBadges(!showSmartBadges)}
                className={`px-2.5 py-1 rounded-lg text-[9.5px] font-mono font-bold border cursor-pointer transition-colors ${
                  showSmartBadges
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                    : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                }`}
              >
                {showSmartBadges ? 'ĐANG HIỆN TRÊN VIDEO' : 'ĐANG TẮT (VIDEO SẠCH)'}
              </button>
            </div>
          </div>

          <p className="text-[9.5px] text-slate-400 leading-snug">
            Mặc định tắt để giữ khung hình video sạch đẹp, không che sản phẩm. Bạn có thể dùng danh sách dưới đây để rà điểm nhấn theo từng giây hoặc bật thủ công khi muốn gắn thẻ lên video.
          </p>

          {smartBadges.length === 0 ? (
            <div className="p-3 rounded-xl bg-studio-subtle bg-[#060608] border border-white/10 text-[10px] text-slate-400">
              Chưa có đủ điểm USP/tính năng để gắn thẻ Smart Badge. Hãy phân tích video hoặc sản phẩm trước.
            </div>
          ) : (
            <div className="space-y-1.5">
              {smartBadges.map((badge) => {
                const meta = VARIANT_META[badge.variant] || VARIANT_META.spec;
                return (
                  <div
                    key={badge.id}
                    className={`p-2 rounded-xl border transition-all space-y-1.5 ${
                      badge.enabled && showSmartBadges
                        ? 'bg-studio-subtle bg-[#060608] border-white/15'
                        : 'bg-black/40 border-white/5 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={badge.enabled}
                          onChange={() => onToggleBadgeEnabled(badge.id)}
                          className="accent-amber-500 cursor-pointer"
                          aria-label={`Bật thẻ ${badge.kicker}`}
                        />
                        <span className={`text-[8.5px] font-mono font-bold px-1.5 py-0.5 rounded border ${meta.pillClass}`}>
                          {meta.label}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSeekToTime(badge.startSec)}
                        className="px-2 py-0.5 rounded bg-white/5 hover:bg-amber-500/20 border border-white/10 text-[9px] font-mono tabular-nums text-amber-300 cursor-pointer"
                        title="Nhảy trình phát tới thời điểm xuất hiện thẻ này"
                      >
                        {badge.startSec.toFixed(1)}s → {badge.endSec.toFixed(1)}s
                      </button>
                    </div>
                    <input
                      type="text"
                      value={badge.title}
                      maxLength={70}
                      onChange={(e) => onUpdateBadgeTitle(badge.id, e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-black/60 border border-white/10 text-[10.5px] text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
