// Tijdlijst – game: engine (shared by every mode), screens, sound and online play via PeerJS.
{
const $ = s => document.querySelector(s);
const K = Object.fromEntries(KAARTEN.map(k => [k.id, k]));
const LICHT = { renaissance: 1, rococo: 1, impressionisme: 1, postimpressionisme: 1 };
const GLOED = { renaissance: 'rgba(246,223,124,.6)', barok: 'rgba(207,52,70,.6)', rococo: 'rgba(242,155,191,.6)', romantiek: 'rgba(111,191,124,.55)', impressionisme: 'rgba(140,200,240,.6)', postimpressionisme: 'rgba(255,154,58,.6)', modern: 'rgba(170,185,180,.45)' };
const JUICHT = ['Goed!', 'Precies!', 'Knap gedaan!', 'Kunstkenner!', 'Raak!', 'Helemaal goed!'];
const BALEN = ['Mis!', 'Net niet!', 'Helaas!', 'Oei, nee!', 'Bijna!'];
const VLAM = '<svg viewBox="0 0 24 24"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9.5z"/></svg>';
const ERA_NAAM = { renaissance: 'Renaissance', barok: 'Barok & Gouden Eeuw', rococo: 'Rococo & Neoclassicisme', romantiek: 'Romantiek & Realisme', impressionisme: 'Impressionisme', postimpressionisme: 'Post-impressionisme', modern: 'Modern' };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const opslag = { get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

/* ================= ENGINE ================= */
function nieuwSpel(mode, spelers, doel) {
  const s = { mode, doel, players: spelers.map(p => ({ id: p.id, naam: p.naam, tl: [], levens: 3, reeks: 0, online: p.online !== false })),
    deck: shuf(KAARTEN.map(k => k.id)), aflegstapel: [], beurt: 0, beurtNr: 1, fase: 'plaats', kaart: null, uitslag: null, winnaar: null, rev: 0 };
  // Demo: je tijdlijn begint met een gewoon werk, daarna komen de 10 werken met een animatie elk één keer langs.
  if (mode === 'demo') { s.deck = shuf(ANIM_IDS); s.players[0].tl.push(shuf(KAARTEN.map(k => k.id).filter(id => !ANIM_IDS.includes(id)))[0]); }
  else s.players.forEach(p => p.tl.push(trek(s)));
  if (mode !== 'solo') s.beurt = Math.random() * s.players.length | 0;
  s.kaart = trek(s);
  return s;
}
function trek(s) { if (!s.deck.length) { s.deck = shuf(s.aflegstapel); s.aflegstapel = []; } return s.deck.pop(); }
function past(tl, plek, id) { const j = K[id].j, a = tl[plek - 1], b = tl[plek]; return (!a || K[a].j <= j) && (!b || j <= K[b].j); }
function actie(s, a) {
  const p = s.players[s.beurt];
  if (a.t === 'plaats') {
    if (s.fase !== 'plaats' || !(a.plek >= 0 && a.plek <= p.tl.length)) return false;
    const plek = a.plek | 0, goed = past(p.tl, plek, s.kaart);
    s.uitslag = { goed, id: s.kaart, plek };
    p.reeks = goed ? (p.reeks || 0) + 1 : 0;
    if (goed) p.tl.splice(plek, 0, s.kaart);
    else { s.aflegstapel.push(s.kaart); if (s.mode === 'solo') p.levens--; }
    s.fase = 'onthul';
  } else if (a.t === 'tijd') {                       // 30 seconds passed without placing
    if (s.fase !== 'plaats') return false;
    s.uitslag = { goed: false, id: s.kaart, plek: -1, tijd: true };
    p.reeks = 0; s.aflegstapel.push(s.kaart);
    if (s.mode === 'solo') p.levens--;
    s.fase = 'onthul';
  } else if (a.t === 'volgende') {
    if (s.fase !== 'onthul') return false;
    volgendeBeurt(s);
  } else return false;
  s.rev++;
  return true;
}
function volgendeBeurt(s) {
  const p = s.players[s.beurt];
  if ((s.mode === 'solo' && p.levens <= 0) || (s.mode === 'demo' && !s.deck.length) || (s.mode !== 'solo' && s.mode !== 'demo' && p.tl.length >= s.doel)) { s.fase = 'einde'; s.winnaar = p.id; s.kaart = null; return; }
  s.kaart = trek(s); s.uitslag = null; s.fase = 'plaats'; s.beurtNr = (s.beurtNr || 0) + 1;
  if (!s.players.some(q => q.online)) return;
  do s.beurt = (s.beurt + 1) % s.players.length; while (!s.players[s.beurt].online);
}

/* ================= SOUND ================= */
let geluidAan = opslag.get('tl-geluid', 'aan') === 'aan', ac = null;
function noot(f, d, t0 = 0, type = 'sine', v = .08) {
  if (!geluidAan) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + t0;
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02);
  } catch {}
}
const SFX = {
  tik: () => noot(1200, .04, 0, 'sine', .04),
  klik: () => noot(1500, .035, 0, 'sine', .05),
  leg: () => { noot(392, .06); noot(523, .08, .05); },
  goed: () => [523, 659, 784, 1046].forEach((f, i) => noot(f, .12, i * .08)),
  fout: () => { noot(330, .22, 0, 'triangle', .07); noot(247, .4, .14, 'triangle', .07); },
  win: () => [523, 659, 784, 1046, 784, 1046, 1319].forEach((f, i) => noot(f, .16, i * .11)),
};
const ICOON_AAN = '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" class="vol"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a7.8 7.8 0 0 1 0 11"/></svg>';
const ICOON_UIT = '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" class="vol"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
function geluidKnop() { $('#knopGeluid').innerHTML = geluidAan ? ICOON_AAN : ICOON_UIT; $('#knopGeluid').setAttribute('aria-pressed', geluidAan); }
$('#knopGeluid').onclick = () => { geluidAan = !geluidAan; opslag.set('tl-geluid', geluidAan ? 'aan' : 'uit'); geluidKnop(); SFX.tik(); };
geluidKnop();

/* ================= SCREENS ================= */
let S = null, mijnId = null, net = null, kijkId = null, vorig = { fase: null, rev: -1, beurt: -1 };
function toon(id) {
  const nu = document.getElementById(id), was = !nu.hidden;
  document.querySelectorAll('.scherm').forEach(m => m.hidden = m.id !== id);
  document.body.classList.toggle('inspel', id === 'spel');
  if (!was) { nu.classList.remove('in'); void nu.offsetWidth; nu.classList.add('in'); scrollTo({ top: 0 }); }
}
function record() { const r = +opslag.get('tl-record', 0); $('#record').textContent = r ? `Record: ${r} kaarten` : 'Nog geen record'; }
record();
document.querySelectorAll('[data-naar]').forEach(b => b.onclick = () => { stopNet(); toon(b.dataset.naar); });

function modal(html) { $('#modalInhoud').innerHTML = html; $('#modal').hidden = false; $('#modal .sluit').focus(); }
$('#modal').onclick = e => { if (e.target.id === 'modal' || e.target.closest('.sluit')) $('#modal').hidden = true; };
addEventListener('keydown', e => { if (e.key === 'Escape') $('#modal').hidden = true; });
const REGELS = `<h2>Hoe speel je?</h2><ol>
<li>Iedereen begint met <b>één kaart</b>, het jaartal is zichtbaar.</li>
<li>Op je beurt verschijnt een <b>schilderij</b>. Het jaartal zie je nog niet.</li>
<li>Tik op de plek in je tijdlijn waar je denkt dat het hoort: <b>ervoor, ertussen of erna</b>.</li>
<li>Je hebt <b>30 seconden</b> per kaart. Te laat? Dan telt hij als fout.</li>
<li>De kaart draait om. <b>Goed</b>: hij blijft liggen. <b>Fout</b>: hij gaat weg. Je leest meteen het <b>korte verhaal</b> achter het werk.</li>
<li>Hetzelfde jaartal? Dan is <b>ervoor en erna</b> allebei goed.</li>
<li><b>Samen:</b> wie als eerste 10 kaarten in zijn tijdlijn heeft, wint. <b>Alleen:</b> je hebt 3 levens, hoe lang wordt je tijdlijn?</li>
<li><b>Demo:</b> de 10 bekendste werken komen één keer langs, en bij elk werk zie je het verhaal als korte animatie.</li></ol>`;
$('#knopHelp').onclick = $('#knopHelp2').onclick = () => modal(REGELS);

/* ---- solo ---- */
$('#knopSolo').onclick = () => { SFX.tik(); stopNet(); mijnId = null; S = nieuwSpel('solo', [{ id: 'jij', naam: 'Jij' }], 999); start(); };
if ($('#knopDemo')) $('#knopDemo').onclick = () => { SFX.tik(); stopNet(); mijnId = null; S = nieuwSpel('demo', [{ id: 'jij', naam: 'Jij' }], ANIM_IDS.length); start(); };

/* ---- local ---- */
let namen = ['', ''];
function tekenNamen() {
  $('#namen').innerHTML = namen.map((n, i) => `<div class="naamrij"><input data-i="${i}" maxlength="16" placeholder="Speler ${i + 1}" value="${esc(n)}" aria-label="Naam speler ${i + 1}">${namen.length > 2 ? `<button class="knop zacht rond" data-weg="${i}" aria-label="Verwijder speler ${i + 1}">✕</button>` : ''}</div>`).join('');
  $('#knopErbij').hidden = namen.length >= 6;
}
$('#namen').oninput = e => { if (e.target.dataset.i) namen[e.target.dataset.i] = e.target.value; };
$('#namen').onclick = e => { const b = e.target.closest('[data-weg]'); if (b) { namen.splice(+b.dataset.weg, 1); tekenNamen(); } };
$('#knopErbij').onclick = () => { namen.push(''); tekenNamen(); $(`#namen input[data-i="${namen.length - 1}"]`).focus(); };
$('#knopLokaal').onclick = () => { SFX.tik(); tekenNamen(); toon('lokaal'); };
function keuzeGroep(el) { el.onclick = e => { const b = e.target.closest('button'); if (!b) return; el.querySelectorAll('button').forEach(x => x.classList.toggle('aan', x === b)); SFX.tik(); }; }
const doel = el => +el.querySelector('.aan').dataset.d;
keuzeGroep($('#doelLokaal')); keuzeGroep($('#doelOnline'));
$('#knopStartLokaal').onclick = () => {
  const sp = namen.map((n, i) => ({ id: 'p' + i, naam: n.trim() || 'Speler ' + (i + 1) }));
  mijnId = null; S = nieuwSpel('lokaal', sp, doel($('#doelLokaal'))); start();
};

function start() { kijkId = null; vorig = { fase: null, rev: -1, beurt: -1 }; toon('spel'); render(); }
$('#knopStop').onclick = () => {
  modal(`<h2>Stoppen?</h2><p>${S && S.mode === 'online' ? 'Je verlaat de kamer.' : 'Dit potje gaat verloren.'}</p><div class="einde"><div class="knoppen"><button class="knop rood" id="jaStop">Ja, stoppen</button><button class="knop zacht" id="neeStop">Doorspelen</button></div></div>`);
  $('#jaStop').onclick = () => { $('#modal').hidden = true; filmStart(null); stopNet(); S = null; record(); toon('start'); };
  $('#neeStop').onclick = () => $('#modal').hidden = true;
};

/* ================= GAME RENDERING ================= */
const isMijnBeurt = () => S.mode !== 'online' || S.players[S.beurt].id === mijnId;
const magVerder = () => isMijnBeurt() || (net && net.host);
function doe(a) {
  if (S.mode === 'online' && !net.host) { net.conn && net.conn.open && net.conn.send({ t: 'actie', a }); return; }
  if (actie(S, a)) { render(); stuur(); }
}

function kaartHTML(id, om, extra = '') {
  const k = K[id];
  return `<div class="kaart ${om ? 'om' : ''} ${extra}">
    <div class="kv voor"><div class="doek"><div class="blur" style="background-image:url(img/${k.id}.jpg)"></div><img src="img/${k.id}.jpg" alt="Schilderij"></div><div class="bordje"></div></div>
    <div class="kv achter e-${k.e} ${LICHT[k.e] ? 'licht' : 'donker'}"><span class="mrk">TIJDLIJST</span><span class="jaar">${k.j}</span><span class="tt">${esc(k.t)}</span><span class="sch">${esc(k.s)}</span><span class="st">${esc(k.st)}</span></div>
  </div>`;
}
const miniHTML = (id, kl = '') => { const k = K[id]; return `<button class="mini e-${k.e} ${LICHT[k.e] ? 'licht' : 'donker'} ${kl}" data-zie="${k.id}" aria-label="${k.j}, ${esc(k.t)}"><span class="j">${k.j}</span><span class="t">${esc(k.t)}</span></button>`; };
const verhaalHTML = id => VERHALEN[id] ? `<div class="verhaal"><span>Het verhaal</span><p>${esc(VERHALEN[id])}</p></div>` : '';
const wachtHTML = t =>`<p class="wacht"><i></i><i></i><i></i><span>${t}</span></p>`;

/* ---- 30-second timer: the host (or this device, offline) decides when time is up ---- */
const DUUR = 30000, OMTREK = 119.38;
let klok = null;
function regelKlok() {
  if (!S || S.fase !== 'plaats') { if (klok) clearTimeout(klok.to); klok = null; return; }
  const key = S.mode + ':' + S.beurtNr + ':' + S.kaart;
  if (klok && klok.key === key) return;
  if (klok) clearTimeout(klok.to);
  klok = { key, eind: Date.now() + DUUR, tik: 99 };
  if (S.mode !== 'online' || (net && net.host)) klok.to = setTimeout(() => {
    if (!klok || klok.key !== key || !S || S.fase !== 'plaats') return;
    if (actie(S, { t: 'tijd' })) { render(); stuur(); }
  }, DUUR);
  requestAnimationFrame(tikKlok);
}
function tikKlok() {
  if (!klok || !S || S.fase !== 'plaats') return;
  const rest = Math.max(0, klok.eind - Date.now()), sec = Math.ceil(rest / 1000), el = $('#klok');
  if (el) {
    el.querySelector('span').textContent = sec;
    el.querySelector('.voortgang').style.strokeDashoffset = OMTREK * (1 - rest / DUUR);
    el.classList.toggle('bijna', sec <= 10); el.classList.toggle('kritiek', sec <= 5);
  }
  if (sec <= 5 && sec > 0 && sec < klok.tik) { klok.tik = sec; SFX.klik(); }
  if (rest > 0) requestAnimationFrame(tikKlok);
}
const klokHTML = () => {
  const rest = klok ? Math.max(0, klok.eind - Date.now()) : DUUR, sec = Math.ceil(rest / 1000);
  return `<div class="klok ${sec <= 10 ? 'bijna' : ''} ${sec <= 5 ? 'kritiek' : ''}" id="klok" role="timer" aria-label="Tijd over"><svg viewBox="0 0 44 44"><circle class="ring" cx="22" cy="22" r="19"/><circle class="voortgang" cx="22" cy="22" r="19" style="stroke-dashoffset:${OMTREK * (1 - rest / DUUR)}"/></svg><span>${sec}</span></div>`;
};

function render() {
  if (!S) return;
  regelKlok();
  if (S.fase === 'lobby') return renderLobby();
  if ($('#spel').hidden) toon('spel');
  const p = S.players[S.beurt], mijn = isMijnBeurt();
  const nieuweBeurt = vorig.beurt !== S.beurt || (vorig.fase === 'onthul' && S.fase === 'plaats');
  if (nieuweBeurt || !S.players.some(q => q.id === kijkId)) kijkId = p.id;
  const kijk = S.players.find(q => q.id === kijkId);

  // info + players
  $('#spelInfo').textContent = S.mode === 'solo' ? 'Alleen spelen' : S.mode === 'demo' ? 'Demo · 10 animaties' : S.mode === 'online' ? `Kamer ${net ? net.code : ''} · tot ${S.doel} kaarten` : `Tot ${S.doel} kaarten`;
  $('#spelers').innerHTML = S.players.map((q, i) => {
    const st = S.mode === 'solo'
      ? `<span>Levens</span>${[0, 1, 2].map(n => `<i class="hart ${n < q.levens ? '' : 'leeg'}"></i>`).join('')}`
      : S.mode === 'demo' ? `<span class="n">Werk</span><span class="tel">${S.doel - S.deck.length}/${S.doel}</span>`
      : `<span class="n">${esc(q.naam)}${q.id === mijnId ? ' (jij)' : ''}</span><span class="tel">${q.tl.length}/${S.doel}</span>`;
    return `<button class="chip ${i === S.beurt && S.mode !== 'solo' ? 'beurt' : ''} ${q.online ? '' : 'weg'} ${q.id === kijkId && S.mode !== 'solo' ? 'kijk' : ''}" data-kijk="${esc(q.id)}">${st}</button>`;
  }).join('');

  // table
  const t = $('#tafel');
  if (S.fase === 'einde') { filmStart(null); renderEinde(); vorig = { fase: S.fase, rev: S.rev, beurt: S.beurt }; return; }
  const flipNu = S.fase === 'onthul' && vorig.fase !== 'onthul';
  const kaart = kaartHTML(S.kaart, S.fase === 'onthul' && !flipNu, vorig.fase !== S.fase && S.fase === 'plaats' ? 'nieuwkomer' : '');
  let paneel = '';
  const wie = S.mode === 'online' ? esc(p.naam) : '';
  if (S.fase === 'plaats') {
    paneel = mijn
      ? `<h3>${S.mode === 'lokaal' ? esc(p.naam) + ' is aan de beurt' : 'Waar hoort dit schilderij?'}</h3><p>Tik op een <span class="plusje">+</span> in je tijdlijn: ervoor, ertussen of erna.</p><p class="zacht">Je hebt 30 seconden. Kijk naar de stijl, de kleding en de kleuren. Tik op het schilderij om het groot te zien.</p>`
      : `<h3>${wie} is aan de beurt</h3>${wachtHTML('Kijk mee: waar zou jij hem leggen?')}`;
  } else if (S.fase === 'onthul') {
    const u = S.uitslag, k = K[u.id], tl = p.tl;
    let uitleg;
    if (u.goed) uitleg = `${k.j} past precies op die plek.`;
    else {
      const zonder = tl; let i = 0; while (i < zonder.length && K[zonder[i]].j < k.j) i++;
      const a = zonder[i - 1], b = zonder[i];
      uitleg = a && b ? `${k.j} hoorde tussen ${K[a].j} en ${K[b].j}.` : a ? `${k.j} hoorde na ${K[a].j}.` : `${k.j} hoorde vóór ${K[b].j}.`;
    }
    const eind = (S.mode === 'solo' && p.levens <= 0) || (S.mode === 'demo' && !S.deck.length) || (S.mode !== 'solo' && S.mode !== 'demo' && u.goed && p.tl.length >= S.doel);
    const zin = u.tijd ? 'Tijd is op!' : u.goed ? JUICHT[S.rev % JUICHT.length] : BALEN[S.rev % BALEN.length];
    paneel = `<div class="banner ${u.goed ? 'goed' : 'mis'}">${zin}</div>${u.goed && p.reeks >= 2 ? `<span class="reeks">${VLAM} ${p.reeks} op rij!</span>` : ''}
      <p class="werk"><b>${esc(k.t)}</b><span>${esc(k.s)}, ${k.j}</span></p>${filmHTML(k.id) || verhaalHTML(k.id)}<p class="zacht">${uitleg}${S.mode === 'solo' && !u.goed ? ` Nog ${p.levens} ${p.levens === 1 ? 'leven' : 'levens'}.` : ''}</p>
      ${magVerder() ? `<button class="knop goud groot" data-a="volgende">${eind ? 'Bekijk de uitslag' : 'Volgende kaart'} →</button>` : wachtHTML(`${wie} gaat zo verder…`)}`;
  }
  t.innerHTML = `<div class="kaartvak ${S.fase === 'onthul' ? 'onthuld' : ''}" style="--gloed:${S.fase === 'onthul' ? GLOED[K[S.kaart].e] : 'rgba(243,212,136,.35)'}">${kaart}${S.fase === 'plaats' ? klokHTML() : ''}</div><div class="paneel" aria-live="polite">${paneel}</div>`;
  filmStart(S.fase === 'onthul' ? S.kaart + ':' + S.beurtNr : null, flipNu ? 1100 : 0);

  // timeline
  $('#tlNaam').textContent = (S.mode === 'solo' || S.mode === 'demo') ? 'Jouw tijdlijn' : `Tijdlijn van ${kijk.naam}${kijk.id === mijnId ? ' (jij)' : ''}`;
  $('#tlTeller').textContent = (S.mode === 'solo' || S.mode === 'demo') ? `${kijk.tl.length} ${kijk.tl.length === 1 ? 'kaart' : 'kaarten'}` : `${kijk.tl.length} van ${S.doel}`;
  const actief = kijk.id === p.id;
  const kanLeggen = actief && mijn && S.fase === 'plaats';
  let h = '';
  const tl = kijk.tl.slice();
  const spook = actief && S.fase === 'onthul' && !S.uitslag.goed ? S.uitslag.plek : -1;
  for (let i = 0; i <= tl.length; i++) {
    if (i === spook) h += miniHTML(S.kaart, 'fout');
    h += kanLeggen ? `<button class="gat" data-plek="${i}" aria-label="Leg hier, plek ${i + 1}">▼</button>` : '<span class="gat"></span>';
    if (i < tl.length) h += miniHTML(tl[i], S.fase === 'onthul' && actief && S.uitslag.goed && tl[i] === S.uitslag.id ? 'nieuw' : '');
  }
  $('#tijdlijn').innerHTML = h;
  const tlb = $('#tijdlijn'), mid = $('#tijdlijn .nieuw, #tijdlijn .fout');
  if (mid) tlb.scrollTo({ left: mid.offsetLeft - tlb.clientWidth / 2 + mid.offsetWidth / 2, behavior: 'smooth' });

  // effects on change
  if (flipNu) {
    SFX.leg();
    const vak = $('#tafel .kaartvak');
    if (vak.getBoundingClientRect().top < 0) vak.scrollIntoView({ block: 'start', behavior: 'smooth' });
    requestAnimationFrame(() => requestAnimationFrame(() => { const k = $('#tafel .kaart'); k && k.classList.add('om'); }));
    setTimeout(() => {
      vak.insertAdjacentHTML('beforeend', `<span class="stempel ${S.uitslag.goed ? 'goed' : 'mis'}">${S.uitslag.goed ? '✓' : '✕'}</span>`);
      if (S.uitslag.goed) { SFX.goed(); confetti(vak, 22); } else { SFX.fout(); const k = $('#tafel .kaart'); k && k.classList.add('schud'); }
    }, 550);
  } else if (S.fase === 'onthul') $('#tafel .kaartvak').insertAdjacentHTML('beforeend', `<span class="stempel stil ${S.uitslag.goed ? 'goed' : 'mis'}">${S.uitslag.goed ? '✓' : '✕'}</span>`);
  vorig = { fase: S.fase, rev: S.rev, beurt: S.beurt };
}

function renderEinde() {
  const w = S.players.find(q => q.id === S.winnaar);
  let kop, sub;
  if (S.mode === 'solo') {
    const n = w.tl.length, oud = +opslag.get('tl-record', 0);
    if (vorig.fase !== 'einde' && n > oud) opslag.set('tl-record', n);
    kop = `${n} ${n === 1 ? 'kaart' : 'kaarten'}`; sub = n > oud ? 'Nieuw record! Je tijdlijn is langer dan ooit.' : `Je record is ${oud} kaarten. Nog een keer?`;
  } else if (S.mode === 'demo') {
    const n = w.tl.length - 1;                      // het eerste werk lag er al
    kop = `${n} van ${S.doel} goed`; sub = 'Je hebt alle 10 verhalen gezien. Zin in meer? Speel met alle 100 werken.';
  } else { kop = `${esc(w.naam)} wint!`; sub = `${S.doel} kaarten op de goede plek.`; }
  const opnieuw = S.mode !== 'online' || net.host;
  const deelTekst = S.mode === 'solo'
    ? `Ik heb ${w.tl.length} ${w.tl.length === 1 ? 'kunstwerk' : 'kunstwerken'} op de goede plek gelegd in Tijdlijst. Kun jij dat beter?`
    : S.mode === 'demo' ? `Ik had ${w.tl.length - 1} van de ${S.doel} beroemdste schilderijen goed in Tijdlijst. Kun jij dat beter?`
    : `${w.naam} won Tijdlijst met ${S.doel} kunstwerken op de goede plek. Speel je mee?`;
  $('#tafel').innerHTML = `<div class="einde" style="grid-column:1/-1"><div class="banner">${kop}</div><p>${sub}</p>
    <div class="knoppen">${opnieuw ? `<button class="knop goud groot" id="knopOpnieuw">${S.mode === 'demo' ? 'Speel met alle 100' : 'Nog een potje'}</button>` : wachtHTML('Wachten tot de host een nieuw potje start…')}<button class="knop groot" id="knopDeel">Deel je score</button></div>
    <p class="status" id="deelStatus" role="status"></p>
    <a class="museum" href="https://www.groningermuseum.nl/" target="_blank" rel="noopener"><span>Zin in echte kunst?</span>Kijk wat er nu te zien is in het Groninger Museum →</a>
    <button class="linkje" id="knopHome">Naar het begin</button></div>`;
  $('#knopDeel').onclick = async () => {
    SFX.tik();
    const url = location.origin + location.pathname;
    try { if (navigator.share) { await navigator.share({ title: 'Tijdlijst', text: deelTekst, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(deelTekst + ' ' + url); $('#deelStatus').textContent = 'Gekopieerd! Plak het in je groepsapp.'; }
    catch { $('#deelStatus').textContent = deelTekst + ' ' + url; }
  };
  kijkId = w.id;
  $('#tlNaam').textContent = (S.mode === 'solo' || S.mode === 'demo') ? 'Jouw tijdlijn' : `Tijdlijn van ${w.naam}`;
  $('#tlTeller').textContent = `${w.tl.length} kaarten`;
  $('#tijdlijn').innerHTML = w.tl.map(id => '<span class="gat"></span>' + miniHTML(id)).join('') + '<span class="gat"></span>';
  if (vorig.fase !== 'einde') { SFX.win(); confetti($('#tafel .einde'), 60); }
  $('#knopHome').onclick = () => { filmStart(null); stopNet(); S = null; record(); toon('start'); };
  if (opnieuw) $('#knopOpnieuw').onclick = () => {
    const sp = S.players.filter(q => q.online);
    S = S.mode === 'demo' ? nieuwSpel('solo', sp, 999) : nieuwSpel(S.mode, sp, S.doel); start(); stuur();
  };
}

function confetti(el, n) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const kl = ['#f3d488', '#e3b04b', '#d2485a', '#7cb8e8', '#86c79a', '#f6c6d8'];
  for (let i = 0; i < n; i++) {
    const d = document.createElement('i'); d.className = 'confetti';
    const a = Math.random() * Math.PI * 2, r = 80 + Math.random() * 160;
    d.style.cssText = `background:${kl[i % kl.length]};--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r - 60}px;--r:${Math.random() * 360}deg`;
    el.append(d); setTimeout(() => d.remove(), 1200);
  }
}

// the card tilts gently toward the pointer
$('#tafel').addEventListener('pointermove', e => {
  const v = e.target.closest('.kaartvak'); if (!v || e.pointerType === 'touch') return;
  const r = v.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
  v.style.transform = `perspective(900px) rotateY(${x * 14}deg) rotateX(${-y * 12}deg)`;
});
$('#tafel').addEventListener('pointerout', e => { const v = e.target.closest('.kaartvak'); if (v && !v.contains(e.relatedTarget)) v.style.transform = ''; });

// one click handler for the game screen
$('#spel').onclick = e => {
  if (S && S.kaart && e.target.closest('#tafel .voor')) {   // enlarge the painting (no year shown)
    modal(`<h2>Bekijk het goed</h2><img class="grootbeeld" src="img/${K[S.kaart].id}.jpg" alt="Schilderij, groot">`);
    return;
  }
  const b = e.target.closest('button'); if (!b || !S) return;
  if (b.dataset.plek != null) { SFX.tik(); doe({ t: 'plaats', plek: +b.dataset.plek }); }
  else if (b.dataset.a === 'volgende') { SFX.tik(); doe({ t: 'volgende' }); }
  else if (b.dataset.kijk) { kijkId = b.dataset.kijk; SFX.tik(); render(); }
  else if (b.dataset.zie) {
    const k = K[b.dataset.zie];
    modal(`<h2>${esc(k.t)}</h2><p class="zacht" style="margin:0">${esc(k.s)} · ${k.j} · ${esc(ERA_NAAM[k.e])}</p><div class="zie">${kaartHTML(k.id, false)}${kaartHTML(k.id, true)}</div>${verhaalHTML(k.id)}`);
  }
};

/* ================= ONLINE (PeerJS, host runs the game) ================= */
const PREFIX = 'tijdlijst-nl-kunst-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function laadPeer() {
  if (window.Peer) return Promise.resolve();
  return new Promise((ok, nee) => {
    const sc = document.createElement('script');
    sc.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
    sc.onload = ok; sc.onerror = () => nee(new Error('Kan de online-server niet bereiken. Heb je internet?'));
    document.head.append(sc);
  });
}
function netStatus(t, fout) { const el = $('#onlineIn').hidden ? $('#lobbyStatus') : $('#netStatus'); el.textContent = t; el.classList.toggle('fout', !!fout); }
function stopNet() { if (net) { if (net.hart) clearInterval(net.hart.id); if (net.conns) for (const c of net.conns.values()) if (c.hart) clearInterval(c.hart.id); try { net.peer.destroy(); } catch {} net = null; } }
// heartbeat per connection: send a ping, and only give up when that ping got no answer for 10 s.
// Works even when a background tab slows timers down, because answers arrive as events.
function hartslag(c, weg) {
  const h = { pingAt: 0, gezien: Date.now() };
  c.on('data', d => { h.gezien = Date.now(); if (d && d.t === 'ping' && c.open) c.send({ t: 'pong' }); });
  h.id = setInterval(() => {
    const nu = Date.now();
    if (h.pingAt && h.gezien < h.pingAt) { if (nu - h.pingAt > 10000) { clearInterval(h.id); weg(); } return; }
    if (c.open) { h.pingAt = nu; c.send({ t: 'ping' }); }
  }, 3000);
  return h;
}
const naamVeld = () => { const n = $('#mijnNaam').value.trim().slice(0, 16); if (n) opslag.set('tl-naam', n); return n; };
$('#mijnNaam').value = opslag.get('tl-naam', '');

$('#knopOnline').onclick = () => { SFX.tik(); $('#onlineIn').hidden = false; $('#lobby').hidden = true; netStatus(''); toon('online'); };
$('#code').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); };
$('#code').onkeydown = e => { if (e.key === 'Enter') $('#knopMee').click(); };

$('#knopMaak').onclick = async () => {
  const naam = naamVeld(); if (!naam) { netStatus('Vul eerst je naam in.', true); $('#mijnNaam').focus(); return; }
  SFX.tik(); stopNet(); netStatus('Kamer maken…');
  try { await laadPeer(); } catch (e) { netStatus(e.message, true); return; }
  const poging = n => {
    const code = Array.from({ length: 4 }, () => LETTERS[Math.random() * LETTERS.length | 0]).join('');
    const peer = new Peer(PREFIX + code);
    peer.on('open', () => {
      net = { host: true, peer, code, conns: new Map() }; mijnId = 'host';
      S = { fase: 'lobby', mode: 'online', players: [{ id: 'host', naam, online: true }], rev: 0 };
      render();
    });
    peer.on('error', e => {
      if (e.type === 'unavailable-id' && n < 4) { peer.destroy(); poging(n + 1); }
      else if (net && net.peer === peer && ['network', 'disconnected', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) netStatus('Verbinding met de server wankelt…', true);
      else if (!net) netStatus('Kon geen kamer maken: ' + e.type, true);
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch {} });
    peer.on('connection', c => {
      c.on('open', () => { c.hart = hartslag(c, () => { try { c.close(); } catch {} spelerWeg(c.peer); }); });
      c.on('data', d => hostOntvang(c, d));
      const dicht = () => { if (c.hart) clearInterval(c.hart.id); spelerWeg(c.peer); };
      c.on('close', dicht);
      c.on('error', dicht);
    });
  };
  poging(0);
};

function hostOntvang(c, d) {
  if (!S || !d || typeof d !== 'object') return;
  if (d.t === 'hallo') {
    if (S.fase !== 'lobby') { c.send({ t: 'fout', m: 'Dit spel is al begonnen. Vraag de host om een nieuw potje.' }); return; }
    if (S.players.length >= 8) { c.send({ t: 'fout', m: 'De kamer is vol (8 spelers).' }); return; }
    net.conns.set(c.peer, c);
    if (!S.players.some(q => q.id === c.peer)) S.players.push({ id: c.peer, naam: String(d.naam || 'Speler').slice(0, 16), online: true });
    SFX.tik(); render(); stuur();
  } else if (d.t === 'actie' && d.a && S.fase !== 'lobby') {
    if (S.players[S.beurt].id !== c.peer) return;      // only the active player may act
    if (actie(S, d.a)) { render(); stuur(); }
  }
}
function spelerWeg(id) {
  if (!net || !S) return;
  net.conns.delete(id);
  if (S.fase === 'lobby') S.players = S.players.filter(q => q.id !== id);
  else {
    const q = S.players.find(x => x.id === id); if (!q) return;
    q.online = false;
    if (S.players[S.beurt].id === id && S.fase !== 'einde') { if (S.fase !== 'onthul') S.aflegstapel.push(S.kaart); S.fase = 'onthul'; S.uitslag = S.uitslag || { goed: false, id: S.kaart, plek: 0 }; volgendeBeurt(S); S.rev++; }
  }
  render(); stuur();
}
function stuur() {
  if (!net || !net.host || !S) return;
  const publiek = { ...S, deck: [], aflegstapel: [] };
  for (const [id, c] of net.conns) if (c.open) c.send({ t: 's', s: publiek, jij: id, code: net.code });
}

$('#knopMee').onclick = async () => {
  const naam = naamVeld(); const code = $('#code').value.trim().toUpperCase();
  if (!naam) { netStatus('Vul eerst je naam in.', true); $('#mijnNaam').focus(); return; }
  if (code.length !== 4) { netStatus('Een code heeft 4 letters.', true); $('#code').focus(); return; }
  SFX.tik(); stopNet(); netStatus('Verbinden met kamer ' + code + '…');
  try { await laadPeer(); } catch (e) { netStatus(e.message, true); return; }
  const peer = new Peer();
  const mijnNet = { host: false, peer, code, conn: null };
  net = mijnNet;
  const time = setTimeout(() => { if (net === mijnNet && !S) netStatus('Geen antwoord van kamer ' + code + '. Klopt de code?', true); }, 12000);
  peer.on('open', () => {
    const c = peer.connect(PREFIX + code, { reliable: true });
    mijnNet.conn = c;
    c.on('open', () => {
      c.send({ t: 'hallo', naam });
      mijnNet.hart = hartslag(c, verbroken);
    });
    c.on('data', d => {
      if (net !== mijnNet || !d) return;
      if (d.t === 's') { clearTimeout(time); mijnId = d.jij; S = d.s; render(); }
      else if (d.t === 'fout') { clearTimeout(time); netStatus(d.m, true); }
    });
    function verbroken() {
      if (net !== mijnNet) return;
      if (mijnNet.hart) clearInterval(mijnNet.hart.id); try { peer.destroy(); } catch {}
      net = null; const wasInSpel = S && S.fase !== 'lobby'; S = null;
      toon('online'); $('#onlineIn').hidden = false; $('#lobby').hidden = true;
      netStatus(wasInSpel ? 'De host heeft het spel verlaten.' : 'Verbinding met de kamer verbroken.', true);
    }
    c.on('close', verbroken);
  });
  peer.on('error', e => {
    if (net !== mijnNet) return;
    clearTimeout(time);
    netStatus(e.type === 'peer-unavailable' ? `Kamer ${code} bestaat niet (meer). Klopt de code?` : 'Verbinden mislukt: ' + e.type, true);
  });
};

function renderLobby() {
  toon('online');
  $('#onlineIn').hidden = true; $('#lobby').hidden = false;
  $('#lobbyCode').textContent = net.code;
  $('#lobbySpelers').innerHTML = S.players.map(q => `<li><span>${esc(q.naam)}${q.id === mijnId ? ' (jij)' : ''}</span>${q.id === 'host' ? '<em>host</em>' : ''}</li>`).join('');
  $('#lobbyHost').hidden = !net.host;
  if (net.host) $('#lobbyStatus').textContent = S.players.length < 2 ? 'Wachten op minstens één andere speler…' : `${S.players.length} spelers klaar. Start wanneer iedereen er is.`;
  else $('#lobbyStatus').textContent = 'Wachten tot de host het spel start…';
  $('#lobbyStatus').classList.remove('fout');
}
$('#knopStartOnline').onclick = () => {
  if (!net || !net.host || S.players.length < 2) { $('#lobbyStatus').textContent = 'Je hebt minstens 2 spelers nodig.'; return; }
  S = nieuwSpel('online', S.players, doel($('#doelOnline'))); start(); stuur();
};
$('#knopKopieer').onclick = async () => {
  const url = location.origin + location.pathname + '#kamer-' + net.code;
  try { await navigator.clipboard.writeText(url); $('#lobbyStatus').textContent = 'Link gekopieerd!'; }
  catch { $('#lobbyStatus').textContent = url; }
};

// opened via an invite link: go straight to joining
const m = location.hash.match(/^#kamer-([A-Z]{4})$/i);
if (m) { $('#code').value = m[1].toUpperCase(); $('#onlineIn').hidden = false; $('#lobby').hidden = true; toon('online'); $('#mijnNaam').value ? $('#knopMee').focus() : $('#mijnNaam').focus(); }
}
