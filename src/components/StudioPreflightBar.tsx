import React from 'react';
import { CheckCircle2, AlertCircle, ShieldCheck, SlidersHorizontal, Volume2 } from 'lucide-react';
import { ExportQualityTier, SubtitleSegment, TTSVoiceOption } from '../types';
import { analyzeSubtitleReadability } from '../smartStudioEngine';

interface StudioPreflightBarProps {
  hasVideo: boolean;
  videoDurationSec: number;
  hasAudio: boolean;
  isGeneratingTTS: boolean;
  activeVoice: TTSVoiceOption;
  emotionIntensity: number;
  speechFitStatus: 'perfect' | 'too-fast' | 'too-slow';
  isAutoSpeedEnabled: boolean;
  subtitleCount: number;
  subtitleSegments?: SubtitleSegment[];
  onRebalanceSubtitles?: () => void;
  showHookBanner: boolean;
  hookBannerDuration: number;
  exportResolution: '4k' | '1080p' | '720p';
  exportBitratePreset: ExportQualityTier;
  onGenerateVoiceover: () => void;
  onEnableAutoSync: () => void;
  onToggleSafeZone: () => void;
  showSafeZoneOverlay: boolean;
  complianceScore?: number;
  complianceStatus?: 'SAFE' | 'WARNING' | 'HIGH_RISK';
  onOpenComplianceFix?: () => void;
  showSmartBadges?: boolean;
  onDisableSmartBadges?: () => void;
}

export const StudioPreflightBar: React.FC<StudioPreflightBarProps> = ({
  hasVideo,
  videoDurationSec,
  hasAudio,
  isGeneratingTTS,
  activeVoice,
  emotionIntensity,
  speechFitStatus,
  isAutoSpeedEnabled,
  subtitleCount,
  subtitleSegments = [],
  onRebalanceSubtitles,
  showHookBanner,
  hookBannerDuration,
  exportResolution,
  exportBitratePreset,
  onGenerateVoiceover,
  onEnableAutoSync,
  onToggleSafeZone,
  showSafeZoneOverlay,
  complianceScore = 100,
  complianceStatus = 'SAFE',
  onOpenComplianceFix,
  showSmartBadges = false,
  onDisableSmartBadges,
}) => {
  const subAudit = analyzeSubtitleReadability(subtitleSegments, videoDurationSec);
  const hasSubtitleTimingIssue =
    subtitleCount > 0 && subtitleSegments.length > 0 && subAudit.status === 'needs_tuning';

  const checks = [
    {
      id: 'video',
      label: 'Video nguồn 9:16',
      ok: hasVideo && videoDurationSec > 0,
      detail: hasVideo ? `${videoDurationSec.toFixed(1)}s sẵn sàng` : 'Chưa có clip',
    },
    {
      id: 'tts',
      label: 'Giọng Sài Gòn WAV',
      ok: hasAudio,
      detail: hasAudio
        ? `${activeVoice.name} · Cảm xúc ${emotionIntensity}%`
        : 'Chưa tổng hợp WAV',
      actionLabel: hasAudio ? undefined : isGeneratingTTS ? 'Đang tạo...' : 'Tạo giọng ngay',
      onAction: hasAudio || isGeneratingTTS ? undefined : onGenerateVoiceover,
    },
    {
      id: 'sync',
      label: 'Nhịp Auto-Sync',
      ok: speechFitStatus === 'perfect' || isAutoSpeedEnabled,
      detail:
        speechFitStatus === 'perfect'
          ? 'Khớp thời lượng'
          : isAutoSpeedEnabled
            ? 'Auto-Sync đang bật'
            : speechFitStatus === 'too-slow'
              ? 'Lời thoại dài hơn video'
              : 'Lời thoại hơi ngắn',
      actionLabel:
        speechFitStatus !== 'perfect' && !isAutoSpeedEnabled ? 'Khớp Auto-Sync' : undefined,
      onAction:
        speechFitStatus !== 'perfect' && !isAutoSpeedEnabled ? onEnableAutoSync : undefined,
    },
    {
      id: 'sub_hook',
      label: 'Phụ đề & Nhịp đọc',
      ok: subtitleCount > 0 && !hasSubtitleTimingIssue,
      detail: hasSubtitleTimingIssue
        ? subAudit.headlineVi
        : `${subtitleCount} câu${subAudit.averageCps > 0 ? ` · ${subAudit.averageCps.toFixed(1)} CPS` : ''} · ${showHookBanner ? `Hook ${hookBannerDuration.toFixed(1)}s` : 'Không Hook'}${showSmartBadges ? ' · Thẻ Smart' : ''}`,
      actionLabel:
        hasSubtitleTimingIssue && onRebalanceSubtitles
          ? 'Cân nhịp sub'
          : showSmartBadges && onDisableSmartBadges
            ? 'Tắt thẻ'
            : undefined,
      onAction:
        hasSubtitleTimingIssue && onRebalanceSubtitles
          ? onRebalanceSubtitles
          : showSmartBadges
            ? onDisableSmartBadges
            : undefined,
    },
    {
      id: 'policy',
      label: 'Chính sách TikTok Shop',
      ok: complianceStatus !== 'HIGH_RISK',
      detail:
        complianceStatus === 'SAFE'
          ? `${complianceScore}/100 Sạch chuẩn`
          : complianceStatus === 'WARNING'
            ? `${complianceScore}/100 Lưu ý nhẹ`
            : `${complianceScore}/100 Rủi ro cao`,
      actionLabel: complianceStatus !== 'SAFE' && onOpenComplianceFix ? 'Chuẩn hóa' : undefined,
      onAction: complianceStatus !== 'SAFE' ? onOpenComplianceFix : undefined,
    },
    {
      id: 'spec',
      label: 'Thông số TikTok MP4',
      ok: true,
      detail: `${exportResolution === '720p' ? '720×1280' : '1080×1920'} · ${
        exportBitratePreset === 'premium'
          ? '12 Mbps'
          : exportBitratePreset === 'high'
            ? '10 Mbps'
            : '8 Mbps'
      } · CFR 30fps`,
    },
  ];

  const readyCount = checks.filter((c) => c.ok).length;
  const allReady = readyCount === checks.length;

  return (
    <div className="bg-studio-subtle bg-[#070709] border border-white/10 rounded-2xl p-3 space-y-2.5 text-left">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <ShieldCheck className={`w-4 h-4 shrink-0 ${allReady ? 'text-emerald-400' : 'text-amber-400'}`} />
          <span className="text-[11px] font-bold tracking-wide text-slate-200 uppercase">
            Kiểm Tra Tiền Xuất Bản (Pre-Flight)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSafeZone}
            className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              showSafeZoneOverlay
                ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
                : 'bg-white/5 border-white/10 text-slate-300 hover:border-white/25'
            }`}
            title="Hiển thị khung vùng an toàn TikTok/Reels 9:16 trên trình phát"
          >
            {showSafeZoneOverlay ? 'Ẩn Safe-Zone 9:16' : 'Hiện Safe-Zone 9:16'}
          </button>

          <span
            className={`text-[10px] font-mono tabular-nums font-bold px-2 py-0.5 rounded-md border whitespace-nowrap ${
              allReady
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            }`}
          >
            {readyCount}/{checks.length} Đạt
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {checks.map((item) => (
          <div
            key={item.id}
            className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 ${
              item.ok
                ? 'bg-emerald-500/[0.03] border-emerald-500/15'
                : 'bg-amber-500/[0.04] border-amber-500/20'
            }`}
          >
            <div className="flex items-start gap-2 min-w-0">
              {item.ok ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-slate-200 truncate">{item.label}</p>
                <p className="text-[9.5px] font-mono tabular-nums text-slate-400 truncate">
                  {item.detail}
                </p>
              </div>
            </div>

            {item.actionLabel && item.onAction && (
              <button
                type="button"
                onClick={item.onAction}
                className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-[9.5px] font-bold shrink-0 cursor-pointer flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                {item.id === 'tts' ? (
                  <Volume2 className="w-3 h-3" />
                ) : (
                  <SlidersHorizontal className="w-3 h-3" />
                )}
                <span>{item.actionLabel}</span>
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
