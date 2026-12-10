import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canRedo,
  canUndo,
  createHistoryState,
  pushHistoryState,
  redoHistoryState,
  replacePresentState,
  undoHistoryState,
} from './historyState';

interface SampleConfig {
  fontSize: number;
  text: string;
}

const isEqualSample = (a: SampleConfig, b: SampleConfig) =>
  a.fontSize === b.fontSize && a.text === b.text;

test('initial history state cannot undo or redo', () => {
  const initial = createHistoryState<SampleConfig>({ fontSize: 48, text: 'A' });
  assert.equal(canUndo(initial), false);
  assert.equal(canRedo(initial), false);
  assert.deepEqual(undoHistoryState(initial), initial);
  assert.deepEqual(redoHistoryState(initial), initial);
});

test('push, undo, and redo restore previous states and clear future on new branch', () => {
  let state = createHistoryState<SampleConfig>({ fontSize: 48, text: 'A' });
  state = pushHistoryState(state, { fontSize: 64, text: 'A' }, { isEqual: isEqualSample });
  state = pushHistoryState(state, { fontSize: 64, text: 'B' }, { isEqual: isEqualSample });

  assert.equal(canUndo(state), true);
  assert.equal(canRedo(state), false);
  assert.deepEqual(state.present, { fontSize: 64, text: 'B' });

  state = undoHistoryState(state);
  assert.deepEqual(state.present, { fontSize: 64, text: 'A' });
  assert.equal(canUndo(state), true);
  assert.equal(canRedo(state), true);

  state = undoHistoryState(state);
  assert.deepEqual(state.present, { fontSize: 48, text: 'A' });
  assert.equal(canUndo(state), false);
  assert.equal(canRedo(state), true);

  state = redoHistoryState(state);
  assert.deepEqual(state.present, { fontSize: 64, text: 'A' });

  // Branching with a new edit clears future
  state = pushHistoryState(state, { fontSize: 72, text: 'A' }, { isEqual: isEqualSample });
  assert.equal(canRedo(state), false);
  assert.deepEqual(state.present, { fontSize: 72, text: 'A' });
});

test('pushHistoryState coalesces rapid continuous edits under the same coalesceKey', () => {
  let state = createHistoryState<SampleConfig>({ fontSize: 48, text: 'A' });
  state = pushHistoryState(
    state,
    { fontSize: 52, text: 'A' },
    { coalesceKey: 'fontSize', now: 1000, isEqual: isEqualSample }
  );
  state = pushHistoryState(
    state,
    { fontSize: 60, text: 'A' },
    { coalesceKey: 'fontSize', now: 1100, isEqual: isEqualSample }
  );
  state = pushHistoryState(
    state,
    { fontSize: 80, text: 'A' },
    { coalesceKey: 'fontSize', now: 1250, isEqual: isEqualSample }
  );

  // Entire drag collapses into 1 undo step back to 48
  assert.equal(state.past.length, 1);
  assert.deepEqual(state.present, { fontSize: 80, text: 'A' });

  state = undoHistoryState(state);
  assert.deepEqual(state.present, { fontSize: 48, text: 'A' });
});

test('pushHistoryState respects maxPast cap and replacePresentState preserves past/future', () => {
  let state = createHistoryState(0);
  for (let i = 1; i <= 5; i += 1) {
    state = pushHistoryState(state, i, { maxPast: 3 });
  }
  assert.deepEqual(state.past, [2, 3, 4]);
  assert.equal(state.present, 5);

  const replaced = replacePresentState(state, 99);
  assert.deepEqual(replaced.past, [2, 3, 4]);
  assert.equal(replaced.present, 99);
});

import {
  canDiffRedo,
  canDiffUndo,
  createDiffHistory,
  pushDiffHistory,
  redoDiffHistory,
  undoDiffHistory,
} from './historyState';
import {
  DEFAULT_OUTPUT_SETTINGS,
  WorkspaceHistorySnapshot,
  createDefaultTextLayer,
  createImageLayer,
  workspaceSnapshotDiffCodec,
} from './layersEngine';

test('DiffHistoryState performs field-level delta undo/redo without cloning untouched asset URLs', () => {
  const imgLayer = {
    ...createImageLayer({
      imageAssetId: 'asset-img-abc',
      imageDataUrl: 'data:image/png;base64,LARGE_DATA',
      imageName: 'logo.png',
      naturalWidth: 200,
      naturalHeight: 100,
    }),
    id: 'img-1',
  };
  const textLayer = createDefaultTextLayer({ id: 'txt-1', text: 'Original' });

  const initial: WorkspaceHistorySnapshot = {
    layers: [textLayer, imgLayer],
    selectedLayerId: textLayer.id,
    output: DEFAULT_OUTPUT_SETTINGS,
    activePresetId: 'custom',
  };

  let diff = createDiffHistory(initial);
  assert.equal(canDiffUndo(diff), false);

  // Coalesced text gesture (e.g. slider/typing)
  diff = pushDiffHistory(
    diff,
    {
      ...diff.present,
      layers: [{ ...textLayer, fontSize: 56 }, imgLayer],
    },
    workspaceSnapshotDiffCodec,
    { coalesceKey: 'txt-1:fontSize', now: 1000 }
  );
  diff = pushDiffHistory(
    diff,
    {
      ...diff.present,
      layers: [{ ...textLayer, fontSize: 72 }, imgLayer],
    },
    workspaceSnapshotDiffCodec,
    { coalesceKey: 'txt-1:fontSize', now: 1120 }
  );

  assert.equal(diff.past.length, 1);
  assert.equal(canDiffUndo(diff), true);
  assert.equal((diff.present.layers[0] as typeof textLayer).fontSize, 72);

  // Undo collapses whole gesture back to 48
  diff = undoDiffHistory(diff);
  assert.equal((diff.present.layers[0] as typeof textLayer).fontSize, 48);
  assert.equal(diff.present.layers[1].id, 'img-1');
  assert.equal(canDiffRedo(diff), true);

  diff = redoDiffHistory(diff);
  assert.equal((diff.present.layers[0] as typeof textLayer).fontSize, 72);
});

test('DiffHistoryState enforces maxMemoryBytes cap by evicting oldest deltas', () => {
  const textLayer = createDefaultTextLayer({ id: 'txt-cap', text: 'Start' });
  let diff = createDiffHistory<WorkspaceHistorySnapshot>({
    layers: [textLayer],
    selectedLayerId: textLayer.id,
    output: DEFAULT_OUTPUT_SETTINGS,
    activePresetId: 'custom',
  });

  for (let i = 1; i <= 10; i += 1) {
    diff = pushDiffHistory(
      diff,
      {
        ...diff.present,
        layers: [{ ...textLayer, text: `Step-${i}-${'x'.repeat(80)}` }],
      },
      workspaceSnapshotDiffCodec,
      { maxMemoryBytes: 1200, maxPast: 50 }
    );
  }

  assert.ok(diff.totalBytes <= 1200);
  assert.ok(diff.past.length < 10);
});
