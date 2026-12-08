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
    L4: { abre8: true, nome: "L4 · MissBeleza Altamira", gerenteVende: false, semVenda: true, natalFixo: "V0", G: "Alessandra", C: "Bia", V: ["Bruna Figueiró", "Debora Emily", "Josilene", "Ronald Lima", "Helen Paula", "Tanaia"], entra: { V5: "2027-01-04" }, sai: { V2: "2027-02-01", V3: "2027-02-01" }, sabV: [0, 1, 4],
      natalSeq: ["V2", "V3", "V1", "V4"], novas: { V3: "2027-01-31", V4: "2027-02-28" }, apoio: [["K", "Kauan", "Reserva do caixa"]], gOff: 1, gSabFolga: true, onda: { C: 3, G: 1 }, cOff: 2, vOff: [1, 0, 3, 4, 2, 3], nSab: 1, almC: 12, sozC: 11, natalC: 14, natalL: 12 },
    L5: { abre8: false, abreNovo: true, nome: "L5 · MissBeleza Santarém", gerenteVende: true, G: "Rosiene Silva (Rose)", C: "Diego", V: ["Rayssa Elis", "Mikaelly Borges"], novas: { V1: "2027-02-28" }, novaLivre: true, gOff: 0, cOff: 3, vOff: [2, 1], nSab: 0, almC: 13, sozC: 13, natalC: 12, natalL: 15 },
    // Miss Beleza Express (Santarém, emp 12): abre 8h–18h. Karina = gerente (vende e cobre o caixa). Caixa sem nome definido.
    // Gerente cobre o caixa (sem reserva compartilhada com a L5), então o almoço do caixa pode coincidir. Laiany é nova (entrou nov/26).
    L6: { abre8: true, nome: "L6 · MissBeleza Express (Santarém)", gerenteVende: true, G: "Karina Paiva", C: "Caixa", V: ["Joyce Rafaela", "Laiany Ribeiro"], novas: { V1: "2027-02-28" }, novaLivre: true, gOff: 0, cOff: 3, vOff: [2, 1], nSab: 1, onda: { C: 1, G: 3 }, almC: 13, sozC: 13, natalC: 12, natalL: 15 },
  };
  // Folga de cada pessoa na semana de transição (dia 0=seg…5=sáb; 9 = não folga na semana: Rose compensa em janeiro).
  const FORCAR_TRANS = { L1: { G: 3, C: 4, V0: 3, V1: 2, V2: 5 }, L3: { G: 3, C: 4, V0: 2, V1: 5 }, L4: { G: 9, C: 3, V0: 2, V1: 2, V2: 3, V3: 4, V4: 5 }, L5: { G: 9, C: 4, V0: 2, V1: 3 }, L6: { G: 3, C: 4, V0: 2, V1: 5 } };
  // Compensação em janeiro das horas extras do Natal (decisão 04/12/2026): h=5 → só trabalha 3h naquele dia (meio dia de folga); h=8 → dia inteiro de folga.
  const COMP = {"L1": [], "L3": [], "L4": [], "L5": [], "L6": []}; // 08/12: sem hora extra a compensar (caixa sai às 18h e semana com feriado tem folga: ficam abaixo de 42h) — dias escolhidos para não coincidir com folgas e cair em dia fraco (ver cartilha)
  const FECHADOS_PADRAO = ["2026-12-25", "2027-01-01"];
  const TRANSICAO = "2026-12-14"; // segunda da semana em que começa o 5x2 (quarta 16/12)
  const CICLO0 = "2027-01-04"; // segunda da 1ª semana do ciclo normal
  const LIMITE_MIN = 42 * 60; // teto semanal vigente: 42h até dez/2027 (a regra seguinte deve ser confirmada)
  // Dezembro/2026: cada semana abaixo fecha com 42h por pessoa (ou o máximo que o horário da loja permite, igual para todos).
  const SEMANAS_META = new Set([]); /* 08/12: sem esticar turnos (semana com feriado + folga fica abaixo de 42h) */ // só a semana do horário até 20h estica os turnos para fechar 42h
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
  function semanaAntiga(loja, isoSeg, opts) { // vendedora que ainda não entrou (cfg.entra) fica fora do motor antigo; as linhas dela saem vazias (null)
    const r = semanaAntiga0(loja, isoSeg, opts); ordemBase(LOJAS[loja]).forEach((id) => { if (!r.cel[id]) r.cel[id] = Array(6).fill(null); }); return r; }
  function semanaAntiga0(loja, isoSeg, opts) {
    opts = opts || {};
    const cfg = LOJAS[loja], ids = ordemBase(cfg).filter((id) => !(cfg.entra && cfg.entra[id] && addDias(isoSeg, 6) < cfg.entra[id]) && !(cfg.sai && cfg.sai[id] && isoSeg >= cfg.sai[id])), n = cfg.V.length, gid = "G", semV = cfg.semVenda ? ["G"] : [], gidClose = cfg.semVenda ? cfg.natalFixo : "G";
    const fechados = opts.fechados || new Set(FECHADOS_PADRAO);
    const datas = DIAS.map((_, i) => addDias(isoSeg, i));
    const fechDia = datas.map((x) => fechados.has(x));
    const fechaH = datas.map((x, i) => (i === 5 ? (isoSeg >= TRANSICAO ? 16 : 14) : HORARIO_FECHA[x] || 18));
    const abreH = datas.map(() => (cfg.abre8 ? 8 : 9));
    let tipo = "norm";
    if (isoSeg < TRANSICAO) tipo = "antes";
    else if (isoSeg === TRANSICAO) tipo = "norm"; // 08/12: as folgas começam já na segunda 14/12 (antes seg/ter ainda eram do regime antigo)
    else if (fechDia.slice(0, 5).some(Boolean)) tipo = "fer";
    const cel = {}; ids.forEach((id) => (cel[id] = Array(6).fill(null)));
    if (tipo === "antes") { ids.forEach((id) => cel[id].fill("regime atual")); return { tipo, datas, fechDia, fechaH, folga: {}, cel, presentes: Array(6).fill(null) }; }
    const nSem = semanasEntre(CICLO0, isoSeg), w = ((nSem % CICLO_SEMANAS) + CICLO_SEMANAS) % CICLO_SEMANAS;
    const folga = {};
    if (tipo === "norm" || tipo === "trans" || tipo === "fer") { // 08/12: semana com feriado também tem folga (quem cairia no dia fechado troca de dia)
      folga.G = cfg.gOff; folga.C = cfg.cOff;
      const sab = new Set(), sv = cfg.sabV || cfg.V.map((_, i) => i); if (tipo === "norm" || tipo === "fer") for (let j = 0; j < cfg.nSab; j++) sab.add(sv[(((nSem * cfg.nSab + j) % sv.length) + sv.length) % sv.length]);
      cfg.V.forEach((_, i) => { const id = "V" + i; let f = cfg.vOff[i];
        // Vendedora nova (< 3 meses): a folga de dia útil muda a cada semana para medirmos o desempenho em todos os dias.
        if (cfg.novas && cfg.novas[id] && isoSeg <= cfg.novas[id]) f = (((cfg.vOff[i] + nSem) % 5) + 5) % 5;
        folga[id] = sab.has(i) ? 5 : f; });
      // Loja pequena (L5, Express): a vendedora nova só folga em dia em que ninguém mais folga (presença mínima vale mais que variar o dia).
      if (cfg.novaLivre && (tipo === "norm" || tipo === "fer")) cfg.V.forEach((_, i) => { const id = "V" + i; if (!(cfg.novas && cfg.novas[id] && isoSeg <= cfg.novas[id]) || folga[id] === 5) return;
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
    if (tipo === "norm" || tipo === "trans" || tipo === "fer") (opts.trocas || []).forEach(({ a, b }) => {
      if (folga[a] !== undefined && folga[b] !== undefined) { const t = folga[a]; folga[a] = folga[b]; folga[b] = t; } });
    if (opts.forcar) Object.assign(folga, opts.forcar);
    if (tipo === "norm" || tipo === "fer") { // semana com feriado: quem folgaria no dia fechado ainda precisa folgar — passa para outro dia útil aberto (o menos concorrido)
      const cnt = {}; ids.forEach((id) => { if (folga[id] !== undefined) cnt[folga[id]] = (cnt[folga[id]] || 0) + 1; });
      ids.filter((id) => folga[id] !== undefined && folga[id] < 5 && fechDia[folga[id]]).forEach((id) => { const outro = id === "G" ? folga.C : id === "C" ? folga.G : undefined;
        const cand = [0, 1, 2, 3, 4].filter((d) => !fechDia[d] && d !== outro); cand.sort((a, b) => (cnt[a] || 0) - (cnt[b] || 0) || Math.abs(a - folga[id]) - Math.abs(b - folga[id]));
        if (cand.length) { cnt[cand[0]] = (cnt[cand[0]] || 0) + 1; folga[id] = cand[0]; } }); }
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
        if (natal && id === "C") { sh[id][d] = { s: O, e: 18 * 60, l: cfg.natalC, lh: 2 }; return; } // 08/12: caixa sai às 18h; 18–20h = Alessandra (L1) / Kauan (L4) ou a gerente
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
  const SUBST = { L1: [{ id: "V0", nome: "Ronald Lima", de: "2027-01-04", ate: "2027-01-31", deLoja: "L4", deId: "V3" }, { id: "V2", nome: "Ronald Lima", de: "2027-02-01", ate: "2099-12-31", deLoja: "L4", deId: "V3" }] };
  const ONDAS2 = { 1: 11, 2: 12, 3: 13 };
  // Horário de almoço FIXO por pessoa (decisão 08/12): onda 1 = 11–13h, 2 = 12–14h, 3 = 13–15h. Caixa e gerente: LOJAS[].onda. Dia sem caixa/gerente: mesma hora de início, com 1h.
  const ALMOCO_FIXO = { L1: { V0: 1, V1: 3, V2: 3 }, L3: { V0: 1, V1: 3 }, L4: { V0: 1, V1: 3, V2: 1, V3: 3, V4: 1, V5: 1 }, L5: { V0: 1, V1: 3 }, L6: { V0: 1, V1: 3 } };
  function pontuar(cfg, cel, fim, d) { // cel: {id: "8–18h · 11–13h"|…}; pontua presença (n<2 pesa muito)
    const res = { cel: {}, fechaH: [], semV: cfg.semVenda ? ["G"] : [] }; res.fechaH[d] = fim; Object.keys(cel).forEach((id) => { res.cel[id] = []; res.cel[id][d] = cel[id]; });
    const nl = naLojaPorHora(res, d); let sc = 0;
    const a8 = cfg.abre8 || cfg.abreNovo; for (let h = (a8 ? 8 : 9); h < fim; h++) { const min = h === (a8 ? 8 : 9) || h === fim - 1 || (h >= 11 && h < 15) ? 2 : 3; if (nl[h] < min) sc += nl[h] < 2 ? 1000 : 1; }
    return sc;
  }
  function almocoDia(loja, cfg, W, folgaDia, nSem, d, semSabOff, outrasLojas) { // devolve {id:{l,lh}} para as pessoas de W (já sem folga)
    const semV = cfg.semVenda ? ["G"] : [], out = {}, abre = (cfg.abre8 || cfg.abreNovo) ? 8 : 9, hasC = W.includes("C"), hasG = W.includes("G"), a8 = cfg.abre8 || cfg.abreNovo;
    const vs = W.filter((id) => /^V/.test(id)), grande = cfg.V.length > 4;
    const mk = (id, l, lh) => { out[id] = { l, lh }; };
    const cel = () => { const c = {}; W.forEach((id) => { const o = out[id]; if (o) c[id] = abre + "–18:30h · " + o.l + "–" + (o.l + o.lh) + "h"; else c[id] = abre + "–18:30h"; }); return c; };
    if (!a8) { // (não usado desde a L5 passar a abrir às 8h) 9–18h com 1h de almoço (caixa 13h, gerente 14h; vendedoras 12h e 15h)
      if (hasC) mk("C", 13, 1); if (hasG) mk("G", 14, 1);
      const livres = [12, 15, 11].filter((h) => !Object.values(out).some((o) => o.l === h)); vs.forEach((id, i) => mk(id, livres[i % livres.length], 1)); return out; }
    const ondaC = (cfg.onda && cfg.onda.C) || 1, ondaG = ondaC === 1 ? 3 : 1;
    const semCaixa = !hasC;
    if (semCaixa) { // dia sem caixa: todos 1h de almoço (9h líquidas); L1: a Tatiane almoça 11–13 e assume o caixa a partir das 13h
      const slots = [11, 12, 13, 14]; if (hasG) { if (loja === "L1") mk("G", 11, 2); else mk("G", 12, 1); }
      const livres = vs.filter((id) => id !== "G"); const fx = ALMOCO_FIXO[loja] || {}; if (livres.length && livres.every((id) => fx[id])) { livres.forEach((id) => mk(id, ONDAS2[fx[id]], 1)); return out; }
      const comb = []; const rec = (i, cur) => { if (i === livres.length) { comb.push(cur.slice()); return; } for (const sl of slots) { cur.push(sl); rec(i + 1, cur); cur.pop(); } }; rec(0, []);
      let melhor = null; comb.forEach((cmb) => { const o2 = {}; livres.forEach((id, i) => (o2[id] = cmb[i])); const c = cel(); livres.forEach((id) => (c[id] = abre + "–18:30h · " + o2[id] + "–" + (o2[id] + 1) + "h"));
        let sc = pontuar(cfg, c, 18, d); const dist = new Set(cmb).size; sc += (livres.length - dist) * 2; livres.forEach((id, i) => { const pref = slots[(i + nSem + d) % slots.length]; if (o2[id] !== pref) sc += 0.1; });
        if (!melhor || sc < melhor.sc) melhor = { sc, o2 }; });
      if (melhor) livres.forEach((id) => mk(id, melhor.o2[id], 1)); return out; }
    const trocaCG = hasC && hasG && !cfg.semVenda && loja !== "L1" && cfg.abre8, pares = trocaCG ? [[ondaC, ondaG], [ondaG, ondaC]] : [[ondaC, ondaG]];
    if (hasC) mk("C", ONDAS2[ondaC], 2);
    if (hasG) { mk("G", ONDAS2[ondaG], 2); if (outrasLojas && outrasLojas.marinesFolga && loja === "L4") mk("G", 13, 2); }
    const pequeno = W.filter((id) => !semV.includes(id)).length <= 3, ondasV = grande ? [1, 3] : [1, 2, 3], livres = vs.filter((id) => id !== "G"); const comb = []; const rec = (i, cur) => { if (i === livres.length) { comb.push(cur.slice()); return; } const id = livres[i], fxo = (ALMOCO_FIXO[loja] || {})[id];
      if (fxo) { cur.push(!hasG && semSabOff.has(id) ? ONDAS2[fxo] * 10 + 1 : fxo * 10 + 2); rec(i + 1, cur); cur.pop(); return; }
      if (!hasG && semSabOff.has(id)) { for (const sl of [11, 12, 13, 14]) { cur.push(sl * 10 + 1); rec(i + 1, cur); cur.pop(); } return; } // 1h (vendedora que folga no sábado, dia sem gerente)
      for (const o of ondasV) { cur.push(o * 10 + 2); rec(i + 1, cur); cur.pop(); }
      if (pequeno) for (const sl of [11, 12, 13, 14, 15]) { cur.push(sl * 10 + 1); rec(i + 1, cur); cur.pop(); } }; rec(0, []); // loja com só 3 pessoas: pode encurtar um almoço p/ ninguém ficar sozinha
    let melhor = null; comb.forEach((cmb) => { const c = cel(); livres.forEach((id, i) => { const c1 = cmb[i], lh = c1 % 10, l = lh === 2 ? ONDAS2[Math.floor(c1 / 10)] : Math.floor(c1 / 10); c[id] = abre + "–18:30h · " + l + "–" + (l + lh) + "h"; });
      let sc = pontuar(cfg, c, 18, d) + cmb.filter((x) => x % 10 === 1).length * 0.5 + cmb.filter((x) => x === 151).length * 0.5; if (grande) { const n1 = cmb.filter((x) => x === 12).length, n3 = cmb.filter((x) => x === 32).length; sc += Math.abs(n1 - n3) * 3; }
      livres.forEach((id, i) => { const pref = ((i + nSem + d) % 3) + 1; if (Math.floor(cmb[i] / 10) !== pref) sc += 0.1; });
      if (!melhor || sc < melhor.sc) melhor = { sc, cmb }; });
    if (melhor) livres.forEach((id, i) => { const c1 = melhor.cmb[i], lh = c1 % 10, l = lh === 2 ? ONDAS2[Math.floor(c1 / 10)] : Math.floor(c1 / 10); mk(id, l, lh); });
    return out;
  }
  function almocoSab(cfg, W, abre, nSem, fix) { // sábado 8–16h com 1h de almoço (08/12): escolhe a hora de cada um (11–14h) para manter ≥2 na loja
    const out = {}, ids = W.filter((id) => !(cfg.semVenda && id === "G")); if (!ids.length) return out; const slots = [11, 12, 13, 14]; let melhor = null;
    const rec = (i, cur) => { if (i === ids.length) { const c = Object.assign({}, fix || {}); ids.forEach((id, k) => (c[id] = abre + "–16h · " + cur[k] + "–" + (cur[k] + 1) + "h")); let sc = pontuar(cfg, c, 16, 5); new Set(cur).size < Math.min(ids.length, 4) && (sc += 0.3);
        ids.forEach((id, k) => { const pref = slots[(k + nSem + 7 * 3) % 4]; if (cur[k] !== pref) sc += 0.01; }); if (!melhor || sc < melhor.sc) melhor = { sc, cur: cur.slice() }; return; }
      for (const sl of slots) { cur.push(sl); rec(i + 1, cur); cur.pop(); } };
    rec(0, []); ids.forEach((id, k) => (out[id] = melhor.cur[k])); return out; }
  const meioDias = (comp, id, datas) => { const o = {}; comp.filter((c) => c.id === id && c.h < 8).forEach((c) => { const d = datas.indexOf(c.data); if (d >= 0) o[d] = 1; }); return o; };
  function semanaBase(loja, isoSeg, opts) {
    opts = opts || {};
    const r0 = semanaAntiga(loja, isoSeg, opts); if (r0.tipo === "antes") return r0;
    const cfg = LOJAS[loja], ids = ordemBase(cfg), semV = r0.semV || [], datas = r0.datas, fechaH = r0.fechaH.slice(), abre = (cfg.abre8 || cfg.abreNovo) ? 8 : 9, nSem = semanasEntre(CICLO0, isoSeg);
    const natalSem = fechaH.some((h, d) => d < 5 && h > 18), cel = {}; ids.forEach((id) => (cel[id] = Array(6).fill(null)));
    fechaH[5] = 16;
    for (let d = 0; d < 5; d++) if (fechaH[d] === 18) fechaH[d] = 18.5; // 08/12: todas as lojas fecham 18:30 em dia útil comum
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
      if (natalSem && d < 5) { ids.forEach((id) => (cel[id][d] = r0.cel[id] ? r0.cel[id][d] : null)); continue; }
      const W = [], meio = {};
      ids.forEach((id) => {
        if (cfg.entra && cfg.entra[id] && dt < cfg.entra[id]) { cel[id][d] = null; return; }
        const f = fora(id, dt); if (f) { cel[id][d] = f; return; }
        if (emOutra(id, dt)) { cel[id][d] = "NA L1"; return; }
        if (r0.folga[id] === d || (d === 5 && cfg.gSabFolga && id === "G")) { cel[id][d] = "FOLGA"; return; }
        const c = comp.find((x) => x.id === id && x.data === dt);
        if (c && c.h >= 8) { cel[id][d] = "FOLGA"; return; }
        if (c) { meio[id] = c; return; }
        W.push(id); });
      if (d === 5) { const sl = almocoSab(cfg, W, abre, nSem); W.forEach((id) => (cel[id][5] = abre + "–16h" + (sl[id] ? " · " + sl[id] + "–" + (sl[id] + 1) + "h" : ""))); }
      else {
        const folgaMarines = loja === "L4" ? ((() => { const r1 = semanaAntiga("L1", isoSeg, {}); return r1.folga && r1.folga.C === d; })()) : false;
        const alm = almocoDia(loja, cfg, W, r0.folga, nSem, d, new Set(W.filter((id) => sabOff.has(id))), { marinesFolga: folgaMarines });
        W.forEach((id) => { const o = alm[id]; cel[id][d] = abre + "–18:30h" + (o ? " · " + o.l + "–" + (o.l + o.lh) + "h" : ""); }); }
      Object.keys(meio).forEach((id) => (cel[id][d] = abre + "–" + (abre + 3) + "h"));
    }
    // Fecha 42h por pessoa (decisão 07/12): encurta almoços de 2h para 1h (início mantido) até chegar em 42h; se passar de 42h, devolve 1h.
    if (!natalSem) ids.forEach((id) => { const vals = cel[id], ncomp = vals.filter((c) => c === "FOLGA").length;
      if (vals.some((c) => c === "FÉRIAS" || c === "NA L1") || ncomp > 1 || Object.keys(meioDias(comp, id, datas)).length) return;
      const res = { cel: { [id]: cel[id] }, tipo: r0.tipo };
      const protegido = (d) => loja === "L1" && id === "G" && (() => { const x = parse(cel.C[d]); return !x; })(); // Marines: almoço começa sempre às 11h; pode ser 11–12h em alguns dias (Athila, 08/12), por isso não é protegida
      for (let g = 0; g < 8 && minutos(res, id) > LIMITE_MIN; g++) { let feito = false;
        for (let d = 4; d >= 0 && !feito; d--) { const x = parse(cel[id][d]); if (x && x.l !== null && x.le - x.l === 1) { cel[id][d] = fm(x.s) + "–" + fm(x.e) + "h · " + x.l + "–" + (x.l + 2) + "h"; feito = true; } }
        if (!feito) break; }
      for (let g = 0; g < 8 && minutos(res, id) < LIMITE_MIN; g++) { let melhor = null;
        for (let d = 0; d < 5; d++) { const x = parse(cel[id][d]); if (!x || x.l === null || x.le - x.l !== 2 || protegido(d)) continue;
          const cur = {}; ids.forEach((o) => { cur[o] = cel[o][d]; }); const antes = pontuar(cfg, cur, 18, d); cur[id] = fm(x.s) + "–" + fm(x.e) + "h · " + x.l + "–" + (x.l + 1) + "h"; const sc = pontuar(cfg, cur, 18, d) - antes + ((d + id.length + nSem) % 5) * 0.01;
          if (!melhor || sc < melhor.sc) melhor = { d, sc, novo: cur[id] }; }
        if (!melhor) break; cel[id][melhor.d] = melhor.novo; }
      for (let g = 0; g < 4 && minutos(res, id) >= LIMITE_MIN + 30; g++) { let melhor = null; // sobrou 30 min (ex.: 5 dias úteis de 8,5h): um dia sai às 18h em vez de 18:30
        for (let d = 0; d < 5; d++) { const x = parse(cel[id][d]); if (!x || x.e !== 18 * 60 + 30) continue;
          const cur = {}; ids.forEach((o) => { cur[o] = cel[o][d]; }); const antes = pontuar(cfg, cur, 18, d); cur[id] = fm(x.s) + "–18h" + (x.l !== null ? " · " + x.l + "–" + x.le + "h" : ""); const sc = pontuar(cfg, cur, 18, d) - antes + ((d + id.length + nSem) % 5) * 0.01;
          if (!melhor || sc < melhor.sc) melhor = { d, sc, novo: cur[id] }; }
        if (!melhor) break; cel[id][melhor.d] = melhor.novo; } });
    const presentes = DIAS.map((_, d) => (r0.fechDia[d] || (r0.tipo === "trans" && d < 2) ? null : ids.filter((id) => !semV.includes(id) && parse(cel[id][d])).length));
    return Object.assign({}, r0, { cel, fechaH, presentes, meta: natalSem ? r0.meta : null, nomesSem, comSubst: subst.length > 0 });
  }

  // ===== Regras de 08/12/2026 (Athila) para ALTAMIRA (L1 e L4) — as outras cidades entram depois.
  // Loja 8–18h em dia útil (Natal: até 20h). Almoço de 1h30 em 2 grupos fixos que não se sobrepõem, todos entre 11h e 15h (grupo 1 sai às 11h; grupo 2 volta às 15h).
  // Dia sem caixa ou sem gerente = 1h de almoço para todos. Quem folga no sábado almoça 2h nos outros dias. Sábado 8–16h com 1h; gerente e caixa 8–15:30 sem pausa.
  // Todos fecham 42h (semana com feriado/Natal fica abaixo). SEMPRE caixa + 1 vendedor na loja (conferido em alocarApoio, que também distribui Alessandra e Kauan).
  const V2 = { L1: true, L4: true };
  const ALMOCO2 = { L1: { C: 1, G: 2, V0: 1, V1: 2, V2: 1 }, L4: { C: 2, V0: 1, V1: 2, V2: 1, V3: 2, V4: 2, V5: 1 } }; // grupo (1 = 11h–12:30; 2 = 12:30–14h) de cada pessoa. Caixa + vendedoras no grupo 1 na L1; na L4 o caixa vai no grupo 2 (Kauan almoça 11h e cobre 12:30–14h) p/ nunca coincidir com a Alessandra
  const cl = (s0, e0, ls, dur) => fm(s0) + "–" + fm(e0) + "h" + (dur ? " · " + fm(ls) + "–" + fm(ls + dur) + "h" : "");
  const ALMOCO2_MES = {}; // (sem variação por mês desde 09/12: grupos fixos)
  // Almoço de cada um (Athila, 09/12). Marines sempre 11h; Rayra 11h (filho); Tatiane gosta das 13h; Bia 13h–14:30 e Kauan 11h (Kauan cobre a Bia, Alessandra cobre a Marines).
  // Dia só de 1h (gerente ou caixa de folga): intercalado — Marines 11–12, Rayra 12–13, outras depois. Valores em minutos. Quem não está na tabela segue o grupo e a busca ajusta p/ nunca faltar caixa + 1 vendedor.
  const PREF_ALMOCO = { L1: { n: { C: 660, V0: 660, G: 780, V1: 780, V2: 660 }, g: { C: 660, V0: 720, V1: 780, V2: 840 }, c: { V0: 660, G: 720, V1: 780, V2: 840 } },
    L4: { n: { C: 780, V5: 660, V0: 660, V1: 750, V2: 660, V3: 750, V4: 750 }, g: { C: 780, V5: 660, V0: 660, V1: 720, V2: 780, V3: 840, V4: 720 }, c: { V5: 660, V0: 660, V1: 720, V2: 780, V3: 840, V4: 720 } } };
  const FIXOS_ALMOCO = { L1: ['C'], L4: ['V5'] };
  const ini2 = (g, curto) => (g === 1 ? 660 : (curto ? 720 : 750)); // grupo 1 sai às 11h; grupo 2 sai quando o 1 volta (12:30; dia curto 12h)
  function semanaV2(loja, isoSeg, opts) {
    opts = opts || {};
    const r0 = semanaAntiga(loja, isoSeg, opts); if (r0.tipo === "antes") return r0;
    const cfg = LOJAS[loja], ids = ordemBase(cfg), datas = r0.datas, nSem = semanasEntre(CICLO0, isoSeg), wv = ((ALMOCO2_MES[addDias(isoSeg, 3).slice(0, 7)] || {})[loja]) || ALMOCO2[loja];
    const fechaH = r0.fechaH.slice(); fechaH[5] = 16;
    const natalSem = fechaH.some((h, d) => d < 5 && h > 18), fer = r0.fechDia.slice(0, 5).some(Boolean);
    const ferias = FERIAS[loja] || [], subst = (SUBST[loja] || []).filter((x) => datas.some((dt) => dt >= x.de && dt <= x.ate)), nomesSem = {};
    subst.forEach((x) => (nomesSem[x.id] = x.nome));
    const fora = (id, dt) => (!subst.some((x) => x.id === id && dt >= x.de && dt <= x.ate) && ferias.some((f) => f.id === id && dt >= f.de && dt <= f.ate)) ? "FÉRIAS" : null;
    const emOutra = (id, dt) => loja === "L4" && (SUBST.L1 || []).some((x) => x.deId === id && dt >= x.de && dt <= x.ate);
    const cel = {}; ids.forEach((id) => (cel[id] = Array(6).fill(null)));
    const sabOff = new Set(ids.filter((id) => r0.folga[id] === 5)), curtoDia = {};
    for (let d = 0; d < 6; d++) {
      const dt = datas[d];
      if (r0.fechDia[d]) { ids.forEach((id) => (cel[id][d] = "FECHADO")); continue; }
      const W = [];
      ids.forEach((id) => {
        if ((cfg.entra && cfg.entra[id] && dt < cfg.entra[id]) || (cfg.sai && cfg.sai[id] && dt >= cfg.sai[id])) return;
        const f = fora(id, dt); if (f) { cel[id][d] = f; return; }
        if (emOutra(id, dt)) { cel[id][d] = "NA L1"; return; }
        if (r0.folga[id] === d || (d === 5 && cfg.gSabFolga && id === "G")) { cel[id][d] = "FOLGA"; return; }
        W.push(id); });
      const Wv = W.filter((id) => !(cfg.semVenda && id === "G"));
      if (cfg.semVenda && W.includes("G")) cel.G[d] = "8–18h"; // Alessandra (L4): a linha é montada pelo apoio
      if (d === 5) { const sl = almocoSab(cfg, Wv, 8, nSem, {}); Wv.forEach((id) => (cel[id][5] = (id === 'G' || id === 'C' ? '8–16:30h' : '8–16h') + (sl[id] ? ' · ' + sl[id] + '–' + (sl[id] + 1) + 'h' : ''))); continue; }
      const cOff = r0.folga.C === d, gOff = r0.folga.G === d, curto = cOff || gOff; curtoDia[d] = curto;
      const baseDur = curto ? 60 : 90, durDe = (id) => (!curto && sabOff.has(id) ? 120 : baseDur), noite = fechaH[d] > 18;
      const gr = {}; Wv.forEach((id) => (gr[id] = (wv && wv[id]) || 1)); if (loja === 'L1' && cOff && gr.G) gr.G = 1;
      if (!curto) { const fixos = Wv.filter((id) => /^V/.test(id) && !sabOff.has(id)); Wv.forEach((id) => { if (/^V/.test(id) && sabOff.has(id) && gr[id] === 1 && fixos.some((o) => gr[o] === 1)) gr[id] = 2; }); } // 2h de almoço (folga no sábado) vai no grupo 2, p/ não deixar a loja sem vendedor
      { const vs = Wv.filter((id) => /^V/.test(id)), n1 = vs.filter((id) => gr[id] === 1), n2 = vs.filter((id) => gr[id] === 2); // cada grupo precisa de ao menos 1 vendedor (a gerente da L1 vale no grupo dela)
        const semG2 = loja === 'L1' ? !(Wv.includes('G') && gr.G === 2) && n2.length === 0 : n2.length === 0;
        if (n1.length === 0 && n2.length >= 2) gr[n2[0]] = 1; else if (semG2 && n1.length >= 2) gr[n1[n1.length - 1]] = 2; }
      const grupo = (id) => gr[id];
      if (!noite) { // começa pelos grupos (11h–12:30 / 12:30–14h) e, só se faltar caixa + 1 vendedor, move o almoço de alguém (continua entre 11h e 15h)
        const modo = cOff ? 'c' : (gOff ? 'g' : 'n'), PR = (PREF_ALMOCO[loja] || {})[modo] || {}, prefDe = (id) => (PR[id] !== undefined ? PR[id] : ini2(grupo(id), curto)), st = {}; Wv.forEach((id) => (st[id] = Math.min(prefDe(id), 900 - durDe(id)))); const fixo = (id) => (FIXOS_ALMOCO[loja] || []).includes(id), kAus = loja === 'L4' && (noPer('K', dt) || noPer('A', dt));
        const custo = () => { let c = 0; for (let t = 480; t < 1080; t += 30) { let n = 0, sel = 0; Wv.forEach((id) => { if (t >= st[id] && t < st[id] + durDe(id)) return; n++; if (id !== 'C') sel++; });
            const cx = Wv.includes('C') && !(t >= st.C && t < st.C + durDe('C')); if (!cx) { if (kAus) sel--; else n++; } if (n < 2 || sel < 1) c += 1000; else if (n < 3) c += 1; }
          Wv.forEach((id) => { c += ((loja === "L1" && (id === "V0" || id === "G")) || (loja === "L4" && id === "C") ? 6 : 0.2) * Math.abs(st[id] - prefDe(id)) / 30; }); /* Rayra e Tatiane só mudam de hora se faltar caixa + 1 vendedor */ const ls = Wv.filter((id) => !fixo(id)).map((id) => st[id]); c += 0.3 * (ls.length - new Set(ls).size); return c; }; // 0,3 por par que sai na mesma hora = almoços intercalados
        for (let p = 0; p < 4; p++) { let mudou = false; Wv.forEach((id) => { if (fixo(id)) return; const dur = durDe(id); let melhor = { c: custo(), v: st[id] }; for (let v = 660; v + dur <= 900; v += 30) { const ant = st[id]; st[id] = v; const c = custo(); if (c < melhor.c - 1e-9) melhor = { c, v }; st[id] = ant; } if (melhor.v !== st[id]) { st[id] = melhor.v; mudou = true; } }); if (!mudou) break; }
        Wv.forEach((id) => { const dur = durDe(id); cel[id][d] = cl(480, 1080, st[id], dur); }); continue; }
      // dia de Natal (loja até 20h): quem abre faz 8–18h, quem fecha faz 10–20h; o caixa sai às 18h. Almoços sempre entre 11h e 15h.
      const livres = Wv.filter((id) => id !== "C"); let melhor = null;
      for (let m = 0; m < (1 << livres.length); m++) { const c = {}, tipos = {};
        if (Wv.includes("C")) { const dur = durDe("C"); c.C = cl(480, 1080, ini2(grupo("C"), curto), dur); }
        livres.forEach((id, k) => { const dur = durDe(id), fecha = (m >> k) & 1; tipos[id] = fecha; c[id] = fecha ? cl(600, 1200, grupo(id) === 1 ? 780 : Math.min(810, 900 - dur), dur) : cl(480, 1080, ini2(grupo(id), curto), dur); });
        let sc = pontuar(cfg, c, 20, d); const nf = livres.filter((id) => tipos[id]).length; if (nf < 2 && livres.length >= 2) sc += 500;
        livres.forEach((id, k) => { if (tipos[id] !== ((k + d + nSem) % 2)) sc += 0.01; });
        if (!melhor || sc < melhor.sc) melhor = { sc, c }; }
      Wv.forEach((id) => (cel[id][d] = melhor.c[id])); }
    // Fecha 42h por pessoa (semana sem feriado/Natal): falta = fica até 18:30 em um dia; sobra = alonga o almoço (30 em 30 min)
    if (!natalSem && !fer) ids.forEach((id) => { const vals = cel[id]; if (!vals.some((c) => c && parse(c)) || vals.some((c) => c === "FÉRIAS" || c === "NA L1")) return; if (cfg.semVenda && id === "G") return;
      const res = { cel: { [id]: vals }, tipo: r0.tipo }, ordem = [0, 1, 2, 3, 4].map((d) => (d + id.length + nSem) % 5);
      for (let g = 0; g < 10 && minutos(res, id) <= LIMITE_MIN - 30; g++) { let feito = false;
        for (const d of ordem) { const x = parse(vals[d]); if (!x || x.e !== 1080) continue; vals[d] = cl(x.s, 1110, x.l !== null ? x.l * 60 : 0, x.l !== null ? (x.le - x.l) * 60 : 0); feito = true; break; }
        if (!feito) break; }
      for (let g = 0; g < 10 && minutos(res, id) >= LIMITE_MIN + 30; g++) { let feito = false;
        for (const d of ordem) { const x = parse(vals[d]); if (!x || x.l === null || curtoDia[d] || x.le + 0.5 > 15) continue; vals[d] = cl(x.s, x.e, x.l * 60, (x.le - x.l) * 60 + 30); feito = true; break; }
        if (!feito) break; } });
    const presentes = DIAS.map((_, d) => (r0.fechDia[d] ? null : ids.filter((id) => !(r0.semV || []).includes(id) && parse(cel[id][d])).length));
    return Object.assign({}, r0, { cel, fechaH, presentes, meta: null, nomesSem, comSubst: subst.length > 0 });
  }

  // ===== Apoio (Athila, 09/12): Alessandra e Kauan são do ADMINISTRATIVO. Não ficam "o dia todo" na loja: só cobrem o caixa quando ele não está
  // (almoço do caixa e folga do caixa; Natal: depois que o caixa sai às 18h). Alessandra cobre a L1 (Casa da Beleza); Kauan cobre a L4 (Miss Beleza).
  // Kauan de férias → Tanaia cobre a L4. Alessandra de férias → Kauan cobre a L1 (e a Tanaia a L4). Sempre caixa + 1 vendedor na loja.
  const APOIO_FERIAS = { K: [{ de: "2027-01-04", ate: "2027-01-31" }], A: [{ de: "2027-02-01", ate: "2027-02-28" }] };
  const noPer = (id, dt) => (APOIO_FERIAS[id] || []).some((f) => dt >= f.de && dt <= f.ate);
  const fh = (h) => fm(Math.round(h * 60));
  function alocarApoio(isoSeg, b1, b4) {
    const datas = b1.datas, out = { A: Array(6).fill(null), K: Array(6).fill(null) }, nota = { A: Array(6).fill(""), K: Array(6).fill(""), V5: Array(6).fill("") }, avisos = [], info = [];
    const nSem = semanasEntre(CICLO0, isoSeg), B = { L1: b1, L4: b4 }; let viol = 0, poucos = 0;
    const pres = (c, t) => { const x = parse(c); return !!x && x.s <= t * 60 && x.e >= (t + 0.5) * 60 && !(x.l !== null && x.l < t + 0.5 && t < x.le); };
    // confere uma meia hora de uma loja; cob = {pessoa, tipo:'A'|'K'|'V5'} quando alguém do apoio está cobrindo o caixa
    const nomeDe = (S, id) => { const cfg = LOJAS[S], n = (SUBST[S] || []).find((x) => x.id === id); return n ? n.nome.split(" ")[0] : ((pessoasBase(cfg).find((q) => q[0] === id) || [0, id])[1] || id).split(" ")[0]; };
    const conf = (S, d, t, cobre) => { const b = B[S]; let n = 0, sel = 0; const quem = []; Object.keys(b.cel).forEach((id) => { if (id === "A" || id === "K" || (S === "L4" && id === "G")) return; if (!pres(b.cel[id][d], t)) return; n++; quem.push(nomeDe(S, id) + (id === "C" ? " (caixa)" : "")); if (id !== "C") sel++; });
      const cx = pres(b.cel.C[d], t); let staffed = cx, seller = sel;
      if (!cx && cobre) { if (cobre === "V5") seller--; else { n++; quem.push(cobre === "A" ? "Alessandra (caixa)" : "Kauan (caixa)"); } staffed = true; }
      let extra = 0, motivo = ""; if (!staffed) { const gId = S === "L1" && pres(b.cel.G[d], t); seller--; extra = gId ? 1 : 30; }
      const bad = n < 2 || seller < 1;
      if (bad) motivo = !staffed ? (sel === 0 ? "SEM CAIXA e SEM VENDEDOR" : "SEM CAIXA (o único vendedor teria de largar a venda)") : "SEM VENDEDOR (só o caixa)";
      return { n, sel: seller, bad, few: n < 3, extra, motivo, quem: quem.join(", ") || "ninguém — loja vazia" }; };
    const faixas = (ts) => { const r = []; ts.forEach((t) => { const l = r[r.length - 1]; if (l && Math.abs(l.e - t) < 1e-9) l.e = t + 0.5; else r.push({ s: t, e: t + 0.5 }); }); return r.map((x) => fh(x.s) + "–" + fh(x.e)).join(" e "); };
    const pend = { A: Array(6).fill(null), K: Array(6).fill(null) }; let semNatalFer = true;
    for (let d = 0; d < 6; d++) {
      const dt = datas[d];
      if (b1.fechDia[d]) { ["A", "K"].forEach((id) => (out[id][d] = "FECHADO")); continue; }
      const fim = d === 5 ? 16 : (b1.fechaH[d] > 18 ? 20 : 18), extraH = fim > 18; if (extraH) semNatalFer = false;
      const slots = []; for (let t = 8; t < fim; t += 0.5) slots.push(t);
      if (d === 5) { ["A", "K"].forEach((id) => (out[id][d] = "FOLGA"));
        ["L1", "L4"].forEach((S) => { const bad = [], few = [], mot = {}; slots.forEach((t) => { const c = conf(S, d, t, null); if (c.bad) { bad.push(t); (mot[c.motivo + " — só " + c.quem] = mot[c.motivo + " — só " + c.quem] || []).push(t); } else if (c.few) few.push(t); }); const w = bad.length ? bad : null;
          if (w) { viol += w.length; Object.keys(mot).forEach((k) => avisos.push(fmDia(dt) + " (sáb), " + faixas(mot[k]) + ": " + k.split(" — ")[0] + " na " + S + " (na loja: " + k.split(" — ")[1].replace("só ", "") + ")")); } if (few.length) { poucos += few.length; info.push(fmDia(dt) + ": menos de 3 pessoas na " + S + " (2 pessoas) às " + few.map(fh).join(", ")); } }); continue; }
      ["A", "K"].forEach((id) => { if (noPer(id, dt)) out[id][d] = "FÉRIAS"; });
      const aOK = !noPer("A", dt), kOK = !noPer("K", dt), tan = parse(b4.cel.V5 && b4.cel.V5[d]) ? "V5" : null;
      // quem cobre o caixa de cada loja (em ordem de prioridade). Normal: Alessandra→L1, Kauan→L4. Kauan fora: Tanaia na L4. Alessandra fora: Kauan na L1 e Tanaia na L4.
      const provs = { L1: aOK ? ["A"] : (kOK ? ["K"] : []), L4: aOK && kOK ? ["K"] : (tan ? ["V5"] : []) };
      const bia = b4.cel.C[d] === "FOLGA";
      if (aOK && kOK && bia && !(b1.cel.C[d] === "FOLGA" || b1.cel.C[d] === "FÉRIAS") && parse(b1.cel.G[d])) { provs.L4 = ["A", "K"]; provs.L1 = []; } // caixa da L4 de folga: Alessandra no caixa da Miss Beleza o dia todo, Kauan cobre o almoço dela; Tatiane cobre o almoço da Marines
      const P = [...new Set([...provs.L1, ...provs.L4].filter((p) => p === "A" || p === "K"))];
      const curtoS = (S) => !extraH && (B[S].cel.C[d] === "FOLGA" || B[S].cel.C[d] === "FÉRIAS" || B[S].cel.G[d] === "FOLGA");
      const lojaDe = (p) => (provs.L1.includes(p) ? "L1" : "L4"), dur = () => 1.5;
      const starts = (p) => { const r = []; for (let a = 11; a + dur(p) <= 15; a += 0.5) r.push(a); return r; };
      const combos = []; if (P.length === 2) { starts(P[0]).forEach((a) => starts(P[1]).forEach((k) => { if (a + dur(P[0]) <= k || k + dur(P[1]) <= a) combos.push({ [P[0]]: a, [P[1]]: k }); })); }
      else if (P.length === 1) starts(P[0]).forEach((a) => combos.push({ [P[0]]: a })); else combos.push({});
      const cobrir = (S, t, L) => { for (const p of provs[S]) { if (p === "V5") { if (pres(b4.cel.V5[d], t)) return "V5"; } else if (!(L[p] <= t && t < L[p] + dur(p))) return p; } return null; };
      const avalia = (L) => { let cost = 0; ["L1", "L4"].forEach((S) => slots.forEach((t) => { const c = conf(S, d, t, cobrir(S, t, L)); cost += c.bad ? 1000 : (c.few ? 1 : 0) + c.extra; }));
        P.forEach((p) => { const pref = p === "K" ? 11 : 13; cost += 0.01 * Math.abs(L[p] - pref); }); return cost; };
      let best = null; combos.forEach((L) => { const c = avalia(L); if (!best || c < best.cost) best = { cost: c, L }; });
      const L = best.L, rec = { cobre: {} };
      // trechos em que cada pessoa do apoio de fato cobre o caixa
      ["L1", "L4"].forEach((S) => slots.forEach((t) => { if (pres(B[S].cel.C[d], t)) return; const p = cobrir(S, t, L); if (!p) return; const r = rec.cobre[p] || (rec.cobre[p] = { S, runs: [] }), last = r.runs[r.runs.length - 1]; if (last && Math.abs(last.e - t) < 1e-9) last.e = t + 0.5; else r.runs.push({ s: t, e: t + 0.5 }); }));
      P.forEach((p) => { const r = rec.cobre[p], ult = r && r.runs.length ? Math.max(...r.runs.map((x) => x.e)) : 0; pend[p][d] = { fim, ls: L[p], dur: dur(p), ult }; });
      const txt = (p, h) => { const r = rec.cobre[p]; if (!r || !r.runs.length) return "sem caixa para cobrir hoje (trabalho administrativo)"; const alldia = r.runs.reduce((s, x) => s + (x.e - x.s), 0) >= (fim - 8) - (p === "V5" ? 0 : dur(p)) - 0.01;
        return "cobre o caixa da " + r.S + " " + (alldia ? "o dia todo" : r.runs.map((x) => fh(x.s) + "–" + fh(x.e)).join(" e ")) + (h ? " (hora extra)" : ""); };
      P.forEach((p) => (nota[p][d] = txt(p, extraH))); if (rec.cobre.V5) nota.V5[d] = txt("V5", false);
      // conferência
      ["L1", "L4"].forEach((S) => { const bad = [], few = [], mot = {}; slots.forEach((t) => { const c = conf(S, d, t, cobrir(S, t, L)); if (c.bad) { bad.push(t); const k = c.motivo + " — só " + c.quem; (mot[k] = mot[k] || []).push(t); } else if (c.few) few.push(t); });
        if (bad.length) { viol += bad.length; Object.keys(mot).forEach((k) => avisos.push(fmDia(dt) + ", " + faixas(mot[k]) + ": " + k.split(" — ")[0] + " na " + S + " (na loja: " + k.split(" — ")[1].replace("só ", "") + ")")); } if (few.length) { poucos += few.length; info.push(fmDia(dt) + ": menos de 3 pessoas na " + S + " (2 pessoas) às " + few.map(fh).join(", ")); } });
    }
    // 42h: o administrativo encurta o fim do dia (nunca antes de terminar de cobrir o caixa) — semana normal, sem feriado/Natal
    const fer = b1.fechDia.slice(0, 5).some(Boolean);
    ["A", "K"].forEach((p) => { const dias = pend[p].map((x, d) => (x ? d : -1)).filter((d) => d >= 0); if (!dias.length) return;
      const tot = () => dias.reduce((s, d) => s + (pend[p][d].fim - 8 - pend[p][d].dur) * 60, 0);
      if (semNatalFer && !fer) for (let g = 0; g < 20 && tot() > LIMITE_MIN; g++) { const ordem = dias.slice().sort((a, b) => ((a + nSem + (p === "K" ? 2 : 0)) % 5) - ((b + nSem + (p === "K" ? 2 : 0)) % 5)); let feito = false;
        for (const d of ordem) { const x = pend[p][d]; if (x.fim - 0.5 >= Math.max(17, x.ult, x.ls + x.dur)) { x.fim -= 0.5; feito = true; break; } } if (!feito) break; }
      if (semNatalFer && !fer) for (let g = 0; g < 10 && tot() > LIMITE_MIN; g++) { const d = dias.find((q) => pend[p][q].ls + pend[p][q].dur + 0.5 <= 15 && pend[p][q].ls + pend[p][q].dur + 0.5 <= 15 && pend[p][q].alonga !== true); if (d === undefined) break; pend[p][d].dur += 0.5; pend[p][d].alonga = true; } // sem dia para encurtar (cobre a semana toda): alonga o almoço
      dias.forEach((d) => { const x = pend[p][d]; out[p][d] = "8–" + fm(x.fim * 60) + "h · " + fh(x.ls) + "–" + fh(x.ls + x.dur) + "h"; }); });
    return { out, nota, avisos, info, viol, poucos };
  }
  const hh = (h) => (Number.isInteger(h) ? h : Math.floor(h) + ":30");
  const fmDia = (iso) => { const [y, m, dd] = iso.split("-"); return dd + "/" + m; };
  function semana(loja, isoSeg, opts) {
    opts = opts || {}; const SB = (l) => (V2[l] ? semanaV2 : semanaBase)(l, isoSeg, opts), base = SB(loja);
    if (loja !== "L1" && loja !== "L4") return base;
    const cfg = LOJAS[loja], extra = (cfg.apoio || []).map((p) => p[0]);
    if (base.tipo === "antes") { extra.forEach((id) => (base.cel[id] = Array(6).fill("regime atual"))); return base; }
    const outra = (V2[loja === "L1" ? "L4" : "L1"] ? semanaV2 : semanaBase)(loja === "L1" ? "L4" : "L1", isoSeg, { fechados: opts.fechados }), b1 = loja === "L1" ? base : outra, b4 = loja === "L1" ? outra : base;
    const ap = alocarApoio(isoSeg, b1, b4), cel = Object.assign({}, base.cel), notas = {};
    if (loja === "L1") { cel.A = ap.out.A; cel.K = ap.out.K; notas.A = ap.nota.A; notas.K = ap.nota.K; }
    else { cel.G = cel.G.map((c, d) => (c === "FÉRIAS" || c === "FECHADO" || c === "regime atual" ? c : d === 5 ? c : ap.out.A[d] || c)); cel.K = ap.out.K; notas.G = ap.nota.A.map((n, d) => (base.cel.G[d] === "FOLGA" && d < 5 && n ? "folga na L4 · " + n : n)); notas.K = ap.nota.K; notas.V5 = ap.nota.V5; }
    return Object.assign({}, base, { cel, notas, avisos: ap.avisos, info: ap.info, viol: ap.viol, poucos: ap.poucos, semV: [...(base.semV || []), ...extra] });
  }

  const PAT = /^(\d+)(?::(\d\d))?–(\d+)(?::(\d\d))?h(?: · (\d+)(?::(\d\d))?–(\d+)(?::(\d\d))?h)?$/;
  function parse(c) { const m = PAT.exec(c || ""); if (!m) return null;
    return { s: +m[1] * 60 + +(m[2] || 0), e: +m[3] * 60 + +(m[4] || 0), l: m[5] ? +m[5] + +(m[6] || 0) / 60 : null, le: m[7] ? +m[7] + +(m[8] || 0) / 60 : null }; }
  /** Quantas pessoas ficam na loja em cada hora cheia (8..19) de um dia — considera turno e almoço. */
  function naLojaPorHora(res, d) {
    const out = {};
    for (let h = 8; h < 20; h++) out[h] = Object.keys(res.cel).filter((id) => { if ((res.semV || []).includes(id)) return false; const x = parse(res.cel[id][d]); if (!x) return false;
      return x.s <= h * 60 && x.e >= (h + 1) * 60 && !(x.l !== null && x.l <= h && h < x.le); }).length;
    return out;
  }
  /** Horas com gente de menos: precisa de 2 na abertura (8h) e na última hora e de 3 no meio. */
  function alertas(res, d) {
    const nl = naLojaPorHora(res, d), fim = Math.floor(res.fechaH[d]), faltas = [];
    for (let h = 8; h < fim; h++) { if (h === 8 && !(nl[8] > 0)) continue; const min = h === 8 || h === fim - 1 ? 2 : 3; if (nl[h] < min) faltas.push({ hora: h, n: nl[h], grave: nl[h] < 2 }); } // 11–15h (almoço): caixa + 1 vendedora basta (Athila, 08/12)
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
  const api = { ALMOCO2_MES, ALMOCO2, V2, ALMOCO_FIXO, COMP, FERIAS, SUBST, CICLO_SEMANAS, HORARIO_FECHA, SEMANAS_META, LIMITE_MIN, minutos, hm, mediaCiclo, DIAS, LOJAS, FECHADOS_PADRAO, TRANSICAO, CICLO0, ONDAS, ALMOCO_HORAS, alertas, pessoas, ordem, semana, naLojaPorHora, segundaDe, addDias, semanasEntre };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Escala5x2 = api;
})(typeof window !== "undefined" ? window : globalThis);
