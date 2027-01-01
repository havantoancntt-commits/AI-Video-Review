import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Film,
  Mic,
  Play,
  ShieldCheck,
  FileCheck2,
  ThumbsDown,
  ThumbsUp,
  Users,
  SlidersHorizontal,
} from 'lucide-react';
import {
  computeReviewReadinessReport,
  parseHighlightTimestampSec,
} from '../reviewIntelligenceEngine';
import type { ReviewAnalysisMode, ReviewReport } from '../types';

interface SmartReviewCockpitProps {
  review: ReviewReport;
  editedScript: string;
  hookBannerText: string;
  durationSec: number;
  subtitleCount: number;
  language?: 'vi' | 'en';
  isOptimizingScript?: boolean;
  isCheckingAndFixing?: boolean;
  onSeekToTime: (seconds: number) => void;
  onOptimizeScriptLength: () => void;
  onRunSmartFixer: () => void;
  onApplyVocalHint?: (hint: string) => void;
}

type CockpitTabId = 'insights' | 'highlights' | 'integrity';

export const SmartReviewCockpit: React.FC<SmartReviewCockpitProps> = ({
  review,
  editedScript,
  hookBannerText,
  durationSec,
  subtitleCount,
  language = 'vi',
  isOptimizingScript = false,
  isCheckingAndFixing = false,
  onSeekToTime,
  onOptimizeScriptLength,
  onRunSmartFixer,
  onApplyVocalHint,
}) => {
  const isEn = language === 'en';
  const mode: ReviewAnalysisMode = review.reviewMode || 'product';
  const [activeTab, setActiveTab] = useState<CockpitTabId>('insights');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const metrics = useMemo(
    () =>
      computeReviewReadinessReport({
        review,
        editedScript,
        hookBannerText,
        durationSec,
        subtitleCount,
        mode,
        language: language === 'en' ? 'en' : 'vi',
      }),
    [review, editedScript, hookBannerText, durationSec, subtitleCount, mode, language]
  );

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    } catch {
      // Ignore sandboxed clipboard refusal
    }
  };

  const pros = Array.isArray(review.pros) ? review.pros.filter(Boolean) : [];
  const cons = Array.isArray(review.cons) ? review.cons.filter(Boolean) : [];
  const usps = Array.isArray(review.uniqueSellingPoints) ? review.uniqueSellingPoints.filter(Boolean) : [];
  const features = Array.isArray(review.productFeatures) ? review.productFeatures.filter(Boolean) : [];
  const highlights = Array.isArray(review.videoHighlights) ? review.videoHighlights.filter(Boolean) : [];
  const reviewTips = Array.isArray(review.reviewSuggestions) ? review.reviewSuggestions.filter(Boolean) : [];
  const scriptTips = Array.isArray(review.scriptSuggestions) ? review.scriptSuggestions.filter(Boolean) : [];
  const observedVisuals = Array.isArray(review.observedVisuals) ? review.observedVisuals.filter(Boolean) : [];
  const userContext = Array.isArray(review.userProvidedContext) ? review.userProvidedContext.filter(Boolean) : [];
  const unverifiedNotes = Array.isArray(review.unverifiedNotes) ? review.unverifiedNotes.filter(Boolean) : [];

  const pacingColor =
    metrics.pacingVerdict === 'optimal'
      ? 'text-emerald-300'
      : metrics.pacingVerdict === 'empty'
        ? 'text-slate-400'
        : 'text-amber-300';

  const shieldColor =
    metrics.complianceScore >= 88
      ? 'text-emerald-300'
      : metrics.complianceScore >= 70
        ? 'text-amber-300'
        : 'text-rose-300';

  return (
    <section
      aria-label={isEn ? 'Smart Review Intelligence Cockpit' : 'Hệ Thống Đánh Giá & Kiểm Định Review Thông Minh'}
      className="rounded-2xl bg-[#0c0d12] border border-white/10 p-4 sm:p-5 space-y-4 text-left"
    >
      {/* Top Row: Title + Quick Diagnosis Action Buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-white/[0.07]">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-amber-400">
            <FileCheck2 className="w-4 h-4 shrink-0" />
            <h3 className="text-xs sm:text-sm font-bold tracking-wide text-slate-100">
              {isEn ? 'Review Intelligence & Verification Summary' : 'Hồ Sơ Review Thông Minh & Kiểm Định Thực Tế'}
            </h3>
          </div>
          <p className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
            <span>
              {isEn ? 'Readiness' : 'Độ hoàn thiện'}:{' '}
              <strong className="text-slate-200 font-semibold">
                {metrics.passedChecksCount}/{metrics.totalChecksCount}
              </strong>{' '}
              {isEn ? 'checks passed' : 'tiêu chí đạt chuẩn'}
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>
              {isEn ? 'Mode' : 'Chế độ'}: <strong className="text-amber-300 uppercase">{mode}</strong>
            </span>
            {review.targetedAudience && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="truncate max-w-xs text-slate-300">
                  <Users className="w-3 h-3 inline-block mr-1 text-slate-400 -mt-0.5" />
                  {review.targetedAudience}
                </span>
              </>
            )}
          </p>
        </div>

        {/* Functional 1-Click Actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {metrics.pacingVerdict !== 'optimal' && metrics.pacingVerdict !== 'empty' && (
            <button
              type="button"
              onClick={onOptimizeScriptLength}
              disabled={isOptimizingScript}
              className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 disabled:opacity-50"
            >
              <SlidersHorizontal className={`w-3.5 h-3.5 ${isOptimizingScript ? 'animate-pulse' : ''}`} />
              <span>{isOptimizingScript ? (isEn ? 'Tuning pace...' : 'Đang khớp nhịp...') : (isEn ? 'Auto-Fit Timing' : 'Khớp Nhịp Video')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRunSmartFixer}
            disabled={isCheckingAndFixing}
            className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-200 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 disabled:opacity-50"
          >
            <ShieldCheck className={`w-3.5 h-3.5 text-emerald-400 ${isCheckingAndFixing ? 'animate-spin' : ''}`} />
            <span>{isCheckingAndFixing ? (isEn ? 'Auditing...' : 'Đang kiểm định...') : (isEn ? 'Audit & Polish All' : 'Kiểm Định & Chuẩn Hóa')}</span>
          </button>
        </div>
      </div>

      {/* Single-Row Tabular Metrics Strip (separated cleanly with hairline dividers, no card clutter) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.07] rounded-xl bg-black/30 border border-white/[0.07]">
        <div className="p-3 space-y-0.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
            {isEn ? 'Script Pacing' : 'Nhịp Lời Thoại'}
          </div>
          <div className={`text-sm font-bold font-mono tabular-nums ${pacingColor}`}>
            {metrics.wordCount} {isEn ? 'w' : 'từ'} · ~{metrics.estimatedSpeechSec}s
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums">
            {isEn ? 'Video target' : 'Khung hình'}: {Math.round(metrics.targetDurationSec)}s ({metrics.wordsPerSec} {isEn ? 'w/s' : 'từ/s'})
          </div>
        </div>

        <div className="p-3 space-y-0.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
            {isEn ? 'Observational Proof' : 'Bằng Chứng Hình Ảnh'}
          </div>
          <div className="text-sm font-bold font-mono tabular-nums text-emerald-300">
            {metrics.verifiedVisualsCount} {isEn ? 'verified' : 'chi tiết thấy rõ'}
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums">
            {metrics.unverifiedCount > 0
              ? `${metrics.unverifiedCount} ${isEn ? 'needs user verification' : 'điểm cần kiểm chứng'}`
              : isEn ? 'Zero unverified gaps flagged' : 'Không ghi nhận lỗ hổng'}
          </div>
        </div>

        <div className="p-3 space-y-0.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
            {isEn ? 'Policy Safety' : 'Khiên Chính Sách'}
          </div>
          <div className={`text-sm font-bold font-mono tabular-nums ${shieldColor}`}>
            {metrics.complianceScore}/100
          </div>
          <div className="text-[11px] text-slate-400">
            {metrics.complianceIssueCount === 0
              ? isEn ? 'Platform safe wording' : 'Ngôn từ sạch chuẩn sàn'
              : `${metrics.complianceIssueCount} ${isEn ? 'flagged phrases' : 'cụm từ cần lọc'}`}
          </div>
        </div>

        <div className="p-3 space-y-0.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
            {isEn ? 'Subtitle Matrix' : 'Ma Trận Phụ Đề'}
          </div>
          <div className="text-sm font-bold font-mono tabular-nums text-slate-100">
            {metrics.subtitleCount} {isEn ? 'lines' : 'phân cảnh'}
          </div>
          <div className="text-[11px] text-slate-400">
            {highlights.length > 0
              ? `${highlights.length} ${isEn ? 'video highlights' : 'mốc đắt giá'}`
              : isEn ? 'Synced timeline ready' : 'Đồng bộ mốc thời gian'}
          </div>
        </div>
      </div>

      {/* Actionable Checklist Chips */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-300 px-1">
        {metrics.readinessChecks.map((check) => (
          <div key={check.id} className="inline-flex items-center gap-1.5">
            {check.passed ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            )}
            <span className={check.passed ? 'text-slate-200 font-medium' : 'text-amber-300 font-medium'}>
              {check.label}:
            </span>
            <span className="text-slate-400 tabular-nums">{check.detail}</span>
          </div>
        ))}
      </div>

      {/* Segmented View Switcher Tabs */}
      <div className="flex items-center gap-1 p-1 bg-black/50 border border-white/[0.07] rounded-lg overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('insights')}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
            activeTab === 'insights'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <ThumbsUp className="w-3.5 h-3.5" />
          <span>{isEn ? 'Pros, Cons & Key Value' : 'Ưu/Nhược Điểm & Điểm Đắt'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('highlights')}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
            activeTab === 'highlights'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <Film className="w-3.5 h-3.5" />
          <span>{isEn ? 'Highlights & Director Tips' : `Khoảnh Khắc & Gợi Ý (${highlights.length + reviewTips.length})`}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('integrity')}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
            activeTab === 'integrity'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{isEn ? 'Observational Integrity' : `Minh Bạch Dữ Liệu (${observedVisuals.length}/${observedVisuals.length + unverifiedNotes.length})`}</span>
        </button>
      </div>

      {/* TAB 1: PROS, CONS, USP & CORE FEATURES */}
      {activeTab === 'insights' && (
        <div className="space-y-4 pt-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Pros */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <ThumbsUp className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Strengths Observed' : 'Ưu Điểm Thực Tế Ghi Nhận'}</span>
              </div>
              {pros.length > 0 ? (
                <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                  {pros.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-emerald-400 font-mono text-[11px] mt-0.5 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">
                  {isEn ? 'No strengths listed for this draft.' : 'Chưa có danh sách ưu điểm cho phiên bản này.'}
                </p>
              )}
            </div>

            {/* Cons / Caveats */}
            <div className="space-y-2 md:border-l md:border-white/[0.07] md:pl-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                <ThumbsDown className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Objective Caveats' : 'Điểm Cần Lưu Ý Khách Quan'}</span>
              </div>
              {cons.length > 0 ? (
                <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                  {cons.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-amber-400 font-mono text-[11px] mt-0.5 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">
                  {isEn ? 'No objective drawbacks flagged yet.' : 'Chưa ghi nhận điểm hạn chế nổi bật từ khung hình.'}
                </p>
              )}
            </div>
          </div>

          {/* USPs & Features */}
          {(usps.length > 0 || features.length > 0) && (
            <div className="pt-3 border-t border-white/[0.07] grid grid-cols-1 md:grid-cols-2 gap-4">
              {usps.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300 block">
                    {isEn ? 'Standout Angles (USP)' : 'Điểm Nhấn Giá Trị Nổi Bật'}
                  </span>
                  <ul className="space-y-1 text-xs text-slate-300">
                    {usps.map((usp, idx) => (
                      <li key={idx} className="flex items-start justify-between gap-2">
                        <span>• {usp}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyText(`usp_${idx}`, usp)}
                          className="text-slate-500 hover:text-amber-300 shrink-0 cursor-pointer p-0.5"
                          title={isEn ? 'Copy angle' : 'Chép ý đắt giá này'}
                        >
                          {copiedId === `usp_${idx}` ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {features.length > 0 && (
                <div className="space-y-1.5 md:border-l md:border-white/[0.07] md:pl-4">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300 block">
                    {isEn ? 'Observed Details & Specs' : 'Chi Tiết Quan Sát Trực Tiếp'}
                  </span>
                  <ul className="space-y-1 text-xs text-slate-400">
                    {features.map((feat, idx) => (
                      <li key={idx}>• {feat}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: VIDEO HIGHLIGHTS (CLICKABLE TIMECODES) & AI SUGGESTIONS */}
      {activeTab === 'highlights' && (
        <div className="space-y-4 pt-1">
          {/* Interactive Highlights Timeline */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>{isEn ? 'Key Footage Moments (Click to Seek)' : 'Khoảnh Khắc Đắt Giá Trong Video (Bấm để tua xem)'}</span>
              </span>
            </div>

            {highlights.length > 0 ? (
              <div className="divide-y divide-white/[0.06] rounded-xl bg-black/30 border border-white/[0.07]">
                {highlights.map((hl, idx) => {
                  const sec = parseHighlightTimestampSec(hl);
                  return (
                    <div
                      key={idx}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-white/[0.02] transition-colors"
                    >
                      <span className="text-slate-200 leading-relaxed">{hl}</span>
                      {sec !== null && (
                        <button
                          type="button"
                          onClick={() => onSeekToTime(sec)}
                          className="px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500 text-amber-300 hover:text-slate-950 font-mono text-[11px] font-bold tabular-nums shrink-0 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>{sec.toFixed(0)}s</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Upload and analyze video footage to map interactive scene highlights.'
                  : 'Phân tích video gốc để hệ thống bóc tách các mốc giây đắt giá tự động.'}
              </p>
            )}
          </div>

          {/* Review & Vocal Direction Tips */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/[0.07]">
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-200 block">
                {isEn ? 'Visual & Editing Upgrades' : 'Gợi Ý Nâng Cấp Cảnh Quay'}
              </span>
              {reviewTips.length > 0 ? (
                <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                  {reviewTips.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-amber-400 font-mono text-[11px] mt-0.5 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">
                  {isEn ? 'Visual structure looks solid.' : 'Bố cục cảnh quay hiện tại đã cân đối.'}
                </p>
              )}
            </div>

            <div className="space-y-2 md:border-l md:border-white/[0.07] md:pl-4">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-amber-400" />
                <span>{isEn ? 'Vocal Delivery Guidance' : 'Chỉ Dẫn Ngữ Điệu Lồng Tiếng'}</span>
              </span>
              {scriptTips.length > 0 ? (
                <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                  {scriptTips.map((tip, idx) => (
                    <li key={idx} className="flex items-start justify-between gap-2">
                      <span>• {tip}</span>
                      {onApplyVocalHint && (
                        <button
                          type="button"
                          onClick={() => onApplyVocalHint(tip)}
                          className="text-[10px] font-semibold text-amber-300 hover:text-amber-200 shrink-0 underline underline-offset-2 cursor-pointer whitespace-nowrap"
                        >
                          {isEn ? 'Note' : 'Ghi chú'}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">
                  {isEn ? 'Keep steady natural rhythm at 2.2 words/sec.' : 'Giữ nhịp đọc Sài Gòn tự nhiên ở mức ~2.2 từ/giây.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: OBSERVATIONAL INTEGRITY & FACT VERIFICATION */}
      {activeTab === 'integrity' && (
        <div className="space-y-3 pt-1">
          {review.needsMoreData && review.dataGapMessage && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <strong className="font-semibold text-amber-100 block">
                  {isEn ? 'Recommended visual / context addition' : 'Gợi ý bổ sung góc quay hoặc dữ liệu gốc'}
                </strong>
                <span className="text-amber-200/90 leading-relaxed">{review.dataGapMessage}</span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isEn ? 'Directly Observed in Frames' : 'Mắt Thấy Trực Quan Qua Khung Hình'}</span>
              </span>
              {observedVisuals.length > 0 ? (
                <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                  {observedVisuals.map((vis, idx) => (
                    <li key={idx}>• {vis}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">
                  {isEn ? 'No frame observations recorded.' : 'Chưa có danh sách chi tiết quan sát từ khung hình.'}
                </p>
              )}

              {userContext.length > 0 && (
                <div className="pt-2 border-t border-white/[0.06] space-y-1">
                  <span className="text-[11px] font-semibold text-sky-300 block">
                    {isEn ? 'Context Provided by You' : 'Thông Tin Ngữ Cảnh Bạn Cung Cấp'}
                  </span>
                  <ul className="space-y-1 text-xs text-slate-300">
                    {userContext.map((ctx, idx) => (
                      <li key={idx}>• {ctx}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="space-y-2 md:border-l md:border-white/[0.07] md:pl-4">
              <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{isEn ? 'Requires External Verification' : 'Thông Tin Cần Kiểm Chứng Thêm'}</span>
              </span>
              {unverifiedNotes.length > 0 ? (
                <ul className="space-y-1.5 text-xs text-slate-400 leading-relaxed">
                  {unverifiedNotes.map((note, idx) => (
                    <li key={idx}>• {note}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">
                  {isEn
                    ? 'All claims in this review stay grounded in observed frames and supplied context.'
                    : 'Mọi nhận định trong bài viết đều bám sát khung hình và ngữ cảnh bạn cung cấp.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
