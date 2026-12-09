import assert from 'node:assert/strict';
import { correctVietnameseSpelling, auditAndFixSubtitlesSpelling, wrapSubtitleIntoLines } from '../src/utils';
import {
  cleanEnglishSubtitleText,
  lookupSubtitleTranslation,
  resolveBilingualSegmentDisplay,
  wrapBalancedSubtitleLines,
  computeBilingualCanvasAnchorY,
  buildSrtSubtitleTrack,
} from '../src/subtitleBilingualEngine';
import {
  segmentScriptIntoFinancialSubtitles,
  protectFinancialTokens,
  restoreFinancialTokens,
  normalizeCryptoForexSubtitleText,
  autoHealCryptoSubtitles,
  auditCryptoSubtitlePrecision,
  tokenizeFinancialSubtitleRuns,
  estimateFinancialTokenSyllables,
} from '../src/cryptoSubtitleEngine';
import { adaptVietnameseTextForSaigonSpeech } from '../src/saigonVoicePolicy';
import type { CryptoAnalysisMetadata } from '../src/types';

export function runSubtitleTests() {
  console.log('🧪 [TEST SUITE 3] Vietnamese Subtitle Engine & Dialect-Neutral Spelling Tests...');

  // 1A. Default mode MUST preserve Northern/Central words while fixing real spelling errors
  const testNeutral = correctVietnameseSpelling("Nhé cả nhà, các bạn hãy xem thử sản phẫm xịn xò này nhé.");
  assert.ok(testNeutral.correctedText.includes("Nhé cả nhà"), "Default spelling check must NOT overwrite 'Nhé cả nhà' to Southern dialect");
  assert.ok(testNeutral.correctedText.includes("xem thử"), "Default spelling check must preserve 'xem thử'");
  assert.ok(testNeutral.correctedText.includes("sản phẩm"), "Must fix real typo 'sản phẫm' -> 'sản phẩm'");
  assert.ok(testNeutral.correctedText.includes("xịn sò"), "Must fix real typo 'xịn xò' -> 'xịn sò'");

  // 1B. Explicit Southern dialect adaptation mode (adaptSouthernDialect: true)
  const testSouth = correctVietnameseSpelling("Nhé cả nhà, các bạn hãy xem thử sản phẫm này thế này nhé.", { adaptSouthernDialect: true });
  assert.ok(testSouth.correctedText.toLowerCase().includes("nha cả nhà"), "With adaptSouthernDialect=true, should convert 'nhé cả nhà' to 'nha cả nhà'");
  assert.ok(testSouth.correctedText.includes("coi thử"), "With adaptSouthernDialect=true, should convert 'xem thử' to 'coi thử'");
  assert.ok(testSouth.correctedText.includes("như vầy nha"), "With adaptSouthernDialect=true, should convert 'thế này nhé' to 'như vầy nha'");

  // 2. Test Cooking & Crispy terminology (orthography works regardless of dialect)
  const test2 = correctVietnameseSpelling("Bánh chuối chiên zòn rụm, vàng dòn thơm phứt, đun lửa liu r.u");
  assert.ok(test2.correctedText.includes("chiên giòn"), "Should convert 'chiên zòn' to 'chiên giòn'");
  assert.ok(test2.correctedText.includes("giòn rụm"), "Should convert 'zòn rụm' to 'giòn rụm'");
  assert.ok(test2.correctedText.includes("vàng giòn"), "Should convert 'vàng dòn' to 'vàng giòn'");
  assert.ok(test2.correctedText.includes("thơm phức"), "Should convert 'thơm phứt' to 'thơm phức'");
  assert.ok(test2.correctedText.includes("liu riu"), "Should convert 'liu r.u' to 'liu riu'");

  // 3. Test OCR artifact & broken syllables
  const test3 = correctVietnameseSpelling("LIU R.U MĐÓM IẾNG CHUỐI NAM", { adaptSouthernDialect: true });
  assert.ok(test3.correctedText.includes("LIU RIU") || test3.correctedText.includes("Liu riu"), "Should fix OCR broken liu r.u");
  assert.ok(test3.correctedText.toLowerCase().includes("chuối xiêm"), "Should convert 'chuối nam' to 'chuối xiêm' when Southern adaptation enabled");

  // 4. Test Subtitle Timing & Array Auditing (Dialect-neutral by default)
  const sampleSubtitles = [
    { start: 0, end: 3.5, text: "sản phẫm này rất xịn xò nhé mọi người." },
    { start: 3.5, end: 6.8, text: "trãi nghiệm chiên zòn thơm phứt." }
  ];

  const auditResult = auditAndFixSubtitlesSpelling(sampleSubtitles);
  assert.equal(auditResult.fixedSubtitles.length, 2, "Must preserve exact count of subtitle frames");
  assert.equal(auditResult.fixedSubtitles[0].start, 0);
  assert.ok(auditResult.fixedSubtitles[0].text.startsWith("Sản phẩm"), "Must correct 'sản phẫm' to 'Sản phẩm' with first char capitalized");
  assert.ok(auditResult.fixedSubtitles[0].text.includes("xịn sò"), "Must correct 'xịn xò' to 'xịn sò'");
  assert.ok(auditResult.fixedSubtitles[0].text.includes("nhé mọi người"), "Must preserve original dialect 'nhé mọi người' by default");
  assert.ok(auditResult.fixedSubtitles[1].text.startsWith("Trải nghiệm"), "Must correct 'trãi nghiệm' and capitalize first char");

  // 5. Test wrapSubtitleIntoLines
  const longText = "Chiếc nồi chiên không dầu dung tích sáu lít đa năng cho gia đình hiện đại";
  const wrapped = wrapSubtitleIntoLines(longText, 25);
  assert.ok(wrapped.length >= 2, "Long line should be wrapped into multiple lines");
  for (const line of wrapped) {
    assert.ok(line.length <= 32, "Each line must fit within character boundary");
  }

  // 6. English & Bilingual Subtitle Engine tests
  const cleanedEn = cleanEnglishSubtitleText('[Music] MC: "CHECK $BTC HOLDING $USDT ON BINANCE & IPHONE!"');
  assert.ok(!cleanedEn.includes('[Music]'), 'Should strip bracketed stage directions');
  assert.ok(!cleanedEn.includes('MC:'), 'Should strip speaker prefix');
  assert.ok(cleanedEn.includes('$BTC'), 'Should preserve crypto cashtag $BTC');
  assert.ok(cleanedEn.includes('$USDT'), 'Should preserve crypto cashtag $USDT');
  assert.ok(cleanedEn.includes('Binance'), 'Should normalize Binance brand casing');
  assert.ok(cleanedEn.includes('iPhone'), 'Should normalize iPhone brand casing');
  assert.ok(cleanedEn.startsWith('Check '), 'Should normalize shouty ALL CAPS into readable Sentence Case');

  // Normalized lookup catches spelling/punctuation adjustments after translation cache was populated
  const translationsMap = {
    'Chiếc tai nghe chống ồn này pin rất trâu.': 'This noise-canceling headset lasts all day',
  };
  const normHit = lookupSubtitleTranslation('  chiếc tai nghe chống ồn này pin rất trâu! ', translationsMap);
  assert.equal(normHit, 'This noise-canceling headset lasts all day', 'Normalized subtitle lookup must tolerate case and trailing punctuation differences');

  // Display mode resolution
  const biView = resolveBilingualSegmentDisplay({
    segmentText: 'Âm thanh cực kỳ sắc nét',
    translationText: 'Crystal clear sound quality',
    displayMode: 'bilingual_vi_en',
    reviewLanguage: 'vi',
    bilingualEnabled: true,
  });
  assert.equal(biView.primaryText, 'Âm thanh cực kỳ sắc nét');
  assert.equal(biView.secondaryText, 'Crystal clear sound quality');
  assert.equal(biView.primaryIsEnglish, false);

  const enPrimaryView = resolveBilingualSegmentDisplay({
    segmentText: 'Âm thanh cực kỳ sắc nét',
    translationText: 'Crystal clear sound quality',
    displayMode: 'english_primary',
    reviewLanguage: 'vi',
    bilingualEnabled: true,
  });
  assert.equal(enPrimaryView.primaryText, 'Crystal clear sound quality');
  assert.equal(enPrimaryView.secondaryText, 'Âm thanh cực kỳ sắc nét');
  assert.equal(enPrimaryView.primaryIsEnglish, true);

  const enOnlyView = resolveBilingualSegmentDisplay({
    segmentText: 'Âm thanh cực kỳ sắc nét',
    translationText: 'Crystal clear sound quality',
    displayMode: 'english_only',
    reviewLanguage: 'vi',
    bilingualEnabled: true,
  });
  assert.equal(enOnlyView.primaryText, 'Crystal clear sound quality');
  assert.equal(enOnlyView.secondaryText, '');
  assert.equal(enOnlyView.primaryIsEnglish, true);

  // Balanced wrapping must pull previous word instead of leaving a 1-word orphan
  const measureByChars = (s: string) => s.length;
  const balancedLines = wrapBalancedSubtitleLines('Watch how smooth this ceramic glaze feels', measureByChars, 36);
  assert.equal(balancedLines.length, 2);
  assert.ok(balancedLines[1].split(' ').length >= 2, `Last line should avoid single-word orphan, got "${balancedLines[1]}"`);

  // TikTok 9:16 Safe-Zone anchor lifts higher when bilingual track is present
  const singleAnchor = computeBilingualCanvasAnchorY(1920, 1, 0);
  const biAnchor = computeBilingualCanvasAnchorY(1920, 1, 1);
  const multiBiAnchor = computeBilingualCanvasAnchorY(1920, 2, 1);
  assert.ok(biAnchor < singleAnchor, 'Bilingual subtitles must lift higher above TikTok bottom UI zone');
  assert.ok(multiBiAnchor < biAnchor, 'Multi-line bilingual captions must lift even higher');

  // SRT builder supports English-only export with lookup fallback
  const srtEn = buildSrtSubtitleTrack(
    [
      { text: 'Mở hộp tai nghe mới nè', start: 0.5, end: 2.5 },
      { text: 'Chất âm trầm rất êm', start: 2.6, end: 5.0, translation: 'Deep bass feels super smooth' },
    ],
    {
      track: 'english_only',
      reviewLanguage: 'vi',
      translationsMap: { 'Mở hộp tai nghe mới nè': 'Unboxing these brand-new earbuds' },
    }
  );
  assert.ok(srtEn.includes('00:00:00,500 --> 00:00:02,500'), 'Should format SRT timestamp accurately');
  assert.ok(srtEn.includes('Unboxing these brand-new earbuds'), 'Should output English translation from map');
  assert.ok(srtEn.includes('Deep bass feels super smooth'), 'Should output inline segment English fallback');
  assert.ok(!srtEn.includes('Mở hộp tai nghe mới nè'), 'English-only SRT track should omit Vietnamese source text');

  // 7. Crypto & Forex Numeric Precision Subtitle Engine tests
  const cryptoLine =
    'Cặp XAU/USD giữ mốc 2,652.40, EUR/USD quanh 1.0845, $BTC đạt $67,450.25 tăng +3.42% dù hôm qua giảm -1.85%, tỷ lệ R:R 1:2.5 và chỉ số RSI 68.4 trên EMA200 khung H4, điểm 13/100.';
  const protectedState = protectFinancialTokens(cryptoLine);
  assert.ok(!protectedState.maskedText.includes('2,652.40'), 'Protected mask should shield decimals');
  assert.equal(restoreFinancialTokens(protectedState.maskedText, protectedState.tokens), cryptoLine, 'Token protection round-trip must be lossless');

  // Vietnamese spellcheck must NOT corrupt R:R, decimals, slashes, or negative signs
  const spellFixedCrypto = correctVietnameseSpelling(
    'Sản phẫm phân tích XAU/USD 2,652.40, EUR/USD 1.0845, $BTC $67,450.25 (+3.42%), giảm -1.85%, tỷ lệ R:R 1:2.5, EMA200 RSI 68.4, 13/100.'
  );
  assert.ok(spellFixedCrypto.correctedText.includes('Sản phẩm'), 'Spellcheck should still fix Vietnamese typo');
  assert.ok(spellFixedCrypto.correctedText.includes('XAU/USD 2,652.40'), 'Spellcheck must preserve XAU/USD 2,652.40');
  assert.ok(spellFixedCrypto.correctedText.includes('EUR/USD 1.0845'), 'Spellcheck must preserve EUR/USD 1.0845');
  assert.ok(spellFixedCrypto.correctedText.includes('$BTC $67,450.25'), 'Spellcheck must preserve $BTC $67,450.25');
  assert.ok(spellFixedCrypto.correctedText.includes('+3.42%'), 'Spellcheck must preserve +3.42%');
  assert.ok(spellFixedCrypto.correctedText.includes('-1.85%'), 'Spellcheck must preserve -1.85%');
  assert.ok(spellFixedCrypto.correctedText.includes('R:R 1:2.5'), 'Spellcheck must NOT insert space inside R:R or 1:2.5');
  assert.ok(spellFixedCrypto.correctedText.includes('13/100'), 'Spellcheck must preserve ratio 13/100');

  // Segmentation must NOT split mid-decimal (1.0845, 2,652.40) and must NOT strip leading minus (-1.85%)
  const cryptoSegments = segmentScriptIntoFinancialSubtitles(
    '-1.85% là nhịp rũ bỏ trước khi XAU/USD bật lên 2,652.40 và EUR/USD chạm 1.0845 với $BTC ở $67,450.25.',
    14,
    {
      isCryptoMode: true,
      spellCorrectFn: (t) => correctVietnameseSpelling(t).correctedText,
    }
  );
  assert.ok(cryptoSegments.length >= 2, 'Crypto script should split cleanly into multiple caption frames');
  const joinedCryptoText = cryptoSegments.map((s) => s.text).join(' ');
  assert.ok(cryptoSegments[0].text.startsWith('-1.85%'), `First segment must keep negative sign "-1.85%", got "${cryptoSegments[0].text}"`);
  assert.ok(joinedCryptoText.includes('2,652.40'), 'Segmented text must preserve 2,652.40 intact');
  assert.ok(joinedCryptoText.includes('1.0845'), 'Segmented text must preserve 1.0845 intact');
  assert.ok(joinedCryptoText.includes('$67,450.25'), 'Segmented text must preserve $67,450.25 intact');
  assert.ok(
    cryptoSegments.every((s) => !/\b\d+\.$/.test(s.text) && !/^\.\d+\b/.test(s.text)),
    'Must NEVER break a decimal number across two subtitle segments'
  );

  // Syllable estimation for dense numbers must outweigh short plain words for voiceover sync accuracy
  assert.ok(
    estimateFinancialTokenSyllables('$67,450.25') > estimateFinancialTokenSyllables('giá'),
    'Dense price $67,450.25 must carry larger spoken syllable weight than short word'
  );
  assert.ok(
    estimateFinancialTokenSyllables('1.0845') >= 5,
    'Forex 4-decimal quote 1.0845 must reflect multi-digit spoken syllables'
  );

  // cleanEnglishSubtitleText must preserve uppercase pairs, indicators, R:R, and signs in ALL CAPS captions
  const cleanForexEn = cleanEnglishSubtitleText('WATCH XAU/USD AT 2,652.40 & EUR/USD 1.0845 WITH R:R 1:2.5 ON H4 EMA200 (+3.42% / -1.85%)!');
  assert.ok(cleanForexEn.includes('XAU/USD'), `Should preserve XAU/USD, got: ${cleanForexEn}`);
  assert.ok(cleanForexEn.includes('EUR/USD'), `Should preserve EUR/USD, got: ${cleanForexEn}`);
  assert.ok(cleanForexEn.includes('R:R'), `Should preserve R:R, got: ${cleanForexEn}`);
  assert.ok(cleanForexEn.includes('EMA200'), `Should preserve EMA200, got: ${cleanForexEn}`);
  assert.ok(cleanForexEn.includes('H4'), `Should preserve H4, got: ${cleanForexEn}`);
  assert.ok(cleanForexEn.includes('+3.42%'), `Should preserve +3.42%, got: ${cleanForexEn}`);
  assert.ok(cleanForexEn.includes('-1.85%'), `Should preserve -1.85%, got: ${cleanForexEn}`);

  // Auto-healing & ground-truth numeric precision audit
  const mockCryptoMeta: CryptoAnalysisMetadata = {
    assetTickers: ['XAU/USD', 'BTC/USDT'],
    marketType: 'FOREX',
    timeframe: 'H4',
    marketSentiment: 'BULLISH',
    sentimentLabelVi: 'Tăng giá (Bullish)',
    keyIndicators: ['EMA 200', 'RSI 68.4'],
    observedPriceLevels: [
      { asset: 'XAU/USD', metricLabel: 'Entry XAU/USD', value: '2,652.40', context: 'H4 support retest' },
      { asset: 'BTC', metricLabel: 'BTC Resistance', value: '$67,450.25', context: 'Supply ceiling' },
    ],
    keyLevelsSummary: {
      support: 'XAU/USD 2,652.40',
      resistance: 'BTC $67,450.25',
      volatilityRange: '+3.42% / -1.85%',
    },
    bullishCatalysts: ['Hold above EMA 200'],
    riskFactors: ['Short-term volatility'],
    tradingScenarios: ['Long setup near 2,652.40 with R:R 1:2.5'],
    nfaDisclaimer: 'Thông tin chỉ mang tính tham khảo phân tích kỹ thuật.',
  };

  const dirtyCryptoSegments = [
    { text: 'xauusd quanh vùng 2652.4 giữ tốt', start: 0, end: 3.5, translation: 'XAU/USD around 2652.4 holds well' },
    { text: 'BTC test lại kháng cự $67,450.25 r:r 1:2.5', start: 3.5, end: 7.0, translation: 'BTC retests resistance $67,450.25 R:R 1:2.5' },
  ];
  const healedResult = autoHealCryptoSubtitles(dirtyCryptoSegments, mockCryptoMeta);
  assert.ok(healedResult.fixes.length >= 1, 'Auto-heal should record normalization fixes');
  assert.ok(healedResult.healedSegments[0].text.includes('XAU/USD'), 'Auto-heal should normalize xauusd -> XAU/USD');
  assert.ok(healedResult.healedSegments[0].text.includes('2,652.40'), `Auto-heal should restore chart precision 2652.4 -> 2,652.40, got "${healedResult.healedSegments[0].text}"`);
  assert.ok(healedResult.healedSegments[1].text.includes('R:R'), 'Auto-heal should normalize r:r -> R:R');

  const mismatchAudit = auditCryptoSubtitlePrecision(
    [
      { text: 'XAU/USD chạm 2552.40 trên biểu đồ', start: 0, end: 3.5, translation: 'XAU/USD reaches support level' },
    ],
    mockCryptoMeta
  );
  assert.equal(mismatchAudit.status, 'warning', 'Audit must flag near-miss number and missing translation figure');
  assert.ok(mismatchAudit.warnings.some((w) => w.suggestedValue === '2,652.40'), 'Audit should suggest observed 2,652.40 for near-miss 2552.40');
  assert.ok(mismatchAudit.translationMismatches.length === 1, 'Audit should detect missing numeric figure in English translation');

  // Visual semantic token classification
  const visualRuns = tokenizeFinancialSubtitleRuns('XAU/USD +3.42% -1.85% $67,450.25 EMA200');
  assert.equal(visualRuns.find((r) => r.text === 'XAU/USD')?.kind, 'ticker');
  assert.equal(visualRuns.find((r) => r.text === '+3.42%')?.kind, 'number_up');
  assert.equal(visualRuns.find((r) => r.text === '-1.85%')?.kind, 'number_down');
  assert.equal(visualRuns.find((r) => r.text === '$67,450.25')?.kind, 'number_neutral');
  assert.equal(visualRuns.find((r) => r.text === 'EMA200')?.kind, 'indicator');

  // Saigon TTS speech normalization for signed financial figures
  assert.ok(
    adaptVietnameseTextForSaigonSpeech('-3.42%').includes('âm 3.42 phần trăm'),
    'Saigon TTS speech adapter must read -3.42% as "âm 3.42 phần trăm"'
  );
  assert.ok(
    adaptVietnameseTextForSaigonSpeech('+2.5%').includes('cộng 2.5 phần trăm'),
    'Saigon TTS speech adapter must read +2.5% as "cộng 2.5 phần trăm"'
  );

  // Confirm normalizeCryptoForexSubtitleText normalizes spaced symbols cleanly
  assert.equal(
    normalizeCryptoForexSubtitleText('xau / usd tăng + 3.42 % lên $ 2,652.40', mockCryptoMeta),
    'XAU/USD tăng +3.42% lên $2,652.40'
  );

  console.log('✅ [PASSED] Vietnamese, Bilingual English & Crypto/Forex Numeric Precision Subtitle Tests passed!\n');
}


