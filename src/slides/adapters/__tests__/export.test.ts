import { describe, expect, it } from 'vitest';
import { blobToDataUrl, dataUrlToBlob, sanitizeFilename } from '../blobs';
import { createDeck, createSlide } from '../../core/factories';
import { deserializeDeck } from '../../core/schema';
import { selectSlides } from '../export/ExportAdapter';
import { jsonExporter } from '../export/json';
import { createZip, crc32 } from '../export/zip';

const noAssets = async () => null;

describe('blobs', () => {
  it('round-trips binary data through a data URL', async () => {
    const original = new Uint8Array([0, 1, 2, 250, 255]);
    const url = await blobToDataUrl(new Blob([original], { type: 'image/png' }));
    expect(url.startsWith('data:image/png;base64,')).toBe(true);
    const back = new Uint8Array(await dataUrlToBlob(url).arrayBuffer());
    expect(Array.from(back)).toEqual(Array.from(original));
  });

  it('cleans filenames', () => {
    expect(sanitizeFilename('a/b:c*?.deck')).toBe('abc.deck');
    expect(sanitizeFilename('   ')).toBe('presentation');
  });
});

describe('zip', () => {
  it('computes standard CRC-32', () => {
    expect(crc32(new TextEncoder().encode('hello'))).toBe(0x3610a686);
  });

  it('writes a readable archive structure', async () => {
    const zip = createZip([
      { name: 'a.txt', data: new TextEncoder().encode('hello') },
      { name: 'b.txt', data: new TextEncoder().encode('world') },
    ]);
    const bytes = new Uint8Array(await zip.arrayBuffer());
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    const end = bytes.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2); // total entries
  });
});

describe('selectSlides', () => {
  const deck = createDeck({ template: null });
  const [a, b, c] = [createSlide(), createSlide({ hidden: true }), createSlide()];
  deck.slides = [a, b, c];

  it('skips hidden slides by default for raster formats', () => {
    expect(selectSlides({ deck, getAssetBlob: noAssets }, false).map((s) => s.id)).toEqual([a.id, c.id]);
  });
  it('honors includeHidden and explicit selection', () => {
    expect(selectSlides({ deck, getAssetBlob: noAssets, includeHidden: true }, false)).toHaveLength(3);
    expect(selectSlides({ deck, getAssetBlob: noAssets, slideIds: [b.id] }, false).map((s) => s.id)).toEqual([b.id]);
  });
});

describe('json exporter', () => {
  it('produces a file that deserializes back to the same deck', async () => {
    const deck = createDeck({ title: 'Round trip' });
    const result = await jsonExporter.export({ deck, getAssetBlob: noAssets });
    expect(result.filename).toBe('Round trip.deck');
    const back = deserializeDeck(await result.blob.text());
    expect(back.id).toBe(deck.id);
    expect(back.slides).toHaveLength(deck.slides.length);
  });
});
