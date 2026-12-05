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

  useEffect(() => {
    if (!editing) {
      setDraft(String(value));
    }
  }, [value, editing]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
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
      <span data-testid={testId} className={className}>
        {displayText ?? `${value}${unit}`}
      </span>
    );
  }

  if (editing) {
    return (
      <span className="inline-flex items-center gap-1">
        <input
          ref={inputRef}
          type="text"
          inputMode={step < 1 || min < 0 ? 'decimal' : 'numeric'}
          value={draft}
          aria-label={`自訂${ariaLabel}`}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitAndClose}
          onKeyDown={handleKeyDown}
          className="w-14 rounded border border-brand bg-white px-1.5 py-0.5 text-right text-xs font-semibold text-slate-900 font-mono-tabular focus:outline-none focus:ring-2 focus:ring-brand-ring"
        />
        {unit && (
          <span className="text-xs font-medium text-slate-500 font-mono-tabular">{unit.trim()}</span>
        )}
      </span>
    );
  }

  return (
    <button
      type="button"
      data-testid={testId}
      onClick={() => {
        setDraft(String(value));
        setEditing(true);
      }}
      title="點擊自訂數值"
      aria-label={`${ariaLabel}目前為 ${displayText ?? `${value}${unit}`}，點擊可自訂數值`}
      className={`${className} rounded px-1 -mx-1 border-b border-dashed border-slate-300 hover:border-brand hover:bg-brand-soft/60 hover:text-brand-strong transition-colors cursor-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand`}
    >
      {displayText ?? `${value}${unit}`}
    </button>
  );
}
