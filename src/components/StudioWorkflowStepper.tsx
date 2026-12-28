import React from 'react';
import {
  ArrowRight,
  Check,
  AlertCircle,
} from 'lucide-react';
import type {
  SmartProductionAudit,
  WorkflowNextActionId,
} from '../smartStudioEngine';

interface StudioWorkflowStepperProps {
  audit: SmartProductionAudit;
  onJumpToStage: (stageId: 'source' | 'analysis' | 'voice_sub' | 'export') => void;
  onTriggerNextAction: (actionId: WorkflowNextActionId) => void;
  isActionBusy?: boolean;
}

export const StudioWorkflowStepper: React.FC<StudioWorkflowStepperProps> = ({
  audit,
  onJumpToStage,
  onTriggerNextAction,
  isActionBusy = false,
}) => {
  const isCompleted = audit.nextBestActionId === 'completed';

  return (
    <section
      aria-label="Tiến trình sản xuất Studio"
      className="w-full max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 pt-2 pb-1 relative z-10"
    >
      <div className="bg-studio-surface bg-[#0f1116] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-3.5 sm:px-4 py-2 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
          {/* Calm Unboxed 4-Stage Navigation Rail */}
          <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto scrollbar-none min-w-0">
            <span className="text-[11px] font-mono font-semibold tabular-nums text-amber-400 pr-2.5 mr-1 border-r border-white/[0.08] shrink-0">
              {audit.completionPercent}%
            </span>

            {audit.stages.map((stage) => {
              const isDone = stage.state === 'done';
              const isActive = stage.state === 'active';
              const isAttention = stage.state === 'attention';

              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => onJumpToStage(stage.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-left transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-white/[0.07] text-white'
                      : isDone
                        ? 'text-slate-200 hover:bg-white/[0.04]'
                        : isAttention
                          ? 'text-amber-300 hover:bg-amber-500/10'
                          : 'text-slate-500 hover:text-slate-300 hover:bg-white/[0.03]'
                  }`}
                >
                  {isDone ? (
                    <span className="w-4 h-4 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 stroke-[2.75]" />
                    </span>
                  ) : isAttention ? (
                    <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  ) : (
                    <span
                      className={`w-4 h-4 rounded-full text-[10px] font-mono font-semibold tabular-nums flex items-center justify-center shrink-0 ${
                        isActive
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white/[0.06] text-slate-400'
                      }`}
                    >
                      {stage.stepNumber}
                    </span>
                  )}
                  <span className="text-[11.5px] font-medium">
                    {stage.label}
                  </span>
                  <span className="hidden xl:inline text-[10.5px] font-mono tabular-nums text-slate-500">
                    {stage.detail}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Single Clean Primary Next-Step Control */}
          <div className="flex items-center justify-between lg:justify-end gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 border-white/[0.06] shrink-0">
            <p className="text-[11px] text-slate-400 truncate max-w-[260px] sm:max-w-[340px]">
              {audit.nextBestActionHint}
            </p>
            <button
              type="button"
              disabled={isActionBusy}
              onClick={() => onTriggerNextAction(audit.nextBestActionId)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                isCompleted
                  ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              <span>{audit.nextBestActionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>

        {/* Hairline Completion Progress Track */}
        <div className="h-[2px] w-full bg-white/[0.04]">
          <div
            className={`h-full transition-all duration-300 ${
              isCompleted ? 'bg-emerald-400' : 'bg-amber-500'
            }`}
            style={{ width: `${Math.max(2, Math.min(100, audit.completionPercent))}%` }}
          />
        </div>
      </div>
    </section>
  );
};
