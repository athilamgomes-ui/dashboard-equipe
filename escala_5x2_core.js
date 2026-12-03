/* Escala 5x2 — lógica pura (sem DOM), usada pela página escala_5x2.html e testada em node.
 * Pessoas são identificadas por id (G=gerente, C=caixa, V0..V3=vendedoras) para que renomear não quebre trocas. */
(function (root) {
  const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  // Folga FIXA por pessoa (0=Seg … 4=Sex): gOff, cOff e vOff[i]. O sábado é o dia de rodízio:
  // a cada semana, nSab vendedoras folgam NO SÁBADO (em vez do dia fixo) e voltam ao dia fixo na semana seguinte.
  // Gerente e caixa nunca folgam sábado. L5: sábado é o 1º dia da semana em faturamento, então ninguém folga.
  const LOJAS = {
    L1: { abre8: true, nome: "L1 · Casa da Beleza Altamira", gerenteVende: true, G: "Tatiane", C: "Marines", V: ["Rayra Luana", "Bárbara Sabrina", "Sofia de Oliveira"], gOff: 3, cOff: 1, vOff: [2, 0, 4], nSab: 1, almC: 13, sozC: 13, natalC: 12, natalL: 15 },
    L3: { abre8: true, nome: "L3 · Casa da Beleza Itaituba", gerenteVende: true, G: "Ana Mira", C: "Irislene", V: ["Gisele Pauleane", "Raimunda Erlita"], gOff: 0, cOff: 3, vOff: [2, 1], nSab: 1, almC: 13, sozC: 13, natalC: 12, natalL: 15 },
    // Alessandra = administrativo (não vende; cobre o caixa da Bia no almoço e na folga, junto com o Cauã). Bruna = melhor vendedora e líder de vendas.
    L4: { abre8: true, nome: "L4 · MissBeleza Altamira", gerenteVende: false, semVenda: true, natalFixo: "V0", G: "Alessandra", C: "Bia", V: ["Bruna Figueiró", "Debora Emily", "Josilene", "Ronald Lima", "Helen Paula"],
      natalSeq: ["V2", "V3", "V1", "V4"], novas: { V3: "2027-01-31", V4: "2027-02-28" }, gOff: 0, cOff: 2, vOff: [1, 0, 3, 4, 2], nSab: 1, almC: 12, sozC: 11, natalC: 14, natalL: 12 },
    L5: { abre8: false, nome: "L5 · MissBeleza Santarém", gerenteVende: true, G: "Rosiene Silva (Rose)", C: "Diego", V: ["Rayssa Elis", "Mikaelly Borges"], novas: { V1: "2027-02-28" }, novaLivre: true, gOff: 0, cOff: 3, vOff: [2, 1], nSab: 0, almC: 13, sozC: 13, natalC: 12, natalL: 15 },
    // Miss Beleza Express (Santarém, emp 12): abre 8h–18h. Karina = gerente (vende e cobre o caixa). Caixa sem nome definido.
    // Gerente cobre o caixa (sem reserva compartilhada com a L5), então o almoço do caixa pode coincidir. Laiany é nova (entrou nov/26).
    L6: { abre8: true, nome: "L6 · MissBeleza Express (Santarém)", gerenteVende: true, G: "Karina Paiva", C: "Caixa", V: ["Joyce Rafaela", "Laiany Ribeiro"], novas: { V1: "2027-02-28" }, novaLivre: true, gOff: 0, cOff: 3, vOff: [2, 1], nSab: 1, almC: 13, sozC: 13, natalC: 12, natalL: 15 },
  };
  // Folga de cada pessoa na semana de transição (dia 0=seg…5=sáb; 9 = não folga na semana: Rose compensa em janeiro).
  const FORCAR_TRANS = { L1: { G: 2, C: 4, V0: 3, V1: 5, V2: 4 }, L3: { G: 3, C: 4, V0: 2, V1: 5 }, L4: { G: 4, C: 3, V0: 2, V1: 2, V2: 3, V3: 4, V4: 5 }, L5: { G: 9, C: 4, V0: 2, V1: 3 }, L6: { G: 3, C: 4, V0: 2, V1: 5 } };
  // Compensação em janeiro das horas extras do Natal (decisão 04/12/2026): h=5 → só trabalha 3h naquele dia (meio dia de folga); h=8 → dia inteiro de folga.
  const COMP = {"L1": [{id: "G", h: 5, data: "2027-01-04"}, {id: "C", h: 5, data: "2027-01-11"}], "L3": [{id: "G", h: 5, data: "2027-01-06"}, {id: "C", h: 5, data: "2027-01-20"}], "L4": [{id: "V0", h: 5, data: "2027-01-05"}, {id: "C", h: 5, data: "2027-01-12"}], "L5": [{id: "G", h: 8, data: "2027-01-12"}], "L6": [{id: "G", h: 5, data: "2027-01-12"}, {id: "C", h: 5, data: "2027-01-19"}]}; // dias escolhidos para não coincidir com folgas e cair em dia fraco (ver cartilha)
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

  function pessoas(cfg) { return [["G", cfg.G, "Gerente"], ["C", cfg.C, "Caixa"], ...cfg.V.map((v, i) => ["V" + i, v, "Vendedora"])]; }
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
  function semana(loja, isoSeg, opts) {
    opts = opts || {};
    const cfg = LOJAS[loja], ids = ordem(cfg), n = cfg.V.length, gid = "G", semV = cfg.semVenda ? ["G"] : [], gidClose = cfg.semVenda ? cfg.natalFixo : "G";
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
  function minutos(res, id) { return res.cel[id].reduce((t, c) => { if (c === "regime atual") return res.tipo === "trans" ? t + 480 : t; const x = parse(c); if (!x) return t; return t + (x.e - x.s) - (x.l !== null ? (x.le - x.l) * 60 : (x.e - x.s) > 300 ? 15 : 0); }, 0); }
  const hm = (min) => Math.floor(min / 60) + "h" + (min % 60 ? String(min % 60).padStart(2, "0") : "");
  /** Média de minutos por semana ao longo de um ciclo completo (12 semanas, sem feriados, sem trocas). */
  function mediaCiclo(loja) {
    const cfg = LOJAS[loja], tot = {}; ordem(cfg).forEach((id) => (tot[id] = 0));
    for (let i = 0; i < CICLO_SEMANAS; i++) { const r = semana(loja, addDias(CICLO0, 7 * i), { fechados: new Set() }); Object.keys(tot).forEach((id) => (tot[id] += minutos(r, id))); }
    Object.keys(tot).forEach((id) => (tot[id] = Math.round(tot[id] / CICLO_SEMANAS))); return tot;
  }
  const api = { COMP, CICLO_SEMANAS, HORARIO_FECHA, SEMANAS_META, LIMITE_MIN, minutos, hm, mediaCiclo, DIAS, LOJAS, FECHADOS_PADRAO, TRANSICAO, CICLO0, ONDAS, ALMOCO_HORAS, alertas, pessoas, ordem, semana, naLojaPorHora, segundaDe, addDias, semanasEntre };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Escala5x2 = api;
})(typeof window !== "undefined" ? window : globalThis);
