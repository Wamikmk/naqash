// The workshop room, drawn flat in the miniature style (M6). Its state comes from roomState():
// shutters, stove, sign, kangri, the open door. Decorative: the line under it says the same in words.

import type { RoomState } from '../../game/room';

export function Room({ s }: { s: RoomState }) {
  const shut = '#6b4a2e';
  return (
    <figure class="room" data-testid="room">
      <svg viewBox="0 0 360 200" role="img" aria-label={s.line}>
        {/* walls and floor */}
        <rect x="0" y="0" width="360" height="200" fill="#e9dcc3" />
        <rect x="0" y="150" width="360" height="50" fill="#a67c52" />
        <line x1="0" y1="150" x2="360" y2="150" stroke="#7a5534" stroke-width="3" />

        {/* window 1 */}
        <g>
          <rect x="26" y="34" width="70" height="78" fill={s.window === 'shut' ? shut : s.window === 'all' ? '#cfe6f2' : '#bcd6e4'} stroke="#5a3a22" stroke-width="4" />
          {s.window !== 'shut' && (
            <>
              <circle cx="78" cy="52" r="9" fill={s.window === 'all' ? '#f7e08a' : '#f1d27a'} />
              <path d="M30 104 Q46 86 58 98 T92 96 L92 108 L30 108 Z" fill="#7aa36b" />
              <rect x="10" y="34" width="16" height="78" fill={shut} />
              <rect x="96" y="34" width="16" height="78" fill={shut} />
            </>
          )}
          {s.window === 'shut' && <line x1="61" y1="34" x2="61" y2="112" stroke="#4a2f1b" stroke-width="2" />}
        </g>

        {/* window 2, open only in spring */}
        <g>
          <rect x="132" y="34" width="56" height="64" fill={s.window === 'all' ? '#cfe6f2' : shut} stroke="#5a3a22" stroke-width="4" />
          {s.window === 'all' ? (
            <>
              <circle cx="150" cy="56" r="4" fill="#f2b8c6" />
              <circle cx="164" cy="64" r="4" fill="#f2b8c6" />
              <circle cx="174" cy="52" r="3" fill="#f7d3dc" />
            </>
          ) : (
            <line x1="160" y1="34" x2="160" y2="98" stroke="#4a2f1b" stroke-width="2" />
          )}
        </g>

        {/* door, with children when it stands open */}
        <g>
          <rect x="282" y="58" width="56" height="92" fill={s.door ? '#cfe6f2' : '#6b4a2e'} stroke="#5a3a22" stroke-width="4" />
          {s.door ? (
            <>
              <circle cx="300" cy="104" r="7" fill="#c98b62" />
              <rect x="293" y="111" width="14" height="30" rx="5" fill="#b3261e" />
              <circle cx="320" cy="108" r="6" fill="#b07a55" />
              <rect x="314" y="114" width="12" height="26" rx="5" fill="#1f5e3a" />
            </>
          ) : (
            <circle cx="328" cy="106" r="3" fill="#c9a227" />
          )}
        </g>

        {/* shop sign above the door */}
        {s.sign !== 'none' && (
          <g>
            <rect x="270" y="22" width="80" height="24" rx="4" fill={s.sign === 'painted' ? '#b3261e' : '#8a6a4a'} stroke="#c9a227" stroke-width={s.sign === 'painted' ? 2.5 : 1} />
            {s.sign === 'painted' && (
              <>
                <circle cx="284" cy="34" r="5" fill="#c9a227" />
                <path d="M296 34 h44" stroke="#f2ead8" stroke-width="2" />
                <path d="M296 39 h30" stroke="#f2ead8" stroke-width="1.5" />
              </>
            )}
          </g>
        )}

        {/* stove and samovar */}
        <g>
          <rect x="206" y="104" width="44" height="46" rx="4" fill="#4a3b30" />
          <rect x="216" y="124" width="24" height="16" rx="3" fill={s.stove ? '#e0702a' : '#2b221c'} />
          <path d="M218 104 v-14 h10 v14" fill="#3b2f26" />
          <ellipse cx="228" cy="90" rx="9" ry="11" fill={s.stove ? '#c9a227' : '#8f8a80'} />
          {s.stove && <path d="M228 76 q-5 -8 0 -14 q5 -6 0 -12" fill="none" stroke="#fff" stroke-width="2" opacity="0.7" />}
        </g>

        {/* the bench, and Grandpa's chair with a kangri */}
        <rect x="40" y="128" width="120" height="10" rx="3" fill="#7a5534" />
        <rect x="48" y="138" width="8" height="14" fill="#5a3a22" />
        <rect x="144" y="138" width="8" height="14" fill="#5a3a22" />
        <circle cx="80" cy="123" r="8" fill="#b3261e" stroke="#c9a227" stroke-width="2" />
        <rect x="108" y="117" width="24" height="10" rx="2" fill="#1f5e3a" stroke="#c9a227" stroke-width="1.5" />
        {s.kangri && (
          <g>
            <rect x="172" y="132" width="24" height="18" rx="3" fill="#6b4a2e" />
            <path d="M174 140 q10 -18 20 0" fill="none" stroke="#8a6a4a" stroke-width="2" />
            <circle cx="184" cy="148" r="4" fill="#e0702a" />
          </g>
        )}

        {/* Gul the cat, always asleep somewhere */}
        <g transform={s.window === 'shut' ? 'translate(118 24)' : 'translate(38 100)'}>
          <ellipse cx="14" cy="8" rx="14" ry="7" fill="#8c8c8c" />
          <circle cx="25" cy="4" r="5" fill="#8c8c8c" />
          <path d="M22 0 l1 -4 l2 3 M27 0 l1 -4 l2 4" stroke="#8c8c8c" stroke-width="2" />
        </g>

        {/* dust */}
        {s.dust > 0 && <rect x="0" y="0" width="360" height="200" fill="#9b8f7c" opacity={0.28 * s.dust} />}
      </svg>
      <figcaption class="sub">{s.line}</figcaption>
    </figure>
  );
}
