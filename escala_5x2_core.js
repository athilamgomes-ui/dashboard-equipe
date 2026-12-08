/* Escala 5x2 — lógica pura (sem DOM), usada pela página escala_5x2.html e testada em node.
 * Pessoas são identificadas por id (G=gerente, C=caixa, V0..V3=vendedoras) para que renomear não quebre trocas. */
(function (root) {
  const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  // Folga FIXA por pessoa (0=Seg … 4=Sex): gOff, cOff e vOff[i]. O sábado é o dia de rodízio:
  // a cada semana, nSab vendedoras folgam NO SÁBADO (em vez do dia fixo) e voltam ao dia fixo na semana seguinte.
  // Gerente e caixa nunca folgam sábado. L5: sábado é o 1º dia da semana em faturamento, então ninguém folga.
  const LOJAS = {
    L1: { abre8: true, nome: "L1 · Casa da Beleza Altamira", gerenteVende: true, G: "Tatiane", C: "Marines", V: ["Rayra Luana", "Bárbara Sabrina", "Sofia de Oliveira"], gOff: 3, cOff: 1, vOff: [2, 0, 4], nSab: 1, almC: 13, sozC: 13, natalC: 12, natalL: 15, apoio: [["A", "Alessandra", "Gerente geral (apoio)"], ["K", "Kauan", "Reserva do caixa"]] },
    L3: { abre8: true, nome: "L3 · Casa da Beleza Itaituba", gerenteVende: true, G: "Ana Mira", C: "Irislene", V: ["Gisele Pauleane", "Raimunda Erlita"], gOff: 0, cOff: 3, vOff: [2, 1], nSab: 1, onda: { C: 1, G: 3 }, almC: 13, sozC: 13, natalC: 12, natalL: 15 },
    // Alessandra = administrativo (não vende; cobre o caixa da Bia no almoço e na folga, junto com o Cauã). Bruna = melhor vendedora e líder de vendas.
    L4: { abre8: true, nome: "L4 · MissBeleza Altamira", gerenteVende: false, semVenda: true, natalFixo: "V0", G: "Alessandra", C: "Bia", V: ["Bruna Figueiró", "Debora Emily", "Josilene", "Ronald Lima", "Helen Paula"],
      natalSeq: ["V2", "V3", "V1", "V4"], novas: { V3: "2027-01-31", V4: "2027-02-28" }, apoio: [["K", "Kauan", "Reserva do caixa"], ["T", "Tanaia", "Apoio: almoço da Bia (jan)"]], gOff: 9, gSabFolga: true, onda: { C: 3, G: 1 }, cOff: 2, vOff: [1, 0, 3, 4, 2], nSab: 1, almC: 12, sozC: 11, natalC: 14, natalL: 12 },
    L5: { abre8: false, abreNovo: true, nome: "L5 · MissBeleza Santarém", gerenteVende: true, G: "Rosiene Silva (Rose)", C: "Diego", V: ["Rayssa Elis", "Mikaelly Borges"], novas: { V1: "2027-02-28" }, novaLivre: true, gOff: 0, cOff: 3, vOff: [2, 1], nSab: 0, almC: 13, sozC: 13, natalC: 12, natalL: 15 },
    // Miss Beleza Express (Santarém, emp 12): abre 8h–18h. Karina = gerente (vende e cobre o caixa). Caixa sem nome definido.
    // Gerente cobre o caixa (sem reserva compartilhada com a L5), então o almoço do caixa pode coincidir. Laiany é nova (entrou nov/26).
    L6: { abre8: true, nome: "L6 · MissBeleza Express (Santarém)", gerenteVende: true, G: "Karina Paiva", C: "Caixa", V: ["Joyce Rafaela", "Laiany Ribeiro"], novas: { V1: "2027-02-28" }, novaLivre: true, gOff: 0, cOff: 3, vOff: [2, 1], nSab: 1, onda: { C: 1, G: 3 }, almC: 13, sozC: 13, natalC: 12, natalL: 15 },
  };
  // Folga de cada pessoa na semana de transição (dia 0=seg…5=sáb; 9 = não folga na semana: Rose compensa em janeiro).
  const FORCAR_TRANS = { L1: { G: 3, C: 4, V0: 3, V1: 2, V2: 5 }, L3: { G: 3, C: 4, V0: 2, V1: 5 }, L4: { G: 9, C: 3, V0: 2, V1: 2, V2: 3, V3: 4, V4: 5 }, L5: { G: 9, C: 4, V0: 2, V1: 3 }, L6: { G: 3, C: 4, V0: 2, V1: 5 } };
  // Compensação em janeiro das horas extras do Natal (decisão 04/12/2026): h=5 → só trabalha 3h naquele dia (meio dia de folga); h=8 → dia inteiro de folga.
  const COMP = {"L1": [{id: "G", h: 5, data: "2027-01-11"}, {id: "C", h: 5, data: "2027-01-18"}], "L3": [{id: "G", h: 5, data: "2027-01-13"}, {id: "C", h: 5, data: "2027-01-04"}], "L4": [{id: "V0", h: 5, data: "2027-01-05"}, {id: "C", h: 5, data: "2027-01-12"}], "L5": [{id: "G", h: 8, data: "2027-01-12"}], "L6": [{id: "G", h: 5, data: "2027-01-12"}, {id: "C", h: 5, data: "2027-01-04"}]}; // dias escolhidos para não coincidir com folgas e cair em dia fraco (ver cartilha)
  const FECHADOS_PADRAO = ["2026-12-25", "2027-01-01"];
  const TRANSICAO = "2026-12-14"; // segunda da semana em que começa o 5x2 (quarta 16/12)
  const CICLO0 = "2027-01-04"; // segunda da 1ª semana do ciclo normal
  const LIMITE_MIN = 42 * 60; // teto semanal vigente: 42h até dez/2027 (a regra seguinte deve ser confirmada)
  // Dezembro/2026: cada semana abaixo fecha com 42h por pessoa (ou o máximo que o horário da loja permite, igual para todos).
  const SEMANAS_META = new Set(["2026-12-21"]); // só a semana do horário até 20h estica os turnos para fechar 42h
  // Sábado das 8h às 16h (1h de almoço) em dezembro e em 2027 (decisão 03/12/2026); L5 abre às 9h.
  // Horário estendido antes do Natal: lojas fecham às 20h (seg–qui da semana do dia 25). Data -> hora de fechamento.
  const HORARIO_FECHA = { "2026-12-21": 20, "2026-12-22": 20, "2026-12-23": 20, "2026-12-24": 20 };
  const CICLO_SEMANAS = 12; // mínimo múltiplo comum dos rodízios (1, 2, 3 e 4 semanas)
  // Turnos: 2 pessoas abrem às 8h (8–17h) nas lojas com abre8; as demais entram às 9h (9–18h). Almoço de 1h, escalonado às 12/13/14/15h.
  // Quem entra às 8h tem de almoçar até 14h e quem entra às 9h até 15h (máx. 6h seguidas). Ninguém almoça das 10h às 12h (pico).
  const ALMOCO_HORAS = [12, 13, 14, 15];
  const TAMH = { 6: [1, 1, 2, 2], 5: [1, 1, 1, 2], 4: [1, 1, 1, 1], 3: [1, 1, 1, 0], 2: [1, 1, 0, 0], 1: [1, 0, 0, 0], 0: [0, 0, 0, 0] };
  const ONDAS = ALMOCO_HORAS;

  const d0 = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  const addDias = (isoStr, n) => iso(d0(isoStr) + n * 864e5);
  const segundaDe = (isoStr) => { const dow = new Date(d0(isoStr)).getUTCDay(); return addDias(isoStr, dow === 0 ? 1 : -(dow - 1)); };
  const semanasEntre = (a, b) => Math.round((d0(b) - d0(a)) / (7 * 864e5));

  function pessoasBase(cfg) { return [["G", cfg.G, "Gerente"], ["C", cfg.C, "Caixa"], ...cfg.V.map((v, i) => ["V" + i, v, "Vendedora"])]; }
  const ordemBase = (cfg) => pessoasBase(cfg).map((p) => p[0]);
  // Apoio (cobre os caixas das duas lojas de Altamira): aparece na escala, mas não conta como presença de vendedora.
  function pessoas(cfg) { return [...pessoasBase(cfg), ...(cfg.apoio || [])]; }
  const ordem = (cfg) => pessoas(cfg).map((p) => p[0]);

  /** Quem abre às 8h em dia útil: o caixa (ou o gerente se o caixa folga) mais 1 vendedora em rodízio; o gerente fecha. */
  function escolherCedo(pres, rot, gid) {
    gid = gid || "G"; const cedo = pres.includes("C") ? ["C"] : pres.includes(gid) ? [gid] : [];
    let vs = pres.filter((id) => /^V/.test(id) && id !== gid); if (vs.length) { const k = ((rot % vs.length) + vs.length) % vs.length; vs = vs.slice(k).concat(vs.slice(0, k)); }
    for (const v of vs) if (cedo.length < 2) cedo.push(v);
    if (cedo.length < 2 && pres.includes(gid) && !cedo.includes(gid)) cedo.push(gid);
    return cedo;
  }
  /** Quem entra às 8h no sábado: caixa e gerente se alternam a cada semana; a 2ª vaga roda entre as vendedoras (assim as horas se igualam). */
  function cedoSab(pres, nSem, gid) {
    gid = gid || "G"; const out = [], gc = ((nSem % 2) + 2) % 2 === 0 ? ["C", gid] : [gid, "C"], a = gc.find((x) => pres.includes(x)); if (a) out.push(a);
    const vs = pres.filter((id) => /^V/.test(id) && id !== gid); if (vs.length) out.push(vs[((nSem % vs.length) + vs.length) % vs.length]);
    if (out.length < 2) { const o = pres.find((x) => !out.includes(x)); if (o) out.push(o); }
    return out;
  }
  const fm = (m) => Math.floor(m / 60) + (m % 60 ? ":" + String(m % 60).padStart(2, "0") : "");

  /** Escala de uma semana (segunda = isoSeg) para uma loja.
   *  opts: { fechados:Set<iso>, trocas:[{a,b}] }  → {tipo, folga:{id:dia}, cel:{id:[6 células]}, presentes:[6], fechaH:[6]} */
  function semanaAntiga(loja, isoSeg, opts) {
    opts = opts || {};
    const cfg = LOJAS[loja], ids = ordemBase(cfg), n = cfg.V.length, gid = "G", semV = cfg.semVenda ? ["G"] : [], gidClose = cfg.semVenda ? cfg.natalFixo : "G";
    const fechados = opts.fechados || new Set(FECHADOS_PADRAO);
    const datas = DIAS.map((_, i) => addDias(isoSeg, i));
    const fechDia = datas.map((x) => fechados.has(x));
    const fechaH = datas.map((x, i) => (i === 5 ? (isoSeg >= TRANSICAO ? 16 : 14) : HORARIO_FECHA[x] || 18));
    const abreH = datas.map(() => (cfg.abre8 ? 8 : 9));
    let tipo = "norm";
    if (isoSeg < TRANSICAO) tipo = "antes";
    else if (isoSeg === TRANSICAO) tipo = "trans";
    else if (fechDia.slice(0, 5).some(Boolean)) tipo = "fer";
    const cel = {}; ids.forEach((id) => (cel[id] = Array(6).fill(null)));
    if (tipo === "antes") { ids.forEach((id) => cel[id].fill("regime atual")); return { tipo, datas, fechDia, fechaH, folga: {}, cel, presentes: Array(6).fill(null) }; }
    const nSem = semanasEntre(CICLO0, isoSeg), w = ((nSem % CICLO_SEMANAS) + CICLO_SEMANAS) % CICLO_SEMANAS;
    const folga = {};
    if (tipo === "norm" || tipo === "trans") {
      folga.G = cfg.gOff; folga.C = cfg.cOff;
      const sab = new Set(), sv = cfg.sabV || cfg.V.map((_, i) => i); if (tipo === "norm") for (let j = 0; j < cfg.nSab; j++) sab.add(sv[(((nSem * cfg.nSab + j) % sv.length) + sv.length) % sv.length]);
      cfg.V.forEach((_, i) => { const id = "V" + i; let f = cfg.vOff[i];
        // Vendedora nova (< 3 meses): a folga de dia útil muda a cada semana para medirmos o desempenho em todos os dias.
        if (cfg.novas && cfg.novas[id] && isoSeg <= cfg.novas[id]) f = (((cfg.vOff[i] + nSem) % 5) + 5) % 5;
        folga[id] = sab.has(i) ? 5 : f; });
      // Loja pequena (L5, Express): a vendedora nova só folga em dia em que ninguém mais folga (presença mínima vale mais que variar o dia).
      if (cfg.novaLivre && tipo === "norm") cfg.V.forEach((_, i) => { const id = "V" + i; if (!(cfg.novas && cfg.novas[id] && isoSeg <= cfg.novas[id]) || folga[id] === 5) return;
        const ocupados = new Set(Object.keys(folga).filter((k) => k !== id).map((k) => folga[k])), livres = [0, 1, 2, 3, 4].filter((d) => !ocupados.has(d));
        if (livres.length) folga[id] = livres[(((nSem % livres.length) + livres.length) % livres.length)]; });
    }
    if (tipo === "trans") { // seg/ter ainda são do regime antigo (todos trabalham): as folgas caem em qua–sex (e sáb p/ 1 vendedora, onde há rodízio de sábado)
      const dias = cfg.nSab > 0 ? [2, 3, 4, 5] : [2, 3, 4], cont = { 2: 0, 3: 0, 4: 0, 5: 0 }, fixo = {};
      ids.forEach((id) => { fixo[id] = folga[id]; delete folga[id]; });
      ids.forEach((id) => { const outro = id === gid ? folga.C : id === "C" ? folga[gid] : undefined;
        const cand = dias.filter((d) => d !== outro && !(d === 5 && (id === "G" || id === "C" || id === gid || cont[5] >= cfg.nSab)));
        cand.sort((a, b) => cont[a] - cont[b] || (fixo[id] === b) - (fixo[id] === a) || a - b);
        folga[id] = cand[0]; cont[cand[0]]++; });
    }
    if (tipo === "trans" && FORCAR_TRANS[loja]) Object.assign(folga, FORCAR_TRANS[loja]); // folgas aprovadas da semana de 16/12 (Athila, 04/12)
    if (tipo === "norm" || tipo === "trans") (opts.trocas || []).forEach(({ a, b }) => {
      if (folga[a] !== undefined && folga[b] !== undefined) { const t = folga[a]; folga[a] = folga[b]; folga[b] = t; } });
    if (opts.forcar) Object.assign(folga, opts.forcar);
    const comp = opts.comp || COMP[loja] || [];
    const sh = {}; ids.forEach((id) => (sh[id] = Array(6).fill(null)));
    for (let d = 0; d < 6; d++) {
      if (tipo === "trans" && d < 2) { ids.forEach((id) => (cel[id][d] = "regime atual")); continue; }
      if (fechDia[d]) { ids.forEach((id) => (cel[id][d] = "FECHADO")); continue; }
      const meio = comp.filter((c) => datas[d] === c.data && folga[c.id] !== d).map((c) => c.id); // meio dia de compensação: planeja o dia sem ela e depois põe as 3h da manhã
      const pres = ids.filter((id) => folga[id] !== d && !meio.includes(id));
      ids.forEach((id) => { if (folga[id] === d) cel[id][d] = "FOLGA"; });
      const O = abreH[d] * 60, Cl = fechaH[d] * 60;
      if (d === 5) { const cedo = cfg.abre8 ? cedoSab(pres, nSem, gid) : []; 
        if (isoSeg >= TRANSICAO) { let k = 0; pres.forEach((id) => (sh[id][d] = { s: O, e: Cl, l: semV.includes(id) ? 15 : id === gid ? 14 : id === "C" ? cfg.almC : [12, 13, 14][k++ % 3] })); continue; }
        pres.forEach((id) => (sh[id][d] = { s: cedo.includes(id) ? 8 * 60 : 9 * 60, e: Cl })); continue; }
      // Padrão IGUAL toda semana: quem abre/fecha e o almoço de cada pessoa dependem só do dia da semana e de quem está presente.
      // gid = quem faz o papel de gerente na loja (a própria gerente, ou a líder de vendas na L4, onde a gerente é administrativa).
      const natal = Cl > 18 * 60, pool = cfg.V.map((_, i) => "V" + i).filter((id) => id !== gidClose), pv = pool.filter((id) => pres.includes(id));
      const pick = natal ? (cfg.natalSeq ? cfg.natalSeq[d] : pool[d % pool.length]) : null, closerV = natal && pv.length ? (pres.includes(pick) ? pick : pv[0]) : null; // Natal: líder/gerente + caixa + 1 vendedora fixa por dia ficam até as 20h
      const base = pres.filter((id) => !semV.includes(id));
      const cedo = cfg.abre8 ? escolherCedo(base.filter((id) => id !== closerV && !(natal && id === gidClose)), d, gid) : [], nao = pres.filter((id) => !cedo.includes(id));
      // Sem a caixa (ou sem a gerente/líder) quem está na loja abre às 8h e fecha às 18h, com 2h de almoço; o caixa é coberto por Cauã/Alessandra.
      const sozinha = cfg.abre8 && !natal && (pres.includes(gid) !== pres.includes("C")) ? (pres.includes(gid) ? gid : "C") : null;
      // Só 3 pessoas na loja (gerente + caixa + 1 vendedora): para ter 2 na abertura e 2 no fechamento, a vendedora faz 8–18h com 2h de almoço (14–16h) e a gerente almoça às 12h.
      const vs3 = base.filter((id) => id !== "C" && id !== gid);
      const longa = cfg.abre8 && !natal && !sozinha && base.length === 3 && pres.includes(gid) && pres.includes("C") && vs3.length === 1 ? vs3[0] : null;
      const rest = nao.filter((id) => id !== "C" && id !== gid && !(natal && id === gidClose) && !semV.includes(id) && id !== closerV);
      const sozH = sozinha === "C" ? cfg.sozC : 13;
      const fixo = (id) => (longa === id ? 14 : sozinha === id ? sozH : semV.includes(id) ? (natal ? 12 : 15) : id === gidClose && natal ? cfg.natalL : id === gid ? (natal ? cfg.natalL : longa ? 12 : 14) : id === "C" ? (natal ? cfg.natalC : cfg.almC) : semV.includes(id) ? 12 : cedo.includes(id) ? 12 : id === closerV ? 14 : null);
      const usado = new Set(pres.map(fixo).filter((x) => x !== null)); if (sozinha) { usado.add(sozH + 1); if (sozinha === "C") usado.add(14); else usado.add(14); }
      const almR = {}; rest.forEach((id, i) => { const livre = [15, 13, 14, 12].find((h) => !usado.has(h)); // com 4 ou menos pessoas, cada uma almoça numa hora diferente
        almR[id] = pres.length <= 4 && livre ? livre : i % 2 === 0 ? 15 : 14; usado.add(almR[id]); });
      const alm = (id) => (fixo(id) !== null ? fixo(id) : almR[id]);
      pres.forEach((id) => {
        if (sozinha === id) { sh[id][d] = { s: 8 * 60, e: 18 * 60, l: sozH, lh: 2 }; return; }
        if (longa === id) { sh[id][d] = { s: 8 * 60, e: 18 * 60, l: 14, lh: 2 }; return; }
        if (semV.includes(id)) { sh[id][d] = { s: 9 * 60, e: 18 * 60, l: natal ? 12 : 15 }; return; }
        if (natal && id === gidClose) { sh[id][d] = { s: 9 * 60, e: Cl, l: cfg.natalL }; return; }
        if (natal && id === "C") { sh[id][d] = { s: O, e: Cl, l: cfg.natalC, lh: 2 }; return; }
        const s0 = cedo.includes(id) ? O : id === closerV ? Cl - 600 : 9 * 60; sh[id][d] = { s: s0, e: s0 + (id === closerV ? 600 : 540), l: alm(id) }; });
      meio.forEach((id) => { const c = comp.find((x) => x.id === id); if (c.h >= 8) { cel[id][d] = "FOLGA"; return; } const s0 = id === "C" ? O : Math.max(O, 9 * 60); sh[id][d] = { s: s0, e: s0 + 480 - c.h * 60, l: null }; });
    }
    // Semanas de dezembro: completa as horas (15 em 15 min) até 42h por pessoa — ou o máximo que o horário da loja deixa, igual para todos.
    let meta = null;
    if (SEMANAS_META.has(isoSeg)) {
      const info = ids.filter((id) => id !== "G" && id !== "C" && id !== gidClose).map((id) => { let net = tipo === "trans" ? 960 : 0, room = 0; const dias = [];
        for (let d = 0; d < 6; d++) { const x = sh[id][d]; if (!x) continue; const g = x.e - x.s; net += g - (x.l != null ? (x.lh || 1) * 60 : 15);
          let r = (fechaH[d] - abreH[d]) * 60 - g; if (d < 5) r = Math.min(r, 660 - g); r = Math.max(0, r); dias.push({ d, r }); room += r; }
        return { id, net, room, dias }; });
      const T = Math.min(LIMITE_MIN, ...info.map((i) => i.net + i.room)); meta = T;
      info.forEach((i) => { let need = T - i.net;
        const ext = (d) => { const x = sh[i.id][d]; if (x.e === fechaH[d] * 60) x.s -= 15; else x.e += 15; };
        while (need > 0) { let moved = false;
          for (const dd of i.dias.filter((x) => x.d < 5)) { if (need <= 0) break; if (dd.r >= 15) { ext(dd.d); dd.r -= 15; need -= 15; moved = true; } }
          if (!moved) { const sb = i.dias.find((x) => x.d === 5 && x.r >= 15); if (!sb) break; ext(5); sb.r -= 15; need -= 15; } } });
    }
    ids.forEach((id) => { for (let d = 0; d < 6; d++) { const x = sh[id][d]; if (!x) continue;
      cel[id][d] = fm(x.s) + "–" + fm(x.e) + "h" + (x.l == null ? "" : " · " + x.l + "–" + (x.l + (x.lh || 1)) + "h"); } });
    const presentes = DIAS.map((_, d) => (fechDia[d] || (tipo === "trans" && d < 2) ? null : ids.filter((id) => !semV.includes(id) && cel[id][d] !== "FOLGA" && cel[id][d] !== "regime atual").length));
    return { tipo, datas, fechDia, fechaH, folga, cel, presentes, meta, semV, gid };
  }

  // ===== Regras de 07/12/2026 (Athila): seg–sex 8–18h com 2h de almoço (L5 9–18h com 1h); sábado direto 8–15h (L5 9–15h) sem almoço;
  // almoço em 3 ondas de 2h (11–13, 12–14, 13–15); dia sem caixa = todos com 1h de almoço (9h líquidas); vendedora que folga no sábado também
  // faz 1h de almoço no dia em que a gerente folga; loja com mais de 4 vendedoras = metade 11–13 e metade 13–15; Alessandra e Kauan sempre folgam sábado.
  const FERIAS = { // férias de 2027 (mês inteiro): id da pessoa na loja
    L1: [{ id: "V0", de: "2027-01-04", ate: "2027-01-31" }, { id: "C", de: "2027-04-01", ate: "2027-04-30" }, { id: "G", de: "2027-05-01", ate: "2027-05-31" }],
    L4: [{ id: "V2", de: "2027-01-04", ate: "2027-01-31" }, { id: "G", de: "2027-02-01", ate: "2027-02-28" }, { id: "V0", de: "2027-07-01", ate: "2027-07-31" }, { id: "C", de: "2027-08-01", ate: "2027-08-31" }],
  };
  // Ronald (L4, V3) cobre a Rayra na L1 em janeiro: a escala de janeiro da Rayra é dele.
  const SUBST = { L1: [{ id: "V0", nome: "Ronald Lima", de: "2027-01-04", ate: "2027-01-31", deLoja: "L4", deId: "V3" }] };
  const ONDAS2 = { 1: 11, 2: 12, 3: 13 };
  function pontuar(cfg, cel, fim, d) { // cel: {id: "8–18h · 11–13h"|…}; pontua presença (n<2 pesa muito)
    const res = { cel: {}, fechaH: [], semV: cfg.semVenda ? ["G"] : [] }; res.fechaH[d] = fim; Object.keys(cel).forEach((id) => { res.cel[id] = []; res.cel[id][d] = cel[id]; });
    const nl = naLojaPorHora(res, d); let sc = 0;
    const a8 = cfg.abre8 || cfg.abreNovo; for (let h = (a8 ? 8 : 9); h < fim; h++) { const min = h === (a8 ? 8 : 9) || h === fim - 1 ? 2 : 3; if (nl[h] < min) sc += nl[h] < 2 ? 1000 : 1; }
    return sc;
  }
  function almocoDia(loja, cfg, W, folgaDia, nSem, d, semSabOff, outrasLojas) { // devolve {id:{l,lh}} para as pessoas de W (já sem folga)
    const semV = cfg.semVenda ? ["G"] : [], out = {}, abre = (cfg.abre8 || cfg.abreNovo) ? 8 : 9, hasC = W.includes("C"), hasG = W.includes("G"), a8 = cfg.abre8 || cfg.abreNovo;
    const vs = W.filter((id) => /^V/.test(id)), grande = cfg.V.length > 4;
    const mk = (id, l, lh) => { out[id] = { l, lh }; };
    const cel = () => { const c = {}; W.forEach((id) => { const o = out[id]; if (o) c[id] = abre + "–18h · " + o.l + "–" + (o.l + o.lh) + "h"; else c[id] = abre + "–18h"; }); return c; };
    if (!a8) { // (não usado desde a L5 passar a abrir às 8h) 9–18h com 1h de almoço (caixa 13h, gerente 14h; vendedoras 12h e 15h)
      if (hasC) mk("C", 13, 1); if (hasG) mk("G", 14, 1);
      const livres = [12, 15, 11].filter((h) => !Object.values(out).some((o) => o.l === h)); vs.forEach((id, i) => mk(id, livres[i % livres.length], 1)); return out; }
    const ondaC = (cfg.onda && cfg.onda.C) || 1, ondaG = ondaC === 1 ? 3 : 1;
    const semCaixa = !hasC;
    if (semCaixa) { // dia sem caixa: todos 1h de almoço (9h líquidas); L1: a Tatiane almoça 11–13 e assume o caixa a partir das 13h
      const slots = [11, 12, 13, 14]; if (hasG) { if (loja === "L1") mk("G", 11, 2); else mk("G", 12, 1); }
      const livres = vs.filter((id) => id !== "G"); const comb = []; const rec = (i, cur) => { if (i === livres.length) { comb.push(cur.slice()); return; } for (const sl of slots) { cur.push(sl); rec(i + 1, cur); cur.pop(); } }; rec(0, []);
      let melhor = null; comb.forEach((cmb) => { const o2 = {}; livres.forEach((id, i) => (o2[id] = cmb[i])); const c = cel(); livres.forEach((id) => (c[id] = abre + "–18h · " + o2[id] + "–" + (o2[id] + 1) + "h"));
        let sc = pontuar(cfg, c, 18, d); const dist = new Set(cmb).size; sc += (livres.length - dist) * 2; livres.forEach((id, i) => { const pref = slots[(i + nSem + d) % slots.length]; if (o2[id] !== pref) sc += 0.1; });
        if (!melhor || sc < melhor.sc) melhor = { sc, o2 }; });
      if (melhor) livres.forEach((id) => mk(id, melhor.o2[id], 1)); return out; }
    const trocaCG = hasC && hasG && !cfg.semVenda && loja !== "L1" && cfg.abre8, pares = trocaCG ? [[ondaC, ondaG], [ondaG, ondaC]] : [[ondaC, ondaG]];
    if (hasC) mk("C", ONDAS2[ondaC], 2);
    if (hasG) { mk("G", ONDAS2[ondaG], 2); if (outrasLojas && outrasLojas.marinesFolga && loja === "L4") mk("G", 13, 2); }
    const pequeno = W.filter((id) => !semV.includes(id)).length <= 3, ondasV = grande ? [1, 3] : [1, 2, 3], livres = vs.filter((id) => id !== "G"); const comb = []; const rec = (i, cur) => { if (i === livres.length) { comb.push(cur.slice()); return; } const id = livres[i];
      if (!hasG && semSabOff.has(id)) { for (const sl of [11, 12, 13, 14]) { cur.push(sl * 10 + 1); rec(i + 1, cur); cur.pop(); } return; } // 1h (vendedora que folga no sábado, dia sem gerente)
      for (const o of ondasV) { cur.push(o * 10 + 2); rec(i + 1, cur); cur.pop(); }
      if (pequeno) for (const sl of [11, 12, 13, 14, 15]) { cur.push(sl * 10 + 1); rec(i + 1, cur); cur.pop(); } }; rec(0, []); // loja com só 3 pessoas: pode encurtar um almoço p/ ninguém ficar sozinha
    let melhor = null; comb.forEach((cmb) => { const c = cel(); livres.forEach((id, i) => { const c1 = cmb[i], lh = c1 % 10, l = lh === 2 ? ONDAS2[Math.floor(c1 / 10)] : Math.floor(c1 / 10); c[id] = abre + "–18h · " + l + "–" + (l + lh) + "h"; });
      let sc = pontuar(cfg, c, 18, d) + cmb.filter((x) => x % 10 === 1).length * 0.5 + cmb.filter((x) => x === 151).length * 0.5; if (grande) { const n1 = cmb.filter((x) => x === 12).length, n3 = cmb.filter((x) => x === 32).length; sc += Math.abs(n1 - n3) * 3; }
      livres.forEach((id, i) => { const pref = ((i + nSem + d) % 3) + 1; if (Math.floor(cmb[i] / 10) !== pref) sc += 0.1; });
      if (!melhor || sc < melhor.sc) melhor = { sc, cmb }; });
    if (melhor) livres.forEach((id, i) => { const c1 = melhor.cmb[i], lh = c1 % 10, l = lh === 2 ? ONDAS2[Math.floor(c1 / 10)] : Math.floor(c1 / 10); mk(id, l, lh); });
    return out;
  }
  const meioDias = (comp, id, datas) => { const o = {}; comp.filter((c) => c.id === id && c.h < 8).forEach((c) => { const d = datas.indexOf(c.data); if (d >= 0) o[d] = 1; }); return o; };
  function semanaBase(loja, isoSeg, opts) {
    opts = opts || {};
    const r0 = semanaAntiga(loja, isoSeg, opts); if (r0.tipo === "antes") return r0;
    const cfg = LOJAS[loja], ids = ordemBase(cfg), semV = r0.semV || [], datas = r0.datas, fechaH = r0.fechaH.slice(), abre = (cfg.abre8 || cfg.abreNovo) ? 8 : 9, nSem = semanasEntre(CICLO0, isoSeg);
    const natalSem = fechaH.some((h, d) => d < 5 && h > 18), cel = {}; ids.forEach((id) => (cel[id] = Array(6).fill(null)));
    fechaH[5] = 16;
    const comp = opts.comp || COMP[loja] || [], ferias = (FERIAS[loja] || []), subst = (SUBST[loja] || []).filter((x) => datas.some((dt) => dt >= x.de && dt <= x.ate)), nomesSem = {};
    subst.forEach((x) => (nomesSem[x.id] = x.nome));
    const fora = (id, dt) => (!subst.some((x) => x.id === id && dt >= x.de && dt <= x.ate) && ferias.some((f) => f.id === id && dt >= f.de && dt <= f.ate)) ? "FÉRIAS" : null;
    // L4: Ronald (V3) está cobrindo a Rayra na L1 em janeiro
    const emOutra = (id, dt) => loja === "L4" && id === "V3" && dt >= SUBST.L1[0].de && dt <= SUBST.L1[0].ate;
    const sabOff = new Set(ids.filter((id) => r0.folga[id] === 5));
    for (let d = 0; d < 6; d++) {
      const dt = datas[d];
      if (r0.tipo === "trans" && d < 2) { ids.forEach((id) => (cel[id][d] = "regime atual")); continue; }
      if (r0.fechDia[d]) { ids.forEach((id) => (cel[id][d] = "FECHADO")); continue; }
      if (natalSem && d < 5) { ids.forEach((id) => (cel[id][d] = r0.cel[id][d])); continue; }
      const W = [], meio = {};
      ids.forEach((id) => {
        const f = fora(id, dt); if (f) { cel[id][d] = f; return; }
        if (emOutra(id, dt)) { cel[id][d] = "NA L1"; return; }
        if (r0.folga[id] === d || (d === 5 && cfg.gSabFolga && id === "G")) { cel[id][d] = "FOLGA"; return; }
        const c = comp.find((x) => x.id === id && x.data === dt);
        if (c && c.h >= 8) { cel[id][d] = "FOLGA"; return; }
        if (c) { meio[id] = c; return; }
        W.push(id); });
      if (d === 5) { W.forEach((id) => (cel[id][5] = abre + "–16h")); }
      else {
        const folgaMarines = loja === "L4" ? ((() => { const r1 = semanaAntiga("L1", isoSeg, {}); return r1.folga && r1.folga.C === d; })()) : false;
        const alm = almocoDia(loja, cfg, W, r0.folga, nSem, d, new Set(W.filter((id) => sabOff.has(id))), { marinesFolga: folgaMarines });
        W.forEach((id) => { const o = alm[id]; cel[id][d] = abre + "–18h" + (o ? " · " + o.l + "–" + (o.l + o.lh) + "h" : ""); }); }
      Object.keys(meio).forEach((id) => (cel[id][d] = abre + "–" + (abre + 3) + "h"));
    }
    // Fecha 42h por pessoa (decisão 07/12): encurta almoços de 2h para 1h (início mantido) até chegar em 42h; se passar de 42h, devolve 1h.
    if (!natalSem) ids.forEach((id) => { const vals = cel[id], ncomp = vals.filter((c) => c === "FOLGA").length;
      if (vals.some((c) => c === "FÉRIAS" || c === "NA L1") || ncomp > 1 || Object.keys(meioDias(comp, id, datas)).length) return;
      const res = { cel: { [id]: cel[id] }, tipo: r0.tipo };
      const protegido = (d) => loja === "L1" && id === "G" && (() => { const x = parse(cel.C[d]); return !x; })();
      for (let g = 0; g < 8 && minutos(res, id) > LIMITE_MIN; g++) { let feito = false;
        for (let d = 4; d >= 0 && !feito; d--) { const x = parse(cel[id][d]); if (x && x.l !== null && x.le - x.l === 1) { cel[id][d] = fm(x.s) + "–" + fm(x.e) + "h · " + x.l + "–" + (x.l + 2) + "h"; feito = true; } }
        if (!feito) break; }
      for (let g = 0; g < 8 && minutos(res, id) < LIMITE_MIN; g++) { let melhor = null;
        for (let d = 0; d < 5; d++) { const x = parse(cel[id][d]); if (!x || x.l === null || x.le - x.l !== 2 || protegido(d)) continue;
          const cur = {}; ids.forEach((o) => { cur[o] = cel[o][d]; }); const antes = pontuar(cfg, cur, 18, d); cur[id] = fm(x.s) + "–" + fm(x.e) + "h · " + x.l + "–" + (x.l + 1) + "h"; const sc = pontuar(cfg, cur, 18, d) - antes + ((d + id.length + nSem) % 5) * 0.01;
          if (!melhor || sc < melhor.sc) melhor = { d, sc, novo: cur[id] }; }
        if (!melhor) break; cel[id][melhor.d] = melhor.novo; } });
    const presentes = DIAS.map((_, d) => (r0.fechDia[d] || (r0.tipo === "trans" && d < 2) ? null : ids.filter((id) => !semV.includes(id) && parse(cel[id][d])).length));
    return Object.assign({}, r0, { cel, fechaH, presentes, meta: natalSem ? r0.meta : null, nomesSem, comSubst: subst.length > 0 });
  }

  // ===== Apoio: Alessandra (gerente geral) e Kauan (reserva do caixa) cobrem os caixas da L1 e da L4; Tanaia cobre o almoço da Bia em janeiro/2027.
  // Os dois sempre folgam no sábado. Kauan: férias em janeiro; Alessandra: férias em fevereiro.
  const APOIO_FERIAS = { K: [{ de: "2027-01-04", ate: "2027-01-31" }], A: [{ de: "2027-02-01", ate: "2027-02-28" }] };
  const noPer = (id, dt) => (APOIO_FERIAS[id] || []).some((f) => dt >= f.de && dt <= f.ate);
  function alocarApoio(isoSeg, b1, b4) {
    const datas = b1.datas, out = { A: Array(6).fill(null), K: Array(6).fill(null), T: Array(6).fill(null) }, nota = { A: Array(6).fill(""), K: Array(6).fill(""), T: Array(6).fill("") }, avisos = [];
    const nSem = semanasEntre(CICLO0, isoSeg), fmh = (h) => h + "h";
    for (let d = 0; d < 6; d++) {
      const dt = datas[d];
      if (b1.tipo === "trans" && d < 2) { ["A", "K"].forEach((id) => (out[id][d] = "regime atual")); continue; }
      if (b1.fechDia[d]) { ["A", "K"].forEach((id) => (out[id][d] = "FECHADO")); continue; }
      if (d === 5) { ["A", "K"].forEach((id) => (out[id][d] = "FOLGA")); continue; }
      const disp = ["A", "K"].filter((id) => !noPer(id, dt)); ["A", "K"].forEach((id) => { if (noPer(id, dt)) out[id][d] = "FÉRIAS"; });
      const tasks = [], tanaia = dt >= "2027-01-04" && dt <= "2027-01-31";
      [["L1", b1], ["L4", b4]].forEach(([S, b]) => {
        const c = b.cel.C[d], x = parse(c), g = parse(b.cel.G[d]);
        let de = null; if (c === "FOLGA" || c === "FÉRIAS") de = 8; else if (x && x.l === null && x.e - x.s <= 240) de = Math.round(x.e / 60);
        if (de !== null) { let ate = 18; if (S === "L1" && g) ate = g.l !== null ? Math.max(de, g.le) : 18; if (ate > de) tasks.push({ S, s: de, e: ate, tipo: "dia" }); return; }
        if (x && x.l !== null) { const gOk = S === "L1" && g && !(g.l !== null && g.l < x.le && x.l < g.le); if (!gOk) tasks.push({ S, s: x.l, e: x.le, tipo: "almoco" }); } });
      const dos = tasks.filter((t) => t.S === "L4" && t.tipo === "almoco" && tanaia), outras = tasks.filter((t) => !dos.includes(t));
      if (dos.length) { const t = dos[0]; out.T[d] = t.s + "–" + t.e + "h"; nota.T[d] = "caixa da L4 (almoço da Bia)"; }
      let melhor = null; const starts = [11, 12, 13];
      const lun = (n) => { const r = []; const rec = (i, cur) => { if (i === n) { r.push(cur.slice()); return; } for (const s0 of starts) { cur.push(s0); rec(i + 1, cur); cur.pop(); } }; rec(0, []); return r; };
      const ass = (n, k) => { const r = []; const rec = (i, cur) => { if (i === n) { r.push(cur.slice()); return; } for (let q = -1; q < k; q++) { cur.push(q); rec(i + 1, cur); cur.pop(); } }; rec(0, []); return r; };
      lun(disp.length).forEach((L) => ass(outras.length, disp.length).forEach((Ass) => {
        let sc = 0, ok = true; const ocup = disp.map(() => []);
        outras.forEach((t, i) => { const q = Ass[i]; if (q < 0) { sc += 1000 * (t.e - t.s); return; } const ls = L[q], le = ls + 2; if (t.s < le && ls < t.e) sc += 50 * (Math.min(le, t.e) - Math.max(ls, t.s));
          if (ocup[q].some((o) => o.s < t.e && t.s < o.e)) { ok = false; return; } ocup[q].push(t); });
        if (!ok) return;
        disp.forEach((id, q) => { const lojas = new Set(ocup[q].map((t) => t.S)); sc += (lojas.size > 1 ? 1 : 0); ocup[q].forEach((t) => { if ((id === "A" && t.S === "L4") || (id === "K" && t.S === "L1")) sc += 0.5; }); sc += Math.abs(L[q] - (id === "A" ? 11 : 12)) * 0.1; });
        if (!melhor || sc < melhor.sc) melhor = { sc, L, Ass }; }));
      if (!disp.length) outras.forEach((t) => avisos.push(fmDia(dt) + ": caixa da " + t.S + " sem cobertura " + t.s + "–" + t.e + "h"));
      if (melhor) disp.forEach((id, q) => { const ls = melhor.L[q]; out[id][d] = "8–18h · " + ls + "–" + (ls + 2) + "h";
        const mine = outras.filter((t, i) => melhor.Ass[i] === q).sort((a, b) => a.s - b.s); nota[id][d] = mine.map((t) => "caixa " + t.S + " " + t.s + "–" + t.e + "h").join(" · ");
        outras.forEach((t, i) => { if (melhor.Ass[i] < 0) avisos.push(fmDia(dt) + ": caixa da " + t.S + " sem cobertura " + t.s + "–" + t.e + "h");
          else if (melhor.Ass[i] === q) { const le = ls + 2, a0 = Math.max(ls, t.s), b0 = Math.min(le, t.e); if (a0 < b0) avisos.push(fmDia(dt) + ": " + (id === "A" ? "Alessandra" : "Kauan") + " almoça " + ls + "–" + le + "h e o caixa da " + t.S + " fica sem apoio " + a0 + "–" + b0 + "h (uma vendedora cobre)"); } }); });
    }
    // 42h para Alessandra e Kauan: encurta almoços de 2h para 1h (início mantido), sem desfazer cobertura
    ["A", "K"].forEach((id) => { const res = { cel: { [id]: out[id] }, tipo: b1.tipo }; if (out[id].some((c) => c === "FÉRIAS")) return;
      for (let g = 0; g < 6 && minutos(res, id) < LIMITE_MIN; g++) { let feito = false; for (let k = 0; k < 5 && !feito; k++) { const d = (k + nSem + (id === "K" ? 2 : 0)) % 5, x = parse(out[id][d]); if (x && x.l !== null && x.le - x.l === 2) { out[id][d] = "8–18h · " + x.l + "–" + (x.l + 1) + "h"; feito = true; } } if (!feito) break; } });
    return { out, nota, avisos };
  }
  const fmDia = (iso) => { const [y, m, dd] = iso.split("-"); return dd + "/" + m; };
  function semana(loja, isoSeg, opts) {
    opts = opts || {}; const base = semanaBase(loja, isoSeg, opts);
    if (loja !== "L1" && loja !== "L4") return base;
    const cfg = LOJAS[loja], extra = (cfg.apoio || []).map((p) => p[0]);
    if (base.tipo === "antes") { extra.forEach((id) => (base.cel[id] = Array(6).fill("regime atual"))); return base; }
    const outra = semanaBase(loja === "L1" ? "L4" : "L1", isoSeg, { fechados: opts.fechados }), b1 = loja === "L1" ? base : outra, b4 = loja === "L1" ? outra : base;
    const ap = alocarApoio(isoSeg, b1, b4), cel = Object.assign({}, base.cel), notas = {};
    if (loja === "L1") { cel.A = ap.out.A; cel.K = ap.out.K; notas.A = ap.nota.A; notas.K = ap.nota.K; }
    else { cel.G = cel.G.map((c, d) => (c === "FÉRIAS" || c === "FECHADO" || c === "regime atual" ? c : d === 5 ? c : ap.out.A[d] || c)); cel.K = ap.out.K; cel.T = ap.out.T; notas.G = ap.nota.A; notas.K = ap.nota.K; notas.T = ap.nota.T; }
    return Object.assign({}, base, { cel, notas, avisos: ap.avisos, semV: [...(base.semV || []), ...extra] });
  }

  const PAT = /^(\d+)(?::(\d\d))?–(\d+)(?::(\d\d))?h(?: · (\d+)–(\d+)h)?$/;
  function parse(c) { const m = PAT.exec(c || ""); if (!m) return null;
    return { s: +m[1] * 60 + +(m[2] || 0), e: +m[3] * 60 + +(m[4] || 0), l: m[5] ? +m[5] : null, le: m[6] ? +m[6] : null }; }
  /** Quantas pessoas ficam na loja em cada hora cheia (8..19) de um dia — considera turno e almoço. */
  function naLojaPorHora(res, d) {
    const out = {};
    for (let h = 8; h < 20; h++) out[h] = Object.keys(res.cel).filter((id) => { if ((res.semV || []).includes(id)) return false; const x = parse(res.cel[id][d]); if (!x) return false;
      return x.s <= h * 60 && x.e >= (h + 1) * 60 && !(x.l !== null && x.l <= h && h < x.le); }).length;
    return out;
  }
  /** Horas com gente de menos: precisa de 2 na abertura (8h) e na última hora e de 3 no meio. */
  function alertas(res, d) {
    const nl = naLojaPorHora(res, d), fim = res.fechaH[d], faltas = [];
    for (let h = 8; h < fim; h++) { if (h === 8 && !(nl[8] > 0)) continue; const min = h === 8 || h === fim - 1 ? 2 : 3; if (nl[h] < min) faltas.push({ hora: h, n: nl[h] }); }
    return faltas;
  }

  /** Minutos trabalhados na semana: dia útil = turno − 1h de almoço; sábado = turno − 15 min de intervalo; "regime atual" = 8h. */
  function minutos(res, id) { return res.cel[id].reduce((t, c) => { if (c === "regime atual") return res.tipo === "trans" ? t + 480 : t; const x = parse(c); if (!x) return t; return t + (x.e - x.s) - (x.l !== null ? (x.le - x.l) * 60 : 0); }, 0); }
  const hm = (min) => Math.floor(min / 60) + "h" + (min % 60 ? String(min % 60).padStart(2, "0") : "");
  /** Média de minutos por semana ao longo de um ciclo completo (12 semanas, sem feriados, sem trocas). */
  function mediaCiclo(loja) {
    const cfg = LOJAS[loja], tot = {}; ordem(cfg).forEach((id) => (tot[id] = 0));
    for (let i = 0; i < CICLO_SEMANAS; i++) { const r = semana(loja, addDias(CICLO0, 7 * i), { fechados: new Set() }); Object.keys(tot).forEach((id) => (tot[id] += minutos(r, id))); }
    Object.keys(tot).forEach((id) => (tot[id] = Math.round(tot[id] / CICLO_SEMANAS))); return tot;
  }
  const api = { COMP, FERIAS, SUBST, CICLO_SEMANAS, HORARIO_FECHA, SEMANAS_META, LIMITE_MIN, minutos, hm, mediaCiclo, DIAS, LOJAS, FECHADOS_PADRAO, TRANSICAO, CICLO0, ONDAS, ALMOCO_HORAS, alertas, pessoas, ordem, semana, naLojaPorHora, segundaDe, addDias, semanasEntre };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Escala5x2 = api;
})(typeof window !== "undefined" ? window : globalThis);
