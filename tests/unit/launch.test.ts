import { describe, it, expect } from 'vitest';
import { dismissInstallHint, isAppleTouch, showInstallHint } from '../../src/game/install';
import { defaultProfile } from '../../src/save/schema';
import { ARTISANS, GI_NOTE } from '../../src/content/credits';
import { SOURCES } from '../../src/content/facts';

const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ipadDesktop = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';

describe('install hint (M10)', () => {
  it('shows on iPhone and touch iPad in the browser, not on a Mac, Android or from the Home Screen', () => {
    const p = defaultProfile();
    expect(showInstallHint(p, { ua: iphone, maxTouchPoints: 5, standalone: false })).toBe(true);
    expect(showInstallHint(p, { ua: ipadDesktop, maxTouchPoints: 5, standalone: false })).toBe(true);
    expect(isAppleTouch({ ua: ipadDesktop, maxTouchPoints: 0, standalone: false })).toBe(false);
    expect(showInstallHint(p, { ua: android, maxTouchPoints: 5, standalone: false })).toBe(false);
    expect(showInstallHint(p, { ua: iphone, maxTouchPoints: 5, standalone: true })).toBe(false);
  });
  it('stays away once dismissed', () => {
    const p = dismissInstallHint(defaultProfile());
    expect(showInstallHint(p, { ua: iphone, maxTouchPoints: 5, standalone: false })).toBe(false);
  });
});

describe('credits (M10)', () => {
  it('names real artisans with a source each, and the GI mark', () => {
    expect(ARTISANS.length).toBeGreaterThan(0);
    for (const a of ARTISANS) expect(a.source.url).toMatch(/^https:\/\//);
    expect(GI_NOTE.text).toContain('Geographical Indication');
  });
  it('lists every SPEC section 9 source', () => {
    const urls = Object.values(SOURCES).map((s) => s.url);
    for (const u of [
      'https://artsandculture.google.com/story/ywUhrpCzm4WtLw',
      'https://artsandculture.google.com/story/1AVhapL3EshyKQ',
      'https://artsandculture.google.com/story/kwUh5fYPSqE_Kw',
      'https://en.wikipedia.org/wiki/Kashmir_papier-m%C3%A2ch%C3%A9',
      'https://www.sahapedia.org/kashmirs-papier-mache-craft-archive-its-people-and-their-history',
      'https://globalinch.org/craft/papier-machekar-i-qalamdani-of-kashmir/',
      'https://sahapedia.org/papier-mache-art-kashmir-photoessay',
    ]) expect(urls).toContain(u);
  });
});
