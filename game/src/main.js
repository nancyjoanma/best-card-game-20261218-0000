// Emberwick Duel — a complete original card duel against the Warden.
// Rules in short: 20 life each, mana grows by one each of your turns,
// play creatures and spells from hand, creatures attack the foe's
// creatures or the foe (Guard must be faced first), first to drop the
// other to 0 life wins. Keyboard and mouse both play the whole game.
import { POOL, SUITS, byId, buildDeck, keywordLabel } from './cards.js';
import { cardArt, cardBack } from './art.js';
import { sfx, setMuted, isMuted } from './audio.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let uid = 1;

const DIFFICULTY = {
  apprentice: { label: 'Apprentice', foeLife: 16, blurb: 'The Warden holds back. Learn the table.' },
  warden:     { label: 'Warden',     foeLife: 20, blurb: 'A fair duel, lantern to lantern.' },
  archmage:   { label: 'Archmage',   foeLife: 24, blurb: 'The Warden at full flame. Good luck.' },
};

let S = null; // game state

function newPlayer(life) {
  return { life, maxLife: life, mana: 0, maxMana: 0, deck: [], hand: [], board: [], fatigue: 0 };
}

function freshState(difficulty = 'warden') {
  const rng = Math.random;
  const you = newPlayer(20);
  const foe = newPlayer(DIFFICULTY[difficulty].foeLife);
  you.deck = buildDeck(rng);
  foe.deck = buildDeck(rng);
  return {
    screen: 'title', difficulty, you, foe, turn: 1, active: 'you',
    selectedHand: -1, attacker: null, targeting: null, help: false,
    log: [], banner: '', busy: false,
    stats: { played: 0, damage: 0, turns: 0 },
    flash: new Set(),
  };
}

function log(text) {
  S.log.unshift(text);
  S.log = S.log.slice(0, 6);
}

function drawCards(who, n, quiet = false) {
  const p = S[who];
  for (let i = 0; i < n; i++) {
    if (p.deck.length === 0) {
      p.fatigue += 1;
      p.life -= p.fatigue;
      log(`${who === 'you' ? 'Your' : "The Warden's"} deck is empty — fatigue ${p.fatigue}!`);
      continue;
    }
    const id = p.deck.pop();
    if (p.hand.length < 7) p.hand.push(id);
    else log(`${who === 'you' ? 'Your' : "The Warden's"} hand is full — a card burns away.`);
  }
  if (!quiet && who === 'you') sfx.draw();
}

function summon(who, id) {
  const card = byId[id];
  const creature = {
    uid: uid++, id, atk: card.atk, hp: card.hp, maxHp: card.hp,
    ready: card.kw.includes('swift'), kw: [...card.kw],
  };
  S[who].board.push(creature);
  return creature;
}

function startGame(difficulty) {
  S = freshState(difficulty);
  S.screen = 'game';
  drawCards('you', 4, true);
  drawCards('foe', 4, true);
  S.you.maxMana = 1; S.you.mana = 1;
  S.banner = 'Your turn — play a card, then attack.';
  log('The duel begins. Bring the Warden to 0 life.');
  sfx.play();
  render();
}

function checkEnd() {
  if (S.foe.life <= 0 && S.you.life > 0) return finish(true);
  if (S.you.life <= 0) return finish(false);
  return false;
}

function finish(won) {
  S.screen = won ? 'win' : 'lose';
  S.banner = '';
  if (won) sfx.win(); else sfx.lose();
  render();
  return true;
}

function damageCreature(owner, creature, amount) {
  creature.hp -= amount;
  S.flash.add(creature.uid);
  if (creature.hp <= 0) {
    S[owner].board = S[owner].board.filter((c) => c.uid !== creature.uid);
    log(`${byId[creature.id].name} is destroyed.`);
  }
}

function damageFace(who, amount, drainFor = null) {
  S[who].life -= amount;
  if (drainFor && amount > 0) {
    const p = S[drainFor];
    p.life = Math.min(p.maxLife, p.life + amount);
  }
}

// Resolve arrival keywords (spark / draw) for a creature just played.
function arrival(who, creature) {
  const foeWho = who === 'you' ? 'foe' : 'you';
  for (const kw of creature.kw) {
    if (kw.startsWith('spark')) {
      const amount = Number(kw.slice(5));
      const targets = [...S[foeWho].board].sort((a, b) => b.atk - a.atk);
      if (targets.length) {
        log(`${byId[creature.id].name} sparks ${byId[targets[0].id].name} for ${amount}.`);
        damageCreature(foeWho, targets[0], amount);
      } else {
        log(`${byId[creature.id].name} sparks the ${foeWho === 'you' ? 'you' : 'Warden'} for ${amount}.`);
        damageFace(foeWho, amount);
      }
      sfx.hit();
    }
    if (kw.startsWith('draw')) drawCards(who, Number(kw.slice(4)));
  }
}

function castSpell(who, card, targetUid = null) {
  const foeWho = who === 'you' ? 'foe' : 'you';
  if (card.spell === 'damage3') {
    const target = S[foeWho].board.find((c) => c.uid === targetUid);
    if (target) { log(`${card.name} burns ${byId[target.id].name} for 3.`); damageCreature(foeWho, target, 3); }
    else { log(`${card.name} burns the ${foeWho === 'you' ? 'you' : 'Warden'} for 3.`); damageFace(foeWho, 3); }
    sfx.hit();
  } else if (card.spell === 'healDraw') {
    S[who].life = Math.min(S[who].maxLife, S[who].life + 4);
    drawCards(who, 1);
    log(`${card.name}: +4 life and a card.`);
    sfx.heal();
  } else if (card.spell === 'buffAll') {
    for (const c of S[who].board) { c.atk += 1; c.hp += 1; c.maxHp += 1; }
    log(`${card.name}: the whole row grows +1/+1.`);
    sfx.heal();
  } else if (card.spell === 'draw2') {
    drawCards(who, 2);
    log(`${card.name}: two cards drawn.`);
  }
}

function playFromHand(who, index, targetUid = null) {
  const p = S[who];
  const id = p.hand[index];
  const card = byId[id];
  if (!card || card.cost > p.mana) return false;
  if (card.kind === 'creature' && p.board.length >= 5) {
    if (who === 'you') { S.banner = 'Your row is full (5 creatures).'; render(); }
    return false;
  }
  p.mana -= card.cost;
  p.hand.splice(index, 1);
  if (who === 'you') S.stats.played += 1;
  if (card.kind === 'creature') {
    const creature = summon(who, id);
    log(`${who === 'you' ? 'You play' : 'Warden plays'} ${card.name} (${card.atk}/${card.hp}).`);
    sfx.play();
    arrival(who, creature);
  } else {
    log(`${who === 'you' ? 'You cast' : 'Warden casts'} ${card.name}.`);
    castSpell(who, card, targetUid);
  }
  return true;
}

function legalTargets(attackerOwner) {
  const foeWho = attackerOwner === 'you' ? 'foe' : 'you';
  const guards = S[foeWho].board.filter((c) => c.kw.includes('guard'));
  return guards.length ? guards.map((c) => c.uid) : [...S[foeWho].board.map((c) => c.uid), 'face'];
}

function attack(who, attackerUid, target) {
  const foeWho = who === 'you' ? 'foe' : 'you';
  const attacker = S[who].board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.ready) return false;
  if (!legalTargets(who).includes(target)) return false;
  attacker.ready = false;
  const drain = attacker.kw.includes('drain') ? who : null;
  if (target === 'face') {
    damageFace(foeWho, attacker.atk, drain);
    if (who === 'you') S.stats.damage += attacker.atk;
    log(`${byId[attacker.id].name} strikes ${foeWho === 'you' ? 'you' : 'the Warden'} for ${attacker.atk}${drain ? ' and drains life' : ''}.`);
    sfx.hurt();
  } else {
    const defender = S[foeWho].board.find((c) => c.uid === target);
    log(`${byId[attacker.id].name} (${attacker.atk}) attacks ${byId[defender.id].name} (${defender.atk}).`);
    damageCreature(foeWho, defender, attacker.atk);
    damageCreature(who, attacker, defender.atk);
    sfx.hit();
  }
  return true;
}

function beginTurn(who) {
  const p = S[who];
  p.maxMana = Math.min(10, p.maxMana + 1);
  p.mana = p.maxMana;
  for (const c of p.board) c.ready = true;
  drawCards(who, 1);
}

// --- The Warden's brain: readable, counterable choices. ---------------
// Plays its biggest affordable card, burns your scariest creature with
// Flare, trades only when the trade favours it, otherwise goes face —
// unless you are in lethal range, when everything swings at you.
function wardenStep() {
  const foe = S.foe;
  // Cast Flare at the biggest threat it can kill.
  const flareIdx = foe.hand.findIndex((id) => byId[id].spell === 'damage3' && byId[id].cost <= foe.mana);
  if (flareIdx >= 0) {
    const killable = [...S.you.board].filter((c) => c.hp <= 3).sort((a, b) => b.atk - a.atk)[0];
    if (killable && killable.atk >= 3) { playFromHand('foe', flareIdx, killable.uid); return true; }
    if (S.you.life <= 3) { playFromHand('foe', flareIdx, null); return true; }
  }
  // Play the most expensive affordable creature, then other spells.
  let best = -1;
  foe.hand.forEach((id, i) => {
    const card = byId[id];
    if (card.cost > foe.mana) return;
    if (card.kind === 'creature' && foe.board.length >= 5) return;
    if (card.spell === 'buffAll' && foe.board.length === 0) return;
    if (card.spell === 'healDraw' && foe.life > foe.maxLife - 3 && foe.hand.length > 2) return;
    if (best < 0 || card.cost > byId[foe.hand[best]].cost) best = i;
  });
  if (best >= 0 && byId[foe.hand[best]].spell !== 'damage3') { playFromHand('foe', best); return true; }
  // Attack with one ready creature.
  const ready = foe.board.filter((c) => c.ready && c.atk > 0);
  if (ready.length) {
    const attacker = ready[0];
    const legal = legalTargets('foe');
    const faceDamage = ready.reduce((sum, c) => sum + c.atk, 0);
    let target = 'face';
    if (!legal.includes('face')) target = legal[0];
    else if (S.you.life > faceDamage) {
      const goodTrade = S.you.board.find((c) => legal.includes(c.uid)
        && attacker.atk >= c.hp && c.atk < attacker.hp && c.atk >= 3);
      if (goodTrade) target = goodTrade.uid;
    }
    attack('foe', attacker.uid, target);
    return true;
  }
  return false;
}

function endTurn() {
  if (S.screen !== 'game' || S.active !== 'you' || S.busy) return;
  S.selectedHand = -1; S.attacker = null; S.targeting = null;
  S.active = 'foe';
  S.banner = 'The Warden considers the table…';
  S.busy = true;
  sfx.turn();
  render();
  beginTurn('foe');
  if (checkEnd()) return;
  const step = () => {
    if (S.screen !== 'game') return;
    let acted = false;
    try { acted = wardenStep(); } catch { acted = false; }
    render();
    if (checkEnd()) return;
    if (acted) { setTimeout(step, 620); return; }
    S.turn += 1;
    S.stats.turns += 1;
    S.active = 'you';
    S.busy = false;
    beginTurn('you');
    S.banner = `Turn ${S.turn} — your move.`;
    sfx.turn();
    render();
    checkEnd();
  };
  setTimeout(step, 650);
}

// --- Rendering ---------------------------------------------------------

function manaPips(p) {
  let out = '';
  for (let i = 0; i < p.maxMana; i++) out += `<span class="pip${i < p.mana ? ' on' : ''}"></span>`;
  return `<span class="mana" title="Mana ${p.mana}/${p.maxMana}">${out}<b>${p.mana}/${p.maxMana}</b></span>`;
}

function lifeBar(p, who) {
  const pct = Math.max(0, Math.min(100, (p.life / p.maxLife) * 100));
  return `<div class="life ${who}"><span class="heart">♥</span><b>${p.life}</b>`
    + `<span class="bar"><i style="width:${pct}%"></i></span><small>/ ${p.maxLife} life</small></div>`;
}

function cardFace(id, opts = {}) {
  const card = byId[id];
  const suit = SUITS[card.suit];
  const playable = opts.playable ? ' playable' : '';
  const selected = opts.selected ? ' selected' : '';
  const stats = card.kind === 'creature'
    ? `<span class="atk" title="Attack">${card.atk}</span><span class="hp" title="Health">${card.hp}</span>`
    : `<span class="spell-tag">SPELL</span>`;
  const kws = (card.kw ?? []).map((k) => `<em>${keywordLabel(k)}</em>`).join('');
  return `<button class="card${playable}${selected}" style="--suit:${suit.colour};--deep:${suit.deep}"`
    + ` data-action="${opts.action ?? 'hand'}" data-index="${opts.index ?? ''}" ${opts.disabled ? 'disabled' : ''}`
    + ` aria-label="${card.name}, cost ${card.cost}${card.kind === 'creature' ? `, ${card.atk} attack ${card.hp} health` : ''}. ${card.text}">`
    + `<span class="cost" title="Mana cost">${card.cost}</span>`
    + `<span class="cname">${card.name}</span>`
    + `<span class="suit" title="${suit.name} suit">${suit.glyph} ${suit.name}</span>`
    + `<span class="art">${cardArt(card)}</span>`
    + `<span class="ctext">${kws}${card.text}</span>`
    + `<span class="cstats">${stats}</span></button>`;
}

function creatureTile(creature, owner) {
  const card = byId[creature.id];
  const suit = SUITS[card.suit];
  const mine = owner === 'you';
  const canAttack = mine && S.active === 'you' && !S.busy && creature.ready && creature.atk > 0;
  const isAttacker = S.attacker === creature.uid;
  const isTarget = (S.attacker !== null && owner === 'foe' && legalTargets('you').includes(creature.uid))
    || (S.targeting !== null && owner === 'foe');
  const hurt = creature.hp < creature.maxHp ? ' hurt' : '';
  const flash = S.flash.has(creature.uid) ? ' flash' : '';
  const kws = creature.kw.filter((k) => ['swift', 'guard', 'drain'].includes(k))
    .map((k) => `<em>${keywordLabel(k)}</em>`).join('');
  return `<button class="creature${canAttack ? ' ready' : ''}${isAttacker ? ' attacker' : ''}${isTarget ? ' target' : ''}${flash}"`
    + ` style="--suit:${suit.colour};--deep:${suit.deep}" data-action="creature" data-owner="${owner}" data-uid="${creature.uid}"`
    + ` aria-label="${card.name}, ${creature.atk} attack, ${creature.hp} health${creature.kw.includes('guard') ? ', guard' : ''}">`
    + `<span class="art">${cardArt(card)}</span>`
    + `<span class="cname">${card.name}</span>`
    + `<span class="suit">${suit.glyph} ${suit.name}</span>`
    + `<span class="kws">${kws}${canAttack ? '<em class="go">READY</em>' : ''}</span>`
    + `<span class="cstats"><span class="atk">${creature.atk}</span><span class="hp${hurt}">${creature.hp}</span></span></button>`;
}

function boardRow(owner) {
  const p = S[owner];
  const tiles = p.board.map((c) => creatureTile(c, owner)).join('');
  const empty = p.board.length === 0
    ? `<div class="empty-row">${owner === 'you' ? 'Your creatures will stand here — play a card below.' : "The Warden's row is empty."}</div>` : '';
  return `<section class="board ${owner}" aria-label="${owner === 'you' ? 'Your' : "Warden's"} creatures">${tiles}${empty}</section>`;
}

function portrait(who) {
  const isFoe = who === 'foe';
  const targetable = isFoe && ((S.attacker !== null && legalTargets('you').includes('face')) || S.targeting !== null);
  const face = isFoe
    ? `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#2b2140"/><path d="M28 78 Q50 30 72 78 L64 78 Q50 48 36 78Z" fill="#4a3577"/><circle cx="50" cy="46" r="13" fill="#f3d9ae"/><path d="M34 40 Q50 18 66 40 L60 30 Q50 24 40 30Z" fill="#e0a916"/><circle cx="45" cy="46" r="2.4" fill="#2b2140"/><circle cx="55" cy="46" r="2.4" fill="#2b2140"/><path d="M44 56 Q50 60 56 56" stroke="#2b2140" stroke-width="2.4" fill="none"/></svg>`
    : `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#173a2e"/><circle cx="50" cy="44" r="15" fill="#f3d9ae"/><path d="M30 84 Q50 58 70 84Z" fill="#3f9e4d"/><path d="M34 38 Q50 20 66 38 L62 30 Q50 24 38 30Z" fill="#7c4a21"/><circle cx="45" cy="44" r="2.4" fill="#173a2e"/><circle cx="55" cy="44" r="2.4" fill="#173a2e"/><path d="M44 53 Q50 57 56 53" stroke="#173a2e" stroke-width="2.4" fill="none"/></svg>`;
  return `<button class="portrait${targetable ? ' target' : ''}" data-action="face" data-owner="${who}"`
    + ` aria-label="${isFoe ? 'The Warden' : 'You'}, ${S[who].life} life">${face}`
    + `<span>${isFoe ? 'THE WARDEN' : 'YOU'}</span></button>`;
}

function headerRow(who) {
  const p = S[who];
  const backs = who === 'foe'
    ? `<span class="backs" title="Warden's hand">${p.hand.map(() => `<span class="back">${cardBack()}</span>`).join('')}</span>` : '';
  return `<div class="headrow ${who}">${portrait(who)}${lifeBar(p, who)}${manaPips(p)}`
    + `<span class="deck" title="Cards left in deck">▦ deck ${p.deck.length}</span>`
    + `<span class="handcount">✋ hand ${p.hand.length}</span>${backs}</div>`;
}

function tableHTML() {
  const hand = S.you.hand.map((id, i) => {
    const card = byId[id];
    const playable = S.active === 'you' && !S.busy && card.cost <= S.you.mana
      && (card.kind !== 'creature' || S.you.board.length < 5);
    return cardFace(id, { index: i, playable, selected: S.selectedHand === i });
  }).join('');
  const logHtml = S.log.map((l) => `<li>${l}</li>`).join('');
  return `<div class="table">
    ${headerRow('foe')}
    ${boardRow('foe')}
    <div class="midline">
      <div class="banner" role="status">${S.banner || (S.active === 'you' ? 'Your move.' : 'The Warden moves…')}</div>
      <div class="turnchip">TURN ${S.turn} · ${DIFFICULTY[S.difficulty].label.toUpperCase()}</div>
      <button class="endturn" data-action="end" ${S.active !== 'you' || S.busy ? 'disabled' : ''}>End turn ⏎</button>
      <button class="iconbtn" data-action="help" aria-label="How to play">?</button>
      <button class="iconbtn" data-action="mute" aria-label="Toggle sound">${isMuted() ? '🔇' : '🔊'}</button>
    </div>
    ${boardRow('you')}
    <div class="handwrap">
      <div class="hand" aria-label="Your hand">${hand || '<div class="empty-row">Your hand is empty.</div>'}</div>
      <aside class="logbox"><h3>Table talk</h3><ul>${logHtml}</ul>
      <p class="keys">Keys: 1–7 pick a card · Enter play · E end turn · H help · M mute</p></aside>
    </div>
    ${headerRow('you')}
  </div>`;
}

function titleHTML() {
  const fan = ['ash-phoenix', 'tide-knight', 'bramble-bear', 'comet-rider', 'flare']
    .map((id, i) => `<span class="fan f${i}">${cardFace(id, { action: 'none', disabled: true })}</span>`).join('');
  const diffs = Object.entries(DIFFICULTY).map(([key, d]) =>
    `<button class="diff" data-action="start" data-diff="${key}"><b>${d.label}</b><small>Warden life ${d.foeLife} — ${d.blurb}</small></button>`).join('');
  return `<div class="overlay title-screen">
    <div class="lanterns" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
    <h1>EMBERWICK<br><span>DUEL</span></h1>
    <p class="tagline">A lantern-lit card duel against the Warden of the Wick.
    Four suits — <b class="s-ember">▲ Ember</b>, <b class="s-tide">● Tide</b>,
    <b class="s-leaf">◆ Leaf</b>, <b class="s-star">★ Star</b> — one table, twenty life.</p>
    <div class="fanrow">${fan}</div>
    <p class="how">Play creatures and spells with growing mana, attack past
    <b>Guard</b>, drain, spark and bloom your way to 0 — before the Warden does it to you.</p>
    <div class="diffs">${diffs}</div>
    <button class="ghost" data-action="help">How to play (H)</button>
  </div>`;
}

function endHTML(won) {
  const fan = (won ? ['ash-phoenix', 'comet-rider', 'old-oak'] : ['kiln-golem', 'mist-serpent', 'tide-knight'])
    .map((id, i) => `<span class="fan f${i}">${cardFace(id, { action: 'none', disabled: true })}</span>`).join('');
  return `<div class="overlay end-screen ${won ? 'won' : 'lost'}">
    <div class="lanterns" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
    <h1>${won ? '🏆 VICTORY' : '🕯 DEFEAT'}</h1>
    <p class="tagline">${won
      ? 'The Warden bows, and every lantern in Emberwick flares gold. The table is yours.'
      : 'The Warden dims your lantern with a polite nod. Shuffle up and duel again.'}</p>
    <div class="scoreboard">
      <div><small>YOUR LIFE</small><b>${Math.max(0, S.you.life)} ♥</b></div>
      <div><small>WARDEN LIFE</small><b>${Math.max(0, S.foe.life)} ♥</b></div>
      <div><small>TURNS</small><b>${S.turn}</b></div>
      <div><small>CARDS PLAYED</small><b>${S.stats.played}</b></div>
      <div><small>DAMAGE DEALT</small><b>${S.stats.damage}</b></div>
      <div><small>DIFFICULTY</small><b>${DIFFICULTY[S.difficulty].label}</b></div>
    </div>
    <div class="fanrow small">${fan}</div>
    <div class="diffs"><button class="diff" data-action="start" data-diff="${S.difficulty}"><b>Rematch (R)</b><small>Same Warden, fresh shuffle.</small></button>
    <button class="diff" data-action="title"><b>Title screen</b><small>Pick a different Warden.</small></button></div>
  </div>`;
}

function helpHTML() {
  return `<div class="overlay help-screen" role="dialog" aria-label="How to play">
    <h2>How to play Emberwick Duel</h2>
    <ul>
      <li><b>Goal:</b> drop the Warden from ${DIFFICULTY[S.difficulty].foeLife} life to 0 before your 20 runs out.</li>
      <li><b>Mana:</b> the blue crystal on each card is its cost. Your mana refills and grows by 1 each turn (max 10).</li>
      <li><b>Creatures</b> show <span class="atk inline">attack</span> and <span class="hp inline">health</span>. Click a glowing card in hand to play it; click a READY creature, then a target, to attack. Attackers take the defender's attack back.</li>
      <li><b>Guard</b> must be attacked first. <b>Swift</b> attacks at once. <b>Drain</b> heals you for face damage. <b>Spark</b> burns a foe on arrival. <b>Draw</b> refills your hand.</li>
      <li><b>Spells:</b> Lantern Flare needs a target — click it, then a foe or the Warden. Others resolve at once.</li>
      <li><b>Rows</b> hold 5 creatures, hands hold 7 cards. An empty deck bites: fatigue grows each draw.</li>
      <li><b>Keyboard:</b> 1–7 pick a hand card, Enter plays it, E ends the turn, Esc cancels, H help, M mute, R rematch.</li>
    </ul>
    <button class="diff" data-action="help"><b>Back to the table</b></button>
  </div>`;
}

function render() {
  S.flash = new Set([...S.flash].slice(-4));
  let html = '';
  if (S.screen === 'title') html = titleHTML();
  else if (S.screen === 'win') html = tableHTML() + endHTML(true);
  else if (S.screen === 'lose') html = tableHTML() + endHTML(false);
  else html = tableHTML();
  if (S.help) html += helpHTML();
  app.innerHTML = html;
  if (S.flash.size) setTimeout(() => { S.flash.clear(); if (S.screen === 'game') render(); }, 450);
}

// --- Input -------------------------------------------------------------

function chooseHand(index) {
  if (S.screen !== 'game' || S.active !== 'you' || S.busy) return;
  const id = S.you.hand[index];
  if (!id) return;
  const card = byId[id];
  S.attacker = null;
  if (card.cost > S.you.mana) {
    S.selectedHand = index;
    S.banner = `${card.name} costs ${card.cost} mana — you have ${S.you.mana}.`;
    render();
    return;
  }
  if (card.spell === 'damage3') {
    S.selectedHand = index;
    S.targeting = index;
    S.banner = 'Lantern Flare: click a foe creature or the Warden.';
    render();
    return;
  }
  S.selectedHand = -1; S.targeting = null;
  if (playFromHand('you', index)) {
    S.banner = 'Played. Attack with READY creatures, or end your turn.';
    render();
    checkEnd();
  } else render();
}

function chooseCreature(owner, creatureUid) {
  if (S.screen !== 'game' || S.active !== 'you' || S.busy) return;
  if (owner === 'foe' && S.targeting !== null) {
    const index = S.targeting;
    S.targeting = null; S.selectedHand = -1;
    playFromHand('you', index, creatureUid);
    S.banner = 'Flare spent. Anything else?';
    render(); checkEnd();
    return;
  }
  if (owner === 'you') {
    const creature = S.you.board.find((c) => c.uid === creatureUid);
    if (creature && creature.ready && creature.atk > 0) {
      S.attacker = S.attacker === creatureUid ? null : creatureUid;
      S.selectedHand = -1;
      S.banner = S.attacker
        ? `${byId[creature.id].name} readies — click a highlighted foe${legalTargets('you').includes('face') ? ' or the Warden' : ' (Guard first!)'}.`
        : 'Attack cancelled.';
      sfx.click();
    } else if (creature) {
      S.banner = `${byId[creature.id].name} cannot attack yet — Swift creatures strike at once, others wait a turn.`;
    }
    render();
    return;
  }
  if (owner === 'foe' && S.attacker !== null) {
    if (attack('you', S.attacker, creatureUid)) {
      S.attacker = null;
      S.banner = 'A blow lands. Keep going or end your turn.';
      render(); checkEnd();
    } else {
      S.banner = 'A Guard creature must be faced first!';
      render();
    }
  }
}

function chooseFace(owner) {
  if (S.screen !== 'game' || S.active !== 'you' || S.busy || owner !== 'foe') return;
  if (S.targeting !== null) {
    const index = S.targeting;
    S.targeting = null; S.selectedHand = -1;
    playFromHand('you', index, null);
    render(); checkEnd();
    return;
  }
  if (S.attacker !== null) {
    if (attack('you', S.attacker, 'face')) {
      S.attacker = null;
      S.banner = 'Straight to the Warden! End turn when ready.';
      render(); checkEnd();
    } else {
      S.banner = 'A Guard creature blocks the way!';
      render();
    }
  }
}

app.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const action = el.dataset.action;
  if (action === 'start') startGame(el.dataset.diff || 'warden');
  else if (action === 'title') { S = freshState(S.difficulty); render(); }
  else if (action === 'help') { S.help = !S.help; render(); }
  else if (action === 'mute') { setMuted(!isMuted()); render(); }
  else if (action === 'end') endTurn();
  else if (action === 'hand') chooseHand(Number(el.dataset.index));
  else if (action === 'creature') chooseCreature(el.dataset.owner, Number(el.dataset.uid));
  else if (action === 'face') chooseFace(el.dataset.owner);
});

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'h') { S.help = !S.help; render(); return; }
  if (key === 'm') { setMuted(!isMuted()); render(); return; }
  if (S.screen === 'title' && (key === 'enter' || key === ' ')) { startGame('warden'); return; }
  if ((S.screen === 'win' || S.screen === 'lose') && key === 'r') { startGame(S.difficulty); return; }
  if (S.screen !== 'game') return;
  if (key >= '1' && key <= '7') chooseHand(Number(key) - 1);
  else if (key === 'e' || key === 'enter') {
    if (S.selectedHand >= 0 && key === 'enter') chooseHand(S.selectedHand);
    else endTurn();
  } else if (key === 'escape') {
    S.selectedHand = -1; S.attacker = null; S.targeting = null; S.help = false;
    S.banner = 'Selection cleared.';
    render();
  }
});

// --- Screenshot presets: real states of the game's own code -----------
function shotState(kind) {
  S = freshState('warden');
  const put = (who, id, ready, hpDelta = 0) => {
    const c = summon(who, id);
    c.ready = ready;
    c.hp += hpDelta;
    return c;
  };
  S.you.deck = buildDeck(() => 0.42).slice(0, 17);
  S.foe.deck = buildDeck(() => 0.63).slice(0, 18);
  if (kind === 'title') { S.screen = 'title'; return; }
  S.screen = 'game';
  S.turn = 6;
  S.you.life = 14; S.foe.life = 9;
  S.you.maxMana = 6; S.you.mana = 6;
  S.foe.maxMana = 6; S.foe.mana = 1;
  put('foe', 'tide-knight', false, -1);
  put('foe', 'mist-serpent', false);
  put('foe', 'cinder-imp', false);
  put('you', 'hearth-fox', true, -1);
  put('you', 'lantern-moth', true);
  put('you', 'kiln-golem', false, -2);
  S.you.hand = ['ash-phoenix', 'flare', 'bloom', 'brook-sprite', 'wish'];
  S.foe.hand = ['old-oak', 'rain', 'comet-rider', 'seedling'];
  S.selectedHand = 0;
  S.stats = { played: 9, damage: 11, turns: 5 };
  S.log = [
    'Hearth Fox strikes the Warden for 3.',
    'Warden plays Mist Serpent (5/5).',
    'Lantern Moth drains 2 life back to you.',
    'Kiln Golem blocks the Cinder Imp.',
  ];
  S.banner = 'Turn 6 — Ash Phoenix is playable. Attack, or end your turn.';
  if (kind === 'win') {
    S.foe.life = 0; S.you.life = 11; S.turn = 9;
    S.stats = { played: 14, damage: 23, turns: 8 };
    S.screen = 'win';
  }
  if (kind === 'loss') {
    S.you.life = 0; S.foe.life = 7; S.turn = 10;
    S.stats = { played: 13, damage: 13, turns: 9 };
    S.screen = 'lose';
  }
}

if (SHOT) shotState(SHOT);
else S = freshState('warden');
render();
