import React, { useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Activity,
  ShieldAlert,
  Check,
  Copy,
  Coins,
  AlertTriangle,
  Globe2,
  Clock,
  Layers,
  Gauge,
} from 'lucide-react';
import { MarketAssetClass, ReviewReport } from '../types';
import { BinanceSquarePublisherPanel } from './BinanceSquarePublisherPanel';
import type { BinanceSquareAutoPublishRecord } from '../binanceSquareEngine';
import type { BinanceVideoClientProgress } from '../binanceVideoClient';

interface CryptoAnalysisCardProps {
  review: ReviewReport;
  editedScript?: string;
  language?: 'vi' | 'en';
  autoPublishOnExport?: boolean;
  onToggleAutoPublishOnExport?: (next: boolean) => void;
  externalAutoPublishRecord?: BinanceSquareAutoPublishRecord | null;
  externalAutoPublishNotice?: string | null;
  isAutoPublishing?: boolean;
  externalAutoPublishProgress?: BinanceVideoClientProgress | null;
  onRetryAutoPublish?: () => void;
  exportedMp4File?: File | null;
  exportedTranscodeJobId?: string | null;
  exportedVideoDurationSec?: number | null;
  exportedMp4FileName?: string;
}

const FX_AND_INDEX_PATTERN =
  /^(EUR|GBP|USD|JPY|CHF|AUD|NZD|CAD|XAU|XAG|DXY|US30|US100|NAS100|SPX|SPX500|UK100|GER40|WTI|BRENT|NIKKEI)([/_-]?(USD|EUR|GBP|JPY|CHF|AUD|NZD|CAD))?$/i;

function formatMarketTicker(rawTicker: string): string {
  const clean = rawTicker.trim().replace(/^\$/, '').toUpperCase();
  if (!clean) return '';
  if (clean.includes('/') || FX_AND_INDEX_PATTERN.test(clean)) {
    if (!clean.includes('/') && clean.length === 6 && /^[A-Z]{6}$/.test(clean)) {
      return `${clean.slice(0, 3)}/${clean.slice(3)}`;
    }
    return clean;
  }
  return `$${clean}`;
}

export const CryptoAnalysisCard: React.FC<CryptoAnalysisCardProps> = ({
  review,
  editedScript = '',
  language = 'vi',
  autoPublishOnExport = true,
  onToggleAutoPublishOnExport,
  externalAutoPublishRecord = null,
  externalAutoPublishNotice = null,
  isAutoPublishing = false,
  externalAutoPublishProgress = null,
  onRetryAutoPublish,
  exportedMp4File = null,
  exportedTranscodeJobId = null,
  exportedVideoDurationSec = null,
  exportedMp4FileName = '',
}) => {
  const [copiedFullReport, setCopiedFullReport] = useState(false);
  const crypto = review.cryptoAnalysis;
  if (!crypto) return null;

  const combinedMetaText = `${review.category || ''} ${review.productName || ''} ${(crypto.assetTickers || []).join(' ')} ${crypto.tradingSession || ''}`;
  const inferredForex =
    /(forex|ngoại hối|xau|eur\/?usd|gbp\/?usd|usd\/?jpy|usd\/?cad|usd\/?chf|aud\/?usd|nzd\/?usd|dxy|us30|nas100|mt4|mt5|pip)/i.test(
      combinedMetaText
    );
  const inferredCrypto =
    /(btc|bitcoin|eth|ethereum|sol|solana|bnb|xrp|usdt|altcoin|crypto|tiền điện tử|on-chain|funding rate)/i.test(
      combinedMetaText
    );

  const resolvedMarketType: MarketAssetClass =
    crypto.marketType || (inferredForex && inferredCrypto ? 'MIXED' : inferredForex ? 'FOREX' : 'CRYPTO');

  const isForex = resolvedMarketType === 'FOREX';
  const isMixed = resolvedMarketType === 'MIXED';

  const marketLabel = isForex
    ? 'FOREX & COMMODITIES INTELLIGENCE'
    : isMixed
      ? 'CRYPTO & FOREX INTELLIGENCE'
      : 'CRYPTO MARKET INTELLIGENCE';

  const marketTag = isForex ? 'FX & HÀNG HÓA' : isMixed ? 'ĐA THỊ TRƯỜNG FX · CRYPTO' : 'CRYPTO';

  const sentiment = (crypto.marketSentiment || 'NEUTRAL').toUpperCase();
  const sentimentTheme =
    sentiment === 'BULLISH'
      ? {
          badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
          icon: <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />,
          label: crypto.sentimentLabelVi || 'Xu Hướng Tích Cực (Bullish)',
        }
      : sentiment === 'BEARISH'
        ? {
            badge: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
            icon: <TrendingDown className="w-3.5 h-3.5 text-rose-400" />,
            label: crypto.sentimentLabelVi || 'Áp Lực Điều Chỉnh (Bearish)',
          }
        : sentiment === 'VOLATILE'
          ? {
              badge: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
              icon: <Activity className="w-3.5 h-3.5 text-amber-400" />,
              label: crypto.sentimentLabelVi || 'Biến Động Mạnh (Volatile)',
            }
          : {
              badge: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
              icon: <Activity className="w-3.5 h-3.5 text-sky-400" />,
              label: crypto.sentimentLabelVi || 'Tích Lũy / Đi Ngang (Neutral)',
            };

  const hasKeyLevelsSummary = Boolean(
    crypto.keyLevelsSummary &&
      (crypto.keyLevelsSummary.support?.trim() ||
        crypto.keyLevelsSummary.resistance?.trim() ||
        crypto.keyLevelsSummary.volatilityRange?.trim())
  );

  const handleCopyFullReport = () => {
    const formattedTickers = (crypto.assetTickers || []).map(formatMarketTicker).filter(Boolean);
    const sections = [
      `# ${review.productName}`,
      `**Thị trường:** ${marketTag} | **Chuyên mục:** ${review.category} | **Tâm lý:** ${sentimentTheme.label} | **Khung thời gian:** ${crypto.timeframe || 'Đa khung'}${crypto.tradingSession ? ` | **Phiên:** ${crypto.tradingSession}` : ''}`,
      formattedTickers.length ? `**Tài sản / Cặp tiền:** ${formattedTickers.join(', ')}` : '',
      `\n## Tóm Tắt Nhanh\n${review.summary}`,
      hasKeyLevelsSummary
        ? `\n## Cấu Trúc Vùng Giá Quan Trọng\n${[
            crypto.keyLevelsSummary?.support ? `- **Hỗ trợ / Demand:** ${crypto.keyLevelsSummary.support}` : '',
            crypto.keyLevelsSummary?.resistance ? `- **Kháng cự / Supply:** ${crypto.keyLevelsSummary.resistance}` : '',
            crypto.keyLevelsSummary?.volatilityRange ? `- **Biên độ / Biến động:** ${crypto.keyLevelsSummary.volatilityRange}` : '',
          ]
            .filter(Boolean)
            .join('\n')}`
        : '',
      crypto.observedPriceLevels?.length
        ? `\n## Dữ Liệu Quan Sát Từ Video\n${crypto.observedPriceLevels
            .map((lvl) => `- **${lvl.asset} (${lvl.metricLabel}):** ${lvl.value}${lvl.context ? ` — ${lvl.context}` : ''}`)
            .join('\n')}`
        : '',
      crypto.keyIndicators?.length
        ? `\n## Chỉ Báo & Cấu Trúc Kỹ Thuật\n${crypto.keyIndicators.map((k) => `- ${k}`).join('\n')}`
        : '',
      crypto.macroDrivers?.length
        ? `\n## Yếu Tố Vĩ Mô & Dòng Tiền Liên Quan\n${crypto.macroDrivers.map((m) => `- ${m}`).join('\n')}`
        : '',
      crypto.bullishCatalysts?.length
        ? `\n## Động Lực Hỗ Trợ (Bullish)\n${crypto.bullishCatalysts.map((b) => `- ${b}`).join('\n')}`
        : '',
      crypto.riskFactors?.length
        ? `\n## Rủi Ro & Vùng Cảnh Giác (Bearish)\n${crypto.riskFactors.map((r) => `- ${r}`).join('\n')}`
        : '',
      crypto.tradingScenarios?.length
        ? `\n## Kịch Bản Theo Dõi\n${crypto.tradingScenarios.map((s) => `- ${s}`).join('\n')}`
        : '',
      review.detailedReview ? `\n## Bài Phân Tích Chi Tiết\n${review.detailedReview}` : '',
      `\n---\n⚠️ *${crypto.nfaDisclaimer || 'Thông tin phân tích mang tính chất tham khảo từ dữ liệu quan sát trên video, không phải lời khuyên đầu tư tài chính (NFA).'}*`,
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard.writeText(sections);
    setCopiedFullReport(true);
    setTimeout(() => setCopiedFullReport(false), 2000);
  };

  const copyLabel = isForex
    ? 'Sao chép bài phân tích Forex'
    : isMixed
      ? 'Sao chép bài Crypto & Forex'
      : 'Sao chép bài phân tích Crypto';

  const copiedLabel = isForex ? 'Đã chép bài Forex!' : isMixed ? 'Đã chép bài phân tích!' : 'Đã chép bài Crypto!';

  return (
    <div
      id="crypto-intelligence-card"
      className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-cyan-950/25 via-[#090d14] to-[#070709] border border-cyan-500/25 space-y-4 shadow-[0_12px_36px_rgba(6,182,212,0.08)]"
    >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="space-y-1.5 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-300 font-bold flex items-center gap-1.5">
              {isForex ? (
                <Globe2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : isMixed ? (
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
              ) : (
                <Coins className="w-3.5 h-3.5 text-cyan-400" />
              )}
              {marketLabel}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-500/25 text-[9px] font-mono font-bold text-cyan-200 uppercase tracking-wider">
              {marketTag}
            </span>
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${sentimentTheme.badge}`}>
              {sentimentTheme.icon}
              <span>{sentimentTheme.label}</span>
            </span>
            {crypto.timeframe && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] font-mono text-slate-300">
                <Clock className="w-3 h-3 text-slate-400" />
                {crypto.timeframe}
              </span>
            )}
            {crypto.tradingSession && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/10 border border-indigo-400/25 text-[10px] font-mono text-indigo-200">
                {crypto.tradingSession}
              </span>
            )}
          </div>

          {crypto.assetTickers && crypto.assetTickers.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {crypto.assetTickers.map((ticker, idx) => {
                const formatted = formatMarketTicker(ticker);
                if (!formatted) return null;
                return (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/30 text-[10px] font-mono font-bold text-cyan-200"
                  >
                    {formatted}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleCopyFullReport}
          className="px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 self-start sm:self-center whitespace-nowrap"
        >
          {copiedFullReport ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" strokeWidth={3} />
              <span className="text-emerald-300">{copiedLabel}</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>{copyLabel}</span>
            </>
          )}
        </button>
      </div>

      {/* Structural Key Levels Summary (Support / Resistance / Range-Pips) */}
      {hasKeyLevelsSummary && crypto.keyLevelsSummary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
          <div className="p-2.5 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/20 space-y-0.5">
            <span className="text-[9px] font-mono uppercase tracking-wider text-emerald-300/90 font-semibold block">
              Hỗ Trợ / Demand
            </span>
            <div className="text-xs font-mono font-bold text-white tabular-nums">
              {crypto.keyLevelsSummary.support || 'Quan sát thêm trên chart'}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-rose-500/[0.06] border border-rose-500/20 space-y-0.5">
            <span className="text-[9px] font-mono uppercase tracking-wider text-rose-300/90 font-semibold block">
              Kháng Cự / Supply
            </span>
            <div className="text-xs font-mono font-bold text-white tabular-nums">
              {crypto.keyLevelsSummary.resistance || 'Quan sát thêm trên chart'}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-cyan-500/[0.06] border border-cyan-500/20 space-y-0.5">
            <span className="text-[9px] font-mono uppercase tracking-wider text-cyan-300/90 font-semibold block">
              Biên Độ / Biến Động
            </span>
            <div className="text-xs font-mono font-bold text-white tabular-nums">
              {crypto.keyLevelsSummary.volatilityRange || 'Đa khung thời gian'}
            </div>
          </div>
        </div>
      )}

      {/* Observed Metrics / Price Levels */}
      {crypto.observedPriceLevels && crypto.observedPriceLevels.length > 0 && (
        <div className="space-y-2 text-left">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-semibold block">
            Số liệu &amp; mốc giá đọc trực tiếp từ khung hình video
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {crypto.observedPriceLevels.map((lvl, i) => (
              <div
                key={i}
                className="p-2.5 rounded-xl bg-black/50 border border-white/10 hover:border-cyan-500/30 transition-colors space-y-0.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-mono font-bold text-cyan-300">{formatMarketTicker(lvl.asset) || lvl.asset}</span>
                  <span className="text-[9px] text-slate-400 truncate">{lvl.metricLabel}</span>
                </div>
                <div className="text-sm font-mono font-extrabold text-white tabular-nums truncate">
                  {lvl.value}
                </div>
                {lvl.context && (
                  <p className="text-[10px] text-slate-400 line-clamp-1">{lvl.context}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Key Indicators & Macro Drivers */}
      {((crypto.keyIndicators && crypto.keyIndicators.length > 0) ||
        (crypto.macroDrivers && crypto.macroDrivers.length > 0)) && (
        <div className="space-y-2 text-left">
          {crypto.keyIndicators && crypto.keyIndicators.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-mono text-slate-400 mr-1">Chỉ báo kỹ thuật:</span>
              {crypto.keyIndicators.map((ind, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-lg bg-white/[0.04] border border-white/10 text-[11px] text-slate-200"
                >
                  {ind}
                </span>
              ))}
            </div>
          )}

          {crypto.macroDrivers && crypto.macroDrivers.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-mono text-indigo-300/90 mr-1 inline-flex items-center gap-1">
                <Gauge className="w-3 h-3 text-indigo-400" />
                Vĩ mô &amp; Dòng tiền:
              </span>
              {crypto.macroDrivers.map((drv, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-lg bg-indigo-500/10 border border-indigo-400/25 text-[11px] text-indigo-100"
                >
                  {drv}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Catalysts vs Risks */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-left">
        {crypto.bullishCatalysts && crypto.bullishCatalysts.length > 0 && (
          <div className="p-3 rounded-xl bg-emerald-500/[0.05] border border-emerald-500/20 space-y-1.5">
            <span className="text-[10px] font-bold text-emerald-300 uppercase tracking-wide flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              Động lực hỗ trợ (Bullish Case)
            </span>
            <ul className="space-y-1 text-[11px] text-slate-200">
              {crypto.bullishCatalysts.map((item, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="text-emerald-400 mt-0.5">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {crypto.riskFactors && crypto.riskFactors.length > 0 && (
          <div className="p-3 rounded-xl bg-rose-500/[0.05] border border-rose-500/20 space-y-1.5">
            <span className="text-[10px] font-bold text-rose-300 uppercase tracking-wide flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
              Rủi ro &amp; vùng thận trọng (Bearish Case)
            </span>
            <ul className="space-y-1 text-[11px] text-slate-200">
              {crypto.riskFactors.map((item, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="text-rose-400 mt-0.5">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Scenarios */}
      {crypto.tradingScenarios && crypto.tradingScenarios.length > 0 && (
        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/10 space-y-1.5 text-left">
          <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 font-bold block">
            Kịch bản theo dõi khách quan
          </span>
          <ul className="space-y-1 text-[11px] text-slate-300">
            {crypto.tradingScenarios.map((sc, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="text-cyan-400 font-mono font-bold">{idx + 1}.</span>
                <span>{sc}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* NFA Disclaimer */}
      <div className="p-2.5 rounded-xl bg-amber-500/[0.06] border border-amber-500/20 flex items-start gap-2 text-[10px] text-amber-200/90 text-left">
        <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
        <span>
          {crypto.nfaDisclaimer ||
            'Thông tin phân tích chỉ mang tính chất tham khảo từ dữ liệu hiển thị trên video, không phải lời khuyên đầu tư tài chính (NFA).'}
        </span>
      </div>

      {/* Binance Square OpenAPI Video Smart Publisher */}
      <BinanceSquarePublisherPanel
        review={review}
        editedScript={editedScript}
        language={language}
        defaultExpanded={!isForex}
        autoPublishOnExport={autoPublishOnExport}
        onToggleAutoPublishOnExport={onToggleAutoPublishOnExport}
        externalAutoPublishRecord={externalAutoPublishRecord}
        externalAutoPublishNotice={externalAutoPublishNotice}
        isAutoPublishing={isAutoPublishing}
        externalAutoPublishProgress={externalAutoPublishProgress}
        onRetryAutoPublish={onRetryAutoPublish}
        exportedMp4File={exportedMp4File}
        exportedTranscodeJobId={exportedTranscodeJobId}
        exportedVideoDurationSec={exportedVideoDurationSec}
        exportedMp4FileName={exportedMp4FileName}
      />
    </div>
  );
};
