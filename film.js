// Tijdlijst – het verhaal als mini-film. Na het omdraaien glijdt een camera over het schilderij
// naar de details uit het verhaal, met korte ondertitels.
// x en y: midden van het detail als deel van breedte en hoogte, z: zoom, c: ondertitel, s: welke zin.
const FILMS = {
  "001": [
    { x: .505, y: .285, z: 3.4, s: 0, c: "Kijk in de spiegel: nog twee mensen" },
    { x: .5, y: .19, z: 3.6, s: 1, c: "'Jan van Eyck was hier'" }
  ]
};

const fEsc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Echte animaties (anim/<id>.js) melden zich hier aan: { duur, ondertitels:[{van,tot,c,zin}], maak(box,img) -> {render(t),destroy()} }
window.ANIMATIES = window.ANIMATIES || {};
// Werken met een echte animatie; het bestand anim/<id>.js wordt pas geladen als die kaart omdraait.
const ANIM_IDS = ['007', '010', '022', '026', '028', '046', '052', '077', '081', '098'];
const ANIM_VERSIE = 3;                                 // ophogen als een animatie verandert, zodat browsers de nieuwe laden
const animKapot = {};                                  // animaties die op dit apparaat niet willen: dan toch het tekstverhaal
const animLaad = id => {
  if (window.ANIMATIES[id] || document.querySelector(`script[data-anim="${id}"]`)) return;
  const s = document.createElement('script'); s.src = `anim/${id}.js?v=${ANIM_VERSIE}`; s.dataset.anim = id;
  s.onerror = () => animMislukt(id, 'laden mislukt'); s.onload = () => { if (!window.ANIMATIES[id]) animMislukt(id, 'niet aangemeld'); };
  document.head.appendChild(s);
};
const tekstVerhaal = id => VERHALEN[id] ? `<div class="verhaal"><span>Het verhaal</span><p>${fEsc(VERHALEN[id])}</p></div>` : '';
function animMislukt(id, fout) {
  if (fout) console.warn('Animatie ' + id + ' werkt hier niet, het tekstverhaal wordt getoond.', fout);
  animKapot[id] = true; animWeg();
  const el = document.querySelector(`.film[data-film="${id}"]`);
  if (el) el.outerHTML = tekstVerhaal(id);
}

const filmHTML = id => animKapot[id] ? '' : window.ANIMATIES[id] || ANIM_IDS.includes(id) ? `<div class="film anim" data-film="${id}" role="img" aria-label="${fEsc(VERHALEN[id] || '')}">
  <div class="film-doek"></div>
  <div class="film-balk"><i><b></b></i></div>
  <p class="film-tekst"><span></span></p>
  <button class="film-weer" aria-label="Speel het verhaal opnieuw">↻ Nog eens</button>
</div>` : FILMS[id] ? `<div class="film" data-film="${id}" role="img" aria-label="${fEsc(VERHALEN[id] || '')}">
  <div class="film-doek"><div class="film-blur" style="background-image:url(img/${id}.jpg)"></div><img class="film-beeld" src="img/${id}.jpg" alt=""><i class="film-ring"></i></div>
  <div class="film-balk">${FILMS[id].map(() => '<i><b></b></i>').join('')}</div>
  <p class="film-tekst"><span></span></p>
  <button class="film-weer" aria-label="Speel het verhaal opnieuw">↻ Nog eens</button>
</div>` : '';

const FILM = { key: null, t0: 0, loopt: false };
const BEWEEG = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1300, INTRO = 700, UIT = 1200;
const zachtjes = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// Tijdlijn van de film: per shot een begin, en hoe lang de camera blijft staan.
function plan(id) {
  const shots = FILMS[id];
  let t = INTRO;
  const r = shots.map(sh => {
    const o = { ...sh, start: t, eind: t + BEWEEG + 2600 };
    t = o.eind;
    return o;
  });
  return { shots: r, totaal: t + UIT };
}

function camera(el, img, x, y, z) {
  const W = el.clientWidth, H = el.clientHeight, iw = img.naturalWidth, ih = img.naturalHeight;
  if (!iw) return null;
  const s = Math.min(W / iw, H / ih) * z, dw = iw * s, dh = ih * s;
  let l = W / 2 - x * dw, t = H / 2 - y * dh;
  l = dw > W ? Math.min(0, Math.max(W - dw, l)) : (W - dw) / 2;
  t = dh > H ? Math.min(0, Math.max(H - dh, t)) : (H - dh) / 2;
  img.style.transform = `translate(${l}px,${t}px) scale(${s})`;
  return { x: x * dw + l, y: y * dh + t, W, H };
}

// Wordt na elke render aangeroepen. Dezelfde film loopt gewoon door als het scherm opnieuw wordt opgebouwd.
function filmStart(key, wacht = 0) {
  const el = document.querySelector('.film');
  if (!el) { FILM.key = null; animWeg(); return; }
  if (FILM.key !== key) { FILM.key = key; FILM.t0 = performance.now() + wacht; }
  if (el.classList.contains('anim')) { el.onclick = e => animTik(el, e); }
  else el.onclick = e => {
    const nu = performance.now() - FILM.t0, p = plan(el.dataset.film);
    if (e.target.closest('.film-weer') || nu >= p.totaal) { FILM.t0 = performance.now(); return; }
    const volgende = p.shots.find(sh => sh.start > nu + 50);
    FILM.t0 = performance.now() - (volgende ? volgende.start : p.totaal);
  };
  if (!FILM.loopt) { FILM.loopt = true; requestAnimationFrame(filmFrame); }
}

function filmFrame() {
  const el = document.querySelector('.film');
  if (!el || !FILM.key) { FILM.loopt = false; animWeg(); return; }
  requestAnimationFrame(filmFrame);
  if (el.classList.contains('anim')) return animFrame(el);
  const id = el.dataset.film, p = plan(id), t = performance.now() - FILM.t0;
  const img = el.querySelector('.film-beeld'), ring = el.querySelector('.film-ring'), tekst = el.querySelector('.film-tekst span');
  const doek = el.querySelector('.film-doek');
  let cam = { x: .5, y: .5, z: 1 }, actief = -1, ringAan = false;
  const pos = i => i < 0 ? { x: .5, y: .5, z: 1 } : p.shots[i];
  if (t >= INTRO) {
    actief = p.shots.length - 1;
    for (let i = 0; i < p.shots.length; i++) if (t < p.shots[i].eind) { actief = i; break; }
    const sh = p.shots[actief];
    if (t < p.shots[p.shots.length - 1].eind) {
      const a = pos(actief - 1), m = Math.min(1, Math.max(0, (t - sh.start) / BEWEEG)), k = zachtjes(m);
      const drift = m >= 1 ? 1 + .05 * (t - sh.start - BEWEEG) / (sh.eind - sh.start - BEWEEG) : 1;
      cam = { x: a.x + (sh.x - a.x) * k, y: a.y + (sh.y - a.y) * k, z: (a.z + (sh.z - a.z) * k) * drift };
      ringAan = m >= 1;
    } else {
      const m = zachtjes(Math.min(1, (t - p.shots[actief].eind) / UIT)), a = p.shots[actief];
      cam = { x: a.x + (.5 - a.x) * m, y: a.y + (.5 - a.y) * m, z: a.z * 1.05 + (1 - a.z * 1.05) * m };
      actief = t >= p.totaal ? -2 : actief;
    }
  }
  const r = camera(doek, img, cam.x, cam.y, cam.z);
  if (r) {
    ring.style.transform = `translate(${r.x}px,${r.y}px) translate(-50%,-50%)`;
    ring.style.setProperty('--d', Math.round(Math.min(r.W, r.H) * .42) + 'px');
  }
  ring.classList.toggle('aan', ringAan);
  const c = actief >= 0 && ringAan ? p.shots[actief].c : actief >= 0 && t > p.shots[actief].start + BEWEEG - 350 ? p.shots[actief].c : '';
  if (tekst.dataset.c !== c) {
    tekst.dataset.c = c;
    tekst.innerHTML = c ? c.split(' ').map((w, i) => `<em style="animation-delay:${i * 70}ms">${fEsc(w)}</em>`).join(' ') : '';
  }
  el.classList.toggle('klaar', actief === -2);
  el.querySelectorAll('.film-balk b').forEach((b, i) => {
    const sh = p.shots[i], v = Math.min(1, Math.max(0, (t - sh.start) / (sh.eind - sh.start)));
    b.style.transform = `scaleX(${v})`;
  });
}

/* ---- echte animaties ---- */
const ANIM = { el: null, inst: null, img: null, id: null };
function animWeg() { if (ANIM.inst) { try { ANIM.inst.destroy(); } catch {} } ANIM.inst = null; ANIM.el = null; }
function animTik(el, e) {
  const A = window.ANIMATIES[el.dataset.film], nu = performance.now() - FILM.t0;
  if (!A) return;
  if (e.target.closest('.film-weer') || nu >= A.duur) { FILM.t0 = performance.now(); return; }
  const volgende = A.ondertitels.find(o => o.van > nu + 50);
  FILM.t0 = performance.now() - (volgende ? volgende.van : A.duur);
}
function animFrame(el) {
  const id = el.dataset.film, A = window.ANIMATIES[id];
  if (!A) { animLaad(id); return; }
  if (ANIM.el !== el) {                       // nieuw (of opnieuw opgebouwd) element: animatie erin zetten
    animWeg(); ANIM.el = el;
    if (ANIM.id !== id || !ANIM.img) { ANIM.id = id; ANIM.img = new Image(); ANIM.img.onerror = () => animMislukt(id, 'plaatje laden mislukt'); ANIM.img.src = `img/${id}.jpg`; }
  }
  const t = Math.max(0, performance.now() - FILM.t0), tt = Math.min(t, A.duur);
  try {
    if (!ANIM.inst) {
      if (!ANIM.img.complete || !ANIM.img.naturalWidth) return;
      ANIM.inst = A.maak(el.querySelector('.film-doek'), ANIM.img);
    }
    ANIM.inst.render(tt);
  } catch (fout) { return animMislukt(id, fout); }
  const o = A.ondertitels.find(o => tt >= o.van && tt < o.tot);
  const c = o ? o.c : '', tekst = el.querySelector('.film-tekst span');
  if (tekst.dataset.c !== c) {
    tekst.dataset.c = c;
    tekst.innerHTML = c ? c.split(' ').map((w, j) => `<em style="animation-delay:${j * 70}ms">${fEsc(w)}</em>`).join(' ') : '';
  }
  el.querySelector('.film-balk b').style.transform = `scaleX(${tt / A.duur})`;
  el.classList.toggle('klaar', t >= A.duur);
}
