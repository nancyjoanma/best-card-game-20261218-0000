// Emberwick Duel — the card pool. Four original suits, told apart by
// colour, shape and name: Ember (flame), Tide (drop), Leaf (leaf),
// Star (star). Every card shows its mana cost, and creatures show
// attack / health, so a hand reads at a glance.

export const SUITS = {
  ember: { name: 'Ember', glyph: '▲', colour: '#e4572e', deep: '#7c2410' },
  tide:  { name: 'Tide',  glyph: '●', colour: '#2e86c8', deep: '#123f63' },
  leaf:  { name: 'Leaf',  glyph: '◆', colour: '#3f9e4d', deep: '#17512a' },
  star:  { name: 'Star',  glyph: '★', colour: '#e0a916', deep: '#6e4d05' },
};

// kind: 'creature' | 'spell'
// keywords: swift (may attack at once), guard (must be attacked first),
// drain (face damage heals you), spark N (deal N to a foe on arrival),
// draw N (draw N cards on arrival / when cast).
export const POOL = [
  { id: 'cinder-imp',   name: 'Cinder Imp',    suit: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, kw: ['swift'],        art: 'imp',    text: 'Swift. Strikes the turn it arrives.' },
  { id: 'hearth-fox',   name: 'Hearth Fox',    suit: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2, kw: [],               art: 'fox',    text: 'A warm nose for trouble.' },
  { id: 'kiln-golem',   name: 'Kiln Golem',    suit: 'ember', kind: 'creature', cost: 4, atk: 4, hp: 6, kw: ['guard'],        art: 'golem',  text: 'Guard. Foes must face the kiln first.' },
  { id: 'ash-phoenix',  name: 'Ash Phoenix',   suit: 'ember', kind: 'creature', cost: 6, atk: 6, hp: 5, kw: ['swift', 'spark2'], art: 'phoenix', text: 'Swift. Spark 2: burns a foe for 2 on arrival.' },
  { id: 'brook-sprite', name: 'Brook Sprite',  suit: 'tide',  kind: 'creature', cost: 1, atk: 1, hp: 2, kw: ['draw1'],        art: 'sprite', text: 'Draw a card when it arrives.' },
  { id: 'tide-knight',  name: 'Tide Knight',   suit: 'tide',  kind: 'creature', cost: 3, atk: 3, hp: 4, kw: ['guard'],        art: 'knight', text: 'Guard. The shore holds.' },
  { id: 'mist-serpent', name: 'Mist Serpent',  suit: 'tide',  kind: 'creature', cost: 5, atk: 5, hp: 5, kw: ['drain'],        art: 'serpent', text: 'Drain. Face damage heals you.' },
  { id: 'seedling',     name: 'Seedling',      suit: 'leaf',  kind: 'creature', cost: 1, atk: 1, hp: 3, kw: [],               art: 'seed',   text: 'Small, patient, rooted.' },
  { id: 'bramble-bear', name: 'Bramble Bear',  suit: 'leaf',  kind: 'creature', cost: 4, atk: 5, hp: 5, kw: [],               art: 'bear',   text: 'Mostly thorns. Partly bear.' },
  { id: 'old-oak',      name: 'The Old Oak',   suit: 'leaf',  kind: 'creature', cost: 7, atk: 7, hp: 9, kw: ['guard'],        art: 'oak',    text: 'Guard. Older than the table.' },
  { id: 'lantern-moth', name: 'Lantern Moth',  suit: 'star',  kind: 'creature', cost: 2, atk: 2, hp: 3, kw: ['drain'],        art: 'moth',   text: 'Drain. It drinks the lamplight.' },
  { id: 'comet-rider',  name: 'Comet Rider',   suit: 'star',  kind: 'creature', cost: 5, atk: 6, hp: 4, kw: ['swift'],        art: 'comet',  text: 'Swift. Gone before the echo.' },
  { id: 'flare',        name: 'Lantern Flare', suit: 'ember', kind: 'spell',    cost: 2, spell: 'damage3', art: 'flare',  text: 'Deal 3 damage to any foe.' },
  { id: 'rain',         name: 'Kind Rain',     suit: 'tide',  kind: 'spell',    cost: 2, spell: 'healDraw', art: 'rain',  text: 'Restore 4 life. Draw a card.' },
  { id: 'bloom',        name: 'Sudden Bloom',  suit: 'leaf',  kind: 'spell',    cost: 3, spell: 'buffAll', art: 'bloom',  text: 'Your creatures gain +1/+1.' },
  { id: 'wish',         name: 'Falling Wish',  suit: 'star',  kind: 'spell',    cost: 1, spell: 'draw2',   art: 'wish',   text: 'Draw two cards.' },
];

export const byId = Object.fromEntries(POOL.map((c) => [c.id, c]));

// A 32-card deck: two copies of every card, shuffled with the given rng.
export function buildDeck(rng) {
  const deck = [];
  for (const card of POOL) deck.push(card.id, card.id);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function keywordLabel(kw) {
  if (kw === 'swift') return 'SWIFT';
  if (kw === 'guard') return 'GUARD';
  if (kw === 'drain') return 'DRAIN';
  if (kw.startsWith('spark')) return 'SPARK ' + kw.slice(5);
  if (kw.startsWith('draw')) return 'DRAW ' + kw.slice(4);
  return kw.toUpperCase();
}
