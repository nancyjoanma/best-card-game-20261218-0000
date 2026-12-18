// Procedural card art: one small inline SVG scene per card, drawn from
// shapes in the suit's colours. No image files anywhere in the game.
import { SUITS } from './cards.js';

const scenes = {
  imp: (c, d) => `<path d="M50 18 L62 44 L50 82 L38 44 Z" fill="${c}"/><circle cx="50" cy="46" r="9" fill="#ffe9b0"/><circle cx="46" cy="45" r="2" fill="${d}"/><circle cx="54" cy="45" r="2" fill="${d}"/><path d="M30 78 Q50 66 70 78" stroke="${d}" stroke-width="5" fill="none"/>`,
  fox: (c, d) => `<path d="M28 26 L44 44 L56 44 L72 26 L68 62 Q50 84 32 62 Z" fill="${c}"/><path d="M42 62 Q50 76 58 62 L50 56 Z" fill="#fff3e0"/><circle cx="41" cy="50" r="3" fill="${d}"/><circle cx="59" cy="50" r="3" fill="${d}"/><path d="M18 84 Q50 72 82 84" stroke="${d}" stroke-width="5" fill="none"/>`,
  golem: (c, d) => `<rect x="30" y="26" width="40" height="48" rx="8" fill="${c}"/><rect x="38" y="38" width="24" height="18" rx="4" fill="#ffd9a0"/><circle cx="45" cy="47" r="3" fill="${d}"/><circle cx="55" cy="47" r="3" fill="${d}"/><path d="M22 44 L30 52 M78 44 L70 52" stroke="${d}" stroke-width="7"/><path d="M38 82 L62 82" stroke="${d}" stroke-width="6"/>`,
  phoenix: (c, d) => `<path d="M50 84 Q30 58 44 34 Q48 52 56 40 Q74 60 50 84Z" fill="${c}"/><path d="M20 60 Q38 44 46 58 Q34 72 20 60Z M80 60 Q62 44 54 58 Q66 72 80 60Z" fill="${d}"/><circle cx="51" cy="38" r="5" fill="#ffe9b0"/>`,
  sprite: (c, d) => `<circle cx="50" cy="40" r="14" fill="${c}"/><path d="M36 40 Q16 26 24 52 Q34 58 40 48 M64 40 Q84 26 76 52 Q66 58 60 48" fill="${d}" opacity=".75"/><path d="M50 54 Q40 74 50 86 Q60 74 50 54Z" fill="${c}"/><circle cx="45" cy="39" r="2.4" fill="#fff"/><circle cx="55" cy="39" r="2.4" fill="#fff"/>`,
  knight: (c, d) => `<path d="M50 16 L74 28 V54 Q74 76 50 88 Q26 76 26 54 V28 Z" fill="${c}"/><path d="M50 24 V80 M34 42 H66" stroke="#eaf6ff" stroke-width="6"/><circle cx="50" cy="42" r="6" fill="${d}"/>`,
  serpent: (c, d) => `<path d="M22 78 Q44 44 62 62 Q78 78 66 38" stroke="${c}" stroke-width="13" fill="none" stroke-linecap="round"/><circle cx="66" cy="34" r="11" fill="${c}"/><circle cx="62" cy="32" r="2.4" fill="#fff"/><path d="M76 38 L88 34 M76 38 L87 44" stroke="${d}" stroke-width="3"/>`,
  seed: (c, d) => `<path d="M50 86 V52" stroke="${d}" stroke-width="6"/><path d="M50 56 Q28 56 26 32 Q50 34 50 56Z" fill="${c}"/><path d="M50 48 Q72 48 74 24 Q50 26 50 48Z" fill="${c}" opacity=".8"/><ellipse cx="50" cy="88" rx="26" ry="5" fill="${d}" opacity=".6"/>`,
  bear: (c, d) => `<circle cx="34" cy="30" r="10" fill="${c}"/><circle cx="66" cy="30" r="10" fill="${c}"/><circle cx="50" cy="54" r="30" fill="${c}"/><ellipse cx="50" cy="64" rx="14" ry="10" fill="#eaf5e2"/><circle cx="40" cy="50" r="3.4" fill="${d}"/><circle cx="60" cy="50" r="3.4" fill="${d}"/><circle cx="50" cy="60" r="4" fill="${d}"/><path d="M24 84 L34 70 M76 84 L66 70" stroke="${d}" stroke-width="5"/>`,
  oak: (c, d) => `<path d="M44 88 L48 56 H52 L56 88Z" fill="${d}"/><circle cx="50" cy="38" r="26" fill="${c}"/><circle cx="30" cy="50" r="16" fill="${c}" opacity=".85"/><circle cx="70" cy="50" r="16" fill="${c}" opacity=".85"/><circle cx="42" cy="34" r="3" fill="#ffe9b0"/><circle cx="60" cy="44" r="3" fill="#ffe9b0"/>`,
  moth: (c, d) => `<ellipse cx="32" cy="48" rx="20" ry="26" fill="${c}" transform="rotate(-24 32 48)"/><ellipse cx="68" cy="48" rx="20" ry="26" fill="${c}" transform="rotate(24 68 48)"/><ellipse cx="50" cy="54" rx="8" ry="24" fill="${d}"/><circle cx="50" cy="28" r="8" fill="${d}"/><circle cx="30" cy="44" r="5" fill="#fff7d6"/><circle cx="70" cy="44" r="5" fill="#fff7d6"/>`,
  comet: (c, d) => `<circle cx="66" cy="34" r="15" fill="${c}"/><path d="M56 44 L16 84 M64 48 L34 86 M50 38 L12 58" stroke="${d}" stroke-width="6" stroke-linecap="round"/><path d="M66 24 l3 7 7 1 -5 5 1 7 -6-3 -6 3 1-7 -5-5 7-1Z" fill="#fff7d6"/>`,
  flare: (c, d) => `<path d="M50 12 L60 42 L50 88 L40 42Z" fill="${c}"/><circle cx="50" cy="52" r="13" fill="#ffe9b0"/><path d="M22 30 L34 44 M78 30 L66 44 M18 62 L34 58 M82 62 L66 58" stroke="${d}" stroke-width="5" stroke-linecap="round"/>`,
  rain: (c, d) => `<ellipse cx="50" cy="34" rx="30" ry="17" fill="${c}"/><path d="M32 58 l-5 14 M50 60 l-5 16 M68 58 l-5 14" stroke="${d}" stroke-width="5" stroke-linecap="round"/><path d="M28 88 Q50 78 72 88" stroke="${c}" stroke-width="5" fill="none"/>`,
  bloom: (c, d) => `<g fill="${c}"><ellipse cx="50" cy="28" rx="11" ry="18"/><ellipse cx="50" cy="72" rx="11" ry="18"/><ellipse cx="28" cy="50" rx="18" ry="11"/><ellipse cx="72" cy="50" rx="18" ry="11"/></g><circle cx="50" cy="50" r="12" fill="#ffe9b0"/><circle cx="50" cy="50" r="6" fill="${d}"/>`,
  wish: (c, d) => `<path d="M50 14 l8 24 25 1 -20 15 7 25 -20-15 -20 15 7-25 -20-15 25-1Z" fill="${c}"/><circle cx="50" cy="50" r="7" fill="#fff7d6"/><path d="M20 88 Q50 76 80 88" stroke="${d}" stroke-width="5" fill="none"/>`,
};

export function cardArt(card) {
  const suit = SUITS[card.suit];
  const draw = scenes[card.art] ?? scenes.seed;
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${card.name} artwork">`
    + `<rect width="100" height="100" fill="${suit.deep}"/>`
    + `<circle cx="50" cy="50" r="42" fill="#ffffff" opacity="0.14"/>`
    + draw(suit.colour, suit.deep)
    + `</svg>`;
}

export function cardBack() {
  return `<svg viewBox="0 0 100 140" aria-hidden="true"><rect width="100" height="140" rx="8" fill="#2b2140"/>`
    + `<rect x="7" y="7" width="86" height="126" rx="6" fill="none" stroke="#e0a916" stroke-width="2"/>`
    + `<circle cx="50" cy="62" r="24" fill="none" stroke="#e0a916" stroke-width="2"/>`
    + `<path d="M50 42 l5 15 16 1 -13 9 5 15 -13-9 -13 9 5-15 -13-9 16-1Z" fill="#e0a916"/>`
    + `<text x="50" y="112" text-anchor="middle" font-size="11" fill="#f3e5c0" font-family="Georgia,serif">EMBERWICK</text></svg>`;
}
