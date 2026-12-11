import React, { useEffect, useMemo, useState } from 'react';
import {
  Send,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  Eraser,
  KeyRound,
  Loader2,
  ChevronDown,
  ChevronUp,
  Hash,
  SearchCheck,
  Video,
} from 'lucide-react';
import { ReviewReport } from '../types';
import {
  auditBinanceSquarePostSafety,
  BinanceSquareAutoPublishRecord,
  BinanceSquarePostStyle,
  BinanceSquareStatusPayload,
  buildBinanceSquareSeoPackage,
  buildSeoBinanceSquareTitle,
  enforceExact4BinanceHashtags,
  selectTop4CryptoHashtags,
  stripMarkdownForBinanceSquare,
} from '../binanceSquareEngine';
import { fetchWithWarmupRetry, safeParseJSON } from '../apiClient';

interface BinanceSquarePublisherPanelProps {
  review: ReviewReport;
  editedScript?: string;
  language?: 'vi' | 'en';
  defaultExpanded?: boolean;
  autoPublishOnExport?: boolean;
  onToggleAutoPublishOnExport?: (next: boolean) => void;
  externalAutoPublishRecord?: BinanceSquareAutoPublishRecord | null;
  externalAutoPublishNotice?: string | null;
  isAutoPublishing?: boolean;
  onRetryAutoPublish?: () => void;
}

const STYLE_OPTIONS: Array<{ id: BinanceSquarePostStyle; label: string; hint: string }> = [
  { id: 'brief', label: 'Bản tin nhanh', hint: 'Ngắn gọn, sắc bén' },
  { id: 'deep_dive', label: 'Phân tích sâu', hint: 'Đầy đủ động lực & rủi ro' },
  { id: 'script_summary', label: 'Từ kịch bản', hint: 'Chuyển thể từ lời đọc' },
];

export const BinanceSquarePublisherPanel: React.FC<BinanceSquarePublisherPanelProps> = ({
  review,
  editedScript = '',
  language = 'vi',
  defaultExpanded = true,
  autoPublishOnExport = true,
  onToggleAutoPublishOnExport,
  externalAutoPublishRecord = null,
  externalAutoPublishNotice = null,
  isAutoPublishing = false,
  onRetryAutoPublish,
}) => {
  const resolvedLanguage: 'vi' | 'en' = language === 'en' ? 'en' : 'vi';
  const [expanded, setExpanded] = useState<boolean>(defaultExpanded);
  const [style, setStyle] = useState<BinanceSquarePostStyle>('brief');
  const [includeKeyLevels, setIncludeKeyLevels] = useState<boolean>(true);
  const [includeScenarios, setIncludeScenarios] = useState<boolean>(true);
  const [includeDisclaimer, setIncludeDisclaimer] = useState<boolean>(true);

  const initialPackage = useMemo(
    () =>
      buildBinanceSquareSeoPackage({
        review,
        editedScript,
        style: 'brief',
        language: resolvedLanguage,
        includeKeyLevels: true,
        includeScenarios: true,
        includeDisclaimer: true,
      }),
    [review.id]
  );

  const [seoTitle, setSeoTitle] = useState<string>(initialPackage.seoTitle);
  const [draftText, setDraftText] = useState<string>(initialPackage.content);

  const [status, setStatus] = useState<BinanceSquareStatusPayload | null>(null);
  const [statusLoading, setStatusLoading] = useState<boolean>(false);
  const [isComposingAi, setIsComposingAi] = useState<boolean>(false);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [copiedPost, setCopiedPost] = useState<boolean>(false);
  const [copiedSeoPack, setCopiedSeoPack] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [publishedHistory, setPublishedHistory] = useState<BinanceSquareAutoPublishRecord[]>([]);

  // Refresh draft automatically when switching analyzed video or style/options
  useEffect(() => {
    const pkg = buildBinanceSquareSeoPackage({
      review,
      editedScript,
      style,
      language: resolvedLanguage,
      includeKeyLevels,
      includeScenarios,
      includeDisclaimer,
    });
    setSeoTitle(pkg.seoTitle);
    setDraftText(pkg.content);
    setErrorMessage(null);
  }, [review.id, style, includeKeyLevels, includeScenarios, includeDisclaimer, resolvedLanguage]);

  // Merge automatic post-export publish record into history feed when delivered by parent
  useEffect(() => {
    if (!externalAutoPublishRecord?.postId) return;
    setPublishedHistory((prev) => {
      if (prev.some((p) => p.postId === externalAutoPublishRecord.postId)) {
        return prev;
      }
      return [externalAutoPublishRecord, ...prev];
    });
    if (
      typeof externalAutoPublishRecord.postsToday === 'number' &&
      typeof externalAutoPublishRecord.remainingToday === 'number'
    ) {
      setStatus((prev) => ({
        configured: true,
        dailyLimit: prev?.dailyLimit ?? 100,
        postsToday: externalAutoPublishRecord.postsToday!,
        remainingToday: externalAutoPublishRecord.remainingToday!,
        endpointReady: externalAutoPublishRecord.remainingToday! > 0,
      }));
    }
  }, [externalAutoPublishRecord]);

  const loadStatus = async () => {
    setStatusLoading(true);
    try {
      const res = await fetchWithWarmupRetry(
        '/api/crypto/binance-square/status',
        { method: 'GET', cache: 'no-store' },
        { maxWarmupRetries: 4, retryDelaysMs: [1000, 1800, 2800, 4000] }
      );
      const data = await safeParseJSON(res, 'Không thể kiểm tra trạng thái Binance Square.');
      if (res.ok && typeof data?.dailyLimit === 'number') {
        setStatus(data as BinanceSquareStatusPayload);
      }
    } catch {
      // Quietly fallback; status stays null until next refresh
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    if (expanded) {
      void loadStatus();
    }
  }, [expanded]);

  const safety = useMemo(() => auditBinanceSquarePostSafety(draftText), [draftText]);

  const previewHashtags = useMemo(() => {
    if (safety.hashtags.length === 4) return safety.hashtags;
    return selectTop4CryptoHashtags({
      assetTickers: review.cryptoAnalysis?.assetTickers || [],
      marketType: review.cryptoAnalysis?.marketType,
      marketSentiment: review.cryptoAnalysis?.marketSentiment,
      candidateHashtags: safety.hashtags,
      language: resolvedLanguage,
    });
  }, [safety.hashtags, review.cryptoAnalysis, resolvedLanguage]);

  const handleSeoTitleChange = (nextTitle: string) => {
    const cleanNext = stripMarkdownForBinanceSquare(nextTitle).replace(/\n+/g, ' ');
    setSeoTitle(cleanNext);
    setDraftText((prev) => {
      const lines = prev.split('\n');
      if (lines.length === 0) return cleanNext;
      lines[0] = cleanNext;
      return lines.join('\n');
    });
  };

  const handleEnforce4Hashtags = () => {
    const enforced = enforceExact4BinanceHashtags(draftText, {
      assetTickers: review.cryptoAnalysis?.assetTickers || [],
      marketType: review.cryptoAnalysis?.marketType,
      marketSentiment: review.cryptoAnalysis?.marketSentiment,
      preferredHashtags: safety.hashtags,
      language: resolvedLanguage,
    });
    setDraftText(enforced.content);
  };

  const handleResetTemplate = () => {
    setErrorMessage(null);
    const pkg = buildBinanceSquareSeoPackage({
      review,
      editedScript,
      style,
      language: resolvedLanguage,
      includeKeyLevels,
      includeScenarios,
      includeDisclaimer,
    });
    setSeoTitle(pkg.seoTitle);
    setDraftText(pkg.content);
  };

  const handleStripMarkdown = () => {
    setDraftText((prev) => stripMarkdownForBinanceSquare(prev));
  };

  const handleCopyDraft = () => {
    const clean = stripMarkdownForBinanceSquare(draftText);
    if (!clean) return;
    navigator.clipboard.writeText(clean);
    setCopiedPost(true);
    setTimeout(() => setCopiedPost(false), 2000);
  };

  const handleCopySeoPack = () => {
    const titleStr = seoTitle || buildSeoBinanceSquareTitle({ review, language: resolvedLanguage });
    const payload = `${titleStr}\n\n${previewHashtags.join(' ')}`;
    navigator.clipboard.writeText(payload);
    setCopiedSeoPack(true);
    setTimeout(() => setCopiedSeoPack(false), 2000);
  };

  const handleAiSmartCompose = async () => {
    setIsComposingAi(true);
    setErrorMessage(null);
    try {
      const res = await fetchWithWarmupRetry(
        '/api/crypto/binance-square/compose-ai',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productName: review.productName,
            category: review.category,
            summary: review.summary,
            marketingScript: editedScript || review.marketingScript || '',
            cryptoAnalysis: review.cryptoAnalysis || null,
            style,
            language,
          }),
        },
        {
          maxWarmupRetries: 4,
          retryDelaysMs: [1200, 2000, 3200, 4500],
        }
      );
      const data = await safeParseJSON(res, 'Không thể tối ưu bài đăng bằng AI.');
      if (!res.ok || !data?.success || !data?.content) {
        throw new Error(data?.error || 'Không thể tối ưu bài đăng Binance Square bằng AI.');
      }
      if (data.seoTitle) {
        setSeoTitle(String(data.seoTitle));
      }
      setDraftText(String(data.content));
    } catch (err: any) {
      setErrorMessage(err?.message || 'Lỗi khi AI tinh chỉnh bài đăng Binance Square.');
    } finally {
      setIsComposingAi(false);
    }
  };

  const handlePublish = async () => {
    if (!safety.safe || isPublishing) return;
    setIsPublishing(true);
    setErrorMessage(null);
    try {
      const enforced = enforceExact4BinanceHashtags(draftText, {
        assetTickers: review.cryptoAnalysis?.assetTickers || [],
        marketType: review.cryptoAnalysis?.marketType,
        marketSentiment: review.cryptoAnalysis?.marketSentiment,
        preferredHashtags: safety.hashtags,
        language: resolvedLanguage,
      });
      const cleanPayload = stripMarkdownForBinanceSquare(enforced.content);
      setDraftText(cleanPayload);

      const res = await fetchWithWarmupRetry(
        '/api/crypto/binance-square/publish',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: cleanPayload,
            seoTitle: seoTitle || cleanPayload.split('\n')[0] || '',
            hashtags: enforced.hashtags,
            publishTrigger: 'manual',
          }),
        },
        {
          maxWarmupRetries: 5,
          retryDelaysMs: [1200, 2000, 3000, 4500, 6000],
        }
      );
      const data = await safeParseJSON(res, 'Không thể đăng bài lên Binance Square.');
      if (!res.ok || !data?.success || !data?.postUrl) {
        throw new Error(data?.error || 'Binance Square từ chối đăng bài.');
      }

      const record: BinanceSquareAutoPublishRecord = {
        postId: String(data.postId || ''),
        postUrl: String(data.postUrl),
        seoTitle: String(data.seoTitle || seoTitle || ''),
        hashtags: Array.isArray(data.hashtags) ? data.hashtags : enforced.hashtags,
        publishedAt: String(data.publishedAt || new Date().toISOString()),
        charCount: cleanPayload.length,
        publishTrigger: 'manual',
        postsToday: data.postsToday,
        remainingToday: data.remainingToday,
      };
      setPublishedHistory((prev) => [record, ...prev]);

      if (typeof data.postsToday === 'number' && typeof data.remainingToday === 'number') {
        setStatus((prev) => ({
          configured: true,
          dailyLimit: prev?.dailyLimit ?? 100,
          postsToday: data.postsToday,
          remainingToday: data.remainingToday,
          endpointReady: data.remainingToday > 0,
        }));
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Không thể đăng bài lên Binance Square lúc này.');
      void loadStatus();
    } finally {
      setIsPublishing(false);
    }
  };

  const isConfigured = status?.configured ?? false;
  const remainingToday = status?.remainingToday ?? 100;
  const postsToday = status?.postsToday ?? 0;
  const dailyLimit = status?.dailyLimit ?? 100;
  const canPublishLive = isConfigured && safety.safe && !isPublishing && remainingToday > 0;

  return (
    <div className="rounded-xl bg-[#070a10] border border-amber-500/25 overflow-hidden text-left">
      {/* Header Bar */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 bg-amber-500/[0.04] hover:bg-amber-500/[0.08] transition-colors cursor-pointer"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-left">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 tracking-wide">
            <Send className="w-3.5 h-3.5 text-amber-400" />
            <span>Binance Square Auto-Publisher (SEO + 4 Hashtag)</span>
          </span>
          <span className="text-[11px] font-mono text-slate-400 tabular-nums">
            {statusLoading
              ? 'Đang kiểm tra kết nối...'
              : status
                ? `${isConfigured ? 'Sẵn sàng đăng qua API Key' : 'Chưa gắn Secret API'} · Hôm nay ${postsToday}/${dailyLimit} bài (còn ${remainingToday})`
                : 'Tiêu đề chuẩn SEO · 4 Hashtag tối ưu · Tự động đăng khi xuất MP4'}
          </span>
        </div>
        <span className="text-slate-400 shrink-0">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {expanded && (
        <div className="p-3.5 sm:p-4 border-t border-white/10 space-y-3.5">
          {/* Auto-Publish on Video Export Toggle */}
          {onToggleAutoPublishOnExport && (
            <label className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-gradient-to-r from-amber-500/[0.08] to-cyan-500/[0.04] border border-amber-400/30 cursor-pointer hover:border-amber-400/50 transition-colors">
              <div className="flex items-start gap-2.5 min-w-0">
                <Video className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-xs font-bold text-amber-200 block">
                    Tự động đăng lên Binance Square ngay khi xuất xong Video Crypto MP4
                  </span>
                  <span className="text-[10.5px] text-slate-300 leading-snug block mt-0.5">
                    Xuất xong MP4 sẽ tự động tạo tiêu đề chuẩn SEO + đúng 4 hashtag tối ưu và đăng qua API Key bảo mật của máy chủ.
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoPublishOnExport}
                onChange={(e) => onToggleAutoPublishOnExport(e.target.checked)}
                className="accent-amber-400 w-4 h-4 cursor-pointer shrink-0"
              />
            </label>
          )}

          {/* Live Auto-Publishing Progress or Notice */}
          {isAutoPublishing && (
            <div className="px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-400/40 text-xs text-amber-100 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-amber-300 shrink-0" />
              <span>Đang tự động tối ưu tiêu đề SEO + 4 hashtag &amp; đăng lên Binance Square...</span>
            </div>
          )}

          {externalAutoPublishNotice && !isAutoPublishing && (
            <div className="px-3 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/35 text-[11px] text-amber-100 flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{externalAutoPublishNotice}</span>
              </div>
              {onRetryAutoPublish && (
                <button
                  type="button"
                  onClick={onRetryAutoPublish}
                  className="px-2.5 py-1 rounded-md bg-amber-400 hover:bg-amber-300 text-black text-[10px] font-bold shrink-0 cursor-pointer whitespace-nowrap"
                >
                  Thử đăng lại
                </button>
              )}
            </div>
          )}

          {/* Secret Configuration Guidance (No API Key input box in UI) */}
          {status && !status.configured && (
            <div className="p-2.5 rounded-lg bg-amber-500/[0.07] border border-amber-500/25 flex items-start gap-2.5 text-[11px] text-amber-200/95">
              <KeyRound className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold text-amber-200">
                  Chế độ chuẩn bị thông minh (chưa gắn Secret BINANCE_SQUARE_API_KEY trên máy chủ)
                </p>
                <p className="text-slate-300 leading-relaxed">
                  Để tự động đăng thẳng lên Binance Square qua API Key, hãy thêm biến{' '}
                  <code className="px-1 py-0.5 rounded bg-black/50 text-amber-300 font-mono text-[10px]">
                    BINANCE_SQUARE_API_KEY
                  </code>{' '}
                  vào mục <strong className="text-white">Settings &gt; Secrets</strong> của máy chủ. Hiện tại bạn vẫn có thể dùng <strong className="text-white">AI Tinh Chỉnh SEO</strong> và <strong className="text-white">Sao chép bài chuẩn</strong> ngay lập tức.
                </p>
              </div>
            </div>
          )}

          {/* Dedicated SEO Headline + Exact 4 Optimal Hashtags Card */}
          <div className="p-3 rounded-lg bg-black/50 border border-white/10 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                <SearchCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>Tiêu Đề Chuẩn SEO &amp; 4 Hashtag Tối Ưu</span>
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                  {seoTitle.length}/110 ký tự SEO
                </span>
                <button
                  type="button"
                  onClick={handleCopySeoPack}
                  className="px-2 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[10px] text-slate-300 font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedSeoPack ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedSeoPack ? 'Đã chép SEO + Tag' : 'Chép SEO + Tag'}</span>
                </button>
              </div>
            </div>

            <input
              type="text"
              value={seoTitle}
              onChange={(e) => handleSeoTitleChange(e.target.value)}
              placeholder="Tiêu đề chuẩn SEO chứa ticker + khung giờ + luận điểm chính..."
              className="w-full rounded-md bg-[#0b101b] border border-white/15 focus:border-amber-400/60 focus:outline-none px-2.5 py-1.5 text-xs font-semibold text-white"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-400 mr-1">
                  <Hash className="w-3 h-3 text-cyan-400" />
                  <span>{safety.hashtags.length}/4 Hashtag:</span>
                </span>
                {previewHashtags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/30 text-[11px] font-mono font-semibold text-cyan-200"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              {!safety.exact4Hashtags && (
                <button
                  type="button"
                  onClick={handleEnforce4Hashtags}
                  className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-[10px] font-bold cursor-pointer"
                >
                  Tối Ưu Đúng 4 Hashtag
                </button>
              )}
            </div>
          </div>

          {/* Style Selector & Content Toggles */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {STYLE_OPTIONS.map((opt) => {
                const active = style === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStyle(opt.id)}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                    title={opt.hint}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeKeyLevels}
                  onChange={(e) => setIncludeKeyLevels(e.target.checked)}
                  className="accent-amber-400 rounded"
                />
                <span>Mốc giá kỹ thuật</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeScenarios}
                  onChange={(e) => setIncludeScenarios(e.target.checked)}
                  className="accent-amber-400 rounded"
                />
                <span>Đa kịch bản</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeDisclaimer}
                  onChange={(e) => setIncludeDisclaimer(e.target.checked)}
                  className="accent-amber-400 rounded"
                />
                <span>Nhắc NFA</span>
              </label>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAiSmartCompose}
                disabled={isComposingAi}
                className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500/25 to-cyan-500/20 hover:from-amber-500/35 hover:to-cyan-500/30 border border-amber-400/40 text-amber-100 text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
              >
                {isComposingAi ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                )}
                <span>{isComposingAi ? 'AI đang tinh chỉnh SEO...' : 'AI Tinh Chỉnh SEO + 4 Tag'}</span>
              </button>

              <button
                type="button"
                onClick={handleResetTemplate}
                className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Tái tạo theo mẫu</span>
              </button>

              {safety.hasMarkdownLeak && (
                <button
                  type="button"
                  onClick={handleStripMarkdown}
                  className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Eraser className="w-3 h-3" />
                  <span>Làm sạch Markdown</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5 text-[11px] font-mono tabular-nums">
              <span
                className={
                  safety.safe
                    ? 'text-emerald-400 inline-flex items-center gap-1'
                    : 'text-rose-400 inline-flex items-center gap-1'
                }
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                An toàn {safety.score}/100
              </span>
              <span className="text-slate-600">·</span>
              <span
                className={
                  safety.charCount > 4000
                    ? 'text-rose-400 font-bold'
                    : safety.charCount > safety.recommendedMaxChars
                      ? 'text-amber-300'
                      : 'text-slate-300'
                }
              >
                {safety.charCount} / 4.000 ký tự
              </span>
            </div>
          </div>

          {/* Editable Plain-Text Post Body */}
          <textarea
            value={draftText}
            onChange={(e) => {
              const nextVal = e.target.value;
              setDraftText(nextVal);
              const firstLine = nextVal.split('\n')[0]?.trim();
              if (firstLine && firstLine.length <= 130) {
                setSeoTitle(firstLine);
              }
              if (errorMessage) setErrorMessage(null);
            }}
            rows={9}
            spellCheck={false}
            placeholder="Tiêu đề SEO + nội dung phân tích Binance Square (văn bản thuần, đúng 4 hashtag)..."
            className="w-full rounded-lg bg-black/60 border border-white/15 focus:border-amber-400/60 focus:outline-none p-3 text-xs sm:text-[13px] text-slate-100 leading-relaxed font-sans resize-y"
          />

          {/* Detected Cashtags & Pre-Publish Safety Guardrails */}
          <div className="space-y-2">
            {(safety.cashtags.length > 0 || safety.hashtags.length > 0) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-400">
                {safety.cashtags.length > 0 && (
                  <span>
                    Cashtags:{' '}
                    <span className="text-amber-300 font-semibold">
                      {safety.cashtags.join(' · ')}
                    </span>
                  </span>
                )}
                {safety.hashtags.length > 0 && (
                  <span>
                    Hashtags ({safety.hashtags.length}/4):{' '}
                    <span className="text-cyan-300">{safety.hashtags.join(' ')}</span>
                  </span>
                )}
              </div>
            )}

            {safety.issues.length > 0 && (
              <div className="space-y-1.5">
                {safety.issues.map((issue, idx) => (
                  <div
                    key={`${issue.code}-${idx}`}
                    className={`px-2.5 py-2 rounded-lg border text-[11px] flex items-start gap-2 ${
                      issue.severity === 'block'
                        ? 'bg-rose-500/10 border-rose-500/35 text-rose-200'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                    }`}
                  >
                    <AlertTriangle
                      className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                        issue.severity === 'block' ? 'text-rose-400' : 'text-amber-400'
                      }`}
                    />
                    <span>{issue.messageVi}</span>
                  </div>
                ))}
              </div>
            )}

            {errorMessage && (
              <div className="px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/35 text-[11px] text-rose-200 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}
          </div>

          {/* Publish / Copy Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1 border-t border-white/10">
            <button
              type="button"
              onClick={handleCopyDraft}
              className="px-3 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {copiedPost ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" strokeWidth={3} />
                  <span className="text-emerald-300">Đã chép bài chuẩn Binance Square</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Sao chép bài chuẩn</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handlePublish}
              disabled={!canPublishLive}
              title={
                !isConfigured
                  ? 'Hãy thêm BINANCE_SQUARE_API_KEY vào Settings > Secrets để bật đăng trực tiếp'
                  : !safety.safe
                    ? 'Vui lòng xử lý cảnh báo kiểm duyệt trước khi đăng'
                    : remainingToday <= 0
                      ? 'Đã đạt giới hạn 100 bài/ngày'
                      : 'Đăng trực tiếp bài phân tích lên Binance Square'
              }
              className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                canPublishLive
                  ? 'bg-amber-400 hover:bg-amber-300 text-black cursor-pointer shadow-[0_4px_16px_rgba(251,191,36,0.2)]'
                  : 'bg-white/[0.06] border border-white/10 text-slate-500 cursor-not-allowed'
              }`}
            >
              {isPublishing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang đăng lên Binance Square...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {!isConfigured
                      ? 'Đăng lên Binance Square (Cần gắn Secret)'
                      : remainingToday <= 0
                        ? 'Đã hết hạn mức 100 bài/ngày'
                        : 'Đăng Ngay Lên Binance Square'}
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Published Session Log with Direct Links */}
          {publishedHistory.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/10">
              <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 font-semibold block">
                Bài đã đăng thành công lên Binance Square
              </span>
              {publishedHistory.map((item) => (
                <div
                  key={item.postId}
                  className="p-2.5 rounded-lg bg-emerald-500/[0.08] border border-emerald-500/25 space-y-1 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-emerald-200 font-mono truncate tabular-nums">
                      {item.publishTrigger === 'auto_export' ? 'TỰ ĐỘNG KHI XUẤT VIDEO · ' : ''}
                      ID #{item.postId} · {item.charCount} ký tự
                    </div>
                    <a
                      href={item.postUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-bold shrink-0 underline underline-offset-2"
                    >
                      <span>Mở bài trên Binance Square</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  {item.seoTitle && (
                    <div className="text-slate-200 font-semibold truncate">{item.seoTitle}</div>
                  )}
                  {item.hashtags?.length > 0 && (
                    <div className="text-cyan-300 font-mono text-[10px]">{item.hashtags.join(' ')}</div>
                  )}
                  {item.mediaUploadNote && (
                    <div className="text-[10px] text-slate-300 leading-relaxed">{item.mediaUploadNote}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
