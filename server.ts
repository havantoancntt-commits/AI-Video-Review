import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import dotenv from "dotenv";
import multer from "multer";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import { spawnSync } from "child_process";
import os from "os";
import dns from "dns";
import {
  checkFfmpegCapabilities,
  getFfmpegBinary,
  normalizeQualityTier,
  probeMediaFile,
  resolveFfmpegPresetForSpeedMode,
  TranscodeJobManager,
  TRANSCODE_TMP_ROOT,
} from "./server/tiktokTranscoder";
import { binanceVideoPublishJobManager, sweepOrphanCoverTempDirs } from "./server/binanceVideoPublisher";
import {
  PRIMARY_TTS_LITE_MODEL,
  VOICE_DESIGN_TTS_MODEL,
  TTS_SAMPLES_DIR,
  getLastSuccessfulTtsAt,
  synthesizeGeminiTtsStrict,
  auditWavDialectWithGemini,
  saveSampleWavFile,
} from "./server/saigonTtsEngine";
import {
  SAIGON_VOICE_POLICY,
  SAIGON_TEST_SENTENCES,
  SAIGON_SAMPLE_SCRIPT,
  TtsAudioProvenance,
  adaptVietnameseTextForSaigonSpeech,
  resolveVoiceConfiguration,
} from "./src/saigonVoicePolicy";
import {
  generateHookMultiverse,
  rewriteReviewForCompliance,
  auditTikTokCompliance,
  cleanProductDisplayName,
} from "./src/proDirectorEngine";
import {
  CivicAddressCandidate,
  CivicAddressSearchResult,
  composeAddressWithPreservedHouseNumber,
  computeHaversineDistanceMeters,
  computePrecisionGridCacheKey,
  formatVietnameseAddressParts,
  isValidCoordinatePair,
  normalizeVietnameseRoadName,
  parseDirectCoordinateInput,
  parseVietnameseHouseNumberPrefix,
  pointToPolylineMinDistanceMeters,
} from "./src/civicTelemetryEngine";
import {
  autoHealCryptoSubtitles,
  normalizeCryptoForexSubtitleText,
  protectFinancialTokens,
  restoreFinancialTokens,
} from "./src/cryptoSubtitleEngine";
import {
  assertNoSymlinkPath,
  BoundedLruMap,
  buildSafeModelConfig,
  checkAvailableDiskBytes,
  classifyAiErrorResponse,
  DiskReservationLedger,
  getModePromptGuidance,
  isValidUuid,
  normalizeReviewAnalysisMode,
  pickOrderedFailoverModels,
  pruneRateLimitMap,
  safeParseGeminiJson,
  sanitizeAllowedVideoExt,
  sanitizeAndResolveChildPath,
  sanitizeMonotonicSubtitles,
  stripBase64DataUriPrefix,
  validateBase64FileSignature,
} from "./server/securityAndModeUtils";
import {
  buildNeuroFrameworkPromptDirective,
  mergeOrBuildNeuroBlueprint,
  normalizeNeuroFrameworkId,
} from "./src/neuroPersuasionEngine";
import {
  auditBinanceSquarePostSafety,
  auditBinanceSquareVideoSafety,
  BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
  enforceExact4BinanceHashtags,
  enforceUnder500InternationalVideoCaption,
  extractCashtagsAndHashtags,
  isBinanceSquareHashtagLimitError,
  mapBinanceSquareErrorCode,
  repackCaptionForBinanceHashtagLimit,
  selectTop4CryptoHashtags,
  stripMarkdownForBinanceSquare,
} from "./src/binanceSquareEngine";
import { cleanEnglishSubtitleText } from "./src/subtitleBilingualEngine";
import { sanitizeWebSources, TREND_MODE_LABELS, TREND_PLATFORM_LABELS, TrendPlatformFocus } from "./src/trendScoutEngine";

// Set DNS resolution to prioritize IPv4 over IPv6. This prevents "fetch failed" errors inside Cloud Run and sandboxed Node.js environments when connecting to Google APIs.
dns.setDefaultResultOrder("ipv4first");

dotenv.config();

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

const MAX_CHUNK_UPLOAD_SESSIONS = 25;
const MAX_TOTAL_UPLOAD_SESSIONS = 40;
const MAX_ACTIVE_MULTIPART_UPLOADS = 8;
const MAX_SINGLE_UPLOAD_BYTES = 500 * 1024 * 1024;
const MULTIPART_CHUNKED_INITIAL_RESERVATION_BYTES = 64 * 1024 * 1024;
const MULTIPART_EXTENSION_STEP_BYTES = 32 * 1024 * 1024;
const MIN_FREE_DISK_BYTES = 128 * 1024 * 1024; // 128MB headroom before accepting large video uploads
const MAX_TOTAL_RESERVED_DISK_BYTES = 2 * 1024 * 1024 * 1024; // 2GB reservation ceiling across concurrent uploads
const diskReservationLedger = new DiskReservationLedger({
  maxTotalReservedBytes: MAX_TOTAL_RESERVED_DISK_BYTES,
  minFreeHeadroomBytes: MIN_FREE_DISK_BYTES,
});
let activeMultipartUploads = 0;

// Dedicated server TranscodeJobManager wired atomically to diskReservationLedger
const transcodeJobManager = new TranscodeJobManager({
  onJobOutputReady: (jobId, outputBytes) => {
    const tcKey = `tc-job:${jobId}`;
    if (diskReservationLedger.getReservedBytes(tcKey) > 0) {
      diskReservationLedger.transfer(tcKey, tcKey, Math.max(0, outputBytes));
    }
  },
  onJobCleanup: (jobId) => {
    diskReservationLedger.release(`tc-job:${jobId}`);
  },
});

// Sweep stale orphan cover temp directories created before restart
const bootCoverSweepTimer = setTimeout(() => sweepOrphanCoverTempDirs(15 * 60 * 1000), 4500);
bootCoverSweepTimer.unref?.();

let portArg = 3000;
const portIdx = process.argv.indexOf('--port');
if (portIdx !== -1 && process.argv[portIdx + 1]) {
  const parsed = parseInt(process.argv[portIdx + 1], 10);
  if (!isNaN(parsed) && parsed > 0) portArg = parsed;
}
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : (portArg || 3000);

// Apply safe baseline headers on ALL responses including health/readiness probes
app.use((req, res, next) => {
  const incomingReqId = String(req.headers["x-request-id"] || "").trim();
  const safeReqId = /^[a-zA-Z0-9._-]{8,64}$/.test(incomingReqId)
    ? incomingReqId
    : crypto.randomUUID();
  res.setHeader("X-Request-Id", safeReqId);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(self), microphone=(self), geolocation=(self)");
  next();
});

// Instant health check & liveness/readiness probes for container orchestrators
app.get("/__health", (_req, res) => res.status(200).send("OK"));
app.get("/api/health", (_req, res) => res.status(200).json({ status: "ok", timestamp: Date.now() }));
app.get("/api/health/live", (_req, res) =>
  res.status(200).json({
    status: "alive",
    uptimeSec: Math.round(process.uptime()),
    timestamp: Date.now(),
  })
);
app.get("/api/health/ready", (_req, res) => {
  const media = checkFfmpegCapabilities();
  const freeDiskBytes = checkAvailableDiskBytes(TRANSCODE_TMP_ROOT);
  const storageOk = freeDiskBytes !== null && freeDiskBytes >= MIN_FREE_DISK_BYTES;
  const ffmpegOk = media.ffmpegAvailable && media.ffprobeAvailable && media.encoders.h264 && media.encoders.aac;
  const key = process.env.GEMINI_API_KEY || "";
  const geminiConfigured = Boolean(key && key !== "MY_GEMINI_API_KEY" && key.trim() !== "");
  const transcodeStats = transcodeJobManager.getStats();
  const binanceStats = binanceVideoPublishJobManager.getStats();
  const ready = ffmpegOk && storageOk && !transcodeStats.shuttingDown && !binanceStats.shuttingDown;

  return res.status(ready ? 200 : 503).json({
    status: ready ? (geminiConfigured ? "ready" : "degraded") : "not_ready",
    checks: {
      server: true,
      ffmpeg: ffmpegOk,
      storage: storageOk,
      geminiConfigured,
    },
    storage: {
      freeDiskBytes,
      reservedDiskBytes: diskReservationLedger.getTotalReservedBytes(),
      minRequiredBytes: MIN_FREE_DISK_BYTES,
      maxReservedBytes: MAX_TOTAL_RESERVED_DISK_BYTES,
    },
    memoryRssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
    workers: {
      transcode: transcodeStats,
      binanceVideo: binanceStats,
      activeMultipartUploads,
      maxActiveMultipartUploads: MAX_ACTIVE_MULTIPART_UPLOADS,
    },
    timestamp: Date.now(),
  });
});

// Same-origin local fallback for MediaPipe Tasks Vision WASM assets (avoids external CDN 403 / offline failures)
const mediapipeWasmDir = path.join(process.cwd(), "node_modules", "@mediapipe", "tasks-vision", "wasm");
if (fs.existsSync(mediapipeWasmDir)) {
  app.use(
    "/mediapipe/wasm",
    express.static(mediapipeWasmDir, {
      maxAge: "365d",
      immutable: true,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(".wasm")) {
          res.setHeader("Content-Type", "application/wasm");
        } else if (filePath.endsWith(".js")) {
          res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        }
        res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
      },
    })
  );
}

// Route-level Request Timeout Middleware (headers already applied globally above)
app.use((req, res, next) => {
  const safeReqId = String(res.getHeader("X-Request-Id") || crypto.randomUUID());
  const timeoutMs = req.path.startsWith("/api/transcode/")
    ? 600000
    : req.path.startsWith("/api/crypto/binance-square/publish-video")
      ? 300000
      : req.path.startsWith("/api/analyze-video")
        ? 150000
        : 90000;
  res.setTimeout(timeoutMs, () => {
    if (!res.headersSent) {
      res.status(504).json({
        error: "Thời gian xử lý yêu cầu vượt quá giới hạn an toàn. Vui lòng thử lại.",
        requestId: safeReqId,
      });
    }
  });
  next();
});

// Configurable safe payload limit to prevent Node.js Heap Out-Of-Memory while allowing high-res keyframes
const MAX_PAYLOAD_LIMIT = process.env.MAX_PAYLOAD_LIMIT || "50mb";
app.use(express.json({ limit: MAX_PAYLOAD_LIMIT }));
app.use(express.urlencoded({ limit: MAX_PAYLOAD_LIMIT, extended: true }));

// In-Memory Sliding Window Rate Limiter (bounded & periodically pruned; relies on Express trust proxy + req.ip)
interface RateLimitRecord {
  timestamps: number[];
}
const rateLimitMap = new Map<string, RateLimitRecord>();
setInterval(() => {
  pruneRateLimitMap(rateLimitMap, Date.now(), 60000, 5000);
}, 60000).unref();

function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const record = rateLimitMap.get(key) || { timestamps: [] };
    
    // Filter out timestamps outside current sliding window
    record.timestamps = record.timestamps.filter(ts => now - ts < windowMs);
    
    if (record.timestamps.length >= maxRequests) {
      const waitSec = Math.ceil((record.timestamps[0] + windowMs - now) / 1000);
      res.setHeader("Retry-After", String(Math.max(1, waitSec)));
      return res.status(429).json({
        error: `Quá nhiều yêu cầu đến ${req.path}. Vui lòng chờ ${waitSec} giây trước khi gửi lại.`,
        code: "RATE_LIMITED",
        retryAfterSec: waitSec
      });
    }
    
    record.timestamps.push(now);
    rateLimitMap.set(key, record);
    if (rateLimitMap.size > 5000) {
      pruneRateLimitMap(rateLimitMap, now, windowMs, 4500);
    }
    next();
  };
}

const aiEndpointLimiter = createRateLimiter(35, 60000); // 35 req/min for AI endpoints
const generalEndpointLimiter = createRateLimiter(70, 60000); // 70 req/min for general endpoints
const uploadEndpointLimiter = createRateLimiter(120, 60000); // 120 req/min for chunked binary uploads

// Strict allow-list proxy for MediaPipe .tflite models (enables EfficientDet-Lite2 FP16 which lacks GCS CORS headers)
const CV_MODEL_ALLOWLIST: Record<string, string> = {
  ultra: "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite2/float16/1/efficientdet_lite2.tflite",
  balanced: "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite",
  turbo: "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite",
};
const cvModelCacheDir = path.join("/tmp", "reviewstudio-cv-models");
const cvModelInFlight = new Map<string, Promise<string>>();

async function ensureCachedCvModel(tier: string, remoteUrl: string): Promise<string> {
  const cachePath = path.join(cvModelCacheDir, `${tier}.tflite`);
  if (fs.existsSync(cachePath)) {
    const stat = fs.statSync(cachePath);
    if (stat.size > 1_000_000) return cachePath;
  }

  const existing = cvModelInFlight.get(tier);
  if (existing) return existing;

  const task = (async () => {
    const upstream = await fetch(remoteUrl, {
      signal: AbortSignal.timeout(45_000),
    });
    if (!upstream.ok) {
      const err: any = new Error(`Không thể tải mô hình CV (${upstream.status}).`);
      err.status = upstream.status;
      throw err;
    }
    const buffer = Buffer.from(await upstream.arrayBuffer());
    if (buffer.byteLength < 1_000_000) {
      throw new Error("Dữ liệu mô hình Computer Vision tải về không đầy đủ.");
    }
    fs.mkdirSync(cvModelCacheDir, { recursive: true });
    const tmpPath = `${cachePath}.tmp-${process.pid}-${Date.now()}`;
    try {
      fs.writeFileSync(tmpPath, buffer);
      fs.renameSync(tmpPath, cachePath);
    } catch (writeErr) {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // Ignore cleanup failure
      }
      throw writeErr;
    }
    return cachePath;
  })().finally(() => {
    cvModelInFlight.delete(tier);
  });

  cvModelInFlight.set(tier, task);
  return task;
}

app.get("/api/cv/model/:tier", generalEndpointLimiter, async (req, res) => {
  const tier = String(req.params.tier || "").trim().toLowerCase();
  const remoteUrl = Object.prototype.hasOwnProperty.call(CV_MODEL_ALLOWLIST, tier)
    ? CV_MODEL_ALLOWLIST[tier]
    : undefined;
  if (!remoteUrl) {
    return res.status(404).json({ error: "Model tier không hợp lệ." });
  }
  try {
    const cachePath = await ensureCachedCvModel(tier, remoteUrl);
    const stat = fs.statSync(cachePath);
    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader("Cache-Control", "public, max-age=604800, immutable");
    res.setHeader("Content-Length", String(stat.size));
    return fs.createReadStream(cachePath).pipe(res);
  } catch (err: any) {
    console.error("[CV Model Proxy] Failed:", tier, err?.message || err);
    if (!res.headersSent) {
      const status = typeof err?.status === "number" && err.status >= 400 && err.status < 600 ? err.status : 502;
      return res.status(status).json({ error: "Lỗi tải mô hình Computer Vision từ máy chủ nguồn." });
    }
  }
});

// Helper function to lazily initialize the Gemini client so it does not crash if keys are missing
let googleAi: GoogleGenAI | null = null;
let googleAiBeta: GoogleGenAI | null = null;
// Bounded Provenance-Verified In-Memory TTS Voiceover Cache (Saigon Policy v3, max 60 entries)
const ttsMemoryCache = new BoundedLruMap<string, { audioBase64: string; provenance: TtsAudioProvenance }>(60);

const PRIMARY_TEXT_VISION_MODEL = "gemini-4-hydrogen";
const LITE_FALLBACK_MODEL = "gemini-3.5-flash-lite";
const TEXT_VISION_MODEL_CHAIN = [
  PRIMARY_TEXT_VISION_MODEL,
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
] as const;
const PRIMARY_TTS_MODEL = PRIMARY_TTS_LITE_MODEL;

function getGoogleAI(apiVersion?: string): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === "MY_GEMINI_API_KEY" || key.trim() === "") {
    return null;
  }
  if (apiVersion === "v1beta") {
    if (!googleAiBeta) {
      try {
        googleAiBeta = new GoogleGenAI({
          apiKey: key.trim(),
          apiVersion: "v1beta",
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            }
          }
        });
      } catch (e) {
        console.warn("[GEMINI-INIT-WARN] Không thể khởi tạo GoogleGenAI v1beta SDK:", e);
        return null;
      }
    }
    return googleAiBeta;
  }

  if (!googleAi) {
    try {
      googleAi = new GoogleGenAI({
        apiKey: key.trim(),
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
    } catch (e) {
      console.warn("[GEMINI-INIT-WARN] Không thể khởi tạo GoogleGenAI SDK:", e);
      return null;
    }
  }
  return googleAi;
}

// System Status Live Probe Cache (30s TTL to prevent rate limit exhaustion)
interface ServiceHealthResult {
  status: "CONNECTED" | "DEGRADED" | "UNAVAILABLE" | "QUOTA_EXCEEDED" | "MISCONFIGURED";
  latencyMs: number;
  model: string;
  error?: string;
}

interface SystemProbeStatus {
  geminiStatus: "CONNECTED" | "DEGRADED" | "UNAVAILABLE" | "QUOTA_EXCEEDED" | "MISCONFIGURED";
  testedAt: number;
  services: {
    text: ServiceHealthResult;
    vision: ServiceHealthResult;
    tts: ServiceHealthResult;
  };
  latencyMs: number;
  message: string;
}
let statusCache: SystemProbeStatus | null = null;

let lastSuccessfulAiCallAt = 0;
let lastSuccessfulAiModel = LITE_FALLBACK_MODEL;

function parseCooldownDetails(errMsg: string, defaultDurationMs = 180000): { durationMs: number; reason: string } {
  const lower = errMsg.toLowerCase();
  const isDaily =
    errMsg.includes("GenerateRequestsPerDay") ||
    errMsg.includes("PerDay") ||
    lower.includes("per day");
  const isQuota =
    errMsg.includes("RESOURCE_EXHAUSTED") ||
    errMsg.includes("429") ||
    lower.includes("quota");
  const isTimeout =
    errMsg.includes("REQUEST_TIMEOUT") ||
    errMsg.includes("PROBE_TIMEOUT") ||
    lower.includes("timeout");

  let durationMs = defaultDurationMs;
  const retryDelayMatch = errMsg.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (retryDelayMatch && retryDelayMatch[1]) {
    const parsedMs = parseInt(retryDelayMatch[1], 10) * 1000;
    if (isFinite(parsedMs) && parsedMs > 0) {
      durationMs = Math.min(Math.max(parsedMs, 180000), 12 * 3600 * 1000);
    }
  } else if (isDaily) {
    durationMs = 12 * 3600 * 1000;
  }

  let reason = "temporary_unavailable";
  if (isDaily) reason = "daily_free_tier_quota_exhausted";
  else if (isQuota) reason = "rate_limit_429";
  else if (isTimeout) reason = "request_timeout";
  else if (errMsg.includes("503") || errMsg.includes("UNAVAILABLE")) reason = "service_unavailable_503";

  return { durationMs, reason };
}

async function probeSingleService(
  probeFn: () => Promise<any>,
  modelName: string,
  timeoutMs = 8000
): Promise<ServiceHealthResult> {
  const t0 = Date.now();
  try {
    await Promise.race([
      probeFn(),
      new Promise((_, reject) => setTimeout(() => reject(new Error("PROBE_TIMEOUT")), timeoutMs))
    ]);
    const latencyMs = Date.now() - t0;
    return {
      status: "CONNECTED",
      latencyMs,
      model: modelName
    };
  } catch (err: any) {
    const latencyMs = Date.now() - t0;
    const msg = String(err.message || "");
    const isAuth = msg.includes("403") || msg.includes("PERMISSION_DENIED") || msg.includes("API key") || msg.includes("API_KEY_INVALID");
    const isQuota = msg.includes("quota") || msg.includes("RESOURCE_EXHAUSTED") || msg.includes("429");
    const isDegraded = msg.includes("503") || msg.includes("UNAVAILABLE") || msg.includes("high demand") || msg.includes("PROBE_TIMEOUT");

    let status: ServiceHealthResult["status"] = "UNAVAILABLE";
    if (isAuth) status = "MISCONFIGURED";
    else if (isQuota) status = "QUOTA_EXCEEDED";
    else if (isDegraded) status = "DEGRADED";

    if (isQuota || isDegraded) {
      const { durationMs, reason } = parseCooldownDetails(msg, isQuota ? 180000 : 120000);
      markTextModelCooldown(modelName, durationMs, reason);
    }

    return {
      status,
      latencyMs,
      model: modelName,
      error: isQuota ? "Hạn ngạch mô hình tạm đạt ngưỡng; hệ thống dùng mô hình dự phòng." : (isDegraded ? "Tạm gián đoạn kết nối" : "Lỗi kiểm tra dịch vụ")
    };
  }
}

// Cooldown tracker for PRIMARY_TEXT_VISION_MODEL so stalled/rate-limited primary calls
// immediately route to LITE_FALLBACK_MODEL instead of hanging past Cloud Run ingress limits.
const textModelCooldownUntil = new Map<string, number>();
let trendWebGroundingCooldownUntil = 0;

function isTextModelCoolingDown(modelName: string): boolean {
  const until = textModelCooldownUntil.get(modelName) || 0;
  if (until <= Date.now()) {
    if (until > 0) textModelCooldownUntil.delete(modelName);
    return false;
  }
  return true;
}

function markTextModelCooldown(modelName: string, durationMs = 180000, reason = "timeout"): void {
  const until = Date.now() + durationMs;
  const prev = textModelCooldownUntil.get(modelName) || 0;
  if (until > prev) {
    textModelCooldownUntil.set(modelName, until);
    console.info(`[GEMINI-FAILOVER] Chuyển định tuyến khỏi ${modelName} trong ${Math.round(durationMs / 1000)}s (${reason}) -> ưu tiên ${LITE_FALLBACK_MODEL}.`);
  }
}

async function probeGeminiHealth(force = false): Promise<SystemProbeStatus> {
  const key = process.env.GEMINI_API_KEY || "";
  const hasKey = !!key && key !== "MY_GEMINI_API_KEY" && key.trim() !== "";
  
  if (!hasKey) {
    const unconfig: ServiceHealthResult = {
      status: "MISCONFIGURED",
      latencyMs: 0,
      model: PRIMARY_TEXT_VISION_MODEL,
      error: "Chưa cấu hình GEMINI_API_KEY."
    };
    return {
      geminiStatus: "MISCONFIGURED",
      testedAt: Date.now(),
      services: {
        text: { ...unconfig, model: PRIMARY_TEXT_VISION_MODEL },
        vision: { ...unconfig, model: PRIMARY_TEXT_VISION_MODEL },
        tts: { ...unconfig, model: PRIMARY_TTS_MODEL }
      },
      latencyMs: 0,
      message: "Chưa cấu hình GEMINI_API_KEY trong biến môi trường máy chủ."
    };
  }

  // Use cached probe if fresh (< 15 minutes) unless force requested so page loads never burn Free-Tier quota
  if (!force && statusCache && (Date.now() - statusCache.testedAt < 900000)) {
    return statusCache;
  }

  // If a real AI request succeeded recently (< 15 minutes), skip redundant outbound health probes
  if (!force && lastSuccessfulAiCallAt > 0 && (Date.now() - lastSuccessfulAiCallAt < 900000)) {
    statusCache = {
      geminiStatus: "CONNECTED",
      testedAt: Date.now(),
      services: {
        text: { status: "CONNECTED", latencyMs: 1, model: lastSuccessfulAiModel },
        vision: { status: "CONNECTED", latencyMs: 1, model: lastSuccessfulAiModel },
        tts: { status: "CONNECTED", latencyMs: 1, model: PRIMARY_TTS_MODEL }
      },
      latencyMs: 1,
      message: `Hệ thống Gemini (${lastSuccessfulAiModel}) đang hoạt động ổn định.`
    };
    return statusCache;
  }

  const ai = getGoogleAI();
  const aiBeta = getGoogleAI("v1beta");
  if (!ai || !aiBeta) {
    const misconfig: ServiceHealthResult = {
      status: "MISCONFIGURED",
      latencyMs: 0,
      model: PRIMARY_TEXT_VISION_MODEL,
      error: "Khởi tạo GoogleGenAI SDK thất bại."
    };
    statusCache = {
      geminiStatus: "MISCONFIGURED",
      testedAt: Date.now(),
      services: {
        text: { ...misconfig, model: PRIMARY_TEXT_VISION_MODEL },
        vision: { ...misconfig, model: PRIMARY_TEXT_VISION_MODEL },
        tts: { ...misconfig, model: PRIMARY_TTS_MODEL }
      },
      latencyMs: 0,
      message: "Khởi tạo GoogleGenAI SDK thất bại với API key hiện tại."
    };
    return statusCache;
  }

  const t0 = Date.now();
  const tinyPng = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
  const recentTtsAgeMs = Date.now() - getLastSuccessfulTtsAt();
  const skipRedundantTtsProbe = !force && recentTtsAgeMs < 900000;
  const probeCandidates = pickOrderedFailoverModels(
    force
      ? TEXT_VISION_MODEL_CHAIN
      : ["gemini-3.5-flash-lite", "gemini-2.5-flash", PRIMARY_TEXT_VISION_MODEL],
    force ? PRIMARY_TEXT_VISION_MODEL : "gemini-3.5-flash-lite",
    isTextModelCoolingDown
  );
  let resolvedProbeModel = probeCandidates[0] || LITE_FALLBACK_MODEL;

  const [multimodalProbe, ttsProbe] = await Promise.all([
    probeSingleService(async () => {
      let lastProbeErr: any = null;
      for (const candidateModel of probeCandidates) {
        resolvedProbeModel = candidateModel;
        try {
          return await ai.models.generateContent({
            model: candidateModel,
            contents: [
              { inlineData: { mimeType: "image/png", data: tinyPng } },
              { text: "ok" }
            ],
            config: buildSafeModelConfig(candidateModel, {}),
          });
        } catch (err: any) {
          lastProbeErr = err;
          const errMsg = String(err?.message || "");
          const isAuth =
            errMsg.includes("403") ||
            errMsg.includes("PERMISSION_DENIED") ||
            errMsg.includes("API_KEY_INVALID");
          if (isAuth) throw err;
          const { durationMs, reason } = parseCooldownDetails(errMsg, 180000);
          markTextModelCooldown(candidateModel, durationMs, reason);
        }
      }
      throw lastProbeErr || new Error("All candidate models unavailable");
    },
      resolvedProbeModel,
      10000
    ),
    skipRedundantTtsProbe
      ? Promise.resolve<ServiceHealthResult>({
          status: "CONNECTED",
          latencyMs: 1,
          model: PRIMARY_TTS_MODEL,
        })
      : probeSingleService(() => {
          const probeVoice = resolveVoiceConfiguration(SAIGON_VOICE_POLICY.DEFAULT_VOICE, "vi");
          return aiBeta.models.generateContent({
            model: PRIMARY_TTS_MODEL,
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: "Dạ chào cả nhà nha.",
                    speechMetadata: { style: probeVoice.speechStylePrompt },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: probeVoice.geminiVoiceName },
                },
              },
            },
          });
        },
          PRIMARY_TTS_MODEL,
          8000
        )
  ]);

  const effectiveTextModel = multimodalProbe.status === "CONNECTED" ? resolvedProbeModel : multimodalProbe.model;
  const textProbe: ServiceHealthResult = { ...multimodalProbe, model: effectiveTextModel };
  const visionProbe: ServiceHealthResult = { ...multimodalProbe, model: effectiveTextModel };

  const totalLatency = Date.now() - t0;
  const services = { text: textProbe, vision: visionProbe, tts: ttsProbe };

  // Calculate composite status
  const statuses = [textProbe.status, visionProbe.status, ttsProbe.status];
  let compositeStatus: SystemProbeStatus["geminiStatus"] = "CONNECTED";
  let message = `Tất cả dịch vụ Gemini (Text/Vision: ${textProbe.latencyMs}ms [${effectiveTextModel}], TTS: ${ttsProbe.latencyMs}ms) hoạt động bình thường.`;

  if (statuses.some(s => s === "MISCONFIGURED")) {
    compositeStatus = "MISCONFIGURED";
    message = "API key không hợp lệ hoặc thiếu quyền hạn truy cập Google Gemini.";
  } else if (statuses.every(s => s === "QUOTA_EXCEEDED")) {
    compositeStatus = "QUOTA_EXCEEDED";
    message = "Hạn ngạch (Quota) Gemini API đã chạm giới hạn trên toàn bộ dịch vụ.";
  } else if (statuses.every(s => s === "UNAVAILABLE" || s === "QUOTA_EXCEEDED")) {
    compositeStatus = "UNAVAILABLE";
    message = "Không thể kết nối đến máy chủ Google Gemini.";
  } else if (statuses.some(s => s !== "CONNECTED")) {
    compositeStatus = "DEGRADED";
    const failedServices = Object.entries(services)
      .filter(([_, v]) => v.status !== "CONNECTED")
      .map(([k, v]) => `${k}: ${v.status}`)
      .join(", ");
    message = `Hệ thống đang hoạt động ở chế độ phân cấp; dịch vụ cần lưu ý: ${failedServices}.`;
  }

  statusCache = {
    geminiStatus: compositeStatus,
    testedAt: Date.now(),
    services,
    latencyMs: totalLatency,
    message
  };

  return statusCache;
}

// Resilient API Call Execution with Per-Attempt Timeout, Cooldown & Ordered Multi-Model Failover
async function generateWithRetry(
  fn: (modelName: string) => Promise<any>, 
  retries = 2, 
  delayMs = 800, 
  defaultModel = PRIMARY_TEXT_VISION_MODEL, 
  useModelFallback = true,
  perAttemptTimeoutMs = 24000
) {
  const modelQueue = useModelFallback
    ? pickOrderedFailoverModels(TEXT_VISION_MODEL_CHAIN, defaultModel, isTextModelCoolingDown)
    : [defaultModel];
  let modelIdx = 0;
  let modelName = modelQueue[0] || defaultModel;
  const maxAttempts = useModelFallback ? Math.max(retries + 1, modelQueue.length) : retries + 1;

  for (let i = 0; i < maxAttempts; i++) {
    const attemptTimeout =
      perAttemptTimeoutMs <= 8000
        ? perAttemptTimeoutMs
        : Math.max(perAttemptTimeoutMs, 24000);

    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const result = await Promise.race([
        fn(modelName),
        new Promise((_, reject) => {
          timer = setTimeout(() => {
            reject(new Error(`REQUEST_TIMEOUT after ${attemptTimeout}ms on ${modelName}`));
          }, attemptTimeout);
        })
      ]);
      if (timer) clearTimeout(timer);
      lastSuccessfulAiCallAt = Date.now();
      lastSuccessfulAiModel = modelName;
      return result;
    } catch (err: any) {
      if (timer) clearTimeout(timer);
      const errMsg = String(err?.message || "");
      const errLower = errMsg.toLowerCase();

      const isQuotaExceeded = errMsg.includes("Quota exceeded") || 
                            errLower.includes("quota") || 
                            errMsg.includes("current quota") || 
                            errMsg.includes("RESOURCE_EXHAUSTED");

      const isTemporary = isQuotaExceeded ||
                        errMsg.includes("503") || 
                        errMsg.includes("UNAVAILABLE") || 
                        errMsg.includes("high demand") || 
                        errMsg.includes("429") ||
                        errMsg.includes("404") ||
                        errMsg.includes("NOT_FOUND") ||
                        errMsg.includes("502") ||
                        errMsg.includes("504") ||
                        errMsg.includes("REQUEST_TIMEOUT") ||
                        errMsg.includes("PROBE_TIMEOUT") ||
                        errMsg.includes("DEADLINE_EXCEEDED") ||
                        errMsg.includes("ETIMEDOUT") ||
                        errMsg.includes("ECONNRESET") ||
                        errMsg.includes("EPIPE") ||
                        errLower.includes("limit") ||
                        errLower.includes("fetch failed") ||
                        errLower.includes("request failed") ||
                        errLower.includes("other side closed") ||
                        errLower.includes("socket") ||
                        errLower.includes("aborted") ||
                        errLower.includes("timeout") ||
                        errMsg.includes("500") ||
                        errLower.includes("internal") ||
                        err?.status === 503 ||
                        err?.status === 504 ||
                        err?.status === 502 ||
                        err?.status === 429 ||
                        err?.status === 404 ||
                        err?.status === 500;

      if (isTemporary) {
        if (
          isQuotaExceeded ||
          errMsg.includes("REQUEST_TIMEOUT") ||
          errMsg.includes("503") ||
          errMsg.includes("UNAVAILABLE") ||
          errMsg.includes("429") ||
          errMsg.includes("404") ||
          err?.status === 503 ||
          err?.status === 429 ||
          err?.status === 404
        ) {
          const cooldownMs =
            errMsg.includes("404") || err?.status === 404
              ? 600000
              : errMsg.includes("REQUEST_TIMEOUT")
                ? 25000
                : 180000;
          const { durationMs, reason } = parseCooldownDetails(errMsg, cooldownMs);
          markTextModelCooldown(modelName, durationMs, reason);
        }

        if (i + 1 < maxAttempts) {
          if (useModelFallback && modelIdx + 1 < modelQueue.length) {
            modelIdx += 1;
            const nextModel = modelQueue[modelIdx];
            console.info(`[GEMINI-RETRY] ${modelName} tạm gián đoạn, chuyển ngay sang ${nextModel}...`);
            modelName = nextModel;
            continue;
          }
          console.info(`[GEMINI-RETRY] Thử lại sau ${delayMs}ms trên ${modelName} (Lần ${i + 1}/${maxAttempts}).`);
          await new Promise(resolve => setTimeout(resolve, delayMs));
          delayMs = Math.min(delayMs * 1.6, 3000);
          continue;
        }
      }
      throw err;
    }
  }
}

// Endpoint: Analyze product video to generate detailed reviews and a voiceover script
app.post("/api/analyze-video", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const { 
      video, 
      mimeType, 
      keyframes, 
      videoDuration,
      customPrompt, 
      productName, 
      productDesc, 
      productImage, 
      productImageMimeType,
      productImages,
      language,
      reviewType,
      salesFramework,
      tonePreset
    } = req.body;

    const normalizedNeuroFramework = normalizeNeuroFrameworkId(salesFramework);

    const normalizedReviewType: 'product' | 'normal' | 'crypto' | 'civic' | 'realestate' =
      reviewType === 'realestate'
        ? 'realestate'
        : reviewType === 'civic'
          ? 'civic'
          : reviewType === 'crypto'
            ? 'crypto'
            : reviewType === 'normal'
              ? 'normal'
              : 'product';
    const isRealEstateMode = normalizedReviewType === 'realestate';
    const isCryptoMode = normalizedReviewType === 'crypto';
    const isCivicMode = normalizedReviewType === 'civic';
    const isNormalMode = normalizedReviewType === 'normal';
    const effectiveProductName = (
      productName ||
      (isRealEstateMode
        ? "Thẩm Định Bất Động Sản Thực Tế"
        : isCivicMode
          ? "Phản Ánh Giao Thông & ANTT Hiện Trường"
          : isCryptoMode
            ? "Phân Tích Thị Trường Crypto & Forex"
            : isNormalMode
              ? "Khoảnh Khắc & Trải Nghiệm Thực Tế"
              : "Sản phẩm thực tế")
    ).trim();

    // Security: Validate file signatures of video & reference image payloads, enforcing server-detected MIME
    let detectedVideoMime: string | undefined;
    if (video && typeof video === 'string') {
      const sig = validateBase64FileSignature(video, ['video/mp4', 'video/webm', 'video/quicktime']);
      if (!sig.valid || !sig.detected) {
        return res.status(400).json({
          error: "Định dạng tệp video không hợp lệ hoặc dữ liệu tệp bị lỗi (yêu cầu MP4, MOV hoặc WebM hợp lệ).",
          code: "INVALID_VIDEO_FORMAT"
        });
      }
      detectedVideoMime = sig.detected;
    }

    const validatedKeyframes: { mimeType: string; data: string }[] = [];
    if (keyframes && Array.isArray(keyframes) && keyframes.length > 0) {
      for (let i = 0; i < Math.min(keyframes.length, 8); i++) {
        const kf = keyframes[i];
        if (kf && typeof kf.data === 'string' && kf.data.length > 0) {
          const sig = validateBase64FileSignature(kf.data, ['image/jpeg', 'image/png', 'image/webp']);
          if (!sig.valid || !sig.detected) {
            return res.status(400).json({
              error: `Khung hình số ${i + 1} không đúng định dạng hình ảnh hợp lệ (yêu cầu JPEG/PNG/WebP).`,
              code: "INVALID_KEYFRAME_FORMAT"
            });
          }
          validatedKeyframes.push({ mimeType: sig.detected, data: kf.data });
        }
      }
    }

    const validatedProductImages: { mimeType: string; data: string }[] = [];
    if (productImages && Array.isArray(productImages) && productImages.length > 0) {
      for (let i = 0; i < Math.min(productImages.length, 4); i++) {
        const img = productImages[i];
        if (img && typeof img.data === 'string' && img.data.length > 0) {
          const sig = validateBase64FileSignature(img.data, ['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
          if (!sig.valid || !sig.detected) {
            return res.status(400).json({
              error: `Ảnh đính kèm số ${i + 1} không đúng định dạng hình ảnh hợp lệ (yêu cầu JPEG/PNG/WebP/GIF).`,
              code: "INVALID_IMAGE_FORMAT"
            });
          }
          validatedProductImages.push({ mimeType: sig.detected, data: img.data });
        }
      }
    } else if (productImage && typeof productImage === 'string') {
      const sig = validateBase64FileSignature(productImage, ['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
      if (!sig.valid || !sig.detected) {
        return res.status(400).json({
          error: "Ảnh đính kèm không đúng định dạng hình ảnh hợp lệ (yêu cầu JPEG/PNG/WebP/GIF).",
          code: "INVALID_IMAGE_FORMAT"
        });
      }
      validatedProductImages.push({ mimeType: sig.detected, data: productImage });
    }

    const ai = getGoogleAI();
    if (!ai) {
      return res.status(503).json({
        error: "Chưa cấu hình GEMINI_API_KEY hoặc khóa xác thực không hợp lệ trên máy chủ.",
        code: "MISCONFIGURED_API_KEY",
        retryable: false
      });
    }

    // Prepare content parts using strictly validated MIME types
    const contents: any[] = [];

    if (validatedKeyframes.length > 0) {
      validatedKeyframes.forEach((kf) => {
        contents.push({
          inlineData: {
            mimeType: kf.mimeType,
            data: stripBase64DataUriPrefix(kf.data),
          }
        });
      });
    } else if (video && detectedVideoMime) {
      contents.push({
        inlineData: {
          mimeType: detectedVideoMime,
          data: stripBase64DataUriPrefix(video),
        }
      });
    }

    validatedProductImages.forEach((img) => {
      contents.push({
        inlineData: {
          mimeType: img.mimeType,
          data: stripBase64DataUriPrefix(img.data),
        }
      });
    });

    const roundedDuration = videoDuration && videoDuration > 0 ? Math.round(videoDuration) : 45;
    const minWords = Math.max(12, Math.round(roundedDuration * 2.1));
    const maxWords = Math.round(roundedDuration * 2.35);

    const isEn = language === 'en';

    const durationInstruction = isEn
      ? `The uploaded video is ${roundedDuration}s long. The spoken voiceover script (marketingScript) MUST be calibrated to between ${minWords} and ${maxWords} words to synchronize with this duration.`
      : `Video gốc dài đúng ${roundedDuration} giây. Kịch bản thuyết minh lồng tiếng (marketingScript) BẮT BUỘC có độ dài từ ${minWords} đến ${maxWords} từ để khớp với thời lượng này.`;

    const promptText = isRealEstateMode
      ? `
Bạn là Chuyên Gia Thẩm Định Bất Động Sản Hạng Sang, Kiến Trúc & Nội Thất Đô Thị (Senior Luxury Real Estate Appraisal & Architectural Reviewer).

NHIỆM VỤ CỐT LÕI:
Quan sát kỹ từng khung hình video tham quan thực địa, nhà mẫu, căn hộ, penthouse, biệt thự, shophouse hoặc dự án đất nền được cung cấp để biên soạn **Hồ Sơ Thẩm Định & Review Bất Động Sản Đẳng Cấp Chuyên Nghiệp** — phân tích sắc sảo về kiến trúc, ánh sáng tự nhiên, bố cục công năng, chất liệu hoàn thiện quan sát được, kết nối tiện ích, rủi ro cần kiểm chứng (Due Diligence) và kịch bản thuyết minh lồng tiếng sang trọng khớp tuyệt đối thời lượng video.

THÔNG TIN ĐẦU VÀO TỪ NGƯỜI DÙNG:
- Tên dự án / Loại hình / Tiêu đề tài sản: "${productName || "(Chưa nhập - hãy tự nhận diện phân khúc căn hộ, nhà phố, biệt thự hoặc không gian kiến trúc từ khung hình)"}"
- Thông số / Vị trí / Giá chào / Pháp lý người dùng cung cấp: "${productDesc || "(Chưa nhập - chỉ phân tích đúng những gì nhìn thấy rõ trên khung hình)"}"
- Thời lượng video: ${roundedDuration} giây (${minWords} - ${maxWords} từ lồng tiếng).
- Ngôn ngữ: ${isEn ? "Tiếng Anh" : "Tiếng Việt (Nam Bộ / Biên tập Bất Động Sản Cao Cấp)"}.

NGUYÊN TẮC TRUNG THỰC THẨM ĐỊNH & CHUẨN MỰC PHÁP LÝ BẤT ĐỘNG SẢN (ZERO HALLUCINATION & LEGAL COMPLIANCE):
1. KHÔNG BỊA ĐẶT DIỆN TÍCH, GIÁ BÁN, HƯỚNG NHÀ HAY PHÁP LÝ: Chỉ trích dẫn diện tích (m²), giá tổng / đơn giá m², số phòng ngủ, hướng ban công/cửa hoặc tình trạng pháp lý (Sổ hồng lâu dài, HĐMB...) nếu thực sự đọc rõ trên bảng thông tin / mặt bằng / chữ chèn trong video HOẶC do người dùng cung cấp. Nếu không hiển thị -> ghi rõ "Chưa hiển thị trong video" trong trường tương ứng và liệt kê vào "unverifiedNotes".
2. KHÔNG SUY ĐOÁN THƯƠNG HIỆU NỘI THẤT / ĐÁ / GỖ NẾU KHÔNG NHÌN RÕ LOGO: Không tự gán "đá Marble Ý nhập khẩu", "thiết bị Bosch/Kohler", "gỗ óc chó tự nhiên" nếu trên khung hình không nhìn thấy nhãn hiệu hay bề mặt chứng minh rõ. Hãy mô tả chuẩn xác bề mặt và cảm quan ánh sáng thực tế ("ốp đá vân sáng bóng", "hệ tủ bếp kịch trần tông trầm", "cửa kính tràn viền đón sáng tự nhiên").
3. KHÔNG CAM KẾT SINH LỜI HAY ÉP CỌC MÔI GIỚI: Tuyệt đối tránh ngôn từ vi phạm chuẩn mực ("cam kết tăng giá x2", "chắc chắn sinh lời 100%", "sổ trao tay 100%", "căn cuối cùng duy nhất"). Luôn giữ thái độ thẩm định độc lập, cân bằng giữa giá trị an cư/khai thác và các đầu mục cần kiểm tra trước khi xuống tiền.
4. PHÂN BIỆT RÕ RÀNG CÁC MẢNG DỮ LIỆU:
   - "observedVisuals": Chi tiết kiến trúc, chiều sâu không gian, độ thoáng trần, hệ kính/ban công, cảnh quan, nội thất hoàn thiện và biển tên thấy trực tiếp trong video.
   - "unverifiedNotes": Những dữ liệu quan trọng người mua cần kiểm chứng thêm tại thực địa (diện tích thông thủy/tim tường, giá chào chính xác, phí quản lý, pháp lý sổ hồng/quy hoạch lộ giới, mật độ thang máy, độ ồn khu vực).
   - "realEstateAnalysis": Điền đầy đủ cấu trúc thống nhất:
     * propertyType: Chọn 1 trong 5: 'APARTMENT' | 'VILLA_TOWNHOUSE' | 'PENTHOUSE_DUPLEX' | 'LAND_COMMERCIAL' | 'RESORT_HOSPITALITY'
     * segmentLabelVi: Nhãn phân khúc súc tích (VD: "Căn Hộ Cao Cấp Sông Sài Gòn" / "Biệt Thự Đơn Lập Sân Vườn" / "Shophouse Mặt Tiền Thương Mại")
     * projectOrDeveloper: Tên dự án / chủ đầu tư đọc được hoặc người dùng cung cấp (nếu không rõ ghi "Chưa hiển thị tên dự án")
     * locationSummary: Vị trí / hướng nhìn / khu vực quan sát hoặc cung cấp
     * keyMetrics: { areaSqm, listedPrice, pricePerSqm, bedroomsOrConfig, legalStatus, facingOrView } — chỉ điền số nếu thấy rõ hoặc người dùng nhập, còn lại ghi "Chưa hiển thị trong video"
     * architecturalHighlights: 3-4 điểm đắt giá về bố cục mặt bằng, thông gió, lấy sáng, độ thoáng và kiến trúc tổng thể
     * interiorAndFinishingObserved: 3-4 chi tiết hoàn thiện, màu sắc vật liệu, ánh sáng đèn, thiết bị bàn giao quan sát được
     * surroundingAmenities: 2-4 tiện ích nội khu/ngoại khu hoặc hạ tầng tiếp cận quan sát được hoặc được đề cập
     * investmentAndLivabilityPros: 3-4 giá trị an cư, thanh khoản cho thuê hoặc chất lượng sống
     * dueDiligenceRisks: 2-4 rủi ro hoặc điểm người mua cần kiểm tra kỹ trước khi đặt cọc (pháp lý, tiếng ồn, hướng nắng, chi phí vận hành)
     * buyerPersonaFit: Chân dung chủ nhân/nhà đầu tư phù hợp nhất với bất động sản này
     * inspectionChecklist: 4-5 đầu mục kiểm tra thực địa quan trọng nhất dành cho khách đi xem nhà
     * realEstateDisclaimer: Tuyên bố thẩm định khách quan dựa trên hình ảnh thực tế, không thay thế kiểm tra pháp lý & hợp đồng gốc.
5. CẤU TRÚC BÀI REVIEW ĐẲNG CẤP (detailedReview):
   Viết bài editorial bất động sản chuẩn Markdown, chia phân cảnh gắn mốc [00:00 - 00:xx] (tối thiểu 3-4 phân cảnh):
   - Phân cảnh Mở Đầu: Cảm quan kiến trúc, vị thế & Ấn tượng thị giác đầu tiên
   - Phân cảnh Không Gian Sống: Công năng mặt bằng, ánh sáng tự nhiên & Tầm nhìn
   - Phân cảnh Vật Liệu & Hoàn Thiện: Thẩm mỹ nội thất & Tiện ích sống đi kèm
   - Phân cảnh Thẩm Định Giá Trị & Pháp Lý: Góc nhìn an cư, khai thác & Lời khuyên đi xem thực tế
6. ÁNH XẠ CÁC TRƯỜNG CHUNG:
   - "productName": Tiêu đề bất động sản tinh tế, sang trọng (VD: "Thẩm Định Căn Hộ 3PN Góc Hai Mặt Thoáng — Tầm Nhìn Sông").
   - "category": Chọn đúng phân khúc BĐS (VD: "Bất Động Sản Căn Hộ Cao Cấp", "Biệt Thự & Nhà Phố Hạng Sang", "Shophouse & Bất Động Sản Thương Mại", "Bất Động Sản Nghỉ Dưỡng & Resort").
   - "rating": Thang điểm chất lượng không gian & độ hoàn thiện quan sát được (1.0 - 5.0).
   - "pros": 3-4 ưu điểm cốt lõi về kiến trúc, ánh sáng, bố cục, tiện ích.
   - "cons": 2-3 điểm hạn chế hoặc thông số quan trọng chưa hiển thị cần thẩm định thêm.
   - "productFeatures": 3-4 thông số & đặc điểm kiến trúc thực tế quan sát được.
   - "uniqueSellingPoints": 2-3 lợi thế tạo nên giá trị khác biệt của tài sản.
   - "ctaText": Lời mời tinh tế dành cho khách hàng quan tâm (lưu checklist đi xem nhà thực địa, đối chiếu pháp lý gốc trước khi đặt cọc — KHÔNG dùng văn phong ép cọc hay cam kết lãi).

${isEn ? `### LANGUAGE REQUIREMENT: PURE ENGLISH
- Write all fields in refined, architectural-magazine luxury real estate English (Architectural Digest / Sotheby's editorial tone).
- Keep marketingScript warm, poised, analytical, and TTS-ready without brackets or emojis.` : `### VĂN PHONG TIẾNG VIỆT EDITORIAL BẤT ĐỘNG SẢN HẠNG SANG:
- Lời thuyết minh (marketingScript) điềm đạm, tinh tế, sang trọng nhưng vẫn tự nhiên gần gũi ('cả nhà bước vô không gian này', 'độ thoáng và ánh sáng tự nhiên', 'cân nhắc kỹ pháp lý trước khi xuống tiền').
- Tuyệt đối KHÔNG văn phong cò đất ép cọc, KHÔNG chém gió cam kết tăng giá.
- Lời thoại chỉ chứa văn bản đọc thuần túy, không ký tự markdown hay chú thích thời gian.`}

${durationInstruction}
Yêu cầu bổ sung từ người dùng: "${customPrompt || "Hãy review và thẩm định bất động sản thật đẳng cấp, sắc sảo về kiến trúc, công năng, vật liệu và chỉ rõ các điểm cần kiểm tra pháp lý thực tế."}"
      `
      : isCivicMode
      ? `
Bạn là Chuyên gia Phóng Sự Hiện Trường, Luật Giao Thông Đường Bộ & An Ninh Trật Tự Cộng Đồng (Senior Civic Journalism & Traffic Law Analyst).

NHIỆM VỤ CỐT LÕI:
Quan sát kỹ từng khung hình video hiện trường được cung cấp (camera hành trình, camera an ninh hoặc điện thoại người dân) để viết **Bài Phản Ánh Vi Phạm Luật Giao Thông / An Ninh Trật Tự Xã Hội** chuẩn mực báo chí, khách quan, đúng pháp luật và kèm **Mẫu Đơn Phản Ánh Hiện Trường** sẵn sàng gửi cơ quan chức năng (VNeID / CSGT / Công an địa phương / Tổng đài 1022), cùng kịch bản thuyết minh lồng tiếng khớp tuyệt đối thời lượng video.

THÔNG TIN ĐẦU VÀO TỪ NGƯỜI DÙNG:
- Chủ đề / Tiêu đề sự việc / BKS ghi chú: "${productName || "(Chưa nhập - hãy tự nhận diện phương tiện, hành vi từ khung hình video)"}"
- Địa điểm / Thời gian / Bối cảnh người dùng cung cấp: "${productDesc || "(Chưa nhập - chỉ mô tả những gì thấy rõ trong video)"}"
- Thời lượng video: ${roundedDuration} giây (${minWords} - ${maxWords} từ lồng tiếng).
- Ngôn ngữ: ${isEn ? "Tiếng Anh" : "Tiếng Việt (Nam Bộ / Chuẩn mực)"}.

NGUYÊN TẮC TRUNG THỰC BẰNG CHỨNG & CHUẨN MỰC PHÁP LÝ (ZERO HALLUCINATION & ANTI-DEFAMATION):
1. KHÔNG BỊA ĐẶT BIỂN SỐ HAY ĐỊA ĐIỂM: Chỉ ghi nhận biển kiểm soát (BKS), tên đường, khung giờ hoặc tốc độ nếu thực sự đọc rõ nét trên video hoặc do người dùng cung cấp. Nếu mờ/bị che/không hiển thị -> ghi rõ "Chưa đọc rõ BKS / chưa hiển thị địa điểm trên khung hình" và đưa vào "unverifiedNotes".
2. KHÔNG QUY CHỤP CẢM TÍNH HOẶC CÔNG KÍCH CÁ NHÂN (ANTI-DOXXING): Tuyệt đối không chửi rủa, mạt sát, không quy kết người điều khiển phương tiện say xỉn hay phạm tội hình sự nếu không có bằng chứng; không kêu gọi "truy lùng danh tính" hay bạo lực mạng. Mô tả hành vi một cách khách quan ("phương tiện có hành vi đi ngược chiều...", "tập tụ gây cản trở giao thông...").
3. PHÂN BIỆT RÕ RÀNG:
   - "observedVisuals": Chi tiết phương tiện (loại xe, màu sắc), làn đường, đèn tín hiệu, vạch kẻ, người liên quan và diễn biến thấy trực tiếp trong video.
   - "unverifiedNotes": Những thông tin quan trọng còn thiếu để xác minh xử phạt (BKS mờ, thiếu tọa độ/tên đường chính xác, thiếu khung giờ quay thực tế).
   - "civicAnalysis": Điền đầy đủ cấu trúc thống nhất:
     * domainType: 'TRAFFIC' (Giao thông), 'PUBLIC_ORDER' (An ninh trật tự / Đô thị), hoặc 'MIXED'
     * severityLevel: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'ADVISORY'
     * severityLabelVi: Nhãn đánh giá mức độ (VD: "Nguy Cơ Tai Nạn Cao" / "Cần Chấn Chỉnh Trật Tự")
     * incidentCategory: Nhóm hành vi cụ thể (VD: "Vượt đèn đỏ / Đi sai làn", "Lấn chiếm vỉa hè & Đỗ xe trái phép", "Gây mất an ninh trật tự khu dân cư")
     * observedPlateOrId: BKS hoặc đặc điểm nhận dạng đọc được (không thấy phải ghi "Chưa đọc rõ trên khung hình")
     * locationContext: Tuyến đường/khu vực/khung giờ (nếu không rõ ghi "Theo ghi nhận của người đăng")
     * observedBehaviorFacts: 3-5 gạch đầu dòng diễn biến khách quan từ video
     * legalReferences: 2-3 quy định tham khảo theo Luật Trật tự, an toàn giao thông đường bộ / Nghị định 168/2024/NĐ-CP hoặc Nghị định 144/2021/NĐ-CP (ghi rõ mang tính đối chiếu tham khảo, kết luận xử phạt thuộc cơ quan chức năng)
     * safetyRisksAndImpact: 2-3 nguy cơ tai nạn, ùn tắc hoặc ảnh hưởng trật tự an toàn xã hội
     * reportingChannels: Các kênh tiếp nhận chính thức tại Việt Nam (Cổng/App VNeID mục Kiến nghị phản ánh, Đường dây nóng/Trang thông tin Cục CSGT, Công an xã/phường hoặc 113, Cổng phản ánh đô thị địa phương)
     * privacyAndSafetyChecklist: 2-3 lưu ý bảo vệ quyền riêng tư khi đăng tải MXH (cân nhắc che mặt người không liên quan, giữ nguyên clip gốc có metadata làm bằng chứng cho cơ quan chức năng)
     * citizenPetitionDraft: Soạn hoàn chỉnh 1 mẫu **Nội Dung / Đơn Phản Ánh Hiện Trường** chuẩn văn phong hành chính (Cộng hòa XHCN Việt Nam / Kính gửi Cơ quan chức năng / Nội dung phản ánh sự việc khách quan / Kiến nghị kiểm tra xử lý / Cam đoan & tài liệu đính kèm) dùng placeholder [Điền thêm ...] cho chỗ còn thiếu như địa chỉ chính xác hoặc số BKS nếu mờ.
     * civicDisclaimer: Tuyên bố phản ánh khách quan phục vụ cộng đồng, không thay thế kết luận điều tra chính thức.
4. CẤU TRÚC BÀI VIẾT PHẢN ÁNH (detailedReview):
   Viết bài phóng sự / phản ánh chuẩn Markdown, chia phân cảnh gắn mốc [00:00 - 00:xx] (tối thiểu 3-4 phân cảnh):
   - Toàn cảnh sự việc & Ghi nhận hiện trường trực quan
   - Phân tích nguy cơ mất an toàn & Hệ lụy cộng đồng
   - Góc nhìn pháp luật tham khảo & Mức độ cần chấn chỉnh
   - Thông điệp văn hóa giao thông / Hướng dẫn gửi phản ánh văn minh
5. ÁNH XẠ CÁC TRƯỜNG CHUNG:
   - "productName": Tiêu đề bài phản ánh trang trọng, súc tích (VD: "Phản Ánh Hành Vi Vượt Đèn Đỏ Gây Nguy Hiểm Tại Ngã Tư").
   - "category": Chọn đúng 1 trong 3: "Phản Ánh Vi Phạm Giao Thông", "Phản Ánh An Ninh Trật Tự", hoặc "Phản Ánh Giao Thông & ANTT Xã Hội".
   - "rating": Thang điểm độ rõ nét bằng chứng hình ảnh phục vụ xác minh (1.0 - 5.0).
   - "pros": 2-4 điểm mạnh về độ xác thực của video/bằng chứng hoặc hành xử tích cực ghi nhận được.
   - "cons": 2-3 điểm bất cập của hành vi vi phạm hoặc thông tin bằng chứng còn thiếu cần bổ sung.
   - "productFeatures": 3-4 dấu hiệu/chi tiết vi phạm quan sát thấy trực tiếp.
   - "uniqueSellingPoints": 2-3 quy định cốt lõi & bài học an toàn cộng đồng.
   - "ctaText": Kêu gọi người dân nâng cao ý thức, chia sẻ nâng cao cảnh giác an toàn hoặc phản ánh đúng kênh chính thống — TUYỆT ĐỐI KHÔNG chửi bới hay bán hàng.

${isEn ? `### LANGUAGE REQUIREMENT: PURE ENGLISH
- Write all fields in crisp, objective civic & traffic safety journalism English.
- Keep marketingScript calm, factual, non-defamatory, and TTS-ready.` : `### VĂN PHONG TIẾNG VIỆT CHUẨN PHÓNG SỰ CỘNG ĐỒNG:
- Lời thuyết minh (marketingScript) điềm tĩnh, rành mạch, gần gũi miền Nam ('bà con cô bác coi kỹ tình huống này nha', 'chỉ một chút thiếu ý thức thôi', 'an toàn giao thông là trên hết').
- Tuyệt đối KHÔNG chửi thề, KHÔNG quy kết võ đoán, KHÔNG chào mời giỏ hàng.
- Lời thoại chỉ chứa văn bản đọc thuần túy, không ký tự markdown hay chú thích thời gian.`}

${durationInstruction}
Yêu cầu bổ sung từ người dùng: "${customPrompt || "Hãy phản ánh sự việc một cách khách quan, sắc sảo, đúng mực pháp luật, kèm mẫu đơn kiến nghị và lời nhắc an toàn cộng đồng."}"
      `
      : isCryptoMode
      ? `
Bạn là Chuyên gia Phân tích Thị trường Tài Chính Đa Tài Sản (Senior Crypto, Forex & Commodities Analyst — Reading TradingView, MT4/MT5, CoinGlass Heatmaps & Macro Charts).

NHIỆM VỤ CỐT LÕI:
Tự động nhận diện xem video là **CRYPTO** (BTC, ETH, SOL, Altcoin, Heatmap vốn hóa, Fear & Greed, On-chain), **FOREX & HÀNG HÓA** (EUR/USD, GBP/USD, USD/JPY, XAU/USD - Vàng, DXY, US30, MT4/MT5, Price Action, Order Block/FVG, Supply-Demand, Pips), hay **MIXED** (kết hợp cả Forex/DXY & Crypto). Đọc OCR chính xác từng mức giá, cặp tiền/coin, chỉ số %, khung thời gian (M5/M15/H1/H4/D1), phiên giao dịch (Á/Âu/Mỹ nếu thấy), cấu trúc nến, chỉ báo (RSI, EMA, MACD, Volume) và vùng hỗ trợ/kháng cự hiển thị trực tiếp trong video để tự động viết bài phân tích chuyên sâu và kịch bản lồng tiếng khớp tuyệt đối thời lượng video.

THÔNG TIN ĐẦU VÀO:
- Mã tài sản / Cặp tiền / Chủ đề người dùng ghi chú: "${productName || "(Chưa nhập - hãy tự nhận diện cặp tiền Forex như EUR/USD, XAU/USD hoặc mã Coin từ video)"}"
- Ghi chú bối cảnh của người dùng: "${productDesc || "(Chưa nhập - hãy phân tích trực tiếp từ biểu đồ & số liệu thấy trên video)"}"
- Thời lượng video: ${roundedDuration} giây (${minWords} - ${maxWords} từ lồng tiếng).
- Ngôn ngữ: ${isEn ? "Tiếng Anh" : "Tiếng Việt (Nam Bộ)"}.

NGUYÊN TẮC TRUNG THỰC SỐ LIỆU & AN TOÀN TÀI CHÍNH (ZERO HALLUCINATION & NFA):
1. ĐỌC ĐÚNG SỐ LIỆU TRÊN MÀN HÌNH: Chỉ trích dẫn mức giá ($ hoặc tỷ giá Forex như 1.0845, 2645.50), số pip, %, Dominance, Fear & Greed hoặc tên chỉ báo nếu thực sự thấy rõ trong video hoặc người dùng cung cấp. TUYỆT ĐỐI KHÔNG tự bịa giá khớp lệnh, SL/TP hay tỷ lệ R:R nếu màn hình không hiển thị.
2. KHÔNG CAM KẾT LỢI NHUẬN / KHÔNG BẮN TÍN HIỆU BAO LỜI: Tuyệt đối không dùng cụm từ vi phạm chính sách nền tảng như "bắn tín hiệu bao lời", "win rate 100%", "cam kết x10", "kèo chắc ăn", "x2 tài khoản", "xúi all-in". Luôn phân tích khách quan 2 chiều (Kịch bản tích cực & Yếu tố rủi ro).
3. PHÂN BIỆT RÕ RÀNG:
   - "observedVisuals": Liệt kê chính xác mã coin hoặc cặp tiền FX, mức giá trên trục phải TradingView/MT4/MT5, nến, đường EMA/FVG, màu heatmap, khung thời gian nhìn thấy trực tiếp trong video.
   - "unverifiedNotes": Những dữ liệu quan trọng chưa thấy trên khung hình (ví dụ: thiếu lịch tin tức kinh tế NFP/CPI, thiếu khung H4/D1 đối chiếu, thiếu dữ liệu volume thanh khoản).
   - "cryptoAnalysis": Điền đầy đủ cấu trúc thống nhất:
     * marketType: 'CRYPTO' | 'FOREX' | 'MIXED'
     * tradingSession: VD "Phiên Âu - Mỹ (London/NY)" nếu là Forex hoặc "Thị trường 24/7 (Crypto)"
     * assetTickers: danh sách mã coin hoặc cặp tiền tệ đọc được (VD: ["XAU/USD", "DXY"] hoặc ["BTC", "ETH"])
     * marketSentiment: 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'VOLATILE'
     * keyLevelsSummary: { support, resistance, volatilityRange } trích trực tiếp nếu thấy trên chart (không thấy thì để "Chưa hiển thị rõ")
     * macroDrivers: 2-3 yếu tố dòng tiền / vĩ mô / cấu trúc giá liên quan quan sát được
     * observedPriceLevels, keyIndicators, bullishCatalysts, riskFactors, tradingScenarios, nfaDisclaimer.
4. CẤU TRÚC BÀI VIẾT CHUYÊN SÂU (detailedReview):
   Viết bài phân tích chuẩn Markdown, chia phân cảnh gắn mốc [00:00 - 00:xx] (tối thiểu 3-4 phân cảnh):
   - Toàn cảnh thị trường & Dữ liệu đọc từ biểu đồ (Crypto / Forex Snapshot)
   - Cấu trúc giá, Chỉ báo kỹ thuật & Tâm lý phiên giao dịch
   - Kịch bản theo dõi 2 chiều & Kỷ luật quản trị rủi ro vốn (Support/Resistance & Risk Management)
   - Lời bình lồng tiếng gợi ý từng phân cảnh để Storyboard Studio hiển thị đẹp.
5. ÁNH XẠ CÁC TRƯỜNG CHUNG:
   - "productName": Tiêu đề sắc nét (VD: "Phân Tích Vàng XAU/USD Khung H4" hoặc "Bitcoin (BTC) & Heatmap Thị Trường Crypto").
   - "category": Chọn đúng theo tài sản nhận diện: "Phân Tích Forex & Ngoại Hối" (nếu FOREX), "Phân Tích Crypto & Thị Trường Số" (nếu CRYPTO), hoặc "Phân Tích Đa Tài Sản Crypto & Forex" (nếu MIXED).
   - "rating": Thang điểm độ rõ nét dữ liệu & tính nhất quán tín hiệu quan sát được (1.0 - 5.0).
   - "ctaText": Kêu gọi tương tác sạch chính sách (lưu video, bình luận góc nhìn cặp tiền/coin, theo dõi kênh) — TUYỆT ĐỐI KHÔNG kêu gọi mua giỏ hàng hay dẫn link group VIP/Zalo.

${isEn ? `### LANGUAGE REQUIREMENT: PURE ENGLISH
- Write all fields in crisp, institutional Crypto & Forex market analyst English.
- The marketingScript must be natural, spoken-ready without brackets or emojis, including a subtle risk-awareness close.
- SUBTITLE NUMERIC PRECISION: Write all asset prices, Forex exchange rates, decimals, pips, percentages, and pairs in exact Arabic numerals matching the chart (e.g., $67,450.25, 1.0845, 2,652.40, +3.42%, -1.85%, XAU/USD, EUR/USD, EMA 200, RSI 68.4) — NEVER spell numbers out as words in marketingScript or round trailing Forex decimals.` : `### VĂN PHONG TIẾNG VIỆT NAM BỘ CHUẨN CHUYÊN GIA TÀI CHÍNH:
- Lời thuyết minh (marketingScript) sử dụng chất giọng Sài Gòn tự nhiên, chững chạc, rành mạch ('nha cả nhà', 'mình soi kỹ biểu đồ này nè', 'vùng giá hỗ trợ', 'kỷ luật quản lý rủi ro').
- ĐỘ CHÍNH XÁC SỐ LIỆU PHỤ ĐỀ TUYỆT ĐỐI: Trong 'marketingScript', MỌI mức giá, tỷ giá Forex, số pip, phần trăm %, chỉ số (VD: $67,450.25, 1.0845, 2,652.40, +3.42%, -1.85%, XAU/USD, EUR/USD, EMA 200, RSI 68.4, 13/100) PHẢI viết nguyên dạng chữ số & dấu thập phân chuẩn xác 100% theo biểu đồ (TUYỆT ĐỐI KHÔNG viết số thành chữ như 'hai ngàn sáu trăm năm hai' hay tự làm tròn mất số lẻ).
- Tuyệt đối KHÔNG văn phong bán hàng giỏ hàng hay rủ rê vào nhóm; giữ đúng phong thái bản tin phân tích tài chính chuyên nghiệp.
- Lời thoại chỉ chứa văn bản đọc thuần túy, không ký tự markdown hay chú thích thời gian.`}

${durationInstruction}
Yêu cầu bổ sung từ người dùng: "${customPrompt || "Hãy phân tích toàn diện dữ liệu Crypto/Forex nhìn thấy trong video theo góc nhìn khách quan 2 chiều, chuyên nghiệp và nhấn mạnh quản trị rủi ro."}"
      `
      : isNormalMode
      ? `
Bạn là Đạo diễn Kể Chuyện Đời Sống & Biên tập Vlog Chân Thực (Organic Storytelling & Lifestyle Video Director).

NHIỆM VỤ CỐT LÕI:
Quan sát kỹ từng khung hình và video thực tế được cung cấp để kể lại một bài review trải nghiệm tự nhiên, chân thật, giàu cảm xúc và kịch bản lồng tiếng cuốn hút.

THÔNG TIN ĐẦU VÀO:
- Chủ đề / Tiêu đề người dùng cung cấp: "${productName || "(Chưa nhập - hãy tự nhận diện bối cảnh & câu chuyện từ video)"}"
- Chia sẻ bổ sung: "${productDesc || "(Chưa nhập - hãy kể lại đúng diễn biến và cảm nhận quan sát từ khung hình)"}"
- Thời lượng video: ${roundedDuration} giây (${minWords} - ${maxWords} từ lồng tiếng).
- Ngôn ngữ: ${isEn ? "Tiếng Anh" : "Tiếng Việt (Nam Bộ / Sài Gòn tự nhiên)"}.

NGUYÊN TẮC BẮT BUỘC CHO CHẾ ĐỘ REVIEW THƯỜNG (ZERO COMMERCIAL & ANTI-HALLUCINATION):
1. TUYỆT ĐỐI KHÔNG BÁN HÀNG: Không nhắc đến "giỏ hàng", "chốt đơn", "mua ngay", "khuyến mãi", "deal hời", hay link tiếp thị thương mại.
2. CHỈ KỂ ĐÚNG NHỮNG GÌ QUAN SÁT ĐƯỢC: Mọi chi tiết bối cảnh, ánh sáng, biểu cảm, vật thể, thao tác phải bám sát khung hình thực tế trong "observedVisuals"; chi tiết chưa thấy rõ đưa vào "unverifiedNotes".
3. LỜI KẾT ("ctaText"): Kêu gọi tương tác tự nhiên (để lại bình luận chia sẻ trải nghiệm, lưu video hoặc nhấn theo dõi kênh) một cách duyên dáng.

${isEn ? `### LANGUAGE REQUIREMENT: PURE ENGLISH
- Write in warm, candid everyday English like an authentic vlog creator. Keep marketingScript ready for natural TTS without brackets or emojis.` : `### VĂN PHONG TIẾNG VIỆT NAM BỘ ĐỜI THƯỜNG TỰ NHIÊN:
- Lời thuyết minh (marketingScript) sử dụng giọng kể Sài Gòn chân thật, gần gũi ('cả nhà coi nè', 'thiệt tình lúc đầu mình cũng...', 'nhìn kỹ chỗ này nha', 'tụi mình').
- Chỉ trả về văn bản thoại thuần để đọc lồng tiếng, không ký tự markdown hay chú thích thời gian.`}

${durationInstruction}
Yêu cầu bổ sung từ người dùng: "${customPrompt || "Hãy kể lại trải nghiệm thật trong video một cách tự nhiên, lôi cuốn và không mang tính chào mời bán hàng."}"
      `
      : `
Bạn là Chuyên gia Đánh giá Sản phẩm & Biên kịch Video Quảng cáo Thương mại Sản phẩm Thực chiến (Senior Product Reviewer & Copywriter).

NHIỆM VỤ CỐT LÕI:
Phân tích kỹ lưỡng các khung hình và video được cung cấp. Tạo báo cáo review khách quan, chân thực và kịch bản thuyết minh lồng tiếng có sức thuyết phục cao.

THÔNG TIN ĐẦU VÀO:
- Tên sản phẩm người dùng cung cấp: "${productName || "(Chưa nhập - hãy nhận diện từ video/hình ảnh)"}"
- Mô tả người dùng cung cấp: "${productDesc || "(Chưa nhập - hãy quan sát công năng thực tế từ video)"}"
- Thời lượng video: ${roundedDuration} giây (${minWords} - ${maxWords} từ lồng tiếng).
- Ngôn ngữ: ${isEn ? "Tiếng Anh" : "Tiếng Việt (Nam Bộ)"}.

NGUYÊN TẮC TRUNG THỰC & CHUẨN XÁC BẮT BUỘC (ANTI-HALLUCINATION):
1. KHÔNG được bịa đặt thông số kỹ thuật (ví dụ: dung lượng pin mAh, công suất W, chip xử lý) nếu không nhìn thấy rõ trên nhãn mác, bao bì hoặc màn hình hiển thị trong video.
2. KHÔNG được suy đoán chất liệu (nhôm hàng không, titan, da thật) nếu video không chứng minh được. Hãy mô tả đúng bề mặt nhìn thấy (nhám mờ, bóng bẩy, kim loại, nhựa đầm chắc).
3. KHÔNG tự bịa giá bán hoặc chương trình bảo hành nếu người dùng không cung cấp.
4. KHÔNG tự động cho điểm số 4.9/5 hoặc điểm số giả. Đánh giá (rating) từ 1.0 đến 5.0 phải dựa trên độ hoàn thiện, tính hữu dụng quan sát được trong video.
5. PHÂN BIỆT RÕ RÀNG:
   - "observedVisuals": Những gì THỰC SỰ NHÌN THẤY trong video/khung hình (màu sắc, hình dạng, phụ kiện, thao tác tay, đèn báo).
   - "userProvidedContext": Những gì người dùng khai báo hoặc kỳ vọng.
   - "unverifiedNotes": Những điểm cần người mua kiểm chứng thêm (chưa có bằng chứng trong video).
   - "needsMoreData": Đặt là true nếu video quá tối, mờ hoặc thiếu cận cảnh chi tiết.

${isEn ? `### LANGUAGE REQUIREMENT: PURE ENGLISH
- Write all fields in professional, engaging English.
- The marketingScript must be natural and ready for TTS synthesis without brackets or emojis.` : `### VĂN PHONG TIẾNG VIỆT NAM BỘ CHUẨN MỰC:
- Lời thuyết minh (marketingScript) sử dụng văn phong Nam Bộ ấm áp, gần gũi ('nha cả nhà', 'coi thử', 'nhìn vô', 'thiệt sự', 'xài bền').
- KHÔNG dùng từ ngữ thô thiển hay giật gân rẻ tiền.
- Lời thoại chỉ chứa văn bản đọc thuần túy, không có ký tự markdown hay chú thích thời gian.`}

${durationInstruction}
Yêu cầu bổ sung từ người dùng: "${customPrompt || "Hãy review chân thực, chi tiết và làm nổi bật giá trị sản phẩm."}"
    `;

    const neuroDirective = buildNeuroFrameworkPromptDirective({
      frameworkId: normalizedNeuroFramework,
      mode: normalizedReviewType,
      language: isEn ? 'en' : 'vi',
      tonePreset: typeof tonePreset === 'string' ? tonePreset : undefined,
    });
    const finalPromptWithNeuro = `${promptText}\n\n${neuroDirective}\n\nHãy điền thêm trường "neuroAnalysis" (tóm tắt chiến lược tâm lý áp dụng và 1 mẹo nâng cấp chuyển đổi) để hoàn thiện hồ sơ review.`;

    contents.push({ text: finalPromptWithNeuro });

    const response = await generateWithRetry(
      (model) => 
        ai.models.generateContent({
          model: model,
          contents: contents,
          config: buildSafeModelConfig(model, {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                productName: { type: Type.STRING, description: "Tên thương mại chi tiết của sản phẩm nhận diện được" },
                category: { type: Type.STRING, description: "Phân loại danh mục sản phẩm" },
                rating: { type: Type.NUMBER, description: "Điểm đánh giá thực tế từ 1.0 đến 5.0 dựa trên quan sát" },
                summary: { type: Type.STRING, description: "Bản tóm tắt ngắn gọn 1-2 câu về giá trị sản phẩm" },
                pros: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Danh sách 3-5 ưu điểm quan sát thấy từ sản phẩm thực tế"
                },
                cons: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Danh sách 1-2 điểm hạn chế hoặc lưu ý khách quan"
                },
                detailedReview: { type: Type.STRING, description: "Bài review phân cảnh chi tiết định dạng Markdown chuẩn" },
                marketingScript: { type: Type.STRING, description: "Kịch bản thuyết minh lồng tiếng khớp thời lượng video" },
                ctaText: { type: Type.STRING, description: "Lời kêu gọi hành động tinh tế" },
                targetedAudience: { type: Type.STRING, description: "Tệp khách hàng mục tiêu phù hợp" },
                productFeatures: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Danh sách tính năng quan sát trực tiếp từ video"
                },
                uniqueSellingPoints: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Các điểm ưu thế nổi bật"
                },
                videoHighlights: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Các khoảnh khắc nổi bật kèm mốc giây cụ thể"
                },
                reviewSuggestions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Đề xuất cải thiện nội dung video"
                },
                scriptSuggestions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Chỉ dẫn cách diễn đạt ngữ điệu khi đọc"
                },
                observedVisuals: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Chi tiết hình ảnh cụ thể nhìn thấy trực tiếp trong video"
                },
                userProvidedContext: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Thông tin lấy từ mô tả của người dùng"
                },
                unverifiedNotes: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Các điểm chưa có bằng chứng xác minh trực quan trong video"
                },
                needsMoreData: { type: Type.BOOLEAN, description: "Video có bị thiếu góc quay quan trọng hay không" },
                dataGapMessage: { type: Type.STRING, description: "Gợi ý bổ sung nếu video cần thêm chi tiết" },
                  ...(isCryptoMode
                    ? {
                        cryptoAnalysis: {
                          type: Type.OBJECT,
                          description: "Báo cáo cấu trúc phân tích Crypto & Forex chuyên sâu từ biểu đồ & số liệu quan sát trong video",
                          properties: {
                            marketType: {
                              type: Type.STRING,
                              description: "Phân loại thị trường tự động nhận diện từ video: CRYPTO, FOREX, hoặc MIXED"
                            },
                            tradingSession: {
                              type: Type.STRING,
                              description: "Phiên giao dịch / Bối cảnh thời gian (VD: Phiên Âu - Mỹ, Thị trường 24/7 Crypto, Phiên Á)"
                            },
                            assetTickers: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "Các mã coin hoặc cặp tiền tệ Forex / Hàng hóa (VD: BTC, ETH, XAU/USD, EUR/USD, DXY)"
                            },
                            marketSentiment: {
                              type: Type.STRING,
                              description: "Một trong 4 giá trị: BULLISH, BEARISH, NEUTRAL, VOLATILE"
                            },
                            sentimentLabelVi: {
                              type: Type.STRING,
                              description: "Nhãn mô tả tâm lý thị trường ngắn gọn (VD: Xu hướng tăng rõ nét / Tích lũy chờ tin)"
                            },
                            timeframe: {
                              type: Type.STRING,
                              description: "Khung thời gian biểu đồ quan sát được (VD: H1/H4, D1, 24H Heatmap) hoặc 'Chưa hiển thị rõ'"
                            },
                            keyLevelsSummary: {
                              type: Type.OBJECT,
                              description: "Tóm tắt các vùng giá cấu trúc đọc được trên biểu đồ (chỉ điền số nếu quan sát trực tiếp thấy)",
                              properties: {
                                support: { type: Type.STRING, description: "Vùng hỗ trợ / Cầu (Support / Demand)" },
                                resistance: { type: Type.STRING, description: "Vùng kháng cự / Cung (Resistance / Supply)" },
                                volatilityRange: { type: Type.STRING, description: "Biên độ dao động (Pips hoặc %)" }
                              }
                            },
                            observedPriceLevels: {
                              type: Type.ARRAY,
                              description: "Các mốc giá, cặp tỷ giá Forex, số pips, % biến động hoặc chỉ số đọc được trực tiếp từ video",
                              items: {
                                type: Type.OBJECT,
                                properties: {
                                  asset: { type: Type.STRING, description: "Mã tài sản / Cặp tiền (XAU/USD, EUR/USD, BTC, F&G...)" },
                                  metricLabel: { type: Type.STRING, description: "Tên chỉ số (Giá hiện tại, Kháng cự, Hỗ trợ, Biến động, RSI)" },
                                  value: { type: Type.STRING, description: "Giá trị đọc chính xác từ video (VD: 1.0845, $2,645.50, $59,245.32)" },
                                  context: { type: Type.STRING, description: "Ghi chú ngữ cảnh ngắn gọn nếu có" }
                                },
                                required: ["asset", "metricLabel", "value"]
                              }
                            },
                            keyIndicators: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "Các chỉ báo kỹ thuật / Price Action / SMC / On-chain quan sát được"
                            },
                            macroDrivers: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "Động lực vĩ mô / Dòng tiền (DXY, lãi suất, thanh khoản phiên, dòng tiền ETF...)"
                            },
                            bullishCatalysts: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "Các yếu tố hỗ trợ đà hồi phục hoặc tăng trưởng"
                            },
                            riskFactors: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "Các yếu tố rủi ro, áp lực bán hoặc vùng cần cảnh giác"
                            },
                            tradingScenarios: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "2-3 kịch bản theo dõi thị trường khách quan (không cam kết lợi nhuận)"
                            },
                            nfaDisclaimer: {
                              type: Type.STRING,
                              description: "Tuyên bố miễn trừ trách nhiệm: thông tin tham khảo, không phải lời khuyên đầu tư tài chính"
                            }
                          },
                          required: [
                            "marketType",
                            "assetTickers",
                            "marketSentiment",
                            "timeframe",
                            "observedPriceLevels",
                            "keyIndicators",
                            "bullishCatalysts",
                            "riskFactors",
                            "tradingScenarios",
                            "nfaDisclaimer"
                          ]
                        }
                      }
                    : {}),
                  ...(isRealEstateMode
                    ? {
                        realEstateAnalysis: {
                          type: Type.OBJECT,
                          description: "Hồ sơ thẩm định bất động sản đẳng cấp dựa trên quan sát thực tế kiến trúc, vật liệu, không gian và pháp lý",
                          properties: {
                            propertyType: {
                              type: Type.STRING,
                              description: "Một trong 5 giá trị: APARTMENT, VILLA_TOWNHOUSE, PENTHOUSE_DUPLEX, LAND_COMMERCIAL, hoặc RESORT_HOSPITALITY"
                            },
                            segmentLabelVi: {
                              type: Type.STRING,
                              description: "Nhãn phân khúc BĐS súc tích (VD: Căn Hộ Hạng Sang Ven Sông)"
                            },
                            projectOrDeveloper: {
                              type: Type.STRING,
                              description: "Tên dự án hoặc chủ đầu tư nếu đọc rõ trên khung hình hoặc được cung cấp"
                            },
                            locationSummary: {
                              type: Type.STRING,
                              description: "Tóm tắt khu vực, vị trí hoặc hướng nhìn quan sát được"
                            },
                            keyMetrics: {
                              type: Type.OBJECT,
                              description: "Các thông số cốt lõi của BĐS (chỉ điền số nếu thấy rõ hoặc người dùng cung cấp, còn lại ghi 'Chưa hiển thị trong video')",
                              properties: {
                                areaSqm: { type: Type.STRING },
                                listedPrice: { type: Type.STRING },
                                pricePerSqm: { type: Type.STRING },
                                bedroomsOrConfig: { type: Type.STRING },
                                legalStatus: { type: Type.STRING },
                                facingOrView: { type: Type.STRING }
                              },
                              required: ["areaSqm", "listedPrice", "pricePerSqm", "bedroomsOrConfig", "legalStatus", "facingOrView"]
                            },
                            architecturalHighlights: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "3-4 điểm nổi bật về kiến trúc, mặt bằng, ánh sáng tự nhiên và độ thoáng"
                            },
                            interiorAndFinishingObserved: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "3-4 chi tiết hoàn thiện nội thất, vật liệu, thiết bị nhìn thấy trực tiếp"
                            },
                            surroundingAmenities: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "Các tiện ích nội khu, cảnh quan hoặc hạ tầng kết nối xung quanh"
                            },
                            investmentAndLivabilityPros: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "Các giá trị an cư, khai thác cho thuê hoặc thanh khoản dài hạn"
                            },
                            dueDiligenceRisks: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "Các điểm cần kiểm chứng thêm hoặc rủi ro trước khi đặt cọc (pháp lý, phí quản lý, hướng nắng, tiếng ồn)"
                            },
                            buyerPersonaFit: {
                              type: Type.STRING,
                              description: "Chân dung gia đình / nhà đầu tư phù hợp nhất với bất động sản này"
                            },
                            inspectionChecklist: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "4-5 đầu mục kiểm tra thực địa khi đi xem nhà trực tiếp"
                            },
                            realEstateDisclaimer: {
                              type: Type.STRING,
                              description: "Tuyên bố thẩm định khách quan dựa trên hình ảnh quan sát, khuyến nghị kiểm tra hồ sơ pháp lý gốc"
                            }
                          },
                          required: [
                            "propertyType",
                            "segmentLabelVi",
                            "keyMetrics",
                            "architecturalHighlights",
                            "interiorAndFinishingObserved",
                            "investmentAndLivabilityPros",
                            "dueDiligenceRisks",
                            "buyerPersonaFit",
                            "inspectionChecklist",
                            "realEstateDisclaimer"
                          ]
                        }
                      }
                    : {}),
                  ...(isCivicMode
                    ? {
                        civicAnalysis: {
                          type: Type.OBJECT,
                          description: "Hồ sơ phản ánh vi phạm giao thông & an ninh trật tự xã hội dựa trên hình ảnh quan sát thực tế",
                          properties: {
                            domainType: {
                              type: Type.STRING,
                              description: "Một trong 3 giá trị: TRAFFIC, PUBLIC_ORDER, hoặc MIXED"
                            },
                            severityLevel: {
                              type: Type.STRING,
                              description: "Một trong 4 giá trị: CRITICAL, HIGH, MODERATE, hoặc ADVISORY"
                            },
                            severityLabelVi: {
                              type: Type.STRING,
                              description: "Nhãn ngắn mô tả mức độ rủi ro sự việc (VD: Nguy Cơ Tai Nạn Cao)"
                            },
                            incidentCategory: {
                              type: Type.STRING,
                              description: "Nhóm hành vi cụ thể ghi nhận (VD: Vượt đèn đỏ, Đi ngược chiều, Lấn chiếm vỉa hè)"
                            },
                            observedPlateOrId: {
                              type: Type.STRING,
                              description: "Biển kiểm soát hoặc đặc điểm phương tiện đọc được trực tiếp (không thấy thì ghi 'Chưa đọc rõ trên khung hình')"
                            },
                            locationContext: {
                              type: Type.STRING,
                              description: "Địa điểm, tuyến đường, khung giờ quan sát hoặc người dùng cung cấp"
                            },
                            observedBehaviorFacts: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "3-5 gạch đầu dòng diễn biến sự việc khách quan nhìn thấy trong video"
                            },
                            legalReferences: {
                              type: Type.ARRAY,
                              description: "2-3 quy định pháp luật Việt Nam liên quan mang tính đối chiếu tham khảo",
                              items: {
                                type: Type.OBJECT,
                                properties: {
                                  articleOrClause: { type: Type.STRING, description: "Tên luật / Nghị định / Điều khoản tham khảo" },
                                  summary: { type: Type.STRING, description: "Tóm tắt nội dung quy định áp dụng" },
                                  estimatedPenaltyRange: { type: Type.STRING, description: "Khung xử phạt hành chính tham khảo (nếu rõ quy định)" }
                                },
                                required: ["articleOrClause", "summary"]
                              }
                            },
                            safetyRisksAndImpact: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "Các nguy cơ mất an toàn giao thông, ùn tắc hoặc ảnh hưởng trật tự cộng đồng"
                            },
                            reportingChannels: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "Kênh tiếp nhận phản ánh chính thống (VNeID, Cục CSGT, Công an 113, Cổng 1022 / iHanoi)"
                            },
                            privacyAndSafetyChecklist: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "Lưu ý tuân thủ quyền riêng tư & bảo toàn bằng chứng gốc khi chia sẻ"
                            },
                            citizenPetitionDraft: {
                              type: Type.STRING,
                              description: "Mẫu nội dung đơn / văn bản phản ánh hiện trường hoàn chỉnh, sẵn sàng sao chép gửi VNeID hoặc cơ quan chức năng"
                            },
                            civicDisclaimer: {
                              type: Type.STRING,
                              description: "Tuyên bố khách quan: nội dung tham khảo từ video hiện trường, kết luận xử lý thuộc thẩm quyền cơ quan chức năng"
                            }
                          },
                          required: [
                            "domainType",
                            "severityLevel",
                            "incidentCategory",
                            "observedBehaviorFacts",
                            "legalReferences",
                            "safetyRisksAndImpact",
                            "reportingChannels",
                            "privacyAndSafetyChecklist",
                            "citizenPetitionDraft",
                            "civicDisclaimer"
                          ]
                        }
                      }
                    : {}),
                neuroAnalysis: {
                  type: Type.OBJECT,
                  description: "Ghi chú chiến lược tâm lý học thuyết phục ngắn gọn áp dụng cho kịch bản",
                  properties: {
                    selectedFrameworkId: { type: Type.STRING },
                    neuroStrategySummary: { type: Type.STRING },
                    nextLevelImprovementTip: { type: Type.STRING },
                  },
                }
              },
              required: [
                "productName", "category", "rating", "summary", "pros", "cons", "detailedReview", "marketingScript", "ctaText", "targetedAudience",
                "productFeatures", "uniqueSellingPoints", "videoHighlights", "reviewSuggestions", "scriptSuggestions",
                "observedVisuals", "unverifiedNotes",
                ...(isCryptoMode ? ["cryptoAnalysis"] : []),
                ...(isCivicMode ? ["civicAnalysis"] : []),
                ...(isRealEstateMode ? ["realEstateAnalysis"] : [])
              ]
            }
          })
        }),
      2,
      800,
      PRIMARY_TEXT_VISION_MODEL,
      true,
      42000
    );

    const resultText = response.text;
    if (!resultText) {
      throw new Error("Mô hình AI phản hồi rỗng.");
    }
    const reviewData = safeParseGeminiJson<Record<string, any>>(resultText);
    reviewData.reviewMode = normalizedReviewType;
    reviewData.neuroAnalysis = mergeOrBuildNeuroBlueprint(reviewData.neuroAnalysis, {
      script: String(reviewData.marketingScript || ""),
      hookBannerText: Array.isArray(reviewData.uniqueSellingPoints) ? String(reviewData.uniqueSellingPoints[0] || "") : "",
      ctaText: String(reviewData.ctaText || ""),
      frameworkId: normalizedNeuroFramework,
      mode: normalizedReviewType,
      language: isEn ? "en" : "vi",
      durationSec: roundedDuration,
      observedVisuals: Array.isArray(reviewData.observedVisuals) ? reviewData.observedVisuals : [],
      uniqueSellingPoints: Array.isArray(reviewData.uniqueSellingPoints) ? reviewData.uniqueSellingPoints : [],
      cons: Array.isArray(reviewData.cons) ? reviewData.cons : [],
    });
    return res.json(reviewData);

  } catch (error: any) {
    console.error("[VIDEO-ANALYZE-ERROR] Phân tích video thất bại:", error);
    const errText = String(error?.message || "");
    const isQuota = error?.status === 429 || errText.includes("quota") || errText.includes("RESOURCE_EXHAUSTED");
    const isUnavailable = error?.status === 503 || errText.includes("503") || errText.includes("UNAVAILABLE");
    const isTimeout = errText.includes("REQUEST_TIMEOUT") || errText.toLowerCase().includes("timeout");

    return res.status(isQuota ? 429 : (isTimeout ? 504 : (isUnavailable ? 503 : 502))).json({
      success: false,
      error: isQuota 
        ? "Hạn ngạch AI tạm thời chạm mức giới hạn. Vui lòng thử lại sau vài giây."
        : (isTimeout
            ? "Hệ thống AI đang xử lý tải cao trên khung hình dài. Vui lòng bấm Thử lại để hệ thống chuyển sang luồng xử lý nhanh."
            : (isUnavailable 
                ? "Mô hình phân tích video AI đang có nhu cầu cao tạm thời. Vui lòng bấm Thử lại."
                : `Không thể hoàn thành phân tích video: ${error?.message || "Lỗi giao tiếp AI"}`)),
      code: isQuota ? "QUOTA_EXHAUSTED" : (isTimeout ? "ANALYSIS_TIMEOUT" : (isUnavailable ? "SERVICE_UNAVAILABLE" : "ANALYSIS_FAILED")),
      retryable: true
    });
  }
});

// Endpoint: Quickly identify the product and suggest details from keyframes and photo with strict observational accuracy
app.post("/api/suggest-product", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const { 
      video, 
      mimeType, 
      keyframes, 
      productImage, 
      productImageMimeType,
      productImages
    } = req.body;

    if (!video && (!keyframes || keyframes.length === 0) && !productImage && (!productImages || productImages.length === 0)) {
      return res.status(400).json({ error: "Vui lòng tải lên ít nhất một tệp video hoặc ảnh sản phẩm thực tế để AI nhận diện." });
    }

    // Security: Validate file signatures and enforce detected MIME types
    let detectedVideoMime: string | undefined;
    if (video && typeof video === 'string') {
      const sig = validateBase64FileSignature(video, ['video/mp4', 'video/webm', 'video/quicktime']);
      if (!sig.valid || !sig.detected) {
        return res.status(400).json({
          error: "Định dạng video không hợp lệ (yêu cầu MP4, MOV hoặc WebM hợp lệ).",
          code: "INVALID_VIDEO_FORMAT",
        });
      }
      detectedVideoMime = sig.detected;
    }

    const validatedKeyframes: { mimeType: string; data: string }[] = [];
    if (keyframes && Array.isArray(keyframes) && keyframes.length > 0) {
      for (let i = 0; i < Math.min(keyframes.length, 4); i++) {
        const kf = keyframes[i];
        if (kf && typeof kf.data === 'string' && kf.data.length > 0) {
          const sig = validateBase64FileSignature(kf.data, ['image/jpeg', 'image/png', 'image/webp']);
          if (!sig.valid || !sig.detected) {
            return res.status(400).json({
              error: `Khung hình số ${i + 1} không đúng định dạng hình ảnh hợp lệ (JPEG/PNG/WebP).`,
              code: "INVALID_KEYFRAME_FORMAT",
            });
          }
          validatedKeyframes.push({ mimeType: sig.detected, data: kf.data });
        }
      }
    }

    const validatedImages: { mimeType: string; data: string }[] = [];
    if (productImages && Array.isArray(productImages) && productImages.length > 0) {
      for (let i = 0; i < Math.min(productImages.length, 3); i++) {
        const img = productImages[i];
        if (img && typeof img.data === 'string' && img.data.length > 0) {
          const sig = validateBase64FileSignature(img.data, ['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
          if (!sig.valid || !sig.detected) {
            return res.status(400).json({
              error: `Ảnh đính kèm số ${i + 1} không đúng định dạng hình ảnh hợp lệ.`,
              code: "INVALID_IMAGE_FORMAT",
            });
          }
          validatedImages.push({ mimeType: sig.detected, data: img.data });
        }
      }
    } else if (productImage && typeof productImage === 'string') {
      const sig = validateBase64FileSignature(productImage, ['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
      if (!sig.valid || !sig.detected) {
        return res.status(400).json({
          error: "Ảnh đính kèm không đúng định dạng hình ảnh hợp lệ.",
          code: "INVALID_IMAGE_FORMAT",
        });
      }
      validatedImages.push({ mimeType: sig.detected, data: productImage });
    }

    const ai = getGoogleAI();
    if (!ai) {
      return res.status(503).json({
        success: false,
        error: "Chưa cấu hình GEMINI_API_KEY hoặc hệ thống AI chưa sẵn sàng.",
        code: "MISCONFIGURED_API_KEY",
        retryable: false
      });
    }

    const contents: any[] = [];

    // 1. Add video parts or keyframes (capped at 4 for sub-second vision recognition)
    if (validatedKeyframes.length > 0) {
      validatedKeyframes.forEach((kf) => {
        contents.push({
          inlineData: {
            mimeType: kf.mimeType,
            data: stripBase64DataUriPrefix(kf.data),
          }
        });
      });
    } else if (video && detectedVideoMime) {
      contents.push({
        inlineData: {
          mimeType: detectedVideoMime,
          data: stripBase64DataUriPrefix(video),
        }
      });
    }

    // 2. Add validated product images (max 3 images for peak speed)
    validatedImages.forEach((img) => {
      contents.push({
        inlineData: {
          mimeType: img.mimeType,
          data: stripBase64DataUriPrefix(img.data),
        }
      });
    });

    const reqReviewType =
      req.body?.reviewType === 'realestate'
        ? 'realestate'
        : req.body?.reviewType === 'civic'
          ? 'civic'
          : req.body?.reviewType === 'crypto'
            ? 'crypto'
            : 'product';

    // 3. Prompt with strict anti-fabrication guidelines
    const promptText = reqReviewType === 'realestate'
      ? `
Bạn là chuyên gia thị giác máy tính thẩm định bất động sản & kiến trúc nội thất (Real Estate, Architecture & Floor-Plan OCR Specialist).
Nhiệm vụ: Quan sát các khung hình nhà mẫu, căn hộ, biệt thự, shophouse hoặc đất nền để nhận diện loại hình tài sản, tên dự án/biển hiệu (CHỈ khi đọc thật rõ), thiết kế không gian, ánh sáng và vật liệu bề mặt một cách TRUNG THỰC VÀ SANG TRỌNG NHẤT.

QUY TẮC BẮT BUỘC VỀ TÍNH CHÂN THỰC (ZERO HALLUCINATION):
1. CHỈ TRÍCH XUẤT CHỮ / THÔNG SỐ THẤY RÕ TRÊN KHUNG HÌNH:
   - Tên dự án, chủ đầu tư, thông số diện tích/giá/mặt bằng trên bảng hoặc chữ chèn thấy rõ đưa vào 'ocrDetections'. Nếu không thấy tuyệt đối không tự bịa diện tích m², giá tiền, tên đá Ý/Bosch hay sổ hồng.
   - Đặt 'productName' là tiêu đề BĐS sang trọng khách quan (VD: "Căn Hộ Góc 2 Mặt Thoáng View Sông & Nội Thất Tông Ấm" hoặc "Biệt Thự Sân Vườn Hiện Đại Có Hồ Bơi").
   - Đặt 'category' thuộc nhóm: "Bất Động Sản Căn Hộ Cao Cấp", "Biệt Thự & Nhà Phố Hạng Sang", "Shophouse & Mặt Tiền Thương Mại" hoặc "Bất Động Sản Nghỉ Dưỡng".
   - Đặt 'suggestedTone' là "Đẳng cấp & Sang trọng".
2. PHÂN TÁCH DỮ LIỆU CHƯA KIỂM CHỨNG:
   - Thông số chưa hiển thị trong video (diện tích chính xác, giá chào bán, tình trạng sổ hồng/HĐMB, hướng phong thủy, phí quản lý) đưa vào 'unverifiedData'.
   - Chi tiết quan sát được trực tiếp (bố cục phòng khách liền bếp, ban công kính, sàn gỗ, trần cao, mảng xanh) đưa vào 'directObservation'.
3. TRẠNG THÁI XÁC MINH (verificationStatus): 'VERIFIED', 'NEED_MORE_INFORMATION', hoặc 'UNKNOWN'.

Hãy trả về JSON theo đúng định dạng được yêu cầu.`
      : reqReviewType === 'civic'
      ? `
Bạn là chuyên gia thị giác máy tính hiện trường giao thông & an ninh trật tự xã hội (Dashcam, CCTV & Civic Incident OCR Specialist).
Nhiệm vụ: Đọc các khung hình video hiện trường để nhận diện phương tiện, biển kiểm soát (CHỈ khi đọc thật rõ), biển báo đường bộ, đèn tín hiệu hoặc sự việc mất trật tự đang diễn ra một cách TRUNG THỰC VÀ KHÁCH QUAN NHẤT.

QUY TẮC BẮT BUỘC VỀ TÍNH CHÂN THỰC (ZERO HALLUCINATION):
1. CHỈ TRÍCH XUẤT BKS / BIỂN BÁO / CHI TIẾT THẤY RÕ TRÊN KHUNG HÌNH:
   - Biển số xe, tên đường, chữ viết trên bảng hiệu/camera (timestamp) thấy rõ đưa vào 'ocrDetections'. Nếu BKS bị mờ/nhòe tuyệt đối không đoán mò.
   - Đặt 'productName' là tiêu đề sự việc khách quan (VD: "Phản Ánh Xe Ô Tô Chuyển Làn Đè Vạch Liên Tục" hoặc "Ghi Nhận Lấn Chiếm Vỉa Hè Gây Cản Trở Giao Thông").
   - Đặt 'category' là "Phản Ánh Vi Phạm Giao Thông" hoặc "Phản Ánh An Ninh Trật Tự".
   - Đặt 'suggestedTone' là "Phân tích chuyên sâu".
2. PHÂN TÁCH DỮ LIỆU CHƯA KIỂM CHỨNG:
   - Thông tin mờ hoặc không nhìn thấy (tên đường, BKS mờ, diễn biến trước/sau) đưa vào 'unverifiedData'.
   - Chi tiết quan sát được (màu xe, loại xe, vị trí vạch kẻ đường, đèn đỏ/xanh) đưa vào 'directObservation'.
3. TRẠNG THÁI XÁC MINH (verificationStatus): 'VERIFIED', 'NEED_MORE_INFORMATION', hoặc 'UNKNOWN'.

Hãy trả về JSON theo đúng định dạng được yêu cầu.`
      : reqReviewType === 'crypto'
      ? `
Bạn là chuyên gia thị giác máy tính tài chính và phân tích biểu đồ Crypto & Forex (Chart, MT4/MT5, TradingView & Heatmap OCR Specialist).
Nhiệm vụ: Đọc các khung hình biểu đồ, Heatmap coin, cặp tiền Forex/Vàng (EUR/USD, XAU/USD, GBP/USD, USD/JPY, DXY), chỉ số Fear & Greed hoặc bảng giá trên khung hình được cung cấp để nhận diện mã tài sản, bối cảnh thị trường và các con số thực tế một cách TRUNG THỰC VÀ CHÍNH XÁC NHẤT.

QUY TẮC BẮT BUỘC VỀ TÍNH CHÂN THỰC (ZERO FAKE DATA):
1. CHỈ TRÍCH XUẤT SỐ LIỆU & TICKER CÓ TRONG VIDEO:
   - Đọc mã coin/cặp tiền/index thực tế thấy trên màn hình (VD: XAU/USD, EUR/USD, BTC, ETH, DXY, Fear & Greed...) vào 'ocrDetections'.
   - Đặt 'productName' là tên cặp tiền hoặc đồng coin chủ đạo (VD: "Phân Tích Vàng XAU/USD Khung H4" hoặc "Bitcoin (BTC) & Heatmap Crypto").
   - Đặt 'category' là "Phân Tích Forex & Ngoại Hối" nếu là cặp tiền FX/Vàng/DXY, hoặc "Phân Tích Crypto & Thị Trường Số" nếu là Crypto.
   - Đặt 'suggestedTone' là "Phân tích chuyên sâu".
2. KHÔNG TỰ BỊA GIÁ HOẶC CHỈ SỐ KHÔNG HIỂN THỊ:
   - Thông tin không nhìn thấy rõ trên màn hình đưa vào 'unverifiedData'.
   - Số liệu/vùng nến/tỷ giá/màu sắc thấy rõ đưa vào 'directObservation'.
3. TRẠNG THÁI XÁC MINH (verificationStatus): 'VERIFIED', 'NEED_MORE_INFORMATION', hoặc 'UNKNOWN'.

Hãy trả về JSON theo đúng định dạng được yêu cầu.`
      : `
Bạn là chuyên gia thị giác máy tính và thẩm định sản phẩm thương mại điện tử chuyên nghiệp cấp cao.
Nhiệm vụ: Phân tích các khung hình/hình ảnh thực tế được cung cấp để nhận diện sản phẩm một cách TRUNG THỰC VÀ CHÍNH XÁC NHẤT.

QUY TẮC BẮT BUỘC VỀ TÍNH CHÂN THỰC (ZERO FAKE DATA):
1. CHỈ NHẬN DIỆN DỰA TRÊN DỮ LIỆU THỊ GIÁC CÓ TRONG HÌNH/VIDEO:
   - Trích xuất chữ viết/OCR in thực tế trên nhãn, bao bì, thân máy vào mảng 'ocrDetections'.
   - Nếu đọc được rõ tên thương hiệu/model (ví dụ: 'Xiaomi', 'Merzy', 'Anker', v.v.), hãy dùng nó.
   - NẾU KHÔNG THẤY THƯƠNG HIỆU: TUYỆT ĐỐI KHÔNG TỰ BỊA ĐẶT THƯƠNG HIỆU. Hãy dùng mô tả khách quan (ví dụ: 'Nồi chiên không dầu dung tích lớn', 'Tai nghe Bluetooth True Wireless').
2. KHÔNG TỰ BỊA ĐẶT THÔNG SỐ KỸ THUẬT, CHẤT LIỆU, GIÁ BÁN HAY BẢO HÀNH:
   - Những thông tin không thể khẳng định từ mắt nhìn, hãy đưa vào 'unverifiedData'.
   - Những gì thấy rõ (màu sắc, hình dạng, cổng kết nối nhìn thấy) đưa vào 'directObservation'.
   - Những suy luận logic hợp lý đưa vào 'aiInference'.
3. TRẠNG THÁI XÁC MINH (verificationStatus):
   - Đặt là 'VERIFIED' nếu nhìn rõ logo/model hoặc nhận diện chính xác không mơ hồ (confidenceScore >= 0.85).
   - Đặt là 'NEED_MORE_INFORMATION' nếu nhận diện được dạng sản phẩm nhưng thiếu tên cụ thể hoặc mờ (0.50 <= confidenceScore < 0.85).
   - Đặt là 'UNKNOWN' nếu hình ảnh quá tối, mờ hoặc không có sản phẩm rõ ràng (confidenceScore < 0.50).

Hãy trả về JSON theo đúng định dạng được yêu cầu.`;

    contents.push({ text: promptText });

    const response = await generateWithRetry((model) => 
      ai.models.generateContent({
        model: model,
        contents: contents,
        config: buildSafeModelConfig(model, {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              productName: { type: Type.STRING, description: "Tên thương mại chi tiết hoặc mô tả khách quan của sản phẩm" },
              category: { type: Type.STRING, description: "Danh mục ngành hàng chuyên nghiệp" },
              productDesc: { type: Type.STRING, description: "Mô tả ngắn gọn và trung thực về các đặc điểm nhìn thấy" },
              suggestedTone: { type: Type.STRING, description: "Đề xuất tông giọng lồng tiếng tối ưu nhất" },
              keywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Danh sách từ khóa thịnh hành/hashtags đề xuất"
              },
              keyUSPs: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Điểm nổi bật quan sát được từ ngoại quan sản phẩm"
              },
              verificationStatus: {
                type: Type.STRING,
                description: "Trạng thái xác minh: VERIFIED, UNKNOWN, hoặc NEED_MORE_INFORMATION"
              },
              confidenceScore: {
                type: Type.NUMBER,
                description: "Mức độ tin cậy từ 0.0 đến 1.0"
              },
              directObservation: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Chi tiết ngoại quan nhìn thấy trực tiếp"
              },
              ocrDetections: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Chữ viết đọc được trên sản phẩm hoặc bao bì"
              },
              aiInference: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Suy luận logic của AI dựa trên ngoại quan quan sát"
              },
              unverifiedData: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Thông tin chưa thể kiểm chứng từ hình ảnh (giá, công suất nội bộ, bảo hành...)"
              }
            },
            required: [
              "productName", 
              "category", 
              "productDesc", 
              "suggestedTone", 
              "keywords", 
              "verificationStatus", 
              "confidenceScore", 
              "directObservation", 
              "ocrDetections", 
              "aiInference", 
              "unverifiedData"
            ]
          }
        })
      }),
      2,
      800,
      PRIMARY_TEXT_VISION_MODEL,
      true,
      32000
    );

    const resultText = response.text;
    if (!resultText) {
      throw new Error("Không nhận diện được nội dung từ hình ảnh/video cung cấp.");
    }

    const suggestData = safeParseGeminiJson(resultText);
    res.json(suggestData);

  } catch (apiError: any) {
    console.error("[PRODUCT-SUGGEST-ERROR]", apiError);
    const classified = classifyAiErrorResponse(
      apiError,
      "Không thể nhận diện sản phẩm",
      "RECOGNITION_FAILED"
    );
    res.status(classified.status).json(classified.body);
  }
});

// Chuẩn hóa văn bản kịch bản cho giọng đọc TTS mượt mà và tự nhiên
function cleanTextForSpeech(text: string): string {
  if (!text) return "";
  return text
    .replace(/\[[^\]]*\]/g, ' ') // loại bỏ toàn bộ [SFX: ...], [Gợi ý B-Roll: ...], [SIÊU HOOK ...]
    .replace(/\([^)]*\)/g, ' ')  // loại bỏ ghi chú trong dấu ngoặc đơn
    .replace(/(KOL:|Người dẫn:|Vlogger:|MC:|Dẫn chương trình:|Lời thoại:|Kịch bản:)/gi, ' ') // loại bỏ nhãn người nói
    .replace(/[*#_~`•\-+]/g, ' ') // loại bỏ markdown và ký tự đặc biệt
    .replace(/\s+/g, ' ') // thu gọn khoảng trắng thừa
    .trim();
}

function sanitizeTextForVietnameseTTS(text: string, adaptSouthern: boolean = true): string {
  return adaptVietnameseTextForSaigonSpeech(text, adaptSouthern);
}

// Expose verified sample WAV files for live human listening & QA verification
fs.mkdirSync(TTS_SAMPLES_DIR, { recursive: true });
app.use("/samples/tts", express.static(TTS_SAMPLES_DIR));

// Endpoint: Generate High-quality Southern Saigon TTS Voiceover (STRICT_SOUTHERN_ONLY for Vietnamese)
app.post("/api/generate-tts", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const { text, voiceName, language, modelOverride, emotionIntensity } = req.body || {};

    if (!text || typeof text !== "string" || text.trim() === "") {
      return res.status(400).json({ error: "Không có văn bản kịch bản hợp lệ để tạo giọng đọc.", code: "EMPTY_TEXT" });
    }

    const ai = getGoogleAI("v1beta");
    if (!ai) {
      return res.status(503).json({
        success: false,
        error: "Chưa cấu hình GEMINI_API_KEY để kích hoạt tính năng lồng tiếng AI.",
        code: "MISCONFIGURED_API_KEY",
        retryable: false,
      });
    }

    // Detect English vs Vietnamese input explicitly and resolve strictly against Southern Saigon voice policy
    const langHint: "vi" | "en" =
      language === "en" || (typeof voiceName === "string" && voiceName.endsWith("_EN")) ? "en" : "vi";
    const resolved = resolveVoiceConfiguration(voiceName, langHint, emotionIntensity);

    // Strip stage directions & annotations; unconditionally enforce Southern Saigon vocabulary for Vietnamese TTS
    const cleanSpeechText = cleanTextForSpeech(text);
    const pureSpeechText = resolved.isEnglish
      ? cleanSpeechText
      : sanitizeTextForVietnameseTTS(cleanSpeechText, true);

    if (!pureSpeechText || pureSpeechText.trim() === "") {
      return res.status(400).json({ error: "Kịch bản sau khi lọc ký tự kỹ thuật bị rỗng.", code: "EMPTY_SPEECH_TEXT" });
    }

    const result = await synthesizeGeminiTtsStrict({
      aiBeta: ai,
      text: pureSpeechText,
      requestedVoiceId: resolved.voiceId,
      languageHint: langHint,
      emotionIntensity: resolved.emotionIntensity,
      ttsModelOverride: modelOverride,
      cacheMap: ttsMemoryCache,
      timeoutMs: 45000,
      maxRetries: 3,
    });

    return res.json({
      success: true,
      audioBase64: result.audioBase64,
      provenance: result.provenance,
      metrics: result.metrics,
      policy: SAIGON_VOICE_POLICY,
    });
  } catch (error: any) {
    const status = error?.httpStatus || 503;
    console.warn(`[SAIGON-TTS-ENDPOINT] Status=${status} Code=${error?.code || 'TTS_UNAVAILABLE'}:`, error?.message || error);
    return res.status(status).json({
      success: false,
      error: error?.message || "Không thể tạo giọng đọc Sài Gòn từ Gemini TTS.",
      code: error?.code || "TTS_UNAVAILABLE",
      retryable: error?.retryable !== false,
      retryAfterSeconds: error?.retryAfterSeconds,
      policy: SAIGON_VOICE_POLICY,
    });
  }
});

// Endpoint: Synthesize & Serve Audition Sample WAV for Southern Saigon Voice Audition
app.post("/api/tts/preview", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const { voiceName, customSampleText, modelOverride } = req.body || {};
    const resolved = resolveVoiceConfiguration(voiceName, "vi");
    const targetModel =
      modelOverride === VOICE_DESIGN_TTS_MODEL || modelOverride === PRIMARY_TTS_LITE_MODEL
        ? modelOverride
        : PRIMARY_TTS_LITE_MODEL;

    const hasCustomText = typeof customSampleText === "string" && customSampleText.trim().length > 0;
    const sampleScript = hasCustomText
      ? sanitizeTextForVietnameseTTS(cleanTextForSpeech(customSampleText), !resolved.isEnglish)
      : resolved.isEnglish
      ? "Hello everyone! Today I am excited to introduce an amazingly useful product for daily life."
      : SAIGON_SAMPLE_SCRIPT;

    // Serve verified disk sample file immediately if it exists for canonical Saigon test sentences (saves RPD/RPM quota)
    if (!hasCustomText && !resolved.isEnglish) {
      const candidateSampleModels = [targetModel, VOICE_DESIGN_TTS_MODEL, PRIMARY_TTS_LITE_MODEL];
      const matchedSample = candidateSampleModels
        .map((m) => ({
          model: m,
          file: path.join(TTS_SAMPLES_DIR, `sample_${resolved.voiceId}_${m}.wav`),
        }))
        .find((entry) => fs.existsSync(entry.file));

      if (matchedSample) {
        const wavBuffer = fs.readFileSync(matchedSample.file);
        const { inspectWavAudioMetrics } = await import("./server/saigonTtsEngine");
        const { buildTtsCacheKey, computeDeterministicScriptHash } = await import("./src/saigonVoicePolicy");
        const metrics = inspectWavAudioMetrics(wavBuffer);
        if (metrics.isValidRiffWav && !metrics.isSilent) {
          return res.json({
            success: true,
            voiceId: resolved.voiceId,
            sampleText: sampleScript,
            audioBase64: wavBuffer.toString("base64"),
            samplePublicUrl: `/samples/tts/sample_${resolved.voiceId}_${matchedSample.model}.wav`,
            provenance: {
              voiceId: resolved.voiceId,
              geminiVoiceName: resolved.geminiVoiceName,
              language: "vi-VN",
              accent: resolved.accent,
              regionalVariant: resolved.regionalVariant,
              accentPolicy: SAIGON_VOICE_POLICY.ACCENT_POLICY,
              voiceConfigVersion: SAIGON_VOICE_POLICY.VOICE_CONFIG_VERSION,
              ttsModelVersion: matchedSample.model,
              scriptHash: computeDeterministicScriptHash(sampleScript),
              cacheKey: buildTtsCacheKey({
                voiceId: resolved.voiceId,
                language: "vi-VN",
                accent: resolved.accent,
                voiceConfigVersion: SAIGON_VOICE_POLICY.VOICE_CONFIG_VERSION,
                ttsModelVersion: matchedSample.model,
                scriptText: sampleScript,
              }),
              cacheHit: true,
              synthesizedAt: Date.now(),
              durationSec: metrics.durationSec,
              rmsDb: metrics.rmsDb,
              isSilent: metrics.isSilent,
            },
            metrics,
          });
        }
      }
    }

    const ai = getGoogleAI("v1beta");
    if (!ai) {
      return res.status(503).json({
        success: false,
        error: "Chưa cấu hình GEMINI_API_KEY để nghe thử giọng đọc.",
        code: "MISCONFIGURED_API_KEY",
      });
    }

    const result = await synthesizeGeminiTtsStrict({
      aiBeta: ai,
      text: sampleScript,
      requestedVoiceId: resolved.voiceId,
      languageHint: resolved.isEnglish ? "en" : "vi",
      ttsModelOverride: targetModel,
      cacheMap: ttsMemoryCache,
      timeoutMs: 45000,
      maxRetries: 2,
    });

    const saved = saveSampleWavFile(resolved.voiceId, result.provenance.ttsModelVersion, result.wavBuffer);

    return res.json({
      success: true,
      voiceId: resolved.voiceId,
      sampleText: sampleScript,
      audioBase64: result.audioBase64,
      samplePublicUrl: saved.publicUrl,
      provenance: result.provenance,
      metrics: result.metrics,
    });
  } catch (error: any) {
    return res.status(error?.httpStatus || 503).json({
      success: false,
      error: error?.message || "Không thể tạo mẫu âm thanh nghe thử.",
      code: error?.code || "PREVIEW_FAILED",
      retryable: true,
      retryAfterSeconds: error?.retryAfterSeconds,
    });
  }
});

// Endpoint: Live Saigon Accent Acoustic Audit (synthesizes real WAV + analyzes audio stream honestly)
app.post("/api/tts/validate-saigon", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const { voiceName, customText, modelOverride, useCachedSample } = req.body || {};
    const aiBeta = getGoogleAI("v1beta");
    const aiStd = getGoogleAI();
    if (!aiBeta || !aiStd) {
      return res.status(503).json({
        success: false,
        error: "Chưa cấu hình GEMINI_API_KEY.",
        code: "MISCONFIGURED_API_KEY",
      });
    }

    const resolved = resolveVoiceConfiguration(voiceName, "vi");
    if (resolved.isEnglish) {
      return res.status(400).json({ error: "Kiểm định giọng Sài Gòn chỉ áp dụng cho voice tiếng Việt." });
    }

    const targetModel =
      modelOverride === VOICE_DESIGN_TTS_MODEL || modelOverride === PRIMARY_TTS_LITE_MODEL
        ? modelOverride
        : VOICE_DESIGN_TTS_MODEL;

    const rawText = typeof customText === "string" && customText.trim() ? customText : SAIGON_SAMPLE_SCRIPT;
    const sampleScript = sanitizeTextForVietnameseTTS(cleanTextForSpeech(rawText), true);
    const existingSamplePath = path.join(TTS_SAMPLES_DIR, `sample_${resolved.voiceId}_${targetModel}.wav`);

    let wavBuffer: Buffer;
    let saved = {
      filePath: existingSamplePath,
      publicUrl: `/samples/tts/sample_${resolved.voiceId}_${targetModel}.wav`,
    };
    let provenance: any = null;

    if (useCachedSample === true && !customText && fs.existsSync(existingSamplePath)) {
      wavBuffer = fs.readFileSync(existingSamplePath);
    } else {
      const synth = await synthesizeGeminiTtsStrict({
        aiBeta,
        text: sampleScript,
        requestedVoiceId: resolved.voiceId,
        languageHint: "vi",
        ttsModelOverride: targetModel,
        cacheMap: ttsMemoryCache,
        timeoutMs: 45000,
        maxRetries: 2,
      });
      wavBuffer = synth.wavBuffer;
      provenance = synth.provenance;
      saved = saveSampleWavFile(resolved.voiceId, synth.provenance.ttsModelVersion, synth.wavBuffer);
    }

    const audit = await auditWavDialectWithGemini({
      aiStd,
      wavBuffer,
      voiceId: resolved.voiceId,
      modelUsed: targetModel,
      testScript: sampleScript,
      sampleSavedPath: saved.filePath,
      samplePublicUrl: saved.publicUrl,
    });

    return res.json({
      success: true,
      policy: SAIGON_VOICE_POLICY,
      testSentences: SAIGON_TEST_SENTENCES,
      provenance,
      audit,
    });
  } catch (error: any) {
    return res.status(error?.httpStatus || 503).json({
      success: false,
      error: error?.message || "Kiểm định âm thanh Sài Gòn thất bại.",
      code: error?.code || "VALIDATION_FAILED",
      retryable: true,
    });
  }
});

// Endpoint: Optimize the length and tempo of a review script to precisely synchronize with the video duration
app.post("/api/optimize-script", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const { script, videoDuration, language, reviewType, salesFramework, tonePreset } = req.body;

    if (!script) {
      return res.status(400).json({ error: "Vui lòng nhập kịch bản cần tối ưu hóa độ dài." });
    }

    if (!videoDuration || videoDuration <= 0) {
      return res.status(400).json({ error: "Vui lòng cung cấp độ dài thực tế của video để AI căn chỉnh chính xác số từ." });
    }

    const ai = getGoogleAI();
    if (!ai) {
      return res.status(503).json({
        success: false,
        error: "Chưa cấu hình GEMINI_API_KEY hoặc hệ thống AI chưa sẵn sàng.",
        code: "MISCONFIGURED_API_KEY",
        retryable: false
      });
    }

    const isEn = language === 'en';
    const normalizedMode = normalizeReviewAnalysisMode(reviewType);
    const modeGuidance = getModePromptGuidance(normalizedMode);
    const neuroDirective = buildNeuroFrameworkPromptDirective({
      frameworkId: normalizeNeuroFrameworkId(salesFramework),
      mode: normalizedMode,
      language: isEn ? 'en' : 'vi',
      tonePreset: typeof tonePreset === 'string' ? tonePreset : undefined,
    });

    // 2.2 words per second is the sweet spot for professional, warm, natural Southern Vietnamese voice-overs, and around 2.3 for English
    const wordsPerSecond = isEn ? 2.3 : 2.22;
    const targetWords = Math.round(videoDuration * wordsPerSecond);
    const minWords = Math.max(12, Math.round(videoDuration * (isEn ? 2.1 : 2.05)));
    const maxWords = Math.round(videoDuration * (isEn ? 2.5 : 2.38));

    const optimizationPrompt = isEn ? `
You are an outstanding ${modeGuidance.personaRoleEn}.
Please rewrite and optimize the English voiceover script below to make it PERFECTLY CALIBRATED to match an uploaded video of exactly ${Math.round(videoDuration)} seconds.

SPECIFICATIONS:
- Review mode: ${normalizedMode.toUpperCase()}
- Video duration: ${videoDuration.toFixed(1)} seconds.
- Target words: ~${targetWords} English words.
- Allowed range (strict timing constraint): Between ${minWords} and ${maxWords} words.
- Editorial / Policy Rule: ${modeGuidance.policyRulesEn}

${neuroDirective}

USER'S ORIGINAL SCRIPT:
"${script}"

REQUIREMENTS:
1. Rewrite the script in clear, authoritative, engaging English matching the exact domain focus, neuro-persuasion flow, and core details without inventing facts.
2. If it is too short, expand smoothly with concrete observed details matching the mode. If too long, prune words concisely.
3. DO NOT include B-roll directions, SFX, emojis, hashtags, parenthetical directions, or bracketed instructions. Output pure narratable speech ONLY for seamless Text-to-Speech synthesis.
4. Total words MUST be between ${minWords} and ${maxWords} words.
5. Do not include any intro, outro, recommendations, or conversational preambles. Output ONLY the optimized voiceover text.
` : `
Bạn là ${modeGuidance.personaRoleVi}.
Hãy nhận và tối ưu hóa kịch bản lồng tiếng tiếng Việt dưới đây để nó ĐẠT ĐỘ DÀI HOÀN HẢO tương ứng khớp khít với video gốc có thời lượng chính xác là ${Math.round(videoDuration)} giây.

THÔNG SỐ PHÂN TÍCH:
- Chế độ chuyên môn: ${normalizedMode.toUpperCase()}
- Số giây video phát: ${videoDuration.toFixed(1)} giây.
- Mục tiêu lý tưởng: ~${targetWords} từ tiếng Việt.
- Khoảng số từ cho phép (Kỷ luật nghiêm ngặt): Từ ${minWords} đến ${maxWords} từ tiếng Việt (mỗi âm tiết cách nhau bởi dấu cách là một từ).
- Nguyên tắc nội dung & tuân thủ: ${modeGuidance.policyRulesVi}

${neuroDirective}

VĂN BẢN GỐC CỦA NGƯỜI DÙNG:
"${script}"

YÊU CẦU THIẾT KẾ & TẤN CÔNG ĐỘ DÀI:
1. Viết lại kịch bản giữ nguyên 100% tinh thần, nhịp tâm lý thuyết phục ở trên và thông tin xác thực đúng chuyên mục ${normalizedMode.toUpperCase()}, văn phong Nam Bộ / Sài Gòn chuyên nghiệp, tự nhiên và mạch lạc. Tuyệt đối KHÔNG dùng từ ngữ miền Bắc (như "nhé", "thế này", "bát", "thìa", "vâng", "xem").
2. Bạn có thể lược bớt câu từ rườm rà hoặc mở rộng mượt mà dựa trên dữ kiện sẵn có (không tự bịa số liệu hay chèn kêu gọi mua hàng nếu không phải bài bán hàng).
3. KHÔNG đưa bất kỳ chỉ dẫn cảnh quay, B-Roll, SFX, emojis, hashtags hay dấu ngoặc đơn. Chỉ văn bản thoại thuyết minh thuần để AI TTS giọng Sài Gòn đọc mượt mà.
4. BẮT BUỘC ĐẾM chính xác số từ trong kịch bản mới của bạn trước khi trả về. Tổng số từ PHẢI nằm trong khoảng từ ${minWords} đến ${maxWords} từ.
5. Kết quả trả về chỉ được chứa duy nhất nội dung kịch bản văn bản thuần túy đã tối ưu, không có lời dạo đầu hay lời khuyên bổ sung.

Hãy thực thi nhiệm vụ một cách chuyên nghiệp nhất!`;

    const response = await generateWithRetry(
      (model) => 
        ai.models.generateContent({
          model: model,
          contents: [{ parts: [{ text: optimizationPrompt }] }],
          config: buildSafeModelConfig(model, {}),
        }),
      3,
      1000,
      PRIMARY_TEXT_VISION_MODEL,
      true
    );

    const rawResult = (response.text || "").trim();
    if (!rawResult) {
      throw new Error("Không thể tối ưu hóa kịch bản từ mô hình AI.");
    }

    const cleanedScript = rawResult
      .replace(/^["“”'`]+|["“”'`]+$/g, '')
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/[*#_~`]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    const finalScript = cleanedScript || rawResult;
    const finalWordCount = finalScript.split(/\s+/).filter(Boolean).length;
    const estimatedSpeechSec = Math.round((finalWordCount / wordsPerSecond) * 10) / 10;

    res.json({
      optimizedScript: finalScript,
      wordCount: finalWordCount,
      targetWords,
      estimatedSpeechSec,
    });

  } catch (error: any) {
    console.error("Lỗi tối ưu kịch bản:", error);
    const classified = classifyAiErrorResponse(
      error,
      "Không thể tối ưu kịch bản",
      "OPTIMIZE_FAILED"
    );
    res.status(classified.status).json(classified.body);
  }
});

function expandTrajectoryTo30Days(
  checkpointsRaw: unknown,
  level: string,
  seedStr: string
): Array<{ date: string; dayLabel: string; interestIndex: number }> {
  const levelRanges: Record<string, [number, number]> = {
    'Cao': [42, 74],
    'Rất cao': [50, 88],
    'Đột biến': [46, 98],
  };
  const [minFloor, maxCap] = levelRanges[level] || [45, 82];

  // Clean or synthesize 7 anchor checkpoints if missing/invalid
  let anchors: number[] = Array.isArray(checkpointsRaw)
    ? checkpointsRaw
        .map((n) => Number(n))
        .filter((n) => isFinite(n))
        .map((n) => Math.max(10, Math.min(100, Math.round(n))))
    : [];

  if (anchors.length < 3) {
    anchors = [
      minFloor,
      Math.round(minFloor + (maxCap - minFloor) * 0.22),
      Math.round(minFloor + (maxCap - minFloor) * 0.42),
      Math.round(minFloor + (maxCap - minFloor) * 0.58),
      Math.round(minFloor + (maxCap - minFloor) * 0.76),
      Math.round(minFloor + (maxCap - minFloor) * 0.90),
      maxCap,
    ];
  }

  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) % 997;
  }

  const totalDays = 30;
  const now = new Date();
  const series: Array<{ date: string; dayLabel: string; interestIndex: number }> = [];

  for (let dayIdx = 0; dayIdx < totalDays; dayIdx++) {
    const t = dayIdx / (totalDays - 1); // 0..1
    const scaled = t * (anchors.length - 1);
    const lo = Math.floor(scaled);
    const hi = Math.min(anchors.length - 1, lo + 1);
    const frac = scaled - lo;
    // Cosine-eased interpolation + subtle deterministic daily wave
    const smoothFrac = (1 - Math.cos(frac * Math.PI)) / 2;
    const baseVal = anchors[lo] + (anchors[hi] - anchors[lo]) * smoothFrac;
    const wave = Math.sin((dayIdx + seed) * 0.85) * 2.2;
    const clamped = Math.max(8, Math.min(100, Math.round(baseVal + wave)));

    const d = new Date(now);
    d.setDate(now.getDate() - (totalDays - 1 - dayIdx));
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');

    series.push({
      date: `${yyyy}-${mm}-${dd}`,
      dayLabel: `${dd}/${mm}`,
      interestIndex: clamped,
    });
  }

  return series;
}

// Endpoint: AI Smart Trending Product Scanner with Google Search grounding & market hypotheses transparency
app.post("/api/scan-trending-products", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const {
      category = "all",
      nicheQuery = "",
      reviewMode = "product",
      platformFocus = "tiktok_shop",
      useWebGrounding = true,
    } = req.body || {};

    const ai = getGoogleAI();
    if (!ai) {
      return res.status(503).json({
        success: false,
        error: "Chưa cấu hình GEMINI_API_KEY hoặc hệ thống AI chưa sẵn sàng.",
        code: "MISCONFIGURED_API_KEY",
        retryable: false
      });
    }

    const normalizedMode = normalizeReviewAnalysisMode(reviewMode);
    const modeGuidance = getModePromptGuidance(normalizedMode);
    const selectedCategory = String(category || "all").trim().slice(0, 80);
    const cleanNiche = String(nicheQuery || "").trim().slice(0, 120);
    const safePlatform: TrendPlatformFocus =
      platformFocus === "reels_shorts" || platformFocus === "binance_square" || platformFocus === "youtube_shorts"
        ? platformFocus
        : "tiktok_shop";

    const modeDirectiveMap: Record<string, string> = {
      product: "Tập trung vào sản phẩm tiêu dùng/TMĐT, phụ kiện công nghệ, làm đẹp, gia dụng thông minh đang có nhu cầu tìm kiếm & đánh giá cao.",
      crypto: "Tập trung vào các chủ đề phân tích thị trường Crypto, $BTC, $ETH, Altcoin narrative, Vàng XAU/USD và quản trị rủi ro. Tuyệt đối KHÔNG cam kết lợi nhuận hay kèo chắc thắng.",
      realestate: "Tập trung vào xu hướng bất động sản, căn hộ, hạ tầng, kiến trúc nội thất & lưu ý kiểm tra pháp lý thực tế. Không cam kết sinh lời ảo.",
      civic: "Tập trung vào chủ đề an toàn giao thông, trật tự đô thị, cảnh báo cộng đồng và nâng cao ý thức xã hội chuẩn mực báo chí.",
      normal: "Tập trung vào chủ đề Vlog đời thường, ẩm thực địa phương, du lịch, thói quen sống tích cực và kể chuyện truyền cảm tự nhiên.",
    };

    const promptText = `
Bạn là Giám đốc Chiến lược Xu hướng Nội dung & Nghiên cứu Thị trường (Senior Trend Intelligence Director).
Thông số quét:
- Lĩnh vực chuyên môn: ${TREND_MODE_LABELS[normalizedMode]} (${normalizedMode})
- Nhóm chủ đề / Ngành hàng: "${selectedCategory}"
- Nền tảng ưu tiên: ${TREND_PLATFORM_LABELS[safePlatform]}
${cleanNiche ? `- Từ khóa ngách / Trọng tâm tìm kiếm của nhà sáng tạo: "${cleanNiche}"\n` : ""}- Định hướng miền: ${modeDirectiveMap[normalizedMode] || modeDirectiveMap.product}
- Quy tắc an toàn bắt buộc: ${modeGuidance.policyRulesVi}

Nhiệm vụ: Đề xuất danh sách 5 chủ đề / cơ hội làm video xu hướng sắc bén, thực tiễn và khác biệt nhất (nếu có công cụ tìm kiếm Web Search, hãy ưu tiên tham chiếu các làn sóng tìm kiếm mới nhất đang nổi lên).

NGUYÊN TẮC MINH BẠCH VÀ CHÂN THỰC (ZERO FAKE DATA):
1. TUYỆT ĐỐI KHÔNG BỊA ĐẶT SỐ LIỆU ĐƠN HÀNG, DOANH SỐ HAY LƯỢT MUA (cấm bịa "12k+ lượt mua", "15k+ đơn", "top 1 bán chạy" nếu không có số liệu thật; không tạo hotScore hay viralFactor).
2. MỌI ĐƯỜNG CONG XU HƯỚNG ĐỀU ĐƯỢC GẮN CỜ MINH BẠCH:
   - 'isMarketHypothesis': true
   - 'marketHypothesisNotice': "AI-generated market hypothesis – Chưa xác minh doanh số thực tế"
   - 'verificationStatus': "UNVERIFIED_HYPOTHESIS"
   - 'marketInterestLevel': Chỉ chọn 1 trong 3 giá trị: "Cao" | "Rất cao" | "Đột biến"
   - 'interestTrajectory': Mảng 7 số nguyên (0–100) phản ánh nhịp quan tâm giả định qua 30 ngày gần nhất (phù hợp với marketInterestLevel).
3. MỖI MỤC CẦN CUNG CẤP CHIẾN LƯỢC QUAY DỰNG ĐỘC QUYỀN:
   - 'trendMomentum': Chọn 1 trong 3: "Bùng nổ sớm" | "Tăng trưởng đều" | "Đỉnh sóng tìm kiếm"
   - 'competitionLevel': Chọn 1 trong 3: "Thấp (Đại dương xanh)" | "Vừa phải" | "Cao (Cạnh tranh gắt)"
   - 'recommendedAngle': Góc tiếp cận kịch bản 1 câu sắc bén (ví dụ: "So sánh thực tế dưới ánh sáng tự nhiên & bóc tách nhược điểm")
   - 'neuroTrigger': Cơ chế tâm lý thu hút sự chú ý ("Chặn nỗi sợ mua nhầm" | "Mở vòng lặp tò mò thị giác" | "Neo giá trị đối chứng" | "Kịch bản quản trị rủi ro")
   - 'executionChecklist': Mảng đúng 2-3 gợi ý góc quay/dựng ngắn gọn, thực tế
   - 'searchKeywords': Mảng 3-4 từ khóa người xem hay tìm trên thanh tìm kiếm
   - 'optimalPostWindow': Khung giờ đăng đề xuất (ví dụ: "19:30 – 21:30")
   - 'suggestedTone': Chỉ chọn 1 trong 4: "Thuyết phục & Truyền cảm" | "Sôi nổi & Kích thích" | "Phân tích chuyên sâu" | "Hài hước & Gần gũi"

Hãy trả về JSON chuẩn theo schema.`;

    const trendResponseSchema = {
      type: Type.OBJECT,
      properties: {
        trendingProducts: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              name: { type: Type.STRING },
              category: { type: Type.STRING },
              marketInterestLevel: { type: Type.STRING },
              interestTrajectory: {
                type: Type.ARRAY,
                items: { type: Type.NUMBER }
              },
              trendMomentum: { type: Type.STRING },
              competitionLevel: { type: Type.STRING },
              recommendedAngle: { type: Type.STRING },
              neuroTrigger: { type: Type.STRING },
              executionChecklist: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              searchKeywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              optimalPostWindow: { type: Type.STRING },
              isMarketHypothesis: { type: Type.BOOLEAN },
              marketHypothesisNotice: { type: Type.STRING },
              estimationMethod: { type: Type.STRING },
              dataPeriod: { type: Type.STRING },
              verificationStatus: { type: Type.STRING },
              targetAudience: { type: Type.STRING },
              viralHook: { type: Type.STRING },
              shortDesc: { type: Type.STRING },
              suggestedTone: { type: Type.STRING },
              hashtags: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              }
            },
            required: [
              "id", "name", "category", "marketInterestLevel", "interestTrajectory",
              "trendMomentum", "competitionLevel", "recommendedAngle", "neuroTrigger",
              "executionChecklist", "searchKeywords", "optimalPostWindow",
              "isMarketHypothesis", "marketHypothesisNotice", "estimationMethod",
              "dataPeriod", "verificationStatus", "targetAudience", "viralHook",
              "shortDesc", "suggestedTone", "hashtags"
            ]
          }
        }
      },
      required: ["trendingProducts"]
    };

    let response: any = null;
    let parsedTrendData: Record<string, any> | null = null;
    let webSources: Array<{ title: string; uri: string }> = [];
    let groundedWithWebSearch = false;
    let webGroundingNotice: string | undefined;

    if (useWebGrounding !== false && Date.now() >= trendWebGroundingCooldownUntil) {
      let groundTimer: ReturnType<typeof setTimeout> | null = null;
      const groundedModel = isTextModelCoolingDown(PRIMARY_TEXT_VISION_MODEL)
        ? LITE_FALLBACK_MODEL
        : PRIMARY_TEXT_VISION_MODEL;
      try {
        const groundedPrompt = `${promptText}

YÊU CẦU ĐỊNH DẠNG ĐẦU RA BẮT BUỘC: Trả về DUY NHẤT một JSON object hợp lệ có key "trendingProducts" (mảng 5 phần tử đầy đủ các trường trên), bắt đầu bằng "{" và kết thúc bằng "}", tuyệt đối không kèm văn bản giải thích ngoài JSON.`;
        const groundedBaseCfg: Record<string, any> = {
          tools: [{ googleSearch: {} }],
          ...(groundedModel.startsWith("gemini-4-")
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        };
        response = await Promise.race([
          ai.models.generateContent({
            model: groundedModel,
            contents: [{ parts: [{ text: groundedPrompt }] }],
            config: buildSafeModelConfig(groundedModel, groundedBaseCfg),
          }),
          new Promise((_, reject) => {
            groundTimer = setTimeout(() => {
              reject(new Error(`WEB_GROUNDING_TIMEOUT after 14000ms on ${groundedModel}`));
            }, 14000);
          }),
        ]);
        if (groundTimer) clearTimeout(groundTimer);
        const groundedText = response?.text;
        if (groundedText) {
          const candidateJson = safeParseGeminiJson<Record<string, any>>(groundedText);
          if (Array.isArray(candidateJson?.trendingProducts) && candidateJson.trendingProducts.length > 0) {
            parsedTrendData = candidateJson;
            webSources = sanitizeWebSources(
              response?.candidates?.[0]?.groundingMetadata?.groundingChunks
            );
            groundedWithWebSearch = webSources.length > 0;
          }
        }
      } catch (groundErr: any) {
        if (groundTimer) clearTimeout(groundTimer);
        const errMsg = String(groundErr?.message || groundErr || "");
        const isQuota =
          errMsg.includes("429") ||
          errMsg.includes("RESOURCE_EXHAUSTED") ||
          errMsg.toLowerCase().includes("quota");
        const { durationMs, reason } = parseCooldownDetails(errMsg, isQuota ? 900000 : 120000);

        if (isQuota) {
          trendWebGroundingCooldownUntil = Date.now() + Math.max(durationMs, 15 * 60 * 1000);
          markTextModelCooldown(groundedModel, durationMs, reason);
          webGroundingNotice = "Tạm dùng mô hình phân tích xu hướng chuẩn do hạn mức tìm kiếm Web vừa đạt ngưỡng.";
        } else {
          webGroundingNotice = "Đã chuyển sang phân tích xu hướng cấu trúc chuẩn để đảm bảo tốc độ phản hồi.";
        }
        console.info(`[TREND-SCOUT] Chuyển sang phân tích cấu trúc (${groundedModel}: ${reason}).`);
        parsedTrendData = null;
      }
    } else if (useWebGrounding !== false && Date.now() < trendWebGroundingCooldownUntil) {
      webGroundingNotice = "Tạm dùng mô hình phân tích xu hướng chuẩn trong thời gian chờ hồi hạn mức Web Search.";
    }

    if (!parsedTrendData) {
      response = await generateWithRetry(
        (model) =>
          ai.models.generateContent({
            model: model,
            contents: [{ parts: [{ text: promptText }] }],
            config: buildSafeModelConfig(model, {
              responseMimeType: "application/json",
              responseSchema: trendResponseSchema,
              ...(model.startsWith("gemini-4-")
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
            }),
          }),
        2,
        600,
        PRIMARY_TEXT_VISION_MODEL,
        true,
        18000
      );
      const resultText = response?.text;
      if (!resultText) {
        throw new Error("Không nhận được dữ liệu xu hướng từ mô hình AI.");
      }
      parsedTrendData = safeParseGeminiJson<Record<string, any>>(resultText);
      webSources = [];
      groundedWithWebSearch = false;
    }

    const rawItems = Array.isArray(parsedTrendData?.trendingProducts) ? parsedTrendData.trendingProducts : [];
    const allowedLevels = new Set(["Cao", "Rất cao", "Đột biến"]);

    const normalizedItems = rawItems.map((prod: any, idx: number) => {
      const safeLevel = allowedLevels.has(prod?.marketInterestLevel) ? prod.marketInterestLevel : "Cao";
      const cleanNotice = groundedWithWebSearch
        ? "Tín hiệu tổng hợp từ tìm kiếm Web + mô hình AI – Chưa xác minh doanh số thực tế"
        : "AI-generated market hypothesis – Chưa xác minh bằng dữ liệu thị trường";
      const cleanMethod = groundedWithWebSearch
        ? "Google Search Grounding + phân tích xu hướng AI"
        : String(prod?.estimationMethod || "Phân tích xu hướng từ khóa AI & cộng đồng sáng tạo");

      const sanitized: Record<string, any> = {
        id: String(prod?.id || `trend_${idx + 1}`),
        name: String(prod?.name || "Chủ đề xu hướng").trim(),
        category: String(prod?.category || TREND_MODE_LABELS[normalizedMode]).trim(),
        reviewMode: normalizedMode,
        marketInterestLevel: safeLevel,
        interestTrajectory: Array.isArray(prod?.interestTrajectory) ? prod.interestTrajectory : undefined,
        trendMomentum: String(prod?.trendMomentum || "Tăng trưởng đều").trim(),
        competitionLevel: String(prod?.competitionLevel || "Vừa phải").trim(),
        recommendedAngle: String(prod?.recommendedAngle || "").trim(),
        neuroTrigger: String(prod?.neuroTrigger || "Mở vòng lặp tò mò thị giác").trim(),
        executionChecklist: Array.isArray(prod?.executionChecklist)
          ? prod.executionChecklist.map((s: any) => String(s || "").trim()).filter(Boolean).slice(0, 3)
          : [],
        searchKeywords: Array.isArray(prod?.searchKeywords)
          ? prod.searchKeywords.map((s: any) => String(s || "").trim()).filter(Boolean).slice(0, 4)
          : [],
        optimalPostWindow: String(prod?.optimalPostWindow || "19:30 – 21:30").trim(),
        isMarketHypothesis: true,
        marketHypothesisNotice:
          typeof prod?.marketHypothesisNotice === "string" && prod.marketHypothesisNotice.includes("Chưa xác minh")
            ? prod.marketHypothesisNotice
            : cleanNotice,
        estimationMethod: cleanMethod,
        dataPeriod: String(prod?.dataPeriod || "Giai đoạn 30 ngày gần nhất").trim(),
        verificationStatus: "UNVERIFIED_HYPOTHESIS",
        targetAudience: String(prod?.targetAudience || "Khán giả quan tâm nội dung thực tế").trim(),
        viralHook: String(prod?.viralHook || "").trim(),
        shortDesc: String(prod?.shortDesc || "").trim(),
        suggestedTone: String(prod?.suggestedTone || "Thuyết phục & Truyền cảm").trim(),
        hashtags: Array.isArray(prod?.hashtags)
          ? prod.hashtags.map((h: any) => String(h || "").trim()).filter(Boolean).slice(0, 5)
          : ["#review", "#trending"],
        webSources: webSources.length > 0 ? webSources : undefined,
        interestTrend30d: expandTrajectoryTo30Days(
          prod?.interestTrajectory,
          safeLevel,
          `${prod?.id || idx}_${prod?.name || ""}`
        ),
      };
      return sanitized;
    });

    res.json({
      trendingProducts: normalizedItems,
      webSources,
      groundedWithWebSearch,
      webGroundingNotice,
      scanMeta: {
        reviewMode: normalizedMode,
        category: selectedCategory,
        nicheQuery: cleanNiche,
        platformFocus: safePlatform,
        scannedAt: new Date().toISOString(),
      },
    });

  } catch (error: any) {
    console.error("Lỗi quét sản phẩm xu hướng:", error);
    const classified = classifyAiErrorResponse(
      error,
      "Không thể quét sản phẩm xu hướng",
      "TRENDS_FAILED"
    );
    res.status(classified.status).json(classified.body);
  }
});

// Endpoint: AI Smart Hook generator
app.post("/api/suggest-hooks", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const { productName, language, reviewType } = req.body;
    if (!productName) {
      return res.status(400).json({ error: "Thiếu tiêu đề nội dung để gợi ý Hook." });
    }

    const ai = getGoogleAI();
    if (!ai) {
      return res.status(503).json({
        success: false,
        error: "Chưa cấu hình GEMINI_API_KEY hoặc hệ thống AI chưa sẵn sàng.",
        code: "MISCONFIGURED_API_KEY",
        retryable: false
      });
    }

    const isEn = language === 'en';
    const normalizedMode = normalizeReviewAnalysisMode(reviewType);
    const modeGuidance = getModePromptGuidance(normalizedMode);

    const promptText = isEn ? `
You are an expert ${modeGuidance.personaRoleEn} specializing in high-retention 3-second hook copywriting for TikTok, Reels, and YouTube Shorts.
Your task is to write exactly 3 engaging, domain-accurate opening hooks for mode [${normalizedMode.toUpperCase()}] about: "${productName}".

CRITICAL REQUIREMENTS:
1. ${modeGuidance.policyRulesEn}
2. Keep strictly aligned with the domain style (example angles: ${modeGuidance.hookExamplesEn.join(' | ')}).
3. Write completely in ENGLISH, IN ALL CAPS.
4. Keep each hook concise (8-15 words), suitable for on-screen dynamic text (Hook Banner).
5. TTS-Ready: No emojis, hashtags, or bracketed instructions. Just pure speakable text.

Return your response in standard JSON format containing a "hooks" array of strings:
{
  "hooks": [
    "FIRST ENGAGING HOOK IN ENGLISH CAPS",
    "SECOND ENGAGING HOOK IN ENGLISH CAPS",
    "THIRD ENGAGING HOOK IN ENGLISH CAPS"
  ]
}
` : `
Hãy đóng vai ${modeGuidance.personaRoleVi}, chuyên gia viết Hook mở đầu giữ chân người xem 3 giây đầu trên TikTok, Reels và Shorts.
Nhiệm vụ của bạn là viết ra đúng 3 câu Hook (tiêu đề mở đầu video ngắn) ĐÚNG CHỦ ĐỀ cho chế độ [${normalizedMode.toUpperCase()}]: "${productName}".

YÊU CẦU BẮT BUỘC:
1. ${modeGuidance.policyRulesVi}
2. Bám sát phong cách chuyên mục (gợi ý góc tiếp cận chuẩn: ${modeGuidance.hookExamplesVi.join(' | ')}). TUYỆT ĐỐI không lấy mẫu bán hàng / "kiếp nạn mua hàng" ghép vào video ${normalizedMode !== 'product' ? normalizedMode.toUpperCase() : 'khác chủ đề'}.
3. Viết bằng tiếng Việt, IN HOA HOÀN TOÀN.
4. Ngắn gọn, súc tích (khoảng 8-15 từ), phù hợp làm chữ chạy trên màn hình (Hook Banner).
5. TTS-Ready: Không chứa icon/emoji, hashtag hay ký tự đặc biệt thừa.

Trả về kết quả chuẩn định dạng JSON chứa mảng "hooks" như sau:
{
  "hooks": [
    "CÂU HOOK THỨ NHẤT IN HOA",
    "CÂU HOOK THỨ HAI IN HOA",
    "CÂU HOOK THỨ BA IN HOA"
  ]
}
`;

    const response = await generateWithRetry((model) =>
      ai.models.generateContent({
        model: model,
        contents: [{ parts: [{ text: promptText }] }],
        config: buildSafeModelConfig(model, {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              hooks: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Mảng chứa chính xác 3 câu hook giật gân độc quyền"
              }
            },
            required: ["hooks"]
          }
        })
      })
    );

    const resultText = response.text;
    if (!resultText) {
      throw new Error("Không nhận được phản hồi gợi ý câu Hook từ AI.");
    }
    const hooksData = safeParseGeminiJson(resultText);
    res.json(hooksData);

  } catch (error: any) {
    console.error("Lỗi gợi ý câu Hook:", error);
    const classified = classifyAiErrorResponse(
      error,
      "Không thể gợi ý câu Hook",
      "HOOKS_FAILED"
    );
    res.status(classified.status).json(classified.body);
  }
});

// Endpoint: AI Hook Multiverse + Safe Saigon Compliance Enhancement
app.post("/api/studio/hook-compliance-ai", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const {
      productName = "",
      category = "",
      summary = "",
      script = "",
      hookBannerText = "",
      ctaText = "",
      uniqueSellingPoints = [],
      observedVisuals = [],
      language = "vi",
      reviewType = "product",
      salesFramework = "auto",
      tonePreset = "",
    } = req.body || {};

    const normalizedMode = normalizeReviewAnalysisMode(reviewType);
    const normalizedNeuroFramework = normalizeNeuroFrameworkId(salesFramework);
    const modeGuidance = getModePromptGuidance(normalizedMode);
    const cleanName = cleanProductDisplayName(String(productName || summary || "Nội dung"));
    const isEn = language === "en";

    const buildDeterministicPayload = (fallbackUsed: boolean, reason?: string) => {
      const baseVariants = generateHookMultiverse({
        productName: cleanName,
        category,
        summary,
        uniqueSellingPoints: Array.isArray(uniqueSellingPoints) ? uniqueSellingPoints : [],
        observedVisuals: Array.isArray(observedVisuals) ? observedVisuals : [],
        ctaText,
        language: isEn ? "en" : "vi",
        reviewMode: normalizedMode,
      });

      const rewrite = rewriteReviewForCompliance({
        script: String(script || ""),
        hookBannerText: String(hookBannerText || ""),
        ctaText: String(ctaText || ""),
        isEnglish: isEn,
      });

      const neuroAnalysis = mergeOrBuildNeuroBlueprint(undefined, {
        script: rewrite.script || String(script || ""),
        hookBannerText: rewrite.hookBannerText || String(hookBannerText || ""),
        ctaText: rewrite.ctaText || String(ctaText || ""),
        frameworkId: normalizedNeuroFramework,
        mode: normalizedMode,
        language: isEn ? "en" : "vi",
        observedVisuals: Array.isArray(observedVisuals) ? observedVisuals : [],
        uniqueSellingPoints: Array.isArray(uniqueSellingPoints) ? uniqueSellingPoints : [],
      });

      return {
        success: true,
        fallbackUsed,
        reason,
        variants: baseVariants,
        neuroAnalysis,
        safeRewrite: {
          safeScript: rewrite.script,
          safeHookBannerText: rewrite.hookBannerText,
          safeCtaText: rewrite.ctaText,
          afterReport: rewrite.afterReport,
          notesVi:
            rewrite.changedCount > 0
              ? `Đã tự động thay thế ${rewrite.changedCount} cụm từ rủi ro sang văn phong Sài Gòn an toàn.`
              : "Nội dung hiện tại đã đạt chuẩn an toàn nền tảng.",
        },
      };
    };

    const ai = getGoogleAI();
    if (!ai) {
      return res.json(buildDeterministicPayload(true, "AI_KEY_UNAVAILABLE"));
    }

    const complianceAudit = auditTikTokCompliance({
      script: String(script || ""),
      hookBannerText: String(hookBannerText || ""),
      ctaText: String(ctaText || ""),
    });

    const promptText = `
Bạn là ${modeGuidance.personaRoleVi}.
Chế độ nội dung: "${normalizedMode.toUpperCase()}" | Tiêu đề: "${cleanName}" | Chuyên mục: "${category || normalizedMode}".
Tóm tắt: "${String(summary || "").slice(0, 350)}"
Điểm nổi bật đã kiểm chứng: ${JSON.stringify((uniqueSellingPoints || []).slice(0, 3))}
Chi tiết hình ảnh quan sát được: ${JSON.stringify((observedVisuals || []).slice(0, 3))}
Ngôn ngữ mục tiêu: ${isEn ? "English" : "Tiếng Việt (phương ngữ Sài Gòn / Nam Bộ tự nhiên)"}

Kịch bản hiện tại: "${String(script || "").slice(0, 1200)}"
Hook hiện tại: "${String(hookBannerText || "").slice(0, 220)}"
CTA hiện tại: "${String(ctaText || "").slice(0, 220)}"
Quy định an toàn bắt buộc cho chế độ ${normalizedMode.toUpperCase()}: ${modeGuidance.policyRulesVi}
Điểm tuân thủ hiện tại: ${complianceAudit.score}/100.

${buildNeuroFrameworkPromptDirective({
  frameworkId: normalizedNeuroFramework,
  mode: normalizedMode,
  language: isEn ? "en" : "vi",
  tonePreset: typeof tonePreset === "string" ? tonePreset : undefined,
})}

NHIỆM VỤ:
1. Tạo đúng 3 biến thể Hook 3 giây đầu thuộc 3 góc tiếp cận đúng chuyên mục ${normalizedMode.toUpperCase()}:
   - "pain_point": Cảnh báo rủi ro / điều cần lưu ý thực tế đúng bối cảnh.
   - "visual_curiosity": Tò mò thị giác bám sát chi tiết quan sát được trong khung hình.
   - "value_anchor": Neo giá trị cốt lõi & kết luận khách quan (${modeGuidance.closingDirectiveVi}).
   Mỗi biến thể gồm: hookBannerText (CHỮ IN HOA ngắn gọn 8-14 từ), spokenOpening (1 câu mở đầu tự nhiên khớp giọng đọc, dưới 24 từ), rationaleVi (lý do ngắn).
2. Chuẩn hóa "safeScript", "safeHookBannerText", "safeCtaText" sạch 100% chính sách nền tảng nhưng vẫn giữ nhịp lôi cuốn tự nhiên${isEn ? "" : " bằng từ vựng Sài Gòn (nha, thiệt, coi, tụi mình...)"}. KHÔNG bịa thông số và KHÔNG chèn CTA bán hàng vào các chế độ phi bán hàng.
`;

    try {
      const response: any = await Promise.race([
        generateWithRetry(
          (model) =>
            ai.models.generateContent({
              model,
              contents: [{ parts: [{ text: promptText }] }],
              config: buildSafeModelConfig(model, {
                responseMimeType: "application/json",
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    painPointBanner: { type: Type.STRING },
                    painPointOpening: { type: Type.STRING },
                    painPointRationale: { type: Type.STRING },
                    curiosityBanner: { type: Type.STRING },
                    curiosityOpening: { type: Type.STRING },
                    curiosityRationale: { type: Type.STRING },
                    valueBanner: { type: Type.STRING },
                    valueOpening: { type: Type.STRING },
                    valueRationale: { type: Type.STRING },
                    safeScript: { type: Type.STRING },
                    safeHookBannerText: { type: Type.STRING },
                    safeCtaText: { type: Type.STRING },
                    notesVi: { type: Type.STRING },
                  },
                  required: [
                    "painPointBanner",
                    "painPointOpening",
                    "curiosityBanner",
                    "curiosityOpening",
                    "valueBanner",
                    "valueOpening",
                    "safeScript",
                    "safeHookBannerText",
                    "safeCtaText",
                  ],
                },
              }),
            }),
          1,
          500,
          PRIMARY_TEXT_VISION_MODEL,
          true,
          7500
        ),
        new Promise((_, reject) => setTimeout(() => reject(new Error("AI_HOOK_COMPLIANCE_TIMEOUT")), 15000)),
      ]);

      const parsed = safeParseGeminiJson<Record<string, any>>(response.text || "{}");
      const rawVariants: ReturnType<typeof generateHookMultiverse> = [
        {
          id: "pain_point",
          badgeLabel: "A · Nỗi Đau 3s",
          titleVi: "Cảnh Báo Tránh Mua Nhầm & Nỗi Đau Thực Tế",
          hookBannerText: applyServerSpellCorrections(String(parsed.painPointBanner || ""), !isEn).toUpperCase(),
          spokenOpening: applyServerSpellCorrections(String(parsed.painPointOpening || ""), !isEn),
          hookStyle: "tiktok-red",
          rationaleVi: String(parsed.painPointRationale || "Tạo điểm dừng ngón tay ngay 2 giây đầu."),
        },
        {
          id: "visual_curiosity",
          badgeLabel: "B · Tò Mò Thị Giác",
          titleVi: "Soi Cận Cảnh Chi Tiết Thực Tế Trong Video",
          hookBannerText: applyServerSpellCorrections(String(parsed.curiosityBanner || ""), !isEn).toUpperCase(),
          spokenOpening: applyServerSpellCorrections(String(parsed.curiosityOpening || ""), !isEn),
          hookStyle: "cyberpunk-neon",
          rationaleVi: String(parsed.curiosityRationale || "Liên kết trực tiếp lời đọc với khung hình đang chiếu."),
        },
        {
          id: "value_anchor",
          badgeLabel: "C · Neo Giá Trị",
          titleVi: "Neo Giá Trị & Lý Do Đáng Trải Nghiệm",
          hookBannerText: applyServerSpellCorrections(String(parsed.valueBanner || ""), !isEn).toUpperCase(),
          spokenOpening: applyServerSpellCorrections(String(parsed.valueOpening || ""), !isEn),
          hookStyle: "tiktok-yellow",
          rationaleVi: String(parsed.valueRationale || "Tăng độ tin cậy chuyển đổi sang giỏ hàng."),
        },
      ];

      const sanitizedVariants = rawVariants.map((v) => ({
        ...v,
        hookBannerText: rewriteReviewForCompliance({
          script: "",
          hookBannerText: v.hookBannerText,
          ctaText: "",
          isEnglish: isEn,
        }).hookBannerText,
        spokenOpening: rewriteReviewForCompliance({
          script: v.spokenOpening,
          hookBannerText: "",
          ctaText: "",
          isEnglish: isEn,
        }).script,
      }));

      const finalRewrite = rewriteReviewForCompliance({
        script: applyServerSpellCorrections(String(parsed.safeScript || script || ""), !isEn),
        hookBannerText: applyServerSpellCorrections(String(parsed.safeHookBannerText || hookBannerText || ""), !isEn),
        ctaText: applyServerSpellCorrections(String(parsed.safeCtaText || ctaText || ""), !isEn),
        isEnglish: isEn,
      });

      const updatedNeuroBlueprint = mergeOrBuildNeuroBlueprint(undefined, {
        script: finalRewrite.script,
        hookBannerText: finalRewrite.hookBannerText,
        ctaText: finalRewrite.ctaText,
        frameworkId: normalizedNeuroFramework,
        mode: normalizedMode,
        language: isEn ? "en" : "vi",
        observedVisuals: Array.isArray(observedVisuals) ? observedVisuals : [],
        uniqueSellingPoints: Array.isArray(uniqueSellingPoints) ? uniqueSellingPoints : [],
      });

      return res.json({
        success: true,
        fallbackUsed: false,
        variants: sanitizedVariants,
        neuroAnalysis: updatedNeuroBlueprint,
        safeRewrite: {
          safeScript: finalRewrite.script,
          safeHookBannerText: finalRewrite.hookBannerText,
          safeCtaText: finalRewrite.ctaText,
          afterReport: finalRewrite.afterReport,
          notesVi: String(parsed.notesVi || "AI đã tối ưu Hook 3s & chuẩn hóa ngôn từ Sài Gòn an toàn."),
        },
      });
    } catch (aiErr: any) {
      console.warn("[HOOK-COMPLIANCE-AI-FALLBACK]", aiErr?.message || aiErr);
      return res.json(buildDeterministicPayload(true, aiErr?.message || "AI_FALLBACK"));
    }
  } catch (error: any) {
    console.error("Lỗi AI Hook & Policy Shield:", error);
    return res.status(500).json({ error: error?.message || "Lỗi xử lý Hook & Chính sách." });
  }
});

// Endpoint: Omnichannel Multimedia Content Repurposing Matrix (TikTok/Reels, YouTube SEO & Chapters, X Thread, Facebook/LinkedIn, Cover Headlines)
app.post("/api/studio/repurpose", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const {
      review,
      editedScript = "",
      durationSec = 30,
      reviewType = "product",
      language = "vi",
    } = req.body || {};

    if (!review || (!review.productName && !review.summary && !review.detailedReview)) {
      return res.status(400).json({
        success: false,
        error: "Thiếu dữ liệu phân tích video đầu vào để chuyển thể đa nền tảng.",
        code: "INVALID_INPUT",
      });
    }

    const ai = getGoogleAI();
    if (!ai) {
      return res.status(503).json({
        success: false,
        error: "Chưa cấu hình khóa GEMINI_API_KEY trên máy chủ nên không thể tạo bộ nội dung đa nền tảng.",
        code: "AI_KEY_MISSING",
        retryable: false,
      });
    }

    const isEn = language === "en";
    const isRealEstate = reviewType === "realestate" || review.reviewMode === "realestate" || Boolean(review.realEstateAnalysis);
    const isCivic = !isRealEstate && (reviewType === "civic" || review.reviewMode === "civic" || Boolean(review.civicAnalysis));
    const isCrypto = !isRealEstate && !isCivic && (reviewType === "crypto" || review.reviewMode === "crypto");
    const safeDuration = Math.max(8, Math.min(600, Math.round(Number(durationSec) || 30)));
    const cryptoMeta = review.cryptoAnalysis || null;
    const civicMeta = review.civicAnalysis || null;
    const realEstateMeta = review.realEstateAnalysis || null;
    const marketAssetClass = cryptoMeta?.marketType || "CRYPTO";

    const factsContext = {
      mode: isRealEstate
        ? `real_estate_luxury_${(realEstateMeta?.propertyType || "APARTMENT").toLowerCase()}`
        : isCivic
          ? `civic_watch_${(civicMeta?.domainType || "TRAFFIC").toLowerCase()}`
          : isCrypto
            ? `market_analysis_${marketAssetClass.toLowerCase()}`
            : reviewType === "normal"
              ? "vlog_storytelling"
              : "product_review",
      title: String(review.productName || "").slice(0, 180),
      category: String(review.category || "").slice(0, 80),
      summary: String(review.summary || "").slice(0, 600),
      targetedAudience: String(review.targetedAudience || "").slice(0, 200),
      pros: Array.isArray(review.pros) ? review.pros.slice(0, 5) : [],
      cons: Array.isArray(review.cons) ? review.cons.slice(0, 4) : [],
      keyPoints: Array.isArray(review.uniqueSellingPoints) ? review.uniqueSellingPoints.slice(0, 5) : [],
      observedVisuals: Array.isArray(review.observedVisuals) ? review.observedVisuals.slice(0, 6) : [],
      script: String(editedScript || review.marketingScript || "").slice(0, 2000),
      detailedReview: String(review.detailedReview || "").slice(0, 1800),
      ctaText: String(review.ctaText || "").slice(0, 200),
      realEstateMetadata: isRealEstate && realEstateMeta ? {
        propertyType: realEstateMeta.propertyType,
        segmentLabelVi: realEstateMeta.segmentLabelVi || "",
        projectOrDeveloper: realEstateMeta.projectOrDeveloper || "",
        locationSummary: realEstateMeta.locationSummary || "",
        keyMetrics: realEstateMeta.keyMetrics || undefined,
        architecturalHighlights: (realEstateMeta.architecturalHighlights || []).slice(0, 4),
        interiorAndFinishingObserved: (realEstateMeta.interiorAndFinishingObserved || []).slice(0, 4),
        surroundingAmenities: (realEstateMeta.surroundingAmenities || []).slice(0, 4),
        dueDiligenceRisks: (realEstateMeta.dueDiligenceRisks || []).slice(0, 4),
        buyerPersonaFit: realEstateMeta.buyerPersonaFit || "",
      } : undefined,
      civicMetadata: isCivic && civicMeta ? {
        domainType: civicMeta.domainType,
        severityLevel: civicMeta.severityLevel,
        incidentCategory: civicMeta.incidentCategory,
        observedPlateOrId: civicMeta.observedPlateOrId || "",
        locationContext: civicMeta.locationContext || "",
        observedBehaviorFacts: (civicMeta.observedBehaviorFacts || []).slice(0, 5),
        legalReferences: (civicMeta.legalReferences || []).slice(0, 3),
        safetyRisksAndImpact: (civicMeta.safetyRisksAndImpact || []).slice(0, 4),
        reportingChannels: (civicMeta.reportingChannels || []).slice(0, 4),
      } : undefined,
      marketMetadata: isCrypto && cryptoMeta ? {
        marketType: marketAssetClass,
        tradingSession: cryptoMeta.tradingSession || "",
        tickers: cryptoMeta.assetTickers || [],
        sentiment: cryptoMeta.marketSentiment || "NEUTRAL",
        timeframe: cryptoMeta.timeframe || "",
        keyLevelsSummary: cryptoMeta.keyLevelsSummary || undefined,
        observedPriceLevels: (cryptoMeta.observedPriceLevels || []).slice(0, 5),
        keyIndicators: (cryptoMeta.keyIndicators || []).slice(0, 5),
        macroDrivers: (cryptoMeta.macroDrivers || []).slice(0, 4),
        bullishCatalysts: (cryptoMeta.bullishCatalysts || []).slice(0, 4),
        riskFactors: (cryptoMeta.riskFactors || []).slice(0, 4),
      } : undefined,
    };

    const repurposePrompt = `
Bạn là Giám Đốc Nội Dung Đa Nền Tảng (Head of Multimedia Distribution).
Nhiệm vụ của bạn là chuyển thể DỮ LIỆU ĐÃ PHÂN TÍCH bên dưới thành bộ nội dung phân phối hoàn chỉnh cho 4 nền tảng (TikTok/Reels/Shorts, YouTube SEO + Chapters, Chuỗi X/Twitter Thread, Bài phân tích Facebook/LinkedIn) và 3 tiêu đề ảnh bìa (Cover Poster Headlines) có tỷ lệ nhấp (CTR) cao.

DỮ LIỆU GỐC (CHỈ ĐƯỢC DÙNG SỰ THẬT CÓ TRONG DỮ LIỆU NÀY):
${JSON.stringify(factsContext, null, 2)}

THỜI LƯỢNG VIDEO THỰC TẾ: ${safeDuration} giây.
NGÔN NGỮ ĐẦU RA BẮT BUỘC: ${isEn ? "English (natural, authoritative, modern social copy)" : "Tiếng Việt tự nhiên, sắc sảo, giàu sức thuyết phục (ưu tiên phong thái biên tập hiện đại, gần gũi miền Nam cho TikTok/Facebook)"}.

QUY TẮC NGHIÊM NGẶT:
1. ZERO HALLUCINATION: Tuyệt đối KHÔNG bịa thêm biển số xe, địa điểm, diện tích m², tình trạng sổ hồng, giá tiền, tỷ giá, số pips, mức vốn hóa, thông số kỹ thuật, tỷ lệ phần trăm, hoặc lời hứa cam kết không có trong DỮ LIỆU GỐC.
2. ${isRealEstate
      ? `CHẾ ĐỘ THẨM ĐỊNH BẤT ĐỘNG SẢN HẠNG SANG (${realEstateMeta?.segmentLabelVi || 'Luxury Property'}): Giữ phong thái tinh tế, sang trọng chuẩn tạp chí kiến trúc & chuyên gia thẩm định. Tuyệt đối KHÔNG cam kết tăng giá x2, không ép cọc khan hiếm giả; BẮT BUỘC lồng ghép gợi ý kiểm tra pháp lý & trải nghiệm thực địa trước khi đặt cọc. Dùng hashtag phù hợp (#BatDongSan, #ReviewNhaDep, #KienTrucNoiThat, #DauTuBatDongSan).`
      : isCivic
        ? `CHẾ ĐỘ PHẢN ÁNH GIAO THÔNG & AN NINH TRẬT TỰ (${civicMeta?.domainType || 'TRAFFIC'}): Giữ giọng khách quan chuẩn báo chí cộng đồng, tuyệt đối KHÔNG công kích cá nhân/truy lùng danh tính (anti-doxxing) hay quy chụp cảm tính. BẮT BUỘC lồng ghép thông điệp nâng cao ý thức cộng đồng & nhắc kênh tiếp nhận chính thống (VNeID / CSGT / 113 / Cổng phản ánh địa phương). Dùng hashtag phù hợp (#AnToanGiaoThong, #VanHoaGiaoThong, #AnNinhTratTu, #PhanAnhHienTruong).`
        : isCrypto
          ? `CHẾ ĐỘ THỊ TRƯỜNG TÀI CHÍNH (${marketAssetClass}): Giữ giọng khách quan, đa kịch bản (Bullish & Risk Management). BẮT BUỘC gắn lưu ý NFA (Không phải lời khuyên đầu tư) ngắn gọn cuối X Thread, YouTube Description và Facebook/LinkedIn Post. Dùng hashtag phù hợp thị trường ${marketAssetClass === 'FOREX' ? 'Forex/Vàng (#ForexAnalysis, #XAUUSD, #EURUSD, #PriceAction)' : marketAssetClass === 'MIXED' ? 'Crypto & Forex (#CryptoAnalysis, #Forex, #DXY, #MarketBrief)' : 'Crypto/Web3 (#CryptoAnalysis, #BTC, #MarketBrief)'}.`
          : "TUÂN THỦ CHÍNH SÁCH SÀN: Tuyệt đối tránh các cụm bị bóp reach như 'trị dứt điểm', 'cam kết 100%', 'rẻ nhất thị trường', 'inbox zalo'."}
3. YouTube Chapters phải phân bổ hợp lý trong tổng thời lượng 00:00 đến ${String(Math.floor(safeDuration / 60)).padStart(2, "0")}:${String(safeDuration % 60).padStart(2, "0")} (3 đến 5 mốc).
4. X Thread gồm 4 hoặc 5 post ngắn gọn (< 260 ký tự mỗi post), đánh số rõ 1/4, 2/4...
5. Cover Headlines gồm đúng 3 phương án: mỗi phương án có headline (4-6 từ cực đắt giá, in đậm thu hút), subKicker (2-4 từ bổ trợ), và angle (tên góc tiếp cận).
`;

    const response: any = await generateWithRetry(
      (model) =>
        ai.models.generateContent({
          model,
          contents: [{ parts: [{ text: repurposePrompt }] }],
          config: buildSafeModelConfig(model, {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                tiktokReels: {
                  type: Type.OBJECT,
                  properties: {
                    hookLine: { type: Type.STRING },
                    caption: { type: Type.STRING },
                    hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
                    pinnedComment: { type: Type.STRING },
                  },
                  required: ["hookLine", "caption", "hashtags", "pinnedComment"],
                },
                youtubeSeo: {
                  type: Type.OBJECT,
                  properties: {
                    titleVariants: { type: Type.ARRAY, items: { type: Type.STRING } },
                    description: { type: Type.STRING },
                    chapters: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          timecode: { type: Type.STRING },
                          title: { type: Type.STRING },
                        },
                        required: ["timecode", "title"],
                      },
                    },
                    tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ["titleVariants", "description", "chapters", "tags"],
                },
                xThread: { type: Type.ARRAY, items: { type: Type.STRING } },
                facebookLinkedIn: {
                  type: Type.OBJECT,
                  properties: {
                    headline: { type: Type.STRING },
                    postBody: { type: Type.STRING },
                  },
                  required: ["headline", "postBody"],
                },
                coverHeadlines: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      headline: { type: Type.STRING },
                      subKicker: { type: Type.STRING },
                      angle: { type: Type.STRING },
                    },
                    required: ["headline", "subKicker", "angle"],
                  },
                },
                complianceNotes: { type: Type.STRING },
              },
              required: [
                "tiktokReels",
                "youtubeSeo",
                "xThread",
                "facebookLinkedIn",
                "coverHeadlines",
                "complianceNotes",
              ],
            },
          }),
        }),
      2,
      800,
      PRIMARY_TEXT_VISION_MODEL,
      true,
      25000
    );

    const rawText = response?.text || "";
    if (!rawText.trim()) {
      throw new Error("Mô hình AI không trả về nội dung chuyển thể đa nền tảng.");
    }

    const parsed = safeParseGeminiJson<Record<string, any>>(rawText);

    return res.json({
      success: true,
      repurpose: {
        language: isEn ? "en" : "vi",
        generatedAt: new Date().toISOString(),
        tiktokReels: {
          hookLine: String(parsed?.tiktokReels?.hookLine || ""),
          caption: String(parsed?.tiktokReels?.caption || ""),
          hashtags: Array.isArray(parsed?.tiktokReels?.hashtags)
            ? parsed.tiktokReels.hashtags.slice(0, 10).map((t: any) => String(t))
            : [],
          pinnedComment: String(parsed?.tiktokReels?.pinnedComment || ""),
        },
        youtubeSeo: {
          titleVariants: Array.isArray(parsed?.youtubeSeo?.titleVariants)
            ? parsed.youtubeSeo.titleVariants.slice(0, 3).map((t: any) => String(t))
            : [],
          description: String(parsed?.youtubeSeo?.description || ""),
          chapters: Array.isArray(parsed?.youtubeSeo?.chapters)
            ? parsed.youtubeSeo.chapters.slice(0, 8).map((c: any) => ({
                timecode: String(c?.timecode || "00:00"),
                title: String(c?.title || ""),
              }))
            : [],
          tags: Array.isArray(parsed?.youtubeSeo?.tags)
            ? parsed.youtubeSeo.tags.slice(0, 12).map((t: any) => String(t))
            : [],
        },
        xThread: Array.isArray(parsed?.xThread)
          ? parsed.xThread.slice(0, 6).map((t: any) => String(t))
          : [],
        facebookLinkedIn: {
          headline: String(parsed?.facebookLinkedIn?.headline || ""),
          postBody: String(parsed?.facebookLinkedIn?.postBody || ""),
        },
        coverHeadlines: Array.isArray(parsed?.coverHeadlines)
          ? parsed.coverHeadlines.slice(0, 3).map((c: any) => ({
              headline: String(c?.headline || ""),
              subKicker: String(c?.subKicker || ""),
              angle: String(c?.angle || ""),
            }))
          : [],
        complianceNotes: String(parsed?.complianceNotes || ""),
      },
    });
  } catch (error: any) {
    console.error("[OMNICHANNEL-REPURPOSE-ERROR]", error?.message || error);
    const classified = classifyAiErrorResponse(
      error,
      "Không thể tạo bộ nội dung đa nền tảng",
      "REPURPOSE_FAILED"
    );
    return res.status(classified.status).json(classified.body);
  }
});

// Track Binance Square daily post quota safely in memory (UTC day reset)
const BINANCE_SQUARE_DAILY_LIMIT = 100;
const BINANCE_SQUARE_ENDPOINT = "https://www.binance.com/bapi/composite/v1/public/pgc/openApi/content/add";
const binanceSquareQuotaTracker: { utcDate: string; count: number } = {
  utcDate: new Date().toISOString().slice(0, 10),
  count: 0,
};

function getBinanceSquareDailyUsage(): { postsToday: number; remainingToday: number } {
  const today = new Date().toISOString().slice(0, 10);
  if (binanceSquareQuotaTracker.utcDate !== today) {
    binanceSquareQuotaTracker.utcDate = today;
    binanceSquareQuotaTracker.count = 0;
  }
  const postsToday = binanceSquareQuotaTracker.count;
  const remainingToday = Math.max(0, BINANCE_SQUARE_DAILY_LIMIT - postsToday);
  return { postsToday, remainingToday };
}

function getConfiguredBinanceSquareKey(): string | null {
  const raw = String(process.env.BINANCE_SQUARE_API_KEY || "").trim();
  if (!raw || raw === "MY_BINANCE_SQUARE_API_KEY") return null;
  return raw;
}

// Endpoint: Check Binance Square OpenAPI server configuration & daily quota
app.get("/api/crypto/binance-square/status", generalEndpointLimiter, (_req, res) => {
  const configured = Boolean(getConfiguredBinanceSquareKey());
  const { postsToday, remainingToday } = getBinanceSquareDailyUsage();
  return res.json({
    configured,
    dailyLimit: BINANCE_SQUARE_DAILY_LIMIT,
    postsToday,
    remainingToday,
    endpointReady: configured && remainingToday > 0,
  });
});

// Endpoint: AI Smart Composer specifically tailored for Binance Square plain-text Crypto posts
app.post("/api/crypto/binance-square/compose-ai", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const ai = getGoogleAI();
    if (!ai) {
      return res.status(503).json({
        success: false,
        error: "Hệ thống AI chưa sẵn sàng (thiếu cấu hình GEMINI_API_KEY trên máy chủ).",
        code: "MISCONFIGURED_API_KEY",
        retryable: false,
      });
    }

    const {
      productName = "",
      category = "",
      summary = "",
      marketingScript = "",
      cryptoAnalysis = null,
      style = "brief",
      language = "vi",
      mode = "video",
    } = req.body || {};

    const cleanTitle = String(productName || "").trim().slice(0, 220);
    const cleanSummary = String(summary || "").trim().slice(0, 1000);
    const cleanScript = String(marketingScript || "").trim().slice(0, 3000);
    const isEn = language === "en";
    const isVideoMode = mode !== "post";
    const styleKey = style === "deep_dive" || style === "script_summary" ? style : "brief";

    if (!cleanTitle && !cleanSummary && !cleanScript) {
      return res.status(400).json({
        success: false,
        error: "Thiếu dữ liệu phân tích Crypto để soạn tiêu đề SEO video Binance Square.",
        code: "EMPTY_CRYPTO_INPUT",
      });
    }

    const serializedCrypto = cryptoAnalysis
      ? JSON.stringify({
          assetTickers: cryptoAnalysis.assetTickers,
          marketSentiment: cryptoAnalysis.marketSentiment,
          timeframe: cryptoAnalysis.timeframe,
          keyLevelsSummary: cryptoAnalysis.keyLevelsSummary,
          observedPriceLevels: cryptoAnalysis.observedPriceLevels,
          keyIndicators: cryptoAnalysis.keyIndicators,
          bullishCatalysts: cryptoAnalysis.bullishCatalysts,
          riskFactors: cryptoAnalysis.riskFactors,
          tradingScenarios: cryptoAnalysis.tradingScenarios,
        }).slice(0, 3500)
      : "{}";

    const styleDirective = isVideoMode
      ? "INTERNATIONAL VIDEO SEO TITLE + CAPTION (STRICTLY UNDER 500 CHARACTERS TOTAL INCLUDING HASHTAGS): Write an internationally indexed, high-CTR crypto/forex video caption in clean English (or crisp bilingual lead + English global search keywords) containing verified $CASHTAGs, timeframe, exact support/resistance levels, core thesis, NFA/DYOR, and 4 international SEO hashtags."
      : styleKey === "deep_dive"
        ? isEn
          ? "Structured deep-dive (1,100–1,600 chars): sharp headline, chart levels, bullish vs bearish drivers, two scenarios, and concise NFA."
          : "Bài phân tích chuyên sâu có cấu trúc rõ (1.100–1.600 ký tự): tiêu đề sắc bén, mốc giá kỹ thuật, động lực tăng vs rủi ro, đa kịch bản theo dõi và lưu ý NFA."
        : styleKey === "script_summary"
          ? isEn
            ? "Companion summary adapted smoothly from the video narration (700–1,100 chars) plus chart levels and NFA."
            : "Bài chuyển thể súc tích từ kịch bản video (700–1.100 ký tự) kết hợp các mốc kỹ thuật quan sát được và lưu ý NFA."
          : isEn
            ? "Crisp high-signal Binance Square alpha note (450–750 chars): punchy opening hook, key levels, scenario bias, cashtags ($BTC style), and short NFA."
            : "Bản tin alpha ngắn gọn chuẩn feed Binance Square (450–750 ký tự): câu mở đầu thu hút, mốc giá hỗ trợ/kháng cự trọng tâm, kịch bản theo dõi và nhắc NFA.";

    const composePrompt = isVideoMode
      ? `You are a global quantitative crypto & macro video strategist optimizing Binance Square Video feeds for international SEO search.
Topic: ${cleanTitle} (${category})
Summary: ${cleanSummary}
Video Narration Context: ${cleanScript}
Observed Market Telemetry: ${serializedCrypto}

GOAL:
${styleDirective}

STRICT BINANCE SQUARE VIDEO SEO RULES:
1. INTERNATIONAL SEO HEADLINE ("seoTitle", 65–125 chars): Write a punchy global English headline with full asset name + cashtag (e.g., "Bitcoin ($BTC) [H4] Breakout Structure & Key Support Watch | $67,450.25") optimized for worldwide Binance Square search.
2. HARD <= 500 CHARACTER TOTAL LIMIT FOR "content": The ENTIRE "content" field — including the opening headline, telemetry line, concise core insight, brief NFA/DYOR, blank lines, and final 4 hashtags — MUST be 260 to 475 characters total (NEVER exceed 500 characters).
3. PLAIN TEXT ONLY: Never use Markdown (**bold**, *italic*, ###, backticks). Put seoTitle on line 1, then compact key levels (Support/Resistance/Bias), 1 crisp scenario takeaway + NFA/DYOR, and the 4 hashtags on the last line.
4. EXACT 4 INTERNATIONAL HASHTAGS: Format verified crypto tickers with $ prefix ($BTC, $ETH, $SOL) and pick STRICTLY 4 high-volume global English hashtags (e.g., #Bitcoin #Ethereum #CryptoAnalysis #BinanceSquare) in both "hashtags" and the final line of "content".
5. NUMERIC PRECISION & ZERO HYPE: Keep exact decimals, % changes, and ratios verbatim; never invent unseen prices; avoid profit guarantees or VIP solicitation (filter codes 20002/20022).

Return JSON with "seoTitle", "hashtags" (4 items), and "content" (strictly <= 500 characters).`
      : isEn
        ? `You are a senior quantitative market analyst writing directly for Binance Square.
Topic: ${cleanTitle} (${category})
Summary: ${cleanSummary}
Video Script Context: ${cleanScript}
Observed Market Telemetry: ${serializedCrypto}

STYLE TARGET:
${styleDirective}

STRICT BINANCE SQUARE OPENAPI RULES:
1. SEO HEADLINE ("seoTitle"): Create a high-CTR, search-friendly headline (55–105 chars) in plain text containing the main asset ticker ($BTC, $ETH, XAU/USD, etc.), timeframe if known, and primary technical thesis/key level.
2. PLAIN TEXT ONLY: Never use Markdown syntax like **bold**, *italic*, __underline__, backticks, or ### headings (the API does not render Markdown). Start "content" with the seoTitle on the first line, then use clean spacing, line breaks, and subtle unicode bullets (▸ or •).
3. CASHTAGS & EXACTLY 4 OPTIMAL HASHTAGS: Format verified crypto tickers with $ prefix (e.g., $BTC, $ETH, $SOL, $BNB) inside the post, and generate STRICTLY 4 optimal high-discoverability SEO hashtags in the "hashtags" array AND on the final line of "content".
4. NUMERIC PRECISION & ZERO HYPE: Keep exact decimals, % signs, and observed prices verbatim; never invent unseen prices, never promise guaranteed returns, 100% wins, or VIP/DM groups (avoid Binance filter codes 20002/20022).
5. Always include a short objective NFA / DYOR note inside the body text.

Return JSON with "seoTitle", "hashtags" (4 items), and "content".`
        : `Bạn là Chuyên Gia Phân Tích Thị Trường Crypto chuyên nghiệp viết bài đăng trực tiếp lên Binance Square.
Chủ đề: ${cleanTitle} (${category})
Tóm tắt: ${cleanSummary}
Ngữ cảnh kịch bản video: ${cleanScript}
Dữ liệu biểu đồ quan sát được: ${serializedCrypto}

YÊU CẦU PHONG CÁCH:
${styleDirective}

QUY TẮC NGHIÊM NGẶT CỦA BINANCE SQUARE OPENAPI:
1. TIÊU ĐỀ CHUẨN SEO ("seoTitle"): Viết tiêu đề thu hút chuẩn tìm kiếm (55–105 ký tự), văn bản thuần không Markdown, chứa mã coin/tài sản trọng tâm ($BTC, $ETH, XAU/USD...), khung thời gian (nếu có) và luận điểm/mốc giá chính.
2. CHỈ DÙNG VĂN BẢN THUẦN (PLAIN TEXT): Tuyệt đối KHÔNG dùng cú pháp Markdown (**chữ đậm**, *in nghiêng*, ### tiêu đề, dấu \`) vì API không hiển thị Markdown. Dòng đầu tiên của "content" phải là seoTitle, bên dưới xuống dòng thoáng, ký hiệu ▸ và • gọn gàng.
3. CASHTAG & ĐÚNG 4 HASHTAG TỐI ƯU NHẤT: Gắn ký hiệu $ cho các đồng coin quan sát được ($BTC, $ETH, $SOL, $BNB) và chọn ĐÚNG 4 hashtag chuẩn SEO có lượng tìm kiếm cao nhất (ví dụ #Bitcoin #CryptoAnalysis #PriceAction #BinanceSquare) đặt ở mảng "hashtags" và dòng cuối cùng của "content". Không viết thừa hoặc thiếu 4 hashtag.
4. CHÍNH XÁC SỐ LIỆU TUYỆT ĐỐI & CHUẨN BỘ LỌC SÀN: Giữ nguyên vẹn từng chữ số thập phân, dấu +/-/%, tỷ lệ R:R từ dữ liệu; không bịa mốc giá; tuyệt đối cấm từ cam kết lợi nhuận, "kèo bao win", "x100 chắc chắn", "inbox nhóm VIP" để tránh bộ lọc sàn (mã 20002/20022).
5. Luôn kèm câu nhắc quản trị rủi ro khách quan (NFA / DYOR). Văn phong tiếng Việt sắc bén, chuyên nghiệp, tự nhiên.

Trả về JSON gồm "seoTitle", "hashtags" (đúng 4 hashtag) và "content".`;

    const response = await generateWithRetry(
      (model) =>
        ai.models.generateContent({
          model,
          contents: [{ parts: [{ text: composePrompt }] }],
          config: buildSafeModelConfig(model, {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                seoTitle: { type: Type.STRING },
                hashtags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                content: { type: Type.STRING },
              },
              required: ["seoTitle", "hashtags", "content"],
            },
          }),
        }),
      2,
      800,
      PRIMARY_TEXT_VISION_MODEL,
      true,
      22000
    );

    const parsed = safeParseGeminiJson<{
      seoTitle?: string;
      hashtags?: string[];
      content?: string;
    }>(response.text || "{}");

    let cleanedPost = stripMarkdownForBinanceSquare(String(parsed?.content || ""));
    if (!cleanedPost) {
      throw new Error("AI không trả về nội dung tiêu đề SEO Binance Square hợp lệ.");
    }

    // Preserve financial ticker & decimal formatting line-by-line without flattening newlines
    cleanedPost = cleanedPost
      .split("\n")
      .map((line) => (line.trim() ? normalizeCryptoForexSubtitleText(line, cryptoAnalysis) : ""))
      .join("\n")
      .trim();

    const aiSeoTitle = stripMarkdownForBinanceSquare(String(parsed?.seoTitle || "")) || cleanedPost.split("\n")[0] || cleanTitle;
    if (aiSeoTitle && !cleanedPost.toLowerCase().includes(aiSeoTitle.toLowerCase().slice(0, 24))) {
      cleanedPost = `${aiSeoTitle}\n\n${cleanedPost}`;
    }

    const enforced = isVideoMode
      ? enforceUnder500InternationalVideoCaption(cleanedPost, {
          assetTickers: Array.isArray(cryptoAnalysis?.assetTickers) ? cryptoAnalysis.assetTickers : [],
          marketType: cryptoAnalysis?.marketType,
          marketSentiment: cryptoAnalysis?.marketSentiment,
          preferredHashtags: Array.isArray(parsed?.hashtags) ? parsed.hashtags : [],
          language: isEn ? "en" : "vi",
          maxChars: BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
        })
      : enforceExact4BinanceHashtags(cleanedPost, {
          assetTickers: Array.isArray(cryptoAnalysis?.assetTickers) ? cryptoAnalysis.assetTickers : [],
          marketType: cryptoAnalysis?.marketType,
          marketSentiment: cryptoAnalysis?.marketSentiment,
          preferredHashtags: Array.isArray(parsed?.hashtags) ? parsed.hashtags : [],
          language: isEn ? "en" : "vi",
        });

    const safety = isVideoMode
      ? auditBinanceSquareVideoSafety(enforced.content)
      : auditBinanceSquarePostSafety(enforced.content);
    return res.json({
      success: true,
      mode: isVideoMode ? "video" : "post",
      seoTitle: aiSeoTitle,
      hashtags: enforced.hashtags,
      content: enforced.content,
      safety,
    });
  } catch (error: any) {
    console.error("[BINANCE-SQUARE-COMPOSE-ERR]", error?.message || error);
    const classified = classifyAiErrorResponse(
      error,
      "Không thể tối ưu tiêu đề SEO Video Binance Square bằng AI",
      "BINANCE_SQUARE_COMPOSE_FAILED"
    );
    return res.status(classified.status).json(classified.body);
  }
});

// Endpoint: Secure Server-Side Proxy to Publish Post to Binance Square OpenAPI
app.post("/api/crypto/binance-square/publish", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const apiKey = getConfiguredBinanceSquareKey();
    if (!apiKey) {
      return res.status(503).json({
        success: false,
        error: "Chưa cấu hình khóa BINANCE_SQUARE_API_KEY trong Settings > Secrets của máy chủ.",
        code: "MISCONFIGURED_BINANCE_SQUARE_KEY",
        retryable: false,
      });
    }

    const rawContent = req.body?.content;
    const rawSeoTitle = typeof req.body?.seoTitle === "string" ? stripMarkdownForBinanceSquare(req.body.seoTitle).slice(0, 150) : "";
    const attachedVideoFileName =
      typeof req.body?.attachedVideoFileName === "string"
        ? req.body.attachedVideoFileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 140)
        : "";
    const publishTrigger = req.body?.publishTrigger === "auto_export" ? "auto_export" : "manual";

    if (typeof rawContent !== "string" || !rawContent.trim()) {
      return res.status(400).json({
        success: false,
        error: "Nội dung bài đăng không được để trống.",
        code: "EMPTY_POST_CONTENT",
      });
    }

    const cleanContent = stripMarkdownForBinanceSquare(rawContent);
    const safety = auditBinanceSquarePostSafety(cleanContent);
    if (!safety.safe) {
      const firstBlock = safety.issues.find((i) => i.severity === "block");
      return res.status(400).json({
        success: false,
        error: firstBlock?.messageVi || "Nội dung chưa đạt tiêu chuẩn kiểm duyệt an toàn trước khi đăng.",
        code: firstBlock?.code || "POST_SAFETY_BLOCKED",
        safety,
      });
    }

    const usageBefore = getBinanceSquareDailyUsage();
    if (usageBefore.remainingToday <= 0) {
      return res.status(429).json({
        success: false,
        error: "Đã đạt giới hạn 100 bài đăng/ngày qua Binance Square OpenAPI. Vui lòng thử lại vào ngày mai.",
        code: "BINANCE_SQUARE_DAILY_LIMIT",
        postsToday: usageBefore.postsToday,
        remainingToday: 0,
      });
    }

    const sendToBinanceSquare = async (
      bodyTextOnly: string
    ): Promise<{ upstreamRes: globalThis.Response; rawBodyText: string }> => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 16000);
      try {
        const upstreamRes = await fetch(BINANCE_SQUARE_ENDPOINT, {
          method: "POST",
          headers: {
            "X-Square-OpenAPI-Key": apiKey,
            "Content-Type": "application/json",
            "clienttype": "binanceSkill",
          },
          body: JSON.stringify({
            bodyTextOnly,
          }),
          signal: controller.signal,
        });
        const rawBodyText = await upstreamRes.text();
        return { upstreamRes, rawBodyText };
      } finally {
        clearTimeout(timeoutId);
      }
    };

    const callPublishWithTransientRetry = async (
      bodyTextOnly: string
    ): Promise<{ upstreamRes: globalThis.Response; payload: any }> => {
      let upstreamRes: globalThis.Response;
      let rawBodyText = "";
      try {
        const firstAttempt = await sendToBinanceSquare(bodyTextOnly);
        upstreamRes = firstAttempt.upstreamRes;
        rawBodyText = firstAttempt.rawBodyText;
        if ([502, 503, 504].includes(upstreamRes.status)) {
          await new Promise((r) => setTimeout(r, 1100));
          const retryAttempt = await sendToBinanceSquare(bodyTextOnly);
          upstreamRes = retryAttempt.upstreamRes;
          rawBodyText = retryAttempt.rawBodyText;
        }
      } catch {
        await new Promise((r) => setTimeout(r, 1100));
        const retryAttempt = await sendToBinanceSquare(bodyTextOnly);
        upstreamRes = retryAttempt.upstreamRes;
        rawBodyText = retryAttempt.rawBodyText;
      }

      let parsedPayload: any = null;
      try {
        parsedPayload = rawBodyText ? JSON.parse(rawBodyText) : null;
      } catch {
        parsedPayload = null;
      }
      return { upstreamRes, payload: parsedPayload };
    };

    const reqHashtags = Array.isArray(req.body?.hashtags)
      ? req.body.hashtags.map((h: any) => String(h))
      : [];
    const initialDetectedTags = extractCashtagsAndHashtags(cleanContent).hashtags;
    const initialTagTarget = Math.min(
      4,
      reqHashtags.length > 0 ? reqHashtags.length : initialDetectedTags.length || 4
    );

    let activeAttempt = repackCaptionForBinanceHashtagLimit(cleanContent, initialTagTarget, {
      preferredHashtags: reqHashtags.length > 0 ? reqHashtags : initialDetectedTags,
      maxChars: 4000,
    });

    let { upstreamRes, payload } = await callPublishWithTransientRetry(activeAttempt.content);
    let autoAdjustedHashtagNote: string | undefined;

    if (
      (!upstreamRes.ok || !payload || String(payload.code) !== "000000") &&
      isBinanceSquareHashtagLimitError(payload?.code, payload?.message)
    ) {
      const triedPayloads = new Set<string>([activeAttempt.content]);
      const fallbackTiers: Array<{ targetTags: number; stripCashtags: boolean }> = [
        { targetTags: 3, stripCashtags: false },
        { targetTags: 3, stripCashtags: true },
        { targetTags: 2, stripCashtags: true },
        { targetTags: 1, stripCashtags: true },
        { targetTags: 0, stripCashtags: true },
      ];

      for (const tier of fallbackTiers) {
        const nextAttempt = repackCaptionForBinanceHashtagLimit(cleanContent, tier.targetTags, {
          preferredHashtags: reqHashtags.length > 0 ? reqHashtags : initialDetectedTags,
          stripCashtagSymbols: tier.stripCashtags,
          maxChars: 4000,
        });
        if (triedPayloads.has(nextAttempt.content)) continue;
        triedPayloads.add(nextAttempt.content);

        const nextResp = await callPublishWithTransientRetry(nextAttempt.content);
        upstreamRes = nextResp.upstreamRes;
        payload = nextResp.payload;

        if (upstreamRes.ok && payload && String(payload.code) === "000000" && payload.data?.id) {
          activeAttempt = nextAttempt;
          autoAdjustedHashtagNote =
            activeAttempt.hashtags.length > 0
              ? `Đã tự động tinh gọn từ ${initialTagTarget} xuống ${activeAttempt.hashtags.length} hashtag theo giới hạn của Binance Square (Mã 220094).`
              : `Đã tự động tối giản hashtag theo giới hạn tài khoản Binance Square (Mã 220094).`;
          break;
        }
        if (!isBinanceSquareHashtagLimitError(payload?.code, payload?.message)) {
          break;
        }
      }
    }

    if (upstreamRes.ok && payload && String(payload.code) === "000000" && payload.data?.id) {
      const postId = String(payload.data.id).trim();
      binanceSquareQuotaTracker.count += 1;
      const usageAfter = getBinanceSquareDailyUsage();
      const postUrl = `https://www.binance.com/square/post/${encodeURIComponent(postId)}`;
      const publishedContent = activeAttempt.content;
      const extracted = extractCashtagsAndHashtags(publishedContent);
      const effectiveTitle = rawSeoTitle || publishedContent.split("\n")[0] || "Crypto Market Analysis";
      const effectiveHashtags =
        activeAttempt.hashtags.length > 0
          ? activeAttempt.hashtags
          : extracted.hashtags.slice(0, 4);

      const mediaUploadNote = [
        attachedVideoFileName
          ? `Bài phân tích chuẩn SEO & ${effectiveHashtags.length} hashtag đã đăng qua Binance Square OpenAPI; tệp MP4 "${attachedVideoFileName}" đã lưu sẵn về máy.`
          : undefined,
        autoAdjustedHashtagNote,
      ]
        .filter(Boolean)
        .join(" ") || undefined;

      console.info(
        `[BINANCE-SQUARE-PUBLISHED] id=${postId} trigger=${publishTrigger} chars=${publishedContent.length} hashtags=${effectiveHashtags.length} usage=${usageAfter.postsToday}/${BINANCE_SQUARE_DAILY_LIMIT}`
      );
      return res.json({
        success: true,
        postId,
        postUrl,
        publishedAt: new Date().toISOString(),
        seoTitle: effectiveTitle,
        hashtags: effectiveHashtags,
        attachedVideoFileName: attachedVideoFileName || undefined,
        publishTrigger,
        mediaUploadNote,
        postsToday: usageAfter.postsToday,
        remainingToday: usageAfter.remainingToday,
      });
    }

    const mapped = mapBinanceSquareErrorCode(payload?.code ?? upstreamRes.status, payload?.message);
    if (String(payload?.code) === "220009") {
      binanceSquareQuotaTracker.count = BINANCE_SQUARE_DAILY_LIMIT;
    }
    return res.status(mapped.status).json({
      success: false,
      error: mapped.message,
      code: mapped.errorCode,
      upstreamCode: payload?.code ? String(payload.code) : String(upstreamRes.status),
    });
  } catch (error: any) {
    const isAbort = error?.name === "AbortError";
    console.error("[BINANCE-SQUARE-PUBLISH-ERR]", error?.message || error);
    return res.status(isAbort ? 504 : 502).json({
      success: false,
      error: isAbort
        ? "Kết nối đến máy chủ Binance Square bị quá thời gian chờ. Vui lòng thử lại."
        : `Không thể đăng bài lên Binance Square: ${error?.message || "Lỗi kết nối mạng"}`,
      code: isAbort ? "BINANCE_SQUARE_TIMEOUT" : "BINANCE_SQUARE_NETWORK_ERROR",
      retryable: true,
    });
  }
});

interface BinanceVideoChunkSession {
  uploadId: string;
  sessionDir: string;
  fileName: string;
  totalSize: number;
  totalChunks: number;
  receivedIndices: Set<number>;
  chunkSizes: Map<number, number>;
  createdAt: number;
  assembling?: boolean;
}
const binanceVideoChunkSessions = new Map<string, BinanceVideoChunkSession>();
const binanceChunkCleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [id, sess] of binanceVideoChunkSessions.entries()) {
    if (now - sess.createdAt > 20 * 60 * 1000 && !sess.assembling) {
      try { fs.rmSync(sess.sessionDir, { recursive: true, force: true }); } catch {}
      diskReservationLedger.release(`bsq:${id}`);
      binanceVideoChunkSessions.delete(id);
    }
  }
}, 60 * 1000);
binanceChunkCleanupTimer.unref?.();

// Endpoint: Initialize chunked upload for Binance Square MP4 videos >12MB (bypasses Cloud Run 32MB request ceiling)
app.post("/api/crypto/binance-square/video-upload/init", aiEndpointLimiter, (req, res) => {
  const apiKey = getConfiguredBinanceSquareKey();
  if (!apiKey) {
    return res.status(503).json({
      success: false,
      error: "Chưa cấu hình khóa BINANCE_SQUARE_API_KEY trong Settings > Secrets của máy chủ.",
      code: "MISCONFIGURED_BINANCE_SQUARE_KEY",
      retryable: false,
    });
  }
  const usageBefore = getBinanceSquareDailyUsage();
  if (usageBefore.remainingToday <= 0) {
    return res.status(429).json({
      success: false,
      error: "Đã đạt giới hạn 100 lượt đăng/ngày qua Binance Square OpenAPI. Vui lòng thử lại vào ngày mai.",
      code: "BINANCE_SQUARE_DAILY_LIMIT",
    });
  }
  if (
    binanceVideoChunkSessions.size >= MAX_CHUNK_UPLOAD_SESSIONS ||
    chunkUploadSessions.size + binanceVideoChunkSessions.size >= MAX_TOTAL_UPLOAD_SESSIONS
  ) {
    return res.status(429).json({
      error: "Máy chủ đang xử lý quá nhiều phiên tải video lên cùng lúc. Vui lòng thử lại sau ít phút.",
      code: "TOO_MANY_UPLOAD_SESSIONS",
    });
  }

  const sizeNum = Number(req.body?.totalSize);
  const chunksNum = Number(req.body?.totalChunks);
  if (!isFinite(sizeNum) || sizeNum < 1024) {
    return res.status(400).json({ error: "Dung lượng Video MP4 không hợp lệ.", code: "INVALID_SIZE" });
  }
  if (sizeNum > 500 * 1024 * 1024) {
    return res.status(413).json({ error: "Dung lượng Video MP4 vượt quá giới hạn 500MB.", code: "FILE_TOO_LARGE" });
  }
  if (!Number.isInteger(chunksNum) || chunksNum < 1 || chunksNum > 2000) {
    return res.status(400).json({ error: "Số lượng phân đoạn tải lên không hợp lệ.", code: "INVALID_CHUNKS" });
  }

  const uploadId = crypto.randomUUID();
  const freeDiskBytes = checkAvailableDiskBytes(transcodeChunkRoot);
  const reservation = diskReservationLedger.tryReserve(`bsq:${uploadId}`, sizeNum * 2, freeDiskBytes);
  if (!reservation.ok) {
    return res.status(507).json({
      error: reservation.reason || "Dung lượng lưu trữ tạm trên máy chủ không đủ để nhận tệp video này.",
      code: reservation.code || "INSUFFICIENT_STORAGE",
    });
  }

  const sessionDir = sanitizeAndResolveChildPath(transcodeChunkRoot, `bsq_${uploadId}`);
  try {
    fs.mkdirSync(sessionDir, { recursive: true });
  } catch (err) {
    diskReservationLedger.release(`bsq:${uploadId}`);
    return res.status(500).json({
      error: "Không thể tạo thư mục tạm cho phiên tải Video.",
      code: "SESSION_INIT_ERROR",
    });
  }
  const safeName = String(req.body?.fileName || "crypto_video.mp4")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);

  binanceVideoChunkSessions.set(uploadId, {
    uploadId,
    sessionDir,
    fileName: safeName,
    totalSize: sizeNum,
    totalChunks: chunksNum,
    receivedIndices: new Set<number>(),
    chunkSizes: new Map<number, number>(),
    createdAt: Date.now(),
  });

  return res.status(201).json({
    success: true,
    uploadId,
    maxChunkBytes: 8 * 1024 * 1024,
  });
});

app.post(
  "/api/crypto/binance-square/video-upload/chunk/:uploadId/:chunkIndex",
  uploadEndpointLimiter,
  express.raw({ type: "application/octet-stream", limit: "12mb" }),
  async (req, res) => {
    const { uploadId, chunkIndex } = req.params;
    if (!isValidUuid(uploadId)) {
      return res.status(400).json({ error: "Mã phiên tải lên không hợp lệ.", code: "INVALID_UPLOAD_ID" });
    }
    const session = binanceVideoChunkSessions.get(uploadId);
    if (!session) {
      return res.status(404).json({ error: "Phiên tải Video lên không tồn tại hoặc đã hết hạn.", code: "SESSION_NOT_FOUND" });
    }
    if (session.assembling) {
      return res.status(409).json({ error: "Phiên tải Video đang được ghép nối.", code: "SESSION_BUSY" });
    }
    if (!/^\d+$/.test(chunkIndex)) {
      return res.status(400).json({ error: "Chỉ số phân đoạn Video không hợp lệ.", code: "INVALID_CHUNK_INDEX" });
    }
    const idx = Number(chunkIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= session.totalChunks) {
      return res.status(400).json({ error: "Chỉ số phân đoạn Video không hợp lệ.", code: "INVALID_CHUNK_INDEX" });
    }
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || buf.length === 0) {
      return res.status(400).json({ error: "Dữ liệu phân đoạn Video bị rỗng.", code: "EMPTY_CHUNK" });
    }

    const prevIdxSize = session.chunkSizes.get(idx) || 0;
    let totalReceivedBytes = 0;
    for (const sz of session.chunkSizes.values()) totalReceivedBytes += sz;
    const projectedBytes = totalReceivedBytes - prevIdxSize + buf.length;
    if (projectedBytes > 500 * 1024 * 1024 || projectedBytes > session.totalSize) {
      return res.status(413).json({
        error: "Tổng dung lượng các phân đoạn Video vượt quá dung lượng đã khai báo.",
        code: "CHUNK_SIZE_EXCEEDS_DECLARED",
      });
    }

    const partPath = sanitizeAndResolveChildPath(session.sessionDir, `part_${String(idx).padStart(6, "0")}`);
    try {
      await fs.promises.writeFile(partPath, buf);
      session.receivedIndices.add(idx);
      session.chunkSizes.set(idx, buf.length);
      return res.json({
        success: true,
        uploadId,
        chunkIndex: idx,
        receivedCount: session.receivedIndices.size,
        totalChunks: session.totalChunks,
      });
    } catch (err: any) {
      return res.status(500).json({
        error: `Lỗi lưu phân đoạn Video ${idx + 1}: ${err?.message || "Disk error"}`,
        code: "CHUNK_WRITE_ERROR",
      });
    }
  }
);

app.delete("/api/crypto/binance-square/video-upload/:uploadId", generalEndpointLimiter, (req, res) => {
  if (!isValidUuid(req.params.uploadId)) {
    return res.status(400).json({ error: "Mã phiên tải lên không hợp lệ." });
  }
  const session = binanceVideoChunkSessions.get(req.params.uploadId);
  if (session) {
    if (session.assembling) {
      return res.status(409).json({ error: "Phiên tải đang được ghép nối, không thể xóa lúc này.", code: "SESSION_BUSY" });
    }
    try { fs.rmSync(session.sessionDir, { recursive: true, force: true }); } catch {}
    diskReservationLedger.release(`bsq:${req.params.uploadId}`);
    binanceVideoChunkSessions.delete(req.params.uploadId);
    return res.json({ deleted: true });
  }
  return res.json({ deleted: false });
});

async function handleStartBinanceVideoPublishJob(req: express.Request, res: express.Response): Promise<any> {
  const uploadedTempPath = req.file?.path || "";
  let assembledChunkPath = "";
  let enqueuedTempCleanup = false;

  try {
    const apiKey = getConfiguredBinanceSquareKey();
    if (!apiKey) {
      return res.status(503).json({
        success: false,
        error: "Chưa cấu hình khóa BINANCE_SQUARE_API_KEY trong Settings > Secrets của máy chủ.",
        code: "MISCONFIGURED_BINANCE_SQUARE_KEY",
        retryable: false,
      });
    }

    const usageBefore = getBinanceSquareDailyUsage();
    if (usageBefore.remainingToday <= 0) {
      return res.status(429).json({
        success: false,
        error: "Đã đạt giới hạn 100 lượt đăng/ngày qua Binance Square OpenAPI. Vui lòng thử lại vào ngày mai.",
        code: "BINANCE_SQUARE_DAILY_LIMIT",
        postsToday: usageBefore.postsToday,
        remainingToday: 0,
      });
    }

    const rawCaption = typeof req.body?.content === "string" ? req.body.content : "";
    const rawSeoTitle =
      typeof req.body?.seoTitle === "string"
        ? stripMarkdownForBinanceSquare(req.body.seoTitle).slice(0, 150)
        : "";
    if (!rawCaption.trim()) {
      return res.status(400).json({
        success: false,
        error: "Tiêu đề/mô tả Video SEO không được để trống.",
        code: "EMPTY_VIDEO_CAPTION",
      });
    }

    let preferredHashtags: string[] = [];
    if (Array.isArray(req.body?.hashtags)) {
      preferredHashtags = req.body.hashtags.map((h: any) => String(h));
    } else if (typeof req.body?.hashtags === "string") {
      try {
        const parsedTags = JSON.parse(req.body.hashtags);
        if (Array.isArray(parsedTags)) preferredHashtags = parsedTags.map((h: any) => String(h));
      } catch {}
    }

    const strippedCaption = stripMarkdownForBinanceSquare(rawCaption);
    const detectedCaptionTags = extractCashtagsAndHashtags(strippedCaption).hashtags;
    const preSanitizedTargetCount = Math.min(
      4,
      preferredHashtags.length > 0 ? preferredHashtags.length : detectedCaptionTags.length || 4
    );
    const cleanCaption = repackCaptionForBinanceHashtagLimit(
      strippedCaption,
      preSanitizedTargetCount,
      {
        preferredHashtags:
          preferredHashtags.length > 0 ? preferredHashtags : detectedCaptionTags,
        maxChars: BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
      }
    ).content;

    const videoSafety = auditBinanceSquareVideoSafety(cleanCaption);
    if (!videoSafety.safe) {
      const firstBlock = videoSafety.issues.find((i) => i.severity === "block");
      return res.status(400).json({
        success: false,
        error:
          firstBlock?.messageVi ||
          "Tiêu đề/mô tả Video chưa đạt chuẩn SEO quốc tế (<500 ký tự) hoặc an toàn.",
        code: firstBlock?.code || "VIDEO_CAPTION_BLOCKED",
        safety: videoSafety,
      });
    }

    const transcodeJobId =
      typeof req.body?.transcodeJobId === "string" ? req.body.transcodeJobId.trim() : "";
    const chunkUploadId =
      typeof req.body?.chunkUploadId === "string" ? req.body.chunkUploadId.trim() : "";
    const publishTrigger = req.body?.publishTrigger === "auto_export" ? "auto_export" : "manual";

    let videoPath = "";
    let videoFileName = "";
    let cleanupVideoPath = false;
    let knownDurationSec = Number(req.body?.durationSec || 0);

    if (uploadedTempPath && fs.existsSync(uploadedTempPath)) {
      if (!validateMagicFileHeaderOnDisk(uploadedTempPath)) {
        return res.status(400).json({
          success: false,
          error: "Tệp video tải lên không có chữ ký nhị phân MP4/WebM hợp lệ.",
          code: "INVALID_VIDEO_SIGNATURE",
        });
      }
      videoPath = uploadedTempPath;
      videoFileName = (req.file?.originalname || req.body?.attachedVideoFileName || "crypto_analysis.mp4")
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .slice(0, 120);
      cleanupVideoPath = true;
    } else if (chunkUploadId && isValidUuid(chunkUploadId)) {
      const session = binanceVideoChunkSessions.get(chunkUploadId);
      if (!session) {
        return res.status(404).json({
          success: false,
          error: "Phiên tải Video phân đoạn đã hết hạn. Vui lòng thử lại.",
          code: "UPLOAD_SESSION_EXPIRED",
        });
      }
      if (session.assembling) {
        return res.status(409).json({
          success: false,
          error: "Phiên tải Video phân đoạn đang được ghép xử lý. Vui lòng chờ giây lát.",
          code: "UPLOAD_SESSION_BUSY",
        });
      }
      for (let i = 0; i < session.totalChunks; i++) {
        const partPath = sanitizeAndResolveChildPath(session.sessionDir, `part_${String(i).padStart(6, "0")}`);
        if (!fs.existsSync(partPath)) {
          return res.status(400).json({
            success: false,
            error: `Thiếu phân đoạn Video số ${i + 1}/${session.totalChunks}. Vui lòng thử lại.`,
            code: "MISSING_CHUNK",
          });
        }
        try {
          assertNoSymlinkPath(partPath);
        } catch {
          return res.status(400).json({
            success: false,
            error: "Phát hiện tệp phân đoạn không hợp lệ trong vùng lưu trữ tạm.",
            code: "SYMLINK_REJECTED",
          });
        }
      }
      session.assembling = true;
      assembledChunkPath = path.join(transcodeUploadDir, `bsq_${Date.now()}_${chunkUploadId}.mp4`);
      try {
        const outHandle = await fs.promises.open(assembledChunkPath, "w");
        try {
          for (let i = 0; i < session.totalChunks; i++) {
            const partPath = sanitizeAndResolveChildPath(session.sessionDir, `part_${String(i).padStart(6, "0")}`);
            assertNoSymlinkPath(partPath);
            const chunkBuf = await fs.promises.readFile(partPath);
            await outHandle.write(chunkBuf, 0, chunkBuf.length);
          }
        } finally {
          await outHandle.close();
        }
      } finally {
        fs.promises.rm(session.sessionDir, { recursive: true, force: true }).catch(() => {});
        diskReservationLedger.release(`bsq:${chunkUploadId}`);
        binanceVideoChunkSessions.delete(chunkUploadId);
      }

      if (!validateMagicFileHeaderOnDisk(assembledChunkPath)) {
        return res.status(400).json({
          success: false,
          error: "Tệp Video sau khi ghép không đúng định dạng MP4/WebM hợp lệ.",
          code: "INVALID_VIDEO_SIGNATURE",
        });
      }
      const assembledStat = await fs.promises.stat(assembledChunkPath);
      if (assembledStat.size > 500 * 1024 * 1024) {
        return res.status(413).json({
          success: false,
          error: "Dung lượng Video sau khi ghép vượt quá giới hạn 500MB.",
          code: "FILE_TOO_LARGE",
        });
      }
      if (assembledStat.size !== session.totalSize) {
        return res.status(400).json({
          success: false,
          error: "Tổng dung lượng Video sau khi ghép không khớp với dung lượng đã khai báo.",
          code: "SIZE_MISMATCH",
        });
      }
      videoPath = assembledChunkPath;
      videoFileName = session.fileName || "crypto_analysis.mp4";
      cleanupVideoPath = true;
    } else if (transcodeJobId && isValidUuid(transcodeJobId)) {
      const downloadable = transcodeJobManager.getDownloadableFile(transcodeJobId);
      const statusInfo = transcodeJobManager.getJobStatus(transcodeJobId);
      if (!downloadable || !fs.existsSync(downloadable.outputPath)) {
        return res.status(404).json({
          success: false,
          error:
            "Tệp MP4 tạm trên máy chủ đã hết hạn. Hệ thống đang chuẩn bị tải lại trực tiếp từ thiết bị hoặc bạn hãy đính kèm lại tệp MP4.",
          code: "TRANSCODE_JOB_EXPIRED",
        });
      }
      videoPath = downloadable.outputPath;
      videoFileName = downloadable.fileName;
      cleanupVideoPath = false; // Keep transcodeJobManager output intact for user re-downloads
      if (!knownDurationSec && statusInfo?.validation?.durationSec) {
        knownDurationSec = Number(statusInfo.validation.durationSec);
      }
    } else {
      return res.status(400).json({
        success: false,
        error:
          "Thiếu tệp Video MP4 hợp lệ để đăng lên Binance Square (hãy xuất MP4 hoặc đính kèm tệp MP4).",
        code: "MISSING_VIDEO_FILE",
      });
    }

    const idempotencyKey =
      typeof req.headers["idempotency-key"] === "string"
        ? req.headers["idempotency-key"]
        : typeof req.body?.idempotencyKey === "string"
          ? req.body.idempotencyKey
          : undefined;

    const job = binanceVideoPublishJobManager.createJob({
      apiKey,
      videoPath,
      videoFileName,
      cleanupVideoPath,
      durationSec: isFinite(knownDurationSec) && knownDurationSec > 0 ? knownDurationSec : undefined,
      cleanCaption,
      seoTitle: rawSeoTitle,
      preferredHashtags,
      publishTrigger,
      idempotencyKey,
      onPublishedQuotaIncrement: () => {
        binanceSquareQuotaTracker.count += 1;
        return getBinanceSquareDailyUsage();
      },
      onQuotaLimitReached: () => {
        binanceSquareQuotaTracker.count = BINANCE_SQUARE_DAILY_LIMIT;
      },
    });
    enqueuedTempCleanup = cleanupVideoPath;

    return res.status(202).json({
      success: true,
      ...job,
    });
  } catch (err: any) {
    console.error("[BINANCE-SQUARE-VIDEO-START-ERR]", err?.message || err);
    return res.status(err?.status || 500).json({
      success: false,
      error: err?.message || "Không thể khởi chạy tiến trình đăng Video lên Binance Square.",
      code: err?.code || "BINANCE_SQUARE_VIDEO_START_FAILED",
    });
  } finally {
    if (!enqueuedTempCleanup) {
      if (uploadedTempPath && fs.existsSync(uploadedTempPath)) {
        try { fs.unlinkSync(uploadedTempPath); } catch {}
      }
      if (assembledChunkPath && fs.existsSync(assembledChunkPath)) {
        try { fs.unlinkSync(assembledChunkPath); } catch {}
      }
    }
  }
}

const multipartVideoMiddleware: express.RequestHandler = (req, res, next) => {
  const ct = req.headers["content-type"] || "";
  if (ct.includes("multipart/form-data")) {
    return handleReservedMultipartUpload(req, res, next, {
      reservationPrefix: "bsq-mp",
      spaceMultiplier: 1,
      errorFormat: "binance",
    });
  }
  return next();
};

// Async start endpoint (responds in <40ms -> 100% immune to reverse proxy timeouts)
app.post(
  "/api/crypto/binance-square/publish-video/start",
  aiEndpointLimiter,
  multipartVideoMiddleware,
  handleStartBinanceVideoPublishJob
);

// Backward-compatible alias returning the immediate 202 async job handle
app.post(
  "/api/crypto/binance-square/publish-video",
  aiEndpointLimiter,
  multipartVideoMiddleware,
  handleStartBinanceVideoPublishJob
);

// Wait-free long-polling status endpoint for real-time progress without proxy timeout risk
app.get("/api/crypto/binance-square/publish-video/status/:jobId", async (req, res) => {
  const { jobId } = req.params;
  if (!isValidUuid(jobId)) {
    return res.status(400).json({
      success: false,
      error: "Mã phiên đăng Video Binance Square không hợp lệ.",
      code: "INVALID_JOB_ID",
    });
  }
  const since = parseInt(String(req.query.since || "0"), 10) || 0;
  const waitMs = Math.min(Math.max(parseInt(String(req.query.waitMs || "0"), 10) || 0, 0), 4000);
  const status =
    waitMs > 0
      ? await binanceVideoPublishJobManager.waitForJobChange(jobId, since, waitMs)
      : binanceVideoPublishJobManager.getJobStatus(jobId);

  if (!status) {
    return res.status(404).json({
      success: false,
      error: "Phiên đăng Video trên máy chủ không tồn tại hoặc đã hết hạn.",
      code: "JOB_NOT_FOUND",
    });
  }
  return res.json(status);
});

app.delete("/api/crypto/binance-square/publish-video/job/:jobId", generalEndpointLimiter, (req, res) => {
  if (!isValidUuid(req.params.jobId)) {
    return res.status(400).json({
      success: false,
      error: "Mã phiên đăng Video Binance Square không hợp lệ.",
      code: "INVALID_JOB_ID",
    });
  }
  const cancelled = binanceVideoPublishJobManager.cancelJob(req.params.jobId);
  return res.json({ cancelled });
});


// Endpoint: Translate subtitle segments for smart English & bilingual display
app.post("/api/translate-subtitles", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const { segments, targetLang = "en", reviewMode = "product", productName = "", cryptoAnalysis = null } = req.body;

    if (!segments || !Array.isArray(segments) || segments.length === 0) {
      return res.status(400).json({ error: "Thiếu danh sách các phân cảnh phụ đề cần dịch." });
    }

    const ai = getGoogleAI();
    if (!ai) {
      return res.status(503).json({
        success: false,
        error: "Chưa cấu hình GEMINI_API_KEY hoặc hệ thống AI chưa sẵn sàng.",
        code: "MISCONFIGURED_API_KEY",
        retryable: false
      });
    }

    const normalizedMode = normalizeReviewAnalysisMode(reviewMode);
    const domainGlossaryMap: Record<string, string> = {
      crypto: "Domain: Quantitative Crypto / Forex / Market Chart Analysis. Preserve exact tickers ($BTC, $ETH, XAU/USD, EUR/USD, DXY, EMA, RSI, R:R) and EVERY price/rate decimal digit verbatim (NEVER round 2,652.40 to 2,652 or drop trailing zeros in 1.0840, NEVER drop leading '+'/'-' in percentages). Use crisp trader phrasing (e.g., 'Holding support', 'Breakout watch', 'Liquidity sweep', 'Key resistance'). Never invent profit promises.",
      realestate: "Domain: Luxury Real Estate & Architectural Appraisal. Use elevated editorial real-estate English (e.g., 'Natural daylight', 'Panoramic view', 'Verified legal title', 'Prime connectivity', 'Bespoke finish').",
      civic: "Domain: Civic Traffic & Public Order Journalism. Use objective, concise broadcast-news English (e.g., 'Intersection footage', 'Signal violation', 'Dashcam record', 'Road safety reminder').",
      normal: "Domain: Authentic Daily Story / Lifestyle Vlog. Use warm, natural conversational English captions without pushy sales jargon.",
      product: "Domain: High-Converting Product Showcase (TikTok Shop / Reels / Shorts). Use punchy, tactile consumer-grade English (e.g., 'Sleek matte finish', 'Built for daily comfort', 'Worth every penny').",
    };
    const domainDirective = domainGlossaryMap[normalizedMode] || domainGlossaryMap.product;
    const cleanSubject = String(productName || "").trim().slice(0, 140);
    const observedLevelsNote =
      normalizedMode === "crypto" && cryptoAnalysis?.observedPriceLevels?.length
        ? `\n- Verified Chart Numbers Reference: ${cryptoAnalysis.observedPriceLevels
            .slice(0, 8)
            .map((l: any) => `${l.asset || ""} ${l.metricLabel || ""}: ${l.value || ""}`)
            .join(" | ")}`
        : "";

    const targetLanguageName = {
      vi: "Vietnamese",
      en: "English",
      ja: "Japanese",
      ko: "Korean",
      th: "Thai",
      zh: "Chinese (Simplified)"
    }[targetLang as string] || "English";

    const normalizedInputTexts: string[] = segments.map((seg: any) =>
      typeof seg === "string" ? seg.trim() : String(seg?.text ?? "").trim()
    );

    const promptText = `
You are a world-class broadcast localization director and copywriter specialized in short-form video subtitles (TikTok, Reels, YouTube Shorts, CapCut).
Your task is to localize a sequence of ${normalizedInputTexts.length} timed subtitle segments into ultra-clean, native ${targetLanguageName}.

CONTEXT:
${cleanSubject ? `- Video Subject: "${cleanSubject}"\n` : ""}- ${domainDirective}${observedLevelsNote}

CRITICAL REQUIREMENTS:
1. NATIVE COMMERCIAL PRECISION: Never translate literally word-for-word. Adapt idioms into fluent, punchy ${targetLanguageName}. Copy EVERY number, Forex decimal, percentage sign (+/-/%), currency symbol ($), ratio (R:R, 1:2.5), timeframe (M15/H4/D1), and ticker symbol ($BTC, XAU/USD, EUR/USD) 100% VERBATIM.
2. STRICT BROADCAST BREVITY: Each subtitle segment stays on screen for only 1.5–3 seconds. Keep EVERY translated segment crisp, readable, and strictly 2–8 words long (ideal <= 46 characters).
3. NARRATIVE CONTINUITY: Read all segments together as one flowing voiceover so pronouns, verb tense, and transitions flow seamlessly from segment [0] to [${normalizedInputTexts.length - 1}].
4. ZERO ARTIFACTS: Strip all brackets like [Music], (SFX), speaker prefixes (KOL:, MC:), markdown, or quotes. Return ONLY spoken subtitle text in clean Sentence Case.
5. EXACT 1-TO-1 ALIGNMENT: Return an array of EXACTLY ${normalizedInputTexts.length} strings in "translations", matching indices 0..${normalizedInputTexts.length - 1} one-for-one.

Input segments:
${normalizedInputTexts.map((txt: string, idx: number) => `[${idx}]: "${txt}"`).join("\n")}
`;

    const response = await generateWithRetry(
      (model) =>
        ai.models.generateContent({
          model: model,
          contents: [{ parts: [{ text: promptText }] }],
          config: buildSafeModelConfig(model, {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                translations: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: `Translated subtitle texts for each of the ${segments.length} input segments in exact order`
                }
              },
              required: ["translations"]
            }
          })
        }),
      2,
      800,
      PRIMARY_TEXT_VISION_MODEL,
      true,
      26000
    );

    const resultText = response.text;
    if (!resultText) {
      throw new Error("Không nhận được phản hồi dịch thuật từ AI.");
    }
    const translationsData = safeParseGeminiJson<{ translations?: string[] }>(resultText);
    const rawArr = Array.isArray(translationsData?.translations) ? translationsData.translations : [];
    const normalizedTranslations = segments.map((_seg: any, idx: number) => {
      const rawLine = String(rawArr[idx] || "");
      let cleaned = targetLang === "en" ? cleanEnglishSubtitleText(rawLine) : rawLine.trim();
      if (normalizedMode === "crypto" && cleaned) {
        cleaned = normalizeCryptoForexSubtitleText(cleaned, cryptoAnalysis);
      }
      return cleaned;
    });

    res.json({ translations: normalizedTranslations });

  } catch (error: any) {
    console.error("Lỗi dịch thuật phụ đề:", error);
    const classified = classifyAiErrorResponse(
      error,
      "Không thể dịch phụ đề",
      "TRANSLATE_FAILED"
    );
    res.status(classified.status).json(classified.body);
  }
});

// Endpoint: Comprehensive Smart Checker and Auto-Fixer for Reviews, Scripts and Subtitles
app.post("/api/check-and-fix-review-and-subtitles", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const { 
      detailedReview, 
      marketingScript, 
      summary, 
      ctaText, 
      subtitleSegments, 
      videoDuration, 
      language = 'vi',
      productName = '',
      adaptSouthern = language !== 'en',
      reviewType = 'product',
      cryptoAnalysis = null,
      salesFramework = 'auto',
      tonePreset = '',
    } = req.body;

    const normalizedMode = normalizeReviewAnalysisMode(reviewType);
    const modeGuidance = getModePromptGuidance(normalizedMode);
    const neuroDirective = buildNeuroFrameworkPromptDirective({
      frameworkId: normalizeNeuroFrameworkId(salesFramework),
      mode: normalizedMode,
      language: language === 'en' ? 'en' : 'vi',
      tonePreset: typeof tonePreset === 'string' ? tonePreset : undefined,
    });

    const ai = getGoogleAI();
    if (!ai) {
      return res.status(503).json({
        success: false,
        error: "Chưa cấu hình GEMINI_API_KEY hoặc hệ thống AI chưa sẵn sàng.",
        code: "MISCONFIGURED_API_KEY",
        retryable: false
      });
    }

    const duration = typeof videoDuration === 'number' && videoDuration > 0 ? videoDuration : 30;

    const cryptoPrecisionRule =
      normalizedMode === 'crypto'
        ? `
6. 📊 BẢO TOÀN 100% SỐ LIỆU CRYPTO & FOREX TRONG PHỤ ĐỀ:
   - Mọi mức giá ($67,450.25), tỷ giá Forex (1.0845, 2,652.40), phần trăm (+3.42%, -1.85%), pips, cặp tiền (XAU/USD, EUR/USD, $BTC), chỉ báo (RSI, EMA 200, MACD, DXY) và khung thời gian (M15, H1, H4, D1) là BẤT BIẾN.
   - TUYỆT ĐỐI KHÔNG tự làm tròn mất số lẻ, KHÔNG đổi số thành chữ, KHÔNG ngắt dòng/tách phân cảnh giữa cặp tiền và mức giá hay giữa chữ số thập phân!
   ${cryptoAnalysis?.observedPriceLevels?.length ? `- Mốc tham chiếu trực tiếp từ biểu đồ: ${cryptoAnalysis.observedPriceLevels.slice(0, 8).map((l: any) => `${l.asset || ''} ${l.metricLabel || ''}: ${l.value || ''}`).join(' | ')}` : ''}
`
        : '';

    const dialectInstruction = adaptSouthern ? `
2. 🗣️ ĐỒNG BỘ PHONG CÁCH NAM BỘ (THEO YÊU CẦU):
   - Chuyển các hư từ sang văn phong Nam Bộ / Sài Gòn ấm áp, tự nhiên (*nha, nha bạn, nha cả nhà, thiệt là, thiệt sự, coi, ngàn, như vầy, muỗng, chén, trái...*).
` : `
2. 🗣️ TÔN TRỌNG GIỌNG VĂN & PHƯƠNG NGỮ GỐC:
   - Giữ nguyên đại từ và phương ngữ gốc của người viết (không tự ý chuyển từ Bắc/Trung sang Nam hoặc ngược lại trừ khi sai chính tả).
`;

    const promptText = `
Bạn là ${modeGuidance.personaRoleVi} kiêm Chuyên gia Kiểm định Chất lượng Nội dung & Phụ đề (Chief Content QA & Subtitle Master).
Nhiệm vụ của bạn là rà soát, kiểm tra toàn diện và tự động sửa chữa triệt để mọi lỗi chính tả và cấu trúc trong bài viết, kịch bản lồng tiếng và phụ đề video theo đúng chuyên mục [${normalizedMode.toUpperCase()}]:

THÔNG TIN ĐẦU VÀO:
- Chế độ chuyên mục: ${normalizedMode.toUpperCase()}
- Tiêu đề / Chủ thể: "${productName}"
- Thời lượng video: ${duration.toFixed(1)} giây
- Ngôn ngữ chính: ${language === 'vi' ? 'Tiếng Việt' : 'Tiếng Anh'}
- Tóm tắt hiện tại: """${summary || ''}"""
- Kêu gọi hành động / Kết luận (CTA): """${ctaText || ''}"""
- Kịch bản lồng tiếng: """${marketingScript || ''}"""
- Bài viết chi tiết phân cảnh: """${detailedReview || ''}"""
- Danh sách phụ đề hiện tại (${Array.isArray(subtitleSegments) ? subtitleSegments.length : 0} phân cảnh):
${Array.isArray(subtitleSegments) ? subtitleSegments.map((s: any, idx: number) => `[${idx}] (${s.start}s -> ${s.end}s): "${s.text}"`).join('\n') : '(Chưa có phụ đề)'}

CÁC TIÊU CHUẨN KIỂM TRA VÀ TỰ ĐỘNG SỬA LỖI BẮT BUỘC:
1. ✍️ CHÍNH TẢ, NGỮ PHÁP & CÂU TỪ:
   - Sửa toàn bộ lỗi chính tả tiếng Việt (lỗi dấu hỏi/ngã, lỗi gõ Telex, lỗi từ ghép) hoặc ngữ pháp tiếng Anh.
   - Viết hoa đúng danh từ riêng, tên thương hiệu, mã hiệu hoặc địa danh.
   - Đảm bảo câu cú mạch lạc, chấm phẩy đúng nhịp thở thuyết minh.
${dialectInstruction}
3. 🛡️ TUÂN THỦ CHÍNH SÁCH NỀN TẢNG CHO CHẾ ĐỘ ${normalizedMode.toUpperCase()}:
   - ${modeGuidance.policyRulesVi}
   - Thay thế mọi cụm từ rủi ro hoặc sai giọng điệu bằng văn phong khách quan, tinh tế đúng chuyên mục.

4. ⏱️ CÂN CHỈNH ĐỘ DÀI & NHỊP ĐIỆU LỒNG TIẾNG + GIỮ ĐÚNG PHÁC ĐỒ TÂM LÝ THUYẾT PHỤC:
   - Tối ưu số từ của kịch bản lồng tiếng (marketingScript) sao cho khớp hoàn hảo với thời lượng video ${duration.toFixed(1)}s (trung bình 2.1 - 2.3 từ/giây).
   - Bố cục mạch kịch bản chuẩn: ${modeGuidance.closingDirectiveVi}
   - ${neuroDirective}

5. 🎬 ĐỒNG BỘ & SỬA LỖI PHỤ ĐỀ (SUBTITLE TIMELINE & CLEANING):
   - Phân chia lại danh sách phụ đề (fixedSubtitles) sao cho mỗi phân cảnh ngắn gọn (3-6 từ), không quá dài.
   - Loại bỏ mọi ký tự thừa như \`*\`, \`#\`, \`[B-roll]\`, \`(SFX)\` khỏi text phụ đề.
   - Căn chỉnh mốc thời gian start và end tăng dần liên tục từ 0.0s đến xấp xỉ ${duration.toFixed(1)}s, tuyệt đối không bị trùng lặp giây (overlap).
   - Viết hoa chữ cái đầu câu cho từng phân cảnh phụ đề chuẩn phong cách TikTok/CapCut.
${cryptoPrecisionRule}
6. 📋 TỔNG HỢP DANH SÁCH CÁC LỖI ĐÃ TÌM THẤY VÀ ĐÃ ĐƯỢC SỬA (fixedIssues):
   - Liệt kê 3-6 điểm lỗi cụ thể đã được hệ thống phát hiện và khắc phục tự động.

Hãy trả về phản hồi theo định dạng JSON với schema sau:
- fixedSummary: Chuỗi tóm tắt đã sửa lỗi
- fixedCtaText: Chuỗi CTA/kết luận phù hợp chế độ ${normalizedMode.toUpperCase()} đã sửa lỗi
- fixedMarketingScript: Chuỗi kịch bản lồng tiếng hoàn chỉnh đã sửa lỗi và tối ưu độ dài
- fixedDetailedReview: Chuỗi bài viết phân cảnh (Markdown) đã chuẩn hóa
- fixedSubtitles: Mảng các phân cảnh phụ đề đã sửa lỗi và đồng bộ thời gian (mỗi phần tử gồm { start: number, end: number, text: string })
- fixedIssues: Mảng các chuỗi mô tả lỗi đã sửa
- qualityScoreBefore: Số điểm chất lượng trước khi sửa (ví dụ: 78)
- qualityScoreAfter: Số điểm chất lượng sau khi sửa (ví dụ: 99)
- optimizationSummary: Tóm tắt ngắn gọn 1-2 câu về những cải tiến lớn nhất
`;

    const response = await generateWithRetry((model) =>
      ai.models.generateContent({
        model: model,
        contents: [{ parts: [{ text: promptText }] }],
        config: buildSafeModelConfig(model, {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              fixedSummary: { type: Type.STRING, description: "Tóm tắt đã sửa lỗi" },
              fixedCtaText: { type: Type.STRING, description: "CTA đã sửa lỗi" },
              fixedMarketingScript: { type: Type.STRING, description: "Kịch bản lồng tiếng đã sửa lỗi và chuẩn nhịp điệu" },
              fixedDetailedReview: { type: Type.STRING, description: "Bài review phân cảnh đã sửa lỗi" },
              fixedSubtitles: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    start: { type: Type.NUMBER, description: "Giây bắt đầu" },
                    end: { type: Type.NUMBER, description: "Giây kết thúc" },
                    text: { type: Type.STRING, description: "Câu phụ đề đã sửa lỗi" }
                  },
                  required: ["start", "end", "text"]
                },
                description: "Danh sách phụ đề đã sửa lỗi và phân bổ đều theo thời lượng"
              },
              fixedIssues: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Danh sách các lỗi đã phát hiện và sửa chữa"
              },
              qualityScoreBefore: { type: Type.NUMBER, description: "Điểm chất lượng ban đầu (1-100)" },
              qualityScoreAfter: { type: Type.NUMBER, description: "Điểm chất lượng sau khi sửa (1-100)" },
              optimizationSummary: { type: Type.STRING, description: "Tóm tắt kết quả kiểm tra sửa lỗi" }
            },
            required: [
              "fixedSummary", 
              "fixedCtaText", 
              "fixedMarketingScript", 
              "fixedDetailedReview", 
              "fixedSubtitles", 
              "fixedIssues", 
              "qualityScoreBefore", 
              "qualityScoreAfter", 
              "optimizationSummary"
            ]
          }
        })
      }),
      2,
      800,
      PRIMARY_TEXT_VISION_MODEL,
      true,
      28000
    );

    const resultText = response.text;
    if (!resultText) {
      throw new Error("Không nhận được kết quả phân tích sửa lỗi từ AI.");
    }
    const checkResult = safeParseGeminiJson<any>(resultText);
    if (checkResult && Array.isArray(checkResult.fixedSubtitles)) {
      const alignedOriginals = Array.isArray(subtitleSegments) ? subtitleSegments : undefined;
      checkResult.fixedSubtitles = sanitizeMonotonicSubtitles(
        checkResult.fixedSubtitles,
        alignedOriginals && alignedOriginals.length === checkResult.fixedSubtitles.length
          ? alignedOriginals
          : undefined,
        duration
      );
      if (normalizedMode === 'crypto') {
        checkResult.fixedSubtitles = autoHealCryptoSubtitles(
          checkResult.fixedSubtitles,
          cryptoAnalysis
        ).healedSegments;
      }
    }
    return res.json(checkResult);

  } catch (error: any) {
    console.error("Lỗi kiểm tra sửa lỗi bài viết review & phụ đề:", error);
    const classified = classifyAiErrorResponse(
      error,
      "Không thể kiểm tra & sửa lỗi bằng AI",
      "AUDIT_FAILED"
    );
    return res.status(classified.status).json(classified.body);
  }
});

function serverPreserveCase(original: string, target: string): string {
  if (!original || !target) return target;
  if (original === original.toUpperCase() && original !== original.toLowerCase()) return target.toUpperCase();
  const first = original.charAt(0);
  if (first === first.toUpperCase() && first !== first.toLowerCase()) {
    return target.charAt(0).toUpperCase() + target.slice(1);
  }
  return target;
}

function toServerUnicodeBoundaryRegex(regex: RegExp): RegExp {
  let src = regex.source;
  if (src.startsWith('^\\b')) {
    src = '^(?<![\\p{L}\\p{N}])' + src.slice(4);
  } else if (src.startsWith('\\b')) {
    src = '(?<![\\p{L}\\p{N}])' + src.slice(2);
  }
  if (src.endsWith('\\b$')) {
    src = src.slice(0, -4) + '(?![\\p{L}\\p{N}])$';
  } else if (src.endsWith('\\b')) {
    src = src.slice(0, -2) + '(?![\\p{L}\\p{N}])';
  }
  let flags = regex.flags;
  if (!flags.includes('u')) flags += 'u';
  if (!flags.includes('g')) flags += 'g';
  if (!flags.includes('i')) flags += 'i';
  return new RegExp(src, flags);
}

const SERVER_LOCAL_SPELL_RULES: Array<[RegExp, string, string]> = [
  [/\bmđóm\s+iếng\b/gi, 'mỗi miếng', "Sửa lỗi nhận diện/dính phím 'mđóm iếng' -> 'mỗi miếng'"],
  [/\bmđom\s+iếng\b/gi, 'mỗi miếng', "Sửa lỗi nhận diện/dính phím 'mđom iếng' -> 'mỗi miếng'"],
  [/\bmđón\s+iếng\b/gi, 'mỗi miếng', "Sửa lỗi nhận diện/dính phím 'mđón iếng' -> 'mỗi miếng'"],
  [/\bmđóm\s+miếng\b/gi, 'mỗi miếng', "Sửa lỗi nhận diện 'mđóm miếng' -> 'mỗi miếng'"],
  [/\bmđóm\b/gi, 'món', "Sửa lỗi nhận diện âm thanh: 'món'"],
  [/\bmđon\b/gi, 'món', "Sửa lỗi nhận diện âm thanh: 'món'"],
  [/\bmđom\b/gi, 'món', "Sửa lỗi nhận diện âm thanh: 'món'"],
  [/\biếng\s+(chuối|bánh|thịt|cá|trái|hoa|đậu|chả|gà|bò)/gi, 'miếng $1', "Sửa lỗi thiếu phụ âm đầu 'iếng' -> 'miếng'"],
  [/\bliu\s+r\.+u\b/gi, 'liu riu', "Chuẩn chính tả: 'liu riu'"],
  [/\bliu\s+riu\b/gi, 'liu riu', "Chuẩn chính tả: 'liu riu'"],
  [/\br\.+u\b/gi, 'riu', "Sửa lỗi ký tự chấm dính 'r.u' -> 'riu'"],
  [/\bchuối\s+nam\b/gi, 'chuối xiêm', "Chuẩn hóa tên chuối Nam Bộ: 'chuối xiêm'"],
  [/\bchuốinam\b/gi, 'chuối xiêm', "Tách từ dính: 'chuối xiêm'"],
  [/\bmiếngchuối\b/gi, 'miếng chuối', "Tách từ dính: 'miếng chuối'"],
  [/\bchuốixiêm\b/gi, 'chuối xiêm', "Tách từ dính: 'chuối xiêm'"],
  [/\bbánhchuối\b/gi, 'bánh chuối', "Tách từ dính: 'bánh chuối'"],
  [/\b(chiên|vàng|ngon|rất|da)\s+zòn\b/gi, '$1 giòn', "Chuẩn chính tả: '$1 giòn'"],
  [/\b(chiên|vàng|ngon|rất|da)\s+dòn\b/gi, '$1 giòn', "Chuẩn chính tả: '$1 giòn'"],
  [/\bvàng\s+dòn\b/gi, 'vàng giòn', "Chuẩn chính tả: 'vàng giòn'"],
  [/\bvàng\s+zòn\b/gi, 'vàng giòn', "Chuẩn chính tả: 'vàng giòn'"],
  [/\bchiên\s+dòn\b/gi, 'chiên giòn', "Chuẩn chính tả: 'chiên giòn'"],
  [/\bchiên\s+zòn\b/gi, 'chiên giòn', "Chuẩn chính tả: 'chiên giòn'"],
  [/\bdòn\s+rụm\b/gi, 'giòn rụm', "Chuẩn chính tả: 'giòn rụm'"],
  [/\bzòn\s+rụm\b/gi, 'giòn rụm', "Chuẩn chính tả: 'giòn rụm'"],
  [/\bzòn\b/gi, 'giòn', "Chuẩn chính tả: 'giòn'"],
  [/\bdòn\b/gi, 'giòn', "Chuẩn chính tả: 'giòn'"],
  [/\bthơm\s+phứt\b/gi, 'thơm phức', "Chuẩn chính tả: 'thơm phức'"],
  [/\bnóng\s+hỗi\b/gi, 'nóng hổi', "Chuẩn chính tả: 'nóng hổi'"],
  [/\bdầu\s+mở\b/gi, 'dầu mỡ', "Chuẩn chính tả: 'dầu mỡ'"],
  [/\bkhuấy\s+đều\b/gi, 'khuấy đều', "Chuẩn chính tả: 'khuấy đều'"],
  [/\bquấy\s+đều\b/gi, 'khuấy đều', "Chuẩn hóa ẩm thực Nam Bộ: 'khuấy đều'"],
  [/\bthơm\s+nức\s+mủi\b/gi, 'thơm nức mũi', "Chuẩn chính tả: 'thơm nức mũi'"],
  [/\bướp\s+da\s+vị\b/gi, 'ướp gia vị', "Chuẩn chính tả: 'ướp gia vị'"],
  [/\bngon\s+miệng\b/gi, 'ngon miệng', "Chuẩn chính tả: 'ngon miệng'"],
  [/\bsản phẫm\b/gi, 'sản phẩm', "Chuẩn chính tả: 'sản phẩm'"],
  [/\bsản phảm\b/gi, 'sản phẩm', "Chuẩn chính tả: 'sản phẩm'"],
  [/\bmẩu mã\b/gi, 'mẫu mã', "Chuẩn chính tả: 'mẫu mã'"],
  [/\bchia sẽ\b/gi, 'chia sẻ', "Chuẩn chính tả: 'chia sẻ'"],
  [/\btrãi nghiệm\b/gi, 'trải nghiệm', "Chuẩn chính tả: 'trải nghiệm'"],
  [/\bchính hảng\b/gi, 'chính hãng', "Chuẩn chính tả: 'chính hãng'"],
  [/\bưu đải\b/gi, 'ưu đãi', "Chuẩn chính tả: 'ưu đãi'"],
  [/\bdư giả\b/gi, 'dư dả', "Chuẩn chính tả: 'dư dả'"],
  [/\brãnh rỗi\b/gi, 'rảnh rỗi', "Chuẩn chính tả: 'rảnh rỗi'"],
  [/\bcãm nhận\b/gi, 'cảm nhận', "Chuẩn chính tả: 'cảm nhận'"],
  [/\bdưởng ẩm\b/gi, 'dưỡng ẩm', "Chuẩn chính tả: 'dưỡng ẩm'"],
  [/\bdể thương\b/gi, 'dễ thương', "Chuẩn chính tả: 'dễ thương'"],
  [/\bhửu ích\b/gi, 'hữu ích', "Chuẩn chính tả: 'hữu ích'"],
  [/\blổi lầm\b/gi, 'lỗi lầm', "Chuẩn chính tả: 'lỗi lầm'"],
  [/\brẽ rề\b/gi, 'rẻ rề', "Chuẩn chính tả: 'rẻ rề'"],
  [/\brực rở\b/gi, 'rực rỡ', "Chuẩn chính tả: 'rực rỡ'"],
  [/\brạng rở\b/gi, 'rạng rỡ', "Chuẩn chính tả: 'rạng rỡ'"],
  [/\bngở ngàng\b/gi, 'ngỡ ngàng', "Chuẩn chính tả: 'ngỡ ngàng'"],
  [/\bvững trãi\b/gi, 'vững chãi', "Chuẩn chính tả: 'vững chãi'"],
  [/\bmê mẫn\b/gi, 'mê mẩn', "Chuẩn chính tả: 'mê mẩn'"],
  [/\bbền bĩ\b/gi, 'bền bỉ', "Chuẩn chính tả: 'bền bỉ'"],
  [/\btỉ mĩ\b/gi, 'tỉ mỉ', "Chuẩn chính tả: 'tỉ mỉ'"],
  [/\bhướng dẩn\b/gi, 'hướng dẫn', "Chuẩn chính tả: 'hướng dẫn'"],
  [/\bnhược điễm\b/gi, 'nhược điểm', "Chuẩn chính tả: 'nhược điểm'"],
  [/\bưu điễm\b/gi, 'ưu điểm', "Chuẩn chính tả: 'ưu điểm'"],
  [/\bvội vả\b/gi, 'vội vã', "Chuẩn chính tả: 'vội vã'"],
  [/\bđầy đũ\b/gi, 'đầy đủ', "Chuẩn chính tả: 'đầy đủ'"],
  [/\bsẳn sàng\b/gi, 'sẵn sàng', "Chuẩn chính tả: 'sẵn sàng'"],
  [/\bsữa rữa mặt\b/gi, 'sữa rửa mặt', "Chuẩn chính tả: 'sữa rửa mặt'"],
  [/\bsửa rửa mặt\b/gi, 'sữa rửa mặt', "Chuẩn chính tả: 'sữa rửa mặt'"],
  [/\bsữa tắm\b/gi, 'sữa tắm', "Chuẩn chính tả: 'sữa tắm'"],
  [/\bsữa soạn\b/gi, 'sửa soạn', "Chuẩn chính tả: 'sửa soạn'"],
  [/\bsửa chửa\b/gi, 'sửa chữa', "Chuẩn chính tả: 'sửa chữa'"],
  [/\bsữa chữa\b/gi, 'sửa chữa', "Chuẩn chính tả: 'sửa chữa'"],
  [/\bxịn xò\b/gi, 'xịn sò', "Chuẩn chính tả: 'xịn sò'"],
  [/\bsắp sếp\b/gi, 'sắp xếp', "Chuẩn chính tả: 'sắp xếp'"],
  [/\bxắp xếp\b/gi, 'sắp xếp', "Chuẩn chính tả: 'sắp xếp'"],
  [/\bsuất sắc\b/gi, 'xuất sắc', "Chuẩn chính tả: 'xuất sắc'"],
  [/\bxuất ăn\b/gi, 'suất ăn', "Chuẩn chính tả: 'suất ăn'"],
  [/\bxuất vé\b/gi, 'suất vé', "Chuẩn chính tả: 'suất vé'"],
  [/\bbổ xung\b/gi, 'bổ sung', "Chuẩn chính tả: 'bổ sung'"],
  [/\bsơ xuất\b/gi, 'sơ suất', "Chuẩn chính tả: 'sơ suất'"],
  [/\bxơ suất\b/gi, 'sơ suất', "Chuẩn chính tả: 'sơ suất'"],
  [/\bchau chuốt\b/gi, 'trau chuốt', "Chuẩn chính tả: 'trau chuốt'"],
  [/\btrau truốt\b/gi, 'trau chuốt', "Chuẩn chính tả: 'trau chuốt'"],
  [/\bchuẩn đoán\b/gi, 'chẩn đoán', "Chuẩn chính tả: 'chẩn đoán'"],
  [/\bchín mùi\b/gi, 'chín muồi', "Chuẩn chính tả: 'chín muồi'"],
  [/\bthăm quan\b/gi, 'tham quan', "Chuẩn chính tả: 'tham quan'"],
  [/\bbạc mạng\b/gi, 'bạt mạng', "Chuẩn chính tả: 'bạt mạng'"],
  [/\bchung thực\b/gi, 'trung thực', "Chuẩn chính tả: 'trung thực'"],
  [/\bcọ sát\b/gi, 'cọ xát', "Chuẩn chính tả: 'cọ xát'"],
  [/\bsáng lạng\b/gi, 'xán lạn', "Chuẩn chính tả: 'xán lạn'"],
  [/\bxáng lạn\b/gi, 'xán lạn', "Chuẩn chính tả: 'xán lạn'"],
  [/\btựu chung\b/gi, 'tựu trung', "Chuẩn chính tả: 'tựu trung'"],
  [/\bvô hình chung\b/gi, 'vô hình trung', "Chuẩn chính tả: 'vô hình trung'"],
  [/\bđường xá\b/gi, 'đường sá', "Chuẩn chính tả: 'đường sá'"],
  [/\bsuôn xẻ\b/gi, 'suôn sẻ', "Chuẩn chính tả: 'suôn sẻ'"],
  [/\bsuông sẻ\b/gi, 'suôn sẻ', "Chuẩn chính tả: 'suôn sẻ'"],
  [/\bxăm soi\b/gi, 'săm soi', "Chuẩn chính tả: 'săm soi'"],
  [/\bsát sao\b/gi, 'sát sao', "Chuẩn chính tả: 'sát sao'"],
  [/\bsử lý\b/gi, 'xử lý', "Chuẩn chính tả: 'xử lý'"],
  [/\bxử dụng\b/gi, 'sử dụng', "Chuẩn chính tả: 'sử dụng'"],
  [/\bsuất sứ\b/gi, 'xuất xứ', "Chuẩn chính tả: 'xuất xứ'"],
  [/\btinh sảo\b/gi, 'tinh xảo', "Chuẩn chính tả: 'tinh xảo'"],
  [/\bxành điệu\b/gi, 'sành điệu', "Chuẩn chính tả: 'sành điệu'"],
  [/\bdấu giếm\b/gi, 'giấu giếm', "Chuẩn chính tả: 'giấu giếm'"],
  [/\bgiành cho\b/gi, 'dành cho', "Chuẩn chính tả: 'dành cho'"],
  [/\bgiành riêng\b/gi, 'dành riêng', "Chuẩn chính tả: 'dành riêng'"],
  [/\bdành giật\b/gi, 'giành giật', "Chuẩn chính tả: 'giành giật'"],
  [/\bdùm\b/gi, 'giùm', "Chuẩn chính tả: 'giùm'"],
  [/\bdỏ hàng\b/gi, 'giỏ hàng', "Chuẩn chính tả: 'giỏ hàng'"],
  [/\bzỏ hàng\b/gi, 'giỏ hàng', "Chuẩn chính tả: 'giỏ hàng'"],
  [/\bdao hàng\b/gi, 'giao hàng', "Chuẩn chính tả: 'giao hàng'"],
  [/\bdá rẻ\b/gi, 'giá rẻ', "Chuẩn chính tả: 'giá rẻ'"],
  [/\bzá rẻ\b/gi, 'giá rẻ', "Chuẩn chính tả: 'giá rẻ'"],
  [/\bdải pháp\b/gi, 'giải pháp', "Chuẩn chính tả: 'giải pháp'"],
  [/\bdao diện\b/gi, 'giao diện', "Chuẩn chính tả: 'giao diện'"],
  [/\bgiả cả\b/gi, 'giá cả', "Chuẩn chính tả: 'giá cả'"],
  [/\btuyệt dời\b/gi, 'tuyệt vời', "Chuẩn chính tả: 'tuyệt vời'"],
  [/\btuyệt zời\b/gi, 'tuyệt vời', "Chuẩn chính tả: 'tuyệt vời'"],
  [/\bvừa dặn\b/gi, 'vừa vặn', "Chuẩn chính tả: 'vừa vặn'"],
  [/\btrân thực\b/gi, 'chân thực', "Chuẩn chính tả: 'chân thực'"],
  [/\bchân trọng\b/gi, 'trân trọng', "Chuẩn chính tả: 'trân trọng'"],
  [/\btri tiết\b/gi, 'chi tiết', "Chuẩn chính tả: 'chi tiết'"],
  [/\bchải nghiệm\b/gi, 'trải nghiệm', "Chuẩn chính tả: 'trải nghiệm'"],
  [/\bchực quan\b/gi, 'trực quan', "Chuẩn chính tả: 'trực quan'"],
  [/\btrắc trắn\b/gi, 'chắc chắn', "Chuẩn chính tả: 'chắc chắn'"],
  [/\bmịn màn\b/gi, 'mịn màng', "Chuẩn chính tả: 'mịn màng'"],
  [/\bthắm nhanh\b/gi, 'thấm nhanh', "Chuẩn chính tả: 'thấm nhanh'"],
  [/\bchóng nước\b/gi, 'chống nước', "Chuẩn chính tả: 'chống nước'"],
  [/\bđặc hàng\b/gi, 'đặt hàng', "Chuẩn chính tả: 'đặt hàng'"],
  [/\bchất lượn\b/gi, 'chất lượng', "Chuẩn chính tả: 'chất lượng'"],
  [/\bchất lựơng\b/gi, 'chất lượng', "Chuẩn chính tả: 'chất lượng'"],
  [/\btrắn sáng\b/gi, 'trắng sáng', "Chuẩn chính tả: 'trắng sáng'"],
  [/\btiếc kiệm\b/gi, 'tiết kiệm', "Chuẩn chính tả: 'tiết kiệm'"],
  [/\bđúng đắng\b/gi, 'đúng đắn', "Chuẩn chính tả: 'đúng đắn'"],
  [/\bđóng gối\b/gi, 'đóng gói', "Chuẩn chính tả: 'đóng gói'"],
  [/\bsán mịn\b/gi, 'sáng mịn', "Chuẩn chính tả: 'sáng mịn'"],
  [/\bbảo hảnh\b/gi, 'bảo hành', "Chuẩn chính tả: 'bảo hành'"],
  [/\bduwocj\b/gi, 'được', "Sửa lỗi gõ Telex: 'được'"],
  [/\bdduocj\b/gi, 'được', "Sửa lỗi gõ Telex: 'được'"],
  [/\bnhieeuf\b/gi, 'nhiều', "Sửa lỗi gõ Telex: 'nhiều'"],
  [/\bnguwowfi\b/gi, 'người', "Sửa lỗi gõ Telex: 'người'"],
  [/\bkhonog\b/gi, 'không', "Sửa lỗi gõ Telex: 'không'"],
  [/\bthoong\b/gi, 'thông', "Sửa lỗi gõ Telex: 'thông'"],
  [/\btoots\b/gi, 'tốt', "Sửa lỗi gõ Telex: 'tốt'"],
  [/\bmays\b/gi, 'máy', "Sửa lỗi gõ Telex: 'máy'"],
  [/\bcuar\b/gi, 'của', "Sửa lỗi gõ Telex: 'của'"],
  [/\bchiecs\b/gi, 'chiếc', "Sửa lỗi gõ Telex: 'chiếc'"]
];

const SERVER_SOUTHERN_DIALECT_RULES: Array<[RegExp, string, string]> = [
  [/\bnhé cả nhà\b/gi, 'nha cả nhà', "Chuẩn hóa Nam Bộ: 'nha cả nhà'"],
  [/\bnhé mọi người\b/gi, 'nha cả nhà', "Chuẩn hóa Nam Bộ: 'nha cả nhà'"],
  [/\bnhé\b/gi, 'nha', "Chuẩn hóa Nam Bộ: 'nha'"],
  [/\bnhá\b/gi, 'nha', "Chuẩn hóa Nam Bộ: 'nha'"],
  [/\bnhỉ\b/gi, 'nha', "Chuẩn hóa Nam Bộ: 'nha'"],
  [/\bthật là\b/gi, 'thiệt là', "Chuẩn hóa Nam Bộ: 'thiệt là'"],
  [/\bthật sự\b/gi, 'thiệt sự', "Chuẩn hóa Nam Bộ: 'thiệt sự'"],
  [/\bthật luôn\b/gi, 'thiệt luôn', "Chuẩn hóa Nam Bộ: 'thiệt luôn'"],
  [/\bxem ngay\b/gi, 'coi ngay', "Chuẩn hóa Nam Bộ: 'coi ngay'"],
  [/\bxem thử\b/gi, 'coi thử', "Chuẩn hóa Nam Bộ: 'coi thử'"],
  [/\bnhìn vào\b/gi, 'nhìn vô', "Chuẩn hóa Nam Bộ: 'nhìn vô'"],
  [/\bcho vào\b/gi, 'cho vô', "Chuẩn hóa Nam Bộ: 'cho vô'"],
  [/\bbát ăn\b/gi, 'chén ăn', "Chuẩn hóa Nam Bộ: 'chén ăn'"],
  [/\bthìa\b/gi, 'muỗng', "Chuẩn hóa Nam Bộ: 'muỗng'"],
  [/\bhoa quả\b/gi, 'trái cây', "Chuẩn hóa Nam Bộ: 'trái cây'"],
  [/\bchúng mình\b/gi, 'tụi mình', "Chuẩn hóa Nam Bộ: 'tụi mình'"],
  [/\bchúng tôi\b/gi, 'tụi mình', "Chuẩn hóa Nam Bộ: 'tụi mình'"],
  [/\bthế này\b/gi, 'như vầy', "Chuẩn hóa Nam Bộ: 'như vầy'"]
];

// Pre-compiled unicode-aware rules cache for optimal zero-overhead performance
const COMPILED_SERVER_SPELL_RULES = SERVER_LOCAL_SPELL_RULES.map(([pat, rep, reason]) => ({
  pattern: toServerUnicodeBoundaryRegex(pat),
  replacement: rep,
  reason
}));

const COMPILED_SERVER_DIALECT_RULES = SERVER_SOUTHERN_DIALECT_RULES.map(([pat, rep, reason]) => ({
  pattern: toServerUnicodeBoundaryRegex(pat),
  replacement: rep,
  reason
}));

function applyServerSpellCorrections(text: string, adaptSouthern: boolean = false): string {
  const protectedState = protectFinancialTokens((text || "").trim());
  let t = protectedState.maskedText;
  const applyRuleList = (rules: typeof COMPILED_SERVER_SPELL_RULES) => {
    for (const rule of rules) {
      rule.pattern.lastIndex = 0;
      if (rule.pattern.test(t)) {
        rule.pattern.lastIndex = 0;
        t = t.replace(rule.pattern, (m, ...args) => {
          let rep = rule.replacement;
          if (typeof rep === 'string' && rep.includes('$1') && args[0] !== undefined) {
            rep = rep.replace('$1', String(args[0]));
          }
          if (typeof rep === 'string' && rep.includes('$2') && args[1] !== undefined) {
            rep = rep.replace('$2', String(args[1]));
          }
          return serverPreserveCase(m, rep);
        });
        rule.pattern.lastIndex = 0;
      }
    }
  };

  applyRuleList(COMPILED_SERVER_SPELL_RULES);
  if (adaptSouthern) {
    applyRuleList(COMPILED_SERVER_DIALECT_RULES);
  }
  return restoreFinancialTokens(t, protectedState.tokens);
}

// Dedicated Fast AI Subtitle Spelling & Grammar Polisher Endpoint
app.post("/api/fix-subtitles-spelling", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const {
      subtitles,
      productName = '',
      language = 'vi',
      adaptSouthern = false,
      reviewType = 'product',
      cryptoAnalysis = null,
    } = req.body;
    const isCryptoSubEndpoint = normalizeReviewAnalysisMode(reviewType) === 'crypto' || Boolean(cryptoAnalysis);

    if (!Array.isArray(subtitles) || subtitles.length === 0) {
      return res.json({
        fixedSubtitles: [],
        fixedCount: 0,
        fixedDetails: [],
        summary: "Không có phân cảnh phụ đề nào để xử lý."
      });
    }

    // Pre-clean subtitles with Unicode rules before feeding to Gemini model
    const preCleanedSubtitles = subtitles.map((s: any) => ({
      ...s,
      text: applyServerSpellCorrections(s.text || "", adaptSouthern)
    }));

    const ai = getGoogleAI();
    const promptText = `
Bạn là Trưởng Ban Ngôn ngữ học & Chuyên gia Giám định Phụ đề Video (Chief Vietnamese Linguist & Subtitle QA Master) cho TikTok Shop, Reels và YouTube Shorts.
Nhiệm vụ tối thượng: Rà soát và sửa triệt để 100% tất cả các lỗi chính tả tiếng Việt, lỗi dấu thanh điệu, lỗi gõ phím Telex/VNI, lỗi hoa thường và lỗi ngữ cảnh từ đồng âm khác nghĩa cho danh sách phụ đề video ngắn dưới đây.

THÔNG TIN ĐẦU VÀO:
- Tên sản phẩm / Chủ đề chính: "${productName}"
- Ngôn ngữ: ${language === 'vi' ? 'Tiếng Việt' : 'Tiếng Anh'}
${isCryptoSubEndpoint ? `- CHẾ ĐỘ CRYPTO & FOREX: TUYỆT ĐỐI BẢO TOÀN NGUYÊN VẸN 100% chữ số thập phân (1.0845, 2,652.40, $67,450.25), dấu +/-/%, tỷ lệ R:R, 13/100, khung giờ (M15, H1, H4, D1) và cặp tiền (XAU/USD, EUR/USD, $BTC). KHÔNG bao giờ tự ý làm tròn hay đổi dấu.${cryptoAnalysis?.observedPriceLevels?.length ? `\n- Số liệu biểu đồ chuẩn: ${cryptoAnalysis.observedPriceLevels.slice(0, 6).map((l: any) => `${l.asset || ''} ${l.value || ''}`).join(' | ')}` : ''}` : ''}
- Danh sách ${preCleanedSubtitles.length} phân cảnh phụ đề cần tối ưu:
${preCleanedSubtitles.map((s: any, idx: number) => `[Phân cảnh ${idx + 1}] (${s.start}s - ${s.end}s): "${s.text}"`).join('\n')}

HỆ THỐNG TIÊU CHUẨN CHÍNH TẢ & PHỤ ĐỀ BẮT BUỘC:
1. ✍️ CHÍNH TẢ & TỪ ĐỒNG ÂM KHÁC NGHĨA:
   - Sửa chuẩn xác các cặp từ hay viết sai:
     * xịn sò (không viết "xịn xò")
     * dành cho / dành riêng (không viết "giành cho", trừ khi là "tranh giành", "giành giật")
     * sắp xếp (không viết "sắp sếp", "xắp xếp")
     * xuất sắc (không viết "suất sắc"), nhưng suất ăn / suất vé (không viết "xuất ăn")
     * bổ sung (không viết "bổ xung")
     * sơ suất (không viết "sơ xuất", "xơ suất")
     * trau chuốt (không viết "chau chuốt", "trau truốt")
     * chẩn đoán (không viết "chuẩn đoán")
     * chín muồi (không viết "chín mùi")
     * rảnh rỗi (không viết "rãnh rỗi")
     * giùm (làm giùm, coi giùm, bấm giùm - không viết "dùm")
     * tham quan (không viết "thăm quan")
     * bạt mạng (không viết "bạc mạng")
     * trung thực (không viết "chung thực")
     * cọ xát (không viết "cọ sát")
     * xán lạn (không viết "sáng lạng")
     * tựu trung (không viết "tựu chung")
     * vô hình trung (không viết "vô hình chung")
     * đường sá (không viết "đường xá")
     * suôn sẻ (không viết "suôn xẻ", "suông sẻ")
     * dư dả (không viết "dư giả")
     * săm soi (không viết "xăm soi")
     * chính hãng (không viết "chính hảng")
     * ưu đãi (không viết "ưu đải")
     * trải nghiệm (không viết "trãi nghiệm")
     * giỏ hàng (không viết "dỏ hàng", "zỏ hàng")
     * sữa rửa mặt (không viết "sữa rữa mặt", "sửa rửa mặt")
     * sản phẩm (không viết "sản phẫm", "sản phảm")
     * dưỡng ẩm (không viết "dưởng ẩm")
     * mịn màng (không viết "mịn màn")
     * thấm nhanh (không viết "thắm nhanh")
     * chống nước (không viết "chóng nước")
     * đặt hàng (không viết "đặc hàng")
     * lỗi lầm (không viết "lổi lầm")
     * cảm nhận (không viết "cãm nhận")
     * chất lượng (không viết "chất lượn", "chất lựơng")
     * trắng sáng (không viết "trắn sáng")
     * tiết kiệm (không viết "tiếc kiệm")
     * đúng đắn (không viết "đúng đắng")
     * đóng gói (không viết "đóng gối")
     * giao hàng (không viết "dao hàng")
     * giá rẻ (không viết "dá rẻ", "zá rẻ")
     * tuyệt vời (không viết "tuyệt dời", "tuyệt zời")
     * dễ thương (không viết "dể thương")
     * vừa vặn (không viết "vừa dặn")
     * sáng mịn (không viết "sán mịn")
     * xử lý (không viết "sử lý")
     * sử dụng (không viết "xử dụng")
     * giá cả (không viết "giả cả")
     * bảo hành (không viết "bảo hảnh")
     * mẫu mã (không viết "mẩu mã")
     * chia sẻ (không viết "chia sẽ")
     * hữu ích (không viết "hửu ích")
     * tiện ích (không viết "tiện ít")
     * xuất xứ (không viết "suất sứ", "xuất sứ")
     * tinh xảo (không viết "tinh sảo")
     * sành điệu (không viết "xành điệu")
     * tỉ mỉ (không viết "tỉ mĩ")
     * rạng ngời (không viết "rạng ngờ", "rạn ngời")
     * giải pháp (không viết "dải pháp")
     * giao diện (không viết "dao diện")
     * hướng dẫn (không viết "hướng dẩn")
     * vướng mắc (không viết "vướn mắc")
     * rực rỡ / rạng rỡ (không viết dấu hỏi)
     * nhỏ gọn (không viết "nhỏ gòn")
     * thanh toán (không viết "than toán")
     * cắm sạc (không viết "cấm sạc")
     * pin trâu (không viết "pin châu")
     * nắp đậy (không viết "nắp đập")
     * đầm tay (không viết "đầm tai")
     * bàng hoàng (không viết "bàn hoàn")
     * ngoạn mục (không viết "ngoại mục")
     * bền bỉ (không viết "bền bĩ")
   - Sửa triệt để lỗi gõ dính phím Telex: dd -> đ, duwocj -> được, nhieeuf -> nhiều, toots -> tốt, mays -> máy, cuar -> của, chiecs -> chiếc...
   - Chuẩn hóa vị trí dấu thanh theo chuẩn quốc gia: hòa, hóa, hoàn, tỏa, toán, khỏe, thủy, thúy, hủy, quỳ, quý.

2. 🗣️ ${adaptSouthern ? "ĐỒNG BỘ NGỮ ĐIỆU NAM BỘ REVIEW QUẢNG CÁO:\n   - Dùng ngữ điệu gần gũi, cuốn hút: \"nha cả nhà\", \"nha mấy bạn\", \"thiệt sự\", \"thiệt là\", \"coi ngay\", \"coi thử\", \"nhìn vô\", \"muỗng\", \"chén\", \"trái cây\", \"tụi mình\"." : "GIỮ NGUYÊN PHƯƠNG NGỮ VÀ PHONG CÁCH GỐC:\n   - Chỉ sửa lỗi chính tả, dấu thanh điệu và ngữ pháp; TUYỆT ĐỐI KHÔNG tự ý đổi từ ngữ phương ngữ (Bắc/Trung/Nam) của người dùng (ví dụ giữ nguyên 'nhé', 'bát', 'thìa', 'chúng mình' nếu không sai chính tả)."}

3. 🎬 ĐỊNH DẠNG PHỤ ĐỀ CHUẨN TIKTOK/REELS:
   - Luôn viết hoa chữ cái đầu tiên của phân cảnh.
   - Viết hoa đúng tên sản phẩm "${productName}".
   - Bỏ toàn bộ nhãn thừa ("KOL:", "MC:", "Lời thoại:", "Subtitle:"), bỏ ký tự Markdown (*, #, _, ~, [], ()).
   - KHÔNG để dấu chấm '.' hoặc dấu phẩy ',' lơ lửng ở cuối phân cảnh phụ đề ngắn (để phụ đề chạy mượt, liền mạch). Giữ lại dấu hỏi '?', dấu chấm than '!', dấu ba chấm '…' nếu cần tạo cảm xúc.

4. ⏱️ BẢO TOÀN THỜI GIAN:
   - Giữ nguyên 100% mốc thời gian start và end của từng phân cảnh.

Trả về phản hồi JSON theo schema:
- fixedSubtitles: Danh sách phân cảnh phụ đề hoàn hảo
- fixedCount: Số lượng phân cảnh đã được chỉnh sửa
- fixedDetails: Mảng mô tả chi tiết từng lỗi đã sửa (Ví dụ: "Phân cảnh 1: 'xịn xò' ➔ 'xịn sò' (Chuẩn chính tả)")
- summary: Tóm tắt 1 câu thành quả chuẩn hóa chính tả
`;

    let result;
    try {
      if (!ai) {
        throw new Error("GEMINI_CLIENT_NOT_AVAILABLE");
      }
      const response: any = await Promise.race([
        generateWithRetry(
          (model) =>
            ai.models.generateContent({
              model: model,
              contents: [{ parts: [{ text: promptText }] }],
              config: buildSafeModelConfig(model, {
                responseMimeType: "application/json",
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    fixedSubtitles: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          start: { type: Type.NUMBER },
                          end: { type: Type.NUMBER },
                          text: { type: Type.STRING },
                          translation: { type: Type.STRING }
                        },
                        required: ["start", "end", "text"]
                      }
                    },
                    fixedCount: { type: Type.NUMBER },
                    fixedDetails: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING }
                    },
                    summary: { type: Type.STRING }
                  },
                  required: ["fixedSubtitles", "fixedCount", "fixedDetails", "summary"]
                }
              })
            }),
          1,
          500,
          PRIMARY_TEXT_VISION_MODEL,
          true,
          12000
        ),
        new Promise((_, reject) => setTimeout(() => reject(new Error("AI_SUBTITLE_SPELL_TIMEOUT")), 20000))
      ]);

      result = safeParseGeminiJson(response.text || '{}');
      if (result && Array.isArray(result.fixedSubtitles)) {
        result.usedLocalEngine = false;
        const cleanedSubs = result.fixedSubtitles.map((sub: any, idx: number) => {
          const orig = subtitles[idx];
          let txt = applyServerSpellCorrections(sub?.text || orig?.text || "", adaptSouthern);
          txt = txt.replace(/[.,]+$/g, '').trim();
          if (txt.length > 0 && /[a-zà-ỹ]/.test(txt.charAt(0)) && !/^[a-z]{2,6}\/[a-z]/i.test(txt)) {
            txt = txt.charAt(0).toUpperCase() + txt.slice(1);
          }
          return {
            ...sub,
            ...(orig?.sentenceIndex !== undefined ? { sentenceIndex: orig.sentenceIndex } : {}),
            start: orig?.start ?? sub?.start,
            end: orig?.end ?? sub?.end,
            translation:
              typeof orig?.translation === 'string' && orig.translation.trim().length > 0
                ? orig.translation
                : sub?.translation,
            text: txt
          };
        });
        result.fixedSubtitles = sanitizeMonotonicSubtitles(cleanedSubs, subtitles);
        if (isCryptoSubEndpoint) {
          result.fixedSubtitles = autoHealCryptoSubtitles(result.fixedSubtitles, cryptoAnalysis).healedSegments;
        }
      }
    } catch (e: any) {
      console.warn("[SUBTITLE-SPELL-LOCAL] AI unavailable, running local algorithmic spell corrector:", e.message);

      const fixedDetails: string[] = [];
      let count = 0;

      let fallbackSubs = subtitles.map((sub: any, idx: number) => {
        let txt = (sub.text || "")
          .replace(/[*#_`~\[\]\(\)]/g, '')
          .replace(/^(Subtitle|Lời thoại|KOL|MC|Voiceover|Host|Phân cảnh \d+|Scene \d+):\s*/gi, '')
          .trim();
        const originalTxt = txt;

        txt = applyServerSpellCorrections(txt, adaptSouthern);

        const shield = protectFinancialTokens(txt);
        txt = shield.maskedText
                 .replace(/\s+([,.\?!;:\u2026])/g, '$1')
                 .replace(/([,;:])([^\s\d])/g, '$1 $2')
                 .replace(/\.{3,}/g, '…')
                 .replace(/[.,]+$/g, '')
                 .trim();
        txt = restoreFinancialTokens(txt, shield.tokens);

        if (txt.length > 0 && /[a-zà-ỹ]/.test(txt.charAt(0)) && !/^[a-z]{2,6}\/[a-z]/i.test(txt)) {
          txt = txt.charAt(0).toUpperCase() + txt.slice(1);
        }

        if (txt !== originalTxt) {
          count++;
          fixedDetails.push(`Phân cảnh ${idx + 1}: "${originalTxt}" ➔ "${txt}"`);
        }

        return {
          start: sub.start,
          end: sub.end,
          text: txt,
          translation: sub.translation
        };
      });

      if (isCryptoSubEndpoint) {
        const healed = autoHealCryptoSubtitles(fallbackSubs, cryptoAnalysis);
        fallbackSubs = healed.healedSegments;
        count += healed.fixes.length;
      }

      result = {
        usedLocalEngine: true,
        fixedSubtitles: fallbackSubs,
        fixedCount: count,
        fixedDetails: fixedDetails.length > 0 ? fixedDetails : ["Bộ quy tắc cục bộ không phát hiện thêm lỗi chính tả phổ biến nào."],
        summary: count > 0 
          ? `AI chính tả tạm bận — bộ quy tắc cục bộ đã sửa ${count} phân cảnh phụ đề.`
          : "AI chính tả tạm bận — bộ quy tắc cục bộ chưa phát hiện lỗi chính tả trong danh sách từ điển."
      };
    }

    res.json(result);
  } catch (error: any) {
    console.error("Lỗi chuẩn hóa chính tả phụ đề:", error);
    res.status(500).json({ error: error.message || "Lỗi máy chủ khi chuẩn hóa chính tả phụ đề." });
  }
});

// Endpoint: AI Live Director Shot-by-Shot Coach & Teleprompter Generator
app.post("/api/live-camera/coach", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const ai = getGoogleAI();
    if (!ai) {
      return res.status(503).json({
        error: "Dịch vụ AI Đạo Diễn chưa sẵn sàng (thiếu cấu hình GEMINI_API_KEY trên máy chủ).",
        code: "AI_UNAVAILABLE",
      });
    }

    const {
      reviewType,
      topic = "",
      notes = "",
      targetDurationSec = 30,
      language = "vi",
    } = req.body || {};

    const mode = normalizeReviewAnalysisMode(reviewType);
    const modeGuidance = getModePromptGuidance(mode);
    const isEnglish = language === "en";
    const safeDuration = Math.max(15, Math.min(90, Math.round(Number(targetDurationSec) || 30)));
    const safeTopic = String(topic || "").trim().slice(0, 220);
    const safeNotes = String(notes || "").trim().slice(0, 600);
    const targetWordCount = Math.round(safeDuration * (isEnglish ? 2.4 : 2.75));

    const prompt = isEnglish
      ? `You are a ${modeGuidance.personaRoleEn}. Create a crisp, practical live filming shot plan and teleprompter voiceover script for a creator filming live right now.
Mode: ${mode}
Topic / Subject: ${safeTopic || "Showcase key subject clearly on camera"}
Extra Creator Notes: ${safeNotes || "None"}
Target Recording Duration: ${safeDuration} seconds (approx. ${targetWordCount} spoken words at natural camera pace).

Requirements:
- Structure: ${modeGuidance.closingDirectiveEn}
- Policy Guard: ${modeGuidance.policyRulesEn}
- Provide 4 to 5 concise timed shots covering 0s to ${safeDuration}s.
- Each shot must include concrete framingTip (distance/angle/lighting), cameraMovement, and exact spokenLine.
- teleprompterScript must read naturally aloud with clean punctuation and no stage directions or brackets.`
      : `Bạn là ${modeGuidance.personaRoleVi}. Hãy thiết kế kế hoạch quay từng phân cảnh (Shot-by-Shot) và kịch bản đọc Teleprompter để người dùng quay video trực tiếp ngay trên camera.
Chế độ nội dung: ${mode}
Chủ đề / Đối tượng quay: ${safeTopic || "Giới thiệu chi tiết đối tượng chính trước ống kính"}
Ghi chú thêm: ${safeNotes || "Không có"}
Thời lượng mục tiêu: ${safeDuration} giây (ước lượng khoảng ${targetWordCount} từ tiếng Việt đọc tự nhiên trước ống kính).

Yêu cầu bắt buộc:
- Cấu trúc kịch bản: ${modeGuidance.closingDirectiveVi}
- Quy tắc an toàn & trung thực: ${modeGuidance.policyRulesVi}
- Giọng văn TIẾNG VIỆT MIỀN NAM (SÀI GÒN) tự nhiên, thân thiện, dứt khoát ("nè", "hen", "nha", "mọi người"). Tuyệt đối KHÔNG dùng từ đệm miền Bắc như "nhé", "ạ", "vâng ạ", "thế ạ".
- Chia làm 4 đến 5 cú máy nối tiếp từ giây 0 đến giây ${safeDuration}. Mỗi cú máy ghi rõ góc đặt máy/khoảng cách/ánh sáng (framingTip), chuyển động máy (cameraMovement), và câu thoại đọc ngay (spokenLine).
- teleprompterScript là toàn bộ lời thoại nối liền mạch để chạy chữ trên màn hình, KHÔNG chèn ngoặc vuông hay chỉ dẫn đạo diễn bên trong lời thoại.`;

    const response = await generateWithRetry(
      (modelName) =>
        ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: buildSafeModelConfig(modelName, {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                teleprompterScript: { type: Type.STRING },
                openingChecklist: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                shots: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      index: { type: Type.INTEGER },
                      startSec: { type: Type.INTEGER },
                      endSec: { type: Type.INTEGER },
                      shotTitle: { type: Type.STRING },
                      framingTip: { type: Type.STRING },
                      cameraMovement: { type: Type.STRING },
                      spokenLine: { type: Type.STRING },
                    },
                    required: [
                      "index",
                      "startSec",
                      "endSec",
                      "shotTitle",
                      "framingTip",
                      "cameraMovement",
                      "spokenLine",
                    ],
                  },
                },
              },
              required: ["title", "teleprompterScript", "openingChecklist", "shots"],
            },
          }),
        }),
      2,
      800,
      PRIMARY_TEXT_VISION_MODEL,
      true,
      22000
    );

    const parsed = safeParseGeminiJson<Record<string, any>>(response.text || "{}");
    const rawScript = String(parsed.teleprompterScript || "").trim();
    const cleanScript = isEnglish
      ? rawScript
      : adaptVietnameseTextForSaigonSpeech(rawScript);

    const shots = Array.isArray(parsed.shots)
      ? parsed.shots.slice(0, 6).map((s: any, idx: number) => ({
          index: Number(s?.index) || idx + 1,
          startSec: Math.max(0, Number(s?.startSec) || 0),
          endSec: Math.max(1, Number(s?.endSec) || safeDuration),
          shotTitle: String(s?.shotTitle || `Cảnh ${idx + 1}`),
          framingTip: String(s?.framingTip || ""),
          cameraMovement: String(s?.cameraMovement || ""),
          spokenLine: isEnglish
            ? String(s?.spokenLine || "")
            : adaptVietnameseTextForSaigonSpeech(String(s?.spokenLine || "")),
        }))
      : [];

    return res.json({
      mode,
      title: String(parsed.title || safeTopic || "Kế hoạch quay trực tiếp"),
      teleprompterScript: cleanScript,
      openingChecklist: Array.isArray(parsed.openingChecklist)
        ? parsed.openingChecklist.slice(0, 4).map((item: any) => String(item))
        : [],
      shots,
    });
  } catch (error: any) {
    console.error("[LIVE-CAMERA-COACH-ERR]", error);
    const classified = classifyAiErrorResponse(
      error,
      "Không thể khởi tạo kịch bản Đạo Diễn AI lúc này",
      "LIVE_COACH_ERROR"
    );
    return res.status(classified.status).json(classified.body);
  }
});

// Endpoint: AI Vision Live Camera Pre-Flight Frame Audit
app.post("/api/live-camera/frame-check", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const ai = getGoogleAI();
    if (!ai) {
      return res.status(503).json({
        error: "Dịch vụ AI Vision chưa sẵn sàng (thiếu GEMINI_API_KEY).",
        code: "AI_UNAVAILABLE",
      });
    }

    const { snapshotBase64, reviewType, topic = "", language = "vi" } = req.body || {};
    if (typeof snapshotBase64 !== "string" || snapshotBase64.length > 8 * 1024 * 1024) {
      return res.status(400).json({
        error: "Ảnh chụp khung hình không hợp lệ hoặc vượt quá 8 MB.",
        code: "INVALID_SNAPSHOT",
      });
    }

    const sig = validateBase64FileSignature(snapshotBase64, [
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);
    if (!sig.valid || !sig.detected) {
      return res.status(400).json({
        error: "Định dạng ảnh chụp camera không hợp lệ (chỉ hỗ trợ JPEG, PNG, WEBP).",
        code: "INVALID_SNAPSHOT_SIGNATURE",
      });
    }

    const pureBase64 = stripBase64DataUriPrefix(snapshotBase64);

    const mode = normalizeReviewAnalysisMode(reviewType);
    const isEnglish = language === "en";
    const safeTopic = String(topic || "").trim().slice(0, 180);

    const promptText = isEnglish
      ? `Inspect this live camera preview frame before the user hits Record.
Recording mode: ${mode}. Topic: ${safeTopic || "General live video"}.
Evaluate REAL visual lighting, background clutter, subject/object visibility, angle, and TikTok 9:16 composition objectively. Return honest actionable fixes plus recommendedZoom (1.0 to 2.5), recommendedLookPreset (one of: natural, beauty, cinema, interior, vivid), and recommendedVector (one of: hold, push-in, pull-out, pan-right, pan-left, tilt-up, tilt-down, orbit).`
      : `Bạn là Đạo Diễn Hình Ảnh (DOP) kiểm tra nhanh khung hình camera trực tiếp trước khi bấm quay.
Chế độ quay: ${mode}. Chủ đề: ${safeTopic || "Quay video review thực tế"}.
Hãy quan sát thật khung hình ảnh này và đánh giá khách quan về:
1. Ánh sáng (đủ sáng, tối gắt, cháy sáng hay ngược sáng).
2. Bố cục & góc máy (chủ thể có bị cắt đầu/lệch tâm/vướng vùng chữ TikTok, sản phẩm hoặc biểu đồ/hiện trường có thấy rõ không).
3. Cho điểm sẵn sàng (0–100), đưa ra 2–3 gợi ý chỉnh ngay trước khi quay, kèm 3 thông số tự động cân chỉnh:
   - recommendedZoom (số từ 1.0 đến 2.5 phù hợp khoảng cách thực tế)
   - recommendedLookPreset (chọn 1: natural, beauty, cinema, interior, vivid)
   - recommendedVector (chọn 1: hold, push-in, pull-out, pan-right, pan-left, tilt-up, tilt-down, orbit).`;

    const response = await generateWithRetry(
      (modelName) =>
        ai.models.generateContent({
          model: modelName,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: sig.detected!,
                  data: pureBase64,
                },
              },
              { text: promptText },
            ],
          },
          config: buildSafeModelConfig(modelName, {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                lightingVerdict: {
                  type: Type.STRING,
                  description: "One of: GOOD, TOO_DARK, OVEREXPOSED, BACKLIT",
                },
                framingVerdict: {
                  type: Type.STRING,
                  description: "One of: BALANCED, TOO_CLOSE, TOO_FAR, OFF_CENTER",
                },
                readinessScore: { type: Type.INTEGER },
                summary: { type: Type.STRING },
                actionableFixes: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                recommendedZoom: { type: Type.NUMBER },
                recommendedLookPreset: {
                  type: Type.STRING,
                  description: "One of: natural, beauty, cinema, interior, vivid",
                },
                recommendedVector: {
                  type: Type.STRING,
                  description:
                    "One of: hold, push-in, pull-out, pan-right, pan-left, tilt-up, tilt-down, orbit",
                },
              },
              required: [
                "lightingVerdict",
                "framingVerdict",
                "readinessScore",
                "summary",
                "actionableFixes",
              ],
            },
          }),
        }),
      2,
      800,
      PRIMARY_TEXT_VISION_MODEL,
      true,
      22000
    );

    const parsed = safeParseGeminiJson<Record<string, any>>(response.text || "{}");
    const allowedLighting = new Set(["GOOD", "TOO_DARK", "OVEREXPOSED", "BACKLIT"]);
    const allowedFraming = new Set(["BALANCED", "TOO_CLOSE", "TOO_FAR", "OFF_CENTER"]);
    const allowedLuts = new Set(["natural", "beauty", "cinema", "interior", "vivid"]);
    const allowedVectors = new Set([
      "hold",
      "push-in",
      "pull-out",
      "pan-right",
      "pan-left",
      "tilt-up",
      "tilt-down",
      "orbit",
    ]);

    const rawZoom = Number(parsed.recommendedZoom);
    const recommendedZoom =
      Number.isFinite(rawZoom) && rawZoom >= 1 && rawZoom <= 2.5
        ? Math.round(rawZoom * 10) / 10
        : parsed.framingVerdict === "TOO_FAR"
          ? 1.6
          : 1.0;

    return res.json({
      lightingVerdict: allowedLighting.has(parsed.lightingVerdict) ? parsed.lightingVerdict : "GOOD",
      framingVerdict: allowedFraming.has(parsed.framingVerdict) ? parsed.framingVerdict : "BALANCED",
      readinessScore: Math.max(0, Math.min(100, Math.round(Number(parsed.readinessScore) || 75))),
      summary: String(parsed.summary || ""),
      actionableFixes: Array.isArray(parsed.actionableFixes)
        ? parsed.actionableFixes.slice(0, 4).map((x: any) => String(x))
        : [],
      recommendedZoom,
      recommendedLookPreset: allowedLuts.has(parsed.recommendedLookPreset)
        ? parsed.recommendedLookPreset
        : "natural",
      recommendedVector: allowedVectors.has(parsed.recommendedVector)
        ? parsed.recommendedVector
        : "hold",
    });
  } catch (error: any) {
    console.error("[LIVE-FRAME-CHECK-ERR]", error);
    const classified = classifyAiErrorResponse(
      error,
      "Không thể kiểm tra khung hình camera bằng AI lúc này",
      "FRAME_CHECK_ERROR"
    );
    return res.status(classified.status).json(classified.body);
  }
});

// Endpoint: AI Vision Zero-Hallucination Vietnamese License Plate OCR (for Tap-to-Lock Vehicle)
app.post("/api/live-camera/read-plate", aiEndpointLimiter, async (req, res): Promise<any> => {
  try {
    const ai = getGoogleAI();
    if (!ai) {
      return res.status(503).json({
        error: "Dịch vụ đọc biển số AI chưa sẵn sàng (thiếu GEMINI_API_KEY).",
        code: "AI_UNAVAILABLE",
      });
    }

    const { plateCropBase64, vehicleLabel = "", vehicleHint = "" } = req.body || {};
    if (typeof plateCropBase64 !== "string" || plateCropBase64.length > 4 * 1024 * 1024) {
      return res.status(400).json({
        error: "Ảnh vùng biển số không hợp lệ hoặc vượt quá 4 MB.",
        code: "INVALID_PLATE_IMAGE",
      });
    }

    const sig = validateBase64FileSignature(plateCropBase64, [
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);
    if (!sig.valid || !sig.detected) {
      return res.status(400).json({
        error: "Định dạng ảnh biển số không hợp lệ (chỉ hỗ trợ JPEG, PNG, WEBP).",
        code: "INVALID_PLATE_SIGNATURE",
      });
    }

    const pureBase64 = stripBase64DataUriPrefix(plateCropBase64);
    const safeVehicle = String(vehicleLabel || vehicleHint || "phương tiện").trim().slice(0, 60);

    const promptText = `Bạn là hệ thống OCR chuyên đọc biển số xe Việt Nam có độ chính xác cao.
Loại phương tiện đang khóa: ${safeVehicle}.
Nhiệm vụ: Đọc chính xác tuyệt đối biển số xe xuất hiện rõ nhất trong ảnh cắt này.
QUY TẮC BẮT BUỘC (KHÔNG ĐOÁN MÒ):
- CHỈ trả về biển số khi nhìn thấy rõ từng ký tự chữ và số.
- Nếu ảnh mờ, bị che khuất, chói đèn hoặc không có biển số rõ ràng, BẮT BUỘC đặt readable=false và plateNumber="" (KHÔNG tự bịa số!).
- Định dạng chuẩn Việt Nam nếu rõ (ví dụ: "59-A1 123.45", "51K-999.88", "30H-123.45", "29B1-12345").
- Xác định plateColor nếu thấy (white, yellow, blue, red, unknown).
- confidence: số nguyên 0..100 phản ánh độ rõ thực tế.`;

    const response = await generateWithRetry(
      (modelName) =>
        ai.models.generateContent({
          model: modelName,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: sig.detected!,
                  data: pureBase64,
                },
              },
              { text: promptText },
            ],
          },
          config: buildSafeModelConfig(modelName, {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                readable: { type: Type.BOOLEAN },
                plateNumber: { type: Type.STRING },
                plateColor: {
                  type: Type.STRING,
                  description: "One of: white, yellow, blue, red, unknown",
                },
                confidence: { type: Type.INTEGER },
                noteVi: { type: Type.STRING },
              },
              required: ["readable", "plateNumber", "confidence", "noteVi"],
            },
          }),
        }),
      1,
      500,
      PRIMARY_TEXT_VISION_MODEL,
      true,
      16000
    );

    const parsed = safeParseGeminiJson<Record<string, any>>(response.text || "{}");
    const allowedColors = new Set(["white", "yellow", "blue", "red", "unknown"]);
    const rawPlate = String(parsed.plateNumber || "").toUpperCase().trim().slice(0, 20);
    const cleanedPlate = parsed.readable === true && rawPlate.length >= 6 ? rawPlate : "";
    const confidence = Math.max(0, Math.min(100, Math.round(Number(parsed.confidence) || 0)));

    return res.json({
      readable: Boolean(cleanedPlate),
      plateNumber: cleanedPlate,
      plateColor: allowedColors.has(parsed.plateColor) ? parsed.plateColor : "unknown",
      confidence: cleanedPlate ? confidence : Math.min(confidence, 35),
      noteVi: String(parsed.noteVi || (cleanedPlate ? "Đã nhận diện rõ biển số" : "Biển số mờ hoặc bị khuất")),
    });
  } catch (error: any) {
    console.error("[LIVE-READ-PLATE-ERR]", error);
    const classified = classifyAiErrorResponse(
      error,
      "Không thể đọc biển số xe lúc này",
      "READ_PLATE_ERROR"
    );
    return res.status(classified.status).json(classified.body);
  }
});

// Bounded in-memory ~5.5m precision grid cache for multi-source street fusion
interface CivicGeocodeCacheEntry {
  expiresAt: number;
  payload: {
    formattedAddress: string;
    shortLocation: string;
    houseNumber: string;
    street: string;
    ward: string;
    district: string;
    city: string;
    nearestCrossStreet: string;
    roadDistanceMeters: number | null;
    candidates: CivicAddressCandidate[];
    source: "nominatim" | "overpass" | "photon";
  };
}
const CIVIC_GEOCODE_CACHE_TTL_MS = 15 * 60 * 1000;
const CIVIC_GEOCODE_CACHE_MAX = 300;
const civicGeocodeCache = new Map<string, CivicGeocodeCacheEntry>();

function setCivicGeocodeCache(key: string, payload: CivicGeocodeCacheEntry["payload"]) {
  if (civicGeocodeCache.size >= CIVIC_GEOCODE_CACHE_MAX) {
    const oldestKey = civicGeocodeCache.keys().next().value;
    if (oldestKey) civicGeocodeCache.delete(oldestKey);
  }
  civicGeocodeCache.set(key, {
    expiresAt: Date.now() + CIVIC_GEOCODE_CACHE_TTL_MS,
    payload,
  });
}

async function fetchNominatimReverse(latRaw: number, lngRaw: number) {
  const nomUrl = new URL("https://nominatim.openstreetmap.org/reverse");
  nomUrl.searchParams.set("format", "jsonv2");
  nomUrl.searchParams.set("lat", latRaw.toFixed(6));
  nomUrl.searchParams.set("lon", lngRaw.toFixed(6));
  nomUrl.searchParams.set("zoom", "18");
  nomUrl.searchParams.set("addressdetails", "1");
  nomUrl.searchParams.set("accept-language", "vi");

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  const resp = await fetch(nomUrl.toString(), {
    signal: ctrl.signal,
    headers: {
      "User-Agent": "AI-Product-Review-Studio/3.0 (civic-traffic-telemetry)",
      "Accept-Language": "vi,en;q=0.7",
    },
  }).finally(() => clearTimeout(timer));

  if (!resp.ok) return null;
  const data: any = await resp.json();
  const addr = data?.address || {};
  const houseNumber = String(addr.house_number || "").trim();
  const road = normalizeVietnameseRoadName(
    String(
      addr.road ||
        addr.pedestrian ||
        addr.living_street ||
        addr.residential ||
        addr.footway ||
        addr.alley ||
        ""
    )
  );
  const ward = String(
    addr.suburb ||
      addr.quarter ||
      addr.village ||
      addr.hamlet ||
      addr.town ||
      addr.neighbourhood ||
      ""
  ).trim();
  const district = String(
    addr.city_district || addr.district || addr.county || addr.municipality || ""
  ).trim();
  const city = String(addr.city || addr.state || addr.province || "").trim();
  const nomLat = Number(data?.lat);
  const nomLon = Number(data?.lon);
  const distanceMeters = isValidCoordinatePair(nomLat, nomLon)
    ? Math.round(computeHaversineDistanceMeters(latRaw, lngRaw, nomLat, nomLon))
    : 25;

  const { formattedAddress, shortLocation } = formatVietnameseAddressParts({
    houseNumber,
    road,
    ward,
    district,
    city,
    fallbackDisplay: typeof data?.display_name === "string" ? data.display_name : "",
  });

  if (!formattedAddress) return null;
  return {
    houseNumber,
    road,
    ward,
    district,
    city,
    formattedAddress,
    shortLocation: shortLocation || formattedAddress,
    distanceMeters,
  };
}

interface OverpassRoadMatch {
  road: string;
  distanceMeters: number;
  highwayType: string;
  oneway: boolean;
}

async function fetchOverpassNearbyRoads(
  latRaw: number,
  lngRaw: number
): Promise<OverpassRoadMatch[]> {
  const query = `[out:json][timeout:4];way(around:75,${latRaw.toFixed(6)},${lngRaw.toFixed(6)})["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service)$"]["name"];out geom tags;`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4500);
  const resp = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    signal: ctrl.signal,
    headers: {
      "User-Agent": "AI-Product-Review-Studio/3.0 (civic-traffic-telemetry)",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ data: query }).toString(),
  }).finally(() => clearTimeout(timer));

  if (!resp.ok) return [];
  const data: any = await resp.json();
  const elements: any[] = Array.isArray(data?.elements) ? data.elements : [];

  const closestByRoad = new Map<string, OverpassRoadMatch>();
  for (const el of elements) {
    const tags = el?.tags || {};
    const rawName = String(tags["name:vi"] || tags.name || "").trim();
    const road = normalizeVietnameseRoadName(rawName);
    if (!road) continue;
    const geom: Array<{ lat: number; lon: number }> = Array.isArray(el?.geometry)
      ? el.geometry
      : [];
    const dist = pointToPolylineMinDistanceMeters(latRaw, lngRaw, geom);
    if (!Number.isFinite(dist)) continue;

    const key = road.toLowerCase().replace(/^(đường|phố|hẻm|ngõ)\s+/, "");
    const existing = closestByRoad.get(key);
    if (!existing || dist < existing.distanceMeters) {
      closestByRoad.set(key, {
        road,
        distanceMeters: Math.round(dist * 10) / 10,
        highwayType: String(tags.highway || ""),
        oneway: tags.oneway === "yes",
      });
    }
  }

  return [...closestByRoad.values()]
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, 6);
}

async function fetchPhotonFallback(latRaw: number, lngRaw: number) {
  const photonUrl = new URL("https://photon.komoot.io/reverse");
  photonUrl.searchParams.set("lat", latRaw.toFixed(6));
  photonUrl.searchParams.set("lon", lngRaw.toFixed(6));
  photonUrl.searchParams.set("limit", "4");

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  const resp = await fetch(photonUrl.toString(), {
    signal: ctrl.signal,
    headers: { "User-Agent": "AI-Product-Review-Studio/3.0 (civic-traffic-telemetry)" },
  }).finally(() => clearTimeout(timer));

  if (!resp.ok) return null;
  const data: any = await resp.json();
  const features: any[] = Array.isArray(data?.features) ? data.features : [];
  if (features.length === 0) return null;

  const first = features[0];
  const props = first?.properties || {};
  const houseNumber = String(props.housenumber || "").trim();
  const road = normalizeVietnameseRoadName(String(props.street || ""));
  const ward = String(props.district || props.locality || "").trim();
  const city = String(props.city || props.state || "").trim();
  const coords = Array.isArray(first?.geometry?.coordinates) ? first.geometry.coordinates : [];
  const pLon = Number(coords[0]);
  const pLat = Number(coords[1]);
  const distanceMeters = isValidCoordinatePair(pLat, pLon)
    ? Math.round(computeHaversineDistanceMeters(latRaw, lngRaw, pLat, pLon))
    : 30;

  const { formattedAddress, shortLocation } = formatVietnameseAddressParts({
    houseNumber,
    road,
    ward,
    city,
  });
  if (!formattedAddress) return null;

  return {
    houseNumber,
    road,
    ward,
    district: "",
    city,
    formattedAddress,
    shortLocation: shortLocation || formattedAddress,
    distanceMeters,
  };
}

function normalizeRoadKey(road: string): string {
  return road
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/^(duong|pho|hem|ngo|ngach|dai lo)\s+/, "")
    .replace(/[^a-z0-9]/g, "");
}

async function lookupReverseGeocodePayload(
  latRaw: number,
  lngRaw: number,
  options?: { skipRoadGeometry?: boolean }
): Promise<{ payload: CivicGeocodeCacheEntry["payload"]; cached: boolean } | null> {
  const cacheKey = `${computePrecisionGridCacheKey(latRaw, lngRaw)}:${options?.skipRoadGeometry ? "min" : "full"}`;
  const cached = civicGeocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { payload: cached.payload, cached: true };
  }

  // Run Nominatim (house number + ward/district/city) & Overpass (exact road centerline geometry) in parallel!
  const [nomResult, ovResult] = await Promise.allSettled([
    fetchNominatimReverse(latRaw, lngRaw),
    options?.skipRoadGeometry ? Promise.resolve([]) : fetchOverpassNearbyRoads(latRaw, lngRaw),
  ]);

  let primaryGeo = nomResult.status === "fulfilled" ? nomResult.value : null;
  let primarySource: "nominatim" | "overpass" | "photon" = "nominatim";

  if (!primaryGeo) {
    try {
      const photonGeo = await fetchPhotonFallback(latRaw, lngRaw);
      if (photonGeo) {
        primaryGeo = photonGeo;
        primarySource = "photon";
      }
    } catch {}
  }

  const nearbyRoads: OverpassRoadMatch[] = ovResult.status === "fulfilled" ? ovResult.value : [];
  const nearestRoad = nearbyRoads[0] || null;

  if (!primaryGeo && !nearestRoad) {
    return null;
  }

  const ward = primaryGeo?.ward || "";
  const district = primaryGeo?.district || "";
  const city = primaryGeo?.city || "";

  // Determine exact closest street name & whether Overpass geometry corrects a building-polygon snap
  const primaryRoadKey = primaryGeo?.road ? normalizeRoadKey(primaryGeo.road) : "";
  const nearestRoadKey = nearestRoad ? normalizeRoadKey(nearestRoad.road) : "";
  const roadsAgree = Boolean(primaryRoadKey && nearestRoadKey && primaryRoadKey === nearestRoadKey);

  let chosenHouseNumber = primaryGeo?.houseNumber || "";
  let chosenRoad = primaryGeo?.road || "";
  let chosenSource: "nominatim" | "overpass" | "photon" = primarySource;
  let roadDistanceMeters: number | null = nearestRoad ? Math.round(nearestRoad.distanceMeters) : null;

  if (nearestRoad) {
    const nomDist = primaryGeo?.distanceMeters ?? 999;
    // If Nominatim lacks a road name OR snapped far inside a compound/block while Overpass finds a road right underneath
    if (
      !primaryGeo?.road ||
      (!roadsAgree && nomDist > 26 && nearestRoad.distanceMeters <= 20 && nearestRoad.distanceMeters + 12 < nomDist)
    ) {
      chosenRoad = nearestRoad.road;
      chosenHouseNumber = "";
      chosenSource = "overpass";
      roadDistanceMeters = Math.round(nearestRoad.distanceMeters);
    } else if (roadsAgree) {
      // Both agree — prefer Overpass's richer Vietnamese road name if Nominatim skipped prefix
      chosenRoad = nearestRoad.road.length >= (primaryGeo?.road?.length || 0)
        ? nearestRoad.road
        : primaryGeo!.road;
      roadDistanceMeters = Math.round(nearestRoad.distanceMeters);
    }
  }

  const chosenRoadKey = normalizeRoadKey(chosenRoad);
  const crossRoad = nearbyRoads.find(
    (r) => normalizeRoadKey(r.road) !== chosenRoadKey && r.distanceMeters <= 42
  );
  const nearestCrossStreet = crossRoad ? crossRoad.road : "";

  const finalParts = formatVietnameseAddressParts({
    houseNumber: chosenHouseNumber,
    road: chosenRoad,
    ward,
    district,
    city,
    fallbackDisplay: primaryGeo?.formattedAddress || "",
  });

  // Build deduplicated top-4 street/address candidates for 1-tap snapping at intersections
  const candidates: CivicAddressCandidate[] = [];
  const seenKeys = new Set<string>();
  const pushCandidate = (cand: CivicAddressCandidate) => {
    const k = `${cand.kind}:${normalizeRoadKey(cand.road)}:${cand.houseNumber.toLowerCase()}`;
    if (seenKeys.has(k) || !cand.formattedAddress) return;
    seenKeys.add(k);
    candidates.push(cand);
  };

  // Candidate 1: Exact house number + road from Nominatim/Photon
  if (primaryGeo && primaryGeo.road) {
    const streetOnly = [primaryGeo.houseNumber, primaryGeo.road].filter(Boolean).join(" ").trim();
    pushCandidate({
      id: `addr-${normalizeRoadKey(primaryGeo.road)}-${primaryGeo.houseNumber || "0"}`,
      label: streetOnly,
      formattedAddress: primaryGeo.formattedAddress,
      shortLocation: primaryGeo.shortLocation,
      houseNumber: primaryGeo.houseNumber,
      road: primaryGeo.road,
      ward,
      district,
      city,
      distanceMeters: primaryGeo.distanceMeters,
      source: primarySource,
      kind: "address",
    });
  }

  // Candidates from Overpass exact road centerlines (true geometric distance!)
  for (const r of nearbyRoads.slice(0, 4)) {
    const rParts = formatVietnameseAddressParts({
      road: r.road,
      ward,
      district,
      city,
    });
    pushCandidate({
      id: `road-${normalizeRoadKey(r.road)}`,
      label: r.road,
      formattedAddress: rParts.formattedAddress,
      shortLocation: rParts.shortLocation,
      houseNumber: "",
      road: r.road,
      ward,
      district,
      city,
      distanceMeters: Math.round(r.distanceMeters),
      source: "overpass",
      kind: "road",
    });
  }

  // Optional intersection candidate when two distinct roads meet within 40m
  if (chosenRoad && nearestCrossStreet && crossRoad && crossRoad.distanceMeters <= 38) {
    const interLabel = `Giao lộ ${chosenRoad} – ${nearestCrossStreet}`;
    const interParts = formatVietnameseAddressParts({
      road: interLabel,
      ward,
      district,
      city,
    });
    pushCandidate({
      id: `inter-${chosenRoadKey}-${normalizeRoadKey(nearestCrossStreet)}`,
      label: interLabel,
      formattedAddress: interParts.formattedAddress,
      shortLocation: interLabel,
      houseNumber: "",
      road: interLabel,
      ward,
      district,
      city,
      distanceMeters: Math.round(crossRoad.distanceMeters),
      source: "overpass",
      kind: "intersection",
    });
  }

  const payload: CivicGeocodeCacheEntry["payload"] = {
    formattedAddress: finalParts.formattedAddress || primaryGeo?.formattedAddress || chosenRoad,
    shortLocation: finalParts.shortLocation || finalParts.formattedAddress || chosenRoad,
    houseNumber: chosenHouseNumber,
    street: [chosenHouseNumber, chosenRoad].filter(Boolean).join(" ").trim(),
    ward,
    district,
    city,
    nearestCrossStreet,
    roadDistanceMeters,
    candidates: candidates.slice(0, 4),
    source: chosenSource,
  };

  setCivicGeocodeCache(cacheKey, payload);
  return { payload, cached: false };
}

function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = ip.trim().toLowerCase().replace(/^::ffff:/, "");
  if (!cleaned || cleaned === "::1" || cleaned === "localhost") return true;
  if (cleaned.startsWith("fc") || cleaned.startsWith("fd") || cleaned.startsWith("fe80:")) return true;
  const parts = cleaned.split(".");
  if (parts.length === 4) {
    const a = Number(parts[0]);
    const b = Number(parts[1]);
    if (!Number.isInteger(a) || !Number.isInteger(b)) return true;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

function resolveClientPublicIp(req: express.Request): string {
  const fwd = req.headers["x-forwarded-for"];
  const rawList = Array.isArray(fwd)
    ? fwd.join(",").split(",")
    : typeof fwd === "string"
      ? fwd.split(",")
      : [];
  for (const entry of rawList) {
    const ip = entry.trim().replace(/^::ffff:/, "");
    if (ip && !isPrivateOrReservedIp(ip)) return ip;
  }
  const sock = String(req.socket?.remoteAddress || "").trim().replace(/^::ffff:/, "");
  return sock && !isPrivateOrReservedIp(sock) ? sock : "";
}

interface CivicIpLocateCacheEntry {
  expiresAt: number;
  payload: {
    lat: number;
    lng: number;
    accuracyMeters: number;
    formattedAddress: string;
    shortLocation: string;
    street: string;
    ward: string;
    district: string;
    city: string;
    source: "ip-auto";
    provider: "ipwho.is" | "geojs.io" | "ipapi.co";
  };
}
const CIVIC_IP_CACHE_TTL_MS = 15 * 60 * 1000;
const CIVIC_IP_CACHE_MAX = 250;
const civicIpLocateCache = new Map<string, CivicIpLocateCacheEntry>();

function setCivicIpLocateCache(key: string, payload: CivicIpLocateCacheEntry["payload"]) {
  if (civicIpLocateCache.size >= CIVIC_IP_CACHE_MAX) {
    const oldestKey = civicIpLocateCache.keys().next().value;
    if (oldestKey) civicIpLocateCache.delete(oldestKey);
  }
  civicIpLocateCache.set(key, {
    expiresAt: Date.now() + CIVIC_IP_CACHE_TTL_MS,
    payload,
  });
}

// Endpoint: Privacy-safe reverse geocoding for Civic Traffic Camera HUD (no client API keys required)
app.get("/api/civic/reverse-geocode", generalEndpointLimiter, async (req, res): Promise<any> => {
  const latRaw = Number(req.query.lat);
  const lngRaw = Number(req.query.lng);
  if (!isValidCoordinatePair(latRaw, lngRaw)) {
    return res.status(400).json({
      error: "Tọa độ GPS không hợp lệ (lat: -90..90, lng: -180..180).",
      code: "INVALID_COORDINATES",
    });
  }

  const found = await lookupReverseGeocodePayload(latRaw, lngRaw);
  if (!found) {
    return res.status(502).json({
      error: "Chưa tra cứu được tên đường từ tọa độ GPS. Vui lòng giữ nguyên tọa độ hoặc nhập ghi chú địa điểm.",
      code: "REVERSE_GEOCODE_UNAVAILABLE",
      lat: latRaw,
      lng: lngRaw,
    });
  }

  return res.status(200).json({
    ...found.payload,
    lat: latRaw,
    lng: lngRaw,
    cached: found.cached,
  });
});

// In-memory LRU-like cache for forward address search (10m TTL, max 250 queries)
const CIVIC_SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;
const CIVIC_SEARCH_CACHE_MAX = 250;
const civicSearchCache = new Map<
  string,
  { expiresAt: number; results: CivicAddressSearchResult[] }
>();

function setCivicSearchCache(key: string, results: CivicAddressSearchResult[]) {
  if (civicSearchCache.size >= CIVIC_SEARCH_CACHE_MAX) {
    const oldestKey = civicSearchCache.keys().next().value;
    if (oldestKey) civicSearchCache.delete(oldestKey);
  }
  civicSearchCache.set(key, {
    expiresAt: Date.now() + CIVIC_SEARCH_CACHE_TTL_MS,
    results,
  });
}

// Endpoint: Smart Vietnamese address search & coordinate locator (Nominatim + Photon fusion)
app.get("/api/civic/search-address", generalEndpointLimiter, async (req, res): Promise<any> => {
  const rawQuery = typeof req.query.q === "string" ? req.query.q.replace(/\s+/g, " ").trim() : "";
  if (rawQuery.length < 2 || rawQuery.length > 180) {
    return res.status(400).json({
      error: "Vui lòng nhập ít nhất 2 ký tự tên đường, địa chỉ hoặc tọa độ GPS.",
      code: "INVALID_QUERY",
    });
  }

  const biasLat = Number(req.query.lat);
  const biasLng = Number(req.query.lng);
  const hasBias = isValidCoordinatePair(biasLat, biasLng);

  // Case 1: Direct coordinate input (e.g. "10.84322, 106.59910")
  const parsedCoords = parseDirectCoordinateInput(rawQuery);
  if (parsedCoords) {
    const found = await lookupReverseGeocodePayload(parsedCoords.lat, parsedCoords.lng);
    const formattedAddress =
      found?.payload.formattedAddress || `${parsedCoords.lat.toFixed(6)}, ${parsedCoords.lng.toFixed(6)}`;
    const shortLocation = found?.payload.shortLocation || formattedAddress;
    const result: CivicAddressSearchResult = {
      id: `coords-${parsedCoords.lat.toFixed(5)}-${parsedCoords.lng.toFixed(5)}`,
      label: found?.payload.street || shortLocation,
      formattedAddress,
      shortLocation,
      lat: parsedCoords.lat,
      lng: parsedCoords.lng,
      houseNumber: found?.payload.houseNumber || "",
      road: found?.payload.street || "",
      ward: found?.payload.ward || "",
      district: found?.payload.district || "",
      city: found?.payload.city || "",
      source: "coords",
      matchType: "exact",
      distanceMeters: hasBias
        ? Math.round(computeHaversineDistanceMeters(biasLat, biasLng, parsedCoords.lat, parsedCoords.lng))
        : undefined,
    };
    return res.status(200).json({ query: rawQuery, results: [result], cached: false });
  }

  const biasKey = hasBias ? `${biasLat.toFixed(2)},${biasLng.toFixed(2)}` : "vn";
  const cacheKey = `${rawQuery.toLowerCase()}|${biasKey}`;
  const cached = civicSearchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return res.status(200).json({ query: rawQuery, results: cached.results, cached: true });
  }

  const { houseNumber: userHousePrefix, strippedQuery } = parseVietnameseHouseNumberPrefix(rawQuery);
  const searchHeaders = {
    "User-Agent": "ReviewStudioCivicGPS/1.0 (+https://reviewstudio.local)",
    Accept: "application/json",
  };

  const fetchNominatimSearch = async (q: string): Promise<CivicAddressSearchResult[]> => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    try {
      const url =
        `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&accept-language=vi&countrycodes=vn&limit=6&q=` +
        encodeURIComponent(q);
      const resp = await fetch(url, { signal: ctrl.signal, headers: searchHeaders });
      if (!resp.ok) return [];
      const rows = (await resp.json()) as Array<{
        place_id?: number;
        lat?: string;
        lon?: string;
        name?: string;
        display_name?: string;
        addresstype?: string;
        category?: string;
        address?: Record<string, string>;
      }>;
      if (!Array.isArray(rows)) return [];
      const out: CivicAddressSearchResult[] = [];
      for (const row of rows) {
        const lat = Number(row.lat);
        const lng = Number(row.lon);
        if (!isValidCoordinatePair(lat, lng)) continue;
        const a = row.address || {};
        const osmHouse = a.house_number || "";
        const effectiveHouse = osmHouse || userHousePrefix;
        const roadRaw = a.road || a.pedestrian || a.residential || a.footway || "";
        const ward = a.suburb || a.quarter || a.neighbourhood || a.village || a.town || "";
        const district = a.city_district || a.county || a.district || "";
        const city = a.city || a.province || a.state || "";
        const nameHint = (row.name || "").trim();
        const isStreetResult =
          Boolean(roadRaw) ||
          row.category === "highway" ||
          row.addresstype === "road" ||
          row.addresstype === "street";

        const baseRoad = roadRaw || (isStreetResult ? nameHint : "");
        const fallbackDisplay =
          row.display_name || [nameHint, ward, district, city].filter(Boolean).join(", ");
        const composed = composeAddressWithPreservedHouseNumber(effectiveHouse, {
          road: baseRoad,
          ward: ward || (!baseRoad && nameHint ? nameHint : ""),
          district,
          city,
          fallbackDisplay,
        });
        const matchType: CivicAddressSearchResult["matchType"] = osmHouse
          ? "exact"
          : isStreetResult
          ? "street"
          : "area";
        out.push({
          id: `nom-${row.place_id || `${lat.toFixed(5)}-${lng.toFixed(5)}`}`,
          label: composed.label,
          formattedAddress: composed.formattedAddress,
          shortLocation: composed.shortLocation,
          lat,
          lng,
          houseNumber: effectiveHouse,
          road: normalizeVietnameseRoadName(baseRoad || nameHint),
          ward,
          district,
          city,
          source: "nominatim",
          matchType,
          distanceMeters: hasBias
            ? Math.round(computeHaversineDistanceMeters(biasLat, biasLng, lat, lng))
            : undefined,
        });
      }
      return out;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  };

  const fetchPhotonSearch = async (q: string): Promise<CivicAddressSearchResult[]> => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    try {
      const biasParam = hasBias ? `&lat=${biasLat.toFixed(4)}&lon=${biasLng.toFixed(4)}` : "";
      const url = `https://photon.komoot.io/api/?limit=6${biasParam}&q=${encodeURIComponent(q)}`;
      const resp = await fetch(url, { signal: ctrl.signal, headers: searchHeaders });
      if (!resp.ok) return [];
      const data = (await resp.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: {
            osm_id?: number;
            countrycode?: string;
            type?: string;
            osm_key?: string;
            name?: string;
            housenumber?: string;
            street?: string;
            locality?: string;
            district?: string;
            city?: string;
            state?: string;
          };
        }>;
      };
      if (!Array.isArray(data.features)) return [];
      const out: CivicAddressSearchResult[] = [];
      for (const feat of data.features) {
        const coords = feat.geometry?.coordinates;
        if (!coords || coords.length < 2) continue;
        const lng = Number(coords[0]);
        const lat = Number(coords[1]);
        if (!isValidCoordinatePair(lat, lng)) continue;
        const p = feat.properties || {};
        if (p.countrycode && p.countrycode.toUpperCase() !== "VN") continue;
        const osmHouse = p.housenumber || "";
        const effectiveHouse = osmHouse || userHousePrefix;
        const isStreet = p.osm_key === "highway" || p.type === "street" || Boolean(p.street);
        const roadRaw = p.street || (isStreet ? p.name || "" : "");
        const ward = p.locality || (!isStreet && p.name ? p.name : "");
        const district = p.district || "";
        const city = p.city || p.state || "";
        const composed = composeAddressWithPreservedHouseNumber(effectiveHouse, {
          road: roadRaw,
          ward,
          district,
          city,
          fallbackDisplay: [p.name, p.locality, p.district, p.city].filter(Boolean).join(", "),
        });
        const matchType: CivicAddressSearchResult["matchType"] = osmHouse
          ? "exact"
          : isStreet
          ? "street"
          : "area";
        out.push({
          id: `ph-${p.osm_id || `${lat.toFixed(5)}-${lng.toFixed(5)}`}`,
          label: composed.label,
          formattedAddress: composed.formattedAddress,
          shortLocation: composed.shortLocation,
          lat,
          lng,
          houseNumber: effectiveHouse,
          road: normalizeVietnameseRoadName(roadRaw || p.name || ""),
          ward,
          district,
          city,
          source: "photon",
          matchType,
          distanceMeters: hasBias
            ? Math.round(computeHaversineDistanceMeters(biasLat, biasLng, lat, lng))
            : undefined,
        });
      }
      return out;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  };

  const tasks: Array<Promise<CivicAddressSearchResult[]>> = [
    fetchNominatimSearch(rawQuery),
    fetchPhotonSearch(rawQuery),
  ];
  // If user entered a Vietnamese alley/house number (e.g. "43/2 Tây Lân, Bà Điểm"), also search stripped street/locality
  if (userHousePrefix && strippedQuery !== rawQuery) {
    tasks.push(fetchPhotonSearch(strippedQuery.replace(/,/g, " ")));
  }

  const batches = await Promise.all(tasks);
  const combined = batches.flat();

  // Deduplicate by normalized formatted address or <25m same road label
  const deduped: CivicAddressSearchResult[] = [];
  for (const item of combined) {
    if (!item.formattedAddress) continue;
    const normAddr = item.formattedAddress.toLowerCase().replace(/\s+/g, " ");
    const isDup = deduped.some((existing) => {
      if (existing.formattedAddress.toLowerCase().replace(/\s+/g, " ") === normAddr) return true;
      const dist = computeHaversineDistanceMeters(existing.lat, existing.lng, item.lat, item.lng);
      return dist < 35 && existing.label.toLowerCase() === item.label.toLowerCase();
    });
    if (!isDup) {
      deduped.push(item);
    }
  }

  // Smart ranking: exact > street > area, Nominatim slightly preferred on ties, proximity bonus if <50km
  const matchWeight = (m: CivicAddressSearchResult["matchType"]) =>
    m === "exact" ? 300 : m === "street" ? 200 : 100;
  const queryLower = strippedQuery.toLowerCase();
  const queryTokens = queryLower
    .split(/[\s,.-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  deduped.sort((a, b) => {
    const scoreOf = (r: CivicAddressSearchResult) => {
      let s = matchWeight(r.matchType);
      const hay = `${r.label} ${r.formattedAddress}`.toLowerCase();
      for (const tok of queryTokens) {
        if (hay.includes(tok)) s += 28;
      }
      if (r.source === "nominatim") s += 15;
      if (typeof r.distanceMeters === "number" && r.distanceMeters < 50_000) {
        s += Math.max(0, 40 - r.distanceMeters / 1250);
      }
      return s;
    };
    return scoreOf(b) - scoreOf(a);
  });

  const results = deduped.slice(0, 6);
  if (results.length > 0) {
    setCivicSearchCache(cacheKey, results);
  }
  return res.status(200).json({ query: rawQuery, results, cached: false });
});

// Endpoint: Automatic IP/Network fallback location when browser GPS is blocked (e.g. iframe policy) or indoors
app.get("/api/civic/auto-locate", generalEndpointLimiter, async (req, res): Promise<any> => {
  const clientIp = resolveClientPublicIp(req);
  const cacheKey = clientIp || "__egress__";
  const cached = civicIpLocateCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return res.status(200).json({
      ...cached.payload,
      cached: true,
    });
  }

  let resolvedCoords: {
    lat: number;
    lng: number;
    city: string;
    region: string;
    provider: "ipwho.is" | "geojs.io" | "ipapi.co";
  } | null = null;

  // Provider 1: ipwho.is (Vietnamese localization, HTTPS, no key)
  try {
    const ipUrl = clientIp
      ? `https://ipwho.is/${encodeURIComponent(clientIp)}?lang=vi`
      : "https://ipwho.is/?lang=vi";
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4500);
    const resp = await fetch(ipUrl, { signal: ctrl.signal }).finally(() => clearTimeout(t));
    if (resp.ok) {
      const data: any = await resp.json();
      const lat = Number(data?.latitude);
      const lng = Number(data?.longitude);
      if (data?.success !== false && isValidCoordinatePair(lat, lng)) {
        resolvedCoords = {
          lat,
          lng,
          city: String(data?.city || "").trim(),
          region: String(data?.region || "").trim(),
          provider: "ipwho.is",
        };
      }
    }
  } catch {}

  // Provider 2: geojs.io fallback
  if (!resolvedCoords) {
    try {
      const ipUrl = clientIp
        ? `https://get.geojs.io/v1/ip/geo/${encodeURIComponent(clientIp)}.json`
        : "https://get.geojs.io/v1/ip/geo.json";
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const resp = await fetch(ipUrl, { signal: ctrl.signal }).finally(() => clearTimeout(t));
      if (resp.ok) {
        const data: any = await resp.json();
        const lat = Number(data?.latitude);
        const lng = Number(data?.longitude);
        if (isValidCoordinatePair(lat, lng)) {
          resolvedCoords = {
            lat,
            lng,
            city: String(data?.city || "").trim(),
            region: String(data?.region || "").trim(),
            provider: "geojs.io",
          };
        }
      }
    } catch {}
  }

  // Provider 3: ipapi.co fallback
  if (!resolvedCoords) {
    try {
      const ipUrl = clientIp
        ? `https://ipapi.co/${encodeURIComponent(clientIp)}/json/`
        : "https://ipapi.co/json/";
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const resp = await fetch(ipUrl, {
        signal: ctrl.signal,
        headers: { "User-Agent": "AI-Product-Review-Studio/3.0" },
      }).finally(() => clearTimeout(t));
      if (resp.ok) {
        const data: any = await resp.json();
        const lat = Number(data?.latitude);
        const lng = Number(data?.longitude);
        if (!data?.error && isValidCoordinatePair(lat, lng)) {
          resolvedCoords = {
            lat,
            lng,
            city: String(data?.city || "").trim(),
            region: String(data?.region || "").trim(),
            provider: "ipapi.co",
          };
        }
      }
    } catch {}
  }

  if (!resolvedCoords) {
    return res.status(502).json({
      error: "Không thể tự động định vị qua mạng lúc này.",
      code: "AUTO_LOCATE_UNAVAILABLE",
    });
  }

  // Enrich with Vietnamese administrative/city names via Nominatim/Photon (skip road centerline query for coarse IP coords)
  const enriched = await lookupReverseGeocodePayload(resolvedCoords.lat, resolvedCoords.lng, {
    skipRoadGeometry: true,
  });
  const fallbackNames = formatVietnameseAddressParts({
    district: resolvedCoords.city,
    city: resolvedCoords.region,
  });

  const payload: CivicIpLocateCacheEntry["payload"] = {
    lat: resolvedCoords.lat,
    lng: resolvedCoords.lng,
    accuracyMeters: 3500,
    formattedAddress:
      enriched?.payload.district || enriched?.payload.city
        ? [enriched.payload.district, enriched.payload.city].filter(Boolean).join(", ")
        : fallbackNames.formattedAddress || `${resolvedCoords.lat.toFixed(4)}, ${resolvedCoords.lng.toFixed(4)}`,
    shortLocation:
      enriched?.payload.district ||
      enriched?.payload.city ||
      fallbackNames.shortLocation ||
      resolvedCoords.city ||
      resolvedCoords.region ||
      `${resolvedCoords.lat.toFixed(4)}, ${resolvedCoords.lng.toFixed(4)}`,
    street: "",
    ward: enriched?.payload.ward || "",
    district: enriched?.payload.district || resolvedCoords.city,
    city: enriched?.payload.city || resolvedCoords.region,
    source: "ip-auto",
    provider: resolvedCoords.provider,
  };

  setCivicIpLocateCache(cacheKey, payload);
  return res.status(200).json({ ...payload, cached: false });
});

// Multipart/form-data Disk Storage for TikTok Video Transcoding (zero RAM/Base64 bloat)
const transcodeUploadDir = path.join(TRANSCODE_TMP_ROOT, "uploads");
const transcodeChunkRoot = path.join(TRANSCODE_TMP_ROOT, "chunk_uploads");
fs.mkdirSync(transcodeUploadDir, { recursive: true });
fs.mkdirSync(transcodeChunkRoot, { recursive: true });

interface ChunkUploadSession {
  uploadId: string;
  sessionDir: string;
  ext: string;
  qualityTier: ReturnType<typeof normalizeQualityTier>;
  presetOverride?: "ultrafast" | "superfast";
  baseFileName: string;
  expectedDurationSec?: number;
  totalSize: number;
  totalChunks: number;
  receivedIndices: Set<number>;
  chunkSizes: Map<number, number>;
  createdAt: number;
  assembling?: boolean;
}
const chunkUploadSessions = new Map<string, ChunkUploadSession>();

const chunkCleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [id, sess] of chunkUploadSessions.entries()) {
    if (now - sess.createdAt > 30 * 60 * 1000 && !sess.assembling) {
      try { fs.rmSync(sess.sessionDir, { recursive: true, force: true }); } catch {}
      diskReservationLedger.release(`tc:${id}`);
      chunkUploadSessions.delete(id);
    }
  }
}, 60 * 1000);
chunkCleanupTimer.unref?.();

interface MultipartReservationMeta {
  reservationKey: string;
  spaceMultiplier: number;
  bytesWritten: number;
  transferred: boolean;
  released: boolean;
  release: () => void;
}

const createReservedMulterStorage = (destDir: string): multer.StorageEngine => ({
  _handleFile(req, file, cb) {
    const ext = sanitizeAllowedVideoExt(file.originalname);
    const filename = `upload_${Date.now()}_${crypto.randomUUID()}${ext}`;
    const fullPath = sanitizeAndResolveChildPath(destDir, filename);
    const meta: MultipartReservationMeta | undefined = (req as any).__uploadReservation;
    const outStream = fs.createWriteStream(fullPath, { flags: "wx" });
    let bytesWritten = 0;
    let settled = false;

    const failAndCleanup = (err: any) => {
      if (settled) return;
      settled = true;
      file.stream.unpipe(outStream);
      outStream.destroy();
      try {
        if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
      } catch {}
      cb(err);
    };

    file.stream.on("data", (chunk: Buffer) => {
      if (settled) return;
      bytesWritten += chunk.length;
      if (bytesWritten > MAX_SINGLE_UPLOAD_BYTES) {
        const err: any = new Error("Dung lượng video vượt quá giới hạn tối đa 500MB.");
        err.code = "LIMIT_FILE_SIZE";
        failAndCleanup(err);
        return;
      }
      if (meta) {
        meta.bytesWritten = bytesWritten;
        const required = Math.max(
          bytesWritten * meta.spaceMultiplier,
          MULTIPART_EXTENSION_STEP_BYTES
        );
        const currentReserved = diskReservationLedger.getReservedBytes(meta.reservationKey);
        if (required > currentReserved) {
          const targetReserve = Math.min(
            Math.max(required + MULTIPART_EXTENSION_STEP_BYTES, required),
            MAX_SINGLE_UPLOAD_BYTES * meta.spaceMultiplier + MULTIPART_EXTENSION_STEP_BYTES
          );
          const freeNow = checkAvailableDiskBytes(destDir);
          const extRes = diskReservationLedger.tryExtend(meta.reservationKey, targetReserve, freeNow);
          if (!extRes.ok) {
            const err: any = new Error(
              extRes.reason || "Dung lượng lưu trữ tạm trên máy chủ không đủ trong quá trình tải lên."
            );
            err.code = extRes.code || "INSUFFICIENT_STORAGE";
            err.status = 507;
            failAndCleanup(err);
            return;
          }
        }
      }
    });

    file.stream.on("error", failAndCleanup);
    outStream.on("error", failAndCleanup);
    req.on("aborted", () => {
      const err: any = new Error("Kết nối tải lên đã bị ngắt giữa chừng.");
      err.code = "UPLOAD_ABORTED";
      failAndCleanup(err);
    });
    outStream.on("finish", () => {
      if (settled) return;
      settled = true;
      cb(null, {
        destination: destDir,
        filename,
        path: fullPath,
        size: bytesWritten,
      });
    });

    file.stream.pipe(outStream);
  },
  _removeFile(_req, file, cb) {
    if (file?.path) {
      fs.unlink(file.path, () => cb(null));
    } else {
      cb(null);
    }
  },
});

const transcodeUpload = multer({
  storage: createReservedMulterStorage(transcodeUploadDir),
  limits: {
    fileSize: MAX_SINGLE_UPLOAD_BYTES, // 500MB max upload guard
    files: 1,
  },
});

function handleReservedMultipartUpload(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
  opts: { reservationPrefix: string; spaceMultiplier: number; errorFormat: "tiktok" | "binance" }
) {
  if (activeMultipartUploads >= MAX_ACTIVE_MULTIPART_UPLOADS) {
    return res.status(429).json({
      ...(opts.errorFormat === "binance" ? { success: false } : {}),
      error: "Máy chủ đang tiếp nhận quá nhiều lượt tải video trực tiếp cùng lúc. Vui lòng thử lại sau ít phút.",
      code: "TOO_MANY_MULTIPART_UPLOADS",
    });
  }

  const contentLengthRaw = Number(req.headers["content-length"] || "0");
  const hasKnownLength = Number.isFinite(contentLengthRaw) && contentLengthRaw > 0;
  if (hasKnownLength && contentLengthRaw > MAX_SINGLE_UPLOAD_BYTES + 16 * 1024 * 1024) {
    return res.status(413).json({
      ...(opts.errorFormat === "binance" ? { success: false } : {}),
      error: "Dung lượng video vượt quá giới hạn tối đa 500MB.",
      code: "FILE_TOO_LARGE",
    });
  }

  const initialReserveBytes = hasKnownLength
    ? Math.max(1024 * 1024, Math.ceil(contentLengthRaw) * opts.spaceMultiplier)
    : MULTIPART_CHUNKED_INITIAL_RESERVATION_BYTES;

  const reservationKey = `${opts.reservationPrefix}:${crypto.randomUUID()}`;
  const freeDiskBytes = checkAvailableDiskBytes(transcodeUploadDir);
  const reservation = diskReservationLedger.tryReserve(
    reservationKey,
    initialReserveBytes,
    freeDiskBytes
  );
  if (!reservation.ok) {
    return res.status(507).json({
      ...(opts.errorFormat === "binance" ? { success: false } : {}),
      error: reservation.reason || "Dung lượng lưu trữ tạm trên máy chủ không đủ hoặc không thể xác minh an toàn.",
      code: reservation.code || "INSUFFICIENT_STORAGE",
    });
  }

  activeMultipartUploads += 1;
  const meta: MultipartReservationMeta = {
    reservationKey,
    spaceMultiplier: opts.spaceMultiplier,
    bytesWritten: 0,
    transferred: false,
    released: false,
    release: () => {
      if (meta.released) return;
      meta.released = true;
      activeMultipartUploads = Math.max(0, activeMultipartUploads - 1);
      if (!meta.transferred) {
        diskReservationLedger.release(meta.reservationKey);
      }
    },
  };
  (req as any).__uploadReservation = meta;

  res.once("finish", () => meta.release());
  res.once("close", () => meta.release());

  return transcodeUpload.single("video")(req, res, (uploadErr: any) => {
    if (uploadErr) {
      meta.release();
      try {
        if (req.file?.path && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
      } catch {}
      if (uploadErr.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          ...(opts.errorFormat === "binance" ? { success: false } : {}),
          error: "Dung lượng video vượt quá giới hạn tối đa 500MB.",
          code: "FILE_TOO_LARGE",
        });
      }
      if (
        uploadErr.status === 507 ||
        uploadErr.code === "INSUFFICIENT_STORAGE" ||
        uploadErr.code === "STORAGE_RESERVATION_FULL" ||
        uploadErr.code === "STORAGE_CHECK_UNAVAILABLE"
      ) {
        return res.status(507).json({
          ...(opts.errorFormat === "binance" ? { success: false } : {}),
          error: uploadErr.message || "Dung lượng lưu trữ tạm trên máy chủ không đủ.",
          code: uploadErr.code || "INSUFFICIENT_STORAGE",
        });
      }
      return res.status(400).json({
        ...(opts.errorFormat === "binance" ? { success: false } : {}),
        error:
          opts.errorFormat === "binance"
            ? uploadErr?.message || "Không thể tiếp nhận tệp video MP4 tải lên."
            : `Lỗi tải tệp lên bộ chuyển mã: ${uploadErr.message || "Upload thất bại"}`,
        code: opts.errorFormat === "binance" ? "INVALID_VIDEO_UPLOAD" : "UPLOAD_ERROR",
      });
    }
    return next();
  });
}

function validateMagicFileHeaderOnDisk(filePath: string): boolean {
  try {
    const fd = fs.openSync(filePath, "r");
    const buf = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, buf, 0, 16, 0);
    fs.closeSync(fd);
    if (bytesRead < 8) return false;
    const isWebm = buf[0] === 0x1A && buf[1] === 0x45 && buf[2] === 0xDF && buf[3] === 0xA3;
    const isMp4 = buf.slice(4, 8).toString("ascii") === "ftyp";
    const isMatroskaOrMov = isWebm || isMp4 || buf.slice(4, 8).toString("ascii") === "moov" || buf.slice(4, 8).toString("ascii") === "wide";
    return isMatroskaOrMov;
  } catch {
    return false;
  }
}

// Endpoint: Initialize chunked binary streaming upload (bypasses Cloud Run 32MB single-request ceiling cleanly)
app.post("/api/transcode/upload/init", generalEndpointLimiter, (req, res) => {
  const caps = checkFfmpegCapabilities();
  if (!caps.ffmpegAvailable || !caps.ffprobeAvailable || !caps.encoders.h264 || !caps.encoders.aac) {
    return res.status(503).json({
      error: "Máy chủ chưa sẵn sàng bộ chuyển mã FFmpeg (libx264 / aac / ffprobe).",
      code: "TRANSCODER_UNAVAILABLE",
    });
  }
  if (
    chunkUploadSessions.size >= MAX_CHUNK_UPLOAD_SESSIONS ||
    chunkUploadSessions.size + binanceVideoChunkSessions.size >= MAX_TOTAL_UPLOAD_SESSIONS
  ) {
    return res.status(429).json({
      error: "Máy chủ đang xử lý quá nhiều phiên tải video lên cùng lúc. Vui lòng thử lại sau ít phút.",
      code: "TOO_MANY_UPLOAD_SESSIONS",
    });
  }

  const { sourceExt, qualityTier, speedMode, baseFileName, totalSize, totalChunks, expectedDurationSec } = req.body || {};
  const sizeNum = Number(totalSize);
  const chunksNum = Number(totalChunks);
  const durNum = Number(expectedDurationSec);

  if (!isFinite(sizeNum) || sizeNum < 1024) {
    return res.status(400).json({ error: "Dung lượng tệp video nguồn quá nhỏ hoặc không hợp lệ.", code: "INVALID_SIZE" });
  }
  if (sizeNum > 500 * 1024 * 1024) {
    return res.status(413).json({ error: "Dung lượng video vượt quá giới hạn tối đa 500MB.", code: "FILE_TOO_LARGE" });
  }
  if (!Number.isInteger(chunksNum) || chunksNum < 1 || chunksNum > 2000) {
    return res.status(400).json({ error: "Số lượng phân đoạn tải lên (totalChunks) không hợp lệ.", code: "INVALID_CHUNKS" });
  }

  const uploadId = crypto.randomUUID();
  const freeDiskBytes = checkAvailableDiskBytes(transcodeChunkRoot);
  const reservation = diskReservationLedger.tryReserve(`tc:${uploadId}`, sizeNum * 2, freeDiskBytes);
  if (!reservation.ok) {
    return res.status(507).json({
      error: reservation.reason || "Dung lượng lưu trữ tạm trên máy chủ không đủ để chuyển mã video này.",
      code: reservation.code || "INSUFFICIENT_STORAGE",
    });
  }

  const cleanExt = sanitizeAllowedVideoExt(`source.${String(sourceExt || "webm").replace(/[^a-zA-Z0-9]/g, "")}`);
  const sessionDir = sanitizeAndResolveChildPath(transcodeChunkRoot, uploadId);
  try {
    fs.mkdirSync(sessionDir, { recursive: true });
  } catch {
    diskReservationLedger.release(`tc:${uploadId}`);
    return res.status(500).json({
      error: "Không thể tạo thư mục tạm cho phiên tải video.",
      code: "SESSION_INIT_ERROR",
    });
  }

  const session: ChunkUploadSession = {
    uploadId,
    sessionDir,
    ext: cleanExt,
    qualityTier: normalizeQualityTier(qualityTier),
    presetOverride: resolveFfmpegPresetForSpeedMode(speedMode),
    baseFileName: typeof baseFileName === "string" ? baseFileName : "tiktok_review",
    expectedDurationSec: isFinite(durNum) && durNum > 0.2 ? durNum : undefined,
    totalSize: sizeNum,
    totalChunks: chunksNum,
    receivedIndices: new Set<number>(),
    chunkSizes: new Map<number, number>(),
    createdAt: Date.now(),
  };
  chunkUploadSessions.set(uploadId, session);

  return res.status(201).json({
    uploadId,
    maxChunkBytes: 8 * 1024 * 1024,
  });
});

// Endpoint: Receive a binary video chunk (<= 12MB per HTTP request -> safely below Cloud Run 32MB limit)
app.post(
  "/api/transcode/upload/chunk/:uploadId/:chunkIndex",
  uploadEndpointLimiter,
  express.raw({ type: "application/octet-stream", limit: "12mb" }),
  async (req, res) => {
    const { uploadId, chunkIndex } = req.params;
    if (!isValidUuid(uploadId)) {
      return res.status(400).json({ error: "Mã phiên tải lên không hợp lệ.", code: "INVALID_UPLOAD_ID" });
    }
    const session = chunkUploadSessions.get(uploadId);
    if (!session) {
      return res.status(404).json({ error: "Phiên tải lên không tồn tại hoặc đã hết hạn.", code: "SESSION_NOT_FOUND" });
    }
    if (session.assembling) {
      return res.status(409).json({ error: "Phiên tải lên đang được ghép nối.", code: "SESSION_BUSY" });
    }

    if (!/^\d+$/.test(chunkIndex)) {
      return res.status(400).json({ error: "Chỉ số phân đoạn (chunkIndex) không hợp lệ.", code: "INVALID_CHUNK_INDEX" });
    }
    const idx = Number(chunkIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= session.totalChunks) {
      return res.status(400).json({ error: "Chỉ số phân đoạn (chunkIndex) không hợp lệ.", code: "INVALID_CHUNK_INDEX" });
    }

    const buf = req.body;
    if (!Buffer.isBuffer(buf) || buf.length === 0) {
      return res.status(400).json({ error: "Dữ liệu phân đoạn rỗng hoặc sai định dạng nhị phân.", code: "EMPTY_CHUNK" });
    }

    const prevIdxSize = session.chunkSizes.get(idx) || 0;
    let totalReceivedBytes = 0;
    for (const sz of session.chunkSizes.values()) totalReceivedBytes += sz;
    const projectedBytes = totalReceivedBytes - prevIdxSize + buf.length;
    if (projectedBytes > 500 * 1024 * 1024 || projectedBytes > session.totalSize) {
      return res.status(413).json({
        error: "Tổng dung lượng các phân đoạn video vượt quá dung lượng đã khai báo.",
        code: "CHUNK_SIZE_EXCEEDS_DECLARED",
      });
    }

    const partPath = sanitizeAndResolveChildPath(session.sessionDir, `part_${String(idx).padStart(6, "0")}`);
    try {
      await fs.promises.writeFile(partPath, buf);
      session.receivedIndices.add(idx);
      session.chunkSizes.set(idx, buf.length);

      return res.status(200).json({
        uploadId,
        chunkIndex: idx,
        receivedCount: session.receivedIndices.size,
        totalChunks: session.totalChunks,
      });
    } catch (err: any) {
      return res.status(500).json({
        error: `Lỗi lưu phân đoạn ${idx + 1}: ${err?.message || "Disk error"}`,
        code: "CHUNK_WRITE_ERROR",
      });
    }
  }
);

// Endpoint: Assemble uploaded chunks on disk asynchronously without blocking event loop or buffering whole video in RAM
app.post("/api/transcode/upload/complete/:uploadId", generalEndpointLimiter, async (req, res) => {
  const { uploadId } = req.params;
  if (!isValidUuid(uploadId)) {
    return res.status(400).json({ error: "Mã phiên tải lên không hợp lệ.", code: "INVALID_UPLOAD_ID" });
  }
  const session = chunkUploadSessions.get(uploadId);
  if (!session) {
    return res.status(404).json({ error: "Phiên tải lên không tồn tại hoặc đã hết hạn.", code: "SESSION_NOT_FOUND" });
  }

  if (session.assembling) {
    return res.status(409).json({
      error: "Phiên tải lên đang được ghép xử lý. Vui lòng chờ giây lát.",
      code: "SESSION_BUSY",
    });
  }

  for (let i = 0; i < session.totalChunks; i++) {
    const partPath = sanitizeAndResolveChildPath(session.sessionDir, `part_${String(i).padStart(6, "0")}`);
    if (!fs.existsSync(partPath)) {
      return res.status(400).json({
        error: `Thiếu phân đoạn dữ liệu số ${i + 1}/${session.totalChunks}. Vui lòng thử xuất lại.`,
        code: "MISSING_CHUNK",
      });
    }
    try {
      assertNoSymlinkPath(partPath);
    } catch {
      return res.status(400).json({
        error: "Phát hiện tệp phân đoạn không hợp lệ trong vùng lưu trữ tạm.",
        code: "SYMLINK_REJECTED",
      });
    }
  }

  session.assembling = true;
  const finalInputPath = path.join(transcodeUploadDir, `upload_${Date.now()}_${uploadId}${session.ext}`);
  try {
    const outHandle = await fs.promises.open(finalInputPath, "w");
    try {
      for (let i = 0; i < session.totalChunks; i++) {
        const partPath = sanitizeAndResolveChildPath(session.sessionDir, `part_${String(i).padStart(6, "0")}`);
        assertNoSymlinkPath(partPath);
        const chunkBuf = await fs.promises.readFile(partPath);
        await outHandle.write(chunkBuf, 0, chunkBuf.length);
      }
    } finally {
      await outHandle.close();
    }

    const finalStat = await fs.promises.stat(finalInputPath);
    if (finalStat.size > 500 * 1024 * 1024) {
      try { await fs.promises.unlink(finalInputPath); } catch {}
      return res.status(413).json({
        error: "Dung lượng video vượt quá giới hạn tối đa 500MB.",
        code: "FILE_TOO_LARGE",
      });
    }
    if (finalStat.size !== session.totalSize) {
      try { await fs.promises.unlink(finalInputPath); } catch {}
      return res.status(400).json({
        error: "Tổng dung lượng video sau khi ghép không khớp với dung lượng đã khai báo.",
        code: "SIZE_MISMATCH",
      });
    }
    if (finalStat.size < 1024 || !validateMagicFileHeaderOnDisk(finalInputPath)) {
      try { await fs.promises.unlink(finalInputPath); } catch {}
      return res.status(400).json({
        error: "Tệp video sau khi ghép phân đoạn không đúng định dạng WebM/MP4 hợp lệ.",
        code: "INVALID_VIDEO_CONTAINER",
      });
    }

    const job = transcodeJobManager.createJob({
      inputPath: finalInputPath,
      inputSizeBytes: finalStat.size,
      qualityTier: session.qualityTier,
      presetOverride: session.presetOverride,
      baseFileName: session.baseFileName,
      expectedDurationSec: session.expectedDurationSec,
    });
    diskReservationLedger.transfer(`tc:${uploadId}`, `tc-job:${job.jobId}`, finalStat.size * 2);
    return res.status(202).json(job);
  } catch (err: any) {
    try { await fs.promises.unlink(finalInputPath); } catch {}
    const status = err?.status === 429 || err?.status === 503 ? err.status : 500;
    return res.status(status).json({
      error: status === 500 ? `Không thể ghép phân đoạn video: ${err?.message || "Lỗi đĩa tạm"}` : err?.message,
      code: err?.code || "CHUNK_ASSEMBLE_ERROR",
    });
  } finally {
    fs.promises.rm(session.sessionDir, { recursive: true, force: true }).catch(() => {});
    diskReservationLedger.release(`tc:${uploadId}`);
    chunkUploadSessions.delete(uploadId);
  }
});

// Endpoint: Cancel/clean up chunked upload session
app.delete("/api/transcode/upload/:uploadId", generalEndpointLimiter, (req, res) => {
  if (!isValidUuid(req.params.uploadId)) {
    return res.status(400).json({ error: "Mã phiên tải lên không hợp lệ.", code: "INVALID_UPLOAD_ID" });
  }
  const session = chunkUploadSessions.get(req.params.uploadId);
  if (session) {
    if (session.assembling) {
      return res.status(409).json({ error: "Phiên tải đang được ghép nối, không thể xóa lúc này.", code: "SESSION_BUSY" });
    }
    try { fs.rmSync(session.sessionDir, { recursive: true, force: true }); } catch {}
    diskReservationLedger.release(`tc:${req.params.uploadId}`);
    chunkUploadSessions.delete(req.params.uploadId);
    return res.json({ deleted: true });
  }
  return res.json({ deleted: false });
});

// Endpoint: Upload recorded WebM/MP4 via single multipart streaming (<= 16MB fast path) and start TikTok H.264/AAC MP4 transcode job
app.post(
  "/api/transcode/tiktok",
  generalEndpointLimiter,
  (req, res, next) =>
    handleReservedMultipartUpload(req, res, next, {
      reservationPrefix: "tc-mp",
      spaceMultiplier: 2,
      errorFormat: "tiktok",
    }),
  (req, res) => {
    const meta: MultipartReservationMeta | undefined = (req as any).__uploadReservation;
    try {
      const uploadedFile = req.file;
      if (!uploadedFile || !uploadedFile.path) {
        return res.status(400).json({
          error: "Không tìm thấy tệp video tải lên trong trường 'video'.",
          code: "MISSING_VIDEO_FILE",
        });
      }

      if (uploadedFile.size < 1024 || !validateMagicFileHeaderOnDisk(uploadedFile.path)) {
        try { fs.unlinkSync(uploadedFile.path); } catch {}
        return res.status(400).json({
          error: "Tệp video tải lên không đúng định dạng WebM/MP4 hợp lệ hoặc bị rỗng.",
          code: "INVALID_VIDEO_CONTAINER",
        });
      }

      const caps = checkFfmpegCapabilities();
      if (!caps.ffmpegAvailable || !caps.ffprobeAvailable || !caps.encoders.h264 || !caps.encoders.aac) {
        try { fs.unlinkSync(uploadedFile.path); } catch {}
        return res.status(503).json({
          error: "Máy chủ chưa sẵn sàng bộ chuyển mã FFmpeg (libx264 / aac / ffprobe).",
          code: "TRANSCODER_UNAVAILABLE",
        });
      }

      const qualityTier = normalizeQualityTier(req.body?.qualityTier);
      const presetOverride = resolveFfmpegPresetForSpeedMode(req.body?.speedMode);
      const baseFileName = typeof req.body?.baseFileName === "string" ? req.body.baseFileName : "tiktok_review";
      const durNum = Number(req.body?.expectedDurationSec);

      const job = transcodeJobManager.createJob({
        inputPath: uploadedFile.path,
        inputSizeBytes: uploadedFile.size,
        qualityTier,
        presetOverride,
        baseFileName,
        expectedDurationSec: isFinite(durNum) && durNum > 0.2 ? durNum : undefined,
      });

      if (meta) {
        meta.transferred = true;
        diskReservationLedger.transfer(
          meta.reservationKey,
          `tc-job:${job.jobId}`,
          uploadedFile.size * 2
        );
      }

      return res.status(202).json(job);
    } catch (err: any) {
      try {
        if (req.file?.path && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
      } catch {}
      const status = err?.status === 429 || err?.status === 503 ? err.status : 500;
      return res.status(status).json({
        error: status === 500 ? `Lỗi khởi tạo tác vụ chuyển mã: ${err?.message || "Server error"}` : err?.message,
        code: err?.code || "TRANSCODE_INIT_ERROR",
      });
    } finally {
      meta?.release();
    }
  }
);

// Endpoint: Poll or long-poll TikTok transcoding + FFprobe validation progress (?since=<ts>&waitMs=<ms>)
app.get("/api/transcode/status/:jobId", uploadEndpointLimiter, async (req, res) => {
  if (!isValidUuid(req.params.jobId)) {
    return res.status(400).json({ error: "Mã tiến trình chuyển mã không hợp lệ.", code: "INVALID_JOB_ID" });
  }
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  const waitMsRaw = parseInt(String(req.query.waitMs || "0"), 10);
  const sinceRaw = parseInt(String(req.query.since || "0"), 10);
  const waitMs = isFinite(waitMsRaw) && waitMsRaw > 0 ? Math.min(waitMsRaw, 5000) : 0;
  const since = isFinite(sinceRaw) && sinceRaw > 0 ? sinceRaw : 0;

  const job = waitMs > 0
    ? await transcodeJobManager.waitForJobChange(req.params.jobId, since, waitMs)
    : transcodeJobManager.getJobStatus(req.params.jobId);

  if (!job) {
    return res.status(404).json({ error: "Không tìm thấy tiến trình chuyển mã hoặc tệp đã hết hạn.", code: "JOB_NOT_FOUND" });
  }
  return res.json(job);
});

// Endpoint: Download verified MP4 output ONLY after completion + FFprobe + full decode check pass (Range + ?offset=&length= chunked streaming for Cloud Run 32MB ceiling & Android/iOS)
app.get(["/api/transcode/download/:jobId", "/api/transcode/download/:jobId/:fileName"], uploadEndpointLimiter, (req, res) => {
  if (!isValidUuid(req.params.jobId)) {
    return res.status(400).json({ error: "Mã tệp MP4 không hợp lệ.", code: "INVALID_JOB_ID" });
  }
  try {
    const job = transcodeJobManager.getJobStatus(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: "Không tìm thấy tệp MP4 hoặc liên kết đã hết hạn.", code: "JOB_NOT_FOUND" });
    }
    if (job.status !== "completed" || !job.validation?.valid) {
      return res.status(409).json({
        error: "Video vẫn đang xử lý hoặc chưa vượt qua kiểm định TikTok MP4.",
        code: "TRANSCODE_NOT_READY",
        status: job.status,
      });
    }

    const fileInfo = transcodeJobManager.getDownloadableFile(req.params.jobId);
    if (!fileInfo) {
      return res.status(404).json({ error: "Tệp MP4 không còn tồn tại trên đĩa tạm.", code: "FILE_EXPIRED" });
    }

    // Verify on-disk MP4 ISO BMFF ftyp header immediately before streaming bytes
    let hasMp4Signature = false;
    try {
      const fd = fs.openSync(fileInfo.outputPath, "r");
      const sigBuf = Buffer.alloc(12);
      const bytesRead = fs.readSync(fd, sigBuf, 0, 12, 0);
      fs.closeSync(fd);
      hasMp4Signature = bytesRead >= 8 && sigBuf.slice(4, 8).toString("ascii") === "ftyp";
    } catch {
      hasMp4Signature = false;
    }

    if (!hasMp4Signature) {
      return res.status(500).json({
        error: "Tệp trên máy chủ không có chữ ký chuẩn container MP4 (ftyp).",
        code: "INVALID_OUTPUT_MP4",
      });
    }

    const total = fileInfo.sizeBytes;
    const sanitizedRaw = (fileInfo.fileName || "tiktok_review_tiktok.mp4")
      .replace(/["\\/\r\n]/g, "_")
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .replace(/_+/g, "_");
    const safeFileName = sanitizedRaw.toLowerCase().endsWith(".mp4") ? sanitizedRaw : `${sanitizedRaw}.mp4`;
    const isInline = req.query.inline === "1" || req.query.inline === "true";
    const dispositionType = isInline ? "inline" : "attachment";

    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("X-Total-Bytes", String(total));
    res.setHeader("Access-Control-Expose-Headers", "X-Total-Bytes, X-Slice-Start, X-Slice-End, Content-Range, Content-Length, Accept-Ranges, Content-Disposition, Content-Type");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate, no-transform");

    const streamSlice = (start: number, end: number, statusCode: number, contentType: string, extraDisposition?: boolean) => {
      res.status(statusCode);
      res.setHeader("Content-Type", contentType);
      res.setHeader("X-Slice-Start", String(start));
      res.setHeader("X-Slice-End", String(end));
      res.setHeader("Content-Length", String(end - start + 1));
      if (extraDisposition) {
        res.setHeader(
          "Content-Disposition",
          `${dispositionType}; filename="${safeFileName}"; filename*=UTF-8''${encodeURIComponent(safeFileName)}`
        );
      }
      const stream = fs.createReadStream(fileInfo.outputPath, { start, end });
      const cleanup = () => {
        if (!stream.destroyed) stream.destroy();
      };
      res.once("close", cleanup);
      stream.on("error", (streamErr: any) => {
        console.error("[TIKTOK-DOWNLOAD-STREAM-ERR]", streamErr);
        cleanup();
        if (!res.headersSent) {
          res.status(500).json({ error: "Lỗi đọc dữ liệu MP4 trên máy chủ.", code: "STREAM_READ_ERROR" });
        } else if (!res.writableEnded) {
          res.destroy();
        }
      });
      stream.pipe(res);
    };

    // Priority 1: Explicit query byte slice (?offset=<start>&length=<len>) -> returns HTTP 200 <= 12MB binary slice
    // Completely immune to Cloud Run 32MB response limit and proxy Range-header stripping!
    if (req.query.offset !== undefined) {
      const offset = parseInt(String(req.query.offset), 10);
      const reqLength = parseInt(String(req.query.length || String(8 * 1024 * 1024)), 10);
      const maxSlice = 16 * 1024 * 1024;
      const safeLength = Number.isInteger(reqLength) && reqLength > 0 ? Math.min(reqLength, maxSlice) : 8 * 1024 * 1024;

      if (!Number.isInteger(offset) || offset < 0 || offset >= total) {
        return res.status(416).json({ error: "Vị trí phân đoạn tải xuống không hợp lệ.", code: "INVALID_SLICE_OFFSET", totalBytes: total });
      }
      const end = Math.min(total - 1, offset + safeLength - 1);
      return streamSlice(offset, end, 200, "application/octet-stream", false);
    }

    // Priority 2: Standard HTTP Range request (206 Partial Content) for <video> seeking & native downloaders
    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match || (!match[1] && !match[2])) {
        res.setHeader("Content-Range", `bytes */${total}`);
        return res.status(416).end();
      }
      let start: number;
      let end: number;
      if (!match[1] && match[2]) {
        const suffixLen = parseInt(match[2], 10);
        if (!Number.isInteger(suffixLen) || suffixLen <= 0) {
          res.setHeader("Content-Range", `bytes */${total}`);
          return res.status(416).end();
        }
        start = Math.max(0, total - suffixLen);
        end = total - 1;
      } else {
        start = parseInt(match[1], 10);
        end = match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
      }
      if (isNaN(start) || isNaN(end) || start < 0 || start > end || start >= total) {
        res.setHeader("Content-Range", `bytes */${total}`);
        return res.status(416).end();
      }
      res.setHeader("Content-Range", `bytes ${start}-${end}/${total}`);
      return streamSlice(start, end, 206, "video/mp4", true);
    }

    // Priority 3: Direct full-file HTTP 200 MP4 stream (with safe stream error cleanup)
    return streamSlice(0, total - 1, 200, "video/mp4", true);
  } catch (err: any) {
    console.error("[TIKTOK-DOWNLOAD-ERR]", err);
    if (!res.headersSent) {
      return res.status(500).json({
        error: `Lỗi máy chủ khi chuẩn bị tải tệp MP4: ${err?.message || "Internal error"}`,
        code: "DOWNLOAD_HANDLER_ERROR",
      });
    }
  }
});

// Endpoint: Cancel/Clean up transcoding temp job (kills in-flight FFmpeg process cleanly)
app.delete("/api/transcode/job/:jobId", generalEndpointLimiter, (req, res) => {
  if (!isValidUuid(req.params.jobId)) {
    return res.status(400).json({ error: "Mã tiến trình chuyển mã không hợp lệ.", code: "INVALID_JOB_ID" });
  }
  const deleted = transcodeJobManager.deleteJob(req.params.jobId);
  return res.json({ deleted });
});

// System Status & Health Check for Production-Grade Verification
app.get("/api/system-status", generalEndpointLimiter, async (req, res) => {
  const probe = await probeGeminiHealth(req.query.force === 'true');
  const mediaCapabilities = checkFfmpegCapabilities();
  const freeDiskBytes = checkAvailableDiskBytes(TRANSCODE_TMP_ROOT);
  const storageAvailable = freeDiskBytes !== null && freeDiskBytes >= MIN_FREE_DISK_BYTES;
  const mediaReady =
    mediaCapabilities.ffmpegAvailable &&
    mediaCapabilities.ffprobeAvailable &&
    mediaCapabilities.encoders.h264 &&
    mediaCapabilities.encoders.aac;
  const overallStatus =
    !mediaReady || !storageAvailable
      ? "degraded"
      : probe.geminiStatus === "CONNECTED"
        ? "ok"
        : "degraded";

  res.json({
    status: overallStatus,
    version: "2026.4.3-total-hardened",
    engine: "AI-Video-Review Production Engine",
    geminiStatus: probe.geminiStatus, // CONNECTED | DEGRADED | UNAVAILABLE | QUOTA_EXCEEDED | MISCONFIGURED
    services: probe.services,
    mediaCapabilities,
    storage: {
      available: storageAvailable,
      freeDiskBytes,
      reservedDiskBytes: diskReservationLedger.getTotalReservedBytes(),
      maxTotalReservedBytes: MAX_TOTAL_RESERVED_DISK_BYTES,
      minRequiredBytes: MIN_FREE_DISK_BYTES,
    },
    memoryRssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
    workers: {
      transcode: transcodeJobManager.getStats(),
      binanceVideo: binanceVideoPublishJobManager.getStats(),
      activeUploadSessions: chunkUploadSessions.size + binanceVideoChunkSessions.size,
      activeMultipartUploads,
      maxActiveMultipartUploads: MAX_ACTIVE_MULTIPART_UPLOADS,
      maxUploadSessionsPerType: MAX_CHUNK_UPLOAD_SESSIONS,
      maxGlobalUploadSessions: MAX_TOTAL_UPLOAD_SESSIONS,
    },
    defaultModel: PRIMARY_TEXT_VISION_MODEL,
    ttsModel: PRIMARY_TTS_MODEL,
    latencyMs: probe.latencyMs,
    testedAt: probe.testedAt,
    message: probe.message
  });
});

// Set up server assets and bundle routing based on Node state
async function setupServerRouting() {
  // Never allow unmatched /api/* requests to fall through to SPA index.html (prevents downloading HTML disguised as .mp4)
  app.all("/api/*", (_req, res) => {
    res.status(404).json({ error: "API endpoint không tồn tại hoặc liên kết đã hết hạn.", code: "API_NOT_FOUND" });
  });

  // Always serialize /api/* middleware errors (JSON syntax, payload limits, unexpected errors) as JSON — never HTML
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!req.path.startsWith("/api")) {
      return next(err);
    }
    if (res.headersSent) {
      return next(err);
    }
    const status = err?.status || err?.statusCode || (err?.type === "entity.too.large" ? 413 : 500);
    const message =
      err?.type === "entity.too.large"
        ? "Dữ liệu gửi lên vượt quá giới hạn kích thước cho phép."
        : err?.message || "Lỗi xử lý yêu cầu API trên máy chủ.";
    return res.status(status).json({
      success: false,
      error: message,
      code: err?.code || (status === 413 ? "PAYLOAD_TOO_LARGE" : "API_INTERNAL_ERROR"),
    });
  });

  if (process.env.NODE_ENV !== "production") {
    // Development Environment: Hook up Vite Dev Server Middleware
    // Disable HMR websocket server to avoid port 24678 collisions in AI Studio preview
    const vite = await createViteServer({
      plugins: [
        {
          name: "disable-hmr-client-ws",
          enforce: "post",
          transform(code, id) {
            const normalizedId = id.replace(/\\/g, "/");
            if (normalizedId.includes("/vite/dist/client/client.mjs")) {
              let patched = code;
              const connectTarget = "transport.connect(createHMRHandler(handleMessage));";
              if (patched.includes(connectTarget)) {
                patched = patched.replace(
                  connectTarget,
                  "/* HMR WebSocket disabled in AI Studio middlewareMode */"
                );
              }
              const sendTarget = 'throw new Error("send was called before connect");';
              if (patched.includes(sendTarget)) {
                patched = patched.replace(sendTarget, "return;");
              }
              if (patched !== code) {
                return { code: patched, map: null };
              }
            }
            return null;
          },
        },
      ],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production Assets serving and fallback SPA mapping
    const distPath = path.join(process.cwd(), "dist");
    app.use(
      express.static(distPath, {
        setHeaders(res, filePath) {
          const base = path.basename(filePath);
          if (
            base === "sw.js" ||
            base === "registerSW.js" ||
            base === "manifest.webmanifest" ||
            base === "index.html" ||
            /^workbox-.*\.js$/i.test(base)
          ) {
            res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
            res.setHeader("Pragma", "no-cache");
            res.setHeader("Expires", "0");
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
          if (base === "manifest.webmanifest") {
            res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
          }
        },
      })
    );
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.sendFile(path.join(distPath, "index.html"));
    });
  }
}

// Start listening immediately so port 3000 is open in <10ms for container supervisor
const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`[AI-STUDIO] Server is up and running on http://localhost:${PORT}`);
});

server.on("error", (err: any) => {
  if (err.code === "EADDRINUSE") {
    console.error(`[AI-STUDIO] Port ${PORT} already in use.`);
  } else {
    console.error("[AI-STUDIO] Server error:", err);
  }
});

const gracefulShutdown = () => {
  console.log("[AI-STUDIO] Shutting down gracefully...");
  transcodeJobManager.shutdownAllJobs();
  binanceVideoPublishJobManager.shutdownAllJobs();
  for (const [id, sess] of chunkUploadSessions.entries()) {
    try { fs.rmSync(sess.sessionDir, { recursive: true, force: true }); } catch {}
    diskReservationLedger.release(`tc:${id}`);
  }
  chunkUploadSessions.clear();
  for (const [id, sess] of binanceVideoChunkSessions.entries()) {
    try { fs.rmSync(sess.sessionDir, { recursive: true, force: true }); } catch {}
    diskReservationLedger.release(`bsq:${id}`);
  }
  binanceVideoChunkSessions.clear();

  const forceTimer = setTimeout(() => {
    process.exit(1);
  }, 10000);
  forceTimer.unref?.();

  server.close(() => {
    clearTimeout(forceTimer);
    process.exit(0);
  });
};

process.on("SIGTERM", gracefulShutdown);
process.on("SIGINT", gracefulShutdown);
process.on("unhandledRejection", (reason) => {
  console.error("[AI-STUDIO] Unhandled rejection caught:", reason);
});

setupServerRouting().catch((err) => {
  console.error("[AI-STUDIO] Failed to initialize Vite middleware:", err);
});
