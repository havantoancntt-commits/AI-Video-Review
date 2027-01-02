import { runValidationTests } from './validation.test';
import { runGeminiParserTests } from './gemini-parser.test';
import { runSubtitleTests } from './subtitles.test';
import { runTtsAudioTests } from './tts-audio.test';
import { runProductRecognitionTests } from './product-recognition.test';
import { runTrendingScannerTests } from './trending-scanner.test';
import { runSystemStatusTests } from './system-status.test';
import { runTikTokExportTests } from './tiktok-export.test';
import { runProDirectorTests } from './pro-director.test';
import { runAuditRegressionTests } from './audit-regression.test';
import { runLiveCameraTests } from './live-camera.test';
import { runNeuroPersuasionTests } from './neuro-persuasion.test';
import { runApiResilienceTests } from './api-resilience.test';
import { runBinanceSquareTests } from './binance-square.test';
import { runSmartStudioTests } from './smart-studio.test';
import { runCivicTelemetryTests } from './civic-telemetry.test';
import { runComputerVisionTests } from './computer-vision.test';
import { runSmartHighlightTests } from './smart-highlight.test';
import { runSecurityProductionTests } from './security-production.test';

async function main() {
  console.log('========================================================');
  console.log('🚀 AI-VIDEO-REVIEW V3: PRODUCTION GRADE AUTOMATED TEST SUITE');
  console.log('========================================================\n');

  const startTime = Date.now();
  try {
    runValidationTests();
    runGeminiParserTests();
    runSubtitleTests();
    runTtsAudioTests();
    runProductRecognitionTests();
    runTrendingScannerTests();
    runSystemStatusTests();
    await runTikTokExportTests();
    runProDirectorTests();
    runAuditRegressionTests();
    runLiveCameraTests();
    runNeuroPersuasionTests();
    await runApiResilienceTests();
    await runBinanceSquareTests();
    runSmartStudioTests();
    runCivicTelemetryTests();
    runComputerVisionTests();
    runSmartHighlightTests();
    await runSecurityProductionTests();

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log('========================================================');
    console.log(`🎉 ALL 19 TEST SUITES PASSED FLAWLESSLY IN ${elapsed}s!`);
    console.log('========================================================');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ TEST FAILURE DETECTED:');
    console.error(error);
    process.exit(1);
  }
}

main();
