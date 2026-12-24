// Symphonia – MIDI-Dateien lesen und schreiben, Hände zuordnen
const TROMMEL = 9;

export function leseMidi(buf) {
  const b = new Uint8Array(buf); let p = 0;
  const u16 = () => (b[p++] << 8) | b[p++], u32 = () => ((b[p++] << 24) | (b[p++] << 16) | (b[p++] << 8) | b[p++]) >>> 0;
  const vl = () => { let v = 0, c; do { c = b[p++]; v = (v << 7) | (c & 127); } while (c & 128); return v; };
  const id = () => String.fromCharCode(b[p++], b[p++], b[p++], b[p++]);
  // RIFF-Hülle (.rmi) überspringen
  if (id() === 'RIFF') { while (p < b.length - 4 && !(b[p] === 77 && b[p + 1] === 84 && b[p + 2] === 104 && b[p + 3] === 100)) p++; } else p = 0;
  if (id() !== 'MThd') throw new Error('Das ist keine MIDI-Datei.');
  const hl = u32(), hs = p; u16(); const anz = u16(), div = u16(); p = hs + hl;
  const tempo = [{ k: 0, us: 500000 }], spuren = []; let taktart = null;
  for (let i = 0; i < anz && p < b.length - 8; i++) {
    const typ = id(), len = u32(), ende = Math.min(b.length, p + len);
    if (typ !== 'MTrk') { p = ende; i--; continue; }
    let k = 0, lauf = 0, name = ''; const kan = {};
    const ch = c => kan[c] || (kan[c] = { c, prog: 0, noten: [], offen: {}, pedal: [] });
    while (p < ende) {
      k += vl(); let s = b[p];
      if (s & 128) { p++; if (s < 0xf0) lauf = s; } else s = lauf;
      if (s === 0xff) {
        const t = b[p++], l = vl(), q = p; p += l;
        if (t === 0x51) tempo.push({ k, us: (b[q] << 16) | (b[q + 1] << 8) | b[q + 2] });
        else if (t === 3 && !name) name = new TextDecoder().decode(b.slice(q, q + l)).replace(/\0/g, '').trim();
        else if (t === 0x58 && !taktart) taktart = b[q] * 4 / 2 ** b[q + 1];
      } else if (s === 0xf0 || s === 0xf7) { const l = vl(); p += l; }
      else if (s >= 0x80) {
        const art = s >> 4, c = ch(s & 15), a = b[p++], v = art === 12 || art === 13 ? 0 : b[p++];
        if (art === 9 && v) { zu(c, a, k); c.offen[a] = { m: a, k, v }; }
        else if (art === 8 || art === 9) zu(c, a, k);
        else if (art === 12) { if (!c.noten.length) c.prog = a; }
        else if (art === 11 && a === 64) c.pedal.push({ k, an: v >= 64 });
      } else break;
    }
    for (const c of Object.values(kan)) {
      for (const m in c.offen) zu(c, m, k);
      if (c.noten.length) spuren.push({ name, prog: c.prog, trommel: c.c === TROMMEL, noten: c.noten, pedal: c.pedal });
    }
    p = ende;
  }
  function zu(c, m, k) { const o = c.offen[m]; if (o) { if (k > o.k) c.noten.push({ m: +m, k: o.k, e: k, v: o.v }); delete c.offen[m]; } }
  // Ticks in Sekunden
  let zeit;
  if (div & 0x8000) { const tps = (256 - (div >> 8)) * (div & 255); zeit = k => k / tps; }
  else {
    tempo.sort((a, c) => a.k - c.k); let s = 0;
    for (let i = 0; i < tempo.length; i++) { if (i) s += (tempo[i].k - tempo[i - 1].k) * tempo[i - 1].us / 1e6 / div; tempo[i].s = s; }
    zeit = k => { let i = tempo.length - 1; while (i && tempo[i].k > k) i--; return tempo[i].s + (k - tempo[i].k) * tempo[i].us / 1e6 / div; };
  }
  let letzter = 0;
  for (const sp of spuren) {
    sp.noten = sp.noten.map(n => ({ m: n.m, t: zeit(n.k), d: zeit(n.e) - zeit(n.k), v: n.v, e: n.e })).sort((a, c) => a.t - c.t);
    // Haltepedal: der Klang dauert länger als der Tastendruck
    for (const n of sp.noten) {
      letzter = Math.max(letzter, n.e); let an = false, los = null;
      for (const q of sp.pedal) { if (q.k <= n.e) an = q.an; else if (an && !q.an) { los = q.k; break; } }
      if (an && los) n.kl = Math.min(8, zeit(los) - n.t); delete n.e;
    }
    delete sp.pedal;
  }
  const takte = []; if (!(div & 0x8000)) for (let k = 0, w = (taktart || 4) * div; k < letzter && w > 0; k += w) takte.push(zeit(k));
  if (!spuren.length) throw new Error('In dieser Datei sind keine Töne.');
  return { spuren, takte, bpm: Math.round(6e7 / (tempo.find(x => x.us && x.k === 0 && x !== tempo[0]) || tempo[tempo.length > 1 ? 1 : 0]).us) };
}

const mittel = n => n.reduce((s, x) => s + x.m, 0) / n.length;
/** Vorschlag je Spur: 'R', 'L', 'T' (automatisch teilen) oder '-' (weglassen) */
export function schlageVor(spuren) {
  const wahl = spuren.map(() => '-'); let k = spuren.map((s, i) => ({ s, i })).filter(x => !x.s.trommel);
  const klav = k.filter(x => x.s.prog < 8); if (klav.length) k = klav;
  const r = /right|recht|\brh\b/i, l = /left|link|\blh\b/i;
  if (k.length === 1) wahl[k[0].i] = r.test(k[0].s.name) ? 'R' : l.test(k[0].s.name) ? 'L' : 'T';
  else if (k.length === 2) {
    let [a, b] = k; const tausch = l.test(a.s.name) || r.test(b.s.name) || (!r.test(a.s.name) && !l.test(b.s.name) && mittel(b.s.noten) > mittel(a.s.noten));
    if (tausch) [a, b] = [b, a]; wahl[a.i] = 'R'; wahl[b.i] = 'L';
  } else k.forEach(x => wahl[x.i] = 'T');
  return wahl;
}

/** Hände nach Tonhöhe trennen: größte Lücke in der Nähe des bisherigen Trennpunkts */
export function teile(noten, fest) {
  if (fest) { for (const n of noten) n.h = n.m >= fest ? 'R' : 'L'; return noten; }
  noten.sort((a, b) => a.t - b.t || a.m - b.m); let grenze = 60;
  for (let i = 0; i < noten.length;) {
    const t = noten[i].t; const f = [];
    for (let j = i; j < noten.length && noten[j].t < t + 1; j++) f.push(noten[j].m);
    for (let j = i - 1; j >= 0 && j > i - 24; j--) if (noten[j].t + noten[j].d > t) f.push(noten[j].m);
    f.sort((a, b) => a - b); let best = -1e9, g = grenze;
    for (let q = 1; q < f.length; q++) { const l = f[q] - f[q - 1], mi = (f[q] + f[q - 1]) / 2; const w = l - Math.abs(mi - grenze) * .55 - Math.abs(mi - 59) * .25; if (l > 2 && w > best) { best = w; g = mi; } }
    grenze += (Math.max(48, Math.min(70, g)) - grenze) * .5;
    for (; i < noten.length && noten[i].t < t + .04; i++) noten[i].h = noten[i].m >= grenze ? 'R' : 'L';
  }
  return noten;
}

export function ausSpuren(midi, wahl, titel, trenn) {
  let noten = []; const t = [];
  midi.spuren.forEach((s, i) => { for (const n of s.noten) if (wahl[i] === 'R' || wahl[i] === 'L') noten.push({ ...n, h: wahl[i] }); else if (wahl[i] === 'T') t.push({ ...n }); });
  noten.push(...teile(t, trenn)); noten = noten.filter(n => n.m >= 21 && n.m <= 108).sort((a, b) => a.t - b.t || a.m - b.m);
  // Doppelte Töne zur selben Zeit entfernen, überlappende gleiche Taste kürzen
  const letzte = {}, aus = [];
  for (const n of noten) { const l = letzte[n.m]; if (l && n.t - l.t < .02) { l.d = Math.max(l.d, n.d); continue; } if (l && l.t + l.d > n.t - .01) l.d = Math.max(.03, n.t - l.t - .02); n.d = Math.max(.04, n.d); letzte[n.m] = n; aus.push(n); }
  if (!aus.length) throw new Error('Es ist keine Spur ausgewählt.');
  // lange Stille am Anfang kürzen
  const v = Math.max(0, aus[0].t - .5), takte = midi.takte.map(x => x - v).filter(x => x >= 0);
  for (const n of aus) { n.t -= v; }
  return { titel, von: 'Eigenes Stück', bpm: midi.bpm, noten: aus, takte, dauer: Math.max(...aus.map(n => n.t + n.d)) };
}

export function schreibeMidi(stueck) {
  const PPQ = 480, bpm = stueck.bpm || 120, tk = s => Math.round(s * bpm / 60 * PPQ);
  const vl = v => { const a = [v & 127]; while (v >>= 7) a.unshift((v & 127) | 128); return a; };
  const u32 = v => [v >>> 24, (v >> 16) & 255, (v >> 8) & 255, v & 255], txt = s => [...new TextEncoder().encode(s)];
  const spur = d => [...txt('MTrk'), ...u32(d.length + 4), ...d, 0, 255, 47, 0], name = s => [0, 255, 3, ...vl(txt(s).length), ...txt(s)];
  const us = Math.round(6e7 / bpm), aus = [spur([...name(stueck.titel), 0, 255, 0x51, 3, us >> 16, (us >> 8) & 255, us & 255])];
  [['R', 'Rechte Hand', 0], ['L', 'Linke Hand', 1]].forEach(([h, n, c]) => {
    const ev = []; for (const x of stueck.noten) if (x.h === h) { const a = tk(x.t); ev.push([a, 1, 0x90 | c, x.m, x.v || 80], [Math.max(a + 1, tk(x.t + x.d)), 0, 0x80 | c, x.m, 0]); }
    if (!ev.length) return; ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const d = [...name(n), 0, 0xc0 | c, 0]; let k = 0; for (const e of ev) { for (const y of vl(e[0] - k)) d.push(y); d.push(e[2], e[3], e[4]); k = e[0]; } aus.push(spur(d));
  });
  return new Uint8Array([...txt('MThd'), 0, 0, 0, 6, 0, 1, 0, aus.length, PPQ >> 8, PPQ & 255, ...aus.flat()]);
}
