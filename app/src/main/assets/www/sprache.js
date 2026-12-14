// Camper App – Sprachhilfe: wichtige Sätze für unterwegs, vorlesen lassen oder groß zeigen
{
const A = window.App, { esc, store, toast, $ } = A;
const LANGS = [['en', 'Englisch', 'en-GB'], ['fr', 'Französisch', 'fr-FR'], ['it', 'Italienisch', 'it-IT'], ['es', 'Spanisch', 'es-ES'], ['nl', 'Niederländisch', 'nl-NL'], ['pt', 'Portugiesisch', 'pt-PT']];
// [Deutsch, Englisch, Französisch, Italienisch, Spanisch, Niederländisch, Portugiesisch]
const G = [
 ['Allgemein', [
  ['Guten Tag', 'Hello', 'Bonjour', 'Buongiorno', 'Buenos días', 'Goedendag', 'Bom dia'],
  ['Vielen Dank', 'Thank you very much', 'Merci beaucoup', 'Grazie mille', 'Muchas gracias', 'Dank u wel', 'Muito obrigado'],
  ['Sprechen Sie Deutsch oder Englisch?', 'Do you speak German or English?', 'Parlez-vous allemand ou anglais ?', 'Parla tedesco o inglese?', '¿Habla alemán o inglés?', 'Spreekt u Duits of Engels?', 'Fala alemão ou inglês?'],
  ['Ich verstehe nicht.', "I don't understand.", 'Je ne comprends pas.', 'Non capisco.', 'No entiendo.', 'Ik begrijp het niet.', 'Não entendo.'],
  ['Können Sie das bitte aufschreiben?', 'Could you write that down, please?', "Pouvez-vous l'écrire, s'il vous plaît ?", 'Può scriverlo, per favore?', '¿Puede escribirlo, por favor?', 'Kunt u dat opschrijven, alstublieft?', 'Pode escrever isso, por favor?']]],
 ['Stellplatz & Camping', [
  ['Haben Sie einen Platz für ein Wohnmobil frei?', 'Do you have a pitch available for a motorhome?', 'Avez-vous un emplacement libre pour un camping-car ?', 'Avete un posto libero per un camper?', '¿Tienen una plaza libre para una autocaravana?', 'Heeft u een plaats vrij voor een camper?', 'Tem um lugar livre para uma autocaravana?'],
  ['Wir sind zwei Personen und bleiben eine Nacht.', 'We are two people and staying one night.', 'Nous sommes deux personnes et restons une nuit.', 'Siamo due persone e restiamo una notte.', 'Somos dos personas y nos quedamos una noche.', 'We zijn met twee personen en blijven één nacht.', 'Somos duas pessoas e ficamos uma noite.'],
  ['Was kostet eine Nacht?', 'How much is one night?', 'Combien coûte une nuit ?', 'Quanto costa una notte?', '¿Cuánto cuesta una noche?', 'Wat kost een nacht?', 'Quanto custa uma noite?'],
  ['Ist Strom im Preis inbegriffen?', 'Is electricity included in the price?', "L'électricité est-elle comprise dans le prix ?", "L'elettricità è compresa nel prezzo?", '¿La electricidad está incluida en el precio?', 'Is stroom bij de prijs inbegrepen?', 'A eletricidade está incluída no preço?'],
  ['Darf man hier über Nacht stehen?', 'Are we allowed to park here overnight?', 'Peut-on stationner ici pour la nuit ?', 'Si può sostare qui per la notte?', '¿Se puede pernoctar aquí?', 'Mag je hier overnachten?', 'Pode-se pernoitar aqui?'],
  ['Wie lang darf das Fahrzeug sein?', 'How long may the vehicle be?', 'Quelle est la longueur maximale du véhicule ?', 'Quanto può essere lungo il veicolo?', '¿Qué longitud máxima puede tener el vehículo?', 'Hoe lang mag het voertuig zijn?', 'Qual é o comprimento máximo do veículo?'],
  ['Wo sind die Duschen und Toiletten?', 'Where are the showers and toilets?', 'Où sont les douches et les toilettes ?', 'Dove sono le docce e i bagni?', '¿Dónde están las duchas y los aseos?', 'Waar zijn de douches en toiletten?', 'Onde ficam os chuveiros e as casas de banho?'],
  ['Gibt es WLAN? Wie lautet das Passwort?', 'Is there Wi-Fi? What is the password?', 'Y a-t-il du Wi-Fi ? Quel est le mot de passe ?', "C'è il Wi-Fi? Qual è la password?", '¿Hay wifi? ¿Cuál es la contraseña?', 'Is er wifi? Wat is het wachtwoord?', 'Há Wi-Fi? Qual é a palavra-passe?'],
  ['Wann müssen wir abreisen?', 'What time do we have to leave?', 'À quelle heure devons-nous partir ?', 'A che ora dobbiamo partire?', '¿A qué hora tenemos que salir?', 'Hoe laat moeten we vertrekken?', 'A que horas temos de sair?']]],
 ['Ver- & Entsorgung', [
  ['Wo kann ich Frischwasser tanken?', 'Where can I fill up with fresh water?', "Où puis-je faire le plein d'eau potable ?", 'Dove posso fare rifornimento di acqua potabile?', '¿Dónde puedo cargar agua potable?', 'Waar kan ik vers water tanken?', 'Onde posso abastecer de água potável?'],
  ['Wo kann ich die Toilette und das Abwasser entleeren?', 'Where can I empty the toilet and grey water?', 'Où puis-je vider les toilettes et les eaux grises ?', 'Dove posso scaricare il WC e le acque grigie?', '¿Dónde puedo vaciar el WC y las aguas grises?', 'Waar kan ik het toilet en het afvalwater legen?', 'Onde posso despejar a sanita e as águas cinzentas?'],
  ['Wo kann ich meine Gasflasche tauschen oder füllen?', 'Where can I exchange or refill my gas bottle?', 'Où puis-je échanger ou remplir ma bouteille de gaz ?', 'Dove posso cambiare o ricaricare la bombola del gas?', '¿Dónde puedo cambiar o rellenar mi bombona de gas?', 'Waar kan ik mijn gasfles omruilen of vullen?', 'Onde posso trocar ou encher a minha botija de gás?'],
  ['Wo werfe ich den Müll weg?', 'Where do I put the rubbish?', 'Où puis-je jeter les ordures ?', 'Dove butto la spazzatura?', '¿Dónde tiro la basura?', 'Waar kan ik het afval kwijt?', 'Onde deito o lixo?']]],
 ['Unterwegs & Werkstatt', [
  ['Wo ist die nächste Tankstelle?', 'Where is the nearest petrol station?', 'Où est la station-service la plus proche ?', "Dov'è il distributore più vicino?", '¿Dónde está la gasolinera más cercana?', 'Waar is het dichtstbijzijnde tankstation?', 'Onde fica o posto de abastecimento mais próximo?'],
  ['Ich habe eine Panne.', 'I have broken down.', 'Je suis en panne.', 'Ho un guasto.', 'Tengo una avería.', 'Ik heb pech met de auto.', 'Tenho uma avaria.'],
  ['Können Sie mein Wohnmobil reparieren?', 'Can you repair my motorhome?', 'Pouvez-vous réparer mon camping-car ?', 'Può riparare il mio camper?', '¿Puede reparar mi autocaravana?', 'Kunt u mijn camper repareren?', 'Pode reparar a minha autocaravana?'],
  ['Der Reifen ist platt.', 'The tyre is flat.', 'Le pneu est crevé.', 'La gomma è a terra.', 'La rueda está pinchada.', 'De band is lek.', 'O pneu está furado.'],
  ['Ist die Straße für ein großes Wohnmobil befahrbar?', 'Is the road passable for a large motorhome?', 'La route est-elle praticable pour un grand camping-car ?', 'La strada è percorribile con un camper grande?', '¿La carretera es transitable para una autocaravana grande?', 'Is de weg begaanbaar voor een grote camper?', 'A estrada é transitável para uma autocaravana grande?']]],
 ['Notfall', [
  ['Hilfe!', 'Help!', 'Au secours !', 'Aiuto!', '¡Socorro!', 'Help!', 'Socorro!'],
  ['Bitte rufen Sie einen Krankenwagen.', 'Please call an ambulance.', "Appelez une ambulance, s'il vous plaît.", "Chiami un'ambulanza, per favore.", 'Llame a una ambulancia, por favor.', 'Bel alstublieft een ambulance.', 'Chame uma ambulância, por favor.'],
  ['Wo ist das nächste Krankenhaus?', 'Where is the nearest hospital?', "Où est l'hôpital le plus proche ?", "Dov'è l'ospedale più vicino?", '¿Dónde está el hospital más cercano?', 'Waar is het dichtstbijzijnde ziekenhuis?', 'Onde fica o hospital mais próximo?'],
  ['Wo ist die nächste Apotheke?', 'Where is the nearest pharmacy?', 'Où est la pharmacie la plus proche ?', "Dov'è la farmacia più vicina?", '¿Dónde está la farmacia más cercana?', 'Waar is de dichtstbijzijnde apotheek?', 'Onde fica a farmácia mais próxima?'],
  ['Ich hatte einen Unfall.', "I've had an accident.", "J'ai eu un accident.", 'Ho avuto un incidente.', 'He tenido un accidente.', 'Ik heb een ongeluk gehad.', 'Tive um acidente.']]],
 ['Einkaufen & Essen', [
  ['Wo ist der nächste Supermarkt?', 'Where is the nearest supermarket?', 'Où est le supermarché le plus proche ?', "Dov'è il supermercato più vicino?", '¿Dónde está el supermercado más cercano?', 'Waar is de dichtstbijzijnde supermarkt?', 'Onde fica o supermercado mais próximo?'],
  ['Die Rechnung, bitte.', 'The bill, please.', "L'addition, s'il vous plaît.", 'Il conto, per favore.', 'La cuenta, por favor.', 'De rekening, alstublieft.', 'A conta, por favor.'],
  ['Kann ich mit Karte zahlen?', 'Can I pay by card?', 'Je peux payer par carte ?', 'Posso pagare con la carta?', '¿Puedo pagar con tarjeta?', 'Kan ik met de kaart betalen?', 'Posso pagar com cartão?']]]
];
let lang = store.get('phraseLang', 'en');
const idx = () => LANGS.findIndex(l => l[0] === lang) + 1;
function say(text) {
  const tag = LANGS[idx() - 1][2];
  const NB = window.CamperBridge;
  if (NB && NB.speakLang) { try { if (NB.speakLang(text, tag)) return; } catch (e) {} }
  try { const u = new SpeechSynthesisUtterance(text); u.lang = tag; speechSynthesis.cancel(); speechSynthesis.speak(u); return; } catch (e) {}
  toast('Vorlesen geht hier leider nicht');
}
function big(text, de) {
  const el = document.createElement('div'); el.id = 'viewer'; el.style.background = '#fff'; el.style.padding = '24px';
  el.innerHTML = `<div style="text-align:center;max-width:900px"><div style="font-size:clamp(30px,8vw,64px);font-weight:800;line-height:1.15;color:#111">${esc(text)}</div><div style="margin-top:18px;font-size:18px;color:#4a6584">${esc(de)}</div><div style="margin-top:26px;font-size:14px;color:#8aa">Antippen zum Schließen</div></div>`;
  el.onclick = () => el.remove(); document.body.appendChild(el);
}
function open() {
  const i = idx();
  const body = A.page.open('Sprachhilfe', `<div class="seg">${LANGS.map(([k, l]) => `<button class="b3${k === lang ? ' on' : ''}" data-l="${k}">${l}</button>`).join('')}</div>
    <p class="muted">Lautsprecher = vorlesen, Antippen = groß zeigen (zum Vorzeigen).</p>` +
    G.map(([t, rows]) => `<div class="box"><h3>${esc(t)}</h3>${rows.map((r, j) => `<div class="ckrow"><div class="tx" data-big="${esc(t)}|${j}" style="cursor:pointer"><b>${esc(r[i])}</b><div class="muted">${esc(r[0])}</div></div>
      <button class="del" style="color:var(--acc)" data-say="${esc(t)}|${j}" aria-label="Vorlesen"><span class="ms">volume_up</span></button></div>`).join('')}</div>`).join(''));
  const row = v => { const [t, j] = v.split('|'); return G.find(g => g[0] === t)[1][+j]; };
  body.onclick = e => {
    const l = e.target.closest('[data-l]'); if (l) { lang = l.dataset.l; store.set('phraseLang', lang); open(); return; }
    const s = e.target.closest('[data-say]'); if (s) { say(row(s.dataset.say)[idx()]); return; }
    const b = e.target.closest('[data-big]'); if (b) { const r = row(b.dataset.big); big(r[idx()], r[0]); }
  };
}
A.tools.lang = open;
}
