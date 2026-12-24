// Symphonia – Noten nachträglich ändern: umfärben, verschieben, verlängern, hinzufügen, löschen
import { Bild, istSchwarz, name } from './bild.js';
const mitte = l => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : .4; };
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
/** Nummer der weißen Taste ab A0 */
const weiss = m => { let n = 0; for (let i = 21; i < m; i++) if (!istSchwarz(i)) n++; return n; };
export const MODI = [['wahl', 'Auswählen'], ['L', 'Blau'], ['R', 'Grün'], ['neu', 'Neuer Ton']];

export class Editor {
  /** o: { klang, melde(text), geaendert(), art() } */
  constructor(cv, o) { this.cv = cv; this.o = o; this.bild = new Bild(cv); this.noten = []; this.wahl = new Set(); this.gesten(); }
  oeffne(s, t = 0) {
    let nr = 0; this.s = s; this.noten = s.noten.map(n => ({ ...n, nr: nr++ })); this.nr = nr; this.zurueck = []; this.vor = []; this.wahl.clear(); this.modus = 'wahl'; this.mehrere = false; this.hand = 'R'; this.laeuft = false; this.t = klemm(t, 0, s.dauer); this.fenster = 4; this.start = this.noten;
    const nah = this.noten.filter(n => n.t > this.t - 1 && n.t < this.t + 6), l = nah.length ? nah : this.noten, lo = Math.min(...l.map(n => n.m)), hi = Math.max(...l.map(n => n.m)), a = weiss(lo) - 1, b = weiss(hi) + 2, n = klemm(b - a, 8, Math.max(9, Math.floor(innerWidth / 21)));
    this.lage = { n, links: klemm((a + b - n) / 2, 0, 52 - n), hoch: innerHeight < 500 ? .2 : .14 }; this.bild.setzeLage(this.lage); this.o.geaendert();
  }
  get anders() { return this.noten !== this.start; }
  get dauer() { return this.noten.reduce((m, n) => Math.max(m, n.t + n.d), 0); }
  /** Neuen Stand setzen; merken = false, solange der Finger noch zieht */
  setze(noten, merken = true) { if (merken) this.merke(); this.noten = noten; this.o.geaendert(); }
  merke(stand = this.noten) { this.zurueck.push(stand); if (this.zurueck.length > 100) this.zurueck.shift(); this.vor = []; }
  schritt(d) { const von = d < 0 ? this.zurueck : this.vor, nach = d < 0 ? this.vor : this.zurueck; if (!von.length) return; nach.push(this.noten); this.noten = von.pop(); const da = new Set(this.noten.map(n => n.nr)); for (const k of this.wahl) if (!da.has(k)) this.wahl.delete(k); this.o.geaendert(); }
  gewaehlt() { return this.noten.filter(n => this.wahl.has(n.nr)); }
  aendere(f, ton) { if (!this.wahl.size) return; this.setze(this.noten.map(n => this.wahl.has(n.nr) ? { ...n, ...f(n) } : n)); if (ton) this.spieleAn(this.gewaehlt()); }
  faerbe(h) { this.hand = h; this.aendere(() => ({ h })); }
  halbton(d) { const g = this.gewaehlt(); if (g.some(n => n.m + d < 21 || n.m + d > 108)) return; this.aendere(n => ({ m: n.m + d }), true); this.zeige(g[0].m + d); }
  laenge(d) { this.aendere(n => ({ d: Math.max(.05, n.d + d) })); }
  loesche() { const w = new Set(this.wahl); this.wahl.clear(); this.setze(this.noten.filter(n => !w.has(n.nr))); }
  /** Alles unterhalb der Taste wird blau, der Rest grün */
  teile(m) { this.setze(this.noten.map(n => ({ ...n, h: n.m < m ? 'L' : 'R' }))); }
  setzeModus(m) { this.modus = m; if (m === 'L' || m === 'R') { this.hand = m; this.wahl.clear(); } this.o.geaendert(); }
  /** Fertige Töne: sortiert, ohne Hilfsnummern, dieselbe Taste überlappt sich nicht */
  ergebnis() { const l = {}, r = this.noten.map(({ nr, kl, ...n }) => n).sort((a, b) => a.t - b.t || a.m - b.m); for (const n of r) { const v = l[n.m]; if (v && v.t + v.d > n.t - .02) v.d = Math.max(.05, n.t - v.t - .03); l[n.m] = n; } return r; }

  /* ---------- Anhören ---------- */
  spieleAn(g) { const k = this.o.klang; if (this.laeuft || !k.ctx) return; for (const n of g.slice(0, 8)) k.an(n.m, n.v || 80, k.ctx.currentTime, Math.min(.5, n.d)); }
  async spiele() { if (this.laeuft) return this.halt(); await this.o.klang.wecken(); if (this.t >= this.dauer - .05) this.t = 0; this.laeuft = true; this.uhr = this.o.klang.ctx.currentTime; this.bis = this.t - .001; this.o.geaendert(); }
  halt() { if (!this.laeuft) return; this.laeuft = false; this.o.klang.stille(); this.o.geaendert(); }
  treibe() { if (!this.laeuft) return; const k = this.o.klang, c = k.ctx.currentTime; this.t += Math.min(.25, c - this.uhr); this.uhr = c; const b = this.t + .13; for (const n of this.noten) if (n.t > this.bis && n.t <= b) k.an(n.m, n.v || 80, c + Math.max(0, n.t - this.t), n.d); this.bis = b; if (this.t > this.dauer + .3) { this.t = this.dauer; this.halt(); } }

  /* ---------- Zeichnen ---------- */
  get pps() { return this.bild.y / this.fenster; }
  zeige(m) { const w = weiss(m), l = this.lage; if (w < l.links + .5) l.links = Math.max(0, w - 1); else if (w > l.links + l.n - 1.5) l.links = Math.min(52 - l.n, w - l.n + 2); this.bild.setzeLage(l); }
  male(dt) {
    const b = this.bild, tasten = new Map(), nah = this.noten.filter(n => n.t < this.t + this.fenster + .2 && n.t + n.d > this.t - .2); if (this.laeuft) for (const n of nah) if (n.t <= this.t && n.t + n.d > this.t) tasten.set(n.m, { h: n.h });
    b.male({ t: this.t, noten: nah, takte: this.s.takte, tasten, namen: true, art: this.o.art(), dt, fenster: this.fenster });
    const c = b.c; c.save(); c.beginPath(); c.rect(0, 0, b.w, b.y); c.clip(); for (const n of nah) if (this.wahl.has(n.nr) && b.x[n.m]) { const [x, w] = b.x[n.m], u = b.y - (n.t - this.t) * this.pps, o = Math.min(u - 7, b.y - (n.t + n.d - this.t) * this.pps); c.strokeStyle = '#fff'; c.lineWidth = 3; b.rr(x - 1, o - 1, w + 2, u - o + 1, 8); c.stroke(); if (this.wahl.size === 1) { c.fillStyle = '#fff'; b.rr(x + w / 2 - 15, o - 13, 30, 9, 4.5); c.fill(); } }
    c.restore();
  }

  /* ---------- Gesten ---------- */
  finde(x, y) {
    const b = this.bild; let best = null, gut = 1e9; if (y > b.y) return null;
    for (const n of this.noten) { const k = b.x[n.m]; if (!k) continue; const u = b.y - (n.t - this.t) * this.pps, o = Math.min(u - 7, b.y - (n.t + n.d - this.t) * this.pps); if (u < -10 || o > b.y) continue; const dx = Math.max(k[0] - x, 0, x - k[0] - k[1]), dy = Math.max(o - y, 0, y - u), rx = Math.max(3, (30 - k[1]) / 2), ry = Math.max(4, (34 - (u - o)) / 2); if (dx > rx || dy > ry) continue; const w = dx * 2 + dy + (this.wahl.has(n.nr) ? -1 : 0) + (istSchwarz(n.m) ? -.5 : 0); if (w < gut) { gut = w; best = n; } } return best;
  }
  /** Oberes Ende des einzeln ausgewählten Tons */
  griff(x, y) { if (this.wahl.size !== 1) return null; const n = this.gewaehlt()[0], k = n && this.bild.x[n.m]; if (!k) return null; const o = Math.min(this.bild.y - (n.t - this.t) * this.pps - 7, this.bild.y - (n.t + n.d - this.t) * this.pps); return Math.abs(x - k[0] - k[1] / 2) < 26 && y < o + 5 && y > o - 34 ? n : null; }
  taste(x) { const b = this.bild; let r = null, d = 1e9; for (const m in b.x) { const e = Math.abs(b.x[m][0] + b.x[m][1] / 2 - x); if (e < d) { d = e; r = +m; } } return r; }
  zeit(y) { return this.t + (this.bild.y - y) / this.pps; }
  /** Fast gleichzeitige Töne rasten ein, damit Akkorde sauber bleiben */
  magnet(t, ausser = new Set()) { let best = t, d = Math.min(.07, 12 / this.pps); for (const n of this.noten) if (!ausser.has(n.nr) && Math.abs(n.t - t) < d) { d = Math.abs(n.t - t); best = n.t; } return Math.max(0, best); }
  gesten() {
    const cv = this.cv, f = new Map(); let g = null; const ort = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const farbe = p => { const n = this.finde(p.x, p.y); if (n && n.h !== this.modus) { if (!g.gemerkt) { this.merke(); g.gemerkt = true; } this.noten = this.noten.map(x => x.nr === n.nr ? { ...x, h: this.modus } : x); this.o.geaendert(); } };
    const zwei = () => { const p = [...f.values()]; g = { art: 'zoom', dx: Math.max(40, Math.abs(p[0].x - p[1].x)), dy: Math.max(40, Math.abs(p[0].y - p[1].y)), quer: Math.abs(p[0].x - p[1].x) > 50, hoch: Math.abs(p[0].y - p[1].y) > 50, n: this.lage.n, fenster: this.fenster, anker: this.lage.links + (p[0].x + p[1].x) / 2 / this.bild.w * this.lage.n, zeit: this.zeit((p[0].y + p[1].y) / 2) }; };
    cv.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    cv.addEventListener('pointerdown', e => {
      e.preventDefault(); if (f.size >= 2) return; try { cv.setPointerCapture(e.pointerId); } catch { } const p = ort(e); f.set(e.pointerId, p); this.o.klang.wecken().catch(() => { });
      if (f.size === 2) { if (g?.vorher) { this.noten = g.vorher; if (g.neu) this.wahl.clear(); this.o.geaendert(); } else if (g?.gemerkt) this.schritt(-1); zwei(); return; }
      if (p.y > this.bild.y) { const m = this.bild.treffer(p.x, p.y); if (m) this.spieleAn([{ m, d: .4 }]); g = { art: 'nichts' }; return; }
      const n = this.finde(p.x, p.y), z = !this.laeuft && this.griff(p.x, p.y); g = { von: p, n, t: this.t, links: this.lage.links, art: 'tipp' };
      if (this.modus === 'L' || this.modus === 'R') { g.art = 'farbe'; farbe(p); return; }
      if (z) { g.art = 'laenge'; g.vorher = this.noten; g.n = z; }
      else if (n && this.wahl.has(n.nr)) g.kann = true;
      else if (this.modus === 'neu' && !n && !this.laeuft) { const m = this.taste(p.x), t = this.magnet(Math.max(0, this.zeit(p.y))); g.art = 'neu'; g.neu = true; g.vorher = this.noten; const h = this.naechsteHand(m, t), x = { m, t, d: klemm(mitte(this.noten.map(q => q.d)), .15, 1), v: 80, h, nr: this.nr++ }; g.n = x; this.noten = [...this.noten, x]; this.wahl = new Set([x.nr]); this.spieleAn([x]); this.o.geaendert(); }
    });
    cv.addEventListener('pointermove', e => {
      if (!f.has(e.pointerId) || !g) return; const p = ort(e); f.set(e.pointerId, p); const l = this.lage, w = this.bild.w;
      if (g.art === 'zoom') { if (f.size < 2) return; const q = [...f.values()], mx = (q[0].x + q[1].x) / 2, my = (q[0].y + q[1].y) / 2; if (g.quer) l.n = klemm(g.n * g.dx / Math.max(40, Math.abs(q[0].x - q[1].x)), 6, 52); if (g.hoch) this.fenster = klemm(g.fenster * g.dy / Math.max(40, Math.abs(q[0].y - q[1].y)), 1, 14); l.links = klemm(g.anker - mx / w * l.n, 0, 52 - l.n); this.bild.setzeLage(l); if (!this.laeuft) this.t = klemm(g.zeit - (this.bild.y - my) / this.pps, 0, this.dauer); return; }
      if (g.art === 'farbe') { const a = g.alt || g.von, k = Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / 8); for (let i = 1; i <= k; i++) farbe({ x: a.x + (p.x - a.x) * i / k, y: a.y + (p.y - a.y) * i / k }); g.alt = p; return; }
      if (g.art === 'nichts') return; const dx = p.x - g.von.x, dy = p.y - g.von.y;
      if (g.art === 'neu') { if (Math.abs(dy) < 14) return; this.noten = this.noten.map(x => x.nr === g.n.nr ? { ...x, d: Math.max(.08, this.zeit(p.y) - x.t) } : x); return; }
      if (g.art === 'laenge') { this.noten = this.noten.map(x => x.nr === g.n.nr ? { ...x, d: Math.max(.05, g.n.d - dy / this.pps) } : x); g.bewegt = true; return; }
      if (g.art === 'tipp') { if (Math.hypot(dx, dy) < 9) return; g.art = g.kann && !this.laeuft ? 'ziehen' : 'schieben'; g.achse = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; if (g.art === 'ziehen') g.vorher = this.noten; }
      if (g.art === 'schieben') { if (!this.laeuft) this.t = klemm(g.t + dy / this.pps, 0, this.dauer); l.links = klemm(g.links - dx / w * l.n, 0, 52 - l.n); this.bild.setzeLage(l); return; }
      const alt = g.vorher.filter(x => this.wahl.has(x.nr));
      if (g.achse === 'x') { const dm = klemm(this.taste(p.x) - this.taste(g.von.x), 21 - Math.min(...alt.map(x => x.m)), 108 - Math.max(...alt.map(x => x.m))); if (dm !== (g.dm || 0)) { g.dm = dm; this.noten = g.vorher.map(x => this.wahl.has(x.nr) ? { ...x, m: x.m + dm } : x); this.spieleAn(this.gewaehlt()); } }
      else { const r = alt.find(x => x.nr === g.n.nr), dt = Math.max(this.magnet(r.t - dy / this.pps, this.wahl) - r.t, -Math.min(...alt.map(x => x.t))); g.dt = dt; this.noten = g.vorher.map(x => this.wahl.has(x.nr) ? { ...x, t: x.t + dt } : x); }
    });
    const auf = e => {
      if (!f.has(e.pointerId)) return; f.delete(e.pointerId); if (!g) return; if (g.art === 'zoom') { if (!f.size) g = null; else g = { art: 'nichts' }; return; } const q = g; g = null;
      if (q.art === 'tipp') { if (e.type === 'pointercancel') return; if (q.n) { const nr = q.n.nr; if (this.mehrere) this.wahl.has(nr) ? this.wahl.delete(nr) : this.wahl.add(nr); else if (this.wahl.size === 1 && this.wahl.has(nr)) this.wahl.clear(); else this.wahl = new Set([nr]); if (this.wahl.has(nr)) this.spieleAn([q.n]); } else if (!this.mehrere) this.wahl.clear(); this.o.geaendert(); return; }
      if (q.vorher && (q.neu || q.bewegt || q.dm || q.dt)) { if (e.type === 'pointercancel') { this.noten = q.vorher; if (q.neu) this.wahl.clear(); } else this.merke(q.vorher); this.o.geaendert(); } else if (q.vorher) this.noten = q.vorher;
    };
    cv.addEventListener('pointerup', auf); cv.addEventListener('pointercancel', auf);
    cv.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || e.metaKey) this.fenster = klemm(this.fenster * Math.exp(e.deltaY / 300), 1, 14); else { if (!this.laeuft) this.t = klemm(this.t - e.deltaY / this.pps, 0, this.dauer); this.lage.links = klemm(this.lage.links + e.deltaX / this.bild.w * this.lage.n, 0, 52 - this.lage.n); this.bild.setzeLage(this.lage); } }, { passive: false });
  }
  /** Ein neuer Ton bekommt die Farbe der Töne in seiner Nähe */
  naechsteHand(m, t) { let h = m < 60 ? 'L' : 'R', d = 1e9; for (const n of this.noten) { const a = Math.abs(n.m - m) + Math.abs(n.t - t) * 5; if (a < d) { d = a; h = n.h; } } return h; }
}
export { name };
