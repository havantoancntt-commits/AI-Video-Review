import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, Film, AudioLines, Subtitles, Sparkles } from 'lucide-react';
import { UploadedVideoSegment } from '../types';
import { formatTimeCode } from '../utils';

export interface TimelineSubtitleSlice {
  start: number;
  end: number;
  text: string;
}

export interface TimelineZoomBeat {
  startSec: number;
  endSec: number;
  label?: string;
}

interface StudioMultiTrackTimelineProps {
  durationSec: number;
  currentTime: number;
  isPlaying: boolean;
  audioUrl: string;
  subtitleSegments: TimelineSubtitleSlice[];
  videoSegments: UploadedVideoSegment[];
  smartDirectorZoomEnabled: boolean;
  punchBeats?: TimelineZoomBeat[];
  onSeekToTime: (seconds: number) => void;
  onTogglePlayPause: () => void;
}

const WAVEFORM_BAR_COUNT = 72;

export const StudioMultiTrackTimeline: React.FC<StudioMultiTrackTimelineProps> = ({
  durationSec,
  currentTime,
  isPlaying,
  audioUrl,
  subtitleSegments,
  videoSegments,
  smartDirectorZoomEnabled,
  punchBeats = [],
  onSeekToTime,
  onTogglePlayPause,
}) => {
  const trackAreaRef = useRef<HTMLDivElement | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);
  const [isDecodingWaveform, setIsDecodingWaveform] = useState(false);

  const safeDuration = Math.max(1, Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 18);
  const clampedCurrent = Math.max(0, Math.min(safeDuration, currentTime));
  const playheadPercent = (clampedCurrent / safeDuration) * 100;

  // Decode real PCM peaks from the generated WAV audioUrl via Web Audio API
  useEffect(() => {
    if (!audioUrl) {
      setWaveformPeaks([]);
      setIsDecodingWaveform(false);
      return;
    }

    let cancelled = false;
    setIsDecodingWaveform(true);

    const decodeAudioPeaks = async () => {
      try {
        const res = await fetch(audioUrl);
        const buffer = await res.arrayBuffer();
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) {
          if (!cancelled) setWaveformPeaks([]);
          return;
        }
        const ctx = new AudioCtx();
        try {
          const decoded = await ctx.decodeAudioData(buffer.slice(0));
          const channelData = decoded.getChannelData(0);
          const blockSize = Math.max(1, Math.floor(channelData.length / WAVEFORM_BAR_COUNT));
          const rawPeaks: number[] = [];
          let maxPeak = 0.001;

          for (let i = 0; i < WAVEFORM_BAR_COUNT; i++) {
            const start = i * blockSize;
            const end = Math.min(channelData.length, start + blockSize);
            let sumSq = 0;
            for (let j = start; j < end; j++) {
              const s = channelData[j];
              sumSq += s * s;
            }
            const rms = Math.sqrt(sumSq / Math.max(1, end - start));
            rawPeaks.push(rms);
            if (rms > maxPeak) maxPeak = rms;
          }

          const normalized = rawPeaks.map((p) => {
            const ratio = p / maxPeak;
            return Math.max(0.12, Math.min(1, Math.pow(ratio, 0.72)));
          });

          if (!cancelled) {
            setWaveformPeaks(normalized);
          }
        } finally {
          ctx.close().catch(() => {});
        }
      } catch {
        if (!cancelled) {
          setWaveformPeaks([]);
        }
      } finally {
        if (!cancelled) {
          setIsDecodingWaveform(false);
        }
      }
    };

    void decodeAudioPeaks();
    return () => {
      cancelled = true;
    };
  }, [audioUrl]);

  // Compute proportional Video Clip slices across total timeline
  const clipSlices = useMemo(() => {
    if (!videoSegments || videoSegments.length === 0) {
      return [{ id: 'single-main', label: 'Video chính', start: 0, end: safeDuration }];
    }
    const rawTotal = videoSegments.reduce((acc, seg) => acc + (seg.duration > 0 ? seg.duration : 5), 0) || safeDuration;
    let cursor = 0;
    return videoSegments.map((seg, idx) => {
      const len = ((seg.duration > 0 ? seg.duration : 5) / rawTotal) * safeDuration;
      const slice = {
        id: seg.id || `clip-${idx}`,
        label: `Clip ${idx + 1}`,
        start: cursor,
        end: Math.min(safeDuration, cursor + len),
      };
      cursor = slice.end;
      return slice;
    });
  }, [videoSegments, safeDuration]);

  // Active subtitle readout
  const activeSubtitle = useMemo(() => {
    return subtitleSegments.find((s) => clampedCurrent >= s.start && clampedCurrent <= s.end) || null;
  }, [subtitleSegments, clampedCurrent]);

  const computeTimeFromPointer = (clientX: number): number => {
    if (!trackAreaRef.current) return clampedCurrent;
    const rect = trackAreaRef.current.getBoundingClientRect();
    if (rect.width <= 0) return clampedCurrent;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Number((ratio * safeDuration).toFixed(2));
  };

  useEffect(() => {
    if (!isScrubbing) return;
    const handlePointerMove = (e: PointerEvent) => {
      onSeekToTime(computeTimeFromPointer(e.clientX));
    };
    const handlePointerUp = () => {
      setIsScrubbing(false);
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isScrubbing, safeDuration]);

  // Ruler tick markers
  const rulerTicks = useMemo(() => {
    const tickCount = 5;
    return Array.from({ length: tickCount + 1 }, (_, i) => {
      const ratio = i / tickCount;
      return {
        percent: ratio * 100,
        sec: ratio * safeDuration,
      };
    });
  }, [safeDuration]);

  return (
    <div
      id="studio_multitrack_timeline"
      className="bg-studio-surface bg-[#090a0d] border border-white/10 rounded-2xl p-3 space-y-2.5 select-none"
    >
      {/* Top Timeline Transport & Timecode Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onTogglePlayPause}
            className="w-7 h-7 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title={isPlaying ? 'Tạm dừng phát đồng bộ' : 'Phát đồng bộ timeline'}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-mono font-bold text-amber-400 tabular-nums whitespace-nowrap">
                {formatTimeCode(clampedCurrent)}
              </span>
              <span className="text-[10px] font-mono text-slate-500">/</span>
              <span className="text-[10px] font-mono text-slate-400 tabular-nums whitespace-nowrap">
                {formatTimeCode(safeDuration)}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 truncate max-w-[190px]">
              {activeSubtitle ? activeSubtitle.text : 'Kéo trên timeline để tua chính xác'}
            </p>
          </div>
        </div>

        <span className="text-[10px] font-mono text-slate-400 tabular-nums shrink-0">
          {subtitleSegments.length} câu · {clipSlices.length} clip
        </span>
      </div>

      {/* Scrubbable Multi-Track Stage */}
      <div
        ref={trackAreaRef}
        onPointerDown={(e) => {
          setIsScrubbing(true);
          onSeekToTime(computeTimeFromPointer(e.clientX));
        }}
        onPointerMove={(e) => {
          setHoverTime(computeTimeFromPointer(e.clientX));
        }}
        onPointerLeave={() => setHoverTime(null)}
        className="relative pt-4 pb-1 space-y-1.5 cursor-ew-resize"
      >
        {/* Time Ruler */}
        <div className="relative h-3.5 border-b border-white/10">
          {rulerTicks.map((tick, idx) => (
            <div
              key={idx}
              className="absolute top-0 flex flex-col items-center"
              style={{
                left: `${tick.percent}%`,
                transform: idx === 0 ? 'translateX(0%)' : idx === rulerTicks.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)',
              }}
            >
              <span className="text-[9px] font-mono text-slate-500 tabular-nums leading-none">
                {tick.sec.toFixed(0)}s
              </span>
              <span className="w-px h-1 bg-white/15 mt-0.5" />
            </div>
          ))}
        </div>

        {/* Track 1: Video Clips */}
        <div className="flex items-center gap-1.5">
          <span className="w-5 shrink-0 flex justify-center text-slate-500" title="Video Clips">
            <Film className="w-3 h-3" />
          </span>
          <div className="relative flex-1 h-5 rounded-md bg-white/[0.03] border border-white/5 overflow-hidden">
            {clipSlices.map((clip, idx) => {
              const leftPct = (clip.start / safeDuration) * 100;
              const widthPct = Math.max(2, ((clip.end - clip.start) / safeDuration) * 100);
              return (
                <div
                  key={clip.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSeekToTime(clip.start);
                  }}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  className={`absolute top-0 bottom-0 px-1.5 flex items-center text-[9px] font-mono font-semibold truncate border-r border-black/50 ${
                    idx % 2 === 0
                      ? 'bg-sky-500/20 text-sky-200'
                      : 'bg-indigo-500/20 text-indigo-200'
                  }`}
                >
                  {clip.label}
                </div>
              );
            })}
          </div>
        </div>

        {/* Track 2: Real Decoded Saigon Voice Waveform */}
        <div className="flex items-center gap-1.5">
          <span className="w-5 shrink-0 flex justify-center text-amber-400" title="Sóng âm giọng đọc WAV">
            <AudioLines className="w-3 h-3" />
          </span>
          <div className="relative flex-1 h-8 rounded-md bg-white/[0.03] border border-white/5 px-1 flex items-center overflow-hidden">
            {waveformPeaks.length > 0 ? (
              <div className="w-full h-full flex items-center gap-[1.5px]">
                {waveformPeaks.map((peak, i) => {
                  const barPct = ((i + 0.5) / waveformPeaks.length) * 100;
                  const isPassed = barPct <= playheadPercent;
                  return (
                    <div
                      key={i}
                      className={`flex-1 rounded-full transition-colors ${
                        isPassed ? 'bg-amber-400' : 'bg-slate-600/60'
                      }`}
                      style={{ height: `${Math.round(peak * 86)}%` }}
                    />
                  );
                })}
              </div>
            ) : (
              <span className="text-[9.5px] font-mono text-slate-500 truncate px-1">
                {isDecodingWaveform
                  ? 'Đang giải mã sóng âm WAV...'
                  : 'Tạo giọng đọc AI để hiển thị sóng âm thực tế'}
              </span>
            )}
          </div>
        </div>

        {/* Track 3: Subtitle Timing Slices */}
        <div className="flex items-center gap-1.5">
          <span className="w-5 shrink-0 flex justify-center text-emerald-400" title="Phân đoạn phụ đề">
            <Subtitles className="w-3 h-3" />
          </span>
          <div className="relative flex-1 h-5 rounded-md bg-white/[0.03] border border-white/5 overflow-hidden">
            {subtitleSegments.length > 0 ? (
              subtitleSegments.map((seg, idx) => {
                const leftPct = (Math.max(0, seg.start) / safeDuration) * 100;
                const widthPct = Math.max(1.5, ((Math.min(safeDuration, seg.end) - Math.max(0, seg.start)) / safeDuration) * 100);
                const isActive = clampedCurrent >= seg.start && clampedCurrent <= seg.end;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSeekToTime(seg.start);
                    }}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    title={`${seg.start.toFixed(1)}s - ${seg.end.toFixed(1)}s: ${seg.text}`}
                    className={`absolute top-0.5 bottom-0.5 rounded-[3px] border text-[8px] font-mono px-0.5 truncate transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-emerald-400/35 border-emerald-400 text-emerald-100 font-bold'
                        : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300/75 hover:bg-emerald-500/25'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })
            ) : (
              <span className="text-[9px] font-mono text-slate-600 px-1.5 leading-5">
                Chưa có phụ đề
              </span>
            )}
          </div>
        </div>

        {/* Track 4: Director Zoom Beats */}
        <div className="flex items-center gap-1.5">
          <span className="w-5 shrink-0 flex justify-center text-cyan-400" title="Nhịp Zoom Đạo Diễn">
            <Sparkles className="w-3 h-3" />
          </span>
          <div className="relative flex-1 h-3.5 rounded-md bg-white/[0.03] border border-white/5 overflow-hidden">
            {smartDirectorZoomEnabled && punchBeats.length > 0 ? (
              punchBeats.map((beat, idx) => {
                const leftPct = (Math.max(0, beat.startSec) / safeDuration) * 100;
                const widthPct = Math.max(1.5, ((Math.min(safeDuration, beat.endSec) - Math.max(0, beat.startSec)) / safeDuration) * 100);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSeekToTime(beat.startSec);
                    }}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    title={beat.label || `Zoom Beat ${beat.startSec.toFixed(1)}s`}
                    className="absolute top-0.5 bottom-0.5 rounded-[2px] bg-cyan-400/45 hover:bg-cyan-400/75 cursor-pointer"
                  />
                );
              })
            ) : (
              <span className="text-[8.5px] font-mono text-slate-600 px-1.5 leading-3.5 block">
                {smartDirectorZoomEnabled ? 'Đang tự động chia nhịp Zoom' : 'Auto Punch-Zoom đang tắt'}
              </span>
            )}
          </div>
        </div>

        {/* Continuous Vertical Playhead Line */}
        <div
          className="pointer-events-none absolute top-3 bottom-0 right-0 left-[26px]"
        >
          <div
            className="absolute top-0 bottom-0 w-px bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.9)] z-20"
            style={{ left: `${playheadPercent}%` }}
          >
            <div className="w-2.5 h-2.5 -ml-[4.5px] -mt-1 bg-amber-400 rounded-sm rotate-45 shadow" />
          </div>

          {hoverTime !== null && (
            <div
              className="absolute -top-0.5 px-1.5 py-0.5 rounded bg-black/90 border border-white/20 text-[9px] font-mono text-white tabular-nums -translate-x-1/2 z-30"
              style={{ left: `${(hoverTime / safeDuration) * 100}%` }}
            >
              {hoverTime.toFixed(1)}s
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
