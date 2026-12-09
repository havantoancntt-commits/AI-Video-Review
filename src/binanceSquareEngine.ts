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
  postsToday?: number;
  remainingToday?: number;
  mediaUploadNote?: string;
}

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

  // Preserve any distinct $cashtags that had appeared solely on that stripped footer line if missing in body
  const bodySoFar = lines.join('\n').trim();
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
        message: 'Tài khoản đã đạt giới hạn 100 bài đăng mỗi ngày qua OpenAPI Binance Square (Mã 220009). Vui lòng thử lại vào ngày mai.',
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
