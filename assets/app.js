// Menu: su telefono si apre sopra la pagina; su schermo grande si chiude o riapre (scelta ricordata).
const root = document.body.dataset.root;
const btn = document.querySelector('.menu-btn');
const side = document.getElementById('sidebar');
const NAV = 'neurostudio-menu', html = document.documentElement;
const wide = () => matchMedia('(min-width: 821px)').matches;
let prefDoc = null; // su claude.ai localStorage non sopravvive al ricaricamento: la scelta va anche nel db privato
const setClosed = (closed, save) => {
  html.classList.toggle('nav-closed', closed);
  if (wide()) btn.setAttribute('aria-expanded', String(!closed));
  if (!save) return;
  try { localStorage.setItem(NAV, closed ? 'chiuso' : 'aperto'); } catch { /* storage non disponibile */ }
  prefDoc?.set({ menu: closed ? 'chiuso' : 'aperto' }).catch(() => {});
};
if (wide()) btn.setAttribute('aria-expanded', String(!html.classList.contains('nav-closed')));
btn.addEventListener('click', () => {
  if (wide()) { setClosed(!html.classList.contains('nav-closed'), true); return; }
  const open = side.classList.toggle('open');
  btn.setAttribute('aria-expanded', open);
});
(async () => {
  if (!window.claude?.use) return;
  const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]).catch(() => [null, null]);
  const uid = db && await user?.id().catch(() => null);
  if (!uid) return;
  prefDoc = db.collection('data/users/' + uid).doc('preferenze');
  const snap = await prefDoc.get().catch(() => null);
  const v = snap && (typeof snap.data === 'function' ? snap.data() : snap);
  if (v && v.menu) setClosed(v.menu === 'chiuso', false);
})();
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && side.classList.contains('open')) {
    side.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    btn.focus();
  }
});

// La ricerca è in cerca.js.

// Home: apre il gruppo indicato nell'URL (#neurologia, #psichiatria, #domande).
const openFromHash = () => {
  const el = location.hash && document.getElementById(location.hash.slice(1));
  if (el && el.tagName === 'DETAILS') { el.open = true; el.scrollIntoView(); }
};
openFromHash();
window.addEventListener('hashchange', openFromHash);

// Capitoli con riquadri "Primo studio": un pulsante li nasconde per il ripasso (scelta ricordata).
if (document.querySelector('#testo .c-studio')) {
  const KEY = 'neurostudio-ripasso', b = document.createElement('button');
  const set = (on) => { html.classList.toggle('solo-ripasso', on); b.textContent = on ? 'Mostra Primo studio' : 'Nascondi Primo studio'; b.setAttribute('aria-pressed', String(on)); };
  b.type = 'button'; b.className = 'studio-btn';
  try { set(localStorage.getItem(KEY) === '1'); } catch { set(false); }
  b.addEventListener('click', () => { const on = !html.classList.contains('solo-ripasso'); set(on); try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* storage non disponibile */ } });
  document.querySelector('#testo h1')?.after(b);
}
