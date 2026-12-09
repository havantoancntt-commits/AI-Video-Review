import type { CryptoAnalysisMetadata } from './types';
import { cleanEnglishSubtitleText } from './subtitleBilingualEngine';

export interface ProtectedTokenState {
  maskedText: string;
  tokens: string[];
}

export interface FinancialSubtitleRun {
  text: string;
  kind: 'text' | 'ticker' | 'number_up' | 'number_down' | 'number_neutral' | 'indicator';
}

export interface NumericDiscrepancyWarning {
  segmentIndex: number;
  segmentText: string;
  foundToken: string;
  suggestedValue?: string;
  reason: string;
  severity: 'warning' | 'info';
}

export interface AutoFixRecord {
  segmentIndex: number;
  before: string;
  after: string;
  reason: string;
}

export interface TranslationNumericMismatch {
  segmentIndex: number;
  sourceNumbers: string[];
  translationNumbers: string[];
  missingInTranslation: string[];
}

export interface CryptoSubtitlePrecisionReport {
  score: number;
  status: 'verified' | 'healed' | 'warning' | 'no_metrics';
  totalNumericTokens: number;
  verifiedNumericCount: number;
  groundTruthCount: number;
  autoFixes: AutoFixRecord[];
  warnings: NumericDiscrepancyWarning[];
  translationMismatches: TranslationNumericMismatch[];
  summaryVi: string;
}

const KNOWN_FX_COMMODITY_CODES = new Set([
  'XAU', 'XAG', 'EUR', 'GBP', 'USD', 'JPY', 'CHF', 'AUD', 'NZD', 'CAD',
  'CNH', 'HKD', 'SGD', 'KRW', 'VND', 'THB', 'WTI', 'UKOIL', 'USOIL',
]);

const KNOWN_CRYPTO_TICKERS = new Set([
  'BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'DOGE', 'TON', 'SUI', 'AVAX',
  'LINK', 'DOT', 'NEAR', 'LTC', 'BCH', 'ARB', 'OP', 'APT', 'TIA', 'INJ',
  'SEI', 'TRX', 'PEPE', 'SHIB', 'WIF', 'UNI', 'AAVE', 'MKR', 'ORDI', 'FET',
  'USDT', 'USDC', 'FDUSD', 'DAI', 'WBTC', 'STETH',
]);

const KNOWN_INDEX_TIMEFRAME_TOKENS = new Set([
  'DXY', 'US30', 'US100', 'NAS100', 'SPX', 'SPX500', 'UK100', 'GER40',
  'M1', 'M5', 'M15', 'M30', 'H1', 'H2', 'H4', 'H6', 'H12', 'D1', 'W1', 'MN',
  'RSI', 'MACD', 'EMA', 'SMA', 'WMA', 'ATR', 'VWAP', 'BB', 'OBV', 'ADX',
  'FVG', 'BOS', 'CHOCH', 'ICT', 'SMC', 'SL', 'TP', 'RR', 'R:R',
  'CPI', 'PPI', 'PCE', 'NFP', 'FOMC', 'FED', 'GDP', 'ETF', 'ATH', 'ATL',
  'OI', 'TVL', 'FDV', 'MCAP', 'SOPR', 'MVRV', 'DCA', 'NFA', 'DYOR',
]);

const SLASH_PAIR_CANONICAL_REGEX =
  /\b(xau|xag|eur|gbp|usd|jpy|chf|aud|nzd|cad|cnh|hkd|sgd|btc|eth|sol|bnb|xrp|ada|doge|ton|sui|avax|link|dot|near|ltc|usdt|usdc|fdusd)\s*\/\s*(usd|eur|gbp|jpy|chf|aud|nzd|cad|usdt|usdc|fdusd|btc|eth)\b/gi;

const COMPACT_FX_PAIR_MAP: Record<string, string> = {
  xauusd: 'XAU/USD',
  xagusd: 'XAG/USD',
  eurusd: 'EUR/USD',
  gbpusd: 'GBP/USD',
  usdjpy: 'USD/JPY',
  usdchf: 'USD/CHF',
  usdcad: 'USD/CAD',
  audusd: 'AUD/USD',
  nzdusd: 'NZD/USD',
  eurjpy: 'EUR/JPY',
  gbpjpy: 'GBP/JPY',
  eurgbp: 'EUR/GBP',
  btcusdt: 'BTC/USDT',
  ethusdt: 'ETH/USDT',
  solusdt: 'SOL/USDT',
  bnbusdt: 'BNB/USDT',
  xrpusdt: 'XRP/USDT',
  btcusd: 'BTC/USD',
  ethusd: 'ETH/USD',
};

/**
 * Regex matching all financial/technical tokens that must NEVER be mangled by Vietnamese or English spell/punctuation passes:
 * - URLs
 * - Slash pairs / Ratios: XAU/USD, BTC/USDT, 13/100, R:R, 1:2.5
 * - Hyphenated ticker pairs: BTC-USD, ETH-PERP
 * - Cashtags: $BTC, $ETH, $USDT
 * - Signed / currency / percent / decimal numbers: +$1,250.50, -$3.40, $67,450.25, 1.0845, 2,652.40, +3.42%, -12.8%
 * - Indicator/Index/Timeframe alphanumeric codes: EMA200, RSI14, NAS100, SPX500, US30, M15, H4, D1
 */
const FINANCIAL_PROTECT_REGEX = new RegExp(
  [
    'https?:\\/\\/[^\\s]+',
    '(?:R\\s*:\\s*R|r\\s*:\\s*r)',
    '\\b[A-Za-z]{2,10}\\s*\\/\\s*[A-Za-z]{2,10}\\b',
    '\\$[A-Za-z][A-Za-z0-9]{1,11}\\b',
    '\\b[A-Za-z]{2,6}-[A-Za-z0-9]{2,6}\\b',
    '(?<![A-Za-z0-9_])[+-]?\\$?\\d+(?:[.,:]\\d+)*(?:\\/\\d+(?:[.,]\\d+)?)?%?(?![A-Za-z_])',
    '\\b(?:US30|US100|NAS100|SPX500|UK100|GER40|EMA\\d+|SMA\\d+|RSI\\d+|MA\\d+|M1|M5|M15|M30|H1|H2|H4|H6|H12|D1|W1)\\b',
  ].join('|'),
  'g'
);

/**
 * Temporarily replaces financial literals, decimals, tickers, ratios, and URLs with inert placeholders
 * so spelling dictionaries and spacing rules cannot corrupt decimal points, negative signs, or ratios.
 */
export function protectFinancialTokens(input: string): ProtectedTokenState {
  if (!input) return { maskedText: '', tokens: [] };
  const tokens: string[] = [];
  const maskedText = input.replace(FINANCIAL_PROTECT_REGEX, (match) => {
    const idx = tokens.length;
    tokens.push(match);
    // Use private-use-safe alphanumeric token surrounded by sentinel brackets unlikely to match any spelling pattern
    return `\uE000FIN${idx}\uE001`;
  });
  return { maskedText, tokens };
}

export function restoreFinancialTokens(maskedText: string, tokens: string[]): string {
  if (!maskedText || !tokens.length) return maskedText || '';
  return maskedText.replace(/\uE000FIN(\d+)\uE001/g, (full, idxStr) => {
    const idx = Number(idxStr);
    return Number.isInteger(idx) && tokens[idx] !== undefined ? tokens[idx] : full;
  });
}

/**
 * Determines whether a whitespace-delimited word ends with real grammatical clause/sentence punctuation
 * rather than internal numeric decimal/thousand dots, slashes, or negative signs (e.g., "$67,450.25", "1.0845", "-3.42%").
 */
export function getTrailingClausePunctuation(token: string): string {
  const clean = String(token || '').trim();
  if (!clean) return '';
  // Strip trailing closing quotes/parens if any to inspect actual punctuation at end of phrase
  const strippedTail = clean.replace(/["'”’)\]]+$/g, '');
  const m = strippedTail.match(/([,?!;:\u2026\u2014]+|\.{1,3})$/);
  if (!m) return '';
  const punct = m[1];
  const beforePunct = strippedTail.slice(0, strippedTail.length - punct.length);
  // If ending is a period immediately following digits with no spaces, only treat it as sentence end if whole token looks like a valid sentence-ending number (e.g. "2,652.40.")
  if (punct === '.' && /\d$/.test(beforePunct)) {
    // It IS a sentence period after a complete number ("...1.0845.") -> allow break after it
    return '.';
  }
  return punct;
}

/**
 * Checks whether a single word contains ONLY internal financial punctuation (dots/commas inside a number,
 * hyphen in ticker or negative sign `-3.4%`, colon in `1:2.5` or `R:R`) and therefore MUST NOT trigger a mid-phrase break.
 */
export function hasSentenceOrClauseBreakAtEnd(token: string): boolean {
  const clean = String(token || '').trim();
  if (!clean) return false;
  // Never treat standalone negative sign or dash-range inside numbers like "2,640-2,650" as sentence break unless trailing
  const punct = getTrailingClausePunctuation(clean);
  if (punct.length > 0) return true;
  // Standalone em-dash / en-dash / hyphen surrounded by spaces
  if (/^[-–—]$/.test(clean)) return true;
  return false;
}

/**
 * Cleans punctuation prefixes/suffixes on a segmented subtitle chunk WITHOUT stripping leading `+`/`-` signs
 * in front of numbers (`-3.42%`, `+2.5%`) or `$` signs (`$67,450.25`).
 */
export function cleanSegmentedSubtitleChunk(rawChunk: string): string {
  let out = String(rawChunk || '').trim();
  // Strip leading non-numeric punctuation (keep `-` or `+` when immediately followed by a digit or `$`)
  out = out.replace(/^[\s,.\?!;:\u2026\u2014]+/, '');
  if (/^[-–]+(?![\d$])/.test(out)) {
    out = out.replace(/^[-–\s]+/, '');
  }
  // Strip trailing period, comma, colon, semicolon, dash (keep ?, !, …, %)
  out = out.replace(/[\s,.\-;:]+$/g, '').trim();
  return out;
}

/**
 * Estimates spoken syllable count for a single token so voiceover timing & word-highlight sync stay tight
 * even on long financial figures like "$67,450.25", "1.0845", "+3.42%", or "XAU/USD".
 */
export function estimateFinancialTokenSyllables(rawToken: string): number {
  const token = String(rawToken || '').trim();
  if (!token) return 0;

  // Forex / Crypto slash pair e.g. XAU/USD, BTC/USDT, 13/100
  if (/^[A-Za-z]{2,6}\/[A-Za-z]{2,6}$/.test(token)) {
    return 4.5;
  }

  // Ratio like 13/100 or 1:2.5
  if (/^\d+\/\d+$/.test(token)) {
    return 4.0;
  }

  // Numeric token (prices, Forex 4-5 decimals, percentages, pips)
  if (/^[+-]?\$?\d[\d.,:]*%?$/.test(token)) {
    const hasPercent = token.includes('%');
    const hasCurrency = token.includes('$');
    const hasSign = token.startsWith('+') || token.startsWith('-');
    const parts = token.replace(/[+\-$%]/g, '').split(/[.:]/);
    const intDigits = (parts[0] || '').replace(/[^\d]/g, '');
    const decDigits = (parts[1] || '').replace(/[^\d]/g, '');

    let syllables = 0;
    if (intDigits.length <= 2) {
      syllables += Math.max(1, intDigits.length === 2 ? 2 : 1);
    } else if (intDigits.length === 3) {
      syllables += 3.2;
    } else if (intDigits.length <= 5) {
      // e.g. 2,652 or 67,450 ("sáu mươi bảy ngàn bốn trăm năm mươi")
      syllables += intDigits.length * 1.45;
    } else {
      syllables += Math.min(11, intDigits.length * 1.3);
    }

    if (decDigits.length > 0) {
      // "phẩy ..." + each fractional digit or two-digit pair
      syllables += 1 + Math.min(5, decDigits.length * 0.95);
    }

    if (hasPercent) syllables += 2.2; // "phần trăm" / "percent"
    if (hasCurrency) syllables += 1.2; // "đô" / "dollars"
    if (hasSign) syllables += 1.0; // "âm" / "cộng"
    return Math.max(1.5, Math.min(14, syllables));
  }

  // Cashtag like $BTC, $ETH
  if (/^\$[A-Za-z]{2,8}$/.test(token)) {
    return 2.5;
  }

  return 1;
}

/**
 * Estimates total spoken weight of a subtitle string with number-aware syllable weighting.
 */
export function estimateFinancialSpeechWeight(text: string): {
  weightedSyllables: number;
  speakingWeight: number;
} {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return { weightedSyllables: 0, speakingWeight: 0 };
  const weightedSyllables = words.reduce((sum, w) => sum + estimateFinancialTokenSyllables(w), 0);
  const effectiveChars = words.reduce((sum, w) => {
    // Numeric tokens contribute less raw-char weight on top of their syllable expansion to avoid double-counting
    if (/^[+-]?\$?\d[\d.,:]*%?$/.test(w)) return sum + 4;
    return sum + w.length;
  }, 0);
  const speakingWeight = weightedSyllables * 0.32 + effectiveChars * 0.04;
  return { weightedSyllables, speakingWeight };
}

const UNAMBIGUOUS_UPPER_FINANCIAL_TOKENS = new Set([
  'BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'DOGE', 'TON', 'SUI', 'AVAX',
  'LINK', 'DOT', 'NEAR', 'LTC', 'BCH', 'ARB', 'OP', 'APT', 'TIA', 'INJ',
  'SEI', 'TRX', 'PEPE', 'SHIB', 'WIF', 'UNI', 'AAVE', 'MKR', 'ORDI', 'FET',
  'USDT', 'USDC', 'FDUSD', 'DAI', 'WBTC', 'STETH',
  'XAU', 'XAG', 'DXY', 'US30', 'US100', 'NAS100', 'SPX', 'SPX500', 'UK100', 'GER40',
  'MT4', 'MT5', 'M1', 'M5', 'M15', 'M30', 'H1', 'H2', 'H4', 'H6', 'H12', 'D1', 'W1', 'MN',
  'RSI', 'MACD', 'EMA', 'SMA', 'WMA', 'ATR', 'VWAP', 'ADX', 'OBV',
  'FVG', 'BOS', 'CHOCH', 'ICT', 'SMC', 'R:R',
  'CPI', 'PPI', 'PCE', 'NFP', 'FOMC', 'FED', 'GDP', 'ETF', 'ATH', 'ATL',
  'TVL', 'FDV', 'MCAP', 'SOPR', 'MVRV', 'DCA', 'NFA', 'DYOR',
]);

/**
 * Normalizes Crypto & Forex tickers, pairs, timeframes, and financial spacing without altering numeric precision.
 */
export function normalizeCryptoForexSubtitleText(
  text: string,
  cryptoMeta?: CryptoAnalysisMetadata | null
): string {
  if (!text) return '';
  let out = String(text).normalize('NFC').replace(/\s+/g, ' ').trim();

  // Fix broken spaces inside slash pairs ("XAU / USD" -> "XAU/USD") and ratios ("13 / 100" -> "13/100")
  out = out.replace(SLASH_PAIR_CANONICAL_REGEX, (_, base: string, quote: string) => {
    return `${base.toUpperCase()}/${quote.toUpperCase()}`;
  });
  out = out.replace(/\b(\d{1,3})\s*\/\s*(\d{1,4})\b/g, '$1/$2');

  // Fix R:R spacing artifacts ("R: R" or "r:r" -> "R:R")
  out = out.replace(/\br\s*:\s*r\b/gi, 'R:R');

  // Fix stray spaces between currency sign and digit ("$ 67,450" -> "$67,450", "+ $67" -> "+$67")
  out = out.replace(/([+-]?)\$\s+(\d)/g, '$1$$$2');
  // Fix stray space before percentage ("3.42 %" -> "3.42%")
  out = out.replace(/(\d)\s+%/g, '$1%');
  // Fix stray space after unary +/- before percentage or currency values ("+ 3.42%" -> "+3.42%", "- 1.85%" -> "-1.85%")
  out = out.replace(/(^|[\s([,:])([+-])\s+(\$?\d+(?:[.,]\d+)*%|\$\d+(?:[.,]\d+)*)/g, '$1$2$3');
  // Fix stray spaces inside numeric decimals caused by punctuation spacing rules ("1. 0845" -> "1.0845", "2, 652.40" -> "2,652.40")
  out = out.replace(/(\d)([.,])\s+(\d{2,4})(?=\b|%)/g, '$1$2$3');

  // Normalize compact pair spellings like "xauusd" -> "XAU/USD" when spoken/typed inline
  out = out.replace(/\b([a-zA-Z]{6,8})\b/g, (word) => {
    const mapped = COMPACT_FX_PAIR_MAP[word.toLowerCase()];
    return mapped || word;
  });

  // Normalize cashtags ($btc -> $BTC) and known crypto/forex/indicator tokens
  out = out.replace(/\$[A-Za-z][A-Za-z0-9]{1,9}\b/g, (tag) => tag.toUpperCase());

  const tickerSetFromMeta = new Set(
    (cryptoMeta?.assetTickers || []).map((t) => t.replace(/^\$/, '').toUpperCase()).filter(Boolean)
  );
  const hasCryptoContext = Boolean(cryptoMeta);

  out = out
    .split(/\s+/)
    .map((token) => {
      const m = token.match(/^([^A-Za-z0-9$/:-]*)([A-Za-z0-9/:.-]+)([^A-Za-z0-9%]*)$/);
      if (!m) return token;
      const [, lead, core, trail] = m;
      const upper = core.toUpperCase();

      if (UNAMBIGUOUS_UPPER_FINANCIAL_TOKENS.has(upper) || tickerSetFromMeta.has(upper)) {
        return `${lead}${upper}${trail}`;
      }
      if (hasCryptoContext && KNOWN_INDEX_TIMEFRAME_TOKENS.has(upper) && core.length >= 2) {
        return `${lead}${upper}${trail}`;
      }
      if (KNOWN_FX_COMMODITY_CODES.has(upper) && core === core.toUpperCase()) {
        return `${lead}${upper}${trail}`;
      }
      if (KNOWN_CRYPTO_TICKERS.has(upper)) {
        return `${lead}${upper}${trail}`;
      }
      // Indicator + period (e.g. ema200 -> EMA200, rsi14 -> RSI14)
      if (/^(ema|sma|wma|rsi|ma|bb|atr)\d{1,3}$/i.test(core)) {
        return `${lead}${upper}${trail}`;
      }
      return token;
    })
    .join(' ');

  return out.trim();
}

/**
 * Extracts normalized numeric tokens from text (prices, percentages, Forex decimals, counts).
 */
export function extractNumericLiterals(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/[+-]?\$?\d+(?:[.,]\d+)*%?/g) || [];
  return matches.map((m) => m.trim()).filter(Boolean);
}

function normalizeNumberForComparison(raw: string): {
  numericVal: number | null;
  cleanDigits: string;
  hasPercent: boolean;
  decimalPlaces: number;
} {
  const hasPercent = raw.includes('%');
  const stripped = raw.replace(/[+\-$%\s]/g, '');
  // Determine decimal format carefully:
  // "67,450.25" -> 67450.25 (2 decimals)
  // "1.0845" -> 1.0845 (4 decimals)
  // "2,652.40" -> 2652.40 (2 decimals)
  // "67,450" -> 67450 (0 decimals if 3 digits after comma and no dot)
  let normalizedFloatStr = stripped;
  let decimalPlaces = 0;

  if (stripped.includes(',') && stripped.includes('.')) {
    // US/TradingView format: 67,450.25
    normalizedFloatStr = stripped.replace(/,/g, '');
    decimalPlaces = (normalizedFloatStr.split('.')[1] || '').length;
  } else if (stripped.includes('.')) {
    const parts = stripped.split('.');
    if (parts.length === 2) {
      normalizedFloatStr = stripped;
      decimalPlaces = parts[1].length;
    } else {
      // Multi-dot thousand separators e.g. 67.450.000
      normalizedFloatStr = stripped.replace(/\./g, '');
    }
  } else if (stripped.includes(',')) {
    const parts = stripped.split(',');
    if (parts.length === 2 && parts[1].length !== 3) {
      // European decimal comma e.g. 3,42%
      normalizedFloatStr = `${parts[0]}.${parts[1]}`;
      decimalPlaces = parts[1].length;
    } else {
      // Thousands comma e.g. 67,450
      normalizedFloatStr = stripped.replace(/,/g, '');
    }
  }

  const parsed = Number(normalizedFloatStr);
  return {
    numericVal: Number.isFinite(parsed) ? parsed : null,
    cleanDigits: normalizedFloatStr,
    hasPercent,
    decimalPlaces,
  };
}

interface GroundTruthMetricEntry {
  rawToken: string;
  parsedVal: number;
  hasPercent: boolean;
  decimalPlaces: number;
  label: string;
}

function collectGroundTruthMetrics(crypto?: CryptoAnalysisMetadata | null): GroundTruthMetricEntry[] {
  if (!crypto) return [];
  const rawSources: Array<{ text: string; label: string }> = [];

  for (const lvl of crypto.observedPriceLevels || []) {
    if (lvl.value) {
      rawSources.push({
        text: `${lvl.value} ${lvl.context || ''}`,
        label: `${lvl.asset || 'Chart'} · ${lvl.metricLabel || 'Mức quan sát'}`,
      });
    }
  }
  if (crypto.keyLevelsSummary?.support) {
    rawSources.push({ text: crypto.keyLevelsSummary.support, label: 'Hỗ trợ (Support)' });
  }
  if (crypto.keyLevelsSummary?.resistance) {
    rawSources.push({ text: crypto.keyLevelsSummary.resistance, label: 'Kháng cự (Resistance)' });
  }
  if (crypto.keyLevelsSummary?.volatilityRange) {
    rawSources.push({ text: crypto.keyLevelsSummary.volatilityRange, label: 'Biên độ dao động' });
  }
  for (const ind of crypto.keyIndicators || []) {
    rawSources.push({ text: ind, label: 'Chỉ báo kỹ thuật' });
  }
  for (const sc of crypto.tradingScenarios || []) {
    rawSources.push({ text: sc, label: 'Kịch bản giao dịch' });
  }
  if (crypto.timeframe) {
    rawSources.push({ text: crypto.timeframe, label: 'Khung thời gian' });
  }

  const seen = new Set<string>();
  const entries: GroundTruthMetricEntry[] = [];
  for (const src of rawSources) {
    const nums = extractNumericLiterals(src.text);
    for (const num of nums) {
      const info = normalizeNumberForComparison(num);
      if (info.numericVal === null) continue;
      const key = `${info.numericVal}|${info.hasPercent}|${num}`;
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({
        rawToken: num,
        parsedVal: info.numericVal,
        hasPercent: info.hasPercent,
        decimalPlaces: info.decimalPlaces,
        label: src.label,
      });
    }
  }
  return entries;
}

// Common benign numbers in Crypto/Forex commentary (timeframes, standard EMA/RSI constants, step numbers, 24/7)
const BENIGN_MARKET_CONSTANTS = new Set([
  1, 2, 3, 4, 5, 6, 7, 9, 10, 12, 14, 15, 20, 21, 24, 26, 30, 50, 70, 80, 100, 200,
]);

/**
 * Heals unambiguous formatting / precision drift on Crypto & Forex subtitles using observed chart telemetry:
 * - Preserves sign, currency $, %
 * - Restores canonical ticker/pair uppercase (xau/usd -> XAU/USD, $btc -> $BTC)
 * - Restores exact chart decimal precision when an AI truncated trailing zeros (e.g. "2652.4" -> "2,652.40")
 */
export function autoHealCryptoSubtitles<T extends { text: string; start: number; end: number; translation?: string }>(
  segments: T[],
  crypto?: CryptoAnalysisMetadata | null
): {
  healedSegments: T[];
  fixes: AutoFixRecord[];
} {
  if (!segments || segments.length === 0) {
    return { healedSegments: [], fixes: [] };
  }

  const truthEntries = collectGroundTruthMetrics(crypto);
  const fixes: AutoFixRecord[] = [];

  const healedSegments = segments.map((seg, idx) => {
    const rawText = String(seg.text || '');
    let nextText = normalizeCryptoForexSubtitleText(rawText, crypto);

    // Align numeric literal formatting / trailing-zero precision with exact chart telemetry if unambiguous match
    if (truthEntries.length > 0) {
      nextText = nextText.replace(/[+-]?\$?\d+(?:[.,]\d+)*%?/g, (matchedToken) => {
        const parsed = normalizeNumberForComparison(matchedToken);
        if (parsed.numericVal === null) return matchedToken;

        const exactTruth = truthEntries.find(
          (gt) =>
            gt.hasPercent === parsed.hasPercent &&
            Math.abs(gt.parsedVal - parsed.numericVal!) < 1e-6
        );
        if (!exactTruth) return matchedToken;

        // Only replace when exact numerical value equals chart ground truth, and chart form has stricter decimal/separator precision
        const signPrefix = matchedToken.startsWith('+') ? '+' : matchedToken.startsWith('-') ? '-' : '';
        const truthWithoutSign = exactTruth.rawToken.replace(/^[+-]/, '');
        const candidate = `${signPrefix}${truthWithoutSign}`;
        // Preserve '$' if subtitle had it or chart truth had it
        if (
          exactTruth.decimalPlaces > parsed.decimalPlaces ||
          (exactTruth.rawToken.includes(',') && !matchedToken.includes(',') && Math.abs(parsed.numericVal) >= 1000)
        ) {
          return candidate;
        }
        return matchedToken;
      });
    }

    let nextTranslation = seg.translation;
    if (nextTranslation && nextTranslation.trim()) {
      nextTranslation = normalizeCryptoForexSubtitleText(cleanEnglishSubtitleText(nextTranslation), crypto);
    }

    if (nextText !== rawText) {
      fixes.push({
        segmentIndex: idx,
        before: rawText,
        after: nextText,
        reason: 'Chuẩn hóa mã cặp tiền, ký hiệu %/$ và độ chính xác thập phân theo biểu đồ',
      });
    }

    return {
      ...seg,
      text: nextText,
      ...(nextTranslation !== undefined ? { translation: nextTranslation } : {}),
    };
  });

  return { healedSegments, fixes };
}

/**
 * Audits Crypto & Forex subtitle segments against observed chart metrics & bilingual translation parity.
 */
export function auditCryptoSubtitlePrecision(
  segments: Array<{ text: string; start: number; end: number; translation?: string }>,
  crypto?: CryptoAnalysisMetadata | null
): CryptoSubtitlePrecisionReport {
  const truthEntries = collectGroundTruthMetrics(crypto);
  const warnings: NumericDiscrepancyWarning[] = [];
  const translationMismatches: TranslationNumericMismatch[] = [];
  const autoFixes: AutoFixRecord[] = [];

  let totalNumericTokens = 0;
  let verifiedNumericCount = 0;

  (segments || []).forEach((seg, idx) => {
    const text = String(seg.text || '');
    const normalized = normalizeCryptoForexSubtitleText(text, crypto);
    if (normalized !== text && text.trim()) {
      autoFixes.push({
        segmentIndex: idx,
        before: text,
        after: normalized,
        reason: 'Chuẩn hóa viết hoa cặp tiền/chỉ báo hoặc khoảng trắng số liệu',
      });
    }

    const nums = extractNumericLiterals(text);
    for (const num of nums) {
      const parsed = normalizeNumberForComparison(num);
      if (parsed.numericVal === null) continue;

      // Ignore tiny pure integer constants unless verified directly (e.g. timeframe "4" in H4 or EMA "200")
      const isPlainSmallInt = !num.includes('.') && !num.includes(',') && !num.includes('$') && !num.includes('%') && BENIGN_MARKET_CONSTANTS.has(parsed.numericVal);

      totalNumericTokens++;

      if (truthEntries.length === 0) {
        verifiedNumericCount++;
        continue;
      }

      const exactMatch = truthEntries.find(
        (gt) => gt.hasPercent === parsed.hasPercent && Math.abs(gt.parsedVal - parsed.numericVal!) < 1e-6
      );

      if (exactMatch || isPlainSmallInt) {
        verifiedNumericCount++;
        if (
          exactMatch &&
          (exactMatch.decimalPlaces > parsed.decimalPlaces ||
            (exactMatch.rawToken.includes(',') && !num.includes(',') && Math.abs(parsed.numericVal) >= 1000))
        ) {
          warnings.push({
            segmentIndex: idx,
            segmentText: text,
            foundToken: num,
            suggestedValue: exactMatch.rawToken,
            reason: `Số liệu "${num}" bị rút gọn chữ số thập phân/dấu phẩy so với biểu đồ gốc "${exactMatch.rawToken}" (${exactMatch.label}).`,
            severity: 'info',
          });
        }
      } else {
        // Look for near-miss number (e.g. 2552.40 vs 2652.40 or 1.0854 vs 1.0845)
        const nearMatch = truthEntries.find((gt) => {
          if (gt.hasPercent !== parsed.hasPercent) return false;
          if (gt.parsedVal === 0) return false;
          const relDiff = Math.abs(gt.parsedVal - parsed.numericVal!) / Math.abs(gt.parsedVal);
          return relDiff > 0 && relDiff <= 0.12;
        });

        warnings.push({
          segmentIndex: idx,
          segmentText: text,
          foundToken: num,
          suggestedValue: nearMatch?.rawToken,
          reason: nearMatch
            ? `Số liệu "${num}" lệch nhẹ so với mốc quan sát "${nearMatch.rawToken}" (${nearMatch.label}). Nên kiểm tra lại trước khi xuất.`
            : `Mốc số "${num}" chưa có trong bảng số liệu quan sát trực tiếp từ video (hãy xác minh lại tránh sai lệch dữ liệu).`,
          severity: 'warning',
        });
      }
    }

    // Check bilingual parity when translation exists
    if (seg.translation && seg.translation.trim()) {
      const srcNums = extractNumericLiterals(text).map((n) => normalizeNumberForComparison(n));
      const trNums = extractNumericLiterals(seg.translation).map((n) => normalizeNumberForComparison(n));
      const missing: string[] = [];

      const rawSrcNums = extractNumericLiterals(text);
      srcNums.forEach((sInfo, sIdx) => {
        if (sInfo.numericVal === null) return;
        const foundInTr = trNums.some(
          (tInfo) =>
            tInfo.numericVal !== null &&
            tInfo.hasPercent === sInfo.hasPercent &&
            Math.abs(tInfo.numericVal - sInfo.numericVal!) < 1e-6
        );
        if (!foundInTr) {
          missing.push(rawSrcNums[sIdx]);
        }
      });

      if (missing.length > 0) {
        translationMismatches.push({
          segmentIndex: idx,
          sourceNumbers: rawSrcNums,
          translationNumbers: extractNumericLiterals(seg.translation),
          missingInTranslation: missing,
        });
      }
    }
  });

  if (totalNumericTokens === 0 && truthEntries.length === 0) {
    return {
      score: 100,
      status: 'no_metrics',
      totalNumericTokens: 0,
      verifiedNumericCount: 0,
      groundTruthCount: 0,
      autoFixes,
      warnings,
      translationMismatches,
      summaryVi: 'Chưa phát hiện số liệu giá cụ thể trong phụ đề.',
    };
  }

  const penalty =
    warnings.filter((w) => w.severity === 'warning').length * 14 +
    warnings.filter((w) => w.severity === 'info').length * 4 +
    translationMismatches.length * 10 +
    autoFixes.length * 3;

  const score = Math.max(40, Math.min(100, 100 - penalty));
  const hasHardWarnings = warnings.some((w) => w.severity === 'warning') || translationMismatches.length > 0;
  const status: CryptoSubtitlePrecisionReport['status'] = hasHardWarnings
    ? 'warning'
    : autoFixes.length > 0
      ? 'healed'
      : 'verified';

  let summaryVi = `Khớp chuẩn ${verifiedNumericCount}/${Math.max(totalNumericTokens, verifiedNumericCount)} số liệu & tỷ giá từ biểu đồ.`;
  if (hasHardWarnings) {
    summaryVi = `Phát hiện ${warnings.length + translationMismatches.length} điểm cần đối chiếu số liệu hoặc bản dịch song ngữ.`;
  } else if (autoFixes.length > 0) {
    summaryVi = `Có ${autoFixes.length} chỗ chuẩn hóa định dạng cặp tiền/thập phân sẵn sàng áp dụng 1-chạm.`;
  }

  return {
    score,
    status,
    totalNumericTokens,
    verifiedNumericCount,
    groundTruthCount: truthEntries.length,
    autoFixes,
    warnings,
    translationMismatches,
    summaryVi,
  };
}

/**
 * Splits a subtitle line into semantic visual runs so Crypto & Forex previews & canvas exports
 * can render numbers, gains (+%), losses (-%), and asset pairs cleanly with tabular precision.
 */
export function tokenizeFinancialSubtitleRuns(text: string): FinancialSubtitleRun[] {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  return words.map((word) => {
    const clean = word.replace(/^["'“”‘’(\[]+|["'“”‘’)\],.;:!?…]+$/g, '');
    if (/^\+[$\d][\d.,]*%?$/.test(clean)) {
      return { text: word, kind: 'number_up' };
    }
    if (/^-[$\d][\d.,]*%?$/.test(clean)) {
      return { text: word, kind: 'number_down' };
    }
    if (
      /^\$?\d+(?:[.,:/]\d+)*%?$/.test(clean) ||
      /^\$\d[\d.,]*[KkMmBbTt]?$/.test(clean)
    ) {
      return { text: word, kind: 'number_neutral' };
    }
    if (
      /^\$[A-Za-z][A-Za-z0-9]{1,9}$/.test(clean) ||
      /^[A-Za-z]{2,6}\/[A-Za-z]{2,6}$/.test(clean) ||
      KNOWN_CRYPTO_TICKERS.has(clean.toUpperCase()) ||
      KNOWN_FX_COMMODITY_CODES.has(clean.toUpperCase())
    ) {
      return { text: word, kind: 'ticker' };
    }
    if (
      KNOWN_INDEX_TIMEFRAME_TOKENS.has(clean.toUpperCase()) ||
      /^(EMA|SMA|WMA|RSI|MA|BB|ATR)\d{1,3}$/i.test(clean)
    ) {
      return { text: word, kind: 'indicator' };
    }
    return { text: word, kind: 'text' };
  });
}

export interface SegmentedSubtitleResultItem {
  text: string;
  start: number;
  end: number;
  sentenceIndex: number;
}

function isFinancialMetricWord(token: string): boolean {
  const clean = String(token || '').replace(/[.,?!;:\u2026"'”’)\]]+$/g, '').trim();
  return /^[+-]?\$?\d+(?:[.,:/]\d+)*%?$/.test(clean);
}

function isMetricBinderPrefixWord(token: string): boolean {
  const clean = String(token || '')
    .toLowerCase()
    .replace(/[^a-z0-9/$àáảãạâầấẩẫậăằắẳẵặèéẻẽẹêềếểễệđìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/gi, '');
  if (!clean) return false;
  if (
    KNOWN_CRYPTO_TICKERS.has(clean.toUpperCase()) ||
    KNOWN_FX_COMMODITY_CODES.has(clean.toUpperCase()) ||
    /^[a-z]{2,6}\/[a-z]{2,6}$/i.test(clean)
  ) {
    return true;
  }
  return new Set([
    'rsi', 'ema', 'sma', 'macd', 'atr', 'adx', 'dxy', 'vwap',
    'mốc', 'vùng', 'giá', 'tại', 'quanh', 'tăng', 'giảm', 'đạt', 'gần', 'về', 'lên', 'xuống', 'ở',
    'at', 'near', 'around', 'above', 'below', 'level', 'support', 'resistance', 'target', 'zone',
  ]).has(clean);
}

/**
 * Splits normalized spoken script into crisp, readable, decimal-safe subtitle frames with
 * accurate financial syllable duration weighting.
 */
export function segmentScriptIntoFinancialSubtitles(
  normalizedText: string,
  totalDuration: number = 0,
  options: {
    cryptoMeta?: CryptoAnalysisMetadata | null;
    isCryptoMode?: boolean;
    spellCorrectFn?: (txt: string) => string;
  } = {}
): SegmentedSubtitleResultItem[] {
  const preNormalized = options.isCryptoMode || options.cryptoMeta
    ? normalizeCryptoForexSubtitleText(normalizedText, options.cryptoMeta)
    : String(normalizedText || '').replace(/\s+/g, ' ').trim();

  if (!preNormalized) return [];

  const words = preNormalized.split(/\s+/).filter(Boolean);
  const grouped: Array<{ text: string; sentenceIndex: number }> = [];
  let currentWords: string[] = [];
  let sentenceIndex = 0;

  const conjunctions = new Set(['và', 'nhưng', 'thì', 'để', 'nên', 'mà', 'với', 'vì', 'and', 'but', 'so', 'while']);

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const wordLower = word
      .toLowerCase()
      .replace(/[^a-z0-9àáảãạâầấẩẫậăằắẳẵặèéẻẽẹêềếểễệđìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/gi, '');

    const currentCharLength = currentWords.join(' ').length;
    const prospectiveLength = currentCharLength + (currentCharLength > 0 ? 1 : 0) + word.length;
    const isConjunction = conjunctions.has(wordLower);

    const prevWord = i > 0 ? words[i - 1] : '';
    const hasPrevClauseBreak = i > 0 ? hasSentenceOrClauseBreakAtEnd(prevWord) : false;

    // Keep ticker/indicator/label + numeric value together on the same slide whenever reasonably compact
    const bindingNumberToPrev =
      currentWords.length > 0 &&
      !hasPrevClauseBreak &&
      isFinancialMetricWord(word) &&
      isMetricBinderPrefixWord(prevWord) &&
      currentWords.length <= 5 &&
      prospectiveLength <= 38;

    const maxCharsAllowed = bindingNumberToPrev ? 38 : 32;

    const shouldStartNew =
      !bindingNumberToPrev &&
      (currentWords.length >= 6 ||
        prospectiveLength > maxCharsAllowed ||
        (isConjunction && currentWords.length >= 3) ||
        (currentWords.length > 0 && hasPrevClauseBreak));

    if (shouldStartNew && currentWords.length > 0) {
      grouped.push({
        text: currentWords.join(' '),
        sentenceIndex,
      });
      currentWords = [];
      const trailingPunct = getTrailingClausePunctuation(prevWord);
      if (/[.?!;\u2026]/.test(trailingPunct)) {
        sentenceIndex++;
      }
    }

    currentWords.push(word);
  }

  if (currentWords.length > 0) {
    grouped.push({
      text: currentWords.join(' '),
      sentenceIndex,
    });
  }

  const finalChunks = grouped
    .map((item) => {
      const rawText = item.text;
      let cleanedText = cleanSegmentedSubtitleChunk(rawText);

      if (options.spellCorrectFn) {
        cleanedText = options.spellCorrectFn(cleanedText);
      }
      if (options.isCryptoMode || options.cryptoMeta) {
        cleanedText = normalizeCryptoForexSubtitleText(cleanedText, options.cryptoMeta);
      }

      // Preserve trailing '?' / '!' / '…', strip dangling '.' or ',' safely
      cleanedText = cleanedText.replace(/[.,]+$/g, '').trim();

      if (cleanedText.length > 0) {
        const firstCh = cleanedText.charAt(0);
        // Never alter leading symbol or cashtag prefix; only capitalize plain starting letter
        if (/[a-zà-ỹ]/.test(firstCh) && !/^[a-z]{2,6}\/[a-z]/i.test(cleanedText)) {
          cleanedText = firstCh.toUpperCase() + cleanedText.slice(1);
        }
      }

      const trailingPunct = getTrailingClausePunctuation(rawText);
      let pauseDuration = 0.0;
      if (/^[,;:\-\u2014]$/.test(trailingPunct)) {
        pauseDuration = 0.22;
      } else if (/^([.?!]+|\u2026)$/.test(trailingPunct)) {
        pauseDuration = 0.45;
      }

      const { speakingWeight } = estimateFinancialSpeechWeight(cleanedText);

      return {
        text: cleanedText,
        sentenceIndex: item.sentenceIndex,
        speakingWeight,
        pauseDuration,
      };
    })
    .filter((item) => item.text.length > 0);

  const totalSpeakingWeight = finalChunks.reduce((sum, item) => sum + item.speakingWeight, 0);
  const totalPauseDuration = finalChunks.reduce((sum, item) => sum + item.pauseDuration, 0);
  const totalCombinedWeight = totalSpeakingWeight + totalPauseDuration;

  if (totalCombinedWeight === 0) return [];

  const fallbackDuration = Math.max(3.0, Number((totalSpeakingWeight * 1.05 + totalPauseDuration).toFixed(2)));
  const duration = totalDuration && totalDuration > 0 && isFinite(totalDuration) ? totalDuration : fallbackDuration;
  const scale = duration / totalCombinedWeight;

  let currentStart = 0;
  const segments: SegmentedSubtitleResultItem[] = [];

  finalChunks.forEach((item, idx) => {
    const speechDuration = item.speakingWeight * scale;
    const pauseDurationScaled = item.pauseDuration * scale;
    const isLast = idx === finalChunks.length - 1;

    const segmentEnd = isLast
      ? duration
      : Number((currentStart + speechDuration + pauseDurationScaled * 0.35).toFixed(3));

    segments.push({
      text: item.text,
      start: Number(currentStart.toFixed(3)),
      end: Math.max(Number(currentStart.toFixed(3)) + 0.3, segmentEnd),
      sentenceIndex: item.sentenceIndex,
    });
    currentStart = Number((currentStart + speechDuration + pauseDurationScaled).toFixed(3));
  });

  return segments;
}

