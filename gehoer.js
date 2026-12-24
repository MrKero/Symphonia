// Symphonia – Tonerkennung übers Mikrofon
// Idee: Spektrum berechnen, je Taste die Obertöne einsammeln, dann den stärksten Ton
// bestimmen, seine Obertöne abziehen und wiederholen. So werden auch Akkorde erkannt.
const GR = 8192, OBEN = 10;

export class Gehoer {
  constructor(rate) {
    this.rate = rate; this.n = GR; this.re = new Float32Array(GR); this.im = new Float32Array(GR); this.mag = new Float32Array(GR / 2);
    this.fen = new Float32Array(GR); this.cos = new Float32Array(GR / 2); this.sin = new Float32Array(GR / 2); this.rev = new Uint16Array(GR);
    for (let i = 0; i < GR; i++) this.fen[i] = .5 - .5 * Math.cos(2 * Math.PI * i / (GR - 1));
    for (let i = 0; i < GR / 2; i++) { this.cos[i] = Math.cos(2 * Math.PI * i / GR); this.sin[i] = Math.sin(2 * Math.PI * i / GR); }
    const bits = Math.log2(GR); for (let i = 0; i < GR; i++) { let r = 0; for (let j = 0; j < bits; j++) if (i & (1 << j)) r |= 1 << (bits - 1 - j); this.rev[i] = r; }
    this.st = {}; this.rms = 0; this.einstellen(null);
  }
  spektrum(x) {
    const { re, im, fen, cos, sin, rev, mag } = this; let e = 0;
    for (let i = 0; i < GR; i++) { re[rev[i]] = x[i] * fen[i]; im[i] = 0; }
    for (let i = GR - 2048; i < GR; i++) e += x[i] * x[i]; this.rms = Math.sqrt(e / 2048);
    for (let s = 2; s <= GR; s <<= 1) { const h = s >> 1, st = GR / s; for (let i = 0; i < GR; i += s) for (let j = 0, k = 0; j < h; j++, k += st) { const a = i + j, b = a + h, tr = re[b] * cos[k] + im[b] * sin[k], ti = im[b] * cos[k] - re[b] * sin[k]; re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; } }
    for (let i = 0; i < GR / 2; i++) mag[i] = Math.hypot(re[i], im[i]) * 4 / GR;
  }
  /** Kalibrierung übernehmen: k = { stille, punkte: [{ m, cent, b, grund }] } oder null */
  einstellen(k) {
    this.leise = k ? Math.min(.006, Math.max(.0006, k.stille * 2.2)) : .0012; this.tab = []; this.eigen = !!k; const p = k?.punkte?.length ? [...k.punkte].sort((a, b) => a.m - b.m) : null;
    const zw = (m, f) => { if (m <= p[0].m) return f(p[0]); for (let i = 1; i < p.length; i++) if (m <= p[i].m) { const a = p[i - 1], b = p[i]; return f(a) + (f(b) - f(a)) * (m - a.m) / (b.m - a.m); } return f(p[p.length - 1]); };
    // Transponiertes Klavier: Taste m klingt wie s
    for (let m = 0; m < 128; m++) { const s = m + (k?.versatz || 0); this.tab[m] = p ? { f: 440 * 2 ** ((s - 69 + zw(s, x => x.cent) / 100) / 12), b: Math.exp(zw(s, x => Math.log(x.b))), g: zw(s, x => x.grund) } : { f: 440 * 2 ** ((m - 69) / 12), b: .0004, g: null }; }
    this.st = {};
  }
  hz(m, h) { const t = this.tab[m] || (this.tab[m] = { f: 440 * 2 ** ((m - 69) / 12), b: .0004, g: null }); return t.f * h * Math.sqrt(1 + t.b * h * h); }
  /** stärkster Wert um eine Frequenz */
  bei(sp, f) {
    const c = f * GR / this.rate, r = Math.max(1, c * .017); let lo = Math.round(c - r), hi = Math.round(c + r), v = 0;
    if (hi >= GR / 2) return 0; for (let i = lo; i <= hi; i++) if (sp[i] > v) v = sp[i]; return v;
  }
  salienz(sp, m) {
    let s = 0, w = 1; for (let h = 1; h <= OBEN; h++, w *= .84) { const f = this.hz(m, h); if (f > 5200) break; s += w * Math.sqrt(this.bei(sp, f)); }
    return s;
  }
  /** x: letzte 8192 Abtastwerte. Liefert erkannte Töne [{m, s}] nach Stärke. */
  hoere(x, max = 6) {
    this.spektrum(x); if (this.rms < this.leise) { this.tonal = false; return []; }
    const sp = Float32Array.from(this.mag); let top = 0, sum = 0; for (let i = 8; i < 1500; i++) { if (sp[i] > top) top = sp[i]; sum += sp[i]; }
    // Rauschen hat keine klaren Spitzen, ein Klavierton schon
    this.tonal = top > 7 * sum / 1492; if (!this.tonal) return [];
    const min = top * .012; for (let i = 0; i < sp.length; i++) if (sp[i] < min) sp[i] = 0;
    const aus = []; let erste = 0;
    for (let r = 0; r < max; r++) {
      let bm = 0, bs = 0;
      for (let m = 28; m <= 100; m++) {
        const g = this.bei(sp, this.hz(m, 1)), g2 = this.bei(sp, this.hz(m, 2));
        if (g < top * (m < 48 ? .015 : m < 60 ? .022 : .05) || (m >= 48 && m < 84 && g2 === 0 && g < top * .3)) { if (!(m < 45 && g2 > top * .1 && this.bei(sp, this.hz(m, 3)) > top * .1)) continue; }
        const s = this.salienz(sp, m); if (s > bs) { bs = s; bm = m; }
      }
      if (!bm) break; if (!r) erste = bs; else if (bs < erste * .33) break;
      aus.push({ m: bm, s: bs });
      // Obertöne abziehen: glatter Verlauf, damit eine echte Oktave übrig bleiben kann
      const a = []; for (let h = 1; h <= 14; h++) a.push(this.bei(sp, this.hz(bm, h)));
      for (let h = 1; h <= 14; h++) {
        const f = this.hz(bm, h), c = f * GR / this.rate, w = Math.max(3, c * .02); const nb = h === 1 ? a[0] : Math.min(a[h - 1], 1.6 * Math.max(a[h - 2] || 0, ((a[h - 2] || 0) + (a[h] || 0)) / 2));
        const fak = a[h - 1] ? Math.max(0, 1 - nb / a[h - 1]) : 0; for (let i = Math.max(0, Math.floor(c - w)); i <= c + w && i < sp.length; i++) sp[i] *= fak < .35 ? 0 : fak;
      }
    }
    return aus;
  }
  /** Energie einer Taste, für die Frage „neu angeschlagen?“ */
  energie(m) { let e = 0; for (let h = 1; h <= 4; h++) e += this.bei(this.mag, this.hz(m, h)); return e; }

  /** Prüft, ob ein erwarteter Ton klingt. Kennt man den Ton, darf man großzügiger sein als beim freien Hören. */
  klingt(m, erwartet, frei) {
    const top = this.top(); if (!this.tonal || !top) return false;
    if (frei.some(x => x.m === m)) return true;
    const a = []; for (let h = 1; h <= 5; h++) a.push(this.klar(m, h)); const da = a.filter(v => v > top * .02).length;
    if (frei.some(x => Math.abs(x.m - m) === 1 && !erwartet.includes(x.m))) return false;
    if (a[0] < top * (this.tab[m].g ? Math.min(.08, Math.max(.005, this.tab[m].g * .12)) : m < 48 ? .01 : m < 60 ? .025 : .06) || da < (m > 80 ? 1 : m > 72 ? 2 : 3)) return false;
    // Ist er nur Oberton eines anderen, nicht erwarteten Tons?
    for (const x of frei) for (const [o] of [[12], [19], [24], [28], [31], [34], [36]]) if (x.m + o === m && !(erwartet.includes(x.m) && a[0] > top * .05)) return false;
    // Halbton daneben ist stärker: falsche Taste
    return a[0] > this.bei(this.mag, this.hz(m, 1) * 2 ** (1 / 12)) * .8 && a[0] > this.bei(this.mag, this.hz(m, 1) / 2 ** (1 / 12)) * .8;
  }
  klar(m, h) { return this.bei(this.mag, this.hz(m, h)); }
  top() { let t = 0; for (let i = 8; i < 1500; i++) if (this.mag[i] > t) t = this.mag[i]; return t; }

  /** Neuer Anschlag? Merkt sich je Taste Tiefpunkt und Spitze der Energie. */
  verfolge(m) {
    const e = this.energie(m), z = this.st[m] || (this.st[m] = { scharf: true, tief: e, spitze: 0 });
    if (!z.scharf) { z.spitze = Math.max(z.spitze, e); if (e < z.spitze * .72) { z.scharf = true; z.tief = e; } return false; }
    z.tief = Math.min(z.tief, e); return e > z.tief * 1.45 || z.neu;
  }
  vergiss() { this.st = {}; }
  /** Nach einem Treffer: getroffene Tasten und ihre Obertöne müssen erst abklingen */
  getroffen(ms, ausser = []) { for (const m of ms) for (const o of [0, 12, 19, 24, 28, 31]) { if (o && ausser.includes(m + o)) continue; const e = this.energie(m + o); this.st[m + o] = { scharf: false, spitze: e, tief: e }; } }

  /** Genaue Lage eines Spektralgipfels nahe f (Hz), sonst null */
  gipfel(f, cent = 60) {
    const c = f * GR / this.rate, r = c * (2 ** (cent / 1200) - 1) + 1; let b = 0, v = 0; for (let i = Math.max(2, Math.floor(c - r)); i <= c + r && i < GR / 2 - 1; i++) if (this.mag[i] > v) { v = this.mag[i]; b = i; }
    if (!b || this.mag[b - 1] > v || this.mag[b + 1] > v) return null; const l = Math.log(this.mag[b - 1] + 1e-9), m = Math.log(v), n = Math.log(this.mag[b + 1] + 1e-9); return { f: (b + (l - n) / (2 * (l - 2 * m + n))) * this.rate / GR, a: v };
  }
  /** Eine angeschlagene Taste vermessen: Verstimmung in Cent, Steifigkeit der Saite, Stärke des Grundtons */
  vermesse(m) {
    const f0 = 440 * 2 ** ((m - 69) / 12), top = this.top(); let pk = []; let b = .0004, f = f0;
    for (let runde = 0; runde < 2; runde++) {
      pk = []; for (let h = 1; h <= 8; h++) { const z = f * h * Math.sqrt(1 + b * h * h); if (z > 5000) break; const g = this.gipfel(z, h === 1 && !runde ? 70 : 55); if (g && g.a > top * .015) pk.push({ h, y: (g.f / h) ** 2, w: Math.sqrt(g.a) * h, a: g.a }); }
      if (pk.length < 1) return null; if (pk.length < 3) { f = Math.sqrt(pk[0].y / (1 + b)); continue; }
      let W = 0, X = 0, Y = 0, XX = 0, XY = 0; for (const p of pk) { const x = p.h * p.h; W += p.w; X += p.w * x; Y += p.w * p.y; XX += p.w * x * x; XY += p.w * x * p.y; }
      const st = (W * XY - X * Y) / (W * XX - X * X), a = (Y - st * X) / W; b = Math.min(.02, Math.max(.00002, st / a)); f = Math.sqrt((Y - st * 0 - b * 0) / W / (1 + b * X / W));
    }
    return { m, cent: 1200 * Math.log2(f / f0), b, grund: Math.min(1, this.klarRoh(f) / top), teile: pk.length };
  }
  klarRoh(f) { return this.bei(this.mag, f); }
}

/* ---------- Kalibrierung ---------- */
export const KAL_TASTEN = [60, 67, 72, 79, 84, 55, 48, 43, 36];
/** Führt durch die Messung und prüft, ob wirklich die verlangte Taste klingt. Reine Logik, ohne Oberfläche. */
export class Kalibrierung {
  constructor(tasten = KAL_TASTEN) { this.tasten = tasten; this.i = -1; this.punkte = []; this.pegel = []; this.fehl = 0; this.fehlGesamt = 0; this.versatz = 0; this.verdacht = []; this.schlag = []; this.reset(); }
  reset() { this.f = []; this.ruhe = 0; this.warte = true; }
  get ziel() { return this.tasten[this.i] === undefined ? null : this.tasten[this.i] + this.versatz; }
  /** Einmal je Messung aufrufen. Antwort: null oder { art, ... } */
  schritt(g, frei) {
    if (this.i < 0) { this.pegel.push(g.rms); if (this.pegel.length < 45) return { art: 'stille', p: this.pegel.length / 45 }; const s = this.pegel.slice(8).sort((a, b) => a - b); this.stille = s[Math.floor(s.length * .8)]; const laut = s[Math.floor(s.length * .95)]; if (laut > .02) { this.pegel = []; return { art: 'laut' }; } this.i = 0; this.reset(); return { art: 'weiter' }; }
    if (this.ziel === null) return null; const an = Math.max(.0012, this.stille * 2.5);
    // Nach jedem Versuch muss es erst wieder leiser werden
    if (this.warte) { this.vor = this.vor === undefined ? g.rms : Math.min(this.vor * 1.02, g.rms); if (g.rms < an || g.rms < (this.spitze || 0) * .35) this.ruhe++; else this.ruhe = 0; if (this.ruhe > 2 || !this.spitze || g.rms > this.vor * 2.6) { this.warte = false; this.basis = Math.min(g.rms, this.vor); if (g.rms < this.basis * 1.7 || g.rms < an) return null; } else return null; }
    if (!this.f.length) { this.alt = (this.alt || 0) * .985; if (g.rms < an || g.rms < this.basis * 1.7 || g.rms < this.alt * .14) { this.basis = Math.min(this.basis, g.rms); return null; } this.spitze = 0; this.leer = 0; }
    this.spitze = Math.max(this.spitze || 0, g.rms); this.f.push({ m: frei[0]?.m, frei: frei.map(x => ({ ...x })), rms: g.rms, tonal: g.tonal, mess: this.f.length > 4 && g.tonal ? [g.vermesse(this.ziel), frei[0] && frei[0].m !== this.ziel && frei[0].m > 20 ? g.vermesse(frei[0].m) : null] : null });
    if (this.f.length < 17) return null; const f = this.f.slice(5); this.f = []; this.warte = true; this.ruhe = 0; this.vor = undefined; this.alt = this.spitze;
    // Schon beim Messen dazulernen: die nächste Taste wird mit den bisherigen Werten gesucht
    const r = this.urteile(f); if (r.art === 'ja' || r.art === 'fertig') g.einstellen({ ...this.ergebnis(), versatz: 0 }); return r;
  }
  nein(grund, mehr = {}) { this.fehl++; this.fehlGesamt++; this.schlag = []; return { art: 'nein', grund, versuche: this.fehl, ...mehr }; }
  urteile(f) {
    const n = f.length, zaehl = {}; for (const x of f) if (x.m) zaehl[x.m] = (zaehl[x.m] || 0) + 1; const [bm, bn] = Object.entries(zaehl).sort((a, b) => b[1] - a[1])[0] || [0, 0], m = +bm, z = this.ziel;
    if (f.filter(x => x.tonal).length < n * .6 || !m) return this.nein('kein-ton');
    if (f[n - 1].rms < this.spitze * .04) return this.nein('zu-kurz');
    // Verstimmte Klaviere liegen zwischen zwei Tasten: dann entscheidet die Messung am Zielton
    const nah = f.filter(x => x.mess?.[0]).map(x => x.mess[0]), cents = nah.map(x => x.cent).sort((a, b) => a - b), mitte = cents[cents.length >> 1], treffer = bn >= n * .6;
    const am = nah.length >= n * .6 && Math.abs(mitte) < 65 && nah.map(x => x.grund).sort((a, b) => a - b)[nah.length >> 1] > .02;
    if (!treffer && !am) return this.nein('unruhig');
    if (!(m === z || (am && m === z + 12) || (Math.abs(m - z) === 1 && am && Math.abs(mitte) >= 35))) { const o = m - z; this.verdacht.push(o); const l = this.verdacht.slice(-2); return this.nein(o % 12 === 0 ? 'oktave' : 'falsch', { gehoert: m, versatz: this.i === 0 && l.length === 2 && l[0] === l[1] && Math.abs(o) <= 12 ? o : null }); }
    if (cents.length < 4) return this.nein('unruhig'); const streu = cents[Math.floor(cents.length * .85)] - cents[Math.floor(cents.length * .15)]; if (streu > (z < 50 ? 30 : 16)) return this.nein('schwankt');
    const andere = {}; for (const x of f) for (const q of x.frei.slice(1)) if (q.s > x.frei[0].s * .6 && ![12, 19, 24, 28, 31, 34, 36].includes(Math.abs(q.m - m)) && Math.abs(q.m - m) > 1) andere[q.m] = (andere[q.m] || 0) + 1; if (Object.values(andere).some(v => v > n * .6)) return this.nein('mehrere');
    const med = k => { const v = nah.map(x => x[k]).sort((a, b) => a - b); return v[v.length >> 1]; }, p = { m: z, cent: med('cent'), b: med('b'), grund: med('grund') };
    // Zweiter Anschlag muss zum ersten passen
    if (this.schlag.length && Math.abs(this.schlag[0].cent - p.cent) > 14) return this.nein('ungleich'); this.schlag.push(p); if (this.schlag.length < 2) return { art: 'nochmal' };
    const [a, b] = this.schlag; this.punkte.push({ m: z, cent: (a.cent + b.cent) / 2, b: Math.sqrt(a.b * b.b), grund: (a.grund + b.grund) / 2 }); this.schlag = []; this.fehl = 0; this.i++; return this.ziel === null ? { art: 'fertig' } : { art: 'ja' };
  }
  verschiebe(o) { this.versatz = o; this.fehl = 0; this.verdacht = []; }
  auslassen() { this.i++; this.fehl = 0; this.schlag = []; this.reset(); return this.ziel === null ? { art: 'fertig' } : { art: 'ja' }; }
  get genug() { return this.punkte.length >= 4; }
  ergebnis() { return { stille: this.stille, versatz: this.versatz, punkte: this.punkte.map(p => ({ m: p.m, cent: +p.cent.toFixed(1), b: +p.b.toPrecision(3), grund: +p.grund.toFixed(3) })) }; }
}
