// Menu mobile e apertura dei gruppi della home (la ricerca è in cerca.js)
const root = document.body.dataset.root;
const btn = document.querySelector('.menu-btn');
const side = document.getElementById('sidebar');
btn.addEventListener('click', () => {
  const open = side.classList.toggle('open');
  btn.setAttribute('aria-expanded', open);
});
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
