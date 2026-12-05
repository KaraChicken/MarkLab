export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
  lastCoalesceKey?: string;
  lastCoalesceAt?: number;
}

export interface PushHistoryOptions<T> {
  coalesceKey?: string;
  now?: number;
  coalesceMs?: number;
  maxPast?: number;
  isEqual?: (a: T, b: T) => boolean;
}

const DEFAULT_COALESCE_MS = 650;
const DEFAULT_MAX_PAST = 50;

export function createHistoryState<T>(initial: T): HistoryState<T> {
  return {
    past: [],
    present: initial,
    future: [],
  };
}

export function canUndo<T>(state: HistoryState<T>): boolean {
  return state.past.length > 0;
}

export function canRedo<T>(state: HistoryState<T>): boolean {
  return state.future.length > 0;
}

export function pushHistoryState<T>(
  state: HistoryState<T>,
  next: T,
  options?: PushHistoryOptions<T>
): HistoryState<T> {
  const isEqual = options?.isEqual ?? Object.is;
  if (isEqual(state.present, next)) {
    return state;
  }

  const coalesceKey = options?.coalesceKey;
  const now = options?.now ?? Date.now();
  const coalesceMs = options?.coalesceMs ?? DEFAULT_COALESCE_MS;
  const maxPast = options?.maxPast ?? DEFAULT_MAX_PAST;

  const shouldCoalesce =
    Boolean(coalesceKey) &&
    state.lastCoalesceKey === coalesceKey &&
    typeof state.lastCoalesceAt === 'number' &&
    now - state.lastCoalesceAt <= coalesceMs &&
    state.past.length > 0;

  if (shouldCoalesce) {
    const previousEntry = state.past[state.past.length - 1];
    if (isEqual(previousEntry, next)) {
      return {
        past: state.past.slice(0, -1),
        present: next,
        future: [],
      };
    }

    return {
      past: state.past,
      present: next,
      future: [],
      lastCoalesceKey: coalesceKey,
      lastCoalesceAt: now,
    };
  }

  const nextPast =
    state.past.length >= maxPast
      ? [...state.past.slice(state.past.length - maxPast + 1), state.present]
      : [...state.past, state.present];

  return {
    past: nextPast,
    present: next,
    future: [],
    lastCoalesceKey: coalesceKey,
    lastCoalesceAt: coalesceKey ? now : undefined,
  };
}

export function replacePresentState<T>(state: HistoryState<T>, next: T): HistoryState<T> {
  return {
    ...state,
    present: next,
  };
}

export function undoHistoryState<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function redoHistoryState<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) return state;
  const [next, ...restFuture] = state.future;
  return {
    past: [...state.past, state.present],
    present: next,
    future: restFuture,
  };
}
