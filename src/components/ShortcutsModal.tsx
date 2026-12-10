import { useEffect, useState } from 'react';
import { Keyboard, RotateCcw, X } from 'lucide-react';
import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_LABELS,
  ShortcutActionId,
  ShortcutBinding,
  ShortcutMap,
  formatShortcutBinding,
  normalizeShortcutKey,
} from '../utils/layersEngine';

interface ShortcutsModalProps {
  isOpen: boolean;
  shortcuts: ShortcutMap;
  onUpdateShortcut: (action: ShortcutActionId, binding: ShortcutBinding) => void;
  onResetShortcuts: () => void;
  onClose: () => void;
}

const MODIFIER_ONLY_KEYS = new Set(['Control', 'Meta', 'Shift', 'Alt']);
const SHORTCUT_ORDER: ShortcutActionId[] = [
  'undo',
  'redo',
  'duplicateLayer',
  'deleteLayer',
  'toggleLock',
  'toggleVisible',
  'nudgeUp',
  'nudgeDown',
  'nudgeLeft',
  'nudgeRight',
  'zoomIn',
  'zoomOut',
  'zoomReset',
  'exportAsset',
];

export default function ShortcutsModal({
  isOpen,
  shortcuts,
  onUpdateShortcut,
  onResetShortcuts,
  onClose,
}: ShortcutsModalProps) {
  const [recordingAction, setRecordingAction] = useState<ShortcutActionId | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setRecordingAction(null);
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (recordingAction) {
        if (MODIFIER_ONLY_KEYS.has(event.key)) return;
        event.preventDefault();
        event.stopPropagation();

        if (event.key === 'Escape') {
          setRecordingAction(null);
          return;
        }

        const nextBinding: ShortcutBinding = {
          key: normalizeShortcutKey(event.key),
          ...(event.ctrlKey || event.metaKey ? { mod: true } : {}),
          ...(event.shiftKey ? { shift: true } : {}),
          ...(event.altKey ? { alt: true } : {}),
        };
        onUpdateShortcut(recordingAction, nextBinding);
        setRecordingAction(null);
        return;
      }

      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [isOpen, onClose, onUpdateShortcut, recordingAction]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="快捷鍵與無障礙操作設定"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-brand" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-900">快捷鍵設定與操作說明</h2>
          </div>
          <button
            type="button"
            aria-label="關閉快捷鍵視窗"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-2">
          <p className="text-xs text-slate-500 pb-2">
            點擊右側按鍵按鈕後，直接按下想要的新組合鍵即可重新綁定（按 Esc 取消；Shift + 方向鍵可快速大步微調座標，空白鍵拖曳可平移畫布）。
          </p>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {SHORTCUT_ORDER.map((action) => {
              const isRecording = recordingAction === action;
              const binding = shortcuts[action] ?? DEFAULT_SHORTCUTS[action];
              return (
                <div
                  key={action}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white hover:bg-slate-50/70"
                >
                  <span className="text-xs font-medium text-slate-800">
                    {SHORTCUT_LABELS[action]}
                  </span>
                  <button
                    type="button"
                    data-testid={`shortcut-bind-${action}`}
                    onClick={() =>
                      setRecordingAction((curr) => (curr === action ? null : action))
                    }
                    className={`px-2.5 py-1 min-w-[104px] text-center text-xs font-semibold font-mono-tabular rounded-md border transition-colors cursor-pointer ${
                      isRecording
                        ? 'border-brand bg-brand-soft text-brand-strong animate-pulse'
                        : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-brand hover:text-brand-hover'
                    }`}
                  >
                    {isRecording ? '按下新組合鍵...' : formatShortcutBinding(binding)}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setRecordingAction(null);
              onResetShortcuts();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>恢復預設值</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  );
}
