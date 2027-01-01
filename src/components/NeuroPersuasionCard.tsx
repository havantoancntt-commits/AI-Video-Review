import React, { useState } from 'react';
import {
  Brain,
  Check,
  Copy,
  RefreshCw,
  ShieldCheck,
  Lightbulb,
  Target,
  Zap,
} from 'lucide-react';
import type { NeuroPersuasionBlueprint, ReviewAnalysisMode } from '../types';

interface NeuroPersuasionCardProps {
  blueprint: NeuroPersuasionBlueprint;
  reviewMode?: ReviewAnalysisMode;
  language?: 'vi' | 'en';
  onSeekToTime?: (seconds: number) => void;
  onRescanEditedScript?: () => void;
}

function parseStageTimestampSec(stageSec: string): number | null {
  const match = String(stageSec || '').match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const mins = parseInt(match[1], 10);
  const secs = parseInt(match[2], 10);
  if (!Number.isFinite(mins) || !Number.isFinite(secs)) return null;
  return mins * 60 + secs;
}

function getScoreToneClass(score: number): { bar: string; text: string } {
  if (score >= 82) {
    return { bar: 'bg-emerald-400', text: 'text-emerald-300' };
  }
  if (score >= 66) {
    return { bar: 'bg-amber-400', text: 'text-amber-300' };
  }
  return { bar: 'bg-rose-400', text: 'text-rose-300' };
}

export const NeuroPersuasionCard: React.FC<NeuroPersuasionCardProps> = ({
  blueprint,
  reviewMode = 'product',
  language = 'vi',
  onSeekToTime,
  onRescanEditedScript,
}) => {
  const [copied, setCopied] = useState(false);
  const isEn = language === 'en';
  const scores = blueprint.persuasionScores;

  const metrics: Array<{ key: string; label: string; value: number }> = [
    { key: 'attentionHook3s', label: isEn ? '3s Attention Interrupt' : 'Ngắt nhiễu 3s đầu', value: scores.attentionHook3s },
    { key: 'sensoryActivation', label: isEn ? 'VAK Mirror Neurons' : 'Đa giác quan VAK', value: scores.sensoryActivation },
    { key: 'trustCredibility', label: isEn ? 'Trust & Pratfall Candor' : 'Tin cậy & Pratfall', value: scores.trustCredibility },
    { key: 'valueContrast', label: isEn ? 'Value & Risk Contrast' : 'Tương phản Giá trị', value: scores.valueContrast },
    { key: 'emotionalPeakEnd', label: isEn ? 'Peak–End Memory Arc' : 'Đỉnh–Cuối cảm xúc', value: scores.emotionalPeakEnd },
    { key: 'actionClarity', label: isEn ? 'Next-Step Clarity' : 'Điều hướng hành động', value: scores.actionClarity },
  ];

  const modeSubtitle =
    reviewMode === 'normal'
      ? isEn ? 'Organic Story Retention' : 'Giữ chân tự nhiên · Phi thương mại'
      : reviewMode === 'crypto'
        ? isEn ? 'Behavioral Finance · Anti-FOMO' : 'Tài chính hành vi · Chống FOMO'
        : reviewMode === 'civic'
          ? isEn ? 'Civic Empathy · Factual Reporting' : 'Đồng cảm công dân · Chuẩn mực'
          : reviewMode === 'realestate'
            ? isEn ? 'Spatial Immersion · Due Diligence' : 'Không gian sống · Thẩm định'
            : isEn ? 'Value Stack · Ethical Conversion' : 'Giá trị thật · Xóa rào cản';

  const overallTone = getScoreToneClass(scores.overallPersuasionScore);

  const handleCopyBlueprint = async () => {
    const lines = [
      `[${blueprint.frameworkName}] — Index: ${scores.overallPersuasionScore}/100`,
      blueprint.neuroStrategySummary,
      '',
      ...(blueprint.cognitiveTriggersApplied || []).map(
        (t) => `- [${t.stageSec}] ${t.triggerName} (${t.psychologicalPrinciple}): "${t.exactPhraseUsed}" -> ${t.intendedBrainEffect}`
      ),
      '',
      ...(blueprint.objectionHandlers || []).map(
        (o) => `* ${o.viewerDoubt} => ${o.neuroRebuttal}`
      ),
      '',
      `Upgrade Tip: ${blueprint.nextLevelImprovementTip}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in sandboxed iframe
    }
  };

  return (
    <section
      aria-label={isEn ? 'Neuro-Persuasion & Behavioral Architecture' : 'Phác Đồ Tâm Lý Học Thần Kinh & Thuyết Phục'}
      className="rounded-2xl bg-[#0c0d12] border border-white/10 p-4 sm:p-5 space-y-4 text-left"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-white/[0.07]">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-amber-400">
            <Brain className="w-4 h-4 shrink-0" />
            <h3 className="text-xs sm:text-sm font-bold tracking-wide text-slate-100 truncate">
              {blueprint.frameworkName}
            </h3>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            {isEn ? 'Neuro-Persuasion Architecture' : 'Kiến trúc Tâm lý học Thần kinh'}
            <span className="mx-1.5 text-slate-600">·</span>
            <span className="text-slate-300">{modeSubtitle}</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <div className="px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-baseline gap-1.5">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
              {isEn ? 'Neuro Score' : 'Chỉ số não bộ'}
            </span>
            <span className={`text-base font-bold font-mono tabular-nums ${overallTone.text}`}>
              {scores.overallPersuasionScore}
            </span>
            <span className="text-[10px] text-slate-500 font-mono">/100</span>
          </div>

          {onRescanEditedScript && (
            <button
              type="button"
              onClick={onRescanEditedScript}
              title={isEn ? 'Re-score current edited script' : 'Quét lại chỉ số theo kịch bản đang chỉnh sửa'}
              className="px-2.5 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-300 text-[11px] font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Rescan Script' : 'Quét lại kịch bản'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyBlueprint}
            className="px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-slate-300 text-[11px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? (isEn ? 'Copied' : 'Đã chép') : (isEn ? 'Copy' : 'Sao chép')}</span>
          </button>
        </div>
      </div>

      {/* Strategy Summary */}
      <p className="text-xs text-slate-300 leading-relaxed">
        {blueprint.neuroStrategySummary}
      </p>

      {/* 6 Cognitive Dimensions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {metrics.map((metric) => {
          const tone = getScoreToneClass(metric.value);
          return (
            <div
              key={metric.key}
              className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.07] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-300 truncate">{metric.label}</span>
                <span className={`text-xs font-bold font-mono tabular-nums ${tone.text}`}>
                  {metric.value}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${tone.bar}`}
                  style={{ width: `${Math.min(100, Math.max(8, metric.value))}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Triggers & Objection Handlers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Cognitive Triggers Applied */}
        <div className="p-3.5 rounded-xl bg-black/30 border border-white/[0.07] space-y-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-200">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span>{isEn ? 'Cognitive Triggers Detected' : 'Điểm Neo Kích Hoạt Thần Kinh'}</span>
          </div>
          <div className="space-y-2">
            {(blueprint.cognitiveTriggersApplied || []).map((trigger, idx) => {
              const sec = parseStageTimestampSec(trigger.stageSec);
              const canSeek = sec !== null && Boolean(onSeekToTime);
              return (
                <div
                  key={`${trigger.triggerName}_${idx}`}
                  className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.06] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] font-bold text-slate-100">
                      {trigger.triggerName}
                    </span>
                    {canSeek ? (
                      <button
                        type="button"
                        onClick={() => onSeekToTime?.(sec!)}
                        className="text-[10px] font-mono tabular-nums text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
                      >
                        {trigger.stageSec}
                      </button>
                    ) : (
                      <span className="text-[10px] font-mono tabular-nums text-slate-400">
                        {trigger.stageSec}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-amber-300/85 font-medium">
                    {trigger.psychologicalPrinciple}
                  </p>
                  {trigger.exactPhraseUsed && (
                    <p className="text-[11px] text-slate-200 italic leading-snug">
                      “{trigger.exactPhraseUsed}”
                    </p>
                  )}
                  <p className="text-[10px] text-slate-400 leading-relaxed">
                    {trigger.intendedBrainEffect}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Hidden Viewer Objections & Upgrade Tip */}
        <div className="space-y-3 flex flex-col justify-between">
          <div className="p-3.5 rounded-xl bg-black/30 border border-white/[0.07] space-y-2.5 flex-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-200">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isEn ? 'Implicit Viewer Objection Rebuttals' : 'Hóa Giải Rào Cản Ngầm Của Người Xem'}</span>
            </div>
            <div className="space-y-2">
              {(blueprint.objectionHandlers || []).map((item, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.06] space-y-1"
                >
                  <p className="text-[11px] font-semibold text-rose-300/90 flex items-start gap-1.5">
                    <Target className="w-3 h-3 shrink-0 mt-0.5 text-rose-400" />
                    <span>{item.viewerDoubt}</span>
                  </p>
                  <p className="text-[11px] text-slate-300 leading-relaxed pl-4">
                    {item.neuroRebuttal}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Actionable Next-Level Tip */}
          <div className="p-3 rounded-xl bg-amber-500/[0.05] border border-amber-500/20 flex items-start gap-2.5">
            <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                {isEn ? 'Next-Level Optimization Tip' : 'Đòn Nâng Cấp Thuyết Phục Đề Xuất'}
              </p>
              <p className="text-[11px] text-slate-200 leading-relaxed">
                {blueprint.nextLevelImprovementTip}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
