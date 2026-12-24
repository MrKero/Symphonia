// Symphonia – Übungen: Töne, Intervalle, Akkorde hören und Noten lesen
import { name, istSchwarz } from './bild.js';
import { einzeln } from './noten.js';

export const UEBUNGEN = [
  { id: 'ton', titel: 'Töne erraten', text: 'Du hörst einen Ton und suchst die passende Taste.', stufen: ['Nur weiße Tasten', 'Alle Tasten von C bis H', 'Zwei Oktaven'] },
  { id: 'intervall', titel: 'Intervalle hören', text: 'Wie weit liegen zwei Töne auseinander?', stufen: ['Leicht', 'Mittel', 'Alle'] },
  { id: 'akkord', titel: 'Akkorde hören', text: 'Klingt es nach Dur, Moll oder etwas anderem?', stufen: ['Dur und Moll', 'Vier Arten', 'Sechs Arten'] },
  { id: 'lesen', titel: 'Noten lesen', text: 'Sieh die Note und drück die passende Taste.', stufen: ['Violinschlüssel leicht', 'Violinschlüssel', 'Mit Bassschlüssel'] },
];
const INT = ['Gleicher Ton', 'Kleine Sekunde', 'Große Sekunde', 'Kleine Terz', 'Große Terz', 'Quarte', 'Tritonus', 'Quinte', 'Kleine Sexte', 'Große Sexte', 'Kleine Septime', 'Große Septime', 'Oktave'];
const INTST = [[4, 7, 12], [2, 3, 4, 5, 7, 12], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]];
const AK = [['Dur', [0, 4, 7]], ['Moll', [0, 3, 7]], ['Vermindert', [0, 3, 6]], ['Übermäßig', [0, 4, 8]], ['Septakkord', [0, 4, 7, 10]], ['Moll 7', [0, 3, 7, 10]]], AKST = [2, 4, 6];
const LEISE = '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>', ZURUECK = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>';

/** hoch: { klang, mikro, E, lerne(m, gut), ende(u, stufe, gut, n), zu() } */
export class Quiz {
  constructor(el, hoch) { this.el = el; this.h = hoch; this.uhren = []; }
  spaeter(f, ms) { this.uhren.push(setTimeout(f, ms)); }
  async start(u, stufe) {
    this.u = u; this.stufe = stufe; this.nr = 0; this.log = []; this.schwach = []; this.offen = false; const mitTasten = u.id === 'ton' || u.id === 'lesen';
    this.el.innerHTML = `<div class="kopf leiste"><button class="glas rund" data-q="zu" aria-label="Zurück">${ZURUECK}</button><div class="glas titel"><b>${u.titel}</b><small>${u.stufen[stufe]}</small></div></div>
    <div class="mitte"><div class="punktreihe" id="qP"></div>${u.id === 'lesen' ? '<canvas id="qNote" role="img" aria-label="Gesuchte Note"></canvas>' : `<button class="glas hoer" data-q="hoer" aria-label="Noch einmal hören">${LEISE}</button>`}${u.id === 'ton' ? '<button class="knopf" data-q="c">C zum Vergleich</button>' : ''}<p class="gross" id="qF" role="status"></p><p id="qH"></p></div>
    <div class="antwort">${mitTasten ? '<div class="klaviatur" id="qK"></div>' : '<div class="felder" id="qK"></div>'}</div>`;
    const K = this.el.querySelector('#qK'); if (mitTasten) this.tasten(K); else K.innerHTML = this.wahl().map(([v, t]) => `<button class="knopf" data-a="${v}">${t}</button>`).join('');
    const wahl = e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) this.antwort(+b.dataset.a, true); }; K.addEventListener('touchstart', e => { if (mitTasten) e.preventDefault(); }, { passive: false }); K[mitTasten ? 'onpointerdown' : 'onclick'] = wahl; if (mitTasten) K.onclick = e => { if (e.detail === 0) wahl(e); }; this.el.onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; if (b.dataset.q === 'zu') this.h.zu(); else if (b.dataset.q === 'hoer') this.spiel(); else if (b.dataset.q === 'c') this.h.klang.wecken().then(() => { this.h.klang.stille(); this.h.klang.an(60, 80, this.h.klang.ctx.currentTime + .05, 1.1); this.h.mikro.pause(1.6); }); }; this.neu();
  }
  tasten(K) { const n = this.h.E.namen, w = [0, 2, 4, 5, 7, 9, 11], er = this.moegliche(); K.innerHTML = w.map(p => `<button data-a="${p}" class="${er.has(p) ? '' : 'aus'}">${this.u.id === 'lesen' && this.nr > 0 ? '' : name(60 + p, n)}</button>`).join('') + [[1, 1], [3, 2], [6, 4], [8, 5], [10, 6]].map(([p, i]) => `<button class="s ${er.has(p) ? '' : 'aus'}" data-a="${p}" style="left:${i / 7 * 100 - 4.2}%">${name(60 + p, n)}</button>`).join(''); }
  moegliche() { return new Set(this.vorrat().map(m => m % 12)); }
  vorrat() {
    const r = (a, b, w) => { const o = []; for (let m = a; m <= b; m++) if (!w || !istSchwarz(m)) o.push(m); return o; };
    if (this.u.id === 'ton') return [r(60, 71, true), r(60, 71), r(53, 76)][this.stufe]; return [r(60, 72, true), r(57, 84, true), [...r(41, 60, true), ...r(60, 81, true)]][this.stufe];
  }
  wahl() { return this.u.id === 'intervall' ? INTST[this.stufe].map(i => [i, INT[i]]) : AK.slice(0, AKST[this.stufe]).map((a, i) => [i, a[0]]); }
  zieh(l) { let x; const l2 = this.schwach.length && Math.random() < .35 ? this.schwach : l; do x = l2[Math.floor(Math.random() * l2.length)]; while (x === this.alt && l.length > 1 && l2 === l); return this.alt = x; }
  neu() {
    this.fehl = 0; this.offen = true; this.uhren.forEach(clearTimeout); this.uhren = []; const q = s => this.el.querySelector(s); this.el.querySelectorAll('.gut-f,.schlecht-f').forEach(b => b.classList.remove('gut-f', 'schlecht-f')); this.el.querySelectorAll('[data-a]').forEach(b => b.disabled = false); q('#qH').textContent = ''; q('#qH').className = '';
    q('#qP').innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${this.log[i] === undefined ? (i === this.nr ? 'j' : '') : this.log[i] ? 'g' : 'f'}"></i>`).join('');
    if (this.u.id === 'ton') { this.a = this.zieh(this.vorrat()); q('#qF').textContent = 'Welcher Ton war das?'; }
    else if (this.u.id === 'lesen') { this.a = this.zieh(this.vorrat()); q('#qF').textContent = 'Wie heißt diese Note?'; this.bass = this.a < 60 && this.stufe === 2 || (this.a === 60 && this.stufe === 2 && Math.random() < .5); this.zeichne(); }
    else if (this.u.id === 'intervall') { this.a = this.zieh(INTST[this.stufe]); this.g = 55 + Math.floor(Math.random() * 12); q('#qF').textContent = 'Welcher Abstand ist das?'; }
    else { this.a = this.zieh(this.wahl().map(x => x[0])); this.g = 53 + Math.floor(Math.random() * 10); q('#qF').textContent = 'Welcher Akkord ist das?'; }
    if (this.u.id !== 'lesen') this.spaeter(() => this.spiel(), this.nr ? 250 : 450);
  }
  zeichne() { if (this.u?.id === 'lesen' && this.el.querySelector('#qNote')) einzeln(this.el.querySelector('#qNote'), this.a, this.bass); }
  async spiel() {
    const { klang, mikro } = this.h; await klang.wecken(); klang.stille(); const t = klang.ctx.currentTime + .06, an = (m, w, d) => klang.an(m, 82, t + w, d); let l = 1.6;
    if (this.u.id === 'ton') { an(this.a, 0, 1.4); l = 1.6; } else if (this.u.id === 'intervall') { an(this.g, 0, .6); an(this.g + this.a, .65, .6); an(this.g, 1.4, 1.2); an(this.g + this.a, 1.4, 1.2); l = 2.7; } else { AK[this.a][1].forEach((x, i) => { an(this.g + x, 0, 1.3); an(this.g + x, 1.5 + i * .22, .9); }); l = 3; } mikro.pause(l + .4);
  }
  /** m: Tonklasse oder Auswahl */
  antwort(v, tipp) {
    if (!this.offen) return; const mitTasten = this.u.id === 'ton' || this.u.id === 'lesen', soll = mitTasten ? this.a % 12 : this.a, gut = v === soll, b = this.el.querySelector(`[data-a="${v}"]`), H = this.el.querySelector('#qH'), { klang } = this.h;
    if (tipp && mitTasten) klang.wecken().then(() => klang.an(this.a - this.a % 12 + v, 78, 0, .5));
    const heisst = mitTasten ? name(60 + soll, this.h.E.namen) : this.u.id === 'intervall' ? INT[soll] : AK[soll][0];
    if (gut) { b?.classList.add('gut-f'); H.className = 'gut'; H.textContent = `Richtig, ${heisst}.`; } else { b?.classList.add('schlecht-f'); this.fehl++; if (this.fehl === 1) { this.schwach.push(this.a); if (mitTasten) { const d = soll - v; H.textContent = this.u.id === 'ton' ? `Das war ${name(60 + v, this.h.E.namen)}. Der gesuchte Ton ist ${d > 0 ? 'höher' : 'tiefer'}.` : `Das war ${name(60 + v, this.h.E.namen)}. Zähl noch einmal nach.`; } else H.textContent = 'Noch nicht. Hör noch einmal hin.'; H.className = 'schlecht'; return; } H.className = 'schlecht'; H.textContent = `Gesucht war ${heisst}.`; this.el.querySelector(`[data-a="${soll}"]`)?.classList.add('gut-f'); }
    this.offen = false; this.log.push(this.fehl === 0); if (mitTasten) this.h.lerne(this.a, this.fehl === 0); if (gut && this.fehl === 0) this.schwach = this.schwach.filter(x => x !== this.a); this.nr++;
    this.spaeter(() => { if (this.nr >= 10) this.h.ende(this.u, this.stufe, this.log.filter(Boolean).length, 10); else this.neu(); }, gut ? 850 : 1900);
  }
  gehoert(m) { if (this.u.id === 'ton' || this.u.id === 'lesen') this.antwort(m % 12, false); }
  stop() { this.uhren.forEach(clearTimeout); this.offen = false; this.el.innerHTML = ''; this.u = null; }
}
