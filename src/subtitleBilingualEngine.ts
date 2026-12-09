export interface BilingualSubtitleInputSegment {
  start: number;
  end: number;
  text: string;
  translation?: string;
}

export type SubtitleLanguageDisplayMode =
  | 'bilingual_vi_en'
  | 'english_primary'
  | 'english_only'
  | 'vietnamese_only';

const PRESERVE_UPPER_TOKENS = new Set([
  'BTC',
  'ETH',
  'SOL',
  'BNB',
  'XRP',
  'ADA',
  'DOGE',
  'TON',
  'SUI',
  'AVAX',
  'LINK',
  'DOT',
  'NEAR',
  'LTC',
  'BCH',
  'ARB',
  'OP',
  'APT',
  'TIA',
  'INJ',
  'SEI',
  'TRX',
  'PEPE',
  'SHIB',
  'WIF',
  'UNI',
  'AAVE',
  'MKR',
  'USDT',
  'USDC',
  'FDUSD',
  'DAI',
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'CHF',
  'AUD',
  'NZD',
  'CAD',
  'CNH',
  'HKD',
  'SGD',
  'KRW',
  'VND',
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
  'MT4',
  'MT5',
  'M1',
  'M5',
  'M15',
  'M30',
  'H1',
  'H2',
  'H4',
  'H6',
  'H12',
  'D1',
  'W1',
  'MN',
  'AI',
  '4K',
  '8K',
  'HD',
  'FHD',
  'FPS',
  'Hz',
  'HZ',
  'UV',
  'SPF',
  'PA',
  'LED',
  'OLED',
  'AMOLED',
  'LTPO',
  'USB',
  'RAM',
  'SSD',
  'CPU',
  'GPU',
  'NFA',
  'DYOR',
  'RSI',
  'MACD',
  'EMA',
  'SMA',
  'WMA',
  'ATR',
  'VWAP',
  'ADX',
  'OBV',
  'FVG',
  'OB',
  'BOS',
  'CHOCH',
  'SL',
  'TP',
  'RR',
  'GDP',
  'CPI',
  'PPI',
  'PCE',
  'NFP',
  'FOMC',
  'FED',
  'ETF',
  'ROI',
  'ATH',
  'ATL',
  'OI',
  'TVL',
  'FDV',
  'MCAP',
  'SOPR',
  'MVRV',
  'DCA',
  'CTA',
  'VIP',
  'PRO',
  'MAX',
  'ULTRA',
  'ATGT',
  'CSGT',
  'GPS',
  'ABS',
  'CBS',
]);

const BRAND_CASING_MAP: Record<string, string> = {
  tiktok: 'TikTok',
  youtube: 'YouTube',
  reels: 'Reels',
  shorts: 'Shorts',
  capcut: 'CapCut',
  binance: 'Binance',
  tradingview: 'TradingView',
  coinglass: 'CoinGlass',
  coinmarketcap: 'CoinMarketCap',
  coingecko: 'CoinGecko',
  metatrader: 'MetaTrader',
  coinbase: 'Coinbase',
  bybit: 'Bybit',
  okx: 'OKX',
  bitget: 'Bitget',
  iphone: 'iPhone',
  ipad: 'iPad',
  airpods: 'AirPods',
  macbook: 'MacBook',
  android: 'Android',
  samsung: 'Samsung',
  xiaomi: 'Xiaomi',
  sony: 'Sony',
  apple: 'Apple',
  saigon: 'Saigon',
  vietnam: 'Vietnam',
};

export function normalizeSubtitleLookupKey(text: string): string {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.!?,;:…"'`“”‘’]+$/g, '')
    .trim();
}

export function cleanEnglishSubtitleText(raw: string): string {
  let cleaned = String(raw || '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*(?:music|laughter|applause|sfx|note|sound)[^)]*\)/gi, ' ')
    .replace(/^\s*(?:KOL|MC|Host|Speaker|VO|Narrator)\s*:\s*/i, '')
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
    .replace(/\*\*|__|`/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  // Normalize ALL CAPS shouty outputs cleanly into editorial Sentence Case while preserving acronyms, pairs & tickers
  const letterChars = cleaned.replace(/[^A-Za-z]/g, '');
  const upperChars = cleaned.replace(/[^A-Z]/g, '');
  const isAllCaps = letterChars.length >= 6 && upperChars.length / letterChars.length > 0.85;

  if (isAllCaps) {
    cleaned = cleaned.toLowerCase();
  }

  const words = cleaned.split(/\s+/);
  const formattedWords = words.map((token, idx) => {
    // Preserve signed/decimal/percent financial numbers verbatim (e.g. +3.42%, -1.85%, $67,450.25, 1.0845)
    if (/^[+-]?\$?\d+(?:[.,:/]\d+)*%?[,!?;.]?$/.test(token)) {
      return token;
    }

    // Handle slash currency/crypto pairs like XAU/USD, EUR/USD, BTC/USDT cleanly
    const slashPairMatch = token.match(/^([^A-Za-z0-9]*)([A-Za-z0-9]{2,6})\/([A-Za-z0-9]{2,6})([^A-Za-z0-9%]*)$/);
    if (slashPairMatch) {
      const [, lead, left, right, trail] = slashPairMatch;
      const lUp = left.toUpperCase();
      const rUp = right.toUpperCase();
      if (PRESERVE_UPPER_TOKENS.has(lUp) || PRESERVE_UPPER_TOKENS.has(rUp)) {
        return `${lead}${lUp}/${rUp}${trail}`;
      }
    }

    // Handle Risk:Reward notation (R:R)
    if (/^r:r[,!?;.]?$/i.test(token)) {
      return token.replace(/r:r/i, 'R:R');
    }

    const match = token.match(/^([^A-Za-z0-9$+-]*)([A-Za-z0-9$]+)([^A-Za-z0-9%]*)$/);
    if (!match) return token;
    const [, lead, core, trail] = match;
    const upperCore = core.toUpperCase();
    const lowerCore = core.toLowerCase();

    if (core.startsWith('$') && /^\$[A-Za-z][A-Za-z0-9]{1,9}$/.test(core)) {
      return `${lead}${core.toUpperCase()}${trail}`;
    }
    if (PRESERVE_UPPER_TOKENS.has(upperCore) || /^(EMA|SMA|WMA|RSI|MA|BB|ATR)\d{1,3}$/i.test(core)) {
      return `${lead}${upperCore === 'HZ' ? 'Hz' : upperCore}${trail}`;
    }
    if (BRAND_CASING_MAP[lowerCore]) {
      return `${lead}${BRAND_CASING_MAP[lowerCore]}${trail}`;
    }
    if (idx === 0) {
      return `${lead}${core.charAt(0).toUpperCase()}${core.slice(1)}${trail}`;
    }
    if (core === 'i' || core === "i'm" || core === "i've" || core === "i'll") {
      return `${lead}I${core.slice(1)}${trail}`;
    }
    return `${lead}${core}${trail}`;
  });

  cleaned = formattedWords.join(' ').trim();
  // Remove stray trailing period on short 1-clause captions without stripping digits
  if (cleaned.length <= 42 && /[^.]{3}\.$/.test(cleaned) && !/\.\.\.$/.test(cleaned)) {
    cleaned = cleaned.slice(0, -1);
  }
  return cleaned;
}

export function lookupSubtitleTranslation(
  segmentText: string,
  translationsMap: Record<string, string> | undefined,
  explicitFallback?: string
): string {
  const cleanFallback = cleanEnglishSubtitleText(explicitFallback || '');
  if (!translationsMap) return cleanFallback;

  const rawHit = translationsMap[segmentText];
  if (rawHit && rawHit.trim()) {
    return cleanEnglishSubtitleText(rawHit);
  }

  const targetNorm = normalizeSubtitleLookupKey(segmentText);
  if (!targetNorm) return cleanFallback;

  for (const [k, v] of Object.entries(translationsMap)) {
    if (v && v.trim() && normalizeSubtitleLookupKey(k) === targetNorm) {
      return cleanEnglishSubtitleText(v);
    }
  }

  return cleanFallback;
}

export interface BilingualSegmentDisplay {
  primaryText: string;
  secondaryText: string;
  primaryIsEnglish: boolean;
}

export function resolveBilingualSegmentDisplay(params: {
  segmentText: string;
  translationText?: string;
  displayMode: SubtitleLanguageDisplayMode;
  reviewLanguage: 'vi' | 'en';
  bilingualEnabled: boolean;
}): BilingualSegmentDisplay {
  const { segmentText, translationText = '', displayMode, reviewLanguage, bilingualEnabled } = params;
  const orig = String(segmentText || '').trim();
  const trans = cleanEnglishSubtitleText(translationText);

  // If the primary review script is already authored in English
  if (reviewLanguage === 'en') {
    if (displayMode === 'english_only' || !bilingualEnabled) {
      return { primaryText: orig, secondaryText: '', primaryIsEnglish: true };
    }
    return {
      primaryText: orig,
      secondaryText: trans,
      primaryIsEnglish: true,
    };
  }

  // Primary script is Vietnamese
  if (displayMode === 'vietnamese_only' || !bilingualEnabled) {
    return { primaryText: orig, secondaryText: '', primaryIsEnglish: false };
  }

  if (displayMode === 'english_only') {
    return {
      primaryText: trans || orig,
      secondaryText: '',
      primaryIsEnglish: Boolean(trans),
    };
  }

  if (displayMode === 'english_primary') {
    if (trans) {
      return {
        primaryText: trans,
        secondaryText: orig,
        primaryIsEnglish: true,
      };
    }
    return { primaryText: orig, secondaryText: '', primaryIsEnglish: false };
  }

  // Default: 'bilingual_vi_en' — Vietnamese main track + English secondary track beneath
  return {
    primaryText: orig,
    secondaryText: trans,
    primaryIsEnglish: false,
  };
}

/**
 * Wraps caption text into visually balanced lines, avoiding awkward 1-word orphan last lines.
 */
export function wrapBalancedSubtitleLines(
  text: string,
  measureWidth: (candidate: string) => number,
  maxWidth: number
): string[] {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  if (!clean) return [];
  if (measureWidth(clean) <= maxWidth) return [clean];

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const test = current ? `${current} ${words[i]}` : words[i];
    if (measureWidth(test) > maxWidth && current) {
      lines.push(current);
      current = words[i];
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  // Rebalance if the final line is a short single orphan word that fits well with previous line's last word
  if (lines.length >= 2) {
    const lastLine = lines[lines.length - 1];
    const prevLineWords = lines[lines.length - 2].split(' ');
    if (lastLine.split(' ').length === 1 && prevLineWords.length >= 3) {
      const movedWord = prevLineWords.pop()!;
      const nextLast = `${movedWord} ${lastLine}`;
      const nextPrev = prevLineWords.join(' ');
      if (measureWidth(nextLast) <= maxWidth * 1.04) {
        lines[lines.length - 2] = nextPrev;
        lines[lines.length - 1] = nextLast;
      }
    }
  }

  return lines;
}

/**
 * Automatically lifts subtitles slightly higher on 9:16 video canvas when dual-language captions are shown,
 * preventing bottom English lines from entering TikTok/Reels description overlay zones (~bottom 18%).
 */
export function computeBilingualCanvasAnchorY(
  canvasHeight: number,
  mainLineCount: number,
  secondaryLineCount: number
): number {
  if (secondaryLineCount <= 0) {
    return Math.round(canvasHeight * 0.76);
  }
  if (mainLineCount >= 2 || secondaryLineCount >= 2) {
    return Math.round(canvasHeight * 0.695);
  }
  return Math.round(canvasHeight * 0.725);
}

function formatSrtTimestamp(secRaw: number): string {
  const clamped = Math.max(0, secRaw);
  const hours = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = Math.floor(clamped % 60);
  const ms = Math.round((clamped - Math.floor(clamped)) * 1000);
  const safeMs = ms >= 1000 ? 999 : ms;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(safeMs).padStart(3, '0')}`;
}

export function buildSrtSubtitleTrack(
  segments: BilingualSubtitleInputSegment[],
  options: {
    track?: 'english_only' | 'bilingual' | 'primary_only';
    offsetSec?: number;
    reviewLanguage?: 'vi' | 'en';
    translationsMap?: Record<string, string>;
  } = {}
): string {
  const {
    track = 'bilingual',
    offsetSec = 0,
    reviewLanguage = 'vi',
    translationsMap,
  } = options;

  const blocks: string[] = [];
  let index = 1;

  for (const seg of segments) {
    const startSec = Math.max(0, Number(seg.start || 0) + offsetSec);
    const endSec = Math.max(startSec + 0.2, Number(seg.end || startSec + 1) + offsetSec);
    const orig = String(seg.text || '').trim();
    const trans = lookupSubtitleTranslation(orig, translationsMap, seg.translation);

    let body = orig;
    if (track === 'english_only') {
      body = reviewLanguage === 'en' ? orig : (trans || orig);
    } else if (track === 'bilingual' && trans) {
      body = `${orig}\n${trans}`;
    }

    if (!body.trim()) continue;

    blocks.push(
      `${index}\n${formatSrtTimestamp(startSec)} --> ${formatSrtTimestamp(endSec)}\n${body.trim()}`
    );
    index += 1;
  }

  return blocks.join('\n\n') + (blocks.length ? '\n' : '');
}
