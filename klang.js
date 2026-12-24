// Symphonia – Klangerzeugung: gesampelte Instrumente mit Sustain, Ambience und Brilliance
export const KLAENGE = [
  ['Klavier', [['fluegel', 'Flügel'], ['honky', 'Honky Tonk'], ['cembalo', 'Cembalo']]],
  ['E-Piano', [['rhodes', 'E-Piano'], ['epiano', 'E-Piano FM']]],
  ['Orgel', [['orgel', 'Orgel'], ['kirche', 'Kirchenorgel']]],
  ['Flächen', [['streicher', 'Strings'], ['chor', 'Chor'], ['pad', 'Pad'], ['synth', 'Synth']]],
  ['Gezupft und geschlagen', [['harfe', 'Harfe'], ['gitarre', 'Gitarre'], ['vibraphon', 'Vibraphon'], ['marimba', 'Marimba'], ['celesta', 'Celesta'], ['spieluhr', 'Spieluhr']]],
];
export const klangName = k => KLAENGE.flatMap(g => g[1]).find(x => x[0] === k)?.[1] || 'Flügel';
const hole = u => fetch(u).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); });
export class Klang {
  constructor() { this.ctx = null; this.satz = {}; this.art = 'fluegel'; this.vol = .9; this.halten = 0; this.hall = 0; this.glanz = 0; this.aktiv = new Set(); this.gehalten = new Map(); this.klavier = null; this.midiTasten = new Set(); this.fluegel = hole('fluegel.bin').catch(() => null); }
  /** Muss durch eine Berührung ausgelöst werden (iPhone) */
  async wecken() {
    if (!this.ctx) {
      this.sitzung('playback');
      const C = window.AudioContext || window.webkitAudioContext, c = this.ctx = new C({ latencyHint: 'interactive' }); this.aufbau(c); this.lade('fluegel'); if (this.art !== 'fluegel') this.lade(this.art);
    }
    if (this.ctx.state !== 'running') await Promise.race([this.ctx.resume(), new Promise(r => setTimeout(r, 400))]);
  }
  aufbau(c) {
    this.aus = c.createGain(); this.aus.gain.value = this.vol; this.hoehen = c.createBiquadFilter(); this.hoehen.type = 'highshelf'; this.hoehen.frequency.value = 2600;
    const k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 4; k.attack.value = .004; k.release.value = .2; this.raum = c.createGain(); this.faltung = c.createConvolver();
    const n = Math.floor(c.sampleRate * 2.6), b = c.createBuffer(2, n, c.sampleRate); for (let q = 0; q < 2; q++) { const d = b.getChannelData(q); let y = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate, h = .5 * Math.exp(-t * 2.4) + .12; y += h * ((Math.random() * 2 - 1) - y); d[i] = i < .012 * c.sampleRate ? 0 : y * Math.exp(-t * 2.5); } }
    this.faltung.buffer = b; this.aus.connect(this.hoehen); this.hoehen.connect(k); this.hoehen.connect(this.faltung); this.faltung.connect(this.raum).connect(k); k.connect(c.destination); this.effekte();
  }
  /** Werte von 0 bis 1, Brilliance von -1 bis 1 */
  effekte() { if (!this.raum) return; const t = this.ctx.currentTime; this.raum.gain.setTargetAtTime(this.hall * 1.5, t, .04); this.hoehen.gain.setTargetAtTime(this.glanz * 13, t, .04); }
  sitzung(t) { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch { } }
  waehle(k) { this.stille(); this.art = k; if (this.ctx) return this.lade(k); }
  lade(k) { if (k === 'synth') return Promise.resolve(); const s = this.satz[k]; if (s) return s.fertig; const z = this.satz[k] = { proben: new Map(), schleife: 0 }; return z.fertig = this.entpacken(k, z).catch(() => { delete this.satz[k]; }); }
  async entpacken(k, z) {
    const b = k === 'fluegel' ? await this.fluegel : await (this.buendel ||= hole('instrumente.bin').catch(e => { this.buendel = null; throw e; })); if (!b) throw 0;
    const n = new DataView(b).getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), idx = k === 'fluegel' ? kopf : kopf[k].t; z.schleife = k === 'fluegel' ? 0 : kopf[k].s;
    // Mitte zuerst, damit man sofort spielen kann
    idx.sort((x, y) => Math.abs(x[0] - 62) - Math.abs(y[0] - 62));
    for (const [m, o, l] of idx) { try { const a = 4 + n + o; z.proben.set(m, await new Promise((ok, no) => { const p = this.ctx.decodeAudioData(b.slice(a, a + l), ok, no); p?.catch?.(() => { }); })); } catch { } }
  }
  lautstaerke(v) { this.vol = v; if (this.aus) this.aus.gain.value = v; }
  /** Ton anschlagen. dauer = null: bis los() */
  an(m, v = 80, wann = 0, dauer = null) {
    if (!this.ctx) return null; if (this.klavier) return this.anKlavier(m, v, wann, dauer); const c = this.ctx, t = Math.max(c.currentTime, wann || 0), g = c.createGain(), laut = (v / 127) ** 1.6, q = []; g.connect(this.aus); const art = this.satz[this.art]?.proben.size || this.art === 'synth' ? this.art : 'fluegel', satz = this.satz[art]; let nah = null;
    if (art !== 'synth' && satz) for (const k of satz.proben.keys()) if (nah === null || Math.abs(k - m) < Math.abs(nah - m)) nah = k;
    if (nah !== null) {
      const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = satz.proben.get(nah); s.playbackRate.value = 2 ** ((m - nah) / 12); if (satz.schleife) { s.loop = true; s.loopStart = satz.schleife[0]; s.loopEnd = satz.schleife[0] + satz.schleife[1]; }
      f.type = 'lowpass'; f.frequency.value = 1400 + 15000 * (v / 127) ** 1.5; g.gain.value = art === 'fluegel' ? laut * 1.7 : satz.schleife ? .3 + laut * .75 : laut * 1.9; s.connect(f).connect(g); s.start(t); if (satz.schleife) s.stop(t + 30); q.push(s);
    } else {
      const f = 440 * 2 ** ((m - 69) / 12), x = c.createBiquadFilter(); x.type = 'lowpass'; x.Q.value = 5; x.frequency.setValueAtTime(Math.min(14000, f * 9), t); x.frequency.exponentialRampToValueAtTime(Math.max(300, f * 2.2), t + .45); x.connect(g); g.gain.value = .08 + laut * .3;
      for (const [typ, r, p] of [['sawtooth', .997, .34], ['square', 1.003, .2], ['sine', .5, .3]]) { const o = c.createOscillator(), h = c.createGain(); o.type = typ; o.frequency.value = f * r; h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(p, t + .006); o.connect(h).connect(x); o.start(t); o.stop(t + 14); q.push(o); }
    }
    const ton = { m, q, g, art }; this.aktiv.add(ton); q[0].onended = () => { this.aktiv.delete(ton); g.disconnect(); };
    if (dauer !== null) this.los(ton, t + Math.max(.06, dauer)); return ton;
  }
  /** Ton auf dem angeschlossenen Klavier spielen statt auf dem Handy */
  anKlavier(m, v, wann, dauer) { const jetzt = performance.now(), t = jetzt + Math.max(0, ((wann || 0) - this.ctx.currentTime) * 1000), ton = { m, midi: this.klavier }; try { this.klavier.send([0x90, m, Math.max(1, Math.round(v))], t); if (dauer !== null) this.klavier.send([0x80, m, 0], t + Math.max(60, dauer * 1000)); } catch { } this.midiTasten.add(m); return ton; }
  los(ton, wann = 0) {
    if (!ton) return; if (ton.midi) { try { ton.midi.send([0x80, ton.m, 0], performance.now() + Math.max(0, (wann - this.ctx.currentTime) * 1000 || 0)); } catch { } return; } const kurz = { harfe: .5, vibraphon: .45, celesta: .4, spieluhr: .6, gitarre: .2, marimba: .3, streicher: .16, chor: .18, pad: .3, kirche: .14 }[ton.art] || (ton.art === 'fluegel' && ton.m > 88 ? .5 : .09), t = Math.max(this.ctx.currentTime, wann), a = kurz + this.halten * 1.5; try { ton.g.gain.setTargetAtTime(0, t, a); ton.q.forEach(o => o.stop(t + a * 6)); } catch { }
  }
  /** Kurzer Metronomschlag */
  klick(wann, hoch) { const c = this.ctx, t = Math.max(c.currentTime, wann), o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = hoch ? 2100 : 1500; g.gain.setValueAtTime(hoch ? .16 : .1, t); g.gain.exponentialRampToValueAtTime(.0005, t + .035); o.connect(g).connect(this.aus); o.start(t); o.stop(t + .05); }
  druecke(m, v) { this.lasse(m); this.gehalten.set(m, this.an(m, v)); }
  lasse(m) { const t = this.gehalten.get(m); if (t) { this.los(t); this.gehalten.delete(m); } }
  stille() { if (!this.ctx) return; if (this.klavier || this.midiTasten.size) { const o = this.klavier || this.letztes; try { o.clear?.(); for (const m of this.midiTasten) o.send([0x80, m, 0]); } catch { } this.midiTasten.clear(); } const t = this.ctx.currentTime; for (const x of this.aktiv) { try { x.g.gain.cancelScheduledValues(t); x.g.gain.setValueAtTime(x.g.gain.value, t); x.g.gain.setTargetAtTime(0, t, .03); x.q.forEach(o => o.stop(t + .25)); } catch { } } this.gehalten.clear(); }
}
