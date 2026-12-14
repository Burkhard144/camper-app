// Camper App – Übergang zum Navi-Teil (Kopie der Reise-Navi in navi/)
// „Route“ auf einer Ort-Karte und Reise → Navigation öffnen die Navi; das Ziel wird über localStorage übergeben.
{
const A = window.App;
function openNavi(target) {
  try { if (target) localStorage.setItem('camperNaviTarget', JSON.stringify(target)); else localStorage.removeItem('camperNaviTarget'); } catch (e) {}
  A.toast('Navigation wird geöffnet …', 1500);
  location.href = 'navi/index.html' + (location.search || '');
}
A.routeTo = pl => openNavi({ lat: pl.lat, lon: pl.lon, name: pl.name || '', sub: pl.sub || pl.kind || '' });
A.tools.route = () => openNavi(null);
A.$('#toNavi').addEventListener('click', () => openNavi(null));
}
