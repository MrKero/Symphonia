// Symphonia – Steuerung des Roland FP-10 über MIDI-SysEx.
// Das Protokoll ist nicht offiziell dokumentiert. Die Adressen stammen aus den Beschreibungen von
// fp30remote (bluebrother) und roland-piano (evanraalte); der Code hier ist eigenständig geschrieben.
const KOPF = [0xf0, 0x41, 0x10, 0, 0, 0, 0x28], LESEN = 0x11, SCHREIBEN = 0x12;
/** Adresse, Anzahl Bytes, Nullpunkt, Schreibadresse (falls abweichend) */
const R = {
  modus: [0x01000200, 1], klang: [0x01000207, 3], klang2: [0x0100020d, 3], laut: [0x01000213, 1], ambience: [0x0100021a, 1], brilliance: [0x0100021c, 1, 64], anschlag: [0x0100021d, 1],
  transponieren: [0x01000101, 1, 64, 0x01000307], metro: [0x0100010f, 1], tempo: [0x01000108, 2, 0, 0x01000309], takt: [0x0100021f, 1], metroLaut: [0x01000221, 1],
};
const FERN = 0x01000306, MELDEN = 0x01000300, METRO_UM = 0x01000509;
/** Die 15 Klänge des FP-10: [Gruppe, Nummer, Name] */
export const FP10 = [[0, 0, 'Grand Piano 1'], [0, 1, 'Grand Piano 2'], [0, 2, 'Grand Piano 3'], [0, 3, 'Grand Piano 4'], [1, 0, 'E-Piano 1'], [1, 1, 'E-Piano 2'], [0, 5, 'Cembalo 1'], [0, 6, 'Cembalo 2'], [1, 4, 'Vibraphon'], [2, 3, 'Jazzorgel'], [2, 5, 'Kirchenorgel'], [2, 0, 'Strings 1'], [2, 1, 'Strings 2'], [2, 12, 'Synth Pad'], [2, 9, 'Jazz Scat']];
export const klangNr = (g, n) => g * 16384 + n;
export const ANSCHLAG = ['Fest', 'Sehr leicht', 'Leicht', 'Mittel', 'Schwer', 'Sehr schwer'], TAKTE = ['ohne', '2/4', '3/4', '4/4', '5/4', '6/4'];

const bytes = a => [(a >>> 24) & 127, (a >> 16) & 127, (a >> 8) & 127, a & 127];
const summe = d => (128 - d.reduce((a, b) => a + b, 0) % 128) & 127;
/** Adressen zählen in 7-Bit-Stellen */
const flach = a => bytes(a).reduce((s, b) => s * 128 + b, 0);
export function nachricht(befehl, adresse, daten) { const k = [...bytes(adresse), ...daten]; return [...KOPF, befehl, ...k, summe(k), 0xf7]; }

export class Roland {
  constructor() { this.aus = null; this.werte = {}; this.da = false; this.wechsel = null; this.schlange = []; }
  /** Alle Ausgänge fragen, ob dahinter ein Roland-Klavier steckt */
  suche(ausgaenge) { if (this.aus && !ausgaenge.includes(this.aus)) this.trenne(); if (this.da) return; this.kandidaten = ausgaenge; for (const o of ausgaenge) for (const id of [0x10, 0x7f]) try { o.send([0xf0, 0x7e, id, 6, 1, 0xf7]); } catch { } }
  trenne() { this.da = false; this.aus = null; this.werte = {}; this.schlange = []; this.wechsel?.('getrennt'); }
  /** Eingehende SysEx-Nachricht. name: Name des Eingangs */
  empfange(d, name = '') {
    if (d[1] === 0x7e && d[3] === 6 && d[4] === 2 && d[5] === 0x41) { if (this.da) return; const o = this.kandidaten?.find(x => x.name === name) || this.kandidaten?.find(x => /roland|fp-?\d/i.test(x.name || '')) || this.kandidaten?.[0]; if (o) this.verbinde(o, name); return; }
    if (d.length < 14 || KOPF.some((b, i) => d[i] !== b) || d[7] !== SCHREIBEN) return; const k = [...d.slice(8, -2)]; if (summe(k) !== d[d.length - 2]) return;
    const start = flach(((d[8] << 24) | (d[9] << 16) | (d[10] << 8) | d[11]) >>> 0), n = k.slice(4), neu = [];
    for (const [w, [a, l, null0 = 0]] of Object.entries(R)) { const p = flach(a) - start; if (p < 0 || p + l > n.length) continue; let v = 0; for (let i = 0; i < l; i++) v = v * 128 + n[p + i]; this.werte[w] = v - null0; neu.push(w); }
    if (neu.length) { this.antwort = true; this.wechsel?.('wert', neu); }
  }
  verbinde(o, name) { this.aus = o; this.name = name || o.name || 'Roland-Klavier'; this.da = true; this.antwort = false; this.roh(FERN, [1]); this.roh(MELDEN, [0, 1]); this.liesAlles(); this.wechsel?.('verbunden'); }
  liesAlles() { for (const w in R) this.lies(w); }
  lies(w) { const [a, l] = R[w]; this.sende(nachricht(LESEN, a, [0, 0, 0, l])); }
  roh(a, d) { this.sende(nachricht(SCHREIBEN, a, d)); }
  /** Nachrichten mit kleinem Abstand senden, sonst verschluckt das Klavier welche */
  sende(m) { this.schlange.push(m); if (!this.laeuft) { this.laeuft = true; this.weiter(); } }
  weiter() { const m = this.schlange.shift(); if (!m || !this.aus) { this.laeuft = false; return; } try { this.aus.send(m); } catch { } setTimeout(() => this.weiter(), 18); }
  setze(w, v) {
    if (!this.da) return; const [a, l, null0 = 0, sch] = R[w]; this.werte[w] = v; const x = Math.round(v + null0), d = []; for (let i = l - 1; i >= 0; i--) d.push(Math.floor(x / 128 ** i) & 127);
    // Beim Schieben nur den neuesten Wert schicken
    const ziel = bytes(sch || a).join(); this.schlange = this.schlange.filter(m => m[7] !== SCHREIBEN || m.slice(8, 12).join() !== ziel); this.roh(sch || a, d);
  }
  metronom() { this.werte.metro = this.werte.metro ? 0 : 1; this.roh(METRO_UM, [0]); setTimeout(() => this.lies('metro'), 250); }
}
