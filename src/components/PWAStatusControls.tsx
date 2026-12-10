import { useEffect, useState } from 'react';
import { MonitorDown, RefreshCw, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall, usePWAUpdate } from '../utils/usePWA';

export function PWAInstallButton() {
  const { canInstall, isInstalled, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || !canInstall) return null;

  const handleClick = async () => {
    const result = await promptInstall();
    if (result === 'ios') {
      setShowIOSGuide(true);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label="安裝 ClearMark 為桌面或行動應用程式"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-brand-strong bg-brand-soft border border-brand/30 rounded-lg hover:bg-brand-ring/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <MonitorDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">安裝桌面版</span>
        <span className="sm:hidden">安裝</span>
      </button>

      {showIOSGuide && (
        <div
          role="dialog"
          aria-label="iOS 主畫面安裝說明"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl border border-slate-200 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">安裝至主畫面</h3>
              <button
                type="button"
                aria-label="關閉說明"
                onClick={() => setShowIOSGuide(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              請點擊 Safari 底部工具列的「分享」圖示，再選擇「加入主畫面」即可像原生 App 般離線使用 ClearMark 水印工坊。
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg cursor-pointer"
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function PWAUpdateBanner() {
  const isOnline = useOnlineStatus();
  const { needRefresh, offlineReady, applyUpdate, dismissUpdate } = usePWAUpdate();

  useEffect(() => {
    if (!offlineReady) return;
    const timer = window.setTimeout(() => {
      dismissUpdate();
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [offlineReady, dismissUpdate]);

  if (!needRefresh && !offlineReady && isOnline) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-xs">
      {!isOnline && (
        <div
          role="status"
          className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-lg border border-slate-700"
        >
          <WifiOff className="w-3.5 h-3.5 text-brand shrink-0" aria-hidden="true" />
          <span>目前為離線模式，本機編輯與匯出仍可正常使用</span>
        </div>
      )}

      {offlineReady && !needRefresh && (
        <div
          role="status"
          className="flex items-center justify-between gap-2.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-lg"
        >
          <span>離線資源已快取完成</span>
          <button
            type="button"
            aria-label="關閉離線就緒通知"
            onClick={dismissUpdate}
            className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {needRefresh && (
        <div
          role="dialog"
          aria-label="應用程式版本更新通知"
          className="p-3 rounded-xl bg-white border border-slate-200 shadow-xl space-y-2"
        >
          <p className="text-xs font-semibold text-slate-900">
            有新版本與最新離線資源可用
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={dismissUpdate}
              className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              稍後
            </button>
            <button
              type="button"
              onClick={() => void applyUpdate()}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-md cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>立即更新</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
