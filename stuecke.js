// Symphonia – eingebaute, gemeinfreie Stücke
import { WERKE } from './werke.js';
// Schreibweise: Ton:Schläge, Akkord mit +, Pause r, | trennt Takte. Ohne Angabe gilt ein Schlag.
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function noteNr(s) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(s);
  if (!m) throw new Error('Unbekannter Ton ' + s);
  return N[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1);
}
export function lese(text) {
  let t = 0; const noten = [], takte = [];
  for (const takt of text.split('|')) {
    const start = t;
    for (const tok of takt.trim().split(/\s+/)) {
      if (!tok) continue;
      const [was, d] = tok.split(':'); const dauer = d ? +d : 1;
      if (was !== 'r') for (const x of was.split('+')) noten.push({ m: noteNr(x), t, d: dauer });
      t += dauer;
    }
    takte.push(+(t - start).toFixed(4));
  }
  return { noten, laenge: t, takte };
}

const arp = (b, a, c) => `${b} ${a} ${c}`;
const w = { C: arp('C3', 'E3', 'G3'), G: arp('B2', 'D3', 'G3'), F: arp('F2', 'C3', 'F3') };

const bachTakte = ('C4 E4 G4 C5 E5|C4 D4 A4 D5 F5|B3 D4 G4 D5 F5|C4 E4 G4 C5 E5|C4 E4 A4 E5 A5|C4 D4 F#4 A4 D5|B3 D4 G4 D5 G5|B3 C4 E4 G4 C5|' +
  'A3 C4 E4 G4 C5|D3 A3 D4 F#4 C5|G3 B3 D4 G4 B4|G3 Bb3 E4 G4 C#5|F3 A3 D4 A4 D5|F3 Ab3 D4 F4 B4|E3 G3 C4 G4 C5|E3 F3 A3 C4 F4|D3 F3 A3 C4 F4|' +
  'G2 D3 G3 B3 F4|C3 E3 G3 C4 E4|C3 G3 Bb3 C4 E4|F2 F3 A3 C4 E4|F#2 C3 A3 C4 Eb4|Ab2 F3 B3 C4 D4|G2 F3 G3 B3 D4|G2 E3 G3 C4 E4|G2 D3 G3 C4 F4|G2 D3 G3 B3 F4|' +
  'G2 Eb3 A3 C4 F#4|G2 E3 G3 C4 G4|G2 D3 G3 C4 F4|G2 D3 G3 B3 F4|C2 C3 G3 Bb3 E4').split('|').map(x => x.split(' '));
function bach() {
  const noten = []; let t = 0; const q = .25;
  const add = (n, a, d, h) => noten.push({ m: noteNr(n), t: a, d, h });
  for (const [a, b, c, d, e] of bachTakte) for (let k = 0; k < 2; k++, t += 2) {
    add(a, t, 2, 'L'); add(b, t + q, 1.75, 'L');
    [c, d, e, c, d, e].forEach((n, i) => add(n, t + .5 + i * q, q, 'R'));
  }
  add('C2', t, 4, 'L'); add('C3', t + q, 3.75, 'L');
  'F3 A3 C4 F4 C4 A3 C4 A3 F3 A3 F3 D3 F3 D3'.split(' ').forEach((n, i) => add(n, t + .5 + i * q, q, 'R')); t += 4;
  add('C2', t, 4, 'L'); add('B2', t + q, 3.75, 'L');
  'G4 B4 D5 F5 D5 B4 D5 B4 G4 B4 D4 F4 E4 D4'.split(' ').forEach((n, i) => add(n, t + .5 + i * q, q, 'R')); t += 4;
  add('C2', t, 4, 'L'); add('C3', t, 4, 'L'); for (const n of ['E4', 'G4', 'C5']) add(n, t, 4, 'R');
  return noten;
}

// Begleitmuster: zerlegte oder angeschlagene Dreiklänge
const L3 = { C: 'C3 E3 G3', G: 'B2 D3 G3', F: 'F2 C3 F3' };
const walzer = f => [...f].map(x => arp(...L3[x].split(' '))).join('|');
const A3 = { a: 'A2 E3 A3', G: 'G2 D3 G3', E: 'E2 B2 E3', F: 'F2 C3 F3', C: 'C3 G3 C4' }, h6 = f => f.split('|').map(t => [...t].map(x => A3[x].split(' ').map(n => n + ':.5').join(' ')).join(' ')).join('|');
const sech = t => t.split(' ').map(x => x + ':.25').join(' ');

const twA = 'C5 C5|G5 G5|A5 A5|G5:2|F5 F5|E5 E5|D5 D5|C5:2', twL = 'C3 C4|E4 C4|F4 C4|E4 C4|D4 B3|C4 A3|F3 G3|C3:2';
const jA = 'E4 E4 E4:2|E4 E4 E4:2|E4 G4 C4:1.5 D4:.5|E4:4|F4 F4 F4:1.5 F4:.5|F4 E4 E4 E4:.5 E4:.5', jC = 'C3+E3+G3:4', jF = 'C3+F3+A3:4', jG = 'B2+D3+G3:4';
const gr1 = 'C5 D5:.5 E5:.75 F5:.25 E5:.5|D5 B4:.5 G4:.75 A4:.25 B4:.5|C5 A4:.5 A4:.75 G#4:.25 A4:.5|', gr2 = 'C5:.75 B4:.25 A4:.5 G#4:.75 F#4:.25 G#4:.5|', gr3 = 'G5:1.5 G5:.75 F#5:.25 E5:.5|D5 B4:.5 G4:.75 A4:.25 B4:.5|';
const taA = 'C5:.75 C5:.25 C5 D5|E5:.75 E5:.25 E5:1.5 E5:.5|D5:.5 E5:.5 F5 B4|';

export const ROH = [
  { id: 'entchen', titel: 'Alle meine Entchen', von: 'Volkslied', stufe: 1, bpm: 108, schlag: 4,
    R: 'C4 D4 E4 F4|G4:2 G4:2|A4 A4 A4 A4|G4:4|A4 A4 A4 A4|G4:4|F4 F4 F4 F4|E4:2 E4:2|D4 D4 D4 D4|C4:4' },
  { id: 'jakob', titel: 'Bruder Jakob', von: 'Volkslied', stufe: 1, bpm: 112, schlag: 4,
    R: 'C4 D4 E4 C4|C4 D4 E4 C4|E4 F4 G4:2|E4 F4 G4:2|G4:.5 A4:.5 G4:.5 F4:.5 E4 C4|G4:.5 A4:.5 G4:.5 F4:.5 E4 C4|C4 G3 C4:2|C4 G3 C4:2' },
  { id: 'ode', titel: 'Ode an die Freude', von: 'Ludwig van Beethoven', stufe: 2, bpm: 112, schlag: 4,
    R: 'E4 E4 F4 G4|G4 F4 E4 D4|C4 C4 D4 E4|E4:1.5 D4:.5 D4:2|E4 E4 F4 G4|G4 F4 E4 D4|C4 C4 D4 E4|D4:1.5 C4:.5 C4:2|D4 D4 E4 C4|D4 E4:.5 F4:.5 E4 C4|D4 E4:.5 F4:.5 E4 D4|C4 D4 G3:2|E4 E4 F4 G4|G4 F4 E4 D4|C4 C4 D4 E4|D4:1.5 C4:.5 C4:2',
    L: 'C3+E3+G3:4|B2+D3+G3:4|C3+E3+G3:4|C3+G3:2 B2+G3:2|C3+E3+G3:4|B2+D3+G3:4|C3+E3+G3:4|B2+G3:2 C3+E3+G3:2|B2+G3:2 C3+G3:2|B2+G3:2 C3+G3:2|B2+G3:2 E3+G#3:2|A2 D3 G2:2|C3+E3+G3:4|B2+D3+G3:4|C3+E3+G3:4|B2+G3:2 C3+E3+G3:2' },
  { id: 'stille', titel: 'Stille Nacht', von: 'Franz Xaver Gruber', stufe: 2, bpm: 104, schlag: 3,
    R: 'G4:1.5 A4:.5 G4|E4:3|G4:1.5 A4:.5 G4|E4:3|D5:2 D5|B4:3|C5:2 C5|G4:3|A4:2 A4|C5:1.5 B4:.5 A4|G4:1.5 A4:.5 G4|E4:3|A4:2 A4|C5:1.5 B4:.5 A4|G4:1.5 A4:.5 G4|E4:3|D5:2 D5|F5:1.5 D5:.5 B4|C5:3|E5:3|C5 G4 E4|G4:1.5 F4:.5 D4|C4:3|r:3',
    L: [...'CCCCGGCCFFCCFFCCGGCCCG'].map(x => w[x]).join('|') + '|C3 E3 G3|C3+E3:3' },
  { id: 'twinkle', titel: 'Morgen kommt der Weihnachtsmann', zusatz: 'Thema aus KV 265, vereinfacht', von: 'Wolfgang Amadeus Mozart', stufe: 1, bpm: 100, schlag: 2, R: `${twA}|G5 G5|F5 F5|E5 E5|D5:2|G5 G5|F5 F5|E5 E5|D5:2|${twA}`, L: `${twL}|E4 C4|D4 G3|C4 G3|B3 G3|E4 C4|D4 G3|C4 G3|B3 G3|${twL}` },
  { id: 'tannenbaum', titel: 'O Tannenbaum', von: 'Volkslied', stufe: 2, bpm: 100, schlag: 3, auftakt: 1, R: `G4|${taA}D5 C5 r:.5 G5:.5|G5:.5 E5:.5 A5:1.5 G5:.5|G5:.5 F5:.5 F5:1.5 F5:.5|F5:.5 D5:.5 G5:1.5 F5:.5|F5:.5 E5:.5 E5 G4|${taA}D5 C5:2`, L: `r|${walzer('CCGCCGGCCCG')}|C3+E3+G3:3` },
  { id: 'wiegenlied', titel: 'Wiegenlied', zusatz: 'Guten Abend, gut’ Nacht', von: 'Johannes Brahms', stufe: 2, bpm: 72, schlag: 3, auftakt: 1, R: 'E4:.5 E4:.5|G4:1.5 E4:.5 E4|G4 r E4:.5 G4:.5|C5 B4:1.5 A4:.5|A4 G4 D4:.5 E4:.5|F4 D4 D4:.5 E4:.5|F4 r D4:.5 F4:.5|B4:.5 A4:.5 G4 B4|C5:2 C4:.5 C4:.5|C5:2 A4:.5 F4:.5|G4:2 E4:.5 C4:.5|F4 G4 A4|G4:2 C4:.5 C4:.5|C5:2 A4:.5 F4:.5|G4:2 E4:.5 C4:.5|F4 E4 D4|C4:3', L: `r|${walzer('CCCCGGGCFCGCFCG')}|C3+E3+G3:3` },
  { id: 'greensleeves', titel: 'Greensleeves', von: 'Volkslied aus England', stufe: 2, bpm: 84, schlag: 3, auftakt: .5, R: `A4:.5|${gr1}B4 G#4:.5 E4 A4:.5|${gr1.slice(0, -1).split('|').slice(0, 2).join('|')}|${gr2}A4:3|${gr3}C5 A4:.5 A4:.75 G#4:.25 A4:.5|B4 G#4:.5 E4:1.5|${gr3}${gr2}A4:3`, L: `r:.5|${h6('aa|GG|aF|EE|aa|GG|aE|aa|CC|GG|aF|EE|CC|GG|aE')}|A2+E3+A3:3` },
  { id: 'jingle', titel: 'Jingle Bells', zusatz: 'Strophe und Refrain', von: 'James Pierpont', stufe: 1, bpm: 176, schlag: 4, R: `G3 E4 D4 C4|G3:3 G3:.5 G3:.5|G3 E4 D4 C4|A3:4|A3 F4 E4 D4|B3:4|G4 G4 F4 D4|E4:4|G3 E4 D4 C4|G3:4|G3 E4 D4 C4|A3:3 A3|A3 F4 E4 D4|G4 G4 G4 G4|A4 G4 F4 D4|C4:2 G4:2|${jA}|E4 D4 D4 E4|D4:2 G4:2|${jA}|G4 G4 F4 D4|C4:4`, L: [...[1, 1, 1, 2, 2, 3, 3, 1, 1, 1, 1, 2, 2, 3, 3, 1].map(x => ['', 'C3+E3:4', 'F2+C3:4', 'G2+D3:4'][x]), jC, jC, jC, jC, jF, jC, 'D3+F#3+A3:4', jG, jC, jC, jC, jC, jF, jC, jG, jC].join('|') },
  // Vollständige Stücke aus werke.js. ped: so viele Schläge hält das Pedal
  { id: 'menuett', titel: 'Menuett in G', zusatz: 'vollständig', von: 'Christian Petzold', stufe: 3, bpm: 116 },
  { id: 'gymno', titel: 'Gymnopédie Nr. 1', zusatz: 'vollständig', von: 'Erik Satie', stufe: 3, bpm: 66, ped: 3 },
  { id: 'schwanensee', titel: 'Schwanensee', zusatz: 'Szene, Klavierfassung', von: 'Pjotr Tschaikowski', stufe: 3, bpm: 84 },
  { id: 'morgen', titel: 'Morgenstimmung', zusatz: 'gekürzte Klavierfassung mit Schluss', von: 'Edvard Grieg', stufe: 3, bpm: 80 },
  { id: 'elise', titel: 'Für Elise', zusatz: 'vollständig', von: 'Ludwig van Beethoven', stufe: 4, bpm: 70 },
  { id: 'kanon', titel: 'Kanon in D', zusatz: 'Klavierfassung', von: 'Johann Pachelbel', stufe: 4, bpm: 100 },
  { id: 'mondschein', titel: 'Mondscheinsonate', zusatz: '1. Satz vollständig', von: 'Ludwig van Beethoven', stufe: 4, bpm: 46, ped: 2, leise: true },
  { id: 'turca', titel: 'Türkischer Marsch', zusatz: 'vollständig, KV 331', von: 'Wolfgang Amadeus Mozart', stufe: 4, bpm: 120 },
  { id: 'kv545', titel: 'Sonata facile', zusatz: '1. Satz vollständig, KV 545', von: 'Wolfgang Amadeus Mozart', stufe: 4, bpm: 132 },
  { id: 'sinfonie40', titel: 'Sinfonie Nr. 40', zusatz: '1. Satz, für Klavier vereinfacht', von: 'Wolfgang Amadeus Mozart', stufe: 4, bpm: 208 },
  { id: 'variationen', titel: 'Zwölf Variationen', zusatz: '„Ah! vous dirai-je, Maman“, KV 265', von: 'Wolfgang Amadeus Mozart', stufe: 4, bpm: 104, tempi: [[530, 52], [578, 126]] },
  { id: 'bach', titel: 'Präludium C-Dur', zusatz: 'BWV 846', von: 'Johann Sebastian Bach', stufe: 4, bpm: 66, schlag: 4, bau: bach },
];

/** Vollständiges Stück aus den Notendaten */
function ausWerk(r) {
  const w = WERKE[r.id], U = 48, tp = [[0, r.bpm], ...(r.tempi || [])]; let s0 = 0; for (let i = 0; i < tp.length; i++) { if (i) s0 += (tp[i][0] - tp[i - 1][0]) * 60 / tp[i - 1][1]; tp[i][2] = s0; }
  const sek = u => { const q = u / U; let i = tp.length - 1; while (i && tp[i][0] > q) i--; return tp[i][2] + (q - tp[i][0]) * 60 / tp[i][1]; };
  const noten = [], takte = [0]; let t = 0; for (let i = 0; i < w.n.length; i += 3) { t += w.n[i]; const d = Math.abs(w.n[i + 2]), h = w.n[i + 2] > 0 ? 'R' : 'L', n = { m: w.n[i + 1], t: sek(t), d: (sek(t + d) - sek(t)) * .96, v: r.leise ? (h === 'R' ? 62 : 56) : h === 'R' ? 86 : 62, h }; if (r.ped) { const p = r.ped * U, e = (Math.floor((t + 2) / p) + 1) * p; if (e > t + d) n.kl = sek(e + 4) - n.t; } noten.push(n); }
  let k = 0; for (let i = 0; i < w.t.length; i += 2) for (let j = 0; j < w.t[i + 1]; j++) takte.push(sek(k += w.t[i])); if (r.leise) for (const n of noten) if (n.h === 'R' && !noten.some(x => x.h === 'R' && x.m > n.m && Math.abs(x.t - n.t) < .01) && n.d > .6) n.v = 88;
  return { noten, takte };
}
export function baue(r) {
  const s = 60 / r.bpm; let noten;
  if (WERKE[r.id]) { const w = ausWerk(r); return { id: r.id, titel: r.titel, zusatz: r.zusatz, von: r.von, stufe: r.stufe, bpm: r.bpm, ...w, dauer: Math.max(...w.noten.map(n => n.t + n.d)), fest: true }; }
  if (r.bau) noten = r.bau();
  else {
    noten = lese(r.R).noten.map(n => ({ ...n, h: 'R' }));
    if (r.L) noten.push(...lese(r.L).noten.map(n => ({ ...n, h: 'L' })));
  }
  noten = noten.map(n => ({ m: n.m, t: n.t * s, d: n.d * s * .96, v: n.v || (n.h === 'R' ? 88 : 62), h: n.h })).sort((a, b) => a.t - b.t || a.m - b.m);
  const ende = Math.max(...noten.map(n => n.t + n.d)), takte = [];
  for (let t = (r.auftakt || 0); t * s < ende; t += r.schlag) takte.push(t * s);
  return { id: r.id, titel: r.titel, zusatz: r.zusatz, von: r.von, stufe: r.stufe, bpm: r.bpm, noten, takte, dauer: ende, fest: true };
}
export const STUECKE = ROH.map(baue).sort((a, b) => a.stufe - b.stufe);
