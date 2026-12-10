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

/**
 * Field-level Differential Undo/Redo History Engine (P0):
 * Stores compact reversible deltas + memory byte caps instead of full deep state clones.
 */
export interface DiffDelta<T> {
  undo: (current: T) => T;
  redo: (current: T) => T;
  byteSize: number;
  coalesceKey?: string;
}

export interface DiffHistoryState<T> {
  past: DiffDelta<T>[];
  present: T;
  future: DiffDelta<T>[];
  totalBytes: number;
  lastCoalesceKey?: string;
  lastCoalesceAt?: number;
}

export interface DiffCodec<T> {
  isEqual: (a: T, b: T) => boolean;
  computeDelta: (prev: T, next: T) => {
    undo: (current: T) => T;
    redo: (current: T) => T;
    byteSize: number;
  };
}

export interface PushDiffOptions {
  coalesceKey?: string;
  now?: number;
  coalesceMs?: number;
  maxPast?: number;
  maxMemoryBytes?: number;
}

const DEFAULT_DIFF_MAX_PAST = 80;
const DEFAULT_MAX_HISTORY_BYTES = 8 * 1024 * 1024; // 8 MB delta cap

export function createDiffHistory<T>(initial: T): DiffHistoryState<T> {
  return {
    past: [],
    present: initial,
    future: [],
    totalBytes: 0,
  };
}

export function canDiffUndo<T>(state: DiffHistoryState<T>): boolean {
  return state.past.length > 0;
}

export function canDiffRedo<T>(state: DiffHistoryState<T>): boolean {
  return state.future.length > 0;
}

function trimDiffPast<T>(
  past: DiffDelta<T>[],
  future: DiffDelta<T>[],
  maxPast: number,
  maxMemoryBytes: number
): { past: DiffDelta<T>[]; totalBytes: number } {
  let nextPast = past;
  if (nextPast.length > maxPast) {
    nextPast = nextPast.slice(nextPast.length - maxPast);
  }

  let totalBytes =
    nextPast.reduce((acc, d) => acc + d.byteSize, 0) +
    future.reduce((acc, d) => acc + d.byteSize, 0);

  while (totalBytes > maxMemoryBytes && nextPast.length > 1) {
    const removed = nextPast[0];
    nextPast = nextPast.slice(1);
    totalBytes -= removed.byteSize;
  }

  return { past: nextPast, totalBytes };
}

export function pushDiffHistory<T>(
  state: DiffHistoryState<T>,
  next: T,
  codec: DiffCodec<T>,
  options?: PushDiffOptions
): DiffHistoryState<T> {
  if (codec.isEqual(state.present, next)) {
    return state;
  }

  const coalesceKey = options?.coalesceKey;
  const now = options?.now ?? Date.now();
  const coalesceMs = options?.coalesceMs ?? DEFAULT_COALESCE_MS;
  const maxPast = options?.maxPast ?? DEFAULT_DIFF_MAX_PAST;
  const maxMemoryBytes = options?.maxMemoryBytes ?? DEFAULT_MAX_HISTORY_BYTES;

  const shouldCoalesce =
    Boolean(coalesceKey) &&
    state.lastCoalesceKey === coalesceKey &&
    typeof state.lastCoalesceAt === 'number' &&
    now - state.lastCoalesceAt <= coalesceMs &&
    state.past.length > 0;

  if (shouldCoalesce) {
    // Reconstruct the anchor state before the ongoing coalesced drag/slider gesture
    const lastDelta = state.past[state.past.length - 1];
    const anchorState = lastDelta.undo(state.present);

    if (codec.isEqual(anchorState, next)) {
      const nextPast = state.past.slice(0, -1);
      const { past, totalBytes } = trimDiffPast(nextPast, [], maxPast, maxMemoryBytes);
      return {
        past,
        present: next,
        future: [],
        totalBytes,
      };
    }

    const coalescedDelta = codec.computeDelta(anchorState, next);
    const nextPast = [
      ...state.past.slice(0, -1),
      { ...coalescedDelta, coalesceKey },
    ];
    const { past, totalBytes } = trimDiffPast(nextPast, [], maxPast, maxMemoryBytes);
    return {
      past,
      present: next,
      future: [],
      totalBytes,
      lastCoalesceKey: coalesceKey,
      lastCoalesceAt: now,
    };
  }

  const delta = codec.computeDelta(state.present, next);
  const nextPast = [...state.past, { ...delta, coalesceKey }];
  const { past, totalBytes } = trimDiffPast(nextPast, [], maxPast, maxMemoryBytes);

  return {
    past,
    present: next,
    future: [],
    totalBytes,
    lastCoalesceKey: coalesceKey,
    lastCoalesceAt: coalesceKey ? now : undefined,
  };
}

export function replaceDiffPresent<T>(
  state: DiffHistoryState<T>,
  next: T
): DiffHistoryState<T> {
  return {
    ...state,
    present: next,
  };
}

export function undoDiffHistory<T>(state: DiffHistoryState<T>): DiffHistoryState<T> {
  if (state.past.length === 0) return state;
  const lastDelta = state.past[state.past.length - 1];
  const prevPresent = lastDelta.undo(state.present);
  return {
    past: state.past.slice(0, -1),
    present: prevPresent,
    future: [lastDelta, ...state.future],
    totalBytes: state.totalBytes,
  };
}

export function redoDiffHistory<T>(state: DiffHistoryState<T>): DiffHistoryState<T> {
  if (state.future.length === 0) return state;
  const [nextDelta, ...restFuture] = state.future;
  const nextPresent = nextDelta.redo(state.present);
  return {
    past: [...state.past, nextDelta],
    present: nextPresent,
    future: restFuture,
    totalBytes: state.totalBytes,
  };
}
