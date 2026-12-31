import type { CvTrackedObject } from './computerVisionEngine';

export type SmartHighlightEventType = 'speeding' | 'near_miss' | 'wrong_way';
export type SmartHighlightSeverity = 'high' | 'medium';

export interface SmartHighlightEvent {
  id: string;
  type: SmartHighlightEventType;
  labelVi: string;
  shortLabelVi: string;
  detailVi: string;
  severity: SmartHighlightSeverity;
  accentHex: string;
  trackIds: number[];
  objectLabelVi: string;
  speedKmh: number | null;
  speedLimitKmh: number;
  timestampMs: number;
}

export interface RecordedHighlightMeta {
  eventType: SmartHighlightEventType;
  labelVi: string;
  detailVi: string;
  severity: SmartHighlightSeverity;
  speedKmh: number | null;
  speedLimitKmh: number;
  trackIds: number[];
  preRollSec: number;
  postRollSec: number;
  capturedAtMs: number;
  thumbnailUrl?: string;
}

export interface SmartHighlightConfig {
  enabled: boolean;
  preRollSec: number;
  postRollSec: number;
  globalCooldownMs: number;
  trackCooldownMs: number;
  speedLimitKmh: number;
  frameAspect: number;
}

export const DEFAULT_HIGHLIGHT_CONFIG: SmartHighlightConfig = {
  enabled: true,
  preRollSec: 5,
  postRollSec: 3.5,
  globalCooldownMs: 7000,
  trackCooldownMs: 16000,
  speedLimitKmh: 50,
  frameAspect: 9 / 16,
};

export const MAX_AUTO_HIGHLIGHT_CLIPS = 10;

export function shouldAutoEnableSmartHighlight(reviewType: string): boolean {
  return reviewType === 'civic';
}

export function buildHighlightFilename(
  eventType: SmartHighlightEventType,
  index: number,
  ext: 'mp4' | 'webm',
  timestampMs: number = Date.now()
): string {
  const tag =
    eventType === 'speeding'
      ? 'vuot-toc-do'
      : eventType === 'near_miss'
      ? 'nguy-co-va-cham'
      : 'nguoc-chieu';
  const d = new Date(timestampMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  return `khoanh-khac-${tag}-${stamp}-${String(index).padStart(2, '0')}.${ext}`;
}

export function buildHighlightCopyText(
  meta: RecordedHighlightMeta,
  extra?: { timestampDisplay?: string; address?: string; lat?: number | null; lng?: number | null }
): string {
  const lines = [
    `[KHOẢNH KHẮC AI] ${meta.labelVi}`,
    meta.detailVi,
  ];
  if (meta.speedKmh !== null && meta.speedKmh > 0) {
    lines.push(`Vận tốc ghi nhận: ${Math.round(meta.speedKmh)} km/h (GH: ${meta.speedLimitKmh} km/h)`);
  }
  if (extra?.timestampDisplay) {
    lines.push(`Thời gian: ${extra.timestampDisplay}`);
  }
  if (extra?.address) {
    lines.push(`Địa điểm: ${extra.address}`);
  }
  if (extra?.lat != null && extra?.lng != null) {
    lines.push(`GPS: ${extra.lat.toFixed(6)}, ${extra.lng.toFixed(6)}`);
  }
  return lines.join('\n');
}

/**
 * Computes square-pixel normalized edge gap & closing velocity between two tracked boxes.
 * Returns null if boxes are not closing in on each other.
 */
function evaluatePairProximity(
  a: CvTrackedObject,
  b: CvTrackedObject,
  aspect: number
): { gapRatio: number; closingRate: number; isOverlapping: boolean } | null {
  const safeAspect = Number.isFinite(aspect) && aspect > 0.2 ? aspect : 1;
  const acx = a.box.x + a.box.w / 2;
  const acy = a.box.y + a.box.h / 2;
  const bcx = b.box.x + b.box.w / 2;
  const bcy = b.box.y + b.box.h / 2;

  const dx = (bcx - acx) * safeAspect;
  const dy = bcy - acy;
  const dist = Math.hypot(dx, dy);
  const rvx = (b.vx - a.vx) * safeAspect;
  const rvy = b.vy - a.vy;
  if (dist < 1e-4) {
    const relSpeed = Math.hypot(rvx, rvy);
    if (relSpeed < 0.012) return null;
    return { gapRatio: 0, closingRate: relSpeed, isOverlapping: true };
  }

  // Positive closingRate means objects are moving toward each other
  const closingRate = -((dx * rvx + dy * rvy) / dist);
  if (closingRate < 0.012) {
    return null;
  }

  const axRad = (a.box.w * safeAspect) / 2;
  const ayRad = a.box.h / 2;
  const bxRad = (b.box.w * safeAspect) / 2;
  const byRad = b.box.h / 2;
  const combinedRx = axRad + bxRad;
  const combinedRy = ayRad + byRad;
  const angleCos = Math.abs(dx / dist);
  const angleSin = Math.abs(dy / dist);
  const effectiveRadius = Math.hypot(combinedRx * angleCos, combinedRy * angleSin);

  const overlapX = Math.max(0, Math.min(a.box.x + a.box.w, b.box.x + b.box.w) - Math.max(a.box.x, b.box.x));
  const overlapY = Math.max(0, Math.min(a.box.y + a.box.h, b.box.y + b.box.h) - Math.max(a.box.y, b.box.y));
  const isOverlapping = overlapX > 0 && overlapY > 0;
  const gapRatio = effectiveRadius > 1e-4 ? Math.max(0, dist / effectiveRadius - 1) : 10;

  return { gapRatio, closingRate, isOverlapping };
}

interface LaneFlowMemory {
  downCount: number;
  upCount: number;
  seenTrackIds: Set<number>;
}

/**
 * Real-time zero-config highlight event detector for Smart Highlight Buffer.
 * Evaluates ByteTrack tracks for:
 *  1. Near-miss / rapid closing conflicts (vehicle-vehicle or vehicle-person)
 *  2. Confidence-gated speeding vehicles
 *  3. Wrong-way movement against learned per-corridor dominant lane flow
 */
export class SmartHighlightDetector {
  private config: SmartHighlightConfig;
  private lastGlobalTriggerMs = -Infinity;
  private trackCooldowns = new Map<string, number>();
  private wrongWayStreak = new Map<number, number>();
  private eventSeq = 0;

  // Separate lane flow learning for left (<0.5) & right (>=0.5) sides to support two-way streets cleanly
  private leftLane: LaneFlowMemory = { downCount: 0, upCount: 0, seenTrackIds: new Set() };
  private rightLane: LaneFlowMemory = { downCount: 0, upCount: 0, seenTrackIds: new Set() };

  constructor(partialConfig?: Partial<SmartHighlightConfig>) {
    this.config = { ...DEFAULT_HIGHLIGHT_CONFIG, ...partialConfig };
  }

  public setConfig(partial: Partial<SmartHighlightConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  public getConfig(): SmartHighlightConfig {
    return { ...this.config };
  }

  public reset(): void {
    this.lastGlobalTriggerMs = -Infinity;
    this.trackCooldowns.clear();
    this.wrongWayStreak.clear();
    this.leftLane = { downCount: 0, upCount: 0, seenTrackIds: new Set() };
    this.rightLane = { downCount: 0, upCount: 0, seenTrackIds: new Set() };
  }

  private getDominantDirection(lane: LaneFlowMemory): 1 | -1 | 0 {
    const total = lane.downCount + lane.upCount;
    if (total < 6) return 0;
    const downRatio = lane.downCount / total;
    if (downRatio >= 0.82) return 1;
    if (downRatio <= 0.18) return -1;
    return 0;
  }

  private isTrackOnCooldown(key: string, nowMs: number): boolean {
    const prev = this.trackCooldowns.get(key);
    if (prev === undefined) return false;
    return nowMs - prev < this.config.trackCooldownMs;
  }

  private markTriggered(keys: string[], nowMs: number): void {
    this.lastGlobalTriggerMs = nowMs;
    for (const k of keys) {
      this.trackCooldowns.set(k, nowMs);
    }
    // Prune expired cooldown entries to keep memory bounded
    if (this.trackCooldowns.size > 120) {
      for (const [k, ts] of this.trackCooldowns.entries()) {
        if (nowMs - ts > this.config.trackCooldownMs * 2) {
          this.trackCooldowns.delete(k);
        }
      }
    }
  }

  public evaluate(
    tracks: CvTrackedObject[],
    nowMs: number,
    cameraShaking = false
  ): SmartHighlightEvent | null {
    if (!this.config.enabled || cameraShaking || tracks.length === 0) {
      return null;
    }

    // 1. Always update dominant lane flow observations (even during cooldown) so two-way streets converge quickly
    const activeIds = new Set<number>();
    for (const tr of tracks) {
      activeIds.add(tr.id);
      if (tr.category !== 'vehicle' || tr.hits < 4) continue;
      if (Math.abs(tr.vy) < 0.008) continue;
      if (tr.speedConfidence < 40 && tr.speedKmh !== null) continue;
      const cx = tr.box.x + tr.box.w / 2;
      const lane = cx < 0.5 ? this.leftLane : this.rightLane;
      if (lane.seenTrackIds.has(tr.id)) continue;
      lane.seenTrackIds.add(tr.id);
      if (tr.vy > 0) lane.downCount += 1;
      else lane.upCount += 1;
      if (lane.seenTrackIds.size > 200) {
        const first = lane.seenTrackIds.values().next().value;
        if (first !== undefined) lane.seenTrackIds.delete(first);
      }
    }

    // Prune stale wrong-way streaks
    for (const id of this.wrongWayStreak.keys()) {
      if (!activeIds.has(id)) this.wrongWayStreak.delete(id);
    }

    // Global cooldown gate prevents overlapping back-to-back clip triggers
    if (nowMs - this.lastGlobalTriggerMs < this.config.globalCooldownMs) {
      return null;
    }

    // 2. Priority 1: Near-miss / rapid closing conflict (vehicle ↔ vehicle or vehicle ↔ person)
    const actors = tracks.filter(
      (tr) => (tr.category === 'vehicle' || tr.category === 'person') && tr.hits >= 3
    );
    let bestNearMiss: {
      a: CvTrackedObject;
      b: CvTrackedObject;
      score: number;
      closingRate: number;
    } | null = null;

    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      for (let j = i + 1; j < actors.length; j++) {
        const b = actors[j];
        if (a.category !== 'vehicle' && b.category !== 'vehicle') continue;
        // Require at least one moving vehicle (ignore parked cars or slow bumper-to-bumper crawling)
        const aSpeed = a.speedKmh ?? 0;
        const bSpeed = b.speedKmh ?? 0;
        const aMoving = a.category === 'vehicle' && (aSpeed >= 12 || Math.hypot(a.vx, a.vy) >= 0.015);
        const bMoving = b.category === 'vehicle' && (bSpeed >= 12 || Math.hypot(b.vx, b.vy) >= 0.015);
        if (!aMoving && !bMoving) continue;

        const pairKey = `nm:${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`;
        if (this.isTrackOnCooldown(pairKey, nowMs)) continue;

        const prox = evaluatePairProximity(a, b, this.config.frameAspect);
        if (!prox) continue;
        if (!prox.isOverlapping && prox.gapRatio > 0.25) continue;

        const severityScore = prox.closingRate * (prox.isOverlapping ? 2.0 : 1.0);
        if (!bestNearMiss || severityScore > bestNearMiss.score) {
          bestNearMiss = { a, b, score: severityScore, closingRate: prox.closingRate };
        }
      }
    }

    if (bestNearMiss) {
      const { a, b } = bestNearMiss;
      const pairKey = `nm:${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`;
      const peakSpeed = Math.max(a.speedKmh ?? 0, b.speedKmh ?? 0);
      this.markTriggered([pairKey], nowMs);
      this.eventSeq += 1;
      return {
        id: `hl_${nowMs}_${this.eventSeq}`,
        type: 'near_miss',
        labelVi: 'Nguy cơ va chạm',
        shortLabelVi: 'Áp sát',
        detailVi:
          peakSpeed >= 10
            ? `${a.labelVi} ↔ ${b.labelVi} · ~${Math.round(peakSpeed)} km/h`
            : `${a.labelVi} ↔ ${b.labelVi}`,
        severity: 'high',
        accentHex: '#fb7185',
        trackIds: [a.id, b.id],
        objectLabelVi: `${a.labelVi} ↔ ${b.labelVi}`,
        speedKmh: peakSpeed >= 10 ? Math.round(peakSpeed) : null,
        speedLimitKmh: this.config.speedLimitKmh,
        timestampMs: nowMs,
      };
    }

    // 3. Priority 2: Confidence-gated speeding vehicle
    let fastestSpeeder: CvTrackedObject | null = null;
    for (const tr of tracks) {
      if (
        tr.category !== 'vehicle' ||
        !tr.isSpeeding ||
        tr.speedKmh === null ||
        tr.speedConfidence < 65 ||
        tr.hits < 4
      ) {
        continue;
      }
      if (this.isTrackOnCooldown(`sp:${tr.id}`, nowMs)) continue;
      if (!fastestSpeeder || (tr.speedKmh ?? 0) > (fastestSpeeder.speedKmh ?? 0)) {
        fastestSpeeder = tr;
      }
    }

    if (fastestSpeeder && fastestSpeeder.speedKmh !== null) {
      const rounded = Math.round(fastestSpeeder.speedKmh);
      this.markTriggered([`sp:${fastestSpeeder.id}`], nowMs);
      this.eventSeq += 1;
      return {
        id: `hl_${nowMs}_${this.eventSeq}`,
        type: 'speeding',
        labelVi: 'Vượt tốc độ',
        shortLabelVi: 'Quá tốc',
        detailVi: `${fastestSpeeder.labelVi} · ${rounded}/${this.config.speedLimitKmh} km/h`,
        severity: 'high',
        accentHex: '#fb7185',
        trackIds: [fastestSpeeder.id],
        objectLabelVi: fastestSpeeder.labelVi,
        speedKmh: rounded,
        speedLimitKmh: this.config.speedLimitKmh,
        timestampMs: nowMs,
      };
    }

    // 4. Priority 3: Wrong-way vehicle opposing learned per-side dominant flow
    for (const tr of tracks) {
      if (tr.category !== 'vehicle' || tr.hits < 5) continue;
      if (tr.speedKmh !== null && tr.speedKmh < 10) {
        this.wrongWayStreak.delete(tr.id);
        continue;
      }
      const cx = tr.box.x + tr.box.w / 2;
      const dominant = this.getDominantDirection(cx < 0.5 ? this.leftLane : this.rightLane);
      if (dominant === 0) continue;

      const isOpposite =
        (dominant === 1 && tr.vy <= -0.012) || (dominant === -1 && tr.vy >= 0.012);
      if (!isOpposite) {
        this.wrongWayStreak.delete(tr.id);
        continue;
      }

      if (this.isTrackOnCooldown(`ww:${tr.id}`, nowMs)) continue;
      const nextStreak = (this.wrongWayStreak.get(tr.id) ?? 0) + 1;
      this.wrongWayStreak.set(tr.id, nextStreak);
      if (nextStreak < 2) continue;

      this.wrongWayStreak.delete(tr.id);
      this.markTriggered([`ww:${tr.id}`], nowMs);
      this.eventSeq += 1;
      const rounded = tr.speedKmh !== null ? Math.round(tr.speedKmh) : null;
      return {
        id: `hl_${nowMs}_${this.eventSeq}`,
        type: 'wrong_way',
        labelVi: 'Đi ngược chiều',
        shortLabelVi: 'Ngược chiều',
        detailVi:
          rounded !== null
            ? `${tr.labelVi} ngược luồng · ~${rounded} km/h`
            : `${tr.labelVi} đi ngược luồng chính`,
        severity: 'medium',
        accentHex: '#fbbf24',
        trackIds: [tr.id],
        objectLabelVi: tr.labelVi,
        speedKmh: rounded,
        speedLimitKmh: this.config.speedLimitKmh,
        timestampMs: nowMs,
      };
    }

    return null;
  }
}
