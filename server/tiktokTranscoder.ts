import { spawn, execFileSync, type ChildProcess } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";
import type { ExportQualityTier, TikTokValidationReport, TranscodeJobStatus } from "../src/types";

export const TIKTOK_QUALITY_PRESETS: Record<
  ExportQualityTier,
  { videoBitrate: string; maxrate: string; bufsize: string; bitrateBps: number; audioBitrate: string }
> = {
  standard: {
    videoBitrate: "8M",
    maxrate: "9600k",
    bufsize: "16M",
    bitrateBps: 8_000_000,
    audioBitrate: "128k",
  },
  high: {
    videoBitrate: "10M",
    maxrate: "12M",
    bufsize: "20M",
    bitrateBps: 10_000_000,
    audioBitrate: "160k",
  },
  premium: {
    videoBitrate: "12M",
    maxrate: "14400k",
    bufsize: "24M",
    bitrateBps: 12_000_000,
    audioBitrate: "192k",
  },
};

export const TRANSCODE_TMP_ROOT = path.join(os.tmpdir(), "ai-video-review-transcode");
const JOB_TTL_MS = 30 * 60 * 1000; // 30 minutes retention for downloadable MP4s
const TRANSCODE_TIMEOUT_MS = 7 * 60 * 1000; // 7 minutes max per job

export function normalizeQualityTier(input?: string): ExportQualityTier {
  if (input === "standard") return "standard";
  if (input === "premium" || input === "master") return "premium";
  return "high";
}

export type ExportSpeedMode = "turbo" | "balanced";

export function normalizeExportSpeedMode(input?: string): ExportSpeedMode {
  return input === "balanced" ? "balanced" : "turbo";
}

export function resolveFfmpegPresetForSpeedMode(speedMode?: string): "ultrafast" | "superfast" {
  return normalizeExportSpeedMode(speedMode) === "balanced" ? "superfast" : "ultrafast";
}

export function getFfmpegBinary(): string {
  return process.env.FFMPEG_PATH || "ffmpeg";
}

export function getFfprobeBinary(): string {
  return process.env.FFPROBE_PATH || "ffprobe";
}

let cachedCapabilities: {
  ffmpegAvailable: boolean;
  ffprobeAvailable: boolean;
  ffmpegVersion?: string;
  encoders: { h264: boolean; aac: boolean };
} | null = null;

export function checkFfmpegCapabilities(): {
  ffmpegAvailable: boolean;
  ffprobeAvailable: boolean;
  ffmpegVersion?: string;
  encoders: { h264: boolean; aac: boolean };
} {
  if (
    cachedCapabilities &&
    cachedCapabilities.ffmpegAvailable &&
    cachedCapabilities.ffprobeAvailable &&
    cachedCapabilities.encoders.h264 &&
    cachedCapabilities.encoders.aac
  ) {
    return cachedCapabilities;
  }

  let ffmpegAvailable = false;
  let ffprobeAvailable = false;
  let ffmpegVersion: string | undefined;
  let h264 = false;
  let aac = false;

  try {
    const out = execFileSync(getFfmpegBinary(), ["-version"], { encoding: "utf8", timeout: 4000 });
    ffmpegAvailable = true;
    ffmpegVersion = out.split("\n")[0]?.trim();
    const enc = execFileSync(getFfmpegBinary(), ["-encoders"], { encoding: "utf8", timeout: 4000 });
    h264 = /\blibx264\b/.test(enc);
    aac = /\baac\b/.test(enc);
  } catch {
    ffmpegAvailable = false;
  }

  try {
    execFileSync(getFfprobeBinary(), ["-version"], { encoding: "utf8", timeout: 4000 });
    ffprobeAvailable = true;
  } catch {
    ffprobeAvailable = false;
  }

  const result = {
    ffmpegAvailable,
    ffprobeAvailable,
    ffmpegVersion,
    encoders: { h264, aac },
  };
  if (ffmpegAvailable && ffprobeAvailable && h264 && aac) {
    cachedCapabilities = result;
  }
  return result;
}

/**
 * Inspect top-level ISO BMFF / MP4 boxes on disk without reading the whole file into memory.
 * Verifies presence of 'ftyp', 'moov', 'mdat' and confirms 'moov' precedes 'mdat' (+faststart).
 */
export function verifyMp4FastStart(filePath: string): {
  isMp4Header: boolean;
  hasMoov: boolean;
  hasMdat: boolean;
  fastStart: boolean;
  boxOrder: string[];
} {
  const fd = fs.openSync(filePath, "r");
  const headerBuf = Buffer.alloc(16);
  const boxOrder: string[] = [];
  let isMp4Header = false;
  let moovIndex = -1;
  let mdatIndex = -1;

  try {
    const stat = fs.fstatSync(fd);
    const totalSize = stat.size;
    let offset = 0;

    while (offset + 8 <= totalSize && boxOrder.length < 64) {
      const bytesRead = fs.readSync(fd, headerBuf, 0, 16, offset);
      if (bytesRead < 8) break;

      const size32 = headerBuf.readUInt32BE(0);
      const boxType = headerBuf.slice(4, 8).toString("ascii");

      let boxSize = size32;
      if (size32 === 1) {
        if (bytesRead < 16) break;
        const hi = headerBuf.readUInt32BE(8);
        const lo = headerBuf.readUInt32BE(12);
        boxSize = hi * 4294967296 + lo;
      } else if (size32 === 0) {
        boxSize = totalSize - offset;
      }

      if (boxSize < 8) break;

      if (boxOrder.length === 0 && boxType === "ftyp") {
        isMp4Header = true;
      }

      boxOrder.push(boxType);
      if (boxType === "moov" && moovIndex === -1) moovIndex = boxOrder.length - 1;
      if (boxType === "mdat" && mdatIndex === -1) mdatIndex = boxOrder.length - 1;

      offset += boxSize;
    }
  } finally {
    fs.closeSync(fd);
  }

  const hasMoov = moovIndex !== -1;
  const hasMdat = mdatIndex !== -1;
  const fastStart = isMp4Header && hasMoov && (!hasMdat || moovIndex < mdatIndex);

  return { isMp4Header, hasMoov, hasMdat, fastStart, boxOrder };
}

export interface FfprobeResult {
  format: {
    filename?: string;
    format_name?: string;
    duration?: string;
    size?: string;
    bit_rate?: string;
  };
  streams: Array<{
    index: number;
    codec_type?: string;
    codec_name?: string;
    profile?: string;
    pix_fmt?: string;
    width?: number;
    height?: number;
    r_frame_rate?: string;
    avg_frame_rate?: string;
    sample_rate?: string;
    channels?: number;
    duration?: string;
    start_time?: string;
    bit_rate?: string;
  }>;
}

export function probeMediaFile(filePath: string): Promise<FfprobeResult> {
  return new Promise((resolve, reject) => {
    const args = [
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      filePath,
    ];
    const proc = spawn(getFfprobeBinary(), args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";

    const timer = setTimeout(() => {
      proc.kill("SIGKILL");
      reject(new Error("FFprobe timeout"));
    }, 30000);

    proc.stdout.on("data", (d) => {
      if (stdout.length < 2 * 1024 * 1024) stdout += d.toString();
    });
    proc.stderr.on("data", (d) => {
      stderr += d.toString();
      if (stderr.length > 65536) stderr = stderr.slice(-65536);
    });
    proc.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    proc.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        return reject(new Error(`FFprobe exited with code ${code}: ${stderr.trim()}`));
      }
      try {
        resolve(JSON.parse(stdout) as FfprobeResult);
      } catch (e: any) {
        reject(new Error(`Invalid FFprobe JSON: ${e.message}`));
      }
    });
  });
}

function parseFrameRate(rateStr?: string): number {
  if (!rateStr) return 0;
  const parts = rateStr.split("/");
  if (parts.length === 2) {
    const num = parseFloat(parts[0]);
    const den = parseFloat(parts[1]);
    if (den > 0 && isFinite(num)) return Number((num / den).toFixed(2));
  }
  const n = parseFloat(rateStr);
  return isFinite(n) ? Number(n.toFixed(2)) : 0;
}

/**
 * Inspect video packet timestamps via FFprobe (demux-only, zero frame decode)
 * to recover true video duration on headerless browser MediaRecorder WebMs.
 */
export function probeVideoStreamTrueDurationSec(filePath: string): Promise<number> {
  return new Promise((resolve) => {
    const args = [
      "-v",
      "quiet",
      "-select_streams",
      "v:0",
      "-show_entries",
      "packet=pts_time,duration_time",
      "-of",
      "csv=p=0",
      filePath,
    ];
    const proc = spawn(getFfprobeBinary(), args, { stdio: ["ignore", "pipe", "ignore"] });
    let firstPts: number | null = null;
    let lastPts: number | null = null;
    let lastDur = 0;
    let partialLine = "";

    const timer = setTimeout(() => {
      proc.kill("SIGKILL");
      resolve(0);
    }, 15000);

    const processLine = (line: string) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      const [ptsStr, durStr] = trimmed.split(",");
      const pts = parseFloat(ptsStr);
      const dur = parseFloat(durStr);
      if (isFinite(pts)) {
        if (firstPts === null) firstPts = pts;
        if (lastPts === null || pts >= lastPts) {
          lastPts = pts;
          lastDur = isFinite(dur) && dur > 0 ? dur : 1 / 30;
        }
      }
    };

    proc.stdout.on("data", (chunk: Buffer) => {
      partialLine += chunk.toString("utf8");
      const lines = partialLine.split(/\r?\n/);
      partialLine = lines.pop() ?? "";
      for (const line of lines) {
        processLine(line);
      }
    });

    proc.on("error", () => {
      clearTimeout(timer);
      resolve(0);
    });

    proc.on("close", () => {
      clearTimeout(timer);
      if (partialLine) processLine(partialLine);
      if (firstPts !== null && lastPts !== null && lastPts >= firstPts) {
        const span = lastPts - firstPts + (lastDur > 0 ? lastDur : 1 / 30);
        resolve(span > 0.2 ? Number(span.toFixed(3)) : 0);
      } else {
        resolve(0);
      }
    });
  });
}

function repairMp4AudioVideoSync(
  mp4Path: string,
  targetDurationSec: number,
  audioBitrate: string,
  onProcessSpawn?: (proc: ChildProcess | null) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tmpFixedPath = `${mp4Path}.syncfix.mp4`;
    const args = [
      "-y",
      "-threads",
      "0",
      "-i",
      mp4Path,
      "-map",
      "0:v:0",
      "-map",
      "0:a:0?",
      "-c:v",
      "copy",
      "-af",
      "asetpts=PTS-STARTPTS,aresample=async=1:first_pts=0,apad",
      "-c:a",
      "aac",
      "-profile:a",
      "aac_low",
      "-b:a",
      audioBitrate,
      "-ar",
      "48000",
      "-ac",
      "2",
      "-t",
      targetDurationSec.toFixed(3),
      "-avoid_negative_ts",
      "make_zero",
      "-f",
      "mp4",
      "-brand",
      "mp42",
      "-movflags",
      "+faststart",
      tmpFixedPath,
    ];
    const proc = spawn(getFfmpegBinary(), args, { stdio: ["ignore", "ignore", "pipe"] });
    onProcessSpawn?.(proc);
    let stderr = "";
    const timer = setTimeout(() => {
      proc.kill("SIGKILL");
      reject(new Error("Audio-video sync repair timeout"));
    }, 30000);
    proc.stderr.on("data", (d: Buffer) => {
      stderr += d.toString("utf8");
      if (stderr.length > 4096) stderr = stderr.slice(-4096);
    });
    proc.on("error", (err) => {
      clearTimeout(timer);
      onProcessSpawn?.(null);
      reject(err);
    });
    proc.on("close", (code) => {
      clearTimeout(timer);
      onProcessSpawn?.(null);
      if (code === 0 && fs.existsSync(tmpFixedPath) && fs.statSync(tmpFixedPath).size > 1024) {
        try {
          fs.renameSync(tmpFixedPath, mp4Path);
          resolve();
        } catch (moveErr) {
          reject(moveErr);
        }
      } else {
        try {
          if (fs.existsSync(tmpFixedPath)) fs.unlinkSync(tmpFixedPath);
        } catch {}
        reject(new Error(`Sync repair exited with code ${code}: ${stderr.slice(-300)}`));
      }
    });
  });
}

/**
 * Full bitstream decode verification using FFmpeg null muxer.
 * Ensures every video frame and audio packet actually decodes cleanly without corruption.
 */
export function verifyFullDecodeIntegrity(filePath: string): Promise<{ passed: boolean; errorOutput: string }> {
  return new Promise((resolve) => {
    const args = ["-v", "error", "-threads", "0", "-i", filePath, "-f", "null", "-"];
    const proc = spawn(getFfmpegBinary(), args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";

    const timer = setTimeout(() => {
      proc.kill("SIGKILL");
      resolve({ passed: false, errorOutput: "Full decode verification timeout" });
    }, 120000);

    proc.stderr.on("data", (d) => {
      stderr += d.toString();
      if (stderr.length > 65536) stderr = stderr.slice(-65536);
    });
    proc.on("error", (err) => {
      clearTimeout(timer);
      resolve({ passed: false, errorOutput: err.message });
    });
    proc.on("close", (code) => {
      clearTimeout(timer);
      const trimmedErr = stderr.trim();
      const passed = code === 0 && trimmedErr.length === 0;
      resolve({ passed, errorOutput: trimmedErr });
    });
  });
}

/**
 * Comprehensive TikTok MP4 Validation combining FFprobe metadata checks,
 * binary MP4 moov-before-mdat faststart check, A/V sync delta check, and full decode verification.
 */
export async function validateTikTokMp4(
  filePath: string,
  options: { requireExact1080x1920?: boolean; requireFastStart?: boolean } = {}
): Promise<TikTokValidationReport> {
  const { requireExact1080x1920 = true, requireFastStart = true } = options;
  const errors: string[] = [];

  if (!fs.existsSync(filePath)) {
    return {
      valid: false,
      container: "",
      videoCodec: "",
      audioCodec: null,
      hasAudio: false,
      pixelFormat: "",
      width: 0,
      height: 0,
      fps: 0,
      durationSec: 0,
      bitrateBps: 0,
      fileSizeBytes: 0,
      fastStart: false,
      audioVideoSyncDeltaSec: null,
      decodeIntegrityPassed: false,
      errors: ["Output file does not exist"],
    };
  }

  const stat = fs.statSync(filePath);
  const fileSizeBytes = stat.size;
  if (fileSizeBytes < 1024) {
    errors.push(`File size too small (${fileSizeBytes} bytes)`);
  }

  // Run FFprobe metadata inspection and full bitstream decode verification in parallel on multi-core CPUs
  const [probe, decodeCheck] = await Promise.all([
    probeMediaFile(filePath),
    verifyFullDecodeIntegrity(filePath),
  ]);
  const formatName = probe.format?.format_name || "";
  const containerValid = formatName.split(",").some((f) => f.trim() === "mp4");
  if (!containerValid) {
    errors.push(`Invalid container format '${formatName}' (expected mp4)`);
  }

  const videoStream = probe.streams.find((s) => s.codec_type === "video");
  const audioStream = probe.streams.find((s) => s.codec_type === "audio");

  const videoCodec = videoStream?.codec_name || "";
  const pixelFormat = videoStream?.pix_fmt || "";
  const width = videoStream?.width || 0;
  const height = videoStream?.height || 0;
  const fps = parseFrameRate(videoStream?.avg_frame_rate || videoStream?.r_frame_rate);
  const durationSec = Number(parseFloat(probe.format?.duration || videoStream?.duration || "0").toFixed(3));
  const bitrateBps = parseInt(probe.format?.bit_rate || videoStream?.bit_rate || "0", 10) || 0;

  if (!videoStream) {
    errors.push("Missing video stream");
  } else {
    if (videoCodec !== "h264") errors.push(`Video codec '${videoCodec}' is not H.264/AVC`);
    if (pixelFormat !== "yuv420p") errors.push(`Pixel format '${pixelFormat}' is not yuv420p`);
    if (requireExact1080x1920 && (width !== 1080 || height !== 1920)) {
      errors.push(`Resolution ${width}x${height} is not 1080x1920`);
    } else if (width <= 0 || height <= 0 || width % 2 !== 0 || height % 2 !== 0) {
      errors.push(`Invalid or non-even dimensions ${width}x${height}`);
    }
    if (fps < 29 || fps > 31) {
      errors.push(`Frame rate ${fps} FPS is not ~30 FPS CFR`);
    }
  }

  if (!isFinite(durationSec) || durationSec <= 0) {
    errors.push(`Invalid duration ${durationSec}s`);
  }
  if (bitrateBps <= 0) {
    errors.push(`Invalid bitrate ${bitrateBps}`);
  }

  const hasAudio = !!audioStream;
  const audioCodec = audioStream?.codec_name || null;
  let audioVideoSyncDeltaSec: number | null = null;

  if (audioStream) {
    if (audioCodec !== "aac") {
      errors.push(`Audio codec '${audioCodec}' is not AAC`);
    }
    const sampleRate = parseInt(audioStream.sample_rate || "0", 10);
    if (sampleRate !== 48000) {
      errors.push(`Audio sample rate ${sampleRate}Hz is not 48000Hz`);
    }
    const vStart = parseFloat(videoStream?.start_time || "0") || 0;
    const aStart = parseFloat(audioStream.start_time || "0") || 0;
    const vDur = parseFloat(videoStream?.duration || String(durationSec)) || durationSec;
    const aDur = parseFloat(audioStream.duration || String(durationSec)) || durationSec;
    audioVideoSyncDeltaSec = Number(Math.max(Math.abs(vStart - aStart), Math.abs(vDur - aDur)).toFixed(3));
    if (audioVideoSyncDeltaSec > 0.75) {
      errors.push(`Audio-video duration/start sync drift too high (${audioVideoSyncDeltaSec}s)`);
    }
  }

  const boxCheck = verifyMp4FastStart(filePath);
  if (!boxCheck.isMp4Header) {
    errors.push(`Missing ISO MP4 ftyp file header (boxes: ${boxCheck.boxOrder.join(",")})`);
  }
  if (requireFastStart && !boxCheck.fastStart) {
    errors.push(`MP4 moov atom is not placed before mdat (faststart missing; boxes: ${boxCheck.boxOrder.join(",")})`);
  }

  if (!decodeCheck.passed) {
    errors.push(`Full video/audio decode verification failed: ${decodeCheck.errorOutput || "non-zero exit"}`);
  }

  return {
    valid: errors.length === 0,
    container: formatName,
    videoCodec,
    audioCodec,
    hasAudio,
    pixelFormat,
    width,
    height,
    fps,
    durationSec,
    bitrateBps,
    fileSizeBytes,
    fastStart: boxCheck.fastStart,
    audioVideoSyncDeltaSec,
    decodeIntegrityPassed: decodeCheck.passed,
    errors,
  };
}

export const TIKTOK_BROADCAST_AUDIO_FILTER =
  "asetpts=PTS-STARTPTS,aresample=async=1:first_pts=0,highpass=f=75,acompressor=threshold=-18dB:ratio=2.5:attack=15:release=120:makeup=2,loudnorm=I=-14:TP=-1.5:LRA=7,aresample=async=1:first_pts=0";

export function isInputEligibleForFastRemux(
  inputProbe: FfprobeResult,
  trueVideoDurationSec: number,
  qualityTier?: ExportQualityTier
): boolean {
  if (!isFinite(trueVideoDurationSec) || trueVideoDurationSec <= 0.3) return false;
  const vStream = inputProbe.streams.find((s) => s.codec_type === "video");
  if (!vStream) return false;
  if (vStream.codec_name !== "h264" || vStream.pix_fmt !== "yuv420p") return false;
  if (vStream.width !== 1080 || vStream.height !== 1920) return false;
  if (vStream.profile && !/high|main|baseline/i.test(vStream.profile)) return false;

  const avgFps = parseFrameRate(vStream.avg_frame_rate || vStream.r_frame_rate);
  const rawFps = parseFrameRate(vStream.r_frame_rate || vStream.avg_frame_rate);
  if (avgFps < 29 || avgFps > 31) return false;
  if (rawFps > 0 && Math.abs(avgFps - rawFps) > 1.25) return false;

  // Enforce bitrate budget: never stream-copy an oversized bitrate above the target tier ceiling
  const tierCfg = qualityTier ? TIKTOK_QUALITY_PRESETS[qualityTier] : TIKTOK_QUALITY_PRESETS.high;
  const maxAllowedBitrateBps = Math.round(tierCfg.bitrateBps * 1.25);
  const vBitrateBps =
    parseInt(vStream.bit_rate || "0", 10) ||
    parseInt(inputProbe.format?.bit_rate || "0", 10);
  if (vBitrateBps > maxAllowedBitrateBps) return false;

  return true;
}

export function buildTikTokFfmpegArgs(params: {
  inputPath: string;
  outputPath: string;
  qualityTier: ExportQualityTier;
  hasAudio: boolean;
  presetOverride?: string;
  inputWidth?: number;
  inputHeight?: number;
  inputPixFmt?: string;
  isFastRemuxEligible?: boolean;
  simpleAudioFilter?: boolean;
  targetDurationSec?: number;
}): string[] {
  const {
    inputPath,
    outputPath,
    qualityTier,
    hasAudio,
    presetOverride,
    inputWidth,
    inputHeight,
    inputPixFmt,
    isFastRemuxEligible = false,
    targetDurationSec,
  } = params;
  const presetCfg = TIKTOK_QUALITY_PRESETS[qualityTier] || TIKTOK_QUALITY_PRESETS.high;
  // Default to superfast (~1.7x faster than veryfast, ~4x faster than medium) while preserving exact H.264 High profile, 30fps CFR, VBV bitrate & faststart
  const x264Preset = presetOverride || process.env.TIKTOK_FFMPEG_PRESET || "superfast";

  // Skip redundant scaling/padding when source canvas already matches exact 1080x1920 portrait
  const alreadyExact1080x1920 = inputWidth === 1080 && inputHeight === 1920;
  const vf = alreadyExact1080x1920
    ? inputPixFmt === "yuv420p"
      ? "setpts=PTS-STARTPTS,setsar=1"
      : "setpts=PTS-STARTPTS,setsar=1,format=yuv420p"
    : "setpts=PTS-STARTPTS,scale=1080:1920:force_original_aspect_ratio=decrease:flags=bicubic," +
      "pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black," +
      "setsar=1,format=yuv420p";

  const hasBoundedDuration =
    typeof targetDurationSec === "number" && isFinite(targetDurationSec) && targetDurationSec > 0.25;

  const baseAf = params.simpleAudioFilter
    ? "asetpts=PTS-STARTPTS,aresample=async=1:first_pts=0"
    : TIKTOK_BROADCAST_AUDIO_FILTER;
  const effectiveAf = hasBoundedDuration ? `${baseAf},apad` : baseAf;

  const args: string[] = [
    "-y",
    "-threads",
    "0",
    "-fflags",
    "+genpts",
    "-i",
    inputPath,
    "-map",
    "0:v:0",
    "-map",
    "0:a:0?",
  ];

  if (isFastRemuxEligible) {
    // True zero-reencode H.264 stream copy when source is already 1080x1920 yuv420p @ 30fps CFR
    args.push("-c:v", "copy");
  } else {
    args.push(
      "-vf",
      vf,
      "-c:v",
      "libx264",
      "-preset",
      x264Preset,
      "-profile:v",
      "high",
      "-level:v",
      "4.1",
      "-pix_fmt",
      "yuv420p",
      "-vsync",
      "cfr",
      "-r",
      "30",
      "-b:v",
      presetCfg.videoBitrate,
      "-maxrate",
      presetCfg.maxrate,
      "-bufsize",
      presetCfg.bufsize,
      "-g",
      "60",
      "-keyint_min",
      "60",
      "-sc_threshold",
      "0"
    );
  }

  if (hasAudio) {
    args.push(
      "-af",
      effectiveAf,
      "-c:a",
      "aac",
      "-profile:a",
      "aac_low",
      "-b:a",
      presetCfg.audioBitrate,
      "-ar",
      "48000",
      "-ac",
      "2"
    );
  } else {
    args.push("-an");
  }

  if (hasAudio && hasBoundedDuration) {
    args.push("-t", targetDurationSec!.toFixed(3));
  } else if (hasAudio) {
    args.push("-shortest");
  }

  args.push(
    "-avoid_negative_ts",
    "make_zero",
    "-max_muxing_queue_size",
    "2048",
    "-f",
    "mp4",
    "-brand",
    "mp42",
    "-movflags",
    "+faststart",
    "-progress",
    "pipe:1",
    "-nostats",
    outputPath
  );

  return args;
}

function parseFfmpegTimeToSec(timeStr: string): number {
  const m = /^(\d+):(\d{2}):(\d{2}(?:\.\d+)?)$/.exec(timeStr.trim());
  if (!m) return 0;
  return parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + parseFloat(m[3]);
}

function runFfmpegTranscodeProcess(
  args: string[],
  expectedDurationSec: number,
  onProgress: (pct: number, detail?: string) => void,
  timeoutMs: number,
  onProcessSpawn?: (proc: ChildProcess) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(getFfmpegBinary(), args, { stdio: ["ignore", "pipe", "pipe"] });
    onProcessSpawn?.(proc);
    let stderr = "";
    let stdoutLineBuf = "";
    let timedOut = false;
    let lastReportedPct = 0;

    const emitPct = (candidatePct: number, detail?: string) => {
      const clamped = Math.min(99, Math.max(1, candidatePct));
      if (clamped > lastReportedPct || detail) {
        lastReportedPct = Math.max(lastReportedPct, clamped);
        onProgress(lastReportedPct, detail);
      }
    };

    const timer = setTimeout(() => {
      timedOut = true;
      proc.kill("SIGKILL");
      reject(new Error(`FFmpeg transcoding exceeded timeout (${Math.round(timeoutMs / 1000)}s)`));
    }, timeoutMs);

    proc.stdout.on("data", (chunk: Buffer) => {
      stdoutLineBuf += chunk.toString("utf8");
      const lines = stdoutLineBuf.split(/\r?\n/);
      stdoutLineBuf = lines.pop() ?? "";
      for (const line of lines) {
        if (line.startsWith("out_time_us=")) {
          const us = parseInt(line.slice("out_time_us=".length).trim(), 10);
          if (!isNaN(us) && us > 0 && expectedDurationSec > 0) {
            const elapsedSec = us / 1_000_000;
            emitPct(Math.round((elapsedSec / expectedDurationSec) * 100));
          }
        } else if (line.startsWith("out_time=")) {
          const sec = parseFfmpegTimeToSec(line.slice("out_time=".length));
          if (sec > 0 && expectedDurationSec > 0) {
            emitPct(Math.round((sec / expectedDurationSec) * 100));
          }
        } else if (line.trim() === "progress=end") {
          emitPct(99);
        }
      }
    });

    proc.stderr.on("data", (d: Buffer) => {
      const text = d.toString("utf8");
      stderr += text;
      if (stderr.length > 8192) stderr = stderr.slice(-8192);
      if (text.includes("moving the moov atom")) {
        emitPct(99, "moving_moov");
      } else {
        const timeMatch = /time=(\d+:\d{2}:\d{2}(?:\.\d+)?)/.exec(text);
        if (timeMatch && expectedDurationSec > 0) {
          const sec = parseFfmpegTimeToSec(timeMatch[1]);
          if (sec > 0) {
            emitPct(Math.round((sec / expectedDurationSec) * 100));
          }
        }
      }
    });

    proc.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });

    proc.on("close", (code) => {
      clearTimeout(timer);
      if (timedOut) return;
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`FFmpeg failed with exit code ${code}: ${stderr.slice(-500).trim()}`));
      }
    });
  });
}

export async function transcodeAndValidateToTikTokMp4(params: {
  inputPath: string;
  outputPath: string;
  qualityTier: ExportQualityTier;
  presetOverride?: string;
  expectedDurationSec?: number;
  onProgress?: (pct: number, stageLabel: string) => void;
  onProcessSpawn?: (proc: ChildProcess | null) => void;
  isCancelled?: () => boolean;
  timeoutMs?: number;
}): Promise<TikTokValidationReport> {
  const {
    inputPath,
    outputPath,
    qualityTier,
    presetOverride,
    expectedDurationSec: callerDurationSec,
    onProgress,
    onProcessSpawn,
    isCancelled,
    timeoutMs = TRANSCODE_TIMEOUT_MS,
  } = params;

  onProgress?.(5, "Đang kiểm tra luồng video/âm thanh nguồn bằng FFprobe...");
  const inputProbe = await probeMediaFile(inputPath);
  const videoStream = inputProbe.streams.find((s) => s.codec_type === "video");
  const audioStream = inputProbe.streams.find((s) => s.codec_type === "audio");

  if (!videoStream) {
    throw new Error("Tệp đầu vào không chứa luồng hình ảnh (video stream) hợp lệ.");
  }

  const streamDurNum = parseFloat(videoStream.duration || "0");
  const formatDurNum = parseFloat(inputProbe.format?.duration || "0");
  const isWebmOrMkv = /webm|matroska/i.test(inputProbe.format?.format_name || "");
  let trueVideoDurationSec =
    isFinite(streamDurNum) && streamDurNum > 0.3
      ? streamDurNum
      : !isWebmOrMkv && isFinite(formatDurNum) && formatDurNum > 0.3
        ? formatDurNum
        : 0;

  if (trueVideoDurationSec <= 0.3) {
    trueVideoDurationSec = await probeVideoStreamTrueDurationSec(inputPath);
  }
  if (trueVideoDurationSec <= 0.3 && isFinite(formatDurNum) && formatDurNum > 0.3) {
    trueVideoDurationSec = formatDurNum;
  }

  const saneCaller = callerDurationSec && isFinite(callerDurationSec) && callerDurationSec > 0.5 ? callerDurationSec : 0;
  const expectedDurationSec =
    trueVideoDurationSec > 0.3
      ? trueVideoDurationSec
      : saneCaller || 15;
  const hasAudio = !!audioStream;

  const fastRemuxEligible = isInputEligibleForFastRemux(inputProbe, trueVideoDurationSec, qualityTier);
  const args = buildTikTokFfmpegArgs({
    inputPath,
    outputPath,
    qualityTier,
    hasAudio,
    presetOverride,
    inputWidth: videoStream.width,
    inputHeight: videoStream.height,
    inputPixFmt: videoStream.pix_fmt,
    isFastRemuxEligible: fastRemuxEligible,
    targetDurationSec: trueVideoDurationSec > 0.3 ? trueVideoDurationSec : undefined,
  });

  const usedPreset = fastRemuxEligible
    ? "copy(fast-remux)"
    : (presetOverride || process.env.TIKTOK_FFMPEG_PRESET || "superfast");
  const transcodeStartMs = Date.now();
  onProgress?.(
    10,
    fastRemuxEligible
      ? `Đang đóng gói siêu tốc H.264 (Zero-Reencode) + ${hasAudio ? "AAC-LC (-14 LUFS)" : "Faststart"}...`
      : `Đang chuyển mã tăng tốc H.264 (${usedPreset}) + ${hasAudio ? "AAC-LC 48kHz (-14 LUFS)" : "No Audio"}...`
  );

  let usedFullEncodeFallback = false;
  const runFullEncodeFallback = async () => {
    usedFullEncodeFallback = true;
    const retryArgs = buildTikTokFfmpegArgs({
      inputPath,
      outputPath,
      qualityTier,
      hasAudio,
      presetOverride: presetOverride || "ultrafast",
      inputWidth: videoStream.width,
      inputHeight: videoStream.height,
      inputPixFmt: videoStream.pix_fmt,
      isFastRemuxEligible: false,
      simpleAudioFilter: !fastRemuxEligible,
      targetDurationSec: trueVideoDurationSec > 0.3 ? trueVideoDurationSec : undefined,
    });
    await runFfmpegTranscodeProcess(
      retryArgs,
      expectedDurationSec,
      (ffmpegPct, detail) => {
        if (detail === "moving_moov") {
          onProgress?.(89, "Đang tối ưu cấu trúc MP4 faststart (moov đầu tệp)...");
          return;
        }
        const mapped = 10 + Math.round((ffmpegPct / 100) * 78);
        onProgress?.(mapped, `Đang chuyển mã H.264 siêu tốc (${ffmpegPct}%)...`);
      },
      timeoutMs,
      (proc) => onProcessSpawn?.(proc)
    );
    onProcessSpawn?.(null);
  };

  try {
    if (isCancelled?.()) {
      throw new Error("JOB_CANCELLED");
    }
    await runFfmpegTranscodeProcess(
      args,
      expectedDurationSec,
      (ffmpegPct, detail) => {
        if (detail === "moving_moov") {
          onProgress?.(89, "Đang tối ưu cấu trúc MP4 faststart (moov đầu tệp)...");
          return;
        }
        // Map 0..100% FFmpeg progress to 10..88% pipeline progress
        const mapped = 10 + Math.round((ffmpegPct / 100) * 78);
        onProgress?.(
          mapped,
          fastRemuxEligible
            ? `Đang đóng gói trực tiếp H.264 faststart (${ffmpegPct}%)...`
            : `Đang chuyển mã H.264 / yuv420p (${ffmpegPct}%)...`
        );
      },
      timeoutMs,
      (proc) => onProcessSpawn?.(proc)
    );
    onProcessSpawn?.(null);
  } catch (firstErr: any) {
    onProcessSpawn?.(null);
    if (isCancelled?.()) {
      throw new Error("JOB_CANCELLED");
    }
    console.warn("[TIKTOK-TRANSCODE-RETRY] Lần 1 gặp sự cố, thử lại với preset ultrafast:", firstErr.message);
    await runFullEncodeFallback();
  }

  if (isCancelled?.()) {
    throw new Error("JOB_CANCELLED");
  }

  const validateStartMs = Date.now();
  onProgress?.(93, "Đang kiểm định song song FFprobe & giải mã toàn tệp MP4...");
  let validation = await validateTikTokMp4(outputPath, {
    requireExact1080x1920: true,
    requireFastStart: true,
  });

  // If browser-native H.264 stream-copy failed CFR/faststart checks (e.g. VFR capture), auto-encode via libx264 cleanly
  if (!validation.valid && fastRemuxEligible && !usedFullEncodeFallback) {
    if (isCancelled?.()) {
      throw new Error("JOB_CANCELLED");
    }
    console.warn(`[TIKTOK-FASTREMUX-FALLBACK] Remux chưa đạt chuẩn (${validation.errors.join("; ")}) -> chuyển mã H.264 chuẩn 30fps CFR...`);
    onProgress?.(55, "Đang chuẩn hóa khung hình H.264 30fps CFR...");
    await runFullEncodeFallback();
    validation = await validateTikTokMp4(outputPath, {
      requireExact1080x1920: true,
      requireFastStart: true,
    });
  }

  // Auto-repair A/V sync drift via lossless video stream-copy + exact audio pad/trim if drift still exceeds 0.75s
  if (
    !validation.valid &&
    validation.hasAudio &&
    validation.audioVideoSyncDeltaSec !== null &&
    validation.audioVideoSyncDeltaSec > 0.75
  ) {
    console.warn(
      `[TIKTOK-SYNC-REPAIR] Phát hiện lệch thời lượng/nhịp A/V ${validation.audioVideoSyncDeltaSec}s -> tự động cân bằng không suy hao video...`
    );
    onProgress?.(96, "Đang tự động cân chỉnh đồng bộ âm thanh – hình ảnh...");
    const postProbe = await probeMediaFile(outputPath);
    const outVStream = postProbe.streams.find((s) => s.codec_type === "video");
    const exactOutVDur = parseFloat(outVStream?.duration || String(validation.durationSec) || "0");
    if (isFinite(exactOutVDur) && exactOutVDur > 0.3) {
      const presetCfg = TIKTOK_QUALITY_PRESETS[qualityTier] || TIKTOK_QUALITY_PRESETS.high;
      await repairMp4AudioVideoSync(outputPath, exactOutVDur, presetCfg.audioBitrate, onProcessSpawn);
      if (isCancelled?.()) {
        throw new Error("JOB_CANCELLED");
      }
      validation = await validateTikTokMp4(outputPath, {
        requireExact1080x1920: true,
        requireFastStart: true,
      });
    }
  }

  const transcodeElapsedMs = Date.now() - transcodeStartMs - (Date.now() - validateStartMs);
  const validateElapsedMs = Date.now() - validateStartMs;

  if (!validation.valid) {
    throw new Error(`Video sau chuyển mã không đạt chuẩn TikTok: ${validation.errors.join("; ")}`);
  }

  console.info(
    `[TIKTOK-TRANSCODE] Hoàn tất trong ${transcodeElapsedMs}ms + kiểm định ${validateElapsedMs}ms (input=${videoStream.width}x${videoStream.height}, preset=${usedFullEncodeFallback ? "ultrafast(fallback)" : usedPreset}, tier=${qualityTier}, avDelta=${validation.audioVideoSyncDeltaSec ?? 0}s)`
  );
  onProgress?.(100, "Video MP4 H.264/AAC chuẩn TikTok đã sẵn sàng tải xuống!");
  return validation;
}

interface InternalJob extends TranscodeJobStatus {
  jobDir: string;
  inputPath: string;
  outputPath: string;
  inputSizeBytes: number;
  expectedDurationSec?: number;
  presetOverride?: string;
}

export interface TranscodeQueueOptions {
  maxConcurrentWorkers?: number;
  maxQueuedJobs?: number;
  maxQueuedInputBytes?: number;
  maxQueueWaitMs?: number;
  runner?: (params: Parameters<typeof transcodeAndValidateToTikTokMp4>[0]) => Promise<TikTokValidationReport>;
  onJobOutputReady?: (jobId: string, outputBytes: number) => void;
  onJobCleanup?: (jobId: string) => void;
}

export class TranscodeJobManager {
  private jobs = new Map<string, InternalJob>();
  private listeners = new Map<string, Set<() => void>>();
  private activeProcesses = new Map<string, ChildProcess>();
  private cancelledJobs = new Set<string>();
  private startedJobs = new Set<string>();
  private pendingQueue: string[] = [];
  private activeWorkers = 0;
  private shuttingDown = false;
  private readonly maxConcurrentWorkers: number;
  private readonly maxQueuedJobs: number;
  private readonly maxQueuedInputBytes: number;
  private readonly maxQueueWaitMs: number;
  private readonly runner: (params: Parameters<typeof transcodeAndValidateToTikTokMp4>[0]) => Promise<TikTokValidationReport>;
  private readonly onJobOutputReady?: (jobId: string, outputBytes: number) => void;
  private readonly onJobCleanup?: (jobId: string) => void;
  private cleanupTimer: NodeJS.Timeout | null = null;
  private lastOrphanSweepAt = 0;

  constructor(options: TranscodeQueueOptions = {}) {
    const parsedMaxWorkers = parseInt(String(process.env.MAX_CONCURRENT_TRANSCODES || "2"), 10);
    this.maxConcurrentWorkers =
      options.maxConcurrentWorkers !== undefined
        ? Math.max(1, Math.min(options.maxConcurrentWorkers, 8))
        : Number.isInteger(parsedMaxWorkers) && parsedMaxWorkers >= 1
          ? Math.min(parsedMaxWorkers, 8)
          : 2;

    const parsedMaxQueue = parseInt(String(process.env.MAX_QUEUED_TRANSCODES || "8"), 10);
    this.maxQueuedJobs =
      options.maxQueuedJobs !== undefined
        ? Math.max(0, Math.min(options.maxQueuedJobs, 50))
        : Number.isInteger(parsedMaxQueue) && parsedMaxQueue >= 1
          ? Math.min(parsedMaxQueue, 50)
          : 8;

    const parsedMaxQueueBytes = parseInt(
      String(process.env.MAX_QUEUED_INPUT_BYTES || String(1500 * 1024 * 1024)),
      10
    );
    this.maxQueuedInputBytes =
      options.maxQueuedInputBytes !== undefined
        ? Math.max(1024, options.maxQueuedInputBytes)
        : Number.isFinite(parsedMaxQueueBytes) && parsedMaxQueueBytes >= 1024 * 1024
          ? parsedMaxQueueBytes
          : 1500 * 1024 * 1024;

    const parsedMaxWait = parseInt(String(process.env.MAX_QUEUE_WAIT_MS || String(10 * 60 * 1000)), 10);
    this.maxQueueWaitMs =
      options.maxQueueWaitMs !== undefined
        ? Math.max(50, options.maxQueueWaitMs)
        : Number.isFinite(parsedMaxWait) && parsedMaxWait >= 5000
          ? parsedMaxWait
          : 10 * 60 * 1000;

    this.runner = options.runner || transcodeAndValidateToTikTokMp4;
    this.onJobOutputReady = options.onJobOutputReady;
    this.onJobCleanup = options.onJobCleanup;

    fs.mkdirSync(TRANSCODE_TMP_ROOT, { recursive: true });
    this.cleanupTimer = setInterval(() => this.pruneExpiredJobs(), 60 * 1000);
    this.cleanupTimer.unref?.();
    const bootTimer = setTimeout(() => this.pruneOrphanTempEntries(15 * 60 * 1000), 4000);
    bootTimer.unref?.();
  }

  getQueuedInputBytes(): number {
    let total = 0;
    for (const qid of this.pendingQueue) {
      const qJob = this.jobs.get(qid);
      if (qJob) total += qJob.inputSizeBytes;
    }
    return total;
  }

  getStats(): {
    activeWorkers: number;
    queuedJobs: number;
    queuedInputBytes: number;
    totalJobs: number;
    maxConcurrentWorkers: number;
    maxQueuedJobs: number;
    maxQueuedInputBytes: number;
    maxQueueWaitMs: number;
    shuttingDown: boolean;
  } {
    return {
      activeWorkers: this.activeWorkers,
      queuedJobs: this.pendingQueue.length,
      queuedInputBytes: this.getQueuedInputBytes(),
      totalJobs: this.jobs.size,
      maxConcurrentWorkers: this.maxConcurrentWorkers,
      maxQueuedJobs: this.maxQueuedJobs,
      maxQueuedInputBytes: this.maxQueuedInputBytes,
      maxQueueWaitMs: this.maxQueueWaitMs,
      shuttingDown: this.shuttingDown,
    };
  }

  pruneOrphanTempEntries(maxAgeMs = 45 * 60 * 1000): number {
    let removed = 0;
    try {
      const now = Date.now();
      this.lastOrphanSweepAt = now;
      const activeInputs = new Set<string>();
      for (const job of this.jobs.values()) {
        if (job.inputPath) activeInputs.add(path.resolve(job.inputPath));
      }

      const safeRemoveIfStale = (fullPath: string, isFileOnly: boolean): void => {
        try {
          const st = fs.lstatSync(fullPath);
          if (st.isSymbolicLink()) {
            // Never recurse into symlinks during orphan sweeps
            fs.unlinkSync(fullPath);
            removed += 1;
            return;
          }
          if (now - st.mtimeMs <= maxAgeMs) return;
          if (isFileOnly) {
            if (st.isFile()) {
              fs.unlinkSync(fullPath);
              removed += 1;
            }
          } else {
            fs.rmSync(fullPath, { recursive: true, force: true });
            removed += 1;
          }
        } catch {}
      };

      for (const entry of fs.readdirSync(TRANSCODE_TMP_ROOT)) {
        if (entry === "uploads" || entry === "chunk_uploads") continue;
        if (this.jobs.has(entry)) continue;
        safeRemoveIfStale(path.join(TRANSCODE_TMP_ROOT, entry), false);
      }
      const uploadsDir = path.join(TRANSCODE_TMP_ROOT, "uploads");
      if (fs.existsSync(uploadsDir)) {
        for (const f of fs.readdirSync(uploadsDir)) {
          const full = path.join(uploadsDir, f);
          if (activeInputs.has(path.resolve(full))) continue;
          safeRemoveIfStale(full, true);
        }
      }
      const chunkRoot = path.join(TRANSCODE_TMP_ROOT, "chunk_uploads");
      if (fs.existsSync(chunkRoot)) {
        for (const entry of fs.readdirSync(chunkRoot)) {
          safeRemoveIfStale(path.join(chunkRoot, entry), false);
        }
      }
    } catch {}
    return removed;
  }

  private notifyListeners(jobId: string): void {
    const set = this.listeners.get(jobId);
    if (!set || set.size === 0) return;
    for (const cb of set) {
      try {
        cb();
      } catch {}
    }
    this.listeners.delete(jobId);
  }

  private expireStaleQueuedJobs(): void {
    const now = Date.now();
    for (let i = this.pendingQueue.length - 1; i >= 0; i--) {
      const qid = this.pendingQueue[i];
      const qJob = this.jobs.get(qid);
      if (!qJob || this.cancelledJobs.has(qid)) {
        this.pendingQueue.splice(i, 1);
        continue;
      }
      if (now - qJob.createdAt > this.maxQueueWaitMs) {
        this.pendingQueue.splice(i, 1);
        qJob.status = "failed";
        qJob.error = "Tác vụ chờ trong hàng đợi chuyển mã vượt quá thời gian tối đa. Vui lòng thử lại.";
        qJob.stageLabel = "Hết thời gian chờ trong hàng đợi";
        qJob.updatedAt = now;
        this.safeUnlink(qJob.inputPath);
        try { this.onJobCleanup?.(qid); } catch {}
        this.notifyListeners(qid);
      }
    }
  }

  createJob(params: {
    inputPath: string;
    qualityTier: ExportQualityTier;
    baseFileName: string;
    expectedDurationSec?: number;
    presetOverride?: string;
    inputSizeBytes?: number;
  }): TranscodeJobStatus {
    if (this.shuttingDown) {
      const err: any = new Error("Máy chủ đang tắt/khởi động lại, tạm ngừng nhận tác vụ chuyển mã mới.");
      err.status = 503;
      err.code = "TRANSCODE_SHUTTING_DOWN";
      throw err;
    }

    this.expireStaleQueuedJobs();

    let resolvedInputBytes =
      typeof params.inputSizeBytes === "number" && Number.isFinite(params.inputSizeBytes) && params.inputSizeBytes >= 0
        ? Math.floor(params.inputSizeBytes)
        : 0;
    if (resolvedInputBytes === 0) {
      try {
        resolvedInputBytes = fs.statSync(params.inputPath).size;
      } catch {
        resolvedInputBytes = 0;
      }
    }

    const willQueue = this.activeWorkers >= this.maxConcurrentWorkers;
    if (willQueue) {
      if (this.pendingQueue.length >= this.maxQueuedJobs) {
        const err: any = new Error(
          `Hàng đợi chuyển mã FFmpeg đã đầy (${this.maxQueuedJobs} tác vụ chờ). Vui lòng thử lại sau ít phút.`
        );
        err.status = 429;
        err.code = "TRANSCODE_QUEUE_FULL";
        throw err;
      }
      if (this.getQueuedInputBytes() + resolvedInputBytes > this.maxQueuedInputBytes) {
        const err: any = new Error(
          "Tổng dung lượng video đang chờ chuyển mã đã đạt giới hạn an toàn trên máy chủ. Vui lòng thử lại sau."
        );
        err.status = 503;
        err.code = "TRANSCODE_QUEUE_BYTES_EXCEEDED";
        throw err;
      }
    }

    const jobId = crypto.randomUUID();
    const jobDir = path.join(TRANSCODE_TMP_ROOT, jobId);
    fs.mkdirSync(jobDir, { recursive: true });

    const safeBase = (params.baseFileName || "tiktok_review")
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "_")
      .replace(/_+/g, "_")
      .slice(0, 60);
    const finalFileName = `${safeBase || "tiktok_review"}_tiktok.mp4`;
    const outputPath = path.join(jobDir, finalFileName);

    const now = Date.now();
    const job: InternalJob = {
      jobId,
      status: "queued",
      progress: 5,
      stageLabel: "Đã nhận tệp video, đang xếp hàng chuyển mã TikTok MP4...",
      qualityTier: params.qualityTier,
      fileName: finalFileName,
      createdAt: now,
      updatedAt: now,
      jobDir,
      inputPath: params.inputPath,
      outputPath,
      inputSizeBytes: resolvedInputBytes,
      expectedDurationSec: params.expectedDurationSec,
      presetOverride: params.presetOverride,
    };

    this.jobs.set(jobId, job);
    this.pendingQueue.push(jobId);
    this.drainQueue();
    return this.toPublicStatus(job);
  }

  private drainQueue(): void {
    this.expireStaleQueuedJobs();

    while (!this.shuttingDown && this.activeWorkers < this.maxConcurrentWorkers && this.pendingQueue.length > 0) {
      const nextJobId = this.pendingQueue.shift();
      if (!nextJobId) break;
      const nextJob = this.jobs.get(nextJobId);
      if (!nextJob || this.cancelledJobs.has(nextJobId) || this.startedJobs.has(nextJobId)) {
        this.cancelledJobs.delete(nextJobId);
        continue;
      }
      this.startedJobs.add(nextJobId);
      this.activeWorkers += 1;
      void this.processJobAsync(nextJob).finally(() => {
        this.activeWorkers = Math.max(0, this.activeWorkers - 1);
        this.activeProcesses.delete(nextJobId);
        this.cancelledJobs.delete(nextJobId);
        this.drainQueue();
      });
    }

    // Update queue position labels for waiting jobs
    this.pendingQueue.forEach((qid, idx) => {
      const qJob = this.jobs.get(qid);
      if (qJob && qJob.status === "queued") {
        qJob.stageLabel = `Đang chờ lượt chuyển mã FFmpeg (vị trí #${idx + 1} trong hàng đợi)...`;
        qJob.updatedAt = Date.now();
      }
    });
  }

  private async processJobAsync(job: InternalJob): Promise<void> {
    if (this.cancelledJobs.has(job.jobId)) {
      this.safeUnlink(job.inputPath);
      this.safeUnlink(job.outputPath);
      return;
    }

    job.status = "transcoding";
    job.updatedAt = Date.now();
    let lastNotifiedBucket = -1;
    let lastNotifiedStatus: TranscodeJobStatus["status"] = job.status;
    let lastNotifiedAt = Date.now();

    try {
      const validation = await this.runner({
        inputPath: job.inputPath,
        outputPath: job.outputPath,
        qualityTier: job.qualityTier,
        presetOverride: job.presetOverride,
        expectedDurationSec: job.expectedDurationSec,
        isCancelled: () => this.cancelledJobs.has(job.jobId),
        onProcessSpawn: (proc) => {
          if (proc) {
            this.activeProcesses.set(job.jobId, proc);
          } else {
            this.activeProcesses.delete(job.jobId);
          }
        },
        onProgress: (pct, stageLabel) => {
          if (this.cancelledJobs.has(job.jobId)) return;
          job.progress = pct;
          job.stageLabel = stageLabel;
          job.status = pct >= 90 && pct < 100 ? "validating" : "transcoding";
          const now = Date.now();
          job.updatedAt = now;

          const bucket = Math.floor(pct / 12);
          if (
            job.status !== lastNotifiedStatus ||
            bucket > lastNotifiedBucket ||
            now - lastNotifiedAt >= 1200
          ) {
            lastNotifiedStatus = job.status;
            lastNotifiedBucket = bucket;
            lastNotifiedAt = now;
            this.notifyListeners(job.jobId);
          }
        },
      });

      if (this.cancelledJobs.has(job.jobId)) {
        this.safeUnlink(job.outputPath);
        return;
      }

      job.validation = validation;
      job.downloadUrl = `/api/transcode/download/${job.jobId}/${encodeURIComponent(job.fileName || "tiktok_review_tiktok.mp4")}`;
      job.progress = 100;
      job.status = "completed";
      job.stageLabel = "Hoàn tất chuyển mã & kiểm định TikTok MP4 (H.264/AAC)";
      job.updatedAt = Date.now();
      try {
        const outSize = fs.existsSync(job.outputPath) ? fs.statSync(job.outputPath).size : 0;
        this.onJobOutputReady?.(job.jobId, outSize);
      } catch {}
      this.notifyListeners(job.jobId);
    } catch (err: any) {
      if (this.cancelledJobs.has(job.jobId) || err?.message === "JOB_CANCELLED") {
        this.safeUnlink(job.outputPath);
        try { this.onJobCleanup?.(job.jobId); } catch {}
        this.notifyListeners(job.jobId);
        return;
      }
      console.error(`[TIKTOK-JOB-FAILED] ${job.jobId}:`, err);
      job.status = "failed";
      job.error = err?.message || "Chuyển mã MP4 thất bại.";
      job.stageLabel = "Chuyển mã thất bại";
      job.updatedAt = Date.now();
      this.safeUnlink(job.outputPath);
      try { this.onJobCleanup?.(job.jobId); } catch {}
      this.notifyListeners(job.jobId);
    } finally {
      // Immediately remove raw temporary upload (WebM/raw) once processing ends
      this.activeProcesses.delete(job.jobId);
      this.safeUnlink(job.inputPath);
    }
  }

  getJobStatus(jobId: string): TranscodeJobStatus | null {
    const job = this.jobs.get(jobId);
    return job ? this.toPublicStatus(job) : null;
  }

  async waitForJobChange(
    jobId: string,
    sinceUpdatedAt: number,
    waitMs: number
  ): Promise<TranscodeJobStatus | null> {
    const current = this.jobs.get(jobId);
    if (!current) return null;

    const clampedWait = Math.min(Math.max(0, waitMs), 5000);
    if (
      clampedWait <= 0 ||
      current.status === "completed" ||
      current.status === "failed" ||
      current.updatedAt > sinceUpdatedAt
    ) {
      return this.toPublicStatus(current);
    }

    await new Promise<void>((resolve) => {
      let timer: NodeJS.Timeout | null = null;
      const done = () => {
        if (timer) clearTimeout(timer);
        const set = this.listeners.get(jobId);
        if (set) {
          set.delete(done);
          if (set.size === 0) this.listeners.delete(jobId);
        }
        resolve();
      };

      let set = this.listeners.get(jobId);
      if (!set) {
        set = new Set();
        this.listeners.set(jobId, set);
      }
      set.add(done);
      timer = setTimeout(done, clampedWait);
    });

    const latest = this.jobs.get(jobId);
    return latest ? this.toPublicStatus(latest) : null;
  }

  getDownloadableFile(jobId: string): { outputPath: string; fileName: string; sizeBytes: number } | null {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== "completed" || !job.validation?.valid) {
      return null;
    }
    if (!fs.existsSync(job.outputPath)) {
      return null;
    }
    const stat = fs.statSync(job.outputPath);
    return {
      outputPath: job.outputPath,
      fileName: job.fileName || "tiktok_review.mp4",
      sizeBytes: stat.size,
    };
  }

  deleteJob(jobId: string): boolean {
    const job = this.jobs.get(jobId);
    if (!job) return false;
    this.cancelledJobs.add(jobId);
    const qIdx = this.pendingQueue.indexOf(jobId);
    if (qIdx !== -1) this.pendingQueue.splice(qIdx, 1);
    const proc = this.activeProcesses.get(jobId);
    if (proc && !proc.killed) {
      try {
        proc.kill("SIGKILL");
      } catch {}
    }
    this.activeProcesses.delete(jobId);
    this.startedJobs.delete(jobId);
    this.safeUnlink(job.inputPath);
    this.safeUnlink(job.outputPath);
    try {
      fs.rmSync(job.jobDir, { recursive: true, force: true });
    } catch {}
    try { this.onJobCleanup?.(jobId); } catch {}
    this.jobs.delete(jobId);
    this.notifyListeners(jobId);
    return true;
  }

  shutdownAllJobs(): void {
    this.shuttingDown = true;
    const queued = this.pendingQueue.splice(0, this.pendingQueue.length);
    for (const qid of queued) {
      const job = this.jobs.get(qid);
      this.cancelledJobs.add(qid);
      if (job) {
        job.status = "failed";
        job.error = "Máy chủ đang tắt/khởi động lại trước khi tác vụ được xử lý.";
        job.stageLabel = "Đã hủy do máy chủ tắt";
        job.updatedAt = Date.now();
        this.safeUnlink(job.inputPath);
        try { this.onJobCleanup?.(qid); } catch {}
        this.notifyListeners(qid);
      }
    }
    for (const [jobId, proc] of this.activeProcesses.entries()) {
      this.cancelledJobs.add(jobId);
      if (proc && !proc.killed) {
        try {
          proc.kill("SIGKILL");
        } catch {}
      }
      const job = this.jobs.get(jobId);
      if (job) {
        this.safeUnlink(job.inputPath);
        this.safeUnlink(job.outputPath);
      }
      try { this.onJobCleanup?.(jobId); } catch {}
    }
    this.activeProcesses.clear();
  }

  private pruneExpiredJobs(): void {
    this.expireStaleQueuedJobs();
    const now = Date.now();
    for (const [jobId, job] of this.jobs.entries()) {
      if (
        now - job.updatedAt > JOB_TTL_MS &&
        job.status !== "queued" &&
        job.status !== "transcoding" &&
        job.status !== "validating"
      ) {
        this.deleteJob(jobId);
      }
    }
    if (now - this.lastOrphanSweepAt >= 10 * 60 * 1000) {
      this.pruneOrphanTempEntries();
    }
  }

  private safeUnlink(targetPath: string): void {
    try {
      if (targetPath && fs.existsSync(targetPath)) {
        fs.unlinkSync(targetPath);
      }
    } catch {}
  }

  private toPublicStatus(job: InternalJob): TranscodeJobStatus {
    return {
      jobId: job.jobId,
      status: job.status,
      progress: job.progress,
      stageLabel: job.stageLabel,
      qualityTier: job.qualityTier,
      validation: job.validation,
      downloadUrl: job.downloadUrl,
      fileName: job.fileName,
      error: job.error,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    };
  }
}

export const transcodeJobManager = new TranscodeJobManager();
