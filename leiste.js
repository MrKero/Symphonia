// Symphonia – schwebende Glasleiste mit Linse. Tippen oder ziehen wechselt den Reiter.
const S = (umriss, voll) => ({ umriss, voll });
const ZAHN = 'M12 2.6l1.5.2.7 2.2 1.7.8 2.1-1 1.9 1.9-1 2.1.7 1.7 2.3.8v2.6l-2.3.8-.7 1.7 1 2.1-1.9 1.9-2.1-1-1.7.7-.8 2.3h-2.8l-.8-2.3-1.7-.7-2.1 1-1.9-1.9 1-2.1-.7-1.7-2.3-.8v-2.6l2.3-.8.7-1.7-1-2.1L6 4.8l2.1 1 1.7-.8.7-2.2z';
const BILD = {
  start: S('<ellipse cx="7" cy="18" rx="3" ry="2.4"/><ellipse cx="17.5" cy="16" rx="3" ry="2.4"/><path d="M10 18V6.2l10.5-2.4V16M10 9.8l10.5-2.4"/>', '<ellipse cx="7" cy="18" rx="3.6" ry="3"/><ellipse cx="17.5" cy="16" rx="3.6" ry="3"/><path d="M9 18V5.4L21.4 2.6V16h-2V8.4L11 10.3V18z"/>'),
  ueben: S('<path d="M12 5L2 9.5 12 14l10-4.5zM6 11.6V16c0 1.4 2.7 2.8 6 2.8s6-1.4 6-2.8v-4.4M21 10v5.5"/>', '<path d="M12 3.8L.8 9 12 14.2 21 10v5.6a1 1 0 0 0 2 0V9z"/><path d="M5.2 12.6V16c0 2 3.1 3.6 6.8 3.6s6.8-1.6 6.8-3.6v-3.4L12 15.8z"/>'),
  klavier: S('<rect x="2.5" y="4.5" width="19" height="15" rx="2.6"/><path d="M8.8 12.5v7M15.2 12.5v7M7.2 4.5v8h3.2v-8M13.6 4.5v8h3.2v-8"/>', '<path fill-rule="evenodd" d="M5 3.7h1.6v9.4h1.5v7.2H5A3.3 3.3 0 0 1 1.7 17V7A3.3 3.3 0 0 1 5 3.7zM11 3.7h2v9.4h1.5v7.2h-5v-7.2H11zM17.4 3.7H19A3.3 3.3 0 0 1 22.3 7v10a3.3 3.3 0 0 1-3.3 3.3h-3.1v-7.2h1.5z"/>'),
  verlauf: S('<rect x="3" y="12" width="4.4" height="8.5" rx="1.4"/><rect x="9.8" y="7.5" width="4.4" height="13" rx="1.4"/><rect x="16.6" y="3.5" width="4.4" height="17" rx="1.4"/>', '<rect x="2.3" y="11.3" width="5.7" height="9.9" rx="1.8"/><rect x="9.15" y="6.8" width="5.7" height="14.4" rx="1.8"/><rect x="16" y="2.8" width="5.7" height="18.4" rx="1.8"/>'),
  mehr: S(`<path d="${ZAHN}"/><circle cx="12" cy="12" r="3.1"/>`, `<path fill-rule="evenodd" stroke="currentColor" stroke-width="1.2" d="${ZAHN}M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z"/>`),
};
export class Leiste {
  constructor(el, reiter, wechsel) {
    this.el = el; this.r = reiter; this.n = reiter.length; this.wechsel = wechsel; this.i = 0; this.x = .5 / this.n; this.v = 0; this.ziel = this.x; this.heb = 0; this.hebZ = 0; this.hv = 0; this.finger = false; this.ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const svg = (k, voll) => `<svg viewBox="0 0 24 24" class="${voll ? 'voll' : 'umriss'}">${BILD[k][voll ? 'voll' : 'umriss']}</svg>`;
    const lage = (kl, voll) => `<div class="${kl}" ${voll ? 'aria-hidden="true"' : 'role="tablist"'}>${reiter.map(([k, t]) => voll ? `<span>${svg(k, true)}<em>${t}</em></span>` : `<button role="tab" data-r="${k}" aria-selected="false">${svg(k, false)}<em>${t}</em></button>`).join('')}</div>`;
    el.innerHTML = '<div class="koerper"></div><div class="linse"><i></i></div>' + lage('ruhend') + lage('hell', true) + lage('bruch', true); const q = s => el.querySelector(s);
    this.koerper = q('.koerper'); this.linse = q('.linse'); this.ruhend = q('.ruhend'); this.hell = q('.hell'); this.bruch = q('.bruch');
    el.addEventListener('pointerdown', e => { if (e.button) return; el.setPointerCapture(e.pointerId); this.finger = true; this.start = e.clientX; this.zog = false; this.hebZ = 1; this.folge(e); this.lauf(); });
    el.addEventListener('pointermove', e => { if (this.finger) { if (Math.abs(e.clientX - this.start) > 6) this.zog = true; this.folge(e); } });
    const los = e => { if (!this.finger) return; this.finger = false; this.hebZ = 0; if (e.type === 'pointercancel') this.setze(this.i); else this.setze(Math.max(0, Math.min(this.n - 1, Math.floor(this.ziel * this.n))), true); }; el.addEventListener('pointerup', los); el.addEventListener('pointercancel', los);
    // Tastatur und Vorlesefunktion
    this.ruhend.addEventListener('click', e => { if (e.detail === 0) { const b = e.target.closest('button'); if (b) this.setze(reiter.findIndex(r => r[0] === b.dataset.r), true); } });
    new ResizeObserver(() => this.male()).observe(el); this.setze(0);
  }
  folge(e) { const r = this.el.getBoundingClientRect(), h = .5 / this.n; this.ziel = Math.max(h, Math.min(1 - h, (e.clientX - r.left - 5) / (r.width - 10))); this.lauf(); }
  setze(i, melde) { const neu = i !== this.i; this.i = i; this.ziel = (i + .5) / this.n; [...this.ruhend.children].forEach((b, k) => b.setAttribute('aria-selected', k === i)); this.lauf(); if (melde && (neu || !this.zog)) this.wechsel(this.r[i][0], neu); }
  lauf() { if (!this.an) { this.an = true; this.t = performance.now(); requestAnimationFrame(t => this.takt(t)); } }
  takt(t) {
    const dt = Math.min(.032, Math.max(.001, (t - this.t) / 1000)); this.t = t; if (this.ruhig) { this.x = this.ziel; this.heb = 0; this.v = 0; this.male(); this.an = false; return; }
    const st = this.finger ? 620 : 300, da = this.finger ? 40 : 25; this.v += ((this.ziel - this.x) * st - this.v * da) * dt; this.x += this.v * dt; this.hv += ((this.hebZ - this.heb) * 420 - this.hv * 28) * dt; this.heb += this.hv * dt; this.male();
    if (this.finger || Math.abs(this.v) > .002 || Math.abs(this.ziel - this.x) > .0006 || Math.abs(this.heb - this.hebZ) > .004 || Math.abs(this.hv) > .02) requestAnimationFrame(u => this.takt(u)); else { this.x = this.ziel; this.heb = this.hebZ; this.male(); this.an = false; }
  }
  male() {
    const W = this.el.clientWidth, H = this.el.clientHeight; if (!W) return; const f = (W - 10) / this.n, h = Math.max(0, this.heb), dehn = Math.min(.22, Math.abs(this.v) * .09), b = (f + 2) * (1 + .2 * h + dehn), ho = (H - 10) * (1 + .3 * h - dehn * .5), cx = 5 + this.x * (W - 10), l = cx - b / 2, o = (H - ho) / 2;
    const L = this.linse.style; L.width = b + 'px'; L.height = ho + 'px'; L.transform = `translate(${l}px,${o}px)`; this.el.style.setProperty('--heb', Math.min(1, h).toFixed(3)); this.koerper.style.transform = `scale(${1 + .015 * h},${1 + .03 * h})`;
    const clip = `inset(${o}px ${W - l - b}px ${H - o - ho}px ${l}px round ${ho / 2}px)`; this.hell.style.clipPath = this.hell.style.webkitClipPath = clip; this.hell.style.setProperty('--gross', 1 + .14 * h);
    const m = `linear-gradient(90deg,#000 ${l + 7}px,transparent ${l + 8}px,transparent ${l + b - 8}px,#000 ${l + b - 7}px)`; this.ruhend.style.maskImage = this.ruhend.style.webkitMaskImage = m;
    // Lichtbrechung: am Linsenrand erscheint der Nachbar gestaucht und farbig
    const B = this.bruch; B.style.opacity = Math.min(1, h * 1.2); if (h > .02) { B.style.clipPath = B.style.webkitClipPath = clip; const g = `radial-gradient(ellipse ${b * .5}px ${ho * .62}px at ${cx}px ${H / 2}px,transparent 76%,#000 90%)`; B.style.maskImage = B.style.webkitMaskImage = g; B.style.transformOrigin = `${cx}px 50%`; B.style.setProperty('--zu', .74); }
  }
}
