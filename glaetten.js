// Symphonia – Aufnahmen glätten: gleiche Längen, sauberer Takt, Akkorde zusammenziehen, Ausrutscher entfernen
const mitte = l => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
/** Töne, die fast gleichzeitig beginnen, gehören zusammen */
function gruppen(n, abst = .055) { const g = []; for (const x of n) { const l = g[g.length - 1]; if (l && x.t - l.t < abst) l.n.push(x); else g.push({ t: x.t, n: [x] }); } return g; }
/** Kleinste gemeinsame Zeiteinheit der Abstände. Liefert { u, sicher } mit sicher von 0 bis 1. */
export function schaetze(abst) {
  const a = abst.filter(x => x > .07 && x < 3); if (a.length < 3) return { u: mitte(a) || .5, sicher: 0 }; const l = [];
  const kurz = [...a].sort((x, y) => x - y)[Math.floor(a.length * .04)];
  for (let u = .1; u <= 1; u += .002) { let c = 0, s = 0, w = 0; for (const x of a) { const k = 1 / Math.max(1, x / u) ** .5, p = 2 * Math.PI * x / u; c += Math.cos(p) * k; s += k; } if (kurz < u * .62) w = .6; l.push([u, c / s - w]); }
  const top = Math.max(...l.map(x => x[1])), gut = l.filter(x => x[1] > top - .07); let best = gut[gut.length - 1]; for (const x of gut) if (Math.abs(x[0] - best[0]) < best[0] * .12 && x[1] > best[1]) best = x;
  // Feinabgleich über alle Abstände
  let z = 0, n = 0; for (const x of a) { const k = Math.max(1, Math.round(x / best[0])); z += x; n += k; } return { u: z / n, sicher: Math.max(0, best[1]) };
}
/** o: { laenge: 'original' | 'gleich' | 'werte' | 'naechste', dauer, takt: 'aus' | 'leicht' | 'genau', akkorde, laut, putzen } */
export function glaette(noten, o) {
  let n = noten.map(x => ({ ...x })).sort((a, b) => a.t - b.t || a.m - b.m); for (const x of n) delete x.kl;
  if (o.putzen) { const typ = mitte(n.map(x => x.d)); n = n.filter(x => !(x.d < Math.min(.09, typ * .35) && n.some(y => y !== x && Math.abs(y.m - x.m) <= 2 && Math.abs(y.t - x.t) < .14 && y.d > x.d * 1.8))); }
  const g = gruppen(n), abst = g.slice(1).map((x, i) => x.t - g[i].t), r = schaetze(abst), rast = o.takt !== 'aus' || o.laenge === 'werte';
  let t = g[0]?.t || 0; g.forEach((x, i) => { if (i && o.takt !== 'aus') { const q = Math.max(1, Math.round(abst[i - 1] / r.u)) * r.u; t += o.takt === 'genau' ? q : (abst[i - 1] + q) / 2; } else if (i) t = x.t; x.neu = o.takt === 'aus' ? x.t : t; });
  const fest = o.dauer || mitte(n.map(x => x.d));
  g.forEach((x, i) => { const weiter = g[i + 1] ? g[i + 1].neu - x.neu : null; for (const y of x.n) {
    const alt = y.t; y.t = x.neu + (o.akkorde || o.takt === 'genau' ? 0 : alt - x.t);
    if (o.laenge === 'gleich') y.d = fest; else if (o.laenge === 'werte') y.d = Math.max(1, Math.round(y.d / r.u)) * r.u * .96; else if (o.laenge === 'naechste') y.d = weiter ? Math.min(4, weiter) * .98 : Math.max(y.d, r.u);
    if (o.laut) y.v = 82; } });
  // Dieselbe Taste darf sich nicht überlappen
  const l = {}; n = g.flatMap(x => x.n).sort((a, b) => a.t - b.t || a.m - b.m); for (const x of n) { const v = l[x.m]; if (v && v.t + v.d > x.t - .02) v.d = Math.max(.05, x.t - v.t - .03); l[x.m] = x; }
  let bpm = 60 / r.u; while (bpm > 150) bpm /= 2; while (bpm < 55) bpm *= 2; return { noten: n, bpm: rast && r.sicher >= .3 ? Math.round(bpm) : null, dauer: Math.max(...n.map(x => x.t + x.d)), einheit: r.u, sicher: r.sicher };
}
export const mittlereDauer = n => mitte(n.map(x => x.d));
