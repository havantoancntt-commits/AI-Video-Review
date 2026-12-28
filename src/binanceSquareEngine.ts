import type { ReviewReport } from './types';

export type BinanceSquarePostStyle = 'brief' | 'deep_dive' | 'script_summary';

export interface BinanceSquareSafetyIssue {
  severity: 'block' | 'warn';
  code: string;
  messageVi: string;
  messageEn: string;
}

export interface BinanceSquareSafetyReport {
  safe: boolean;
  score: number;
  charCount: number;
  recommendedMaxChars: number;
  cashtags: string[];
  hashtags: string[];
  exact4Hashtags: boolean;
  hasMarkdownLeak: boolean;
  issues: BinanceSquareSafetyIssue[];
}

export interface BinanceSquareStatusPayload {
  configured: boolean;
  dailyLimit: number;
  postsToday: number;
  remainingToday: number;
  endpointReady: boolean;
}

export interface BinanceSquareSeoPackage {
  seoTitle: string;
  hashtags: string[];
  content: string;
  safety: BinanceSquareSafetyReport;
}

export interface BinanceSquareAutoPublishRecord {
  postId: string;
  postUrl: string;
  seoTitle: string;
  hashtags: string[];
  publishedAt: string;
  charCount: number;
  attachedVideoFileName?: string;
  publishTrigger: 'manual' | 'auto_export';
  publishType?: 'video' | 'post';
  videoDurationSec?: number;
  videoFileTicket?: string;
  coverUploaded?: boolean;
  publishStatusNote?: string;
  postsToday?: number;
  remainingToday?: number;
  mediaUploadNote?: string;
}

export const BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS = 500;

const NON_CRYPTO_FX_SET = new Set([
  'EUR',
  'GBP',
  'USD',
  'JPY',
  'CHF',
  'AUD',
  'NZD',
  'CAD',
  'XAU',
  'XAG',
  'DXY',
  'US30',
  'US100',
  'NAS100',
  'SPX',
  'SPX500',
  'UK100',
  'GER40',
  'WTI',
  'BRENT',
  'NIKKEI',
]);

const ASSET_TO_SEO_HASHTAG: Record<string, string> = {
  BTC: '#Bitcoin',
  ETH: '#Ethereum',
  SOL: '#Solana',
  BNB: '#BNB',
  XRP: '#XRP',
  ADA: '#Cardano',
  DOGE: '#Dogecoin',
  TON: '#TON',
  SUI: '#Sui',
  AVAX: '#Avalanche',
  LINK: '#Chainlink',
  DOT: '#Polkadot',
  NEAR: '#NEAR',
  LTC: '#Litecoin',
  ARB: '#Arbitrum',
  OP: '#Optimism',
  APT: '#Aptos',
  PEPE: '#PEPE',
  SHIB: '#SHIB',
  TRX: '#TRON',
  XAU: '#Gold',
  XAG: '#Silver',
  EUR: '#EURUSD',
  GBP: '#GBPUSD',
  JPY: '#USDJPY',
  DXY: '#DXY',
  NAS100: '#NAS100',
  SPX500: '#SPX500',
  US30: '#US30',
};

export function stripMarkdownForBinanceSquare(rawText: string): string {
  if (!rawText) return '';
  return rawText
    .replace(/\[[^\]]*\]/g, (tag) => {
      if (/^\[(?:SIÊU HOOK|HOOK|SFX:|Gợi ý|Ghi chú)/i.test(tag)) return '';
      return tag;
    })
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/^[ \t]+/gm, '')
    .trim();
}

export function normalizeBinanceSquareCashtag(rawTicker: string): string {
  const clean = String(rawTicker || '').trim().replace(/^\$/, '').toUpperCase();
  if (!clean) return '';
  if (clean.includes('/') || NON_CRYPTO_FX_SET.has(clean)) {
    return clean.replace(/\s+/g, '');
  }
  const baseSymbol = clean.replace(/(USDT|USDC|FDUSD|BUSD)$/i, '') || clean;
  if (!/^[A-Z0-9]{2,12}$/.test(baseSymbol)) return '';
  return `$${baseSymbol}`;
}

export function extractCashtagsAndHashtags(content: string): {
  cashtags: string[];
  hashtags: string[];
} {
  const cashtagMatches = content.match(/\$[A-Za-z][A-Za-z0-9]{1,11}/g) || [];
  const hashtagMatches = content.match(/#[\p{L}\p{N}_]{2,36}/gu) || [];
  const cashtags = Array.from(new Set(cashtagMatches.map((t) => `$${t.slice(1).toUpperCase()}`)));
  const seenTags = new Set<string>();
  const hashtags: string[] = [];
  for (const tag of hashtagMatches) {
    const key = tag.toLowerCase();
    if (!seenTags.has(key)) {
      seenTags.add(key);
      hashtags.push(tag);
    }
  }
  return { cashtags, hashtags };
}

function normalizeHashtagFormat(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^#+/, '')
    .replace(/[^A-Za-z0-9_\p{L}\p{N}]/gu, '');
  if (cleaned.length < 2 || cleaned.length > 34) return '';
  return `#${cleaned}`;
}

/**
 * Strips inline #hashtags embedded inside body prose (excluding URL fragments like https://...#id
 * and pure numeric rank markers like #1) so total hashtags never exceed the dedicated footer tags.
 */
export function stripInlineHashtagsFromBody(body: string): string {
  if (!body) return '';
  return String(body)
    .split('\n')
    .map((line) =>
      line
        .split(/(\s+)/)
        .map((segment) => {
          if (!segment || /^\s+$/.test(segment) || /^https?:\/\//i.test(segment)) {
            return segment;
          }
          return segment.replace(
            /^([([{"'“‘,:;•·▸/-]*)#(?=[\p{L}_]|[\p{N}_]*[\p{L}])([\p{L}\p{N}_]{1,36})/gu,
            '$1$2'
          );
        })
        .join('')
    )
    .join('\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Neutralizes ticker cashtags ($BTC -> BTC) when Binance Square counts $cashtags toward its
 * strict tag ceiling, while leaving fiat/price decimals ($67,450.25, $3.40) 100% intact.
 */
export function sanitizeBinanceSquareCashtagSymbols(text: string): string {
  if (!text) return '';
  return String(text).replace(
    /(^|[\s([{"'“‘,:;•·▸/-])\$(?=[A-Za-z]{2,12}(?=$|[\s.,;:!?)\]}"'”’/·-]))/g,
    '$1'
  );
}

/**
 * Selects strictly 4 highest-impact SEO hashtags tailored to the analyzed Crypto/Forex market post.
 */
export function selectTop4CryptoHashtags(params: {
  assetTickers?: string[];
  marketType?: string;
  marketSentiment?: string;
  candidateHashtags?: string[];
  language?: 'vi' | 'en';
}): string[] {
  const isForex =
    params.marketType === 'FOREX' ||
    params.marketType === 'COMMODITIES' ||
    (params.assetTickers || []).some((t) => /^(XAU|XAG|EUR|GBP|JPY|DXY)/i.test(t.replace(/^\$/, '')));

  const selected: string[] = [];
  const seenLower = new Set<string>();

  const pushTag = (raw: string) => {
    const normalized = normalizeHashtagFormat(raw);
    if (!normalized) return;
    const key = normalized.toLowerCase();
    if (seenLower.has(key)) return;
    seenLower.add(key);
    selected.push(normalized);
  };

  // 1. Asset-specific high-volume Binance Square SEO hashtags (max 2 slots so category/action tags fit)
  for (const rawTicker of params.assetTickers || []) {
    if (selected.length >= 2) break;
    const stripped = rawTicker.replace(/^\$/, '').toUpperCase();
    const base = stripped.split('/')[0].replace(/(USDT|USDC|FDUSD|BUSD)$/i, '');
    if (stripped.includes('/') && stripped.replace('/', '').length <= 8 && isForex) {
      pushTag(`#${stripped.replace('/', '')}`);
    } else if (ASSET_TO_SEO_HASHTAG[base]) {
      pushTag(ASSET_TO_SEO_HASHTAG[base]);
    } else if (/^[A-Z0-9]{2,10}$/.test(base)) {
      pushTag(`#${base}`);
    }
  }

  // 2. Validated AI / user candidate hashtags (excluding ultra-low-signal generic filler unless needed)
  for (const cand of params.candidateHashtags || []) {
    if (selected.length >= 4) break;
    const norm = normalizeHashtagFormat(cand);
    if (!norm) continue;
    // Skip #DYOR / #NFA from eating the 4 SEO discovery slots unless we fall back to fill 4
    if (/^#(dyor|nfa)$/i.test(norm)) continue;
    pushTag(norm);
  }

  // 3. Curated high-discoverability Binance Square SEO fallback pool
  const corePool = isForex
    ? ['#ForexAnalysis', '#PriceAction', '#BinanceSquare', '#MarketUpdate', '#Gold', '#TradingSetup', '#MacroTrend']
    : params.marketSentiment === 'BULLISH'
      ? ['#CryptoAnalysis', '#BinanceSquare', '#PriceAction', '#Bitcoin', '#Altcoin', '#Bullish', '#MarketUpdate']
      : params.marketSentiment === 'BEARISH'
        ? ['#CryptoAnalysis', '#BinanceSquare', '#PriceAction', '#RiskManagement', '#MarketUpdate', '#Bitcoin']
        : ['#CryptoAnalysis', '#BinanceSquare', '#PriceAction', '#MarketUpdate', '#Bitcoin', '#Altcoin'];

  for (const fallbackTag of corePool) {
    if (selected.length >= 4) break;
    pushTag(fallbackTag);
  }

  // Ultimate guarantee: always exactly 4 tags
  const ultimateBackup = ['#Crypto', '#Web3', '#Trading', '#DYOR'];
  for (const b of ultimateBackup) {
    if (selected.length >= 4) break;
    pushTag(b);
  }

  return selected.slice(0, 4);
}

/**
 * Generates a high-CTR, search-indexed SEO headline (plain text, 55-110 chars) from real telemetry.
 */
export function buildSeoBinanceSquareTitle(params: {
  review: ReviewReport;
  language?: 'vi' | 'en';
}): string {
  const isEn = params.language === 'en';
  const crypto = params.review.cryptoAnalysis;
  const rawName = stripMarkdownForBinanceSquare(params.review.productName || '');

  const primaryTickerRaw = (crypto?.assetTickers || [])[0] || '';
  const primaryDisplayTicker = primaryTickerRaw
    ? normalizeBinanceSquareCashtag(primaryTickerRaw) || primaryTickerRaw.toUpperCase()
    : '';

  const timeframe = crypto?.timeframe ? stripMarkdownForBinanceSquare(crypto.timeframe) : '';
  const firstObservedLevel = (crypto?.observedPriceLevels || []).find((l) => l?.value)?.value || '';
  const sentimentCode = (crypto?.marketSentiment || 'NEUTRAL').toUpperCase();

  const sentimentHookVi: Record<string, string> = {
    BULLISH: 'Động Lực Tăng Giá & Vùng Breakout Quan Trọng',
    BEARISH: 'Áp Lực Điều Chỉnh & Mốc Hỗ Trợ Trọng Tâm',
    VOLATILE: 'Biến Động Mạnh & Kịch Bản Quản Trị Rủi Ro',
    NEUTRAL: 'Vùng Tích Lũy & Tín Hiệu Xác Nhận Xu Hướng',
  };
  const sentimentHookEn: Record<string, string> = {
    BULLISH: 'Bullish Momentum & Key Breakout Levels',
    BEARISH: 'Pullback Pressure & Critical Support Zones',
    VOLATILE: 'High Volatility Watch & Risk Scenarios',
    NEUTRAL: 'Consolidation Range & Trend Confirmation Levels',
  };

  let candidateTitle = '';
  if (rawName && rawName.length >= 22 && rawName.length <= 108) {
    // Prefix primary ticker & timeframe when missing so search engines & Square feed index immediately
    const hasTickerAlready = primaryDisplayTicker
      ? rawName.toUpperCase().includes(primaryDisplayTicker.replace(/^\$/, '').toUpperCase())
      : true;
    const prefixParts = [!hasTickerAlready ? primaryDisplayTicker : '', timeframe && !rawName.toUpperCase().includes(timeframe.toUpperCase()) ? `[${timeframe}]` : ''].filter(Boolean);
    candidateTitle = prefixParts.length > 0 ? `${prefixParts.join(' ')} ${rawName}` : rawName;
  } else {
    const assetLabel = primaryDisplayTicker || (isEn ? 'Crypto Market' : 'Thị Trường Crypto');
    const tfLabel = timeframe ? ` (${timeframe})` : '';
    const levelLabel = firstObservedLevel ? ` · ${isEn ? 'Key Level' : 'Mốc'} ${firstObservedLevel}` : '';
    const thesis = isEn
      ? sentimentHookEn[sentimentCode] || sentimentHookEn.NEUTRAL
      : sentimentHookVi[sentimentCode] || sentimentHookVi.NEUTRAL;
    candidateTitle = `${isEn ? 'Crypto Analysis' : 'Phân Tích'} ${assetLabel}${tfLabel}: ${thesis}${levelLabel}`;
  }

  const cleaned = stripMarkdownForBinanceSquare(candidateTitle).replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 112) return cleaned;

  // Smart word-boundary trim so numbers/words never clip awkwardly
  const sliced = cleaned.slice(0, 109);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 55 ? sliced.slice(0, lastSpace) : sliced).trim()}`;
}

/**
 * Normalizes any post draft so it ends with a clean line of strictly 4 optimized hashtags.
 */
export function enforceExact4BinanceHashtags(
  rawContent: string,
  meta?: {
    assetTickers?: string[];
    marketType?: string;
    marketSentiment?: string;
    preferredHashtags?: string[];
    language?: 'vi' | 'en';
  }
): { content: string; hashtags: string[] } {
  const cleanBody = stripMarkdownForBinanceSquare(rawContent);
  const { hashtags: inlineTags } = extractCashtagsAndHashtags(cleanBody);

  const exact4 = selectTop4CryptoHashtags({
    assetTickers: meta?.assetTickers,
    marketType: meta?.marketType,
    marketSentiment: meta?.marketSentiment,
    candidateHashtags: [...(meta?.preferredHashtags || []), ...inlineTags],
    language: meta?.language,
  });

  // Remove existing hashtag-only lines at bottom of post to avoid duplicate or >4 tags
  const lines = cleanBody.split('\n');
  while (lines.length > 0) {
    const lastLine = lines[lines.length - 1].trim();
    if (!lastLine) {
      lines.pop();
      continue;
    }
    // Check if the last line consists solely of #hashtags and/or $cashtags separated by spaces/commas
    const tokens = lastLine.split(/[\s,]+/).filter(Boolean);
    const isTagOnlyLine =
      tokens.length > 0 && tokens.every((tok) => /^(?:#[\p{L}\p{N}_]+|\$[A-Za-z][A-Za-z0-9]{1,11})$/u.test(tok));
    if (isTagOnlyLine && tokens.some((tok) => tok.startsWith('#'))) {
      lines.pop();
      continue;
    }
    break;
  }

  // Strip all inline #hashtags embedded inside body prose so total tags match footer strictly
  const bodySoFar = stripInlineHashtagsFromBody(lines.join('\n').trim());
  const bodyUpper = bodySoFar.toUpperCase();
  const requiredCashtags = (meta?.assetTickers || [])
    .map(normalizeBinanceSquareCashtag)
    .filter((t) => t.startsWith('$') && !bodyUpper.includes(t.toUpperCase()))
    .slice(0, 4);

  const finalLines = [bodySoFar];
  if (requiredCashtags.length > 0) {
    finalLines.push('');
    finalLines.push(requiredCashtags.join(' '));
  }
  finalLines.push('');
  finalLines.push(exact4.join(' '));

  return {
    content: finalLines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    hashtags: exact4,
  };
}

const BANNED_FINANCIAL_HYPE_PATTERNS: Array<{
  pattern: RegExp;
  code: string;
  severity: 'block' | 'warn';
  messageVi: string;
  messageEn: string;
}> = [
  {
    pattern: /(?:cam\s*kết\s*lợi\s*nhuận|lời\s*chắc\s*chắn|kèo\s*bao\s*win|bao\s*lãi|không\s*rủi\s*ro|guaranteed\s*(?:profit|returns?)|100%\s*(?:win|sure|profit)|risk[-\s]?free\s*signal)/i,
    code: 'GUARANTEED_RETURNS_CLAIM',
    severity: 'block',
    messageVi: 'Chứa từ ngữ cam kết lợi nhuận hoặc đảm bảo thắng — dễ bị bộ lọc Binance Square (mã 20002/20022) chặn.',
    messageEn: 'Contains guaranteed profit/win wording restricted by Binance Square filters (20002/20022).',
  },
  {
    pattern: /(?:inbox\s*(?:zalo|tele|telegram|nhóm\s*vip)|vào\s*nhóm\s*vip|join\s*vip\s*group|dm\s*for\s*signals?|whatsapp\s*group)/i,
    code: 'OFF_PLATFORM_VIP_SOLICITATION',
    severity: 'block',
    messageVi: 'Chứa lời kéo nhóm VIP / điều hướng ngoài nền tảng — có nguy cơ bị hạn chế tài khoản.',
    messageEn: 'Contains off-platform VIP/DM solicitation that violates creator guidelines.',
  },
  {
    pattern: /\*\*[^*]+\*\*|^#{1,4}\s+/m,
    code: 'RAW_MARKDOWN_SYNTAX',
    severity: 'warn',
    messageVi: 'Binance Square API bài ngắn không render Markdown (** hoặc ###); hệ thống khuyên làm sạch trước khi đăng.',
    messageEn: 'Binance Square text-only endpoint does not render Markdown (** or ###).',
  },
];

export function auditBinanceSquarePostSafety(content: string): BinanceSquareSafetyReport {
  const text = String(content || '').trim();
  const charCount = text.length;
  const recommendedMaxChars = 2200;
  const issues: BinanceSquareSafetyIssue[] = [];

  if (charCount < 15) {
    issues.push({
      severity: 'block',
      code: 'POST_TOO_SHORT',
      messageVi: 'Nội dung bài đăng quá ngắn (cần tối thiểu 15 ký tự).',
      messageEn: 'Post content is too short (minimum 15 characters).',
    });
  } else if (charCount > 4000) {
    issues.push({
      severity: 'block',
      code: 'POST_EXCEEDS_MAX',
      messageVi: 'Bài đăng vượt quá 4.000 ký tự cho phép của API bài viết ngắn.',
      messageEn: 'Post exceeds the 4,000-character short-post limit.',
    });
  } else if (charCount > recommendedMaxChars) {
    issues.push({
      severity: 'warn',
      code: 'POST_ABOVE_SWEET_SPOT',
      messageVi: `Bài dài ${charCount} ký tự; nên cô đọng dưới ${recommendedMaxChars} ký tự để tăng tỷ lệ đọc hết trên feed.`,
      messageEn: `Post is ${charCount} chars; keeping it under ${recommendedMaxChars} improves feed completion.`,
    });
  }

  let hasMarkdownLeak = false;
  for (const rule of BANNED_FINANCIAL_HYPE_PATTERNS) {
    if (rule.pattern.test(text)) {
      if (rule.code === 'RAW_MARKDOWN_SYNTAX') hasMarkdownLeak = true;
      issues.push({
        severity: rule.severity,
        code: rule.code,
        messageVi: rule.messageVi,
        messageEn: rule.messageEn,
      });
    }
  }

  const { cashtags, hashtags } = extractCashtagsAndHashtags(text);
  const exact4Hashtags = hashtags.length === 4;
  if (charCount >= 15 && !exact4Hashtags) {
    issues.push({
      severity: 'warn',
      code: 'HASHTAG_COUNT_NOT_FOUR',
      messageVi: `Hiện có ${hashtags.length} hashtag (chuẩn SEO Binance Square tối ưu nhất là đúng 4 hashtag). Bấm "Tối Ưu 4 Hashtag" để căn chuẩn ngay.`,
      messageEn: `Currently ${hashtags.length} hashtags detected; strictly 4 focused hashtags maximize Binance Square SEO reach.`,
    });
  }

  const blockCount = issues.filter((i) => i.severity === 'block').length;
  const warnCount = issues.filter((i) => i.severity === 'warn').length;
  const score = Math.max(0, Math.min(100, 100 - blockCount * 35 - warnCount * 8));

  return {
    safe: blockCount === 0,
    score,
    charCount,
    recommendedMaxChars,
    cashtags,
    hashtags,
    exact4Hashtags,
    hasMarkdownLeak,
    issues,
  };
}

export function buildBinanceSquareSeoPackage(params: {
  review: ReviewReport;
  editedScript?: string;
  style?: BinanceSquarePostStyle;
  language?: 'vi' | 'en';
  includeKeyLevels?: boolean;
  includeScenarios?: boolean;
  includeDisclaimer?: boolean;
  seoTitleOverride?: string;
  hashtagsOverride?: string[];
}): BinanceSquareSeoPackage {
  const {
    review,
    editedScript = '',
    style = 'brief',
    language = 'vi',
    includeKeyLevels = true,
    includeScenarios = true,
    includeDisclaimer = true,
    seoTitleOverride,
    hashtagsOverride,
  } = params;

  const isEn = language === 'en';
  const crypto = review.cryptoAnalysis;
  const seoTitle = stripMarkdownForBinanceSquare(
    seoTitleOverride?.trim() || buildSeoBinanceSquareTitle({ review, language })
  );
  const summary = stripMarkdownForBinanceSquare(review.summary || '');
  const cleanScript = stripMarkdownForBinanceSquare(editedScript || review.marketingScript || '');

  const cashtagList = Array.from(
    new Set(
      (crypto?.assetTickers || [])
        .map(normalizeBinanceSquareCashtag)
        .filter((t) => t.startsWith('$'))
    )
  ).slice(0, 5);

  const sentimentMapVi: Record<string, string> = {
    BULLISH: 'Xu hướng tích cực (Bullish)',
    BEARISH: 'Áp lực điều chỉnh (Bearish)',
    VOLATILE: 'Biến động mạnh (Volatile)',
    NEUTRAL: 'Tích lũy đi ngang (Neutral)',
  };
  const sentimentCode = (crypto?.marketSentiment || 'NEUTRAL').toUpperCase();
  const sentimentLabel =
    crypto?.sentimentLabelVi ||
    (isEn ? sentimentCode : sentimentMapVi[sentimentCode] || 'Trung lập (Neutral)');

  const lines: string[] = [];
  // SEO Title directly at top for highest Binance Square search & feed visibility
  lines.push(seoTitle);

  const metaParts = [
    cashtagList.length > 0 ? cashtagList.join(' ') : '',
    crypto?.timeframe ? `${isEn ? 'Timeframe' : 'Khung'}: ${crypto.timeframe}` : '',
    sentimentLabel ? `${isEn ? 'Bias' : 'Trạng thái'}: ${sentimentLabel}` : '',
  ].filter(Boolean);
  if (metaParts.length > 0) {
    lines.push(metaParts.join(' · '));
  }
  lines.push('');

  if (style === 'script_summary' && cleanScript) {
    lines.push(cleanScript);
  } else if (summary) {
    lines.push(summary);
  }

  if (includeKeyLevels && crypto) {
    const kl = crypto.keyLevelsSummary;
    const obsLevels = (crypto.observedPriceLevels || []).slice(0, 4);
    if (kl?.support || kl?.resistance || kl?.volatilityRange || obsLevels.length > 0) {
      lines.push('');
      lines.push(isEn ? '▸ Key Chart Levels Observed:' : '▸ Cấu Trúc Vùng Giá Quan Sát:');
      if (kl?.support) lines.push(`• ${isEn ? 'Support' : 'Hỗ trợ / Demand'}: ${stripMarkdownForBinanceSquare(kl.support)}`);
      if (kl?.resistance) lines.push(`• ${isEn ? 'Resistance' : 'Kháng cự / Supply'}: ${stripMarkdownForBinanceSquare(kl.resistance)}`);
      if (kl?.volatilityRange) lines.push(`• ${isEn ? 'Volatility' : 'Biên độ'}: ${stripMarkdownForBinanceSquare(kl.volatilityRange)}`);
      for (const lvl of obsLevels) {
        lines.push(
          `• ${lvl.asset} (${lvl.metricLabel}): ${lvl.value}${lvl.context ? ` — ${lvl.context}` : ''}`
        );
      }
    }
  }

  if (style === 'deep_dive' && crypto) {
    const catalysts = (crypto.bullishCatalysts || []).slice(0, 3);
    const risks = (crypto.riskFactors || []).slice(0, 3);
    if (catalysts.length > 0) {
      lines.push('');
      lines.push(isEn ? '▸ Bullish Drivers:' : '▸ Động Lực Hỗ Trợ:');
      catalysts.forEach((c) => lines.push(`• ${stripMarkdownForBinanceSquare(c)}`));
    }
    if (risks.length > 0) {
      lines.push('');
      lines.push(isEn ? '▸ Risk Factors to Watch:' : '▸ Rủi Ro & Vùng Cần Thận Trọng:');
      risks.forEach((r) => lines.push(`• ${stripMarkdownForBinanceSquare(r)}`));
    }
  }

  if (includeScenarios && crypto?.tradingScenarios?.length) {
    const scenarioLimit = style === 'brief' ? 2 : 3;
    const picked = crypto.tradingScenarios.slice(0, scenarioLimit);
    lines.push('');
    lines.push(isEn ? '▸ Market Scenarios:' : '▸ Kịch Bản Theo Dõi:');
    picked.forEach((sc, idx) => {
      lines.push(`${idx + 1}. ${stripMarkdownForBinanceSquare(sc)}`);
    });
  }

  if (includeDisclaimer) {
    lines.push('');
    const disclaimer =
      crypto?.nfaDisclaimer ||
      (isEn
        ? 'NFA / DYOR: Objective chart breakdown for educational reference only, not financial advice.'
        : 'Lưu ý (NFA / DYOR): Phân tích mang tính tham khảo từ dữ liệu quan sát thực tế, không phải lời khuyên đầu tư tài chính.');
    lines.push(stripMarkdownForBinanceSquare(disclaimer));
  }

  const optimalHashtags = selectTop4CryptoHashtags({
    assetTickers: crypto?.assetTickers || [],
    marketType: crypto?.marketType,
    marketSentiment: sentimentCode,
    candidateHashtags: hashtagsOverride,
    language,
  });

  lines.push('');
  lines.push(optimalHashtags.join(' '));

  const content = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const safety = auditBinanceSquarePostSafety(content);

  return {
    seoTitle,
    hashtags: optimalHashtags,
    content,
    safety,
  };
}

export function formatCryptoReportForBinanceSquare(params: {
  review: ReviewReport;
  editedScript?: string;
  style?: BinanceSquarePostStyle;
  language?: 'vi' | 'en';
  includeKeyLevels?: boolean;
  includeScenarios?: boolean;
  includeDisclaimer?: boolean;
  seoTitleOverride?: string;
  hashtagsOverride?: string[];
}): string {
  return buildBinanceSquareSeoPackage(params).content;
}

function smartTrimAtWordBoundary(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  if (maxLen <= 4) return clean.slice(0, Math.max(0, maxLen)).trim();
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > Math.floor(maxLen * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[,:;.\-–—]+$/g, '').trim()}…`;
}

/**
 * Generates an International SEO Video Headline designed for Binance Square global discovery.
 * Includes verified cashtags, asset name/timeframe, global technical thesis keywords, and key observed level.
 */
export function buildInternationalVideoSeoTitle(params: {
  review: ReviewReport;
  language?: 'vi' | 'en';
}): string {
  const crypto = params.review.cryptoAnalysis;
  const primaryTickerRaw = (crypto?.assetTickers || [])[0] || '';
  const primaryDisplayTicker = primaryTickerRaw
    ? normalizeBinanceSquareCashtag(primaryTickerRaw) || primaryTickerRaw.toUpperCase()
    : '';
  const baseAsset = primaryDisplayTicker.replace(/^\$/, '');
  const assetSeoAliasMap: Record<string, string> = {
    BTC: 'Bitcoin ($BTC)',
    ETH: 'Ethereum ($ETH)',
    SOL: 'Solana ($SOL)',
    BNB: 'BNB ($BNB)',
    XRP: 'XRP ($XRP)',
    GOLD: 'Gold (XAU/USD)',
    XAU: 'Gold (XAU/USD)',
  };
  const displayAsset =
    assetSeoAliasMap[baseAsset] ||
    primaryDisplayTicker ||
    (crypto?.marketType === 'FOREX' ? 'Forex & Gold Macro' : 'Crypto Market');

  const timeframe = crypto?.timeframe ? stripMarkdownForBinanceSquare(crypto.timeframe) : '';
  const tfBadge = timeframe ? `[${timeframe}]` : '';
  const keyLvl = (crypto?.observedPriceLevels || []).find((l) => l?.value)?.value || '';
  const sentimentCode = (crypto?.marketSentiment || 'NEUTRAL').toUpperCase();

  const intlThesisMap: Record<string, string> = {
    BULLISH: 'Bullish Breakout Structure & Key Demand Levels',
    BEARISH: 'Bearish Pressure & Critical Support Test',
    VOLATILE: 'High-Volatility Liquidation Zones & Risk Setup',
    NEUTRAL: 'Consolidation Range & Trend Confirmation Setup',
  };
  const thesis = intlThesisMap[sentimentCode] || intlThesisMap.NEUTRAL;
  const lvlSuffix = keyLvl ? ` | Key Level ${keyLvl}` : '';

  const headline = stripMarkdownForBinanceSquare(
    `${displayAsset} ${tfBadge} Price Action: ${thesis}${lvlSuffix}`.replace(/\s+/g, ' ').trim()
  );
  return smartTrimAtWordBoundary(headline, 130);
}

/**
 * Normalizes any Binance Square Video caption so it contains clean plain text,
 * strictly 4 International SEO hashtags, and NEVER exceeds 500 characters.
 */
export function enforceUnder500InternationalVideoCaption(
  rawCaption: string,
  meta?: {
    assetTickers?: string[];
    marketType?: string;
    marketSentiment?: string;
    preferredHashtags?: string[];
    language?: 'vi' | 'en';
    maxChars?: number;
  }
): { content: string; hashtags: string[] } {
  const maxChars = Math.min(500, Math.max(180, meta?.maxChars ?? BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS));
  const enforced4 = enforceExact4BinanceHashtags(rawCaption, {
    assetTickers: meta?.assetTickers,
    marketType: meta?.marketType,
    marketSentiment: meta?.marketSentiment,
    preferredHashtags: meta?.preferredHashtags,
    language: 'en',
  });

  if (enforced4.content.length <= maxChars) {
    return enforced4;
  }

  const tagFooter = enforced4.hashtags.join(' ');
  const footerBlock = `\n\n${tagFooter}`;
  const availableBodyChars = Math.max(80, maxChars - footerBlock.length);

  // Strip footer line(s) matching exact4 tags so we preserve header + telemetry cleanly when trimming
  const rawLines = enforced4.content.split('\n');
  while (rawLines.length > 0 && rawLines[rawLines.length - 1].trim() === tagFooter) {
    rawLines.pop();
  }
  const bodyLines = rawLines.join('\n').trim().split('\n').filter((l) => l.trim().length > 0);

  if (bodyLines.length <= 1) {
    const trimmedSingle = smartTrimAtWordBoundary(bodyLines[0] || enforced4.content, availableBodyChars);
    return {
      content: `${trimmedSingle}${footerBlock}`.slice(0, maxChars).trim(),
      hashtags: enforced4.hashtags,
    };
  }

  // Keep headline (line 0) and trim middle prose paragraphs progressively so key levels stay legible
  const keptLines: string[] = [bodyLines[0]];
  let currentLen = bodyLines[0].length;
  for (let i = 1; i < bodyLines.length; i++) {
    const candidate = bodyLines[i].trim();
    const joinOverhead = keptLines.length === 1 ? 2 : 1; // blank line after title
    if (currentLen + joinOverhead + candidate.length <= availableBodyChars) {
      keptLines.push(candidate);
      currentLen += joinOverhead + candidate.length;
    } else {
      const remaining = availableBodyChars - currentLen - joinOverhead;
      if (remaining >= 36) {
        keptLines.push(smartTrimAtWordBoundary(candidate, remaining));
      }
      break;
    }
  }

  const rebuiltBody =
    keptLines.length >= 2
      ? `${keptLines[0]}\n\n${keptLines.slice(1).join('\n')}`
      : smartTrimAtWordBoundary(keptLines[0], availableBodyChars);

  let finalText = `${rebuiltBody}${footerBlock}`.replace(/\n{3,}/g, '\n\n').trim();
  if (finalText.length > maxChars) {
    const hardBodyBudget = Math.max(40, maxChars - footerBlock.length);
    finalText = `${smartTrimAtWordBoundary(rebuiltBody, hardBodyBudget)}${footerBlock}`;
  }

  return {
    content: finalText.slice(0, maxChars).trim(),
    hashtags: enforced4.hashtags,
  };
}

/**
 * Builds a complete Binance Square Video SEO Package strictly <= 500 characters
 * tailored for global discovery and zero-truncation playback feeds.
 */
export function buildBinanceSquareVideoSeoPackage(params: {
  review: ReviewReport;
  editedScript?: string;
  language?: 'vi' | 'en';
  seoTitleOverride?: string;
  hashtagsOverride?: string[];
  maxChars?: number;
}): BinanceSquareSeoPackage {
  const {
    review,
    editedScript = '',
    language = 'en',
    seoTitleOverride,
    hashtagsOverride,
    maxChars = BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
  } = params;

  const crypto = review.cryptoAnalysis;
  const intlHeadline = stripMarkdownForBinanceSquare(
    seoTitleOverride?.trim() || buildInternationalVideoSeoTitle({ review, language })
  );

  const cashtags = Array.from(
    new Set(
      (crypto?.assetTickers || [])
        .map(normalizeBinanceSquareCashtag)
        .filter((t) => t.startsWith('$'))
    )
  ).slice(0, 4);

  const kl = crypto?.keyLevelsSummary;
  const obsLevel = (crypto?.observedPriceLevels || []).find((l) => l?.value);
  const sentimentCode = (crypto?.marketSentiment || 'NEUTRAL').toUpperCase();
  const timeframe = crypto?.timeframe ? stripMarkdownForBinanceSquare(crypto.timeframe) : '';

  const levelSegments: string[] = [];
  if (cashtags.length > 0) levelSegments.push(cashtags.join(' '));
  if (timeframe) levelSegments.push(`TF: ${timeframe}`);
  if (sentimentCode) levelSegments.push(`Bias: ${sentimentCode}`);
  if (kl?.support) levelSegments.push(`Support: ${stripMarkdownForBinanceSquare(kl.support)}`);
  if (kl?.resistance) levelSegments.push(`Resistance: ${stripMarkdownForBinanceSquare(kl.resistance)}`);
  if (!kl?.support && !kl?.resistance && obsLevel?.value) {
    levelSegments.push(`${obsLevel.asset} ${obsLevel.metricLabel}: ${obsLevel.value}`);
  }

  const telemetryLine = levelSegments.join(' · ');
  const rawInsight = stripMarkdownForBinanceSquare(
    crypto?.tradingScenarios?.[0] || review.summary || editedScript || ''
  );

  const optimalHashtags = selectTop4CryptoHashtags({
    assetTickers: crypto?.assetTickers || [],
    marketType: crypto?.marketType,
    marketSentiment: sentimentCode,
    candidateHashtags: hashtagsOverride,
    language: 'en',
  });

  const bodyLines = [intlHeadline];
  if (telemetryLine) bodyLines.push(telemetryLine);
  if (rawInsight) bodyLines.push(rawInsight);
  bodyLines.push('NFA / DYOR.');
  bodyLines.push(optimalHashtags.join(' '));

  const enforced = enforceUnder500InternationalVideoCaption(bodyLines.join('\n'), {
    assetTickers: crypto?.assetTickers || [],
    marketType: crypto?.marketType,
    marketSentiment: sentimentCode,
    preferredHashtags: optimalHashtags,
    language,
    maxChars,
  });

  const safety = auditBinanceSquareVideoSafety(enforced.content);

  return {
    seoTitle: intlHeadline,
    hashtags: enforced.hashtags,
    content: enforced.content,
    safety,
  };
}

export function auditBinanceSquareVideoSafety(
  caption: string
): BinanceSquareSafetyReport & { under500Chars: boolean } {
  const base = auditBinanceSquarePostSafety(caption);
  const issues = [...base.issues];
  const under500Chars = base.charCount <= BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS;

  if (!under500Chars) {
    issues.unshift({
      severity: 'block',
      code: 'VIDEO_SEO_OVER_500_CHARS',
      messageVi: `Tiêu đề/mô tả video hiện dài ${base.charCount}/500 ký tự. Chuẩn SEO video quốc tế yêu cầu dưới 500 ký tự.`,
      messageEn: `Video SEO caption is ${base.charCount}/500 chars; global Binance Square video SEO requires strictly <= 500 chars.`,
    });
  }

  // Filter out the long-article 2200 warning if video is already checked against 500
  const filteredIssues = issues.filter((i) => i.code !== 'POST_ABOVE_SWEET_SPOT');
  const blockCount = filteredIssues.filter((i) => i.severity === 'block').length;
  const warnCount = filteredIssues.filter((i) => i.severity === 'warn').length;
  const score = Math.max(0, Math.min(100, 100 - blockCount * 35 - warnCount * 8));

  return {
    ...base,
    recommendedMaxChars: BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
    safe: blockCount === 0,
    score,
    issues: filteredIssues,
    under500Chars,
  };
}

/**
 * Repacks any Binance Square post or video caption to obey a specific maximum hashtag count
 * (0..4), removing any inline #hashtag leaks and optionally neutralizing $CASHTAG symbols
 * without altering fiat/price figures like $67,450.25.
 */
export function repackCaptionForBinanceHashtagLimit(
  rawCaption: string,
  targetHashtagCount: number,
  options?: {
    preferredHashtags?: string[];
    stripCashtagSymbols?: boolean;
    maxChars?: number;
  }
): { content: string; hashtags: string[] } {
  const cleanRaw = stripMarkdownForBinanceSquare(rawCaption);
  const { hashtags: inlineAndFooterTags } = extractCashtagsAndHashtags(cleanRaw);

  const lines = cleanRaw.split('\n');
  while (lines.length > 0) {
    const lastLine = lines[lines.length - 1].trim();
    if (!lastLine) {
      lines.pop();
      continue;
    }
    const tokens = lastLine.split(/[\s,]+/).filter(Boolean);
    const isTagOnlyLine =
      tokens.length > 0 && tokens.every((tok) => /^(?:#[\p{L}\p{N}_]+|\$[A-Za-z][A-Za-z0-9]{1,11})$/u.test(tok));
    if (isTagOnlyLine && tokens.some((tok) => tok.startsWith('#'))) {
      lines.pop();
      continue;
    }
    break;
  }

  let bodyOnly = stripInlineHashtagsFromBody(lines.join('\n').trim());
  if (options?.stripCashtagSymbols) {
    bodyOnly = sanitizeBinanceSquareCashtagSymbols(bodyOnly);
  }

  const cappedCount = Math.max(0, Math.min(4, Math.floor(targetHashtagCount)));
  const uniqueTags: string[] = [];
  const seenLower = new Set<string>();
  for (const cand of [...(options?.preferredHashtags || []), ...inlineAndFooterTags]) {
    if (uniqueTags.length >= cappedCount) break;
    const norm = normalizeHashtagFormat(cand);
    if (!norm) continue;
    const key = norm.toLowerCase();
    if (seenLower.has(key)) continue;
    seenLower.add(key);
    uniqueTags.push(norm);
  }

  const footerBlock = uniqueTags.length > 0 ? `\n\n${uniqueTags.join(' ')}` : '';
  const maxChars = options?.maxChars ? Math.max(80, options.maxChars) : undefined;

  if (!maxChars || bodyOnly.length + footerBlock.length <= maxChars) {
    const combined = `${bodyOnly}${footerBlock}`.replace(/\n{3,}/g, '\n\n').trim();
    return { content: combined, hashtags: uniqueTags };
  }

  const availableBodyChars = Math.max(40, maxChars - footerBlock.length);
  const bodyLines = bodyOnly.split('\n').filter((l) => l.trim().length > 0);
  if (bodyLines.length <= 1) {
    const trimmed = smartTrimAtWordBoundary(bodyLines[0] || bodyOnly, availableBodyChars);
    return {
      content: `${trimmed}${footerBlock}`.slice(0, maxChars).trim(),
      hashtags: uniqueTags,
    };
  }

  const kept: string[] = [bodyLines[0]];
  let currentLen = bodyLines[0].length;
  for (let i = 1; i < bodyLines.length; i++) {
    const cand = bodyLines[i].trim();
    const joinOverhead = kept.length === 1 ? 2 : 1;
    if (currentLen + joinOverhead + cand.length <= availableBodyChars) {
      kept.push(cand);
      currentLen += joinOverhead + cand.length;
    } else {
      const rem = availableBodyChars - currentLen - joinOverhead;
      if (rem >= 32) {
        kept.push(smartTrimAtWordBoundary(cand, rem));
      }
      break;
    }
  }

  const rebuilt =
    kept.length >= 2
      ? `${kept[0]}\n\n${kept.slice(1).join('\n')}`
      : smartTrimAtWordBoundary(kept[0], availableBodyChars);
  let combined = `${rebuilt}${footerBlock}`.replace(/\n{3,}/g, '\n\n').trim();
  if (combined.length > maxChars) {
    combined = `${smartTrimAtWordBoundary(rebuilt, Math.max(40, maxChars - footerBlock.length))}${footerBlock}`
      .slice(0, maxChars)
      .trim();
  }
  return { content: combined, hashtags: uniqueTags };
}

export function isBinanceSquareHashtagLimitError(
  code: string | number | undefined | null,
  message?: string
): boolean {
  const codeStr = String(code ?? '').trim();
  if (codeStr === '220094') return true;
  if (
    typeof message === 'string' &&
    /hashtag\s*(?:count\s*)?exceeds|too\s*many\s*hashtags|hashtag.*limit/i.test(message)
  ) {
    return true;
  }
  return false;
}

export function mapBinanceSquareErrorCode(
  code: string | number | undefined,
  fallbackMessage?: string
): { status: number; message: string; errorCode: string } {
  const codeStr = String(code ?? '').trim();
  switch (codeStr) {
    case '220003':
      return {
        status: 401,
        errorCode: 'BINANCE_SQUARE_KEY_NOT_FOUND',
        message: 'Khóa API Binance Square không hợp lệ hoặc không tồn tại (Mã 220003). Vui lòng kiểm tra biến BINANCE_SQUARE_API_KEY trong Settings > Secrets.',
      };
    case '220004':
      return {
        status: 401,
        errorCode: 'BINANCE_SQUARE_KEY_EXPIRED',
        message: 'Khóa API Binance Square đã hết hạn (Mã 220004). Vui lòng tạo khóa mới trên Binance Square Creator Center.',
      };
    case '220009':
      return {
        status: 429,
        errorCode: 'BINANCE_SQUARE_DAILY_LIMIT',
        message: 'Tài khoản đã đạt giới hạn 100 lượt đăng mỗi ngày qua OpenAPI Binance Square (Mã 220009). Vui lòng thử lại vào ngày mai.',
      };
    case '220014':
      return {
        status: 429,
        errorCode: 'BINANCE_SQUARE_UPLOAD_LIMIT',
        message: 'Tài khoản đã đạt giới hạn 400 lượt tải lên video/ảnh mỗi ngày trên Binance Square OpenAPI (Mã 220014). Vui lòng thử lại vào ngày mai.',
      };
    case '220094':
      return {
        status: 400,
        errorCode: 'BINANCE_SQUARE_HASHTAG_LIMIT',
        message: 'Số lượng hashtag vượt quá giới hạn cho phép của Binance Square (Mã 220094). Hãy giảm xuống tối đa 3 hashtag hoặc gỡ hashtag trong phần nội dung.',
      };
    case '20002':
    case '20022':
      return {
        status: 400,
        errorCode: 'BINANCE_SQUARE_CONTENT_RESTRICTED',
        message: `Bài viết chứa cụm từ nhạy cảm bị bộ lọc kiểm duyệt Binance Square từ chối (Mã ${codeStr}). Hãy loại bỏ các từ mang tính cam kết lợi nhuận hoặc lôi kéo nhóm riêng.`,
      };
    case '10005':
      return {
        status: 403,
        errorCode: 'BINANCE_SQUARE_KYC_REQUIRED',
        message: 'Tài khoản Binance chưa hoàn tất xác minh danh tính (KYC) hoặc chưa kích hoạt quyền Creator Binance Square (Mã 10005).',
      };
    default:
      return {
        status: 502,
        errorCode: `BINANCE_SQUARE_GATEWAY_${codeStr || 'ERROR'}`,
        message: fallbackMessage
          ? `Binance Square từ chối đăng bài (${codeStr || 'API'}): ${fallbackMessage}`
          : `Không thể đăng bài lên Binance Square lúc này (Mã ${codeStr || 'UNKNOWN'}).`,
      };
  }
}
