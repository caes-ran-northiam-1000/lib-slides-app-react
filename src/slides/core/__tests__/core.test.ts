import { describe, expect, it } from 'vitest';
import { createDeck, createText } from '../factories';
import { getRotatedBounds, snapToGrid, hitTest } from '../geometry';
import { commit, createHistory, redo, undo } from '../history';
import { deserializeDeck, parseDeck, serializeDeck } from '../schema';

describe('core factories and schema', () => {
  it('creates a valid deck and round-trips it through the versioned file format', () => {
    const deck = createDeck({ title: 'A portable deck' });
    expect(parseDeck(deck)).toEqual(deck);
    expect(deserializeDeck(serializeDeck(deck))).toEqual(deck);
  });

  it('supports a blank deck without an implicit first slide', () => {
    expect(createDeck({ template: null }).slides).toHaveLength(0);
  });
});

describe('geometry', () => {
  it('computes rotated bounds and snaps coordinates', () => {
    const bounds = getRotatedBounds({ x: 0, y: 0, w: 100, h: 50 }, 90);
    expect(bounds.x).toBeCloseTo(25);
    expect(bounds.y).toBeCloseTo(-25);
    expect(bounds.w).toBeCloseTo(50);
    expect(bounds.h).toBeCloseTo(100);
    expect(snapToGrid(12.4, 5)).toBe(10);
  });

  it('hit-tests in reverse z-order', () => {
    const bottom = createText({ x: 0, y: 0, w: 100, h: 100 });
    const top = createText({ x: 10, y: 10, w: 100, h: 100 });
    expect(hitTest([bottom, top], { x: 50, y: 50 })?.id).toBe(top.id);
  });
});

describe('patch history', () => {
  it('undoes and redoes commits without storing full snapshots', () => {
    const initial = createHistory({ count: 0 });
    const changed = commit(initial, (draft) => { draft.count += 1; }, { label: 'Increment' });
    expect(changed.present.count).toBe(1);
    expect(undo(changed).present.count).toBe(0);
    expect(redo(undo(changed)).present.count).toBe(1);
  });
});
