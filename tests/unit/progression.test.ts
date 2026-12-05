import { describe, it, expect } from 'vitest';
import { defaultProfile, migrate, SAVE_VERSION, type Profile } from '../../src/save/schema';
import { CITIES, LADDER, cityById } from '../../src/content/cities';
import { cityState, diff, finishedCount, grant, isEmpty, nextCity, nextRung, openCity, recordFinished, withEarnedUnlocks } from '../../src/game/progression';
import { MOTIFS } from '../../src/motifs/registry';
import { pigment } from '../../src/content/pigments';
import { OBJECT_TYPES } from '../../src/game/types';

const fresh = (): Profile => defaultProfile(0);

describe('cities content', () => {
  it('has the five SPEC cities in chapter order, Srinagar first and open', () => {
    expect(CITIES.map((c) => c.id)).toEqual(['srinagar', 'hamadan', 'samarkand', 'yarkand', 'paris']);
    expect(fresh().unlocked.cities).toEqual(['srinagar']);
    expect(CITIES[0].needs).toBeUndefined();
  });

  it('chains each city to the one before it', () => {
    CITIES.slice(1).forEach((c, i) => {
      expect(c.needs?.city).toBe(CITIES[i].id);
      expect(c.needs!.standing).toBeGreaterThan(0);
      expect(c.needs!.postage).toBeGreaterThan(0);
    });
  });

  it('names only real motifs, pigments and objects', () => {
    const units = [...CITIES.map((c) => c.unlock), ...LADDER.map((r) => r.unlock)];
    for (const u of units) {
      for (const m of u.motifs ?? []) expect(MOTIFS.some((d) => d.id === m)).toBe(true);
      for (const p of u.pigments ?? []) expect(pigment(p)).toBeTruthy();
      for (const o of u.objects ?? []) expect(OBJECT_TYPES).toContain(o);
    }
  });

  it('lets a full game reach every motif, every pigment and every object', () => {
    let p = fresh();
    p = { ...p, finished: 99, unlocked: { ...p.unlocked, cities: CITIES.map((c) => c.id) } };
    p = withEarnedUnlocks(p);
    expect([...p.unlocked.motifs].sort()).toEqual(MOTIFS.map((m) => m.id).sort());
    expect(p.unlocked.pigments.length).toBe(9);
    expect([...p.unlocked.objects].sort()).toEqual([...OBJECT_TYPES].sort());
  });

  it('never unlocks a motif before the pigment it is painted in by default', () => {
    // Walk the game in order and check the default fill of every motif in the tray is usable.
    let p = fresh();
    const check = () => {
      for (const id of p.unlocked.motifs) {
        const def = MOTIFS.find((m) => m.id === id)!;
        expect(p.unlocked.pigments, `${id} needs ${def.defaultFill}`).toContain(def.defaultFill);
      }
    };
    check();
    for (let i = 0; i < 6; i++) {
      p = recordFinished(p).profile;
      check();
    }
    for (const c of CITIES.slice(1)) {
      p = withEarnedUnlocks({ ...p, unlocked: { ...p.unlocked, cities: [...p.unlocked.cities, c.id] } });
      check();
    }
  });
});

describe('Srinagar ladder', () => {
  it('gives each rung once its count of finished pieces is reached', () => {
    let p = fresh();
    expect(nextRung(p)?.at).toBe(1);
    const first = recordFinished(p);
    expect(first.gained.motifs).toEqual(['tulip', 'zambuk']);
    p = first.profile;
    expect(p.finished).toBe(1);
    expect(nextRung(p)?.at).toBe(2);
    p = recordFinished(p).profile; // 2
    p = recordFinished(p).profile; // 3
    expect(p.unlocked.pigments).toContain('ochre');
    const fourth = recordFinished(p); // 4: no rung
    expect(isEmpty(fourth.gained)).toBe(true);
    const fifth = recordFinished(fourth.profile);
    expect(fifth.gained.objects).toEqual(['vaseBand']);
  });

  it('counts the shelf when the counter is behind, and removing a piece never takes a rung back', () => {
    const p = { ...fresh(), shelf: ['a', 'b'] };
    expect(finishedCount(p)).toBe(2);
    const counted = { ...p, finished: 3, shelf: [] };
    expect(finishedCount(counted)).toBe(3);
    expect(withEarnedUnlocks(counted).unlocked.pigments).toContain('ochre');
  });

  it('is idempotent and returns the same object when nothing changes', () => {
    const p = withEarnedUnlocks({ ...fresh(), finished: 2 });
    expect(withEarnedUnlocks(p)).toBe(p);
    expect(grant(p, { motifs: ['tulip'] })).toBe(p);
  });
});

describe('opening a city', () => {
  const hamadan = cityById('hamadan')!;

  it('hides cities whose previous city is not open', () => {
    expect(cityState(fresh(), cityById('samarkand')!).kind).toBe('hidden');
  });

  it('asks for standing first, then postage', () => {
    let p = fresh();
    expect(cityState(p, hamadan)).toEqual({ kind: 'needsStanding', city: 'srinagar', have: 0, need: 4 });
    p = { ...p, reputation: { srinagar: 4 }, coins: 3 };
    expect(cityState(p, hamadan)).toEqual({ kind: 'needsCoins', postage: 15, coins: 3 });
    p = { ...p, coins: 20 };
    expect(cityState(p, hamadan)).toEqual({ kind: 'ready', postage: 15 });
    expect(nextCity(p)?.city.id).toBe('hamadan');
  });

  it('pays postage, opens the city and grants its unlock', () => {
    const p = { ...fresh(), reputation: { srinagar: 5 }, coins: 20 };
    const out = openCity(p, 'hamadan');
    expect(out.coins).toBe(5);
    expect(out.unlocked.cities).toEqual(['srinagar', 'hamadan']);
    expect(out.reputation.hamadan).toBe(0);
    expect(out.reputation.srinagar).toBe(5); // standing is not spent
    expect(diff(p, out)).toEqual({ motifs: ['badam'], objects: ['kalamdan'] });
    expect(cityState(out, hamadan).kind).toBe('open');
    expect(cityState(out, cityById('samarkand')!).kind).toBe('needsStanding');
  });

  it('refuses when not ready, and for unknown cities', () => {
    const p = { ...fresh(), coins: 100 };
    expect(openCity(p, 'hamadan')).toBe(p);
    expect(openCity(p, 'atlantis')).toBe(p);
    const open = openCity({ ...p, reputation: { srinagar: 9 } }, 'hamadan');
    expect(openCity(open, 'hamadan')).toBe(open);
  });
});

describe('save v5', () => {
  it('starts new players with rose pink for the rose and a zero count', () => {
    const p = fresh();
    expect(p.version).toBe(SAVE_VERSION);
    expect(p.unlocked.pigments).toContain('rosePink');
    expect(p.unlocked.motifs).toEqual(['chinar', 'rose', 'vine']);
  });

  it('keeps every tool a v4 player could already use', () => {
    const v4 = { ...fresh(), version: 4, shelf: ['p1', 'p2'], unlocked: { motifs: ['chinar', 'rose', 'vine'], pigments: ['lampBlack', 'white', 'vermilion', 'green', 'gold'], objects: ['plate', 'boxLid'], cities: ['srinagar'] } };
    delete (v4 as Partial<Profile>).finished;
    const out = migrate(v4);
    expect(out.finished).toBe(2);
    expect(out.unlocked.motifs.length).toBe(12);
    expect(out.unlocked.objects).toEqual(['plate', 'boxLid', 'bauble', 'vaseBand']);
    expect(out.unlocked.pigments).toContain('rosePink');
    expect(out.unlocked.pigments).not.toContain('ultramarine');
  });

  it('counts a draft in progress as having played', () => {
    const v4 = { ...fresh(), version: 4, draftId: 'd1', unlocked: { ...fresh().unlocked, pigments: ['white'] } };
    const out = migrate(v4);
    expect(out.unlocked.motifs.length).toBe(12);
    expect(out.finished).toBe(0);
  });

  it('gives a v4 player who never painted only the new starting pigment', () => {
    const v4 = { ...fresh(), version: 4, unlocked: { ...fresh().unlocked, pigments: ['white'] } };
    const out = migrate(v4);
    expect(out.unlocked.motifs).toEqual(['chinar', 'rose', 'vine']);
    expect(out.unlocked.pigments).toEqual(['white', 'rosePink']);
  });
});
