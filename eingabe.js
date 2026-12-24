// Symphonia – Eingaben: Mikrofon und MIDI
import { Gehoer } from './gehoer.js';
import { Roland } from './roland.js';

export class Mikro {
  constructor(klang) { this.k = klang; this.an = false; this.stummBis = 0; this.cb = null; this.profil = null; }
  async start() {
    if (this.an) return;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Das Mikrofon geht nur über eine https-Adresse, zum Beispiel GitHub Pages.');
    await this.k.wecken(); this.k.sitzung('play-and-record');
    try { this.strom = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }); }
    catch (e) { this.k.sitzung('playback'); throw new Error(e.name === 'NotAllowedError' ? 'Das Mikrofon ist nicht freigegeben. In der Claude-App geht es gar nicht: Öffne den Link dann in Safari und erlaube dort das Mikrofon.' : 'Ich finde kein Mikrofon.'); }
    await this.k.wecken(); const c = this.k.ctx; this.q = c.createMediaStreamSource(this.strom); this.a = c.createAnalyser(); this.a.fftSize = 8192; this.q.connect(this.a);
    this.g = new Gehoer(c.sampleRate); this.g.einstellen(this.profil); this.x = new Float32Array(8192); this.an = true;
    this.uhr = setInterval(() => {
      if (performance.now() < this.stummBis) { this.warStumm = true; return; } if (this.warStumm) { this.warStumm = false; this.g.vergiss(); }
      this.a.getFloatTimeDomainData(this.x); const frei = this.g.hoere(this.x); this.cb?.(this.g, frei);
    }, 40);
  }
  setzeProfil(p) { this.profil = p; this.g?.einstellen(p); }
  /** Ton für die genaue Auswertung mitschneiden, höchstens fünf Minuten */
  schneide() { const c = this.k.ctx; this.teile = []; this.sp = c.createScriptProcessor(4096, 1, 1); this.sp.onaudioprocess = e => { if (this.teile.length * 4096 < c.sampleRate * 300) this.teile.push(new Float32Array(e.inputBuffer.getChannelData(0))); }; this.q.connect(this.sp); this.sp.connect(c.destination); }
  async fertig() {
    const c = this.k.ctx, t = this.teile || []; try { this.q.disconnect(this.sp); this.sp.disconnect(); } catch { } this.sp = null; this.teile = null; const n = t.length * 4096; if (n < 4096 * 4) return null;
    const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); t.forEach((x, i) => d.set(x, i * 4096)); let sp = 0; for (let i = 0; i < n; i += 7) sp = Math.max(sp, Math.abs(d[i])); const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, o = new O(1, Math.ceil(n / c.sampleRate * 22050), 22050), s = o.createBufferSource(), g = o.createGain(); g.gain.value = Math.min(20, .6 / Math.max(.01, sp)); s.buffer = b; s.connect(g).connect(o.destination); s.start(); return (await o.startRendering()).getChannelData(0);
  }
  /** App spielt selbst etwas vor: so lange nicht zuhören */
  pause(s) { this.stummBis = Math.max(this.stummBis, performance.now() + s * 1000); }
  stop() { if (!this.an) return; clearInterval(this.uhr); this.q.disconnect(); this.strom.getTracks().forEach(t => t.stop()); this.an = false; this.k.sitzung('playback'); }
}

export class Midi {
  constructor() { this.geraete = []; this.auf = null; this.ab = null; this.wechsel = null; this.roland = new Roland(); this.ausgaenge = []; }
  static geht() { return !!navigator.requestMIDIAccess; }
  async start() {
    if (!Midi.geht()) throw new Error('Dieser Browser kann kein MIDI. Auf dem iPhone geht es im MIDIWeb Browser, am Rechner in Chrome oder Edge.');
    if (!this.z) { // SysEx braucht es nur für die Roland-Steuerung. Ohne diese Erlaubnis geht das Spielen trotzdem.
      try { this.z = await navigator.requestMIDIAccess({ sysex: true }); this.sysex = true; } catch { try { this.z = await navigator.requestMIDIAccess(); this.sysex = false; } catch { throw new Error('Der MIDI-Zugriff wurde nicht erlaubt.'); } } this.z.onstatechange = () => this.binde(); }
    this.binde(); return this.geraete;
  }
  binde() {
    this.geraete = []; for (const e of this.z.inputs.values()) { if (e.state === 'disconnected') continue; this.geraete.push(e.name || 'MIDI-Gerät'); e.onmidimessage = ({ data: d }) => { if (d[0] === 0xf0) return this.roland.empfange(d, e.name); const s = d[0] >> 4; if (s === 9 && d[2]) this.auf?.(d[1], d[2]); else if (s === 8 || s === 9) this.ab?.(d[1]); }; }
    this.ausgaenge = [...this.z.outputs.values()].filter(o => o.state !== 'disconnected'); if (this.sysex) this.roland.suche(this.ausgaenge); this.wechsel?.(this.geraete);
  }
}
