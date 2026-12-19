// Gammelt QR-link (værten har trykket N for nyt link), men telefonen er allerede med: gå direkte til spillet.
// Hash først: localStorage kan kaste (blokeret lager), og så ligger token i #t=.
try { if (/[#&]t=/.test(location.hash) || localStorage.getItem("jq.token")) location.replace("/play/index.html" + location.hash); } catch {}
