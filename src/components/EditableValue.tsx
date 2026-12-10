import { KeyboardEvent, useEffect, useRef, useState } from 'react';
import { parseNumericInput } from '../utils/layersEngine';

interface EditableValueProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  displayText?: string;
  ariaLabel: string;
  disabled?: boolean;
  testId?: string;
  className?: string;
  onCommit: (nextValue: number) => void;
}

export function EditableValue({
  value,
  min,
  max,
  step = 1,
  unit = '',
  displayText,
  ariaLabel,
  disabled = false,
  testId,
  className = 'text-sm font-semibold text-slate-800 font-mono-tabular',
  onCommit,
}: EditableValueProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isCompact = className.includes('text-xs');
  const heightClass = isCompact ? 'h-6' : 'h-7';
  const boxWidthClass = displayText ? 'min-w-[4.75rem]' : 'w-[4.75rem]';

  useEffect(() => {
    if (!editing) {
      setDraft(String(value));
    }
  }, [value, editing]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus({ preventScroll: true });
      inputRef.current.select();
    }
  }, [editing]);

  const commitAndClose = () => {
    const parsed = parseNumericInput(draft, min, max, step);
    if (parsed !== null && parsed !== value) {
      onCommit(parsed);
    }
    setEditing(false);
  };

  const cancelEdit = () => {
    setDraft(String(value));
    setEditing(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitAndClose();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEdit();
    }
  };

  if (disabled) {
    return (
      <span
        data-testid={testId}
        className={`${className} inline-flex items-center justify-end ${heightClass} ${boxWidthClass} shrink-0 whitespace-nowrap`}
      >
        {displayText ?? `${value}${unit}`}
      </span>
    );
  }

  if (editing) {
    return (
      <span
        className={`inline-flex items-center justify-end gap-1 ${heightClass} ${boxWidthClass} shrink-0`}
      >
        <input
          ref={inputRef}
          type="text"
          inputMode={step < 1 || min < 0 ? 'decimal' : 'numeric'}
          value={draft}
          aria-label={`自訂${ariaLabel}`}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitAndClose}
          onKeyDown={handleKeyDown}
          className={`${heightClass} w-12 rounded border border-brand bg-white px-1.5 py-0 text-right ${
            isCompact ? 'text-xs' : 'text-sm'
          } font-semibold text-slate-900 font-mono-tabular leading-none focus:outline-none focus:ring-2 focus:ring-brand-ring`}
        />
        {unit && (
          <span
            className={`${
              isCompact ? 'text-xs' : 'text-sm'
            } font-medium text-slate-500 font-mono-tabular leading-none shrink-0`}
          >
            {unit.trim()}
          </span>
        )}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center justify-end ${heightClass} ${boxWidthClass} shrink-0`}>
      <button
        type="button"
        data-testid={testId}
        onClick={() => {
          setDraft(String(value));
          setEditing(true);
        }}
        title="點擊自訂數值"
        aria-label={`${ariaLabel}目前為 ${displayText ?? `${value}${unit}`}，點擊可自訂數值`}
        className={`${className} ${heightClass} inline-flex items-center justify-end px-1 rounded border-b border-dashed border-slate-300 hover:border-brand hover:bg-brand-soft/60 hover:text-brand-strong transition-colors cursor-text whitespace-nowrap leading-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand`}
      >
        {displayText ?? `${value}${unit}`}
      </button>
    </span>
  );
}
