// Install hint (M10, SPEC 4 "Eviction"): Safari on iPhone and iPad clears a site's saved data
// after 7 days without a visit, unless the game is on the Home Screen. So on those devices,
// when the game is not already opened from the Home Screen, show a short how-to once.
// Pure, so it is tested without a browser.

import type { Profile } from '../save/schema';

export const INSTALL_FLAG = 'install-hint:off';

export interface Device {
  ua: string;
  maxTouchPoints: number;
  standalone: boolean; // opened from the Home Screen
}

/** iPhone, iPod, or an iPad (newer iPads say "Macintosh" but have a touch screen). */
export function isAppleTouch(d: Device): boolean {
  if (/iPhone|iPad|iPod/i.test(d.ua)) return true;
  return /Macintosh/i.test(d.ua) && d.maxTouchPoints > 1;
}

export function showInstallHint(p: Profile, d: Device): boolean {
  return isAppleTouch(d) && !d.standalone && !p.flags[INSTALL_FLAG];
}

export function dismissInstallHint(p: Profile): Profile {
  return { ...p, flags: { ...p.flags, [INSTALL_FLAG]: true } };
}

export function thisDevice(): Device {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return { ua: '', maxTouchPoints: 0, standalone: false };
  const nav = navigator as Navigator & { standalone?: boolean };
  const standalone = nav.standalone === true || (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches);
  return { ua: nav.userAgent, maxTouchPoints: nav.maxTouchPoints ?? 0, standalone };
}
