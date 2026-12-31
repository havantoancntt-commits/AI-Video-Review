import React, { useMemo, useState } from 'react';
import {
  X,
  Search,
  RefreshCw,
  AlertTriangle,
  TrendingUp,
  Copy,
  Check,
  Download,
  Globe,
  ExternalLink,
  ArrowUpRight,
  SlidersHorizontal,
} from 'lucide-react';
import { ReviewAnalysisMode, TrendingProduct } from '../types';
import { MarketInterestTrendChart } from './MarketInterestTrendChart';
import {
  TREND_CATEGORIES_BY_MODE,
  TREND_MODE_LABELS,
  TREND_PLATFORM_LABELS,
  TrendPlatformFocus,
  TrendSortMode,
  TrendCompetitionFilter,
  TrendWebSource,
  filterAndSortTrends,
  getTrendLatestIndex,
  getTrendVelocity30d,
  normalizeCompetitionTier,
  buildTrendScoutMarkdownReport,
} from '../trendScoutEngine';

interface TrendScoutHubProps {
  isOpen: boolean;
  onClose: () => void;
  activeReviewMode: ReviewAnalysisMode;
  onSelectReviewMode: (mode: ReviewAnalysisMode) => void;
  scannedCategory: string;
  nicheQuery: string;
  onNicheQueryChange: (val: string) => void;
  platformFocus: TrendPlatformFocus;
  onPlatformFocusChange: (platform: TrendPlatformFocus) => void;
  useWebGrounding: boolean;
  onToggleWebGrounding: (enabled: boolean) => void;
  isScanning: boolean;
  trendsError: string | null;
  products: TrendingProduct[];
  webSources: TrendWebSource[];
  groundedWithWebSearch: boolean;
  webGroundingNotice?: string | null;
  onScan: (override?: {
    category?: string;
    reviewMode?: ReviewAnalysisMode;
    nicheQuery?: string;
    platformFocus?: TrendPlatformFocus;
    useWebGrounding?: boolean;
  }) => void;
  onApplyProduct: (prod: TrendingProduct) => void;
}

const DOMAIN_MODES: ReviewAnalysisMode[] = ['product', 'crypto', 'realestate', 'civic', 'normal'];

export const TrendScoutHub: React.FC<TrendScoutHubProps> = ({
  isOpen,
  onClose,
  activeReviewMode,
  onSelectReviewMode,
  scannedCategory,
  nicheQuery,
  onNicheQueryChange,
  platformFocus,
  onPlatformFocusChange,
  useWebGrounding,
  onToggleWebGrounding,
  isScanning,
  trendsError,
  products,
  webSources,
  groundedWithWebSearch,
  webGroundingNotice,
  onScan,
  onApplyProduct,
}) => {
  const [highlightedTrendId, setHighlightedTrendId] = useState<string | null>(null);
  const [localFilterText, setLocalFilterText] = useState<string>('');
  const [sortBy, setSortBy] = useState<TrendSortMode>('peak_interest');
  const [competitionFilter, setCompetitionFilter] = useState<TrendCompetitionFilter>('all');
  const [copiedHookId, setCopiedHookId] = useState<string | null>(null);

  const categoryOptions = TREND_CATEGORIES_BY_MODE[activeReviewMode] || TREND_CATEGORIES_BY_MODE.product;

  const visibleProducts = useMemo(
    () =>
      filterAndSortTrends(products, {
        searchText: localFilterText,
        competitionFilter,
        sortBy,
      }),
    [products, localFilterText, competitionFilter, sortBy]
  );

  const summaryKpis = useMemo(() => {
    const count = products.length;
    const peakIndex = products.reduce((max, p) => Math.max(max, getTrendLatestIndex(p)), 0);
    const maxVelocity = products.reduce((max, p) => Math.max(max, getTrendVelocity30d(p)), 0);
    const lowCompCount = products.filter((p) => normalizeCompetitionTier(p.competitionLevel) === 'low').length;
    return {
      count,
      peakIndex,
      maxVelocity,
      lowCompCount,
      sourcesCount: webSources.length,
    };
  }, [products, webSources]);

  const handleCopyHook = (id: string, hook: string) => {
    if (!hook) return;
    navigator.clipboard?.writeText(hook).catch(() => {});
    setCopiedHookId(id);
    window.setTimeout(() => setCopiedHookId((prev) => (prev === id ? null : prev)), 1600);
  };

  const handleExportBrief = () => {
    if (visibleProducts.length === 0) return;
    const md = buildTrendScoutMarkdownReport(visibleProducts, {
      reviewMode: activeReviewMode,
      category: scannedCategory,
      nicheQuery,
      platformFocus,
      webSources,
    });
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trend_radar_${activeReviewMode}_${new Date().toISOString().slice(0, 10)}.md`;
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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[99] flex items-center justify-center p-2 sm:p-5 bg-black/85 backdrop-blur-md">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Máy Quét Xu Hướng Thị Trường Độc Quyền"
        className="relative w-full max-w-6xl max-h-[90dvh] bg-[#0a0a0d] border border-white/12 rounded-2xl overflow-hidden flex flex-col shadow-2xl"
      >
        {/* Top Control Header */}
        <div className="px-4 py-3 sm:px-5 sm:py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 sm:gap-4 bg-[#0d0d11] shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2.5">
              <TrendingUp className="w-5 h-5 text-amber-400 shrink-0" />
              <h3 className="text-base sm:text-lg font-semibold text-white tracking-tight truncate">
                Radar Chiến Lược Xu Hướng Độc Quyền
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
              <span>{TREND_MODE_LABELS[activeReviewMode]}</span>
              <span aria-hidden="true">·</span>
              <span>{TREND_PLATFORM_LABELS[platformFocus]}</span>
              <span aria-hidden="true">·</span>
              <span>
                {groundedWithWebSearch
                  ? 'Có đối chiếu Web Search trực tiếp'
                  : webGroundingNotice || 'Mô hình phân tích xu hướng 30 ngày'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleWebGrounding(!useWebGrounding)}
              className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                useWebGrounding
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
              }`}
              title="Bật/Tắt tra cứu tín hiệu web thời gian thực qua Google Search"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{useWebGrounding ? 'Web Search: Bật' : 'Web Search: Tắt'}</span>
            </button>

            {visibleProducts.length > 0 && (
              <button
                type="button"
                onClick={handleExportBrief}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-white/[0.04] hover:bg-white/[0.09] text-slate-200 border border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải Brief (.md)</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer bg-transparent border border-white/10 shrink-0"
              aria-label="Đóng bảng xu hướng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Multi-Domain Mode Bar + Search Query Form */}
        <div className="px-5 py-3.5 border-b border-white/[0.07] bg-[#0b0b0f] space-y-3">
          {/* Row 1: Domain Mode Segmented Switcher & Platform Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-white/[0.03] border border-white/[0.07] rounded-xl overflow-x-auto max-w-full">
              {DOMAIN_MODES.map((mode) => {
                const isActive = activeReviewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    disabled={isScanning}
                    onClick={() => {
                      onSelectReviewMode(mode);
                      onScan({ reviewMode: mode, category: 'all' });
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white bg-transparent'
                    }`}
                  >
                    {TREND_MODE_LABELS[mode]}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label className="text-[11px] text-slate-400 whitespace-nowrap" htmlFor="trend-platform-select">
                Nền tảng:
              </label>
              <select
                id="trend-platform-select"
                value={platformFocus}
                disabled={isScanning}
                onChange={(e) => {
                  const nextPlat = e.target.value as TrendPlatformFocus;
                  onPlatformFocusChange(nextPlat);
                  onScan({ platformFocus: nextPlat });
                }}
                className="bg-zinc-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500/60"
              >
                <option value="tiktok_shop">TikTok & TikTok Shop</option>
                <option value="reels_shorts">Reels & Shorts</option>
                <option value="binance_square">Binance Square</option>
                <option value="youtube_shorts">YouTube Review</option>
              </select>
            </div>
          </div>

          {/* Row 2: Dynamic Categories + Custom Niche Search Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-thin">
              {categoryOptions.map((cat) => {
                const isSelected = scannedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    disabled={isScanning}
                    onClick={() => onScan({ category: cat.id })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                      isSelected
                        ? 'bg-white/12 text-white border-white/25'
                        : 'bg-transparent text-slate-400 border-white/[0.06] hover:text-slate-200 hover:bg-white/[0.04]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onScan({ nicheQuery });
              }}
              className="flex items-center gap-2 shrink-0"
            >
              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={nicheQuery}
                  onChange={(e) => onNicheQueryChange(e.target.value)}
                  placeholder="Nhập từ khóa ngách (vd: $BTC, tai nghe...)"
                  className="w-full bg-zinc-900 border border-white/10 rounded-lg pl-8 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500/60"
                />
              </div>
              <button
                type="submit"
                disabled={isScanning}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                <span>{isScanning ? 'Đang quét...' : 'Quét Xu Hướng'}</span>
              </button>
            </form>
          </div>
        </div>

        {/* Main Analytical Body */}
        <div className="flex-1 min-h-0 overflow-y-auto scroll-area-touch safe-bottom-sheet p-4 sm:p-5 space-y-5 sm:space-y-6">
          {isScanning ? (
            /* Clean Geometric Skeleton Loading State */
            <div className="space-y-5">
              <div className="flex items-center justify-between text-xs text-amber-300 border-b border-white/[0.06] pb-3">
                <span className="flex items-center gap-2 font-medium">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Đang quét tín hiệu xu hướng {useWebGrounding ? 'qua Google Search ' : ''}và dựng đường cong quan tâm 30 ngày...
                </span>
                <span className="text-slate-500 tabular-nums font-mono">
                  {TREND_MODE_LABELS[activeReviewMode]}
                </span>
              </div>
              <div className="h-[240px] rounded-xl bg-white/[0.03] border border-white/[0.06] animate-pulse" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[0, 1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-56 rounded-xl bg-white/[0.03] border border-white/[0.06] animate-pulse p-5 space-y-3"
                  >
                    <div className="h-3 w-1/3 bg-white/[0.06] rounded" />
                    <div className="h-5 w-3/4 bg-white/[0.08] rounded" />
                    <div className="h-3 w-full bg-white/[0.05] rounded" />
                    <div className="h-16 w-full bg-white/[0.04] rounded" />
                  </div>
                ))}
              </div>
            </div>
          ) : trendsError ? (
            <div className="flex flex-col items-center justify-center py-14 text-center space-y-3 bg-rose-500/5 border border-rose-500/20 rounded-xl p-6">
              <AlertTriangle className="w-9 h-9 text-rose-400" />
              <p className="text-sm font-medium text-rose-200 max-w-md">{trendsError}</p>
              <button
                type="button"
                onClick={() => onScan()}
                className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 transition-colors cursor-pointer"
              >
                Thử quét lại
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center space-y-3 border border-white/[0.07] rounded-xl bg-white/[0.01]">
              <TrendingUp className="w-10 h-10 text-slate-500" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-200">
                  Sẵn sàng quét radar xu hướng cho lĩnh vực {TREND_MODE_LABELS[activeReviewMode]}
                </p>
                <p className="text-xs text-slate-400">
                  Nhập từ khóa ngách hoặc nhấn quét để nhận 5 cơ hội nội dung kèm hook mở đầu và checklist quay dựng.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onScan()}
                className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 transition-colors cursor-pointer"
              >
                Kích hoạt quét xu hướng ngay
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Row 1: Single-Elevation Tabular KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 border border-white/[0.08] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08] bg-[#0e0e12]">
                <div className="p-4 space-y-1">
                  <div className="text-[11px] text-slate-400">Chủ đề phát hiện</div>
                  <div className="text-xl font-semibold text-white font-mono tabular-nums">
                    {summaryKpis.count} cơ hội
                  </div>
                </div>
                <div className="p-4 space-y-1">
                  <div className="text-[11px] text-slate-400">Đỉnh chỉ số quan tâm (AI)</div>
                  <div className="text-xl font-semibold text-amber-400 font-mono tabular-nums">
                    {summaryKpis.peakIndex}/100
                  </div>
                </div>
                <div className="p-4 space-y-1">
                  <div className="text-[11px] text-slate-400">Tăng tốc 30 ngày cao nhất</div>
                  <div className="text-xl font-semibold text-emerald-400 font-mono tabular-nums">
                    +{summaryKpis.maxVelocity} điểm
                  </div>
                </div>
                <div className="p-4 space-y-1">
                  <div className="text-[11px] text-slate-400">Ngách cạnh tranh thấp / Web</div>
                  <div className="text-xl font-semibold text-slate-100 font-mono tabular-nums">
                    {summaryKpis.lowCompCount} ngách · {summaryKpis.sourcesCount} nguồn
                  </div>
                </div>
              </div>

              {/* Row 2: Interactive 30-Day Recharts Trend Curve */}
              <MarketInterestTrendChart
                products={products}
                highlightedProductId={highlightedTrendId}
                onHighlightProduct={setHighlightedTrendId}
              />

              {/* Live Grounded Web Sources Strip (only rendered when Google Search returned citations) */}
              {webSources.length > 0 && (
                <div className="border border-white/[0.08] rounded-xl p-4 bg-[#0d0d11] space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-200">
                    <span className="flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-amber-400" />
                      Nguồn tham chiếu tìm kiếm Web trực tiếp
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {webSources.length} liên kết
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {webSources.map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] text-slate-300 hover:text-amber-300 transition-colors max-w-[260px]"
                        title={src.title}
                      >
                        <span className="truncate">{src.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0 text-slate-500" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Row 3: Client-side Filter & Sort Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    Hiển thị <strong className="text-white tabular-nums">{visibleProducts.length}</strong>/{products.length} cơ hội
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={localFilterText}
                    onChange={(e) => setLocalFilterText(e.target.value)}
                    placeholder="Lọc nhanh kết quả..."
                    className="bg-zinc-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500/60 w-44"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setCompetitionFilter((prev) => (prev === 'all' ? 'low_only' : 'all'))
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      competitionFilter === 'low_only'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {competitionFilter === 'low_only' ? 'Đang lọc: Đại dương xanh' : 'Lọc ít cạnh tranh'}
                  </button>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as TrendSortMode)}
                    className="bg-zinc-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500/60"
                  >
                    <option value="peak_interest">Sắp xếp: Quan tâm cao nhất</option>
                    <option value="velocity_30d">Sắp xếp: Tăng trưởng 30 ngày</option>
                    <option value="low_competition">Sắp xếp: Cạnh tranh thấp trước</option>
                  </select>
                </div>
              </div>

              {/* Row 4: Opportunity Cards Grid */}
              {visibleProducts.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 border border-white/[0.07] rounded-xl">
                  Không có mục nào khớp bộ lọc hiện tại. Hãy xóa từ khóa lọc để xem toàn bộ kết quả.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {visibleProducts.map((prod, idx) => {
                    const prodKey = prod.id || `trend_${idx}`;
                    const isHighlighted = highlightedTrendId === prodKey;
                    const endIdx = getTrendLatestIndex(prod);
                    const velocity = getTrendVelocity30d(prod);
                    const compTier = normalizeCompetitionTier(prod.competitionLevel);

                    return (
                      <article
                        key={prodKey}
                        onMouseEnter={() => setHighlightedTrendId(prodKey)}
                        onMouseLeave={() =>
                          setHighlightedTrendId((prev) => (prev === prodKey ? null : prev))
                        }
                        className={`bg-[#0e0e12] rounded-xl p-5 flex flex-col justify-between gap-4 border transition-colors ${
                          isHighlighted
                            ? 'border-amber-400/60'
                            : 'border-white/[0.08] hover:border-white/20'
                        }`}
                      >
                        <div className="space-y-3.5">
                          {/* Clean Unboxed Typographic Metadata Header */}
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-400 min-w-0">
                              <span className="text-amber-300 font-medium truncate max-w-[160px]">
                                {prod.category}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  compTier === 'low'
                                    ? 'text-emerald-400 font-medium'
                                    : compTier === 'high'
                                      ? 'text-rose-400'
                                      : 'text-slate-300'
                                }
                              >
                                {prod.competitionLevel || 'Cạnh tranh vừa'}
                              </span>
                              {prod.optimalPostWindow && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums text-slate-400">
                                    Đăng {prod.optimalPostWindow}
                                  </span>
                                </>
                              )}
                            </div>

                            <div className="font-mono tabular-nums text-xs shrink-0 flex items-center gap-1.5">
                              <span className="text-white font-semibold">{endIdx}/100</span>
                              <span
                                className={
                                  velocity >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                }
                              >
                                {velocity >= 0 ? `+${velocity}` : velocity}
                              </span>
                            </div>
                          </div>

                          {/* Title & Core Description */}
                          <div className="space-y-1.5">
                            <h4 className="text-sm sm:text-[15px] font-semibold text-white leading-snug">
                              {prod.name}
                            </h4>
                            <p className="text-xs text-slate-300 leading-relaxed">
                              {prod.shortDesc}
                            </p>
                          </div>

                          {/* Strategy & Neuro Angle Divider Block (no nested rounded box) */}
                          {(prod.recommendedAngle || prod.neuroTrigger) && (
                            <div className="pt-3 border-t border-white/[0.06] space-y-1 text-xs">
                              {prod.recommendedAngle && (
                                <p className="text-slate-200">
                                  <span className="text-slate-400">Góc triển khai: </span>
                                  {prod.recommendedAngle}
                                </p>
                              )}
                              {prod.neuroTrigger && (
                                <p className="text-slate-400">
                                  Đòn bẩy chú ý: <span className="text-amber-300">{prod.neuroTrigger}</span>
                                </p>
                              )}
                            </div>
                          )}

                          {/* Viral 3s Hook Quote with Quick Copy */}
                          <div className="pt-3 border-t border-white/[0.06] space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-medium text-amber-400">
                                Hook mở màn 3 giây gợi ý
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyHook(prodKey, prod.viralHook)}
                                className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white transition-colors cursor-pointer bg-transparent border-0 p-0"
                              >
                                {copiedHookId === prodKey ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-400" />
                                    <span className="text-emerald-400">Đã chép</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>Chép Hook</span>
                                  </>
                                )}
                              </button>
                            </div>
                            <p className="text-xs text-slate-200 italic leading-relaxed">
                              &ldquo;{prod.viralHook}&rdquo;
                            </p>
                          </div>

                          {/* Filming / Execution Checklist & Search Keywords */}
                          {prod.executionChecklist && prod.executionChecklist.length > 0 && (
                            <div className="pt-3 border-t border-white/[0.06] space-y-1.5">
                              <div className="text-[11px] font-medium text-slate-400">
                                Gợi ý khung hình thực tế
                              </div>
                              <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
                                {prod.executionChecklist.slice(0, 3).map((step, sIdx) => (
                                  <li key={sIdx}>{step}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {prod.searchKeywords && prod.searchKeywords.length > 0 && (
                            <div className="text-[11px] text-slate-400 pt-1">
                              Từ khóa tìm kiếm:{' '}
                              <span className="text-slate-300">
                                {prod.searchKeywords.join(' · ')}
                              </span>
                            </div>
                          )}

                          {/* Transparency Notice */}
                          <div className="text-[11px] text-slate-500 pt-2 border-t border-white/[0.05]">
                            {prod.marketHypothesisNotice || 'AI-generated market hypothesis – Chưa xác minh doanh số thực tế'} · {prod.estimationMethod}
                          </div>
                        </div>

                        {/* Single Primary Action */}
                        <button
                          type="button"
                          onClick={() => onApplyProduct(prod)}
                          className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <span>Đưa chủ đề này vào Studio ngay</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Clean Unboxed Footer */}
        <div className="px-5 py-3 border-t border-white/[0.08] bg-[#0b0b0f] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>
            Dữ liệu xu hướng dùng để định hướng chủ đề và từ khóa kịch bản; không đại diện doanh số thực tế.
          </span>
          <span className="font-mono tabular-nums text-slate-500">
            Cửa sổ quan sát: 30 ngày
          </span>
        </div>
      </div>
    </div>
  );
};
