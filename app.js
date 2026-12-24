// Symphonia – Oberfläche: Bibliothek, Spieler, freies Spiel, Aufnahmen, Kalibrierung und Fortschritt
import { STUECKE } from './stuecke.js';
import { leseMidi, schreibeMidi, schlageVor, ausSpuren, teile as teileHaende } from './midi.js';
import { Klang, KLAENGE, klangName } from './klang.js';
import { Mikro, Midi } from './eingabe.js';
import { Kalibrierung, KAL_TASTEN } from './gehoer.js';
import { Bild, vorschau, name, FARBE, istSchwarz } from './bild.js';
import { band } from './noten.js';
import { FP10, ANSCHLAG, TAKTE, klangNr } from './roland.js';
import { glaette, mittlereDauer } from './glaetten.js';
import { Editor, MODI } from './editor.js';
import { Leiste } from './leiste.js';
import { Quiz, UEBUNGEN } from './ueben.js';
import { ZEICHEN, regler, haltemenue } from './regler.js';

const $ = s => document.querySelector(s), html = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const lade = (k, v) => { try { return JSON.parse(localStorage.getItem('symphonia-' + k)) ?? v; } catch { return v; } };
const merke = (k, v) => { try { localStorage.setItem('symphonia-' + k, JSON.stringify(v)); } catch { } };
const E = Object.assign({ namen: 'de', zeigNamen: true, klang: 'fluegel', laut: .9, voll: false, eingabe: 'display', begleitung: true, kopfhoerer: false, vorsagen: false, midiTon: false, notenband: false, steigern: true, zielMin: 10, klavier: '', gleiten: false, klavierTon: false, genau: 'normal', metronom: false, freiLage: {}, halten: { an: false, w: .5 }, hall: { an: false, w: .4 }, glanz: { an: false, w: .5 } }, lade('einstellungen', {}));
const REKORD = lade('rekorde', {}), TAGE = lade('tage', {}), LERN = lade('tasten', {}), GEHOER = lade('gehoer', {}); let KLAVIERE = lade('klaviere', []), WEG = lade('versteckt', []); const sichere = () => merke('einstellungen', E);
const klang = new Klang(), mikro = new Mikro(klang), midi = new Midi(); klang.art = E.klang; klang.vol = E.laut; if (!KLAENGE.some(g => g[1].some(k => k[0] === E.klang))) E.klang = klang.art = 'fluegel'; const effekte = () => { klang.halten = E.halten.an ? E.halten.w : 0; klang.hall = E.hall.an ? E.hall.w : 0; klang.glanz = E.glanz.an ? E.glanz.w : 0; klang.effekte(); }; effekte(); const profil = () => KLAVIERE.find(k => k.id === E.klavier) || null; mikro.setzeProfil(profil()?.werte || null);
const imRahmen = (() => { try { return window.top !== window; } catch { return true; } })(); let sichern = null; if (window.claude?.use) window.claude.use('downloads').then(d => sichern = d).catch(() => { });

/* ---------- Speicher für eigene Stücke ---------- */
const db = new Promise((ok, no) => { const r = indexedDB.open('symphonia', 1); r.onupgradeneeded = () => r.result.createObjectStore('stuecke', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); db.catch(() => { });
const tx = async (art, f) => { const d = await db; return new Promise((ok, no) => { const t = d.transaction('stuecke', art), r = f(t.objectStore('stuecke')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
let eigene = []; const alle = () => [...eigene, ...STUECKE.filter(s => !WEG.includes(s.id))], finde = id => alle().find(s => s.id === id);

/* ---------- Kleine Helfer ---------- */
function gruppe(el, werte, aktiv, tu) { el.innerHTML = werte.map(([v, t]) => `<button data-v="${v}" aria-pressed="${v === aktiv}">${t}</button>`).join(''); el.onclick = e => { const b = e.target.closest('button'); if (!b) return; for (const x of el.children) x.setAttribute('aria-pressed', x === b); tu(b.dataset.v); }; }
let mUhr; function melde(t, ms = 2600) { const el = $(seite === 'frei' ? '#fmeldung' : seite === 'editor' ? '#emeldung' : '#meldung'); el.textContent = t; el.classList.toggle('da', !!t); clearTimeout(mUhr); if (t) mUhr = setTimeout(() => el.classList.remove('da'), ms); }
const blatt = $('#blatt'); function oeffne(h) { $('#inhalt').innerHTML = h; if (!blatt.open) blatt.showModal(); blatt.scrollTop = 0; } const zu = () => blatt.open && blatt.close();
blatt.addEventListener('click', e => { if (e.target === blatt) zu(); });
const EING = { display: 'Display', mikro: 'Mikrofon', midi: 'MIDI' };

/* ---------- Bibliothek ---------- */
let filter = 'alle';
const beide = s => s.noten.some(n => n.h === 'L') && s.noten.some(n => n.h === 'R');
const bester = s => Math.max(0, ...['L', 'R', 'LR'].flatMap(h => [REKORD[s.id + ':' + h]?.sterne || 0, REKORD[s.id + ':' + h + ':takt']?.sterne || 0]));
function karteStueck(s) { const st = bester(s), min = Math.floor(s.dauer / 60), sek = String(Math.round(s.dauer % 60)).padStart(2, '0');
    return `<div class="stueck karte"><button data-stueck="${s.id}"><canvas></canvas><span><b>${html(s.titel)}</b><small>${html([s.zusatz, s.von].filter(Boolean).join(', '))}</small><i>${s.stufe ? `<span class="punkte" aria-label="Schwierigkeit ${s.stufe} von 4">${'●'.repeat(s.stufe)}${'○'.repeat(4 - s.stufe)}</span>` : ''}<span>${min}:${sek}</span>${st ? `<span class="sterne" aria-label="${st} Sterne">${'★'.repeat(st)}</span>` : ''}</i></span></button><button class="rund" data-menue="${s.id}" aria-label="Mehr zu ${html(s.titel)}"><svg viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/></svg></button></div>`; }
function zeigeListe() {
  const l = alle().filter(s => !s.aufnahme).filter(s => filter === 'alle' || (filter === 'eigene' ? !s.fest && !s.aufnahme : filter === 'beide' ? beide(s) : !beide(s)));
  // Nur neu aufbauen, wenn sich etwas geändert hat
  const stand = filter + l.map(s => s.id + s.titel + bester(s) + (s.noten[0].h)).join(); if (stand === zeigeListe.stand) return; zeigeListe.stand = stand;
  $('#liste').innerHTML = l.map(karteStueck).join('') || `<p class="leer">Hier landen deine eigenen Stücke. Tippe auf „MIDI-Datei laden“ und wähle eine .mid-Datei aus der Dateien-App.</p>`;
  document.querySelectorAll('#liste .stueck').forEach((el, i) => vorschau(el.querySelector('canvas'), l[i]));
}
gruppe($('#filter'), [['alle', 'Alle'], ['eine', 'Eine Hand'], ['beide', 'Beide Hände'], ['eigene', 'Eigene']], filter, v => { filter = v; zeigeListe(); });
function malMini() { const cv = $('#mini'); if (!cv) return; const d = Math.min(3, devicePixelRatio), w = cv.clientWidth, h = 92; if (!w) return; cv.width = w * d; cv.height = h * d; const c = cv.getContext('2d'); c.scale(d, d); const b = w / Math.round(w / 27); for (let i = 0; i * b < w - 1; i++) { c.fillStyle = i === 4 ? FARBE.L[0] : i === 8 || i === 10 ? FARBE.R[0] : '#f4f2ee'; c.beginPath(); c.roundRect ? c.roundRect(i * b + .7, -8, b - 1.4, h + 4, 5) : c.rect(i * b + .7, 0, b - 1.4, h - 4); c.fill(); } c.fillStyle = '#15171d'; for (let i = 1; i * b < w - 4; i++) if (![0, 3].includes(i % 7)) { c.beginPath(); c.roundRect ? c.roundRect(i * b - b * .3, -8, b * .6, 64, 4) : c.rect(i * b - b * .3, 0, b * .6, 56); c.fill(); } }

function menue(s) {
  oeffne(`<h2>${html(s.titel)}</h2><p>Geteilt wird eine MIDI-Datei, die auch andere Klavier-Apps öffnen.${s.fest ? ' Entfernte Beispielstücke holst du in den Optionen zurück.' : ''}</p><div class="knoepfe"><button class="knopf voll" id="teilen">Teilen</button>${s.fest ? '<button class="knopf warn" id="raus">Entfernen</button>' : '<button class="knopf" id="stift">Töne bearbeiten</button><button class="knopf" id="glatt">Glätten</button>' + (s.erste ? '<button class="knopf" id="erste">Erste Fassung</button>' : '') + '<button class="knopf" id="tausch">Hände tauschen</button><button class="knopf" id="umben">Umbenennen</button><button class="knopf warn" id="weg">Löschen</button>'}</div>`);
  $('#teilen').onclick = () => teile(s); if (s.fest) { $('#raus').onclick = () => { WEG.push(s.id); merke('versteckt', WEG); zu(); neuZeigen(); }; return; }
  $('#stift').onclick = () => { zu(); bearbeiteStueck(s); }; if (s.erste) $('#erste').onclick = () => { oeffne('<h2>Erste Fassung zurückholen?</h2><p>Deine Änderungen an den Tönen gehen dabei verloren.</p><div class="knoepfe"><button class="knopf" id="nein">Abbrechen</button><button class="knopf warn" id="ja">Zurückholen</button></div>'); $('#nein').onclick = zu; $('#ja').onclick = async () => { uebernimm(s, s.erste); delete s.erste; await tx('readwrite', o => o.put(s)).catch(() => { }); zu(); zeigeListe.stand = ''; neuZeigen(); }; };
  $('#glatt').onclick = () => glaettBlatt(s); $('#tausch').onclick = async () => { for (const l of [s.noten, s.original || []]) l.forEach(n => n.h = n.h === 'L' ? 'R' : 'L'); await tx('readwrite', o => o.put(s)); zu(); neuZeigen(); };
  $('#umben').onclick = () => { oeffne(`<h2>Umbenennen</h2><input class="text" id="neu" value="${html(s.titel)}" aria-label="Titel"><div class="knoepfe"><button class="knopf voll" id="ok">Speichern</button></div>`); $('#ok').onclick = async () => { s.titel = $('#neu').value.trim() || s.titel; await tx('readwrite', o => o.put(s)); zu(); neuZeigen(); }; };
  $('#weg').onclick = () => { oeffne(`<h2>„${html(s.titel)}“ löschen?</h2><p>Das Stück wird von diesem Gerät entfernt.</p><div class="knoepfe"><button class="knopf" id="nein">Behalten</button><button class="knopf warn" id="ja">Löschen</button></div>`); $('#nein').onclick = zu; $('#ja').onclick = async () => { await tx('readwrite', o => o.delete(s.id)); eigene = eigene.filter(x => x !== s); zu(); neuZeigen(); }; };
}
async function teile(s) {
  const f = new File([schreibeMidi(s)], (s.titel.replace(/[^\p{L}\d ._-]/gu, '').trim() || 'Stück') + '.mid', { type: 'audio/midi' });
  if (sichern) { try { await sichern.save({ filename: f.name, data: f }); } catch { } return zu(); }
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: s.titel }); return zu(); } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); zu();
}

/* ---------- MIDI laden ---------- */
$('#datei').onchange = async e => {
  const fs = [...e.target.files]; e.target.value = ''; const fehler = [];
  for (const f of fs) { try { const m = leseMidi(await f.arrayBuffer()), t = f.name.replace(/\.(midi?|rmi|kar)$/i, '').replace(/_+/g, ' ').trim(); if (fs.length === 1) return importBlatt(m, t); await speichere(ausSpuren(m, schlageVor(m.spuren), t)); } catch (x) { fehler.push(f.name + ': ' + (x.message.startsWith('Das ist') || x.message.startsWith('In dieser') ? x.message : 'Die Datei ist beschädigt.')); } }
  filter = 'eigene'; filterNeu(); if (fehler.length) oeffne(`<h2>Nicht geladen</h2><p>${fehler.map(html).join('<br>')}</p><p>Symphonia öffnet MIDI-Dateien mit der Endung .mid oder .midi.</p><div class="knoepfe"><button class="knopf voll" id="ok">Alles klar</button></div>`), $('#ok').onclick = zu;
};
function filterNeu() { for (const b of $('#filter').children) b.setAttribute('aria-pressed', b.dataset.v === filter); zeigeListe(); }
async function speichere(s) { s.id = 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); await tx('readwrite', o => o.put(s)); eigene.unshift(s); navigator.storage?.persist?.(); return s; }
function importBlatt(m, titel) {
  const wahl = schlageVor(m.spuren), W = [['R', 'Rechts'], ['L', 'Links'], ['T', 'Aufteilen'], ['-', 'Aus']];
  oeffne(`<h2>Stück laden</h2><div class="feld"><span>Titel</span><input class="text" id="iT" value="${html(titel)}" aria-label="Titel"></div>
  <div class="feld"><span>Welche Spur spielt welche Hand?</span><small style="margin:0 0 12px">„Aufteilen“ trennt eine Spur nach Tonhöhe in linke und rechte Hand.</small>${m.spuren.map((s, i) => `<div style="margin-bottom:12px"><small style="margin-bottom:5px">${html(s.name || 'Spur ' + (i + 1))}${s.trommel ? ' (Schlagzeug)' : ''}, ${s.noten.length} Töne</small><div class="wahl" data-spur="${i}"></div></div>`).join('')}</div>
  <div class="feld" id="iTr"><span>Aufteilen bei</span><select class="text" id="iP"><option value="">Automatisch</option>${[48, 52, 55, 57, 60, 62, 64, 67, 72].map(x => `<option value="${x}">${name(x, E.namen)}${Math.floor(x / 12) - 1}${x === 60 ? ' (mittleres C)' : ''}</option>`).join('')}</select></div>
  <p id="iF" style="color:#ff9b8e" hidden></p><div class="knoepfe"><button class="knopf" id="iN">Abbrechen</button><button class="knopf voll" id="iJ">Speichern</button></div>`);
  const tr = () => $('#iTr').hidden = !wahl.includes('T'); tr(); document.querySelectorAll('[data-spur]').forEach(el => gruppe(el, W, wahl[+el.dataset.spur], v => { wahl[+el.dataset.spur] = v; tr(); }));
  $('#iN').onclick = zu; $('#iJ').onclick = async () => { try { await speichere(ausSpuren(m, wahl, $('#iT').value.trim() || 'Ohne Titel', +$('#iP').value || 0)); zu(); filter = 'eigene'; filterNeu(); } catch (x) { $('#iF').hidden = false; $('#iF').textContent = x.message?.startsWith('Es ist') ? x.message : 'Das Stück konnte nicht gespeichert werden.'; } };
}

/* ---------- Einstellungen ---------- */
function einstellungen(el, inBlatt) {
  el.innerHTML = `${inBlatt ? '<h2>Einstellungen</h2>' : '<h1>Einstellungen</h1><div class="karte innen">'}
  <div class="feld"><span>Tastennamen</span><div class="wahl" data-g="namen"></div></div>
  <div class="feld"><span>Klang</span>${KLAENGE.map(([g, l]) => `<small style="margin:10px 0 6px">${g}</small><div class="raster" style="grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px;margin:0">${l.map(([v, n]) => `<button class="knopf" style="padding:0 6px;font-size:15px" data-klang="${v}">${n}</button>`).join('')}</div>`).join('')}</div>
  <div class="feld"><span>Lautstärke</span><input type="range" data-l min="0" max="100" value="${E.laut * 100}" style="width:100%" aria-label="Lautstärke"></div>
  <div class="feld"><span>Genauigkeit beim Spielen</span><div class="wahl" data-g="genau"></div><small>So früh oder spät darfst du eine Taste treffen.</small></div>
  <div class="feld"><span>Klaviatur im Stück</span><div class="wahl" data-g="voll"></div></div>
  ${[['zeigNamen', 'Tastennamen anzeigen'], ['notenband', 'Echte Noten einblenden', 'Läuft beim Spielen oben mit.'], ['gleiten', 'Über die Tasten gleiten', 'Mit dem Finger ziehen spielt alle Tasten dazwischen.'], ['vorsagen', 'Im Lernmodus jeden Ton vorspielen', 'Du hörst den Ton, bevor du ihn drückst.'], ['begleitung', 'App spielt die andere Hand', 'Wenn du nur eine Hand übst.'], ['metronom', 'Metronom mitlaufen lassen', 'Beim Anhören und Spielen.'], ['steigern', 'Schleife wird schneller', 'Nach jedem fehlerfreien Durchgang 5 % mehr Tempo, bis 100 %.'], ['kopfhoerer', 'Ich trage Kopfhörer', 'Erst dann spielt die App auch beim Mikrofon mit, sonst hört sie sich selbst.'], ['midiTon', 'Ton bei MIDI über die App', 'Ausschalten, wenn dein Klavier selbst klingt.'], ['klavierTon', 'Begleitung über das Klavier', 'Bei MIDI spielt dein Klavier mit statt des Handys.']].map(([k, t, s]) => `<label class="schalter"><span>${t}${s ? `<small>${s}</small>` : ''}</span><input type="checkbox" data-o="${k}" ${E[k] ? 'checked' : ''}></label>`).join('')}
  ${inBlatt ? '<div class="knoepfe"><button class="knopf voll" data-fertig>Fertig</button></div>' : `</div><button class="knopf breit" data-wieder ${WEG.length ? '' : 'disabled'}>${WEG.length ? `Beispielstücke zurückholen (${WEG.length})` : 'Alle Beispielstücke sind da'}</button><small style="padding:20px 6px 0">Alles bleibt auf deinem Gerät, auch was das Mikrofon hört.<br><br>Flügelklang: Salamander Grand Piano V3 von Alexander Holm, CC BY 3.0, gekürzt und in Mono. Weitere Instrumente: FluidR3 GM von Frank Wen, CC BY 3.0, gekürzt. Auswertung von Aufnahmen: Basic Pitch von Spotify und TensorFlow.js, Apache-2.0. Notenzeichen: Bravura von Steinberg, SIL OFL 1.1. Notentexte: MuseTrainer Library, Mutopia Project (Mondscheinsonate von Stewart Holmes, CC BY-SA 2.5), Sinfonie Nr. 40 und Morgenstimmung nach MIDI-Fassungen unbekannter Bearbeiter. Roland-Steuerung nach den Beschreibungen von fp30remote und roland-piano, kein Produkt von Roland.</small><footer>Mit ❤️ gemacht von Kerem</footer>`}`;
  const q = s => el.querySelector(s); gruppe(q('[data-g=namen]'), [['de', 'C … A H'], ['int', 'C … A B'], ['do', 'Do Re Mi']], E.namen, v => { E.namen = v; sichere(); });
  gruppe(q('[data-g=voll]'), [['0', 'Passend'], ['1', 'Alle 88 Tasten']], E.voll ? '1' : '0', v => { E.voll = v === '1'; sichere(); if (P.s) passe(); });
  gruppe(q('[data-g=genau]'), [['locker', 'Locker'], ['normal', 'Normal'], ['streng', 'Streng']], E.genau, v => { E.genau = v; sichere(); });
  const kl = () => el.querySelectorAll('[data-klang]').forEach(b => { const an = b.dataset.klang === E.klang; b.setAttribute('aria-pressed', an); b.classList.toggle('voll', an); }); kl();
  el.querySelectorAll('[data-klang]').forEach(b => b.onclick = async () => { const v = b.dataset.klang; E.klang = v; sichere(); kl(); await klang.wecken(); const l = klang.waehle(v); await Promise.race([l, new Promise(r => setTimeout(r, klang.satz[v]?.proben.size ? 0 : 2500))]); if (E.klang !== v) return; mikro.pause(1.8); [60, 64, 67].forEach((m, i) => klang.an(m, 80, klang.ctx.currentTime + .03 + i * .14, 1)); });
  const wied = q('[data-wieder]'); if (wied) wied.onclick = () => { WEG = []; merke('versteckt', WEG); wied.disabled = true; wied.textContent = 'Alle Beispielstücke sind wieder da'; };
  q('[data-l]').oninput = e => { E.laut = e.target.value / 100; klang.lautstaerke(E.laut); sichere(); }; el.querySelectorAll('[data-o]').forEach(x => x.onchange = () => { E[x.dataset.o] = x.checked; sichere(); zeigeBand(); werkStand(); ausgabe(); if (P.s) klicks(); }); if (inBlatt) q('[data-fertig]').onclick = zu;
}
function optionen() { halt(); oeffne(''); einstellungen($('#inhalt'), true); }
function zeigeBand() { $('#band').hidden = !E.notenband; $('#notenAn').setAttribute('aria-pressed', E.notenband); }
function eingabeBlatt() {
  const war = P.laeuft; halt();
  oeffne(`<h2>Womit spielst du?</h2>${[['display', 'Display', 'Du tippst auf die Tasten auf dem Bildschirm.'], ['mikro', 'Mikrofon', 'Für jedes Klavier oder Keyboard, das man hören kann. Leg das Handy nah an die Lautsprecher.'], ['midi', 'MIDI', Midi.geht() ? 'Per Kabel oder Bluetooth, am genauesten.' : 'Geht in diesem Browser nicht. Nimm auf dem iPhone den MIDIWeb Browser, am Rechner Chrome oder Edge.']].map(([v, t, s]) => `<button class="auswahl" data-e="${v}" aria-pressed="${E.eingabe === v}"><b>${t}</b><small>${s}</small></button>`).join('')}<p id="eF" style="color:#ff9b8e;margin:12px 0 0" hidden></p>`);
  document.querySelectorAll('[data-e]').forEach(b => b.onclick = async () => { try { await setzeEingabe(b.dataset.e); zu(); if (war) los(); } catch (x) { $('#eF').hidden = false; $('#eF').textContent = x.message; } });
}
async function setzeEingabe(v) {
  if (v === 'mikro') await mikro.start(); else mikro.stop();
  if (v === 'midi') { const g = await midi.start(); setTimeout(() => melde(g.length ? 'Verbunden: ' + g.join(', ') : 'Noch kein Klavier gefunden. Schließ es an und schalte es ein.', 3500), 50); }
  E.eingabe = v; sichere(); knoepfe(); if (seite === 'frei') freiBereich(); if (seite === 'start' && reiter === 'klavier') seiteKlavier();
}
/** Begleitung auf Wunsch über das angeschlossene Klavier ausgeben */
function ausgabe() { const o = E.klavierTon && E.eingabe === 'midi' ? midi.roland.aus || midi.ausgaenge[0] || null : null; if (o !== klang.klavier) { klang.stille(); klang.letztes = klang.klavier; klang.klavier = o; } }
const knoepfe = () => { ausgabe(); $('#eingabe').textContent = $('#fEingabe').textContent = EING[E.eingabe]; };
midi.wechsel = g => { ausgabe(); if (E.eingabe === 'midi' && seite !== 'start') melde(g.length ? 'Verbunden: ' + g.join(', ') : 'Klavier getrennt'); };

/* ---------- Spieler ---------- */
const bild = new Bild($('#roll')), fbild = new Bild($('#froll')); let seite = 'start', reiter = 'start';
const P = { s: null, modus: 'hoeren', haende: 'LR', t: 0, laeuft: false, tempo: 1, a: null, b: null, schritte: [], i: 0, hits: new Map(), falsch: new Map(), vor: new Map(), gedrueckt: new Set(), urteil: new Map(), zettel: [], klicks: [] };
const ueben = () => P.modus !== 'hoeren', imTakt = () => P.modus === 'spiel', VOR = 1.6;
/** Anlauf vor dem ersten Ton: beim Spielen wird eingezählt */
function anlauf() { if (!imTakt()) return VOR; const b = 60 / (P.s.bpm || 100); let n = 4; while (n * b / P.tempo < 2) n *= 2; while (n > 2 && n * b / P.tempo > 5) n--; return n * b; }
function passe() { if (E.voll) return bild.bereich(21, 108); let lo = 127, hi = 0; for (const n of P.s.noten) { lo = Math.min(lo, n.m); hi = Math.max(hi, n.m); } lo -= 2; hi += 2; while (hi - lo < 24) { lo--; hi++; } bild.bereich(lo, hi); }
function spiele(s) {
  P.s = s; P.tempo = lade('tempo:' + s.id, 1); P.a = P.b = null; P.ring = false; P.haende = beide(s) ? 'LR' : s.noten[0].h; P.modus = 'hoeren'; $('#pTitel').textContent = s.titel; $('#pInfo').textContent = s.von; $('#pStift').hidden = !!s.fest; $('#spieler').classList.remove('da'); zeige('spieler'); zeigeBand(); $('#start-knopf').hidden = true; passe();
  gruppe($('#modus'), [['hoeren', 'Anhören'], ['lernen', 'Lernen'], ['spiel', 'Spielen']], P.modus, v => setzeModus(v));
  $('#haende').hidden = !beide(s); gruppe($('#haende'), [['L', ZEICHEN.links], ['LR', ZEICHEN.beide], ['R', ZEICHEN.rechts]], P.haende, v => { P.haende = v; neu(P.t); }); setzeModus('hoeren'); tempo(0); schleife(); erscheine('#spieler');
}
/** Erst zeigen, wenn Bild und Knöpfe stehen */
let auftritt = 0;
function erscheine(q) {
  const nr = ++auftritt, v = $('#vorhang'), h = document.documentElement, bald = f => { let ab = 0; const w = () => { if (nr === auftritt && !ab++) f(); }; requestAnimationFrame(w); setTimeout(w, 60); };
  v.className = 'zu'; malen(0);
  setTimeout(() => {
    if (nr !== auftritt) return; $(q).classList.add('da'); document.body.classList.add('voll'); h.classList.add('im-spiel'); farbe('#0d1017'); const start = performance.now(); let mass = '', ruhig = start;
    // Der Vorhang geht erst auf, wenn sich Fenstergröße und Knöpfe nicht mehr bewegen
    const pruefe = () => { const nun = performance.now(), r = $(q + ' .oben').getBoundingClientRect(), m = [innerWidth, innerHeight, visualViewport?.height | 0, r.height | 0].join(); if (m !== mass) { mass = m; ruhig = nun; messe(); } if ((nun - ruhig > 110 && nun - start > 160) || nun - start > 900) v.className = 'auf'; else bald(pruefe); }; bald(pruefe);
  }, 105);
}
const farbe = f => document.querySelector('meta[name=theme-color]').content = f;
/** Wie viel Bildschirm liegt unter der Adressleiste oder dem Rand? Die Tasten reichen bis dorthin. */
const messer = document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:fixed;top:0;left:0;width:0;height:100vh;height:100lvh;visibility:hidden;pointer-events:none' }));
function messe() { const u = Math.max(0, Math.min(160, Math.round(messer.offsetHeight - innerHeight))), h = document.documentElement; if (h.style.getPropertyValue('--unter') !== u + 'px') { h.style.setProperty('--unter', u + 'px'); bild.w = fbild.w = 0; } }
messe(); addEventListener('resize', messe); visualViewport?.addEventListener('resize', messe);
async function setzeModus(v) {
  halt(); P.modus = v; $('#spieler').classList.toggle('ueben', ueben()); $('#spieler').classList.toggle('imtakt', imTakt()); neu(-anlauf()); $('#stand').hidden = v !== 'spiel'; knoepfe(); if (!ueben()) { mikro.stop(); return; }
  try { await setzeEingabe(E.eingabe); } catch (x) { E.eingabe = 'display'; sichere(); knoepfe(); melde(x.message, 5000); }
  // Lernen und Spielen laufen sofort los, es muss nichts gestartet werden
  if (P.modus === v && seite === 'spieler' && !blatt.open) { los(); if (E.eingabe !== 'midi') melde(v === 'lernen' ? 'Lernen: Die App wartet auf dich' : 'Spielen: Das Stück läuft weiter, triff die Tasten im Takt', 2700); }
}
/** Position setzen und Schritte neu aufbauen */
function neu(t) {
  klang.stille(); P.t = t; P.pz = P.s.noten.findIndex(n => n.t >= t - .001); if (P.pz < 0) P.pz = P.s.noten.length; P.schritte = []; P.hits.clear(); P.falsch.clear(); P.schub = false;
  if (ueben()) { let c = null; for (const n of P.s.noten) { if (!P.haende.includes(n.h)) continue; if (c && n.t - c.t < .045) { if (!c.n.some(x => x.m === n.m)) c.n.push(n); } else P.schritte.push(c = { t: n.t, n: [n] }); } }
  P.i = P.schritte.findIndex(x => x.t >= t - .001); if (P.i < 0) P.i = P.schritte.length;
  P.w = { gut: 0, alle: 0, serie: 0, best: 0, fehl: false, uebersprungen: 0, wart: 0, schritte: [], tasten: {}, falsch: 0, punkte: 0, stufen: { perfekt: 0, gut: 0, knapp: 0, verpasst: 0 }, ab: [] }; P.urteil.clear(); P.zettel = []; P.vi = P.pz; klicks(); P.seit = 0; P.vorgesagt = -1; mikro.g?.vergiss(); stand(); if (!P.laeuft && !P.spult) zeigeStart();
}
/** Vor dem ersten Abspielen „Start“, nach einer Pause „Weiter“ */
function zeigeStart() { const k = $('#start-knopf'); k.querySelector('span').textContent = P.t > (P.a !== null ? P.a - .55 : -anlauf() + .05) && P.t < P.s.dauer ? 'Weiter' : 'Start'; k.hidden = false; }
let wach; async function los() {
  await klang.wecken(); if (seite !== 'spieler') return; if (P.t >= P.s.dauer) neu(P.a !== null ? P.a - .6 : -anlauf());
  // Nach einer Pause mitten im Spielen ein Stück zurück, damit man wieder in den Takt findet
  if (imTakt() && P.t > .2 && P.pause) { P.t = Math.max(0, P.t - 1.6 * P.tempo); P.pz = P.s.noten.findIndex(n => n.t >= P.t - .001); klicks(); } P.pause = false; P.laeuft = true; P.uhr = klang.ctx.currentTime; playBild(); $('#start-knopf').hidden = true; try { wach = await navigator.wakeLock?.request('screen'); } catch { }
}
function halt() { if (!P.laeuft) return; P.laeuft = false; P.pause = true; klang.stille(); P.pz = P.s.noten.findIndex(n => n.t >= P.t - .001); if (P.pz < 0) P.pz = P.s.noten.length; playBild(); if (!P.spult) zeigeStart(); wach?.release?.().catch(() => { }); wach = null; }
const playBild = () => { $('#play').innerHTML = P.laeuft ? '<svg viewBox="0 0 24 24"><path d="M8 6v12M16 6v12" stroke-width="4"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>'; $('#play').setAttribute('aria-label', P.laeuft ? 'Pause' : 'Abspielen'); };
function tempo(d) { P.tempo = Math.round(Math.max(.25, Math.min(1.5, d ? (d > 0 ? Math.floor(P.tempo * 20 + 1.001) : Math.ceil(P.tempo * 20 - 1.001)) / 20 : P.tempo)) * 100) / 100; $('#tempo').textContent = Math.round(P.tempo * 100) + ' %'; $('[data-tu=langsamer]').disabled = P.tempo <= .2501; $('[data-tu=schneller]').disabled = P.tempo >= 1.4999; if (d) merke('tempo:' + P.s.id, P.tempo); }
/** Schleife: ganzes Stück oder ein Abschnitt von P.a bis P.b */
function schleife(art) {
  if (art === 'ganz') { P.ring = true; P.a = P.b = null; melde('Schleife an: Das ganze Stück beginnt immer wieder von vorn. Halten für einen Abschnitt.', 3600); }
  else if (art === 'ab') { P.ring = true; P.a = Math.max(0, takt(P.t)); if (P.b !== null && P.b <= P.a + .3) P.b = null; melde('Abschnitt beginnt hier', 2700); }
  else if (art === 'bis') { P.ring = true; if (P.a === null) P.a = 0; P.b = Math.max(P.a + .5, P.s.takte.find(x => x > P.t + .05) ?? P.s.dauer); melde('Abschnitt endet hier', 2700); neu(P.a - .6); }
  else { P.ring = false; P.a = P.b = null; if (art === 'aus') melde('Schleife aus', 2700); } schleifeKnopf();
}
function schleifeKnopf() { const k = $('#schleife'), ab = P.a !== null || P.b !== null; k.setAttribute('aria-label', 'Schleife'); k.setAttribute('aria-pressed', !!P.ring); k.innerHTML = ZEICHEN.schleife + (P.ring && ab ? '<sup>A–B</sup>' : ''); }
haltemenue($('#schleife'), () => [['Ganzes Stück', () => schleife('ganz'), P.ring && P.a === null && P.b === null], ['Abschnitt ab hier', () => schleife('ab'), P.a !== null], ['Abschnitt bis hier', () => schleife('bis'), P.b !== null], ['Schleife aus', () => schleife('aus'), !P.ring]], () => schleife(P.ring ? 'aus' : 'ganz'));
/** Nur die Töne rund um die aktuelle Stelle, damit auch lange Stücke flüssig laufen */
function sichtbar(s, a, b) { const n = s.noten, l = s.laengster ??= n.reduce((m, x) => Math.max(m, x.d), 0); let i = 0, j = n.length; while (i < j) { const k = (i + j) >> 1; if (n[k].t < a - l) i = k + 1; else j = k; } let e = i; while (e < n.length && n[e].t < b) e++; return n.slice(i, e); }
const takt = t => { let r = 0; for (const x of P.s.takte) if (x <= t + .1) r = x; return P.s.takte.length ? r : t; };
const mitspielen = () => E.begleitung && (E.eingabe !== 'mikro' || E.kopfhoerer);

function treiben() {
  if (!P.laeuft || !klang.ctx) return; const c = klang.ctx.currentTime; let dt = Math.min(.25, c - P.uhr) * P.tempo; P.uhr = c; const s = P.s, sch = P.modus === 'lernen' ? P.schritte[P.i] : null;
  // Wer schneller spielt als das Tempo, muss nicht warten
  if (P.schub && sch) { if (sch.t - P.t > .3) dt *= 4; else P.schub = false; }
  const grenze = sch ? sch.t : Infinity; P.t = Math.min(P.t + dt, grenze); const wartet = sch && P.t >= grenze - 1e-6;
  for (; P.pz < s.noten.length && s.noten[P.pz].t < P.t + .13 * P.tempo; P.pz++) { const n = s.noten[P.pz]; if (n.t >= grenze - 1e-6 && !(P.haende.includes(n.h))) break;
    const ton = ueben() ? !P.haende.includes(n.h) && mitspielen() : P.haende.includes(n.h); if (P.b !== null && n.t >= P.b - .01) continue; if (ton) klang.an(n.m, n.v, c + Math.max(0, n.t - P.t) / P.tempo, (n.kl || n.d) / P.tempo); }
  for (; P.kz < P.klicks.length && P.klicks[P.kz].t < P.t + .13 * P.tempo; P.kz++) { const k = P.klicks[P.kz]; klang.klick(c + Math.max(0, k.t - P.t) / P.tempo, k.hoch); }
  if (imTakt()) verpasse();
  if (wartet && P.modus === 'lernen' && E.vorsagen && P.vorgesagt !== P.i) { P.vorgesagt = P.i; vorspielen(); }
  // Schleife: am Ende des Abschnitts oder des Stücks zurück zum Anfang, ohne anzuhalten
  if (P.ring && (P.b !== null ? P.t >= P.b - .02 || (sch && sch.t >= P.b - .01 && P.t >= P.b - .05) : P.t >= s.dauer + .35)) {
    const w = P.w, sauber = ueben() && w.alle > 0 && w.alle === w.gut && !w.falsch; neu(P.a !== null ? P.a - .6 * P.tempo : imTakt() ? -anlauf() : -.8 * P.tempo); P.uhr = c;
    if (sauber && E.steigern && P.tempo < 1) { tempo(.05); melde(`Fehlerfrei, jetzt ${Math.round(P.tempo * 100)} %`); } else if (ueben() && w.alle) melde(sauber ? 'Fehlerfrei' : imTakt() ? `${quote(w)} %` : `${Math.round(w.gut / w.alle * 100)} % auf Anhieb`); return;
  }
  if (wartet && !P.seit) P.seit = performance.now(); if (P.t >= s.dauer + .7) { halt(); if (imTakt()) ergebnis(); else neu(-VOR); }
}
setInterval(treiben, 25);

function vorspielen() { const st = P.schritte[P.i]; if (!st) return; klang.wecken().then(() => { const d = Math.min(1.1, Math.max(.45, st.n[0].d / P.tempo)); mikro.pause(d + .45); const nun = performance.now(); st.n.forEach(n => { klang.an(n.m, 78, 0, d); P.vor.set(n.m, { h: n.h, ab: nun, bis: nun + d * 1000 }); bild.funkeln(n.m, n.h); }); }); }
function jetzt() { const st = P.schritte[P.i]; return st && P.laeuft && st.t - P.t < Math.max(.5, .9 * P.tempo) ? st : null; }
function weiter(gut) {
  const st = P.schritte[P.i]; if (!st) return; if (P.t < st.t) P.schub = true; P.i++; P.hits.clear(); const w = P.w, wart = P.seit ? (performance.now() - P.seit) / 1000 : 0; P.seit = 0; w.alle++; w.wart += Math.min(6, wart); const schlecht = !gut || w.fehl; w.schritte.push({ t: st.t, f: schlecht, wart }); for (const n of st.n) { const x = w.tasten[n.m] || (w.tasten[n.m] = [0, 0]); x[0]++; if (schlecht) x[1]++; lerne(n.m, !schlecht); }
  if (gut) { st.n.forEach(n => bild.funkeln(n.m, n.h)); if (!w.fehl) { w.gut++; w.serie++; w.best = Math.max(w.best, w.serie); } } else { w.serie = 0; w.uebersprungen++; P.t = Math.max(P.t, st.t + .001); while (P.pz < P.s.noten.length && P.s.noten[P.pz].t < P.t) P.pz++; P.schub = true; mikro.g?.vergiss(); } w.fehl = false; stand();
}
function stand() { if (!imTakt()) return; const w = P.w; $('#stand').innerHTML = `<b>${w.serie}</b>in Folge<br>${w.alle ? quote(w) : 100} %`; }

/* ---------- Spielen im Takt ---------- */
const GENAU = { locker: 1.5, normal: 1, streng: .65 }, WERT = { perfekt: 1, gut: .8, knapp: .5, verpasst: 0 };
/** Zeitfenster in Sekunden */
function fenster() { const g = GENAU[E.genau] || 1; return { perfekt: .085 * g, gut: .17 * g, rand: .3 * g }; }
/** Das Mikrofon erkennt einen Ton etwas später, als er gespielt wurde. Diese Verzögerung wird laufend nachgeführt. */
let hoerzeit = .12; const verzug = () => E.eingabe === 'mikro' ? hoerzeit : 0;
const genauJetzt = () => P.t + (P.laeuft && klang.ctx ? Math.min(.1, klang.ctx.currentTime - P.uhr) * P.tempo : 0);
const quote = w => Math.max(0, Math.round(w.punkte / Math.max(1, w.alle + w.falsch * .5) * 100));
/** Offene Töne der eigenen Hand zwischen zwei Zeiten */
function offene(a, b) { return sichtbar(P.s, a, b).filter(n => n.t >= a && P.haende.includes(n.h) && !P.urteil.has(n)); }
function zettel(m, text, farbe) { const nun = performance.now(), l = P.zettel[P.zettel.length - 1]; if (l && nun - l.ab < 90 && l.text === text) return; P.zettel.push({ m, text, farbe, ab: nun }); if (P.zettel.length > 12) P.zettel.shift(); }
function urteile(n, stufe, ab = 0) {
  const w = P.w, da = stufe !== 'verpasst'; P.urteil.set(n, stufe); w.alle++; w.stufen[stufe]++; w.punkte += WERT[stufe]; if (da) { w.gut++; w.serie++; w.best = Math.max(w.best, w.serie); w.ab.push(ab); bild.funkeln(n.m, n.h); } else w.serie = 0;
  zettel(n.m, stufe === 'perfekt' ? 'Perfekt' : stufe === 'gut' ? 'Gut' : da ? (ab < 0 ? 'Früh' : 'Spät') : 'Verpasst', stufe === 'perfekt' ? '#ffd257' : stufe === 'gut' ? '#ffffff' : da ? '#b8c4da' : '#ff8d80');
  w.schritte.push({ t: n.t, f: !da, wart: stufe === 'knapp' ? .5 : 0 }); const x = w.tasten[n.m] || (w.tasten[n.m] = [0, 0]); x[0]++; if (!da) x[1]++; lerne(n.m, da); stand();
}
/** Taste m wurde zur Stückzeit z gespielt */
function treffe(m, z) {
  const f = fenster(), k = offene(z - f.rand * P.tempo, z + f.rand * P.tempo).filter(n => n.m === m).sort((a, b) => Math.abs(a.t - z) - Math.abs(b.t - z))[0]; if (!k) return false;
  const ab = (z - k.t) / P.tempo, b = Math.abs(ab); urteile(k, b <= f.perfekt ? 'perfekt' : b <= f.gut ? 'gut' : 'knapp', ab); return true;
}
function daneben2(m) { P.falsch.set(m, performance.now()); P.w.falsch++; P.w.serie = 0; stand(); }
function verpasse() { const n = P.s.noten, g = P.t - (fenster().rand + verzug()) * P.tempo; for (; P.vi < n.length && n[P.vi].t < g; P.vi++) if (P.haende.includes(n[P.vi].h) && !P.urteil.has(n[P.vi])) urteile(n[P.vi], 'verpasst'); }
/** Einzähler und auf Wunsch durchlaufendes Metronom */
function klicks() {
  const s = P.s, b = 60 / (s.bpm || 100), l = []; if (imTakt() && P.a === null) for (let i = Math.round(anlauf() / b); i > 0; i--) l.push({ t: -i * b, hoch: i === 4 || i === 8 });
  if (E.metronom && P.modus !== 'lernen') { const g = s.takte.length > 1 ? s.takte : Array.from({ length: Math.ceil(s.dauer / b / 4) + 1 }, (_, i) => i * 4 * b); for (let i = 0; i < g.length; i++) { const lang = (g[i + 1] ?? s.dauer) - g[i]; if (i + 1 >= g.length && lang > b * 8) break; let q = Math.round(lang / b * 2) / 2; if (q % 1) q *= 2; q = Math.max(1, Math.round(q)); for (let j = 0; j < q; j++) l.push({ t: g[i] + lang * j / q, hoch: !j }); } }
  P.klicks = l; P.kz = l.findIndex(k => k.t >= P.t - .001); if (P.kz < 0) P.kz = l.length;
}
function richtig(m) { const st = jetzt(); if (!st) return false; if (!st.n.some(n => n.m === m)) return false; P.hits.set(m, performance.now()); if (st.n.every(n => P.hits.has(n.m))) weiter(true); return true; }
function daneben(m) { P.falsch.set(m, performance.now()); const st = jetzt(); if (!st) return; if (!P.w.fehl) { P.w.fehl = true; P.w.serie = 0; stand(); } }
function auf(m, v, ton) {
  if (ton) klang.druecke(m, v); if (seite === 'frei') return freiAuf(m, v); if (seite === 'quiz') return quiz.gehoert(m); if (seite !== 'spieler') return; P.gedrueckt.add(m); if (!ueben()) return; if (imTakt()) { if (!P.laeuft) los(); else if (P.t > -.4 && !treffe(m, genauJetzt())) daneben2(m); return; } if (!P.laeuft) { los().then(() => { if (!richtig(m)) daneben(m); }); return; }
  const nun = performance.now(); for (const [k, t] of P.hits) if (nun - t > 1500 && !P.gedrueckt.has(k)) P.hits.delete(k); if (!richtig(m)) daneben(m);
}
function ab(m) { klang.lasse(m); P.gedrueckt.delete(m); if (seite === 'frei') freiAb(m); }
midi.auf = (m, v) => { if (E.eingabe === 'midi') auf(m, v, E.midiTon); }; midi.ab = ab;

/* Mikrofon: bekannte Töne prüfen, fremde nur bei klarem Einzelton melden */
const qT = { m: 0, n: 0, zu: 0 }; let fremd = { m: 0, n: 0 }, altSchritt = null;
mikro.cb = (g, frei) => {
  if (seite === 'kalib') return K.hoere?.(g, frei); if (seite === 'quiz') { const x = frei[0]; if (x && x.m === qT.m) qT.n++; else { qT.m = x?.m; qT.n = 1; if (!x) qT.zu = 0; } if (x && qT.n === 4 && qT.zu !== x.m) { qT.zu = x.m; quiz.gehoert(x.m); } return; } if (seite === 'frei') return freiHoere(frei); if (imTakt()) return hoereTakt(g, frei); const st = jetzt(); if (!st) { fremd.n = 0; return; } const ms = st.n.map(n => n.m), nun = performance.now();
  for (const [k, t] of P.hits) if (nun - t > 900) P.hits.delete(k);
  for (const m of ms) if (g.verfolge(m) && g.klingt(m, ms, frei)) P.hits.set(m, nun);
  const da = ms.filter(m => P.hits.has(m)).length;
  if (da === ms.length || (ms.length > 3 && da === ms.length - 1)) { g.getroffen(ms); altSchritt = [...ms, ...(altSchritt || [])].slice(0, 9); fremd.n = 0; return weiter(true); }
  const x = frei[0]; if (!x) { fremd.n = 0; altSchritt = null; return; }
  const verwandt = [...ms, ...(altSchritt || [])].some(m => [0, 12, 19, 24, 28, 7, 5].includes(Math.abs(m - x.m)));
  if (verwandt) { fremd.n = 0; return; } if (fremd.m === x.m) fremd.n++; else fremd = { m: x.m, n: 1 }; if (fremd.n === 6) { daneben(x.m); melde('Gehört: ' + name(x.m, E.namen), 1300); }
};

/** Beim Spielen im Takt: alle Töne rund um die aktuelle Stelle prüfen */
function hoereTakt(g, frei) {
  if (!P.laeuft) return; const z = genauJetzt() - verzug() * P.tempo, f = fenster(), nah = offene(z - f.rand * P.tempo, z + Math.max(1, f.rand) * P.tempo), ms = [...new Set(nah.map(n => n.m))], reif = nah.filter(n => n.t < z + f.rand * P.tempo), erw = [...new Set(reif.map(n => n.m))], treffer = [];
  for (const m of ms) { const neu = g.verfolge(m); if (neu && erw.includes(m) && g.klingt(m, erw, frei)) treffer.push(m); }
  if (treffer.length) {
    const vorher = P.w.ab.length; for (const m of treffer) treffe(m, z);
    // Dichte Akkorde: fehlt nur ein Ton, zählt der Akkord als gespielt
    for (const n of reif) if (!P.urteil.has(n)) { const a = reif.filter(x => Math.abs(x.t - n.t) < .045); if (a.length > 2 && a.filter(x => P.urteil.has(x)).length >= a.length - 1) treffe(n.m, z); }
    const neu = P.w.ab.slice(vorher); if (neu.length) hoerzeit = Math.max(.05, Math.min(.24, hoerzeit + neu.reduce((a, b) => a + b, 0) / neu.length * .1));
    const rest = reif.filter(n => !P.urteil.has(n)).map(n => n.m); g.getroffen(treffer, rest); altSchritt = [...treffer, ...(altSchritt || [])].slice(0, 12); fremd.n = 0; return;
  }
  const x = frei[0]; if (!x) { fremd.n = 0; return; } const bekannt = [...sichtbar(P.s, z - 1.2, z + 1).map(n => n.m), ...(altSchritt || [])].some(m => [0, 12, 19, 24, 28, 7, 5].includes(Math.abs(m - x.m)));
  if (bekannt || z < -.4) { fremd.n = 0; return; } if (fremd.m === x.m) fremd.n++; else fremd = { m: x.m, n: 1 }; if (fremd.n === 6) daneben2(x.m);
}

/** Zwei Takte mit den meisten Fehlern und dem längsten Zögern */
function schwereStelle(s, w) {
  const g = s.takte.length > 2 ? s.takte : Array.from({ length: Math.ceil(s.dauer / 4) }, (_, i) => i * 4); let best = 0, r = null;
  for (let i = 0; i < g.length; i++) { const a = g[i], b = g[i + 2] ?? s.dauer, x = w.schritte.filter(q => q.t >= a - .02 && q.t < b - .02), p = x.reduce((n, q) => n + (q.f ? 2 : 0) + Math.min(2, q.wart), 0); if (x.length > 1 && p > best + .01) { best = p; r = [Math.max(0, a), b]; } } return best >= 2 ? r : null;
}
function ergebnis() {
  const w = P.w, s = P.s, p = quote(w), st = p >= 90 ? 3 : p >= 75 ? 2 : p >= 50 ? 1 : 0, k = s.id + ':' + P.haende + ':takt', alt = REKORD[k], tp = Math.round(P.tempo * 100); if (!alt || p > alt.p || (p === alt.p && tp > alt.tempo)) { REKORD[k] = { p, sterne: st, tempo: tp }; merke('rekorde', REKORD); }
  const problem = Object.entries(w.tasten).filter(x => x[1][1]).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0] || b[1][1] - a[1][1]).slice(0, 3), stelle = schwereStelle(s, w), ab = [...w.ab].sort((a, b) => a - b), mi = Math.round((ab[ab.length >> 1] || 0) * 1000), u = w.stufen;
  const zeit = ab.length < 5 || E.eingabe === 'mikro' ? '' : Math.abs(mi) < 25 ? 'Dein Timing sitzt genau im Takt.' : `Du spielst im Schnitt ${Math.abs(mi)} Millisekunden zu ${mi < 0 ? 'früh' : 'spät'}.`;
  oeffne(`<h2>${html(s.titel)}</h2><div class="sternzeile" aria-label="${st} von 3 Sternen">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</div><div class="werte"><div><b>${p} %</b>bei ${tp} % Tempo</div><div><b>${w.best}</b>in Folge getroffen</div><div><b>${alt ? alt.p + ' %' : 'neu'}</b>${alt ? `Rekord bisher, ${alt.tempo} % Tempo` : 'erster Durchgang'}</div></div>
  <div class="stufen">${[['perfekt', 'Perfekt'], ['gut', 'Gut'], ['knapp', 'Früh oder spät'], ['verpasst', 'Verpasst']].map(([q, n]) => `<div class="zeile" style="padding:6px 0;border:0"><span style="min-width:118px">${n}</span><span class="balken"><i class="${q}" style="width:${w.alle ? u[q] / w.alle * 100 : 0}%"></i></span><small style="min-width:32px;text-align:right">${u[q]}</small></div>`).join('')}</div>${w.falsch || zeit ? `<p style="margin:12px 0 0">${zeit}${w.falsch ? ` ${w.falsch} falsche ${w.falsch === 1 ? 'Taste' : 'Tasten'}.` : ''}</p>` : ''}
  ${problem.length ? `<h2 style="font-size:17px;margin:22px 0 6px">Knifflige Tasten</h2>${problem.map(([m, [n, f]]) => `<div class="zeile" style="padding:7px 0;border:0"><span class="taste">${name(+m, E.namen)}</span><span class="balken"><i style="width:${f / n * 100}%"></i></span><small>${f} von ${n}</small></div>`).join('')}` : ''}
  <div class="knoepfe">${stelle ? '<button class="knopf voll" id="rS" style="flex-basis:100%">Schwere Stelle langsam üben</button>' : ''}<button class="knopf" id="rZ">Zu den Stücken</button><button class="knopf ${stelle ? '' : 'voll'}" id="rN">Noch einmal</button></div>`);
  neu(-anlauf()); $('#rZ').onclick = () => { zu(); zurueck(); }; $('#rN').onclick = () => { zu(); los(); };
  if (stelle) $('#rS').onclick = () => { zu(); [P.a, P.b] = stelle; P.ring = true; P.tempo = Math.max(.4, Math.round(P.tempo * .6 * 20) / 20); tempo(0); schleifeKnopf(); neu(P.a - .6); los(); };
}

/* ---------- Fortschritt merken ---------- */
const tagNr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; let offenSek = 0;
function lerne(m, gut) { const x = LERN[m] || (LERN[m] = [0, 0]); x[0]++; if (!gut) x[1]++; if (x[0] > 60) { x[0] *= .5; x[1] *= .5; } merke('tasten', LERN); }
setInterval(() => { if (document.hidden) return; if ((seite === 'spieler' && P.laeuft && ueben()) || seite === 'quiz' || (seite === 'frei' && (F.offen.size || F.nimmt))) { offenSek += 1; if (offenSek >= 5) buche(); } }, 1000);
function buche() { if (!offenSek) return; const k = tagNr(); TAGE[k] = (TAGE[k] || 0) + offenSek; offenSek = 0; merke('tage', TAGE); }
function serie() { let n = 0; const d = new Date(); if (!(TAGE[tagNr(d)] >= 60)) d.setDate(d.getDate() - 1); while (TAGE[tagNr(d)] >= 60) { n++; d.setDate(d.getDate() - 1); } return n; }

/* ---------- Freies Spiel und Aufnahme ---------- */
const F = { bearbeitet: false, noten: [], offen: new Map(), st: new Map(), t: 0, nimmt: false };
/** Lage der Klaviatur, getrennt gemerkt für Hoch- und Querformat und für Display oder Klavier: n = sichtbare weiße Tasten, links = erste davon, hoch = Anteil der Höhe */
const lageArt = () => (E.eingabe === 'display' && !E.voll ? 'd' : 'k') + (innerWidth > innerHeight ? 'q' : 'h');
const LAGE_ALT = { dh: '8,23,0.34', dq: '15,23,0.46', kh: '52,0,0.15', kq: '52,0,0.27' }; for (const k in E.freiLage) if (Object.values(E.freiLage[k]).join() === LAGE_ALT[k]) delete E.freiLage[k];
function lageStd() { const a = lageArt(), quer = a[1] === 'q'; if (a[0] === 'k') return { n: 52, links: 0, hoch: quer ? .27 : .15 }; const n = Math.max(quer ? 15 : 8, Math.min(52, Math.round(innerWidth / (innerWidth > 700 ? 64 : 56)))); return { n, links: Math.max(0, Math.min(52 - n, n <= 15 ? 23 : 26 - (n >> 1))), hoch: quer ? (innerHeight > 600 ? .38 : .46) : innerWidth > 700 ? .26 : .34 }; }
/** Erst beim Anpassen wird die Lage gemerkt, vorher richtet sie sich nach dem Bildschirm */
const lageJetzt = fest => E.freiLage[lageArt()] || (fest ? E.freiLage[lageArt()] = lageStd() : lageStd());
function freiBereich() { const l = lageJetzt(); fbild.setzeLage(l); $('.lage').hidden = l.n > 45 || F.bearbeitet; freiInfo(); }
function verschiebe(d) { const l = lageJetzt(true); l.links = Math.max(0, Math.min(52 - l.n, Math.round(l.links + d))); sichere(); freiBereich(); }
function bearbeite(an) {
  if (an && F.nimmt) return melde('Beende erst die Aufnahme'); F.bearbeitet = an; for (const m of [...F.offen.keys()]) ab(m); $('#frei').classList.toggle('bearbeiten', an); $('#fEdit').setAttribute('aria-pressed', an); $('#fHinweis').hidden = !an; $('#ton').textContent = $('#akkord').textContent = '';
  if (!an) { const l = lageJetzt(); l.n = Math.round(l.n); l.links = Math.max(0, Math.min(52 - l.n, Math.round(l.links))); sichere(); } freiBereich();
}
/** Gesten im Bearbeitungsmodus: zwei Finger ändern die Breite, ein Finger Höhe oder Lage */
{
  const cv = $('#froll'), f = new Map(); let g = null; const ort = e => ({ x: e.clientX, y: e.clientY });
  const start = () => { const l = lageJetzt(true), p = [...f.values()]; g = { l: { ...l }, p: p.map(q => ({ ...q })), achse: null }; if (p.length > 1) { g.ab = Math.max(30, Math.abs(p[0].x - p[1].x)); g.mitte = (p[0].x + p[1].x) / 2; g.anker = l.links + g.mitte / innerWidth * l.n; } };
  cv.addEventListener('pointerdown', e => { if (!F.bearbeitet) return; e.stopImmediatePropagation(); e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { } f.set(e.pointerId, ort(e)); start(); }, true);
  cv.addEventListener('pointermove', e => {
    if (!f.has(e.pointerId)) return; e.stopImmediatePropagation(); f.set(e.pointerId, ort(e)); const l = lageJetzt(true), p = [...f.values()], w = innerWidth;
    if (p.length > 1) { const ab = Math.max(30, Math.abs(p[0].x - p[1].x)), mi = (p[0].x + p[1].x) / 2; l.n = Math.max(5, Math.min(52, g.l.n * g.ab / ab)); l.links = Math.max(0, Math.min(52 - l.n, g.anker - mi / w * l.n)); }
    else { const dx = p[0].x - g.p[0].x, dy = p[0].y - g.p[0].y; if (!g.achse) { if (Math.hypot(dx, dy) < 8) return; g.achse = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x'; } if (g.achse === 'y') l.hoch = Math.max(.13, Math.min(innerWidth > innerHeight ? .6 : .66, g.l.hoch - dy / fbild.h)); else l.links = Math.max(0, Math.min(52 - l.n, g.l.links - dx / w * l.n)); }
    fbild.setzeLage(l);
  }, true);
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { if (!f.has(e.pointerId)) return; e.stopImmediatePropagation(); f.delete(e.pointerId); if (f.size) start(); else { sichere(); } }, true);
}
function freiInfo() { if (F.nimmt) { const s = Math.floor(F.t - F.ab); $('#fInfo').textContent = `Aufnahme ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; } else $('#fInfo').textContent = E.eingabe === 'mikro' ? 'Ich höre zu' + (profil() ? ', ' + profil().name : '') : E.eingabe === 'midi' ? 'Spiel auf deinem Klavier' : 'Tippe auf die Tasten'; if (!F.nimmt && E.klang !== 'fluegel' && E.eingabe === 'display') $('#fInfo').textContent = klangName(E.klang); }
function freiAuf(m, v = 80) { freiAb(m); const n = { m, t: F.t, h: m < 60 ? 'L' : 'R', v }; F.noten.push(n); F.offen.set(m, n); if (!F.nimmt && F.noten.length > 600) F.noten.splice(0, 200); fbild.funkeln(m, n.h); freiText(); }
function freiAb(m) { const n = F.offen.get(m); if (n) { n.e = Math.max(F.t, n.t + .06); F.offen.delete(m); freiText(); } }
const AKK = { '0,4,7': '', '0,3,7': 'm', '0,3,6': 'dim', '0,4,8': 'aug', '0,4,7,10': '7', '0,3,7,10': 'm7', '0,4,7,11': 'maj7', '0,5,7': 'sus4', '0,2,7': 'sus2' };
function akkord(ms) { const pc = [...new Set(ms.map(m => m % 12))]; if (pc.length < 3) return ''; for (const g of [ms[0] % 12, ...pc]) { const k = pc.map(p => (p - g + 12) % 12).sort((a, b) => a - b).join(); if (k in AKK) return `${name(60 + g, E.namen)}${AKK[k]}${{ '': '-Dur', m: ', Moll' }[AKK[k]] || ''}`; } return ''; }
let tUhr; function freiText() { const a = [...F.offen.keys()].sort((x, y) => x - y); clearTimeout(tUhr); if (a.length) { $('#ton').textContent = a.map(m => name(m, E.namen)).join(' '); $('#akkord').textContent = akkord(a); } else tUhr = setTimeout(() => { $('#ton').textContent = $('#akkord').textContent = ''; }, 900); }
function freiHoere(frei) {
  const da = new Set(frei.map(x => x.m)); for (const m of da) { const s = F.st.get(m) || 0; F.st.set(m, Math.min(4, s + 1)); if (s + 1 === 3 && !F.offen.has(m)) freiAuf(m); }
  for (const [m, s] of F.st) if (!da.has(m)) { const n = s - 1; if (n <= 0) { F.st.delete(m); if (F.offen.has(m)) freiAb(m); } else F.st.set(m, n); }
}
/** Vorspielen, zuhören, fallende Tasten daraus machen */
function einspielen() {
  oeffne(`<h2>Selbst einspielen</h2><p>Du spielst, die App hört mit und macht daraus ein Stück mit fallenden Tasten.</p><div>${[['mikro', 'Mit dem Mikrofon', 'Für jedes Klavier. Stell das Gerät nah heran und spiel in einem ruhigen Raum.'], ['midi', 'Per MIDI', Midi.geht() ? 'Am genauesten. Für digitale Klaviere, per Kabel oder Bluetooth.' : 'Am genauesten, geht aber in diesem Browser nicht. Nimm am Rechner Chrome oder Edge, auf iPhone und iPad den MIDIWeb Browser.'], ['display', 'Am Display', 'Auf den Tasten in der App.']].map(([k, n, e]) => `<button class="auswahl" data-ein="${k}"><b>${n}</b><small>${e}</small></button>`).join('')}</div>`);
  document.querySelectorAll('[data-ein]').forEach(b => b.onclick = async () => { E.eingabe = b.dataset.ein; sichere(); zu(); await frei(); if (seite === 'frei' && E.eingabe === b.dataset.ein) melde('Tippe auf Aufnehmen und spiel los', 4000); });
}
async function frei() { $('#frei').classList.remove('da'); zeige('frei'); F.noten = []; F.offen.clear(); F.st.clear(); F.nimmt = false; bearbeite(false); recKnopf(); $('#ton').textContent = $('#akkord').textContent = ''; knoepfe(); freiBereich(); erscheine('#frei'); try { await klang.wecken(); await setzeEingabe(E.eingabe); } catch (x) { E.eingabe = 'display'; sichere(); knoepfe(); freiBereich(); melde(x.message, 6000); } }
const recKnopf = () => { const b = $('#rec'); b.classList.toggle('an', F.nimmt); b.querySelector('span').textContent = F.nimmt ? 'Fertig' : 'Aufnehmen'; };
async function aufnahme() {
  if (!F.nimmt) { if (F.bearbeitet) bearbeite(false); await klang.wecken(); F.nimmt = true; F.noten = []; F.offen.clear(); F.ab = F.t; F.per = E.eingabe; if (E.eingabe === 'mikro' && mikro.an) mikro.schneide(); recKnopf(); return; }
  F.nimmt = false; recKnopf(); for (const m of [...F.offen.keys()]) freiAb(m); freiInfo(); let noten = F.noten.map(n => ({ m: n.m, t: n.t - F.ab, d: (n.e ?? F.t) - n.t, v: n.v || 80 })), ton = null; if (F.per === 'mikro') ton = await mikro.fertig().catch(() => null); mikro.stop(); F.pause = true;
  if (ton) {
    oeffne('<h2>Aufnahme wird ausgewertet</h2><p id="aT">Die App sucht jetzt genau nach allen Tönen, auch in Akkorden.</p><div class="balken" style="flex:none"><i id="aB" style="width:3%;background:var(--blau);transition:width .2s"></i></div><div class="knoepfe"><button class="knopf" id="aA">Schnelle Fassung nehmen</button></div>'); let ab; const abbruch = new Promise(r => ab = r); $('#aA').onclick = () => ab(null);
    try { const r = await Promise.race([import('./aufnahme.js').then(m => m.auswerten(ton, p => { const b = $('#aB'); if (b) b.style.width = Math.max(3, p * 100) + '%'; })), abbruch]); if (r?.length) { const v = profil()?.werte.versatz || 0; noten = r.map(n => ({ ...n, m: n.m - v })).filter(n => n.m >= 21 && n.m <= 108); } } catch (e) { console.warn(e); }
  }
  noten = noten.filter(n => n.d > .03); if (!noten.length) { oeffne('<h2>Nichts gehört</h2><p>In der Aufnahme war kein Klavierton zu erkennen. Leg das Handy näher ans Klavier und versuch es noch einmal.</p><div class="knoepfe"><button class="knopf voll" id="ok">Alles klar</button></div>'); $('#ok').onclick = zu; return; }
  const v = Math.max(0, Math.min(...noten.map(n => n.t)) - .3); noten.forEach(n => n.t -= v); teileHaende(noten); const nr = eigene.filter(s => s.aufnahme).length + 1, s = { titel: `Aufnahme ${nr}`, von: new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }), aufnahme: true, bpm: 100, noten, takte: [], dauer: Math.max(...noten.map(n => n.t + n.d)) };
  glaettBlatt(s, true);
}
/** Aufnahme oder eigenes Stück glätten, mit Vorschau und Probehören */
function glaettBlatt(s, neuAufnahme) {
  const roh = s.original || s.noten.map(n => ({ ...n })), o = { laenge: 'original', dauer: +Math.max(.1, Math.min(2, mittlereDauer(roh))).toFixed(2), takt: 'aus', akkorde: false, laut: false, putzen: false, ...(s.glatt || {}) }; let r = null, uhr = null;
  oeffne(`<h2>${neuAufnahme ? 'Aufnahme fertig' : 'Glätten'}</h2><canvas id="aV" style="width:100%;height:120px;border-radius:18px;background:rgba(8,10,15,.55);display:block"></canvas><div class="zeile" style="margin:10px 0 16px;border:0"><small id="aI"></small><button class="knopf klein" id="aP">Probehören</button></div>
  <div class="feld"><span>Tonlängen</span><div class="wahl umbruch" id="aL"></div></div><div class="feld" id="aDF"><span style="display:flex;justify-content:space-between"><span>Länge jedes Tons</span><b id="aDW"></b></span><input type="range" id="aD" min="0.1" max="2" step="0.05" style="width:100%" aria-label="Länge jedes Tons"></div>
  <div class="feld"><span>Takt</span><div class="wahl" id="aT2"></div><small id="aTI"></small></div>
  ${[['akkorde', 'Akkorde zusammenziehen', 'Fast gleichzeitige Töne beginnen genau zusammen.'], ['laut', 'Gleiche Lautstärke'], ['putzen', 'Ausrutscher entfernen', 'Sehr kurze Töne direkt neben einem langen.']].map(([k, n, e]) => `<label class="schalter"><span>${n}${e ? `<small>${e}</small>` : ''}</span><input type="checkbox" data-gl="${k}" ${o[k] ? 'checked' : ''}></label>`).join('')}
  ${neuAufnahme ? `<input class="text" id="aN" style="margin-top:12px" value="${html(s.titel)}" aria-label="Titel">` : ''}<div class="knoepfe"><button class="knopf" id="aW">${neuAufnahme ? 'Verwerfen' : 'Abbrechen'}</button><button class="knopf voll" id="aS">Speichern</button></div>${neuAufnahme ? '<p style="margin:14px 0 0;font-size:15px">Falsche oder fehlende Töne und Farben kannst du danach mit dem Stift ändern.</p>' : ''}`);
  const stopp = () => { clearTimeout(uhr); uhr = null; klang.stille(); const b = $('#aP'); if (b) b.textContent = 'Probehören'; }, rechne = () => { stopp(); r = glaette(roh, o); vorschau($('#aV'), { noten: r.noten, dauer: r.dauer, ganz: true }); $('#aI').textContent = `${r.noten.length} Töne in ${Math.round(r.dauer)} Sekunden`; $('#aDF').hidden = o.laenge !== 'gleich'; $('#aDW').textContent = o.dauer.toFixed(2).replace('.', ',') + ' s'; $('#aTI').textContent = o.takt === 'aus' && o.laenge !== 'werte' ? '' : r.sicher < .3 ? 'Der Takt ist nicht eindeutig zu erkennen. Hör lieber kurz rein.' : `Erkanntes Tempo: etwa ${r.bpm} Schläge pro Minute`; };
  gruppe($('#aL'), [['original', 'Wie gespielt'], ['gleich', 'Alle gleich'], ['werte', 'Notenwerte'], ['naechste', 'Bis zum nächsten']], o.laenge, v => { o.laenge = v; rechne(); }); gruppe($('#aT2'), [['aus', 'Wie gespielt'], ['leicht', 'Leicht'], ['genau', 'Genau']], o.takt, v => { o.takt = v; rechne(); });
  $('#aD').value = o.dauer; $('#aD').oninput = e => { o.dauer = +e.target.value; rechne(); }; document.querySelectorAll('[data-gl]').forEach(x => x.onchange = () => { o[x.dataset.gl] = x.checked; rechne(); });
  $('#aP').onclick = async () => { if (uhr) return stopp(); await klang.wecken(); const t = klang.ctx.currentTime + .1, v = r.noten[0].t, n = r.noten.filter(x => x.t - v < 20); n.forEach(x => klang.an(x.m, x.v, t + x.t - v, x.d)); $('#aP').textContent = 'Stopp'; uhr = setTimeout(stopp, (Math.max(...n.map(x => x.t + x.d)) - v + .5) * 1000); };
  blatt.addEventListener('close', stopp, { once: true }); rechne(); $('#aW').onclick = zu;
  $('#aS').onclick = async () => {
    const anders = o.laenge !== 'original' || o.takt !== 'aus' || o.akkorde || o.laut || o.putzen; s.noten = r.noten; s.dauer = r.dauer; delete s.laengster; if (r.bpm) s.bpm = r.bpm; if (anders) { s.original = roh; s.glatt = o; } else { delete s.original; delete s.glatt; } teileHaendeNeu(s, roh); if (neuAufnahme) s.titel = $('#aN').value.trim() || s.titel;
    try { if (neuAufnahme) await speichere(s); else await tx('readwrite', q => q.put(s)); } catch { s.id ||= 'fluechtig'; } zu(); if (neuAufnahme) { spiele(s); los(); } else { zeigeListe.stand = ''; neuZeigen(); }
  };
}
/* ---------- Töne nachträglich ändern ---------- */
function uebernimm(s, noten) { s.noten = noten; s.dauer = Math.max(...noten.map(n => n.t + n.d)); delete s.laengster; delete s.original; delete s.glatt; }
const W = new Editor($('#eroll'), { klang, art: () => E.namen, geaendert: () => editorKnoepfe() }); let ausSpieler = false;
const HINWEIS = { wahl: 'Tippe auf einen Ton', L: 'Streich über Töne, sie werden blau', R: 'Streich über Töne, sie werden grün', neu: 'Tippe auf eine freie Stelle' };
function editorKnoepfe() {
  if (!W.s) return; const g = W.gewaehlt(), eins = g.length === 1 ? g[0] : null; $('#eAuswahl').hidden = !g.length && !W.mehrere; $('#eHinweis').hidden = !$('#eAuswahl').hidden; $('#eHinweis').textContent = HINWEIS[W.modus]; gruppeSetze('#eModus', W.modus);
  $('#eInfo').textContent = eins ? `${name(eins.m, E.namen)}, ${eins.d.toFixed(2).replace('.', ',')} Sekunden` : g.length ? `${g.length} Töne ausgewählt` : `${W.noten.length} Töne`;
  const k = q => $(`[data-ed=${q}]`); k('zurueck').disabled = !W.zurueck.length; k('vor').disabled = !W.vor.length; k('sichern').disabled = !W.anders; k('mehrere').setAttribute('aria-pressed', W.mehrere); for (const q of ['blau', 'gruen', 'tiefer', 'hoeher', 'kuerzer', 'laenger', 'weg']) k(q).disabled = !g.length;
  $('#ePlay').innerHTML = W.laeuft ? '<svg viewBox="0 0 24 24"><path d="M8 6v12M16 6v12" stroke-width="4"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>'; $('#ePlay').setAttribute('aria-label', W.laeuft ? 'Pause' : 'Ab hier anhören');
}
function bearbeiteStueck(s, t = 0, vonSpieler = false) {
  ausSpieler = vonSpieler; halt(); mikro.stop(); $('#editor').classList.remove('da'); $('#eTitel').textContent = s.titel; zeige('editor'); gruppe($('#eModus'), MODI, 'wahl', v => W.setzeModus(v)); W.oeffne(s, t); erscheine('#editor');
}
/** Zurück zum Spieler oder zur Liste */
function editorZu() { const s = W.s, t = W.t; W.halt(); W.start = W.noten; zu(); if (ausSpieler) { spiele(s); if (t > .05) neu(t); } else zurueck(); }
async function editorSichern() {
  const n = W.ergebnis(), s = W.s; if (!n.length) return melde('Ein Stück braucht mindestens einen Ton'); W.halt(); s.erste ||= (s.original || s.noten).map(x => ({ ...x })); uebernimm(s, n); zeigeListe.stand = '';
  let ok = true; try { await tx('readwrite', o => o.put(s)); } catch { ok = false; } editorZu(); if (!ok) melde('Das Gerät konnte die Änderung nicht dauerhaft speichern', 5000);
}
function editorFrage() { oeffne('<h2>Änderungen speichern?</h2><div class="knoepfe"><button class="knopf warn" id="nein">Verwerfen</button><button class="knopf voll" id="ja">Speichern</button></div>'); $('#nein').onclick = editorZu; $('#ja').onclick = () => { zu(); editorSichern(); }; }
/** Alles unter einer Taste blau, der Rest grün */
function teilBlatt() {
  const m = W.noten.map(n => n.m), lo = Math.min(...m), hi = Math.max(...m); if (!m.length) return; const l = W.noten.filter(n => n.h === 'L'), r = W.noten.filter(n => n.h === 'R'); let w = l.length && r.length ? Math.round((l.reduce((a, n) => a + n.m, 0) / l.length + r.reduce((a, n) => a + n.m, 0) / r.length) / 2) : 60; w = Math.max(lo, Math.min(hi + 1, w));
  oeffne(`<h2>Hände neu aufteilen</h2><p>Alles links von dieser Taste wird blau, der Rest grün. Das gilt für das ganze Stück.</p><canvas id="tV" style="width:100%;height:120px;border-radius:18px;background:rgba(8,10,15,.55);display:block"></canvas><div class="feld" style="margin-top:14px"><span style="display:flex;justify-content:space-between"><span>Grün beginnt bei</span><b id="tW"></b></span><input type="range" id="tR" min="${lo}" max="${hi + 1}" value="${w}" style="width:100%" aria-label="Grün beginnt bei"></div><div class="knoepfe"><button class="knopf" id="nein">Abbrechen</button><button class="knopf voll" id="ja">Übernehmen</button></div>`);
  const z = () => { w = +$('#tR').value; $('#tW').textContent = w > hi ? 'alles blau' : w === lo ? 'alles grün' : `${name(w, E.namen)}, Oktave ${Math.floor(w / 12) - 1}`; vorschau($('#tV'), { noten: W.noten.map(n => ({ ...n, h: n.m < w ? 'L' : 'R' })), dauer: W.dauer, ganz: true }); }; $('#tR').oninput = z; z(); $('#nein').onclick = zu; $('#ja').onclick = () => { W.teile(w); zu(); };
}
const ED = { raus: () => W.anders ? editorFrage() : editorZu(), sichern: editorSichern, zurueck: () => W.schritt(-1), vor: () => W.schritt(1), play: () => W.spiele(), teilen: () => { W.halt(); teilBlatt(); }, blau: () => W.faerbe('L'), gruen: () => W.faerbe('R'), tiefer: () => W.halbton(-1), hoeher: () => W.halbton(1), kuerzer: () => W.laenge(-.05), laenger: () => W.laenge(.05), mehrere: () => { W.mehrere = !W.mehrere; if (!W.mehrere) W.wahl.clear(); editorKnoepfe(); }, weg: () => W.loesche() };
document.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => ED[b.dataset.ed]()); setInterval(() => W.treibe(), 25);
/** Handzuordnung bleibt erhalten, nur fehlende wird ergänzt */
function teileHaendeNeu(s) { if (s.noten.some(n => !n.h)) teileHaende(s.noten); }
blatt.addEventListener('close', () => { if (F.pause) { F.pause = false; if (seite === 'frei') { F.noten = []; setzeEingabe(E.eingabe).catch(() => { }); } } });

/* ---------- Kalibrierung ---------- */
const K = { k: null, b: null };
const lageWort = m => ({ 0: 'das mittlere C', 12: 'eine Oktave über dem mittleren C', 24: 'zwei Oktaven über dem mittleren C', '-12': 'eine Oktave unter dem mittleren C', '-24': 'zwei Oktaven unter dem mittleren C' })[m - 60] || (m > 72 ? 'in der zweiten Oktave über dem mittleren C' : m > 60 ? 'direkt rechts vom mittleren C' : m > 48 ? 'direkt links vom mittleren C' : 'tief links, zweite Oktave unter dem mittleren C');
const HUMBUG = { 'kein-ton': 'Das war kein Klavierton. Schlag die Taste kräftig an und lass sie klingen.', 'zu-kurz': 'Zu kurz. Halte die Taste etwa eine Sekunde.', unruhig: 'Der Ton war nicht eindeutig. Bitte nur diese eine Taste, ohne Nebengeräusche.', schwankt: 'Der Ton schwankt wie eine Stimme. Es zählt nur die Klaviertaste.', mehrere: 'Das waren mehrere Tasten. Bitte nur eine.', ungleich: 'Der zweite Anschlag klang anders als der erste. Noch einmal zweimal dieselbe Taste.' };
async function kalibriere() {
  zeige('kalib'); const el = $('#kalib'); el.innerHTML = `<div class="kopf leiste"><button class="glas rund" data-tu="zurueck" aria-label="Abbrechen"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><div class="glas titel"><b>Klavier einstellen</b><small>Dauert etwa eine Minute</small></div></div><div class="mitte" id="kM"></div><div class="antwort"><canvas id="kBild"></canvas></div>`;
  const M = $('#kM'); K.b = new Bild($('#kBild')); K.b.nurTasten = true; K.k = null; K.b.bereich(36, 84);
  M.innerHTML = '<p class="gross">Die App lernt den Klang deines Klaviers</p><p>Du drückst neun Tasten je zweimal. Leg das Handy so hin, wie du später übst, und sorg kurz für Ruhe.</p><button class="knopf voll" id="kS">Los geht’s</button>';
  $('#kS').onclick = async () => { $('#kS').disabled = true; try { await mikro.start(); } catch (x) { M.innerHTML = `<p class="gross">Ohne Mikrofon geht es nicht</p><p>${html(x.message)}</p><button class="knopf" data-tu="zurueck">Zurück</button>`; return; } mikro.g.einstellen(null); K.k = new Kalibrierung(); K.start = true; M.innerHTML = '<div class="punktreihe" id="kP"></div><p class="gross" id="kT" role="status">Bitte kurz ganz still sein</p><p id="kH">Ich messe, wie laut dein Raum ist.</p><div class="pegel"><i id="kL"></i></div><div id="kX"></div>'; punkte(); };
  function punkte() { $('#kP').innerHTML = K.k.tasten.map((_, i) => `<i class="${i < K.k.i ? 'g' : i === K.k.i ? 'j' : ''}"></i>`).join(''); }
  const frag = (t, art = '') => { const z = K.k.ziel; punkte(); $('#kT').textContent = `Drück das ${name(K.k.tasten[K.k.i], E.namen)}`; $('#kH').textContent = t || lageWort(K.k.tasten[K.k.i]).replace(/^./, c => c.toUpperCase()); $('#kH').className = art; };
  K.hoere = (g, frei) => {
    if (!K.k) return; $('#kL').style.width = Math.min(100, Math.sqrt(g.rms) * 220) + '%'; const r = K.k.schritt(g, frei); if (!r) return;
    if (r.art === 'laut') { $('#kH').textContent = 'Es ist zu laut hier. Ich messe noch einmal.'; return; } if (r.art === 'weiter') return frag(); if (r.art === 'nochmal') return frag('Gut. Jetzt dieselbe Taste noch einmal.', 'gut'); if (r.art === 'ja') { $('#kX').innerHTML = ''; return frag('Passt. ' + lageWort(K.k.tasten[K.k.i]).replace(/^./, c => c.toUpperCase()) + '.', 'gut'); } if (r.art === 'fertig') return fertig();
    if (r.art === 'nein') {
      const soll = name(K.k.tasten[K.k.i], E.namen); let t = HUMBUG[r.grund]; if (r.grund === 'falsch') t = `Das war ${name(r.gehoert - K.k.versatz, E.namen)}. Gesucht ist ${soll}.`; if (r.grund === 'oktave') t = `Richtiger Name, falsche Lage. Gesucht ist ${soll}, ${lageWort(K.k.tasten[K.k.i])}.`;
      if (K.k.fehlGesamt >= 10 && !K.k.genug) t = 'So wird das nichts: Es kamen zu viele Töne, die nicht passen. Fang am besten in Ruhe neu an.'; $('#kH').textContent = t; $('#kH').className = 'schlecht';
      if (r.versatz) { const o = r.versatz; $('#kX').innerHTML = `<button class="knopf" id="kV">Ich drücke wirklich ${soll}</button>`; $('#kV').onclick = () => { K.k.verschiebe(o); $('#kX').innerHTML = ''; frag(`Verstanden, dein Klavier klingt ${Math.abs(o)} ${Math.abs(o) === 1 ? 'Halbton' : 'Halbtöne'} ${o > 0 ? 'höher' : 'tiefer'}. Das merke ich mir.`, 'gut'); }; }
      else if (r.versuche >= 3) { $('#kX').innerHTML = '<button class="knopf" id="kA">Taste auslassen</button>'; $('#kA').onclick = () => { const q = K.k.auslassen(); $('#kX').innerHTML = ''; q.art === 'fertig' ? fertig() : frag(); }; }
    }
  };
  function fertig() {
    const k = K.k; K.k = null; if (!k.genug) { M.innerHTML = '<p class="gross">Das hat nicht gereicht</p><p>Ich brauche mindestens vier Tasten, die sicher erkannt wurden.</p><button class="knopf voll" data-tu="kalibriere">Neu anfangen</button>'; return; }
    const w = k.ergebnis(), c = w.punkte.map(p => p.cent).sort((a, b) => a - b), m = Math.round(c[c.length >> 1]), t = Math.abs(m) < 6 ? 'Dein Klavier ist sauber gestimmt.' : `Dein Klavier ist etwa ${Math.abs(m)} Cent zu ${m > 0 ? 'hoch' : 'tief'} gestimmt. Die App gleicht das aus.`;
    M.innerHTML = `<div class="punktreihe">${'<i class="g"></i>'.repeat(w.punkte.length)}</div><p class="gross">Klavier eingestellt</p><p>${t} ${w.punkte.length} von ${k.tasten.length} Tasten vermessen.</p><input class="text" id="kN" style="max-width:300px" value="Klavier ${KLAVIERE.length + 1}" aria-label="Name des Klaviers"><button class="knopf voll" id="kF">Speichern</button>`;
    mikro.stop(); $('#kF').onclick = () => { const x = { id: 'k' + Date.now().toString(36), name: $('#kN').value.trim() || 'Mein Klavier', werte: w, am: tagNr() }; KLAVIERE.push(x); merke('klaviere', KLAVIERE); E.klavier = x.id; E.eingabe = 'mikro'; sichere(); mikro.setzeProfil(w); knoepfe(); zurueck(); };
  }
}
function klavierMenue(id) {
  const k = KLAVIERE.find(x => x.id === id); if (!k) return; const c = k.werte.punkte.map(p => p.cent), m = Math.round(c.reduce((a, b) => a + b, 0) / c.length);
  oeffne(`<h2>${html(k.name)}</h2><p>${k.werte.punkte.length} Tasten vermessen. Stimmung im Mittel ${m > 0 ? '+' : ''}${m} Cent${k.werte.versatz ? `, um ${k.werte.versatz} Halbtöne verschoben` : ''}.</p><div class="knoepfe"><button class="knopf warn" id="kW">Löschen</button><button class="knopf voll" id="kB">Benutzen</button></div>`);
  $('#kB').onclick = () => { E.klavier = id; sichere(); mikro.setzeProfil(k.werte); zu(); seiteKlavier(); }; $('#kW').onclick = () => { KLAVIERE = KLAVIERE.filter(x => x !== k); merke('klaviere', KLAVIERE); if (E.klavier === id) { E.klavier = ''; sichere(); mikro.setzeProfil(null); } zu(); seiteKlavier(); };
}

/* ---------- Seiten der unteren Leiste ---------- */
const FUSS = '<footer>Mit ❤️ gemacht von Kerem</footer>', PFEIL = '<svg viewBox="0 0 24 24" style="opacity:.55"><path d="M9 5l7 7-7 7"/></svg>';
const UBILD = { ton: '<path d="M22 40V17l22-5v23"/><ellipse cx="17" cy="40" rx="6" ry="4.500"/><ellipse cx="39" cy="35" rx="6" ry="4.500"/>', intervall: '<path d="M14 46h36M14 36h36M14 26h36M14 16h36" stroke="rgba(255,255,255,.4)"/><ellipse cx="24" cy="41" rx="6" ry="4.500" fill="#4aa3ff" stroke="none"/><ellipse cx="42" cy="21" rx="6" ry="4.500" fill="#a4e85a" stroke="none"/>', akkord: '<path d="M14 46h36M14 36h36M14 26h36M14 16h36" stroke="rgba(255,255,255,.4)"/><g fill="#a4e85a" stroke="none"><ellipse cx="32" cy="46" rx="6.500" ry="4.700"/><ellipse cx="32" cy="36" rx="6.500" ry="4.700"/><ellipse cx="32" cy="26" rx="6.500" ry="4.700"/></g>', lesen: '<path d="M8 18c9-4 17-4 24 1 7-5 15-5 24-1v30c-9-4-17-4-24 1-7-5-15-5-24-1zM32 19v30"/>' };
function seiteUeben() {
  const el = $('#s-ueben'), quer = alle().filter(s => s.fest).sort((a, b) => a.stufe - b.stufe).find(s => bester(s) < 3);
  el.innerHTML = `<h1>Üben</h1><div class="raster" style="margin-top:0">${UEBUNGEN.map(u => { const g = GEHOER[u.id]; return `<button class="karte uebung" data-uebung="${u.id}"><svg class="gr" viewBox="0 0 64 64">${UBILD[u.id]}</svg><span><b>${u.titel}</b><small>${u.text}</small>${g ? `<small style="color:var(--text)">Zuletzt ${g.gut} von 10, ${u.stufen[g.stufe]}</small>` : ''}</span></button>`; }).join('')}</div>${quer ? `<h2>Dein nächstes Stück</h2><div id="uS"></div>` : ''}${FUSS}`;
  if (quer) { $('#uS').innerHTML = karteStueck(quer); vorschau($('#uS canvas'), quer); }
}
function uebungBlatt(id) { const u = UEBUNGEN.find(x => x.id === id), g = GEHOER[id]; oeffne(`<h2>${u.titel}</h2><p>${u.text} Zehn Fragen, danach siehst du dein Ergebnis.${id === 'ton' || id === 'lesen' ? ' Antworte auf dem Display oder auf deinem Klavier.' : ''}</p>${u.stufen.map((s, i) => `<button class="auswahl zeile" style="display:flex" data-stufe="${i}" aria-pressed="${g?.naechste === i}"><b>${s}</b>${PFEIL}</button>`).join('')}`); document.querySelectorAll('[data-stufe]').forEach(b => b.onclick = () => { zu(); quizStart(u, +b.dataset.stufe); }); }
const quiz = new Quiz($('#quiz'), { klang, mikro, E, lerne, zu: () => zurueck(), ende(u, stufe, gut, n) { GEHOER[u.id] = { gut, stufe, naechste: gut >= 9 ? Math.min(2, stufe + 1) : stufe }; merke('gehoer', GEHOER); const hoch = gut >= 9 && stufe < 2; oeffne(`<h2>${u.titel}</h2><div class="sternzeile">${gut} von ${n}</div><p>${hoch ? 'Stark, du bist bereit für die nächste Stufe.' : gut >= 7 ? 'Gut gehört. Noch eine Runde festigt es.' : 'Bleib dran. Fehler kommen in der nächsten Runde öfter dran.'}</p><div class="knoepfe"><button class="knopf" id="qE">Fertig</button><button class="knopf voll" id="qW">${hoch ? 'Nächste Stufe' : 'Noch eine Runde'}</button></div>`); $('#qE').onclick = () => { zu(); zurueck(); }; $('#qW').onclick = () => { zu(); quiz.start(u, stufe + (hoch ? 1 : 0)); }; } });
async function quizStart(u, stufe) { zeige('quiz'); await klang.wecken(); if (E.eingabe !== 'display' && (u.id === 'ton' || u.id === 'lesen')) await setzeEingabe(E.eingabe).catch(() => { }); quiz.start(u, stufe); }
function seiteKlavier() {
  const el = $('#s-klavier'), a = eigene.filter(s => s.aufnahme);
  el.innerHTML = `<h1>Klavier</h1><button class="karte frei" data-tu="frei"><canvas id="mini" aria-hidden="true"></canvas><span><b>Frei spielen und aufnehmen</b><small>Die App erkennt Töne und Akkorde</small></span></button>
  <h2>Womit spielst du?</h2><div class="wahl" id="kE"></div><p id="kEF" class="hinweis" style="margin:10px 4px 0;font-size:15px" hidden></p>
  <div id="rFeld"></div>
  <h2>Dein Klavier</h2><div class="karte liste">${[{ id: '', name: 'Standard', am: '' }, ...KLAVIERE].map(k => `<div class="zeile"><button style="flex:1;text-align:left" data-klavier="${k.id}"><b style="font-weight:600">${html(k.name)}</b><small>${k.id ? 'Eingestellt am ' + k.am.split('-').reverse().join('.') : 'Ohne Einstellung, für gestimmte Klaviere'}</small></button>${k.id === E.klavier ? '<span style="color:var(--blau);font-weight:600">Aktiv</span>' : ''}${k.id ? `<button class="rund" data-kmenue="${k.id}" aria-label="Mehr zu ${html(k.name)}"><svg viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/></svg></button>` : ''}</div>`).join('')}</div><button class="knopf voll breit" data-tu="kalibriere">Klavier einstellen</button>
  <h2>Aufnahmen</h2><div class="raster" id="kAuf" style="margin-top:0">${a.map(karteStueck).join('') || '<p class="leer">Noch keine Aufnahme. Tippe oben auf „Frei spielen“ und dann auf „Aufnehmen“.</p>'}</div>${FUSS}`;
  el.querySelectorAll('.stueck').forEach((x, i) => vorschau(x.querySelector('canvas'), a[i])); malMini(); rolandFeld(); if (E.eingabe === 'midi' && !midi.z && Midi.geht()) midi.start().then(() => setTimeout(rolandFeld, 700)).catch(() => { }); gruppe($('#kE'), Object.entries(EING), E.eingabe, async v => { try { await setzeEingabe(v); mikro.stop(); } catch (x) { mikro.stop(); gruppeSetze('#kE', E.eingabe); $('#kEF').hidden = false; $('#kEF').textContent = x.message; } });
}
/* ---------- Roland FP-10 ---------- */
const RO = midi.roland, ZAHL = (v, vor) => (vor && v > 0 ? '+' : '') + v;
function rolandFeld() {
  const el = $('#rFeld'); if (!el) return; if (E.eingabe !== 'midi') { el.innerHTML = ''; return; }
  if (!RO.da) { el.innerHTML = `<h2>Mein FP-10</h2><div class="karte innen"><p style="margin:0">${midi.z && !midi.sysex ? 'Der Browser hat die Steuerung nicht erlaubt (SysEx). Spielen geht trotzdem.' : midi.geraete.length ? 'Ein Klavier ist verbunden, es meldet sich aber nicht als Roland. Spielen geht trotzdem.' : 'Schließ dein FP-10 per USB oder Bluetooth an. Dann stellst du hier Klang, Lautstärke und Metronom ein.'}</p><button class="knopf" style="margin-top:14px" data-tu="rolandSuche">Noch einmal suchen</button></div>`; return; }
  const w = RO.werte, reg = (k, n, a, b, vor) => `<div class="feld rr"><span class="zeile" style="border:0"><span>${n}</span><b data-rw="${k}" data-vor="${vor ? 1 : ''}">${w[k] === undefined ? '–' : ZAHL(w[k], vor)}</b></span><input type="range" data-r-reg="${k}" min="${a}" max="${b}" step="1" value="${w[k] ?? Math.round((a + b) / 2)}" aria-label="${n}"></div>`, kl = (k, id) => `<div class="raster" style="grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px;margin:0" id="${id}">${FP10.map(([g, n, t]) => `<button class="knopf ${w[k] === klangNr(g, n) ? 'voll' : ''}" style="padding:0 6px;font-size:14px" data-r-klang="${k}" data-nr="${klangNr(g, n)}">${t}</button>`).join('')}</div>`;
  el.innerHTML = `<h2>Mein FP-10</h2><div class="karte innen"><p style="color:var(--leise);font-size:14px">${html(RO.name)} ist verbunden${RO.antwort ? '' : ', antwortet aber noch nicht auf Einstellungen'}.</p>
  ${reg('laut', 'Lautstärke', 0, 100)}<div class="feld"><span>Klang</span>${kl('klang', 'rK1')}</div>${reg('ambience', 'Ambience', 0, 10)}${reg('brilliance', 'Brilliance', -10, 10, true)}
  <div class="feld"><span>Tastengefühl</span><select class="text" data-r-wahl="anschlag" aria-label="Tastengefühl">${ANSCHLAG.map((t, i) => `<option value="${i}" ${w.anschlag === i ? 'selected' : ''}>${t}</option>`).join('')}</select></div>${reg('transponieren', 'Transponieren', -6, 5, true)}
  <div class="feld"><span>Klaviatur</span><div class="wahl" id="rM"></div></div>${w.modus === 2 ? `<div class="feld"><span>Zweiter Klang</span>${kl('klang2', 'rK2')}</div>` : ''}</div>
  <h2>Metronom</h2><div class="karte innen"><div class="zeile"><button class="knopf ${w.metro ? 'voll' : ''}" data-tu="rolandMetro">${w.metro ? 'Stoppen' : 'Starten'}</button><b style="font-size:22px" data-rw="tempo">${w.tempo ?? '–'}</b></div><input type="range" data-r-reg="tempo" min="20" max="240" step="1" value="${w.tempo ?? 100}" style="width:100%" aria-label="Metronom-Tempo"><div class="feld" style="margin-top:8px"><span>Takt</span><div class="wahl" id="rT"></div></div>${reg('metroLaut', 'Lautstärke des Metronoms', 0, 10)}</div>`;
  gruppe($('#rM'), [['0', 'Normal'], ['2', 'Zwei Klänge'], ['3', 'Zu zweit']], String(w.modus ?? ''), v => { RO.setze('modus', +v); rolandFeld(); }); gruppe($('#rT'), TAKTE.map((x, i) => [String(i), x]).filter(x => x[0] !== '4'), String(w.takt ?? ''), v => RO.setze('takt', +v));
  el.querySelectorAll('[data-r-reg]').forEach(i => { i.oninput = () => { const k = i.dataset.rReg; i.dataset.aktiv = 1; RO.setze(k, +i.value); el.querySelector(`[data-rw="${k}"]`).textContent = ZAHL(+i.value, k === 'brilliance' || k === 'transponieren'); }; i.onchange = () => delete i.dataset.aktiv; });
  el.querySelectorAll('[data-r-klang]').forEach(b => b.onclick = () => { RO.setze(b.dataset.rKlang, +b.dataset.nr); rolandWerte([b.dataset.rKlang]); }); el.querySelector('[data-r-wahl]').onchange = e => RO.setze('anschlag', +e.target.value);
}
/** Änderungen am Klavier selbst laufen hier ein */
function rolandWerte(neu) {
  const el = $('#rFeld'); if (!el || !RO.da || !el.querySelector('[data-r-reg]')) return; if (neu.some(k => k === 'modus' || k === 'metro')) { if (!el.querySelector('[data-aktiv]')) rolandFeld(); return; }
  for (const k of neu) { const v = RO.werte[k], i = el.querySelector(`[data-r-reg="${k}"]`); if (i && !i.dataset.aktiv) { i.value = v; el.querySelector(`[data-rw="${k}"]`).textContent = ZAHL(v, k === 'brilliance' || k === 'transponieren'); } if (k.startsWith('klang')) el.querySelectorAll(`[data-r-klang="${k}"]`).forEach(b => b.classList.toggle('voll', +b.dataset.nr === v)); if (k === 'anschlag') el.querySelector('[data-r-wahl]').value = v; if (k === 'takt') el.querySelectorAll('#rT button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === v)); }
}
RO.wechsel = (art, neu) => { ausgabe(); if (art === 'wert') { if (neu && RO.erst !== RO.aus) { RO.erst = RO.aus; rolandFeld(); } else rolandWerte(neu); } else { if (art === 'getrennt') RO.erst = null; rolandFeld(); } };
const gruppeSetze = (s, v) => [...$(s).children].forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
function seiteVerlauf() {
  buche(); const h = (TAGE[tagNr()] || 0) / 60, z = E.zielMin, r = Math.min(1, h / z), u = 2 * Math.PI * 50, n = serie(), tage = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return { t: d.toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2), m: (TAGE[tagNr(d)] || 0) / 60, heute: i === 6 }; }), mx = Math.max(z, ...tage.map(x => x.m)), pr = Object.entries(LERN).filter(([, x]) => x[0] >= 4 && x[1] / x[0] > .08).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]).slice(0, 5), st = STUECKE.concat(eigene).reduce((a, s) => a + bester(s), 0);
  $('#s-verlauf').innerHTML = `<h1>Fortschritt</h1><div class="karte ziel"><svg viewBox="0 0 124 124" role="img" aria-label="${Math.floor(h)} von ${z} Minuten"><circle cx="62" cy="62" r="50" stroke="rgba(255,255,255,.13)"/>${r > .005 ? `<circle cx="62" cy="62" r="50" stroke="#4aa3ff" stroke-dasharray="${u * r} ${u}" transform="rotate(-90 62 62)"/>` : ''}<text x="62" y="70">${Math.floor(h)} min</text></svg><div><strong>${r >= 1 ? 'Tagesziel geschafft' : `Noch ${Math.ceil(z - h)} Minuten bis zum Tagesziel`}</strong><small>${n ? `${n} ${n === 1 ? 'Tag' : 'Tage'} in Folge geübt` : 'Heute beginnt deine Serie'}${st ? `, ${st} ${st === 1 ? 'Stern' : 'Sterne'} gesammelt` : ''}</small></div></div>
  <h2>Tagesziel</h2><div class="wahl" id="vZ"></div><h2>Letzte sieben Tage</h2><div class="karte woche">${tage.map(x => `<div class="${x.heute ? 'heute' : ''}"><span class="${x.m >= 1 ? 'da' : ''}" style="height:${Math.max(4, x.m / mx * 82)}%">${x.m >= 1 ? `<em>${Math.round(x.m)}</em>` : ''}</span>${x.t}</div>`).join('')}</div>
  <h2>Knifflige Tasten</h2>${pr.length ? `<div class="karte liste">${pr.map(([m, [a, f]]) => `<div class="zeile"><span class="taste">${name(+m, E.namen)}<small style="font-weight:400">Oktave ${Math.floor(m / 12) - 1}</small></span><span class="balken"><i style="width:${f / a * 100}%"></i></span><small>${Math.round(f / a * 100)} % falsch</small></div>`).join('')}</div>` : '<p class="leer">Sobald du ein paar Stücke gespielt hast, siehst du hier, welche Tasten dir schwerfallen.</p>'}${FUSS}`;
  gruppe($('#vZ'), [5, 10, 20, 30].map(x => [String(x), x + ' min']), String(z), v => { E.zielMin = +v; sichere(); seiteVerlauf(); });
}
const SEITEN = { start: zeigeListe, ueben: seiteUeben, klavier: seiteKlavier, verlauf: seiteVerlauf, mehr: () => einstellungen($('#s-mehr')) }, NAMEN = [['start', 'Stücke'], ['ueben', 'Üben'], ['klavier', 'Klavier'], ['verlauf', 'Fortschritt'], ['mehr', 'Optionen']];
function neuZeigen() { if (seite === 'start') SEITEN[reiter](); }
function wechsle(k, neuer) {
  if (!neuer) return $('#seiten').scrollTo({ top: 0, behavior: 'smooth' }); const von = NAMEN.findIndex(x => x[0] === reiter), nach = NAMEN.findIndex(x => x[0] === k); $('#s-' + reiter).hidden = true; reiter = k; const el = $('#s-' + k); el.hidden = false; $('#seiten').scrollTo(0, 0); SEITEN[k](); el.style.setProperty('--von', nach > von ? 1 : -1); el.classList.remove('rein'); void el.offsetWidth; el.classList.add('rein'); setTimeout(() => el.classList.remove('rein'), 320);
}
const leiste = new Leiste($('#reiter'), NAMEN, wechsle);
// Wischen über die Seite wechselt ebenfalls den Reiter
{ let w = null; const s = $('#seiten'); s.addEventListener('touchstart', e => { const t = e.touches[0]; w = e.touches.length > 1 || e.target.closest('input') || t.clientX < 26 || t.clientX > innerWidth - 26 ? null : { x: t.clientX, y: t.clientY, t: e.timeStamp }; }, { passive: true }); s.addEventListener('touchend', e => { if (!w) return; const t = e.changedTouches[0], dx = t.clientX - w.x, dy = t.clientY - w.y; if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 2 && e.timeStamp - w.t < 650) { const i = leiste.i + (dx < 0 ? 1 : -1); if (i >= 0 && i < NAMEN.length) leiste.setze(i, true); } w = null; }, { passive: true }); }

/* ---------- Tippen, Streichen und Spulen ---------- */
function tasten(cv, b) {
  const f = new Map(), luft = new Map(); let mitte = null; const ort = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  // Verhindert Lupe, Textauswahl und Zoom beim Gedrückthalten auf dem iPhone
  cv.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  const spuleAus = () => { if (!P.spult) return; P.spult = false; mitte = null; neu(P.t); if (P.lief) { P.lief = false; los(); } else zeigeStart(); $('#sprung').classList.remove('da'); };
  cv.addEventListener('pointerdown', async e => {
    e.preventDefault(); const [x, y] = ort(e), m = b.treffer(x, y); try { cv.setPointerCapture(e.pointerId); } catch { }
    if (m === null) { luft.set(e.pointerId, { y, y0: y, t: e.timeStamp }); if (cv.id === 'roll' && luft.size > 1 && !P.spult) { P.spult = true; P.lief = P.laeuft; halt(); klang.stille(); $('#start-knopf').hidden = true; } mitte = null; return; }
    f.set(e.pointerId, { m, x, y }); if (!klang.ctx || klang.ctx.state !== 'running') await klang.wecken(); if (f.get(e.pointerId)?.m === m) auf(m, 84, true);
  });
  cv.addEventListener('pointermove', e => {
    const [x, y] = ort(e), l = luft.get(e.pointerId);
    if (l) { l.y = y; if (!P.spult) return; const n = [...luft.values()].reduce((a, q) => a + q.y, 0) / luft.size; if (mitte && mitte.n === luft.size) spule((n - mitte.y) * (luft.size > 2 ? 8 : 1), luft.size > 2); mitte = { y: n, n: luft.size }; return; }
    const a = f.get(e.pointerId); if (!a || !E.gleiten) return; const k = Math.max(1, Math.ceil(Math.hypot(x - a.x, y - a.y) / (b.b * .4)));
    // Bei schnellem Streichen alle Tasten dazwischen mitnehmen
    for (let i = 1; i <= k; i++) { const m = b.treffer(a.x + (x - a.x) * i / k, Math.max(b.y + 1, a.y + (y - a.y) * i / k)); if (m === a.m) continue; if (a.m !== null) ab(a.m); a.m = m; if (m !== null) auf(m, 80, true); } a.x = x; a.y = y;
  });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => {
    const a = f.get(e.pointerId); if (a) { if (a.m !== null) ab(a.m); f.delete(e.pointerId); return; } const l = luft.get(e.pointerId); if (!l) return; luft.delete(e.pointerId); mitte = null;
    if (P.spult) { if (!luft.size) spuleAus(); } else if (cv.id === 'roll' && t === 'pointerup' && Math.abs(l.y - l.y0) < 10 && e.timeStamp - l.t < 400) P.laeuft ? halt() : los();
  });
  cv.addEventListener('contextmenu', e => e.preventDefault());
}
/** Zwei Finger folgen den Noten genau, drei Finger spulen achtmal so schnell */
function spule(px, schnell) { const pps = bild.y / 3.2; P.t = Math.max(-VOR, Math.min(P.s.dauer, P.t + px / pps)); const s = Math.max(0, P.t), g = Math.floor(s / 60), d = $('#sprung'); d.textContent = `${schnell ? '» ' : ''}${g}:${(s % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`; d.classList.add('da'); }
tasten($('#roll'), bild); tasten($('#froll'), fbild);

/* ---------- Werkzeuge: Klang, Buchstaben, Streichen ---------- */
const proz = w => Math.round(w * 100) + ' %', WERK = {
  halten: ['Sustain', ZEICHEN.halten], hall: ['Ambience', ZEICHEN.hall], glanz: ['Brilliance', ZEICHEN.glanz], zeigNamen: ['Namen', ZEICHEN.namen], gleiten: ['Gleiten', ZEICHEN.gleiten],
};
function werkStand() { document.querySelectorAll('[data-werk]').forEach(b => { const k = b.dataset.werk, an = typeof E[k] === 'object' ? E[k].an : E[k]; b.setAttribute('aria-pressed', an); }); }
document.querySelectorAll('.kapsel:not(#eAuswahl)').forEach(el => { el.insertAdjacentHTML('beforeend', Object.entries(WERK).map(([k, [n, z]]) => `<button class="werk" data-werk="${k}" aria-label="${n}">${z}</button>`).join('')); });
document.querySelectorAll('[data-werk]').forEach(b => {
  const k = b.dataset.werk, wert = typeof E[k] === 'object', um = () => { if (wert) { E[k].an = !E[k].an; effekte(); } else E[k] = !E[k]; sichere(); werkStand(); melde(k === 'gleiten' ? (E.gleiten ? 'Gleiten an: Zieh den Finger über die Tasten' : 'Tasten einzeln') : k === 'zeigNamen' ? (E.zeigNamen ? 'Buchstaben an' : 'Buchstaben aus') : `${WERK[k][0]} ${E[k].an ? 'an, halten zum Einstellen' : 'aus'}`, 2700); };
  if (!wert) { b.onclick = um; return; }
  regler(b, { von: k === 'glanz' ? -1 : .05, bis: 1, schritt: .05, name: WERK[k][0], zeig: w => k === 'glanz' ? (w > 0 ? '+' : '') + Math.round(w * 10) : proz(w), lies: () => E[k].w, setz: w => { E[k].w = w; E[k].an = true; effekte(); sichere(); werkStand(); }, tipp: um });
});
regler($('.tempo'), { von: .25, bis: 1.5, schritt: .01, name: 'Tempo', zeig: proz, lies: () => P.tempo, setz: w => { P.tempo = w; tempo(0); merke('tempo:' + P.s.id, w); } });
werkStand();

// Nach einem Anruf oder App-Wechsel hält das iPhone den Ton an, die nächste Berührung weckt ihn wieder
addEventListener('touchend', () => { if (klang.ctx && klang.ctx.state !== 'running') klang.wecken(); }, { passive: true });

/* ---------- Bildschleife ---------- */
let vorher = 0; const pos = $('#pos'); let zieht = false;
function schleifeBild(z) { requestAnimationFrame(schleifeBild); const dt = Math.min(.05, (z - vorher) / 1000); vorher = z; malen(dt); }
function malen(dt) {
  const nun = performance.now();
  if (seite === 'spieler') {
    const t = new Map(), s = P.s, st = P.modus === 'lernen' && !P.spult ? P.schritte[P.i] : null, takt = imTakt();
    const nah = sichtbar(s, P.t - 1.2, P.t + 9); for (const n of nah) { if (n.t > P.t + .001) break; if (n.t + n.d > P.t && !(ueben() && P.haende.includes(n.h) && st && n.t >= st.t) && (P.haende.includes(n.h) || (ueben() && mitspielen())) && P.t >= 0 && P.urteil.get(n) !== 'verpasst') t.set(n.m, { h: n.h, warte: takt && P.haende.includes(n.h) && !P.urteil.has(n) }); }
    if (takt) { const b = 60 / (s.bpm || 100), z = Math.ceil(-P.t / b - .001), e = $('#zahl'), txt = P.laeuft && P.t < 0 && P.a === null && z <= 4 ? String(z) : ''; if (e.textContent !== txt) e.textContent = txt; P.zettel = P.zettel.filter(q => nun - q.ab < 800); }
    if (st && P.t >= st.t - .001) for (const n of st.n) t.set(n.m, { h: n.h, warte: !P.hits.has(n.m) });
    for (const [m, v] of P.vor) { if (nun > v.bis) P.vor.delete(m); else t.set(m, { h: v.h, vor: (nun - v.ab) / (v.bis - v.ab) }); }
    for (const m of P.gedrueckt) if (!t.has(m)) t.set(m, { h: 'X' }); for (const [m, a] of P.falsch) { if (nun - a > 700 && !P.gedrueckt.has(m)) P.falsch.delete(m); else t.set(m, { h: 'F' }); }
    bild.male({ t: P.t, noten: nah, takte: s.takte, tasten: t, matt: h => !P.haende.includes(h), farbe: takt ? n => { const u = P.urteil.get(n); return !u ? null : u === 'verpasst' ? '#555b69' : '#ffffff'; } : null, zettel: takt ? P.zettel : null, namen: E.zeigNamen, art: E.namen, dt, schleife: P.a === null && P.b === null ? null : [P.a ?? 0, P.b] }); if (E.notenband) band($('#band'), { t: P.t, noten: nah, takte: s.takte, bpm: s.bpm || 100, matt: h => !P.haende.includes(h), an: n => n.t + n.d > P.t, F: FARBE }); if (!zieht) pos.value = Math.max(0, P.t / s.dauer * 1000);
  } else if (seite === 'editor') W.male(dt);
  else if (seite === 'frei') { F.t += dt; const t = new Map(); for (const [m, n] of F.offen) t.set(m, { h: n.h }); fbild.male({ wackel: F.bearbeitet, t: F.t, noten: F.noten, tasten: t, namen: E.zeigNamen, art: E.namen, dt, richtung: 'hoch', fenster: 4 }); if (F.nimmt) freiInfo(); }
  else if (seite === 'kalib' && K.b) { const t = new Map(); if (K.k?.ziel != null) t.set(K.k.tasten[K.k.i], { h: 'R', warte: true }); else if (!K.k) t.set(60, { h: 'X' }); K.b.male({ t: 0, noten: [], tasten: t, namen: false, art: E.namen, dt }); }
}
requestAnimationFrame(schleifeBild);
pos.addEventListener('input', () => { zieht = true; if (P.laeuft) { P.lief = true; halt(); } neu(pos.value / 1000 * P.s.dauer); }); pos.addEventListener('change', () => { zieht = false; if (P.lief) { P.lief = false; los(); } });

/* ---------- Wechsel zwischen Leiste und Vollbild ---------- */
const VOLL = { editor: '#editor', spieler: '#spieler', frei: '#frei', quiz: '#quiz', kalib: '#kalib' };
function zeige(v) { seite = v; for (const k in VOLL) $(VOLL[k]).hidden = k !== v; if (v === 'start') { document.body.classList.remove('voll'); $('#spieler').classList.remove('da'); $('#frei').classList.remove('da'); $('#editor').classList.remove('da'); auftritt++; $('#vorhang').className = ''; document.documentElement.classList.remove('im-spiel'); farbe('#15304c'); } else if (v === 'quiz' || v === 'kalib') document.body.classList.add('voll'); if (v !== 'start' && !imRahmen && history.state !== 'drin') history.pushState('drin', ''); }
function schliesse() { halt(); W.halt(); klang.stille(); if (F.nimmt) { F.nimmt = false; mikro.fertig().catch(() => { }); } mikro.stop(); quiz.stop(); K.k = K.b = null; mikro.setzeProfil(profil()?.werte || null); P.gedrueckt.clear(); buche(); zeige('start'); SEITEN[reiter](); }
function zurueck() { if (!imRahmen && history.state === 'drin') history.back(); else schliesse(); } addEventListener('popstate', () => { if (seite === 'editor' && (W.anders || ausSpieler)) { history.pushState('drin', ''); return ED.raus(); } zu(); if (seite !== 'start') schliesse(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { halt(); W.halt(); klang.stille(); buche(); } });
let gr; addEventListener('resize', () => { clearTimeout(gr); gr = setTimeout(() => { if (seite === 'start') { document.querySelectorAll('.stueck canvas').forEach(c => { const s = finde(c.closest('.stueck').querySelector('[data-stueck]').dataset.stueck); if (s) vorschau(c, s); }); malMini(); } else if (seite === 'quiz') quiz.zeichne(); }, 120); if (seite === 'frei') freiBereich(); });
addEventListener('keydown', e => { if (seite !== 'editor' || blatt.open) return; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(); if (c && k === 'z') { e.preventDefault(); W.schritt(e.shiftKey ? 1 : -1); } else if (c && k === 'y') { e.preventDefault(); W.schritt(1); } else if (k === 'delete' || k === 'backspace') { if (W.wahl.size) W.loesche(); } else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); W.spiele(); } });
addEventListener('keydown', e => { if (e.code === 'Space' && seite === 'spieler' && !blatt.open && e.target.tagName !== 'BUTTON') { e.preventDefault(); P.laeuft ? halt() : los(); } });
// Zoomen ausschalten: Safari beachtet die Angabe im Kopf der Seite nicht
for (const t of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false }); document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false }); addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
// Der blaue Rahmen zeigt nur bei Tastaturbedienung, wo man ist
addEventListener('keydown', e => { if (e.key === 'Tab') document.documentElement.classList.add('tastatur'); }); addEventListener('pointerdown', () => document.documentElement.classList.remove('tastatur'), true);
const TU = { stift: () => bearbeiteStueck(P.s, Math.max(0, P.t - 1), true), einspielen, rolandSuche: () => midi.start().then(() => setTimeout(rolandFeld, 700)).catch(() => { }), rolandMetro: () => { RO.metronom(); rolandFeld(); }, optionen, frei, zurueck, aufnahme, kalibriere, eingabe: eingabeBlatt, notenband: () => { E.notenband = !E.notenband; sichere(); zeigeBand(); }, import: () => $('#datei').click(), play: () => P.laeuft ? halt() : los(), anfang: () => { P.pause = false; neu(P.a !== null ? P.a - .6 : -anlauf()); }, langsamer: () => tempo(-.05), schneller: () => tempo(.05), vorspielen, weiter: () => { if (!P.laeuft) los().then(() => weiter(false)); else weiter(false); }, tiefer: () => verschiebe(-7), hoeher: () => verschiebe(7), bearbeiten: () => bearbeite(!F.bearbeitet), lageZurueck: () => { delete E.freiLage[lageArt()]; sichere(); freiBereich(); }, lageFertig: () => bearbeite(false) };
document.addEventListener('click', e => { const b = e.target.closest('[data-tu],[data-stueck],[data-menue],[data-uebung],[data-klavier],[data-kmenue]'); if (!b) return; const d = b.dataset; if (d.tu) TU[d.tu](); else if (d.stueck) spiele(finde(d.stueck)); else if (d.menue) menue(finde(d.menue)); else if (d.uebung) uebungBlatt(d.uebung); else if (d.kmenue) klavierMenue(d.kmenue); else { E.klavier = d.klavier; sichere(); mikro.setzeProfil(profil()?.werte || null); seiteKlavier(); } });

playBild(); zeigeBand();
// Eigene Stücke zuerst laden, damit die Liste nur einmal erscheint
let gezeigt = false; const erst = () => { gezeigt = true; neuZeigen(); $('#seiten').classList.add('da'); }; const uhr1 = setTimeout(erst, 600);
tx('readonly', o => o.getAll()).then(l => { eigene = l.reverse(); if (!gezeigt || l.length) { clearTimeout(uhr1); erst(); } }).catch(() => { clearTimeout(uhr1); if (!gezeigt) erst(); });
if (!imRahmen && history.state === 'drin') history.replaceState(null, '');
if (!imRahmen && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
if (location.hostname === '127.0.0.1') window.__S = { W, P, F, E, K, auf, ab, mikro, klang, quiz, leiste, TAGE, midi };
