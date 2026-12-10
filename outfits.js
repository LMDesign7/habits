/* ═══ Outfits — références de vêtements ═══
   Les pièces que Lucas veut garder sous la main pour les racheter ou les
   prendre dans une autre couleur. C'est Claude qui les ajoute : la photo
   portée devient un rendu « mannequin invisible » (outfits/<id>.webp),
   et la fiche va dans outfits/outfits.json. Rien à saisir dans l'app.

   Fiche : { id, nom, marque, categorie, taille, prix, lien,
             couleurs:[déjà], envies:[à prendre], note, image, ajoute } */
window.Outfits = (() => {
const CATS = ['Hauts', 'Pulls', 'Vestes', 'Bas', 'Chaussures', 'Accessoires'];
let items = null, cat = 'Toutes', charge = false;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

async function charger(){
  if (charge) return; charge = true;
  try {
    const r = await fetch('/outfits/outfits.json', { cache: 'no-cache' });
    items = r.ok ? await r.json() : [];
  } catch (e) { items = items || []; }
  // Les plus récentes d'abord.
  items.sort((a, b) => String(b.ajoute || '').localeCompare(String(a.ajoute || '')));
  charge = false;
  render();
}

function render(){
  const grid = document.getElementById('ofGrid'); if (!grid) return;
  if (items === null) { charger(); return; }
  const n = items.length;
  document.getElementById('ofSub').textContent = n ? `${n} pièce${n > 1 ? 's' : ''} à garder` : 'Tes pièces préférées, à racheter';

  // Filtres : seulement les catégories qui existent vraiment.
  const presentes = CATS.filter(c => items.some(i => i.categorie === c));
  if (!presentes.includes(cat)) cat = 'Toutes';
  const chips = document.getElementById('ofChips');
  chips.innerHTML = presentes.length > 1
    ? ['Toutes', ...presentes].map(c => `<button class="rp-chip${c === cat ? ' on' : ''}" onclick="Outfits.filtrer('${c}')">${c}</button>`).join('')
    : '';

  if (!n) {
    grid.innerHTML = `<div class="of-empty">
      <svg width="44" height="44" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 6.2a1.7 1.7 0 1 1 1.7-1.7c0 1-.9 1.4-1.7 2.1v.9M11 7.5l-7.6 5.4c-.8.6-.4 1.8.6 1.8h14c1 0 1.4-1.2.6-1.8L11 7.5z"/></svg>
      <p>Envoie à Claude une photo de toi avec la pièce. Elle arrive ici, détourée, prête à être rachetée.</p>
    </div>`;
    return;
  }
  const liste = cat === 'Toutes' ? items : items.filter(i => i.categorie === cat);
  grid.innerHTML = '<div class="of-grid">' + liste.map(i => `
    <button class="of-card" onclick="Outfits.ouvrir('${esc(i.id)}')">
      <div class="of-img"><img src="/${esc(i.image)}" alt="${esc(i.nom)}" loading="lazy" decoding="async"></div>
      <div class="of-meta">
        <div class="of-nom">${esc(i.nom)}</div>
        <div class="of-marque">${esc(i.marque || '')}</div>
      </div>
    </button>`).join('') + '</div>';
}

function filtrer(c){ cat = c; render(); }

function pastilles(titre, arr){
  if (!arr || !arr.length) return '';
  return `<div class="of-row"><span class="of-k">${titre}</span><span class="of-tags">${arr.map(c => `<span class="of-tag">${esc(c)}</span>`).join('')}</span></div>`;
}

function ouvrir(id){
  const i = items.find(x => x.id === id); if (!i) return;
  const lignes = [
    i.marque && `<div class="of-row"><span class="of-k">Marque</span><span>${esc(i.marque)}</span></div>`,
    i.taille && `<div class="of-row"><span class="of-k">Taille</span><span>${esc(i.taille)}</span></div>`,
    i.prix && `<div class="of-row"><span class="of-k">Prix</span><span>${esc(i.prix)}</span></div>`,
    pastilles('J\'ai', i.couleurs),
    pastilles('À prendre', i.envies),
  ].filter(Boolean).join('');
  document.getElementById('ofFiche').innerHTML = `
    <div class="of-big"><img src="/${esc(i.image)}" alt="${esc(i.nom)}"></div>
    <h2>${esc(i.nom)}</h2>
    ${i.note ? `<p class="modal-desc">${esc(i.note)}</p>` : ''}
    <div class="of-table">${lignes}</div>
    ${i.lien ? `<a class="save-btn of-link" href="${esc(i.lien)}" target="_blank" rel="noopener">Voir le produit</a>` : ''}
    <button class="ghost-btn" onclick="Outfits.fermer()">Fermer</button>`;
  document.getElementById('outfitOverlay').classList.add('open');
}
function fermer(){ document.getElementById('outfitOverlay').classList.remove('open'); }

document.getElementById('outfitOverlay')?.addEventListener('click', e => {
  if (e.target.id === 'outfitOverlay') fermer();
});

return { render, filtrer, ouvrir, fermer, recharger: () => { items = null; render(); } };
})();
