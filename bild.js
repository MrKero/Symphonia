// Symphonia – Klaviatur und fallende Noten zeichnen
const SCHWARZ = new Set([1, 3, 6, 8, 10]);
export const istSchwarz = m => SCHWARZ.has(m % 12);
const NAMEN = {
  de: ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'B', 'H'],
  int: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'],
  do: ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'Si♭', 'Si'],
};
export const name = (m, art) => NAMEN[art][m % 12];
export const FARBE = { L: ['#86b0e6', '#5c86bf'], R: ['#a4e85a', '#78b838'], X: ['#f0e6d2', '#cbbd9f'], F: ['#f0705e', '#c94c3c'] };

export class Bild {
  constructor(cv) { this.cv = cv; this.c = cv.getContext('2d'); this.lo = 48; this.hi = 72; this.funken = []; this.ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches; }
  /** Frei einstellbare Lage: n weiße Tasten ab der weißen Taste links, Höhe als Anteil */
  setzeLage(l) { this.lage = l; this.geo(); }
  bereich(lo, hi) { this.lage = null; while (istSchwarz(lo)) lo--; while (istSchwarz(hi)) hi++; this.lo = Math.max(21, lo); this.hi = Math.min(108, hi); this.geo(); }
  mass() {
    const r = this.cv.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1), w = Math.round(r.width), h = Math.round(r.height);
    if (w !== this.w || h !== this.h || d !== this.d) { this.w = w; this.h = h; this.d = d; this.cv.width = w * d; this.cv.height = h * d; const st = getComputedStyle(this.cv); this.unten = Math.max((parseFloat(st.scrollPaddingBottom) || 0) * .75, this.cv.closest('.buehne') ? parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--unter')) || 0 : 0); this.geo(); }
  }
  geo() {
    if (!this.w) return; const vs = { 1: -.62, 3: -.38, 6: -.66, 8: -.5, 10: -.34 };
    if (this.lage) {
      const { n, links, hoch } = this.lage; this.b = this.w / n; this.kh = Math.round(this.h * hoch) + (this.unten || 0); this.y = this.h - this.kh; this.x = {}; this.lo = 109; this.hi = 20; let i = 0;
      for (let m = 21; m <= 108; m++) { const sw = istSchwarz(m), b = sw ? this.b * .6 : this.b, x = (i - links) * this.b + (sw ? vs[m % 12] * b : 0); if (!sw) i++; if (x + b > 0 && x < this.w) { this.x[m] = [x, b]; this.lo = Math.min(this.lo, m); this.hi = Math.max(this.hi, m); } } return;
    }
    let n = 0; for (let m = this.lo; m <= this.hi; m++) if (!istSchwarz(m)) n++;
    this.b = this.w / n; this.kh = this.nurTasten ? this.h : Math.min(this.h * (this.h < 500 ? .31 : .38), Math.max(78, this.h * .12, Math.min(Math.max(190, this.h * .24), this.b * 5.4))) + (this.nurTasten ? 0 : this.unten || 0); this.y = this.h - this.kh; this.x = {}; let i = 0;
    for (let m = this.lo; m <= this.hi; m++) { if (istSchwarz(m)) this.x[m] = [i * this.b + vs[m % 12] * this.b * .6, this.b * .6]; else { this.x[m] = [i * this.b, this.b]; i++; } }
  }
  treffer(px, py) {
    if (py < this.y) return null; if (py < this.y + this.kh * .62) for (let m = this.lo; m <= this.hi; m++) if (istSchwarz(m) && px >= this.x[m][0] && px < this.x[m][0] + this.x[m][1]) return m;
    for (let m = this.lo; m <= this.hi; m++) if (!istSchwarz(m) && px >= this.x[m][0] && px < this.x[m][0] + this.b) return m; return null;
  }
  funkeln(m, h) { if (this.ruhig || !this.x[m]) return; const [x, b] = this.x[m]; for (let i = 0; i < 7; i++) this.funken.push({ x: x + b / 2, y: this.y, vx: (Math.random() - .5) * 90, vy: -40 - Math.random() * 110, l: 1, h }); }
  rr(x, y, w, h, r) { const c = this.c; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))) : c.rect(x, y, w, h); }
  /** z: { t, noten, takte, tasten: Map(m → {h, art}), matt(h), namen, art, dt, richtung } */
  male(z) {
    this.mass(); const c = this.c, { w, h, y, d } = this; c.setTransform(d, 0, 0, d, 0, 0); const g0 = c.createLinearGradient(0, 0, 0, y); g0.addColorStop(0, '#0d1017'); g0.addColorStop(1, '#191d27'); c.fillStyle = g0; c.fillRect(0, 0, w, h);
    const pps = y / (z.fenster || 3.2);
    c.lineWidth = 1; for (let m = this.lo; m <= this.hi; m++) if (m % 12 === 0 || m % 12 === 5) { c.strokeStyle = m % 12 ? 'rgba(220,230,255,.05)' : 'rgba(220,230,255,.12)'; const x = Math.round(this.x[m][0]) + .5; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, y); c.stroke(); }
    if (z.takte) { c.strokeStyle = 'rgba(255,240,220,.09)'; for (const t of z.takte) { const yy = Math.round(y - (t - z.t) * pps) + .5; if (yy > 0 && yy < y) { c.beginPath(); c.moveTo(0, yy); c.lineTo(w, yy); c.stroke(); } } }
    if (z.schleife) { const [a, b] = z.schleife, ya = y - (a - z.t) * pps, yb = b == null ? 0 : y - (b - z.t) * pps; c.fillStyle = 'rgba(217,72,56,.09)'; c.fillRect(0, Math.max(0, yb), w, Math.min(y, ya) - Math.max(0, yb)); }
    c.save(); c.beginPath(); c.rect(0, 0, w, y); c.clip(); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    for (const sw of [false, true]) for (const n of z.noten) {
      if (istSchwarz(n.m) !== sw || !this.x[n.m]) continue; let o, u;
      if (z.richtung === 'hoch') { const e = n.e ?? z.t; u = y - (z.t - e) * pps; o = y - (z.t - n.t) * pps; } else { u = y - (n.t - z.t) * pps; o = y - (n.t + n.d - z.t) * pps; }
      if (u < 0 || o > y) continue; const [x, b] = this.x[n.m], f = FARBE[n.h] || FARBE.X, hh = Math.max(5, u - o - 2); if (z.richtung === 'hoch') { }
      c.globalAlpha = z.matt?.(n.h) ? .28 : 1; const rand = sw ? 0 : Math.min(2, b * .08); c.fillStyle = z.farbe?.(n) || f[sw ? 1 : 0]; this.rr(x + rand, u - hh, b - rand * 2, hh, Math.min(6, b * .28)); c.fill();
      if (z.namen && b > 8.5) { const s = name(n.m, z.art), g = Math.min(15, b * (s.length > 2 ? .5 : s.length > 1 ? .62 : .82)); if (g >= 6.5 && hh > g + 1) { c.fillStyle = '#17210c'; if (n.h === 'L') c.fillStyle = '#0d1a2b'; c.font = `600 ${g}px -apple-system,system-ui,sans-serif`; c.fillText(s, x + b / 2, Math.min(u, y) - 5); } }
    }
    c.globalAlpha = 1;
    // Leuchten beim Auftreffen
    c.globalCompositeOperation = 'lighter'; for (const [m, k] of z.tasten) { if (!this.x[m] || k.warte) continue; const [x, b] = this.x[m], r = Math.max(20, b * 1.5), g = c.createRadialGradient(x + b / 2, y, 0, x + b / 2, y, r); g.addColorStop(0, 'rgba(255,255,240,.6)'); g.addColorStop(.3, (FARBE[k.h] || FARBE.X)[0] + '66'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x + b / 2 - r, y - r, r * 2, r); }
    this.funken = this.funken.filter(p => (p.l -= (z.dt || .016) * 2) > 0); for (const p of this.funken) { p.x += p.vx * z.dt; p.y += p.vy * z.dt; p.vy += 160 * z.dt; c.globalAlpha = p.l; c.fillStyle = (FARBE[p.h] || FARBE.X)[0]; c.fillRect(p.x - 1, p.y - 1, 2.2, 2.2); }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    if (z.zettel) { const nun = performance.now(); c.font = '700 17px -apple-system,system-ui,sans-serif'; c.lineWidth = 4; c.strokeStyle = 'rgba(8,10,15,.75)'; c.lineJoin = 'round'; for (const q of z.zettel) { if (!this.x[q.m]) continue; const p = (nun - q.ab) / 800, [x, br] = this.x[q.m], px = Math.max(38, Math.min(w - 38, x + br / 2)), py = y - 24 - p * 34; c.globalAlpha = Math.min(1, 2.2 * (1 - p)); c.strokeText(q.text, px, py); c.fillStyle = q.farbe; c.fillText(q.text, px, py); } c.globalAlpha = 1; }
    c.restore();
    this.klaviatur(z); return pps;
  }
  klaviatur(z) {
    const c = this.c, { y, kh, w, b } = this, puls = .72 + .28 * Math.sin(performance.now() / 190); c.fillStyle = '#0d0c0e'; c.fillRect(0, y, w, kh);
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    for (const sw of [false, true]) for (let m = this.lo; m <= this.hi; m++) {
      if (istSchwarz(m) !== sw) continue; const [x, br] = this.x[m], k = z.tasten.get(m), hh = sw ? kh * .62 : kh - 1, wk = z.wackel; if (wk) { c.save(); const p = performance.now() / 58 + m * 2.1, a = this.ruhig ? 0 : Math.sin(p) * (sw ? .018 : .011) * Math.min(1, 190 / kh); c.translate(x + br / 2, y + hh / 2); c.rotate(a); c.translate(-x - br / 2 + (this.ruhig ? 0 : Math.cos(p * .9) * .5), -y - hh / 2); }
      if (sw) { c.fillStyle = '#0d0c0e'; this.rr(x - 1, y, br + 2, hh + 1.5, 4); c.fill(); const g = c.createLinearGradient(0, y, 0, y + hh); g.addColorStop(0, '#36323a'); g.addColorStop(1, '#18161a'); c.fillStyle = g; }
      else c.fillStyle = '#f6f0e4'; this.rr(x + (sw ? 0 : .6), y, br - (sw ? 0 : 1.2), hh, sw ? 3 : 4); c.fill();
      const vor = k?.vor; if (k) { c.globalAlpha = k.warte ? puls : 1; const f = FARBE[k.h] || FARBE.X; c.fillStyle = k.h === 'X' ? '#e3b34c' : f[sw ? 1 : 0]; this.rr(x + (sw ? 0 : .6), y, br - (sw ? 0 : 1.2), hh, sw ? 3 : 4); c.fill(); c.globalAlpha = 1;
        // Heruntergedrückte Taste: Schatten oben, Kante unten
        if (!k.warte) { const g = c.createLinearGradient(0, y, 0, y + hh * .3); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x + .6, y, br - 1.2, hh * .3); c.fillStyle = 'rgba(0,0,0,.34)'; c.fillRect(x + .6, y + hh - 4, br - 1.2, 4); }
        if (vor !== undefined) { c.globalAlpha = Math.max(0, .85 - vor * 2.2); c.fillStyle = '#fff'; this.rr(x + .6, y, br - 1.2, hh, 4); c.fill(); c.globalAlpha = 1 - vor * .6; c.strokeStyle = '#fff'; c.lineWidth = 3; this.rr(x + 2, y + 3, br - 4, hh - 6, 4); c.stroke(); c.globalAlpha = 1; } }
      const zeig = z.namen && (k || (!sw && (b > 15 || m % 12 === 0)));
      if (zeig && z.art) { const s = name(m, z.art), g = Math.min(17, br * (s.length > 2 ? .5 : s.length > 1 ? .58 : .7)); if (g > 5) { c.font = `600 ${g}px -apple-system,system-ui,sans-serif`; c.fillStyle = k ? '#14160f' : '#8d8576'; c.fillText(s, x + br / 2, y + hh - Math.max(6, g * .55) - (sw ? 0 : this.nurTasten ? 0 : this.unten || 0) + (k && !k.warte ? 2 : 0)); } }
      if (wk) c.restore();
    }
    // Roter Filz, wie am echten Klavier
    c.fillStyle = '#c23b2e'; c.fillRect(0, y - 1.5, w, 3); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, y + 1.5, w, 3);
    // Griff zum Hochziehen
    if (z.wackel) { c.fillStyle = 'rgba(255,255,255,.92)'; this.rr(w / 2 - 34, y - 13, 68, 26, 13); c.fill(); c.strokeStyle = '#30343f'; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(w / 2 - 6, y - 3); c.lineTo(w / 2, y - 8); c.lineTo(w / 2 + 6, y - 3); c.moveTo(w / 2 - 6, y + 3); c.lineTo(w / 2, y + 8); c.lineTo(w / 2 + 6, y + 3); c.stroke(); }
  }
}

/** Kleine Vorschau eines Stücks für die Liste */
export function vorschau(cv, s) {
  const d = Math.min(3, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return; cv.width = w * d; cv.height = h * d; const c = cv.getContext('2d'); c.scale(d, d);
  const lang = s.ganz ? s.dauer : Math.min(s.dauer, 16), n = s.noten.filter(x => x.t < lang); let lo = 127, hi = 0; for (const x of n) { lo = Math.min(lo, x.m); hi = Math.max(hi, x.m); } const sp = Math.max(12, hi - lo + 1), z = (h - 12) / sp;
  for (const x of n) { c.fillStyle = FARBE[x.h][0]; const y = h - 6 - (x.m - lo + 1) * z - (sp - (hi - lo + 1)) * z / 2; c.fillRect(x.t / lang * w, y, Math.max(1.5, x.d / lang * w - .8), Math.max(2, z * .85)); }
}
