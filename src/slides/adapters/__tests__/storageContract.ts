import { describe, expect, it } from 'vitest';
import { createAssetMeta, createDeck } from '../../core/factories';
import { serializeDeckWithAssets } from '../export/json';
import { StorageError, type SlidesStorage } from '../storage/StorageAdapter';

const bytes = (...n: number[]) => new Blob([new Uint8Array(n)], { type: 'image/png' });

/** Behavior every SlidesStorage implementation must satisfy. */
export function runStorageContract(name: string, make: () => SlidesStorage): void {
  describe(`SlidesStorage contract: ${name}`, () => {
    it('creates, saves and loads a deck', async () => {
      const s = make();
      const deck = await s.createDeck({ title: 'Hello' });
      const loaded = await s.loadDeck(deck.id);
      expect(loaded.title).toBe('Hello');
      expect(loaded.slides).toHaveLength(1);
      await s.saveDeck({ ...loaded, title: 'Renamed' });
      expect((await s.loadDeck(deck.id)).title).toBe('Renamed');
      s.close();
    });

    it('throws not-found for a missing deck', async () => {
      const s = make();
      await expect(s.loadDeck('nope')).rejects.toMatchObject({ code: 'not-found' });
      await expect(s.loadDeck('nope')).rejects.toBeInstanceOf(StorageError);
      s.close();
    });

    it('lists newest first with slide counts', async () => {
      const s = make();
      const a = createDeck({ title: 'A' });
      const b = createDeck({ title: 'B', template: null });
      await s.saveDeck({ ...a, updatedAt: 1000 });
      await s.saveDeck({ ...b, updatedAt: 2000 });
      const list = await s.listDecks();
      expect(list.map((d) => d.title)).toEqual(['B', 'A']);
      expect(list[1]?.slideCount).toBe(1);
      expect(list[0]).not.toHaveProperty('assetIds');
      s.close();
    });

    it('stores asset blobs and keeps thumbnails across saves', async () => {
      const s = make();
      const deck = await s.createDeck();
      const meta = createAssetMeta({ name: 'x.png', mime: 'image/png', bytes: 3 });
      await s.putAsset(meta, bytes(1, 2, 3));
      const blob = await s.getAssetBlob(meta.id);
      expect(Array.from(new Uint8Array(await blob!.arrayBuffer()))).toEqual([1, 2, 3]);
      expect(await s.getAssetBlob('missing')).toBeNull();

      await s.setThumbnail(deck.id, 'data:image/jpeg;base64,AAAA');
      await s.saveDeck({ ...deck, title: 'Again' });
      expect((await s.listDecks())[0]?.thumbnail).toBe('data:image/jpeg;base64,AAAA');
      s.close();
    });

    it('deletes unreferenced assets with the deck but keeps shared ones', async () => {
      const s = make();
      const meta = createAssetMeta({ name: 'x.png', mime: 'image/png', bytes: 1 });
      await s.putAsset(meta, bytes(9));
      const a = await s.createDeck();
      await s.saveDeck({ ...a, assets: { [meta.id]: meta } });
      const copy = await s.duplicateDeck(a.id);
      expect(copy.id).not.toBe(a.id);

      await s.deleteDeck(a.id);
      expect(await s.getAssetBlob(meta.id)).not.toBeNull(); // copy still uses it
      await s.deleteDeck(copy.id);
      expect(await s.getAssetBlob(meta.id)).toBeNull();
      expect(await s.listDecks()).toHaveLength(0);
      s.close();
    });

    it('round-trips through importJson with embedded assets and avoids id clashes', async () => {
      const s = make();
      const meta = createAssetMeta({ name: 'x.png', mime: 'image/png', bytes: 2 });
      await s.putAsset(meta, bytes(7, 8));
      const deck = await s.createDeck({ title: 'Portable' });
      const withAsset = { ...deck, assets: { [meta.id]: meta } };
      await s.saveDeck(withAsset);

      const text = await serializeDeckWithAssets(withAsset, (id) => s.getAssetBlob(id));
      const t = make();
      const id = await t.importJson(text);
      expect(id).toBe(deck.id);
      const importedAsset = await t.getAssetBlob(meta.id);
      expect(importedAsset).not.toBeNull();
      expect(Array.from(new Uint8Array(await importedAsset!.arrayBuffer()))).toEqual([7, 8]);

      const again = await t.importJson(text); // same id already stored
      expect(again).not.toBe(id);
      await expect(t.importJson('{ not json')).rejects.toMatchObject({ code: 'invalid' });
      s.close();
      t.close();
    });

    it('remaps conflicting embedded asset ids instead of overwriting existing decks', async () => {
      const s = make();
      const sharedId = 'asset-collision';
      const meta = createAssetMeta({ id: sharedId, name: 'photo.png', mime: 'image/png', bytes: 2 });
      const holder = await s.createDeck({ title: 'Existing deck' });
      await s.putAsset(meta, bytes(1, 2));
      await s.saveDeck({ ...holder, assets: { [sharedId]: meta } });

      const source = createDeck({ title: 'Imported deck' });
      await s.saveDeck({ ...source, assets: { [sharedId]: meta } });
      await s.putAsset(meta, bytes(3, 4));
      const file = await serializeDeckWithAssets({ ...source, assets: { [sharedId]: meta } }, () => Promise.resolve(bytes(3, 4)));

      // Restore the original bytes after preparing the import payload; they must survive import.
      await s.putAsset(meta, bytes(1, 2));
      const importedId = await s.importJson(file);
      const imported = await s.loadDeck(importedId);
      const newAssetId = Object.keys(imported.assets)[0]!;
      expect(newAssetId).not.toBe(sharedId);
      expect(Array.from(new Uint8Array(await (await s.getAssetBlob(sharedId))!.arrayBuffer()))).toEqual([1, 2]);
      expect(Array.from(new Uint8Array(await (await s.getAssetBlob(newAssetId))!.arrayBuffer()))).toEqual([3, 4]);
      s.close();
    });

    it('notifies subscribers', async () => {
      const s = make();
      const seen: string[] = [];
      const off = s.subscribe((c) => seen.push(`${c.type}:${c.source}`));
      const deck = await s.createDeck();
      await s.deleteDeck(deck.id);
      off();
      expect(seen).toEqual(['saved:local', 'deleted:local']);
      s.close();
    });
  });
}
