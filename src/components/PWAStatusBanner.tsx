import React from 'react';
import { CheckCircle2, RefreshCw, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAAutoUpdate } from '../hooks/usePWAAutoUpdate';

/**
 * Calm, safe-area-aware status indicator for:
 *  - Offline connectivity mode
 *  - Automatic background PWA update sync prompt
 *  - Brief offline-ready confirmation
 */
export const PWAStatusBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { needRefresh, offlineReady, applyUpdate, dismissUpdate } = usePWAAutoUpdate();

  if (isOnline && !needRefresh && !offlineReady) {
    return null;
  }

  return (
    <div
      className="fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-[95] flex flex-col items-center gap-2 px-3 w-full max-w-md pointer-events-none"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {!isOnline && (
        <div className="pointer-events-auto flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#1a1409]/95 border border-amber-500/45 text-amber-200 text-[11.5px] font-semibold shadow-2xl backdrop-blur-md">
          <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Ngoại tuyến · Đang dùng dữ liệu đã lưu</span>
        </div>
      )}

      {needRefresh && (
        <div className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[#0d1522]/95 border border-sky-400/45 text-slate-100 text-[11.5px] font-medium shadow-2xl backdrop-blur-md">
          <RefreshCw className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span className="whitespace-nowrap">Đã có bản cập nhật mới</span>
          <button
            type="button"
            onClick={() => void applyUpdate()}
            className="px-2.5 py-1 rounded-full bg-amber-500 hover:bg-amber-400 text-[#090a0d] text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors"
          >
            Cập nhật ngay
          </button>
          <button
            type="button"
            onClick={dismissUpdate}
            className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
            aria-label="Để sau"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {offlineReady && !needRefresh && isOnline && (
        <div className="pointer-events-auto flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#091813]/95 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold shadow-xl backdrop-blur-md">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>Sẵn sàng dùng nhanh &amp; tự đồng bộ</span>
        </div>
      )}
    </div>
  );
};
