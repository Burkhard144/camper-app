// Camper App – ausführliches Wetter, alles kostenlos und ohne Schlüssel:
//  Open-Meteo (Vorhersage 16 Tage, 48 Stunden, Regen der nächsten 2 Stunden, Luftqualität, Pollen) – CC BY 4.0
//  Deutscher Wetterdienst über Bright Sky (amtliche Unwetterwarnungen, nur Deutschland)
(() => {
const A = window.App, { esc, $, toast } = A;
const WMO = A.WMO;
const dec = v => String(Math.round(v)).replace('-', '−');
const de1 = v => (Math.round(v * 10) / 10).toString().replace('.', ',').replace('-', '−');
// Windrichtung als Kürzel; in anderen Sprachen deren Kürzel (Sprachpaket: „Windrichtung NO“ → „NE“ …)
const DIR = d => { const k = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'][Math.round(((d % 360) + 360) % 360 / 45) % 8], x = window.I18N ? I18N.t('Windrichtung ' + k) : ''; return x && x !== 'Windrichtung ' + k ? x : k; };
const hm = s => s ? s.slice(11, 16) : '–';
const hrs = sec => { const h = Math.floor(sec / 3600), m = Math.round(sec % 3600 / 60); return h + ' h' + (m ? ' ' + m + ' min' : ''); };
const dayName = (ds, i) => i === 0 ? 'Heute' : i === 1 ? 'Morgen' : new Date(ds + 'T12:00:00').toLocaleDateString(I18N.loc, { weekday: 'short', day: 'numeric', month: 'numeric' });

document.head.insertAdjacentHTML('beforeend', `<style>
.wxn{display:flex;align-items:center;gap:14px}
.wxn .big{font-size:58px;color:#F59E0B}
.wxn b{font-size:46px;line-height:1;color:var(--deep)}
.wxc{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.wxc span{display:inline-flex;align-items:center;gap:4px;padding:5px 9px;border-radius:12px;background:rgba(31,127,219,.09);font-weight:700;font-size:13px;color:var(--deep)}
.wxc .ms{font-size:17px}
.wwarn{border-left:6px solid #F59E0B;padding:9px 12px;border-radius:12px;background:#fff7e6;margin:8px 0}
.wwarn.moderate{border-color:#FF7A00;background:#fff0e0}.wwarn.severe{border-color:#D32F2F;background:#fde8e6}.wwarn.extreme{border-color:#7B1FA2;background:#f3e5f5}
.wwarn b{display:block;color:#5a2b00}.wwarn small{display:block;color:#5d6b7a;margin-top:3px}
.wtip{display:flex;gap:10px;align-items:flex-start;padding:7px 0;border-bottom:1px solid rgba(31,127,219,.1)}.wtip:last-child{border:0}
.wtip .ms{color:var(--acc);font-size:24px;flex:none}
.hstrip{display:flex;gap:8px;overflow-x:auto;padding:4px 2px 10px;scroll-snap-type:x proximity}
.hstrip>div{flex:none;width:66px;text-align:center;padding:8px 4px;border-radius:14px;background:rgba(255,255,255,.7);scroll-snap-align:start}
.hstrip .ms{font-size:26px;color:#F59E0B}.hstrip .n .ms{color:#5c6bc0}
.hstrip b{display:block;font-size:17px;color:var(--deep)}.hstrip small{display:block;font-size:11.5px;color:var(--sub);line-height:1.3}
.hstrip .day{width:auto;padding:8px 6px;background:none;writing-mode:vertical-rl;transform:rotate(180deg);font-weight:800;color:var(--sub);font-size:12px}
.nowc{display:flex;align-items:flex-end;gap:4px;height:64px;margin:8px 0 2px}
.nowc div{flex:1;background:linear-gradient(180deg,#4DB0FA,#1F7FDB);border-radius:5px 5px 2px 2px;min-height:3px}
.nowl{display:flex;justify-content:space-between;font-size:11.5px;color:var(--sub)}
.wday{border-bottom:1px solid rgba(31,127,219,.1)}.wday:last-child{border:0}
.wday>button{all:unset;display:grid;grid-template-columns:84px 32px 1fr auto;gap:8px;align-items:center;width:100%;padding:9px 0;cursor:pointer}
.wday>button .ms{font-size:28px;color:#F59E0B}
.wday .t{font-weight:800;color:var(--deep);white-space:nowrap}.wday .t i{font-style:normal;color:var(--sub);font-weight:700}
.wday small{display:block;color:var(--sub);font-size:12.5px}
.wday .det{display:none;padding:0 0 10px 2px}.wday.open .det{display:block}
.wday.unsure>button{opacity:.78}
.pol{display:grid;grid-template-columns:1fr auto;gap:4px 10px;font-size:14px}
.pol i{font-style:normal;font-weight:800}
</style>`);

const SEV = { minor: ['Wetterwarnung', 'minor'], moderate: ['Markante Wetterwarnung', 'moderate'], severe: ['Unwetterwarnung', 'severe'], extreme: ['Extremes Unwetter', 'extreme'] };
const POLLEN = [['alder_pollen', 'Erle'], ['birch_pollen', 'Birke'], ['grass_pollen', 'Gräser'], ['mugwort_pollen', 'Beifuß'], ['olive_pollen', 'Olive'], ['ragweed_pollen', 'Ambrosia']];
const polLevel = v => v < 1 ? null : v < 10 ? ['gering', '#2E9D52'] : v < 50 ? ['mittel', '#F59E0B'] : ['hoch', '#D32F2F'];
const aqi = v => v <= 20 ? ['gut', '#2E9D52'] : v <= 40 ? ['ordentlich', '#7CB342'] : v <= 60 ? ['mäßig', '#F59E0B'] : v <= 80 ? ['schlecht', '#FF7A00'] : v <= 100 ? ['sehr schlecht', '#D32F2F'] : ['extrem schlecht', '#7B1FA2'];

async function getJSON(u, ms = 15000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); }
}

// ---------- Hinweise fürs Wohnmobil aus den Vorhersagewerten ----------
function tips(w) {
  const h = w.hourly, d = w.daily, out = [];
  const n48 = Math.min(48, h.time.length);
  let gust = 0, gustAt = 0, storm = -1, fog = 1e9, fogAt = 0, rain24 = 0;
  for (let i = 0; i < n48; i++) {
    if (h.wind_gusts_10m[i] > gust) { gust = h.wind_gusts_10m[i]; gustAt = i; }
    if (storm < 0 && h.weather_code[i] >= 95) storm = i;
    if (i < 12 && h.visibility && h.visibility[i] != null && h.visibility[i] < fog) { fog = h.visibility[i]; fogAt = i; }
    if (i < 24) rain24 += h.precipitation[i] || 0;
  }
  const when = i => { const t = h.time[i]; const dd = new Date(t), now = new Date(); const day = dd.getDate() === now.getDate() ? 'heute' : 'morgen'; return day + ' um ' + t.slice(11, 13) + ' Uhr'; };
  if (gust >= 75) out.push(['storm', `<b>Sturm: Böen bis ${dec(gust)} km/h</b> (${when(gustAt)}). Markise einfahren, Dachluken schließen, nicht unter Bäumen stehen. Auf Brücken und freien Strecken langsam – Wohnmobile sind seitenwindempfindlich.`]);
  else if (gust >= 55) out.push(['air', `<b>Starke Böen bis ${dec(gust)} km/h</b> (${when(gustAt)}). Markise einfahren, bei Fahrt auf Seitenwind achten.`]);
  else if (gust >= 40) out.push(['air', `Böen bis ${dec(gust)} km/h (${when(gustAt)}) – Markise lieber einfahren.`]);
  if (storm >= 0) out.push(['thunderstorm', `<b>Gewitter möglich</b> (${when(storm)}). Markise einfahren, nicht unter einzelnen Bäumen stehen.`]);
  const nights = d.temperature_2m_min.slice(0, 3), fr = Math.min(...nights), frI = nights.indexOf(fr);
  if (fr <= -5) out.push(['ac_unit', `<b>Strenger Frost bis ${dec(fr)} °C</b> (${frI === 0 ? 'heute Nacht' : dayName(d.time[frI], frI)}). Heizung anlassen, Wasserleitungen und Tank schützen bzw. entleeren, Gasvorrat prüfen.`]);
  else if (fr <= 0) out.push(['ac_unit', `<b>Frost bis ${dec(fr)} °C</b> (${frI === 0 ? 'heute Nacht' : dayName(d.time[frI], frI)}). Ohne Heizung öffnet der Frostwächter des Boilers – Heizung leicht anlassen oder Wasser ablassen.`]);
  const snow = d.snowfall_sum.slice(0, 3).reduce((a, b) => a + (b || 0), 0);
  if (snow >= 0.5) out.push(['weather_snowy', `<b>Schnee</b> (bis ${de1(snow)} cm in 3 Tagen). Winterreifen, Schneeketten bereitlegen, Dach und Kamin freihalten.`]);
  if (rain24 >= 15) out.push(['water', `<b>Viel Regen</b> (${de1(rain24)} mm in 24 Stunden). Auf befestigtem Untergrund stehen – Wiesen werden weich.`]);
  if (fog < 1000) out.push(['foggy', `<b>Nebel</b>: Sicht nur ${fog < 200 ? 'unter 200' : Math.round(fog / 100) * 100} m (${when(fogAt)}). Langsam fahren, Abblendlicht an.`]);
  const tmax = Math.max(...d.temperature_2m_max.slice(0, 3));
  if (tmax >= 30) out.push(['sunny', `<b>Hitze bis ${dec(tmax)} °C</b>. Schatten suchen, Lüftungsgitter des Kühlschranks frei halten, genug Wasser dabei haben.`]);
  const uv = Math.max(...(d.uv_index_max || []).slice(0, 2).map(v => v || 0));
  if (uv >= 6) out.push(['wb_sunny', `Hoher UV-Index (${de1(uv)}) – Sonnenschutz nicht vergessen.`]);
  return out;
}

async function page(lon, lat, fallback) {
  const body = A.page.open('Wetter', '<p class="muted" style="padding:10px 4px">Wetter wird geladen …</p>');
  const q = `latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}`;
  const fc = `https://api.open-meteo.com/v1/forecast?${q}&timezone=auto&wind_speed_unit=kmh&forecast_days=16&forecast_hours=48&forecast_minutely_15=8`
    + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day'
    + '&minutely_15=precipitation'
    + '&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_gusts_10m,uv_index,visibility,is_day'
    + '&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_min,precipitation_sum,precipitation_hours,precipitation_probability_max,snowfall_sum,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,sunrise,sunset,daylight_duration,sunshine_duration,uv_index_max';
  const aq = `https://air-quality-api.open-meteo.com/v1/air-quality?${q}&timezone=auto&current=european_aqi,${POLLEN.map(p => p[0]).join(',')}`;
  const al = `https://api.brightsky.dev/alerts?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}&tz=Europe/Berlin`;
  const [W, Q, AL, PL] = await Promise.allSettled([getJSON(fc), getJSON(aq, 10000), getJSON(al, 10000), A.revGeo(lat, lon)]);
  if (!A.page.isOpen || $('#pgBody') !== body) return;
  if (W.status !== 'fulfilled') { body.innerHTML = `<div class="box"><p>Das Wetter ist gerade nicht erreichbar. Bitte später noch einmal versuchen.</p><div class="btns"><button class="b3 btn on" id="wxRetry"><span class="ms">refresh</span>Nochmal laden</button></div></div>`; $('#wxRetry').onclick = () => page(lon, lat, fallback); return; }
  const w = W.value, c = w.current, d = w.daily, h = w.hourly, place = (PL.status === 'fulfilled' && PL.value) || fallback || 'Gewählter Ort';
  $('#pgTitle').textContent = place;
  const [ci, ct] = WMO(c.weather_code);
  let html = `<div class="box"><div class="wxn"><span class="ms big">${c.is_day ? ci : ci.replace('sunny', 'bedtime').replace('partly_cloudy_day', 'partly_cloudy_night')}</span><div><b>${dec(c.temperature_2m)}°</b></div><div><div style="font-weight:800;font-size:17px">${ct}</div><small class="muted">gefühlt ${dec(c.apparent_temperature)}° · heute ${dec(d.temperature_2m_max[0])}° / ${dec(d.temperature_2m_min[0])}°</small></div></div>
    <div class="wxc"><span><span class="ms">air</span>Wind ${dec(c.wind_speed_10m)} km/h aus ${DIR(c.wind_direction_10m)}</span><span><span class="ms">storm</span>Böen ${dec(c.wind_gusts_10m)} km/h</span><span><span class="ms">humidity_percentage</span>${dec(c.relative_humidity_2m)} % Feuchte</span>
      <span><span class="ms">compress</span>${dec(c.pressure_msl)} hPa</span><span><span class="ms">cloud</span>${dec(c.cloud_cover)} % Wolken</span>${h.visibility && h.visibility[0] != null ? `<span><span class="ms">visibility</span>Sicht ${h.visibility[0] >= 10000 ? 'über 10 km' : de1(h.visibility[0] / 1000) + ' km'}</span>` : ''}
      <span><span class="ms">wb_twilight</span>${hm(d.sunrise[0])} – ${hm(d.sunset[0])}</span><span><span class="ms">wb_sunny</span>UV ${de1(d.uv_index_max[0] || 0)}</span></div></div>`;
  // Amtliche Warnungen
  if (AL.status === 'fulfilled' && AL.value && AL.value.location) {
    const al = (AL.value.alerts || []).filter(a => !a.expires || new Date(a.expires) > new Date());
    html += `<div class="box"><h3>Amtliche Warnungen <span class="muted" style="font-weight:600">· ${esc(AL.value.location.name || '')}</span></h3>` + (al.length ? al.map(a => { const sv = SEV[a.severity] || SEV.minor;
      const L = k => (I18N.code !== 'de' && a[k + '_en']) || a[k + '_de'];   // DWD-Texte gibt es auch auf Englisch
      return `<div class="wwarn ${sv[1]}"><b>${esc(L('headline') || L('event') || sv[0])}</b>${L('description') ? `<div style="margin-top:4px">${esc(L('description'))}</div>` : ''}${L('instruction') ? `<small>${esc(L('instruction'))}</small>` : ''}<small>${a.onset ? 'ab ' + new Date(a.onset).toLocaleString(I18N.loc, { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}${a.expires ? ' bis ' + new Date(a.expires).toLocaleString(I18N.loc, { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</small></div>`; }).join('')
      : '<p style="margin:2px 0"><span class="ms" style="color:#2E9D52;vertical-align:-5px">verified</span> Zurzeit keine Warnungen des Deutschen Wetterdienstes.</p>') + '</div>';
  } else if (AL.status === 'fulfilled') {
    html += `<div class="box"><h3>Amtliche Warnungen</h3><p style="margin:2px 0">Hier außerhalb Deutschlands – die Warnungen der Wetterdienste in Europa stehen bei MeteoAlarm.</p><a class="osm" href="https://meteoalarm.org" target="_blank" rel="noopener">meteoalarm.org öffnen</a></div>`;
  }
  // Hinweise fürs Wohnmobil
  const tp = tips(w);
  html += `<div class="box"><h3>Fürs Wohnmobil</h3>${tp.length ? tp.map(([ic, t]) => `<div class="wtip"><span class="ms">${ic}</span><div>${t}</div></div>`).join('') : '<p style="margin:2px 0">Keine Besonderheiten in den nächsten Tagen – gutes Reisewetter.</p>'}</div>`;
  // Regen in den nächsten 2 Stunden
  const mq = w.minutely_15 && w.minutely_15.precipitation;
  if (mq && mq.length) {
    const mx = Math.max(0.5, ...mq), first = mq.findIndex(v => v >= 0.1), sum = mq.reduce((a, b) => a + (b || 0), 0);
    html += `<div class="box"><h3>Regen in den nächsten 2 Stunden</h3><p style="margin:2px 0;font-weight:700">${first < 0 ? 'Kein Regen erwartet.' : first === 0 ? `Es regnet – zusammen etwa ${de1(sum)} mm.` : `Regen ab etwa ${w.minutely_15.time[first].slice(11, 16)} Uhr (zusammen ${de1(sum)} mm).`}</p>
      <div class="nowc">${mq.map(v => `<div style="height:${Math.round((v || 0) / mx * 100)}%"></div>`).join('')}</div><div class="nowl"><span>jetzt</span><span>+1 h</span><span>+2 h</span></div></div>`;
  }
  // 48 Stunden
  let lastDay = '';
  html += `<div class="box"><h3>Nächste 48 Stunden</h3><div class="hstrip">` + h.time.map((t, i) => {
    const day = t.slice(0, 10), [ic] = WMO(h.weather_code[i]); let lab = '';
    if (day !== lastDay && i > 0) lab = `<div class="day">${new Date(day + 'T12:00:00').toLocaleDateString(I18N.loc, { weekday: 'long' })}</div>`; lastDay = day;
    return lab + `<div class="${h.is_day[i] ? '' : 'n'}"><small>${t.slice(11, 13)} Uhr</small><span class="ms">${h.is_day[i] ? ic : ic.replace('sunny', 'bedtime').replace('partly_cloudy_day', 'partly_cloudy_night')}</span><b>${dec(h.temperature_2m[i])}°</b><small>${h.precipitation_probability[i] ?? 0} %${h.precipitation[i] >= 0.1 ? '<br>' + de1(h.precipitation[i]) + ' mm' : ''}</small><small>Böen ${dec(h.wind_gusts_10m[i])}</small></div>`;
  }).join('') + `</div></div>`;
  // 16 Tage
  html += `<div class="box"><h3>16 Tage <span class="muted" style="font-weight:600">· antippen für Details</span></h3>` + d.time.map((ds, i) => {
    const [ic, tx] = WMO(d.weather_code[i]);
    return `<div class="wday${i >= 8 ? ' unsure' : ''}"><button><b>${dayName(ds, i)}</b><span class="ms">${ic}</span><span>${tx}<small>${de1(d.precipitation_sum[i] || 0)} mm · ${d.precipitation_probability_max[i] ?? '–'} % · Böen ${dec(d.wind_gusts_10m_max[i])} km/h</small></span><span class="t">${dec(d.temperature_2m_max[i])}° <i>${dec(d.temperature_2m_min[i])}°</i></span></button>
      <div class="det"><div class="wxc"><span><span class="ms">wb_twilight</span>${hm(d.sunrise[i])} – ${hm(d.sunset[i])}</span><span><span class="ms">sunny</span>${hrs(d.sunshine_duration[i] || 0)} Sonne</span><span><span class="ms">umbrella</span>${de1(d.precipitation_hours[i] || 0)} h Regen</span>
        <span><span class="ms">air</span>Wind bis ${dec(d.wind_speed_10m_max[i])} km/h aus ${DIR(d.wind_direction_10m_dominant[i])}</span><span><span class="ms">thermometer</span>nachts gefühlt ${dec(d.apparent_temperature_min[i])}°</span>${d.snowfall_sum[i] > 0 ? `<span><span class="ms">weather_snowy</span>${de1(d.snowfall_sum[i])} cm Schnee</span>` : ''}<span><span class="ms">wb_sunny</span>UV ${de1(d.uv_index_max[i] || 0)}</span></div></div></div>`;
  }).join('') + `<p class="muted" style="margin:8px 2px 0">Ab dem 8. Tag sind Vorhersagen nur ein grober Trend.</p></div>`;
  // Luft und Pollen
  if (Q.status === 'fulfilled' && Q.value && Q.value.current) {
    const qc = Q.value.current, pol = POLLEN.map(([k, n]) => [n, qc[k], polLevel(qc[k] || 0)]).filter(p => p[2]);
    const a = qc.european_aqi != null ? aqi(qc.european_aqi) : null;
    if (a || pol.length) html += `<div class="box"><h3>Luft und Pollen</h3><div class="pol">${a ? `<span>Luftqualität (Europa-Index ${dec(qc.european_aqi)})</span><i style="color:${a[1]}">${a[0]}</i>` : ''}${pol.map(([n, v, l]) => `<span>${n}-Pollen</span><i style="color:${l[1]}">${l[0]}</i>`).join('')}</div>${pol.length ? '' : '<p class="muted" style="margin:6px 0 0">Zurzeit kein Pollenflug gemeldet.</p>'}</div>`;
  }
  html += `<div class="btns"><button class="b3 btn" id="wxRadar"><span class="ms">radar</span>Regenradar auf der Karte</button><button class="b3 btn" id="wxOther"><span class="ms">touch_app</span>Anderer Ort</button></div>
    <p class="muted">Wetterdaten: Open-Meteo.com (CC BY 4.0) · Warnungen: Deutscher Wetterdienst über Bright Sky · Luft und Pollen: Open-Meteo / Copernicus CAMS. Alles kostenlos und ohne Anmeldung.</p>`;
  body.innerHTML = html;
  body.onclick = e => {
    const dbt = e.target.closest('.wday>button'); if (dbt) { dbt.parentElement.classList.toggle('open'); return; }
    if (e.target.closest('#wxRadar')) { A.page.close(); A.toggleRaster('radar'); A.map.flyTo({ center: [lon, lat], zoom: Math.min(A.map.getZoom(), 8) }); return; }
    if (e.target.closest('#wxOther')) { A.page.close(); A.wxTapMode(); }
  };
}
A.wxPage = page;
})();
