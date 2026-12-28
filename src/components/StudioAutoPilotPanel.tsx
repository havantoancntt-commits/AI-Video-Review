import React from 'react';
import {
  Zap,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Square,
  Sparkles,
  Download,
  ShieldCheck,
  VolumeX,
  Volume2,
  Languages,
  Video,
  ExternalLink,
} from 'lucide-react';
import type { AutoPilotStageItem } from '../proDirectorEngine';
import type { SubtitleLanguageDisplayMode } from '../subtitleBilingualEngine';
import type { BinanceSquareAutoPublishRecord } from '../binanceSquareEngine';

interface StudioAutoPilotPanelProps {
  hasVideo: boolean;
  isBusy: boolean;
  isRunningAutoPilot: boolean;
  autoExportOnComplete: boolean;
  autoMuteOriginal: boolean;
  autoEnglishSubtitles: boolean;
  subtitleDisplayMode: SubtitleLanguageDisplayMode;
  isCryptoMode?: boolean;
  autoPublishBinanceSquare?: boolean;
  onToggleAutoPublishBinanceSquare?: (next: boolean) => void;
  binancePublishResult?: BinanceSquareAutoPublishRecord | null;
  binancePublishNotice?: string | null;
  onRetryAutoPublishBinanceSquare?: () => void;
  stages: AutoPilotStageItem[];
  summaryNote: string | null;
  errorNote: string | null;
  onToggleAutoExport: (next: boolean) => void;
  onToggleAutoMuteOriginal: (next: boolean) => void;
  onToggleAutoEnglishSubtitles: (next: boolean) => void;
  onChangeSubtitleDisplayMode: (mode: SubtitleLanguageDisplayMode) => void;
  onStartAutoPilot: () => void;
  onCancelAutoPilot: () => void;
}

const SUBTITLE_DISPLAY_OPTIONS: Array<{ id: SubtitleLanguageDisplayMode; label: string }> = [
  { id: 'bilingual_vi_en', label: 'Việt + Anh' },
  { id: 'english_primary', label: 'Anh chính' },
  { id: 'english_only', label: 'Chỉ Tiếng Anh' },
];

export const StudioAutoPilotPanel: React.FC<StudioAutoPilotPanelProps> = ({
  hasVideo,
  isBusy,
  isRunningAutoPilot,
  autoExportOnComplete,
  autoMuteOriginal,
  autoEnglishSubtitles,
  subtitleDisplayMode,
  isCryptoMode = false,
  autoPublishBinanceSquare = true,
  onToggleAutoPublishBinanceSquare,
  binancePublishResult = null,
  binancePublishNotice = null,
  onRetryAutoPublishBinanceSquare,
  stages,
  summaryNote,
  errorNote,
  onToggleAutoExport,
  onToggleAutoMuteOriginal,
  onToggleAutoEnglishSubtitles,
  onChangeSubtitleDisplayMode,
  onStartAutoPilot,
  onCancelAutoPilot,
}) => {
  const doneCount = stages.filter((s) => s.status === 'done').length;
  const hasStarted = stages.some((s) => s.status !== 'pending');
  const allCompleted = stages.length > 0 && doneCount === stages.length && !isRunningAutoPilot && !errorNote;

  return (
    <div
      id="studio_autopilot_panel"
      className="rounded-2xl bg-gradient-to-b from-[#110f0a] via-[#0a0908] to-[#060608] border border-amber-500/30 p-3.5 space-y-3 shadow-[0_8px_30px_rgba(245,158,11,0.08)] text-left"
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-black flex items-center justify-center shrink-0 shadow-md shadow-amber-500/20">
            <Zap className="w-4 h-4 fill-black" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h4 className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                AI Auto-Pilot A–Z
              </h4>
              <span className="text-[8.5px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                1-CLICK ĐỘC QUYỀN
              </span>
            </div>
            <p className="text-[9.5px] text-slate-400 leading-snug mt-0.5">
              Tự dựng trọn gói: Tắt âm gốc sạch · Giọng Sài Gòn · Phụ đề Tiếng Anh · Phối màu · Xuất MP4 -14 LUFS.
            </p>
          </div>
        </div>
      </div>

      {/* Smart Automation Controls */}
      <div className="space-y-1.5">
        {/* Smart Mute Original Audio toggle */}
        <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/[0.025] border border-white/10 cursor-pointer hover:border-amber-500/30 transition-colors">
          <span className="flex items-center gap-1.5 text-[10px] text-slate-200 font-medium min-w-0">
            {autoMuteOriginal ? (
              <VolumeX className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            )}
            <span className="truncate">
              Tự tắt âm thanh gốc thông minh{' '}
              <span className="text-[9px] text-slate-400 font-normal">
                ({autoMuteOriginal ? 'Sạch tạp âm & chồng giọng' : 'Giữ âm nền Ducking'})
              </span>
            </span>
          </span>
          <input
            type="checkbox"
            checked={autoMuteOriginal}
            disabled={isRunningAutoPilot}
            onChange={(e) => onToggleAutoMuteOriginal(e.target.checked)}
            className="accent-emerald-400 w-3.5 h-3.5 cursor-pointer shrink-0"
          />
        </label>

        {/* Smart English / Bilingual Subtitles toggle + compact display selector */}
        <div className="px-2.5 py-2 rounded-xl bg-white/[0.025] border border-white/10 space-y-2">
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="flex items-center gap-1.5 text-[10px] text-slate-200 font-medium min-w-0">
              <Languages className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="truncate">Tích hợp phụ đề Tiếng Anh chuyên nghiệp</span>
            </span>
            <input
              type="checkbox"
              checked={autoEnglishSubtitles}
              disabled={isRunningAutoPilot}
              onChange={(e) => onToggleAutoEnglishSubtitles(e.target.checked)}
              className="accent-cyan-400 w-3.5 h-3.5 cursor-pointer shrink-0"
            />
          </label>

          {autoEnglishSubtitles && (
            <div className="grid grid-cols-3 gap-1 pt-0.5">
              {SUBTITLE_DISPLAY_OPTIONS.map((opt) => {
                const active = subtitleDisplayMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isRunningAutoPilot}
                    onClick={() => onChangeSubtitleDisplayMode(opt.id)}
                    className={`py-1 px-1.5 rounded-lg border text-[9px] font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                        : 'bg-black/40 border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Auto-export toggle */}
        <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/[0.025] border border-white/10 cursor-pointer hover:border-amber-500/30 transition-colors">
          <span className="flex items-center gap-1.5 text-[10px] text-slate-200 font-medium">
            <Download className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Tự động xuất &amp; tải MP4 ngay sau khi dựng xong</span>
          </span>
          <input
            type="checkbox"
            checked={autoExportOnComplete}
            disabled={isRunningAutoPilot}
            onChange={(e) => onToggleAutoExport(e.target.checked)}
            className="accent-amber-500 w-3.5 h-3.5 cursor-pointer shrink-0"
          />
        </label>

        {/* Crypto Binance Square Video Auto-Publish Toggle */}
        {isCryptoMode && onToggleAutoPublishBinanceSquare && (
          <label className="flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl bg-amber-500/[0.08] border border-amber-400/35 cursor-pointer hover:border-amber-400/60 transition-colors">
            <span className="flex items-start gap-2 min-w-0">
              <Video className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span className="min-w-0 block">
                <span className="text-[10.5px] font-bold text-amber-200 leading-snug block">
                  Tự động đăng Video MP4 lên Binance Square
                </span>
                <span className="text-[9px] text-amber-100/75 leading-snug block mt-0.5">
                  Tiêu đề chuẩn SEO quốc tế (&lt;500 ký tự) + 4 Hashtag · Tự trích xuất ảnh bìa
                </span>
              </span>
            </span>
            <input
              type="checkbox"
              checked={autoPublishBinanceSquare}
              disabled={isRunningAutoPilot}
              onChange={(e) => onToggleAutoPublishBinanceSquare(e.target.checked)}
              className="accent-amber-400 w-3.5 h-3.5 cursor-pointer shrink-0"
            />
          </label>
        )}
      </div>

      {/* Primary Action Button */}
      <div className="flex items-center gap-2">
        <button
          id="start-autopilot-btn"
          type="button"
          onClick={onStartAutoPilot}
          disabled={!hasVideo || isBusy || isRunningAutoPilot}
          className={`flex-1 py-3 px-3.5 rounded-xl font-sans font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
            isRunningAutoPilot
              ? 'bg-amber-500/20 border border-amber-400/50 text-amber-200 cursor-wait'
              : !hasVideo || isBusy
                ? 'bg-slate-900 border border-white/10 text-slate-500 cursor-not-allowed'
                : 'bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 text-black hover:brightness-105 shadow-[0_4px_20px_rgba(245,158,11,0.3)] active:scale-[0.99]'
          }`}
        >
          {isRunningAutoPilot ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin text-amber-300 shrink-0" />
              <span>ĐANG TỰ ĐỘNG DỰNG ({doneCount}/{stages.length})...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-black shrink-0" />
              <span>EDIT VIDEO TỰ ĐỘNG A–Z (1-CLICK)</span>
            </>
          )}
        </button>

        {isRunningAutoPilot && (
          <button
            type="button"
            onClick={onCancelAutoPilot}
            className="px-3 py-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
            title="Dừng tiến trình Auto-Pilot"
          >
            <Square className="w-3.5 h-3.5 fill-rose-300" />
            <span>Dừng</span>
          </button>
        )}
      </div>

      {/* 5-Stage Pipeline Tracker */}
      {hasStarted && (
        <div className="space-y-1.5 pt-1 border-t border-white/10">
          {stages.map((stage) => {
            const isRunning = stage.status === 'running';
            const isDone = stage.status === 'done';
            const isErr = stage.status === 'error';
            const isSkipped = stage.status === 'skipped';

            return (
              <div
                key={stage.id}
                className={`px-2.5 py-2 rounded-xl border flex items-start gap-2 transition-all ${
                  isRunning
                    ? 'bg-amber-500/10 border-amber-400/45'
                    : isDone
                      ? 'bg-emerald-500/[0.06] border-emerald-500/25'
                      : isErr
                        ? 'bg-rose-500/10 border-rose-500/35'
                        : 'bg-black/40 border-white/5 opacity-60'
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {isRunning ? (
                    <RefreshCw className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                  ) : isDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : isErr ? (
                    <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-slate-600 inline-flex items-center justify-center text-[7.5px] font-mono text-slate-400">
                      {stage.stepNumber}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold truncate ${
                        isRunning
                          ? 'text-amber-300'
                          : isDone
                            ? 'text-emerald-300'
                            : isErr
                              ? 'text-rose-300'
                              : 'text-slate-300'
                      }`}
                    >
                      {stage.stepNumber}. {stage.title}
                    </span>
                    <span className="text-[8.5px] font-mono uppercase text-slate-400 shrink-0">
                      {isRunning
                        ? 'Đang chạy'
                        : isDone
                          ? 'Xong'
                          : isErr
                            ? 'Lỗi'
                            : isSkipped
                              ? 'Bỏ qua'
                              : 'Chờ'}
                    </span>
                  </div>
                  <p className="text-[9.5px] text-slate-400 leading-snug mt-0.5 line-clamp-2">
                    {stage.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {errorNote && (
        <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[10px] text-rose-200 leading-relaxed flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
            <span className="break-words">{errorNote}</span>
          </div>
          {!isRunningAutoPilot && hasVideo && !isBusy && (
            <button
              type="button"
              onClick={onStartAutoPilot}
              className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-[10px] font-bold shrink-0 cursor-pointer"
            >
              Thử lại
            </button>
          )}
        </div>
      )}

      {allCompleted && summaryNote && (
        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[10px] text-emerald-200 leading-relaxed flex items-start gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
          <span>{summaryNote}</span>
        </div>
      )}

      {binancePublishResult && (
        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-400/35 text-[10px] space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-emerald-300 font-bold inline-flex items-center gap-1">
              <Video className="w-3 h-3 text-emerald-400 shrink-0" />
              <span>
                Video Binance Square #{binancePublishResult.postId} · {binancePublishResult.charCount}/500 ký tự
              </span>
            </span>
            <a
              href={binancePublishResult.postUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-300 hover:text-amber-200 font-bold inline-flex items-center gap-1 underline underline-offset-2 shrink-0"
            >
              <span>Mở Video</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <div className="text-slate-100 font-semibold truncate">{binancePublishResult.seoTitle}</div>
          <div className="text-cyan-300 font-mono">{binancePublishResult.hashtags.join(' ')}</div>
        </div>
      )}

      {!binancePublishResult && binancePublishNotice && (
        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[10.5px] text-amber-100 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="break-words">{binancePublishNotice}</span>
          {onRetryAutoPublishBinanceSquare && (
            <button
              type="button"
              onClick={onRetryAutoPublishBinanceSquare}
              className="w-full sm:w-auto px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black text-[10px] font-bold shrink-0 cursor-pointer text-center"
            >
              Thử đăng Video lại
            </button>
          )}
        </div>
      )}
    </div>
  );
};
