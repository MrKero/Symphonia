// Symphonia – Symbole der Werkzeuge und der senkrechte Regler beim Gedrückthalten
const S = (i, v = '0 0 24 24') => `<svg viewBox="${v}">${i}</svg>`;
// Handrücken mit Daumen rechts: linke Hand. Gespiegelt: rechte Hand.
const HAND = 'M6.200 21c-1.700-1.500-2.700-3.500-2.700-5.800V8.700a1.200 1.200 0 0 1 2.400 0V12 5.400a1.250 1.250 0 0 1 2.500 0V11.500 4a1.250 1.250 0 0 1 2.500 0V11.500 5.200a1.250 1.250 0 0 1 2.500 0V14l2.600-2.900a1.450 1.450 0 0 1 2.300 1.750L14.500 18.500c-.6 1-1.200 1.800-1.900 2.500z';
const hand = (kl, x, sp) => `<path class="${kl}" d="${HAND}" transform="translate(${x} 0)${sp ? ' translate(22 0) scale(-1 1)' : ''}" fill="currentColor" fill-opacity=".28" stroke-width="1.5"/>`;
export const ZEICHEN = {
  links: S(hand('hl', 1), '0 0 24 24') + '<span class="nurvor">Links</span>', rechts: S(hand('hr', 1, true)) + '<span class="nurvor">Rechts</span>', beide: S(hand('hl', 0) + hand('hr', 20, true), '0 0 42 24') + '<span class="nurvor">Beide</span>',
  schleife: S('<path d="M17 3l3.500 3.500L17 10M3.500 11.500V10A3.500 3.500 0 0 1 7 6.500h13M7 21l-3.500-3.500L7 14M20.500 12.500V14a3.500 3.500 0 0 1-3.500 3.500H4"/>'),
  halten: S('<path d="M3 9h18M8 9v4.500a4 4 0 0 0 8 0V9M12 17.500V21M7 21h10M5 5h14" />'), hall: S('<circle cx="6" cy="12" r="2.200" fill="currentColor"/><path d="M10.500 7.500a6.500 6.500 0 0 1 0 9M14 5a10 10 0 0 1 0 14M17.500 2.800a14 14 0 0 1 0 18.400"/>'), glanz: S('<path d="M11 3l1.900 5.600L18.500 11l-5.600 2.200L11 19l-1.900-5.800L3.500 11l5.600-2.400zM19 15.500l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8z"/>'),
  namen: S('<path d="M2.500 18L7 6l4.500 12M4 14h6M14 6v12h3.500a3.200 3.200 0 0 0 .5-6.300A2.900 2.900 0 0 0 17 6zM14 11.700h3.500"/>'), gleiten: S('<path d="M3 6h15M14.500 2.500L18 6l-3.500 3.500M10 21v-8.500a1.500 1.500 0 0 1 3 0V16l4.500 1a2 2 0 0 1 1.500 2V21"/>'),
};
/** Gedrückthalten öffnet ein kleines Menü, Tippen löst die Hauptfunktion aus */
export function haltemenue(el, punkte, tipp) {
  let uhr, auf = false, f = null, p = null; const zu = e => { if (f && !f.contains(e?.target)) { f.remove(); f = null; removeEventListener('pointerdown', zu, true); } };
  const oeffne = () => {
    auf = true; const r = el.getBoundingClientRect(); f?.remove(); f = document.createElement('div'); f.className = 'aufklapp glas'; f.setAttribute('role', 'menu'); for (const [n, tu, an] of punkte()) { const b = document.createElement('button'); b.textContent = n; b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', !!an); b.onclick = () => { zu(); tu(); }; f.append(b); }
    document.body.append(f); f.style.left = Math.max(8, Math.min(innerWidth - f.offsetWidth - 8, r.left + r.width / 2 - f.offsetWidth / 2)) + 'px'; f.style.top = Math.min(innerHeight - f.offsetHeight - 8, r.bottom + 8) + 'px'; addEventListener('pointerdown', zu, true);
  };
  el.addEventListener('pointerdown', e => { auf = false; p = [e.clientX, e.clientY]; clearTimeout(uhr); uhr = setTimeout(oeffne, 380); }); el.addEventListener('pointermove', e => { if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) > 9) clearTimeout(uhr); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, () => clearTimeout(uhr)); el.addEventListener('contextmenu', e => e.preventDefault()); el.addEventListener('click', e => { if (auf) { auf = false; e.preventDefault(); } else tipp(); });
}
/** Gedrückthalten öffnet einen senkrechten Regler. Der Finger kann direkt weiterziehen. */
export function regler(el, o) {
  let uhr, fenster = null, start = null, auf = false;
  const rund = w => Math.max(o.von, Math.min(o.bis, Math.round(w / o.schritt) * o.schritt)), zeige = () => { const w = o.lies(); fenster.querySelector('b').textContent = o.zeig(w); fenster.querySelector('i').style.height = (w - o.von) / (o.bis - o.von) * 100 + '%'; };
  const zu = e => { if (fenster && !fenster.contains(e?.target)) { fenster.remove(); fenster = null; removeEventListener('pointerdown', zu, true); } };
  const ziehe = y => { o.setz(+rund(start.w + (start.y - y) / 170 * (o.bis - o.von)).toFixed(3)); zeige(); };
  function oeffne(y) {
    auf = true; const r = el.getBoundingClientRect(); fenster?.remove(); fenster = document.createElement('div'); fenster.className = 'regler glas'; fenster.setAttribute('role', 'slider'); fenster.setAttribute('aria-label', o.name); fenster.innerHTML = '<b></b><div class="bahn"><i></i></div><span></span>'; fenster.querySelector('span').textContent = o.name; document.body.append(fenster);
    fenster.style.left = Math.max(8, Math.min(innerWidth - 84, r.left + r.width / 2 - 38)) + 'px'; fenster.style.top = Math.max(8, Math.min(innerHeight - 260, r.bottom + 8)) + 'px'; start = { y, w: o.lies() }; zeige(); addEventListener('pointerdown', zu, true);
    const f = fenster; f.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); f.onpointerdown = e => { f.setPointerCapture(e.pointerId); const b = f.querySelector('.bahn').getBoundingClientRect(); if (e.clientY >= b.top && e.clientY <= b.bottom) { o.setz(+rund(o.von + (b.bottom - e.clientY) / b.height * (o.bis - o.von)).toFixed(3)); zeige(); } start = { y: e.clientY, w: o.lies() }; f.onpointermove = q => ziehe(q.clientY); }; f.onpointerup = f.onpointercancel = () => f.onpointermove = null;
  }
  el.addEventListener('pointerdown', e => { auf = false; start = { x: e.clientX, y: e.clientY }; clearTimeout(uhr); uhr = setTimeout(() => { try { el.setPointerCapture(e.pointerId); } catch { } oeffne(start.y); }, 380); });
  el.addEventListener('pointermove', e => { if (auf && fenster) ziehe(e.clientY); else if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 9) clearTimeout(uhr); });
  el.addEventListener('touchmove', e => { if (auf && e.cancelable) e.preventDefault(); }, { passive: false }); el.addEventListener('contextmenu', e => e.preventDefault());
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, e => { if (t === 'pointerleave' && auf) return; clearTimeout(uhr); if (t !== 'pointerleave') start = null; });
  // Klick nach dem Halten schlucken
  el.addEventListener('click', e => { if (auf) { auf = false; e.stopPropagation(); e.preventDefault(); } else o.tipp?.(); }, true);
}
