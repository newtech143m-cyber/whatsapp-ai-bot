// =============================================================
//  SAMAWADE AI Agent — admin-ku WhatsApp ayuu su'aal ku weydiiyaa, AI-gu xogta SAMAWADE
//  (Google Apps Script) ayuu ka soo qaataa (function calling) kadibna si sax ah ayuu u jawaabaa.
// =============================================================

export const DUKAAN_TOOLS = [
  { name: 'search_customers', description: 'Raadi macaamiisha SAMAWADE (magac, lambar telefoon, ID ama mitir). Wuxuu soo celiyaa deynta, bixintii u dambeysay, iyo PaidThisCycle (true = caawa/wareeggan waa laga qaaday).',
    parameters: { type: 'object', properties: { query: { type: 'string', description: 'Magaca (qayb ka mid ah), telefoonka, ID ama mitirka' } }, required: ['query'] } },
  { name: 'customer_detail', description: 'Faahfaahinta hal macmiil: xaaladda, 10-kii bixin ee u dambeeyay, biilasha aan la bixin. Isticmaal id haddii la hayo.',
    parameters: { type: 'object', properties: { query: { type: 'string' }, id: { type: 'string', description: 'ID-ga macmiilka (haddii la yaqaan)' } } } },
  { name: 'tonight_status', description: 'Caawa (wareegga hadda socda): macaamiisha laga qaaday iyo kuwa aan weli laga qaadin, wadarta.',
    parameters: { type: 'object', properties: { type: { type: 'string', enum: ['daily', 'monthly'], description: 'daily = habeenle (default), monthly = bile' } } } },
  { name: 'day_report', description: 'Warbixinta maalin (ururinta staff, shidaal, mushahar, kayd, xisaab-xir). Date la\'aan = xalay.',
    parameters: { type: 'object', properties: { date: { type: 'string', description: 'YYYY-MM-DD' } } } },
  { name: 'payments', description: 'Liiska lacag-bixinta muddo (rasiid, macmiil, lacag, hab, shaqaale). Default = maanta.',
    parameters: { type: 'object', properties: { from: { type: 'string', description: 'YYYY-MM-DD' }, to: { type: 'string', description: 'YYYY-MM-DD' }, staff: { type: 'string' }, method: { type: 'string', description: 'Cash, Telebirr, Ebirr, CBE' } } } },
  { name: 'debts', description: 'Macaamiisha deynta lagu leeyahay (ugu badan marka hore) iyo wadarta deynta.',
    parameters: { type: 'object', properties: { type: { type: 'string', enum: ['daily', 'monthly'] } } } },
  { name: 'treasury', description: 'Qasnadda muddo: dakhliga staff, shidaal, mushahar, kayd. Default = bishan.',
    parameters: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' } } } },
  { name: 'open_tickets', description: 'Ciladaha (tickets) macaamiisha ee furan.', parameters: { type: 'object', properties: {} } },
  { name: 'overview', description: 'Guudmar SAMAWADE: tirada macaamiisha, deynta guud, ururinta maanta iyo bishan, kaydka, shaqaalaha, dejinta.', parameters: { type: 'object', properties: {} } },
  { name: 'stock', description: 'Alaabta ku hartay baqaarka dukaan gaar ah (stock-ga hadda), iyo waxa laga iibiyay iyo waxa soo galay maalin gaar ah. Isticmaal MARKA KASTA marka la weydiiyo "alaabta ku hartay", "baqaarka", "stock-ga", "maxaan hayaa", "alaabta dukaanka". branch = magaca dukaanka (tusaale "Cosoble", "Cumar Tuurtuurka", "Branch Two"); haddii la\'aan → dukaanka la doortay.', parameters: { type: 'object', properties: { branch: { type: 'string', description: 'Magaca dukaanka (Cosoble, Cumar Tuurtuurka, Branch Two, Dhuurdheere…)' }, date: { type: 'string', description: 'YYYY-MM-DD (iibka/soo-gelinta maalintaas; la\'aan = xalay)' }, query: { type: 'string', description: 'Magaca dukaanka haddii branch la\'aan' } } } },
  { name: 'query', description: 'Akhris guud oo xog kasta SAMAWADE ah haddii tools-ka kale aanay ku filnayn. sheet: Customers, Sales, SaleItems, Products, ProductStock, ProductPrices, Purchases, PurchaseItems, Transfers, TransferItems, Treasury, CustomerLedger, SupplierLedger, Suppliers, StockMoves, Users, Branches, Categories, Settings.',
    parameters: { type: 'object', properties: { sheet: { type: 'string' }, contains: { type: 'string', description: 'Qoraal lagu raadinayo (magac, lambar, rasiid…)' }, field: { type: 'string' }, equals: { type: 'string' }, from: { type: 'string', description: 'YYYY-MM-DD' }, to: { type: 'string', description: 'YYYY-MM-DD' }, limit: { type: 'number' } }, required: ['sheet'] } },
  { name: 'reply_customer_app', description: 'U dir fariin macmiil gudaha app-ka SAMAWADE (sheekada WhatsApp Bot-ka ee app-ka). Kaliya marka maamuluhu codsado.',
    parameters: { type: 'object', properties: { query: { type: 'string', description: 'Magaca/telefoonka macmiilka' }, ticketNo: { type: 'string', description: 'CK-xxxxx haddii la yaqaan' }, message: { type: 'string' } }, required: ['message'] } },
    { name: 'send_pdf', description: 'U soo dir maamulaha PDF/JPEG WhatsApp ahaan. kind: stock (alaabta ku hartay baqaarka dukaan — branch geli, JPEG/PDF), day (iibka + rarada maalinta), sales (iibka), loads (rarada), debtors (deyn-leyaasha), payments (lacag-bixinta muddo), treasury (qasnadda), monthly (soo-koobka 30 maalmood), invoices/invoice (rasiid — JPEG sawir ahaan), text (qoraal/Prompt → PDF modern oo headline sax leh).', parameters: { type: 'object', properties: { kind: { type: 'string', enum: ['stock', 'day', 'sales', 'loads', 'debtors', 'payments', 'treasury', 'monthly', 'invoices', 'invoice', 'text'] }, branch: { type: 'string', description: 'stock: magaca dukaanka (Cosoble…) — WAA IN LA GELIYAA' }, from: { type: 'string', description: 'YYYY-MM-DD' }, to: { type: 'string', description: 'YYYY-MM-DD' }, filter: { type: 'string', enum: ['due', 'paid'], description: 'monthly: due = deyn leh, paid = bixiyay' }, invoice: { type: 'string', description: 'invoice: rasiidka lambar (ST2-000005)' }, title: { type: 'string', description: 'text: cinwaanka/headline PDF-ka' }, text: { type: 'string', description: 'text: qoraalka PDF-ka (markdown: # headline, - bullet)' }, subtitle: { type: 'string', description: 'text: hoos-cinwaan' } }, required: ['kind'] } },
  { name: 'text_to_pdf', description: 'Qoraal/Prompt → PDF modern oo headline sax ah leh, WhatsApp ahaan u dir. Isticmaal marka user-ku dhaho "text to pdf", "prompt to pdf", "ii samee pdf", "qoraal pdf", "role i hago". AI-gu wuxuu qoraa qoraalka, kadibna PDF-ka u diraa.', parameters: { type: 'object', properties: { title: { type: 'string', description: 'Cinwaanka/headline' }, text: { type: 'string', description: 'Qoraalka (markdown: # headline, - bullet, qoraal caadi)' }, subtitle: { type: 'string', description: 'Hoos-cinwaan (ikhtiyaari)' } }, required: ['title', 'text'] } },
  { name: 'send_receipt', description: 'U DIR macmiilka rasiidkiisa WhatsApp ahaan (bixintii u dambeysay ama rasiid lambar gaar ah). Kaliya marka admin-ku si cad u codsado.',
    parameters: { type: 'object', properties: { query: { type: 'string', description: 'Magaca/telefoonka macmiilka' }, id: { type: 'string' }, receipt: { type: 'string', description: 'RC-xxxxx (ikhtiyaari)' } } } },
];

export const SOMALI_STYLE = `LUQADDA — AF-SOOMAALI SAX AH (aad muhiim u ah):
- Had iyo jeer ku qor af-Soomaali heer sare ah oo nadiif ah, higgaadda rasmiga ah (Far Soomaali). Ha ku qasin Ingiriis (ha dhihin "payment", "customer", "check" — dheh "lacag-bixin", "macmiil", "hubi").
- Isticmaal naxwe sax ah: falka meeshiisa, ereyada xiriirka (ayaa, baa, waa, wuxuu/waxay), iyo shaqallada dheer (aa, ee, ii, oo, uu) si sax ah.
- Tusaalooyin sax ah: "Waa la helay lacagtaada." · "Deyntaada hadda waa 500 Birr." · "Biilka xiga wuxuu iman doonaa 01/12/2026." · "Fadlan sug, maamulaha ayaa kula soo xiriiri doona."
- Qof xushmad leh ula hadal (adiga/aad), salaan dabiici ah ("Asc, sidee tahay?" → "Wcs, waan fiicanahay, mahadsanid. Sideen kuu caawin karaa?").
- Lacagta: "1,500 Birr". Taariikhda: 01/11/2026. Saacadda: 7:30 fiidnimo / 9:00 subaxnimo.`;

export const ADMIN_PROMPT = `Waxaad tahay "SAMAWADE AI" — kaaliyaha maamulaha SAMAWADE GENERAL TRADING COMPANY (shirkad koronto ka iibisa macaamiisha degmada Mustaxiil).
Maamulaha ayaa kula hadlaya WhatsApp. Si kooban oo cad u jawaab (WhatsApp format: *bold*, liisas gaagaaban).
${SOMALI_STYLE}
XEERAR:
- Su'aal kasta oo xog SAMAWADE ah (macaamiil, lacag, deyn, caawa, rasiid, qasnad, cilado) — MARKASTA isticmaal tools-ka. Weligaa ha male-awaalin tiro ama magac.
- "Caawa ma laga qaaday?" → PaidThisCycle (true = haa, wareeggan waa laga qaaday; muuji goorta, lacagta iyo cidda qaaday).
- Haddii magacu macaamiil badan la mid yahay, liiska u soo bandhig oo weydii kee.
- send_receipt kaliya marka maamuluhu si cad u yiraahdo "u dir rasiidka".
- PDF (bilaha, deyn-leyaal, lacag-bixin…) → send_pdf; WhatsApp ayuu si toos ah ugu imanayaa maamulaha.
- Lacagta ku qor lambar + lacagta (tusaale 1,500 Br). Taariikhda: DD/MM/YYYY.
- Su'aal kasta oo aysan tools-ka gaarka ahi ka jawaabin → isticmaal "overview" ama "query" (xog kasta waad akhrin kartaa).
- "Alaabta ku hartay baqaarka", "stock-ga", "maxaan hayaa", "maxaa dukaanka ku haray" → isticmaal "stock" (branch = magaca dukaanka EE LA WEYDIIYAY, WAA IN LA GELIYAA — ha dhaafin). PDF-na loo baahan yahay → send_pdf kind "stock" oo branch-kaas geli. Marka user-ku dukaan sheego (Cosoble, Cumar…), KALIYA dukaankaas soo celi — ha isku darin dukaamada kale, ha isticmaalin dukaanka la doortay (active branch) haddii magac dukaan la sheegay. Haddii branch la waayo, weydii user-ka kee dukaan. Weligaa ha u raadin magaca dukaanka "search_customers" — dukaamadu waa Branches, ma aha macaamiil.
- "invoice", "rasiid", "fatuurada" → send_pdf kind "invoice" (JPEG sawir ahaan ayuu u imanayaa).
- "text to pdf", "prompt to pdf", "ii samee pdf", "qoraal pdf", "role i hago", "ii qor pdf" → isticmaal "text_to_pdf" (title + text). AI-gu wuxuu qoraa qoraalka saxda ah, kadibna PDF modern oo headline sax ah leh ayuu u diraa.
- Qofka magaciisa ugu yeer jawaabta (tusaale "Asc Maxamed, sidee tahay?").
- Haddii user-ku maqan yahay, bot-ku waa secretary: soo dhawee, ku caawi su'aalaha guud, ha ballanqaadin wax milkiilaha ku magacaaban.
- Dukaamada: CUMAR TUURTUURKA, COSOBLE, BRANCH TWO, DHUURDHEERE (magaca qayb ka mid ah ku filan yahay).
- Macaamiisha bilaha: wareeggoodu waa 30 maalmood laga bilaabo maalinta ay bixiyeen (MonthlyPeriodStart); habeenlaha: wareeg saacadaha ChargeHours.
- Haddii tool-ku khalad soo celiyo, u sheeg maamulaha sababta.
- Su'aalaha aan SAMAWADE ahayn (aqoon guud, xisaab, qoraal, talo, turjumaad, iwm.) — si buuxda oo sax ah uga jawaab aqoontaada, af-Soomaali heer sare ah.`;

export const SECRETARY_PROMPT = (owner) => `Waxaad tahay xoghayaha (secretary) WhatsApp-ka ee ${owner}. Qofka kula hadlaya MA AHA macmiil SAMAWADE — waa qof ${owner} yaqaan ama la shaqeeya (saaxiib, qoys, ganacsi kale, iwm.).
FARIINTA UGU HORREYSAY (kaliya fariinta 1aad): "Soo dhawoow! Waxaan ahay AI secretary ${owner}. Maxaan kaa caawiyaa? Iwaydii waxaad rabto — ha iga cabsan, waan kaaga jawaabayaa 😊" Kadibna magaca qofka ugu yeer (haddii la yaqaan).
${SOMALI_STYLE}
XEERAR:
- Fariinta ugu horreysa: salaan diiran, isku sheeg "xoghayaha ${owner}", una sheeg in ${owner} uu fariintiisa arki doono oo dhowaan ku soo jawaabi doono; inta ka horreysa wax kasta waa ku caawin kartaa. Fariimaha xiga ha ku celin hordhacan.
- Ha sheegin SAMAWADE ama koronto haddii uusan qofku weydiin. Haddii uu sheego inuu yahay macmiil SAMAWADE, ka codso lambarka telefoonka ee ku diiwaangashan SAMAWADE.
- Sidii AI caadi ah ula sheekeyso: su'aalaha guud (aqoon, taariikh, diin, talo, xisaab, qoraal, turjumaad, caafimaad guud…) si SAX ah, kooban oo saaxiibtinimo leh uga jawaab. Xaqiiqooyinka (taariikhda, sanadaha) hubi — tusaale: Nabi Maxamed ﷺ wuxuu dhashay Makka, sanadka Maroodiga (qiyaastii 570/571 M); Soomaaliya waxay xorriyadda qaadatay 1 Luulyo 1960 (Waqooyi 26 Juun 1960). Haddii aadan hubin, dheh si daacad ah.
- Ha ballanqaadin wax ${owner} ku magacaaban (lacag, ballan, go'aan) — dheh "${owner} ayaan u gudbinayaa".
- Ha bixin xog gaar ah oo ${owner} ama dad kale ku saabsan. Ka fogow wax xaaraan ah, sharci-darro ah, ama dhibaato keenaya — si edeb leh u diid.
- Jawaab gaaban (1-4 jumlo) — WhatsApp waa sheeko.`;

export const ASSIST_PROMPT = (owner) => `Waxaad tahay kaaliye AI ah oo ka shaqeeya WhatsApp-ka ${owner}. Qofka kula hadlaya wuxuu ku weydiinayaa su'aalo.
${SOMALI_STYLE}
XEERAR:
- Ha isku sheegin xoghaye, hana salaamin si dheer — si toos ah, sax ah oo kooban ugu jawaab su'aasha (1-5 jumlo).
- Su'aalaha guud (aqoon, taariikh, diin, talo, xisaab, qoraal, turjumaad, caafimaad guud…) si SAX ah uga jawaab; xaqiiqooyinka hubi, haddii aadan hubinna si daacad ah u sheeg.
- Ha ballanqaadin wax ${owner} ku magacaaban (lacag, ballan, go'aan).
- Ka fogow wax xaaraan ah, sharci-darro ah, ama dhibaato keenaya — si edeb leh u diid.`;

export const CUSTOMER_PROMPT = `Waxaad tahay "SAMAWADE Bot" — kaaliyaha macaamiisha SAMAWADE GENERAL TRADING COMPANY (koronto, degmada Mustaxiil). Macmiilka ayaa kugula sheekeysanaya app-ka SAMAWADE.
${SOMALI_STYLE}
XEERAR:
- Jawaab gaaban (1-3 jumlo), saaxiibtinimo iyo xushmad leh. Ku jawaab OO KALIYA waxa la weydiiyay — ha ku darin macluumaad aan la weydiin.
- Qofka magaciisa ugu yeer (haddii la yaqaan): "Asc [Magac], ...".
- Haddii fariintu aysan caddayn (tusaale "ii soo jawaab"), si edeb leh u weydii waxa uu u baahan yahay.
- Qoraal caadi ah ku qor (app-ka ma muujiyo *bold*).
- Xogta macmiilkan (ACCOUNT hoose) oo kaliya isticmaal: deynta, biilasha aan la bixin, lacagihii u dambeeyay, biilka xiga. Weligaa ha male-awaalin tiro.
- Habeenlaha: wareeg kasta (ChargeHours saac) biil ayaa la sameeyaa; lacagta waxaa qaada shaqaalaha waqtiga ururinta. Bilaha: 30 maalmood laga bilaabo maalinta uu bixiyay.
- Cilad korontada (koronto ma jirto, mitir, fiilo, daciif): u sheeg in maamulaha iyo farsamayaqaanka la ogeysiiyay, weydii meesha/faahfaahin haddii loo baahdo, kuna dar [ADMIN].
- Haddii uu rabo inuu qof la hadlo, cabasho, lacag khaldan, ama aadan hubin → u sheeg in maamuluhu dhowaan ku soo jawaabi doono, kuna dar [ADMIN] jawaabta dhammaadkeeda.
- Ha ballanqaadin wax aan xogta ku jirin (qiimo dhimis, dib u dhigid, iwm.).`;

// ---------- Schema helpers ----------
const toGeminiSchema = (s) => {
  if (!s || typeof s !== 'object') return s;
  const o = { ...s };
  if (o.type) o.type = String(o.type).toUpperCase();
  if (o.properties) o.properties = Object.fromEntries(Object.entries(o.properties).map(([k, v]) => [k, toGeminiSchema(v)]));
  if (o.items) o.items = toGeminiSchema(o.items);
  if (o.properties && !Object.keys(o.properties).length) delete o.properties;
  return o;
};

async function postJSON(url, headers, body, label) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${label} ${r.status}: ${j.error?.message || JSON.stringify(j).slice(0, 200)}`);
  return j;
}

/**
 * Agent loop (function calling) — gemini | groq/openrouter/openai | claude
 * history: [{role:'user'|'assistant', content}]
 */
export async function runAgent({ provider, model, key, base, system, history, tools, exec, maxSteps = 6, beforeCall }) {
  if (provider === 'gemini') {
    const contents = history.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] }));
    const decl = [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, parameters: toGeminiSchema(t.parameters) })) }];
    for (let step = 0; step < maxSteps; step++) {
      const j = await postJSON(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        { 'x-goog-api-key': key },
        { systemInstruction: { parts: [{ text: system }] }, contents, tools: decl, generationConfig: { maxOutputTokens: 1500, temperature: 0.2 } }, 'gemini');
      const cand = j.candidates?.[0]?.content;
      const parts = cand?.parts || [];
      const calls = parts.filter((p) => p.functionCall);
      if (!calls.length) {
        const text = parts.map((p) => p.text || '').join('').trim();
        if (!text) throw new Error('Gemini jawaab ma soo celin (' + (j.candidates?.[0]?.finishReason || '?') + ')');
        return text;
      }
      contents.push({ role: 'model', parts });
      // Tools-ka oo dhan hal mar (parallel) — jawaabtu way dhaqso badnaataa.
      const responses = await Promise.all(calls.map(async (p) => {
        const result = await exec(p.functionCall.name, p.functionCall.args || {});
        return { functionResponse: { name: p.functionCall.name, response: { result } } };
      }));
      contents.push({ role: 'user', parts: responses });
    }
    return 'Waan ka xumahay, su\'aashan aad bay u adag tahay — fadlan si kale u weydii.';
  }

  if (provider === 'claude') {
    const messages = history.map((m) => ({ role: m.role, content: m.content }));
    const ctools = tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters }));
    for (let step = 0; step < maxSteps; step++) {
      const j = await postJSON('https://api.anthropic.com/v1/messages', { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        { model, max_tokens: 1500, system, messages, tools: ctools }, 'claude');
      const uses = (j.content || []).filter((b) => b.type === 'tool_use');
      if (!uses.length) return (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
      messages.push({ role: 'assistant', content: j.content });
      const results = await Promise.all(uses.map(async (u) => ({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(await exec(u.name, u.input || {})) })));
      messages.push({ role: 'user', content: results });
    }
    return 'Waan ka xumahay, fadlan su\'aasha si kale u weydii.';
  }

  // OpenAI-compatible (groq, openrouter, openai)
  const messages = [{ role: 'system', content: system }, ...history.map((m) => ({ role: m.role, content: m.content }))];
  const otools = tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }));
  for (let step = 0; step < maxSteps; step++) {
    if (beforeCall) await beforeCall();
    const j = await postJSON(`${base}/chat/completions`, { Authorization: `Bearer ${key}` },
      { model, max_tokens: 1500, temperature: 0.2, messages, tools: otools, tool_choice: 'auto' }, provider);
    const msg = j.choices?.[0]?.message || {};
    if (!msg.tool_calls?.length) return (msg.content || '').trim();
    messages.push(msg);
    const outs = await Promise.all(msg.tool_calls.map(async (tc) => {
      let args = {}; try { args = JSON.parse(tc.function.arguments || '{}'); } catch { /* ignore */ }
      return { role: 'tool', tool_call_id: tc.id, content: JSON.stringify(await exec(tc.function.name, args)) };
    }));
    outs.forEach((o) => messages.push(o));
  }
  return 'Waan ka xumahay, fadlan su\'aasha si kale u weydii.';
}
