import 'fake-indexeddb/auto';
import { describe, it, expect, vi } from 'vitest';
import { SaveRepo, memoryKV, idbKV, LEDGER_FORMAT } from '../../src/save/repo';
import { defaultProfile, migrate, NewerSaveError, InvalidSaveError, SAVE_VERSION } from '../../src/save/schema';
import { createAutosave } from '../../src/save/autosave';
import type { Piece } from '../../src/game/types';

const piece = (id: string, createdAt = 1): Piece => ({
  id,
  objectType: 'plate',
  mouldGrade: 1,
  baseColor: 'vermilion',
  nodes: [{ kind: 'motif', id: 'm1', motifId: 'chinar', x: 0.5, y: 0.5, scale: 1, rot: 0, fill: 'gold', outline: 'gold' }],
  finish: { varnish: 1, polish: 1 },
  createdAt,
  updatedAt: createdAt,
});

describe('profile load and save', () => {
  it('gives a fresh profile on an empty device', async () => {
    const r = await new SaveRepo(memoryKV()).loadProfile();
    expect(r.source).toBe('new');
    expect(r.profile.version).toBe(SAVE_VERSION);
  });

  it('round-trips a profile', async () => {
    const repo = new SaveRepo(memoryKV());
    const p = { ...defaultProfile(), coins: 42, codex: ['gul-andar-gul'] };
    await repo.saveProfile(p);
    const r = await repo.loadProfile();
    expect(r.source).toBe('saved');
    expect(r.profile.coins).toBe(42);
    expect(r.profile.codex).toEqual(['gul-andar-gul']);
  });

  it('recovers from the backup slot when the main save is corrupt', async () => {
    const kv = memoryKV();
    const repo = new SaveRepo(kv);
    await repo.saveProfile({ ...defaultProfile(), coins: 7 });
    await repo.loadProfile(); // a clean load writes the backup slot
    await kv.set('profile', { garbage: true });
    const r = await repo.loadProfile();
    expect(r.source).toBe('backup');
    expect(r.profile.coins).toBe(7);
    expect(r.error).toBeTruthy();
  });

  it('refuses to load a save from a newer game version', async () => {
    const kv = memoryKV();
    await kv.set('profile', { ...defaultProfile(), version: SAVE_VERSION + 1 });
    await expect(new SaveRepo(kv).loadProfile()).rejects.toBeInstanceOf(NewerSaveError);
  });
});

describe('migrations', () => {
  it('applies each step in order', () => {
    const table = {
      1: (o: Record<string, unknown>) => ({ ...o, coins: (o.coins as number) * 10 }),
      2: (o: Record<string, unknown>) => ({ ...o, flags: { migrated: true } }),
    };
    const out = migrate({ ...defaultProfile(), version: 1, coins: 3 }, table, 3);
    expect(out.version).toBe(3);
    expect(out.coins).toBe(30);
    expect(out.flags).toEqual({ migrated: true });
  });

  it('upgrades a real v1 save to v2 with no draft and all progress kept', () => {
    const { draftId: _d, ...v1 } = { ...defaultProfile(), version: 1, coins: 12, shelf: ['p1'] };
    const out = migrate(v1);
    expect(out.version).toBe(SAVE_VERSION);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(4);
    expect(out.coins).toBe(12);
    expect(out.shelf).toEqual(['p1']);
    expect(out.draftId).toBeUndefined();
  });

  it('rejects a profile whose draftId is not a string', () => {
    expect(() => migrate({ ...defaultProfile(), draftId: 5 })).toThrow(InvalidSaveError);
  });

  it('rejects a save with no migration path', () => {
    expect(() => migrate({ ...defaultProfile(), version: 1 }, {}, 2)).toThrow(InvalidSaveError);
  });
});

describe('pieces', () => {
  it('saves, lists in creation order, and deletes', async () => {
    const repo = new SaveRepo(memoryKV());
    await repo.savePiece(piece('b', 2));
    await repo.savePiece(piece('a', 1));
    expect((await repo.listPieces()).map((p) => p.id)).toEqual(['a', 'b']);
    expect((await repo.loadPiece('a'))?.nodes[0]).toMatchObject({ motifId: 'chinar' });
    await repo.deletePiece('a');
    expect((await repo.listPieces()).map((p) => p.id)).toEqual(['b']);
  });

  it('refuses invalid pieces', async () => {
    const repo = new SaveRepo(memoryKV());
    await expect(repo.savePiece({ id: 'x' } as unknown as Piece)).rejects.toThrow();
  });
});

describe('backup ledger', () => {
  it('exports and imports everything onto another device', async () => {
    const a = new SaveRepo(memoryKV());
    const p = { ...defaultProfile(), coins: 99, shelf: ['p1'] };
    await a.saveProfile(p);
    await a.savePiece(piece('p1'));
    const ledger = JSON.parse(JSON.stringify(await a.exportLedger(p)));
    expect(ledger.format).toBe(LEDGER_FORMAT);

    const kvB = memoryKV();
    const b = new SaveRepo(kvB);
    await b.savePiece(piece('old'));
    const imported = await b.importLedger(ledger);
    expect(imported.coins).toBe(99);
    expect((await b.listPieces()).map((x) => x.id)).toEqual(['p1']);
    expect((await b.loadProfile()).profile.coins).toBe(99);
  });

  it('rejects files that are not Naqash backups', async () => {
    await expect(new SaveRepo(memoryKV()).importLedger({ hello: 1 })).rejects.toThrow('Not a Naqash backup file');
  });
});

describe('IndexedDB driver', () => {
  it('round-trips through real IndexedDB (fake-indexeddb)', async () => {
    const repo = new SaveRepo(idbKV('naqash-test', 'save'));
    await repo.saveProfile({ ...defaultProfile(), coins: 5 });
    await repo.savePiece(piece('idb1'));
    expect((await repo.loadProfile()).profile.coins).toBe(5);
    expect((await repo.listPieces()).map((p) => p.id)).toContain('idb1');
  });
});

describe('autosave', () => {
  it('debounces many changes into one write', async () => {
    vi.useFakeTimers();
    const write = vi.fn(async () => {});
    const a = createAutosave(write, 500);
    a.schedule();
    a.schedule();
    a.schedule();
    await vi.advanceTimersByTimeAsync(600);
    expect(write).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('flush writes immediately and skips when nothing changed', async () => {
    const write = vi.fn(async () => {});
    const a = createAutosave(write, 10_000);
    a.schedule();
    await a.flush();
    await a.flush();
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('retries after a failed write', async () => {
    let fail = true;
    const write = vi.fn(async () => {
      if (fail) throw new Error('disk full');
    });
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const a = createAutosave(write, 10_000);
    a.schedule();
    await a.flush();
    fail = false;
    await a.flush();
    expect(write).toHaveBeenCalledTimes(2);
    err.mockRestore();
  });
});
