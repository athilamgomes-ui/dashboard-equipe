/* Escala 5x2 — lógica pura (sem DOM), usada pela página escala_5x2.html e testada em node.
 * Pessoas são identificadas por id (G=gerente, C=caixa, V0..V3=vendedoras) para que renomear não quebre trocas. */
(function (root) {
  const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  // Folga FIXA por pessoa (0=Seg … 4=Sex): gOff, cOff e vOff[i]. O sábado é o dia de rodízio:
  // a cada semana, nSab vendedoras folgam NO SÁBADO (em vez do dia fixo) e voltam ao dia fixo na semana seguinte.
  // Gerente e caixa nunca folgam sábado. L5: sábado é o 1º dia da semana em faturamento, então ninguém folga.
  const LOJAS = {
    L1: { abre8: true, nome: "L1 · Casa da Beleza Altamira", gerenteVende: true, G: "Tatiane", C: "Marines", V: ["Rayra Luana", "Bárbara Sabrina", "Sofia de Oliveira"], gOff: 1, cOff: 2, vOff: [0, 3, 4], nSab: 1 },
    L3: { abre8: true, nome: "L3 · Casa da Beleza Itaituba", gerenteVende: true, G: "Ana Mira", C: "Irislene", V: ["Gisele Pauleane", "Raimunda Erlita", "Vendedora 3 (confirmar)", "Vendedora 4 (confirmar)"], gOff: 2, cOff: 0, vOff: [1, 3, 4, 1], nSab: 2 },
    L4: { abre8: true, nome: "L4 · MissBeleza Altamira", gerenteVende: false, G: "Alessandra", C: "Bia", V: ["Bruna Figueiró", "Debora Emily", "Josilene", "Ronald Lima"], gOff: 1, cOff: 2, vOff: [0, 3, 4, 0], nSab: 1 },
    L5: { abre8: false, nome: "L5 · MissBeleza Santarém", gerenteVende: false, G: "Rose", C: "Diego", V: ["Karina Paiva", "Rayssa Elis", "Rosiene Silva", "Joyce Rafaela"], gOff: 1, cOff: 3, vOff: [0, 2, 4, 0], nSab: 0 },
  };
  const FECHADOS_PADRAO = ["2026-12-25", "2027-01-01"];
  const TRANSICAO = "2026-12-14"; // segunda da semana em que começa o 5x2 (quarta 16/12)
  const CICLO0 = "2027-01-04"; // segunda da 1ª semana do ciclo normal
  const LIMITE_MIN = 42 * 60; // teto semanal vigente: 42h até dez/2027 (a regra seguinte deve ser confirmada)
  // Dezembro/2026: cada semana abaixo fecha com 42h por pessoa (ou o máximo que o horário da loja permite, igual para todos).
  const SEMANAS_META = new Set(["2026-12-21"]); // só a semana do horário até 20h estica os turnos para fechar 42h
  const SAB16 = new Set(["2026-12-14", "2026-12-21", "2026-12-28"]); // nestas semanas o sábado vai das 8h às 16h (1h de almoço)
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
  function escolherCedo(pres, rot) {
    const cedo = pres.includes("C") ? ["C"] : pres.includes("G") ? ["G"] : [];
    let vs = pres.filter((id) => /^V/.test(id)); if (vs.length) { const k = ((rot % vs.length) + vs.length) % vs.length; vs = vs.slice(k).concat(vs.slice(0, k)); }
    for (const v of vs) if (cedo.length < 2) cedo.push(v);
    if (cedo.length < 2 && pres.includes("G") && !cedo.includes("G")) cedo.push("G");
    return cedo;
  }
  /** Quem entra às 8h no sábado: caixa e gerente se alternam a cada semana; a 2ª vaga roda entre as vendedoras (assim as horas se igualam). */
  function cedoSab(pres, nSem) {
    const out = [], gc = ((nSem % 2) + 2) % 2 === 0 ? ["C", "G"] : ["G", "C"], a = gc.find((x) => pres.includes(x)); if (a) out.push(a);
    const vs = pres.filter((id) => /^V/.test(id)); if (vs.length) out.push(vs[((nSem % vs.length) + vs.length) % vs.length]);
    if (out.length < 2) { const o = pres.find((x) => !out.includes(x)); if (o) out.push(o); }
    return out;
  }
  const fm = (m) => Math.floor(m / 60) + (m % 60 ? ":" + String(m % 60).padStart(2, "0") : "");

  /** Escala de uma semana (segunda = isoSeg) para uma loja.
   *  opts: { fechados:Set<iso>, trocas:[{a,b}] }  → {tipo, folga:{id:dia}, cel:{id:[6 células]}, presentes:[6], fechaH:[6]} */
  function semana(loja, isoSeg, opts) {
    opts = opts || {};
    const cfg = LOJAS[loja], ids = ordem(cfg), n = cfg.V.length;
    const fechados = opts.fechados || new Set(FECHADOS_PADRAO);
    const datas = DIAS.map((_, i) => addDias(isoSeg, i));
    const fechDia = datas.map((x) => fechados.has(x));
    const fechaH = datas.map((x, i) => (i === 5 ? (SAB16.has(isoSeg) ? 16 : 14) : HORARIO_FECHA[x] || 18));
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
      const sab = new Set(); if (tipo === "norm") for (let j = 0; j < cfg.nSab; j++) sab.add((((nSem * cfg.nSab + j) % n) + n) % n);
      cfg.V.forEach((_, i) => (folga["V" + i] = sab.has(i) ? 5 : cfg.vOff[i]));
    }
    if (tipo === "trans") { // seg/ter ainda são do regime antigo (todos trabalham): as folgas caem em qua–sex (e sáb p/ 1 vendedora, onde há rodízio de sábado)
      const dias = cfg.nSab > 0 ? [2, 3, 4, 5] : [2, 3, 4], cont = { 2: 0, 3: 0, 4: 0, 5: 0 }, fixo = {};
      ids.forEach((id) => { fixo[id] = folga[id]; delete folga[id]; });
      ids.forEach((id) => { const outro = id === "G" ? folga.C : id === "C" ? folga.G : undefined;
        const cand = dias.filter((d) => d !== outro && !(d === 5 && (id === "G" || id === "C" || cont[5] >= cfg.nSab)));
        cand.sort((a, b) => cont[a] - cont[b] || (fixo[id] === b) - (fixo[id] === a) || a - b);
        folga[id] = cand[0]; cont[cand[0]]++; });
    }
    if (tipo === "norm" || tipo === "trans") (opts.trocas || []).forEach(({ a, b }) => {
      if (folga[a] !== undefined && folga[b] !== undefined) { const t = folga[a]; folga[a] = folga[b]; folga[b] = t; } });
    const sh = {}; ids.forEach((id) => (sh[id] = Array(6).fill(null)));
    for (let d = 0; d < 6; d++) {
      if (tipo === "trans" && d < 2) { ids.forEach((id) => (cel[id][d] = "regime atual")); continue; }
      if (fechDia[d]) { ids.forEach((id) => (cel[id][d] = "FECHADO")); continue; }
      const pres = ids.filter((id) => folga[id] !== d);
      ids.forEach((id) => { if (folga[id] === d) cel[id][d] = "FOLGA"; });
      const O = abreH[d] * 60, Cl = fechaH[d] * 60;
      if (d === 5) { const cedo = cfg.abre8 ? cedoSab(pres, nSem) : []; 
        if (SAB16.has(isoSeg)) { pres.forEach((id, k) => (sh[id][d] = { s: O, e: Cl, l: [12, 13, 14][k % 3] })); continue; }
        pres.forEach((id) => (sh[id][d] = { s: cedo.includes(id) ? 8 * 60 : 9 * 60, e: Cl })); continue; }
      // Padrão IGUAL toda semana: quem abre/fecha e o almoço de cada pessoa dependem só do dia da semana e de quem está presente.
      const cedo = cfg.abre8 ? escolherCedo(pres, d) : [], nao = pres.filter((id) => !cedo.includes(id));
      let fecha = [];
      if (Cl > 18 * 60) { const cand = nao.filter((id) => id !== "G"); const k = cand.length ? d % cand.length : 0; fecha = cand.slice(k).concat(cand.slice(0, k)).slice(0, 2); } // gerente entra no horário normal; as outras se alternam até as 20h
      const rest = nao.filter((id) => id !== "G" && id !== "C");
      const fixo = (id) => (id === "G" ? 14 : id === "C" ? 13 : cedo.includes(id) ? 12 : null), usado = new Set(pres.map(fixo).filter((x) => x !== null));
      const almR = {}; rest.forEach((id, i) => { const livre = [15, 13, 14, 12].find((h) => !usado.has(h)); // com 4 ou menos pessoas, cada uma almoça numa hora diferente
        almR[id] = pres.length <= 4 && livre ? livre : i % 2 === 0 ? 15 : 14; usado.add(almR[id]); });
      const alm = (id) => (fixo(id) !== null ? fixo(id) : almR[id]);
      pres.forEach((id) => { const s0 = cedo.includes(id) ? O : fecha.includes(id) ? Cl - 540 : 9 * 60; sh[id][d] = { s: s0, e: s0 + 540, l: alm(id) }; });
      // Gerente e caixa nunca folgam juntos: quem está na loja abre às 8h e fecha às 18h (abre8 = L1, L3, L4).
      if (cfg.abre8 && Cl === 18 * 60) { if (!pres.includes("C") && pres.includes("G")) sh.G[d] = { s: 8 * 60, e: 18 * 60, l: 14 }; if (!pres.includes("G") && pres.includes("C")) sh.C[d] = { s: 8 * 60, e: 18 * 60, l: 13 }; }
    }
    // Semanas de dezembro: completa as horas (15 em 15 min) até 42h por pessoa — ou o máximo que o horário da loja deixa, igual para todos.
    let meta = null;
    if (SEMANAS_META.has(isoSeg)) {
      const info = ids.filter((id) => id !== "G").map((id) => { let net = tipo === "trans" ? 960 : 0, room = 0; const dias = [];
        for (let d = 0; d < 6; d++) { const x = sh[id][d]; if (!x) continue; const g = x.e - x.s; net += g - (x.l != null ? 60 : 15);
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
      cel[id][d] = fm(x.s) + "–" + fm(x.e) + "h" + (x.l == null ? "" : " · " + x.l + "–" + (x.l + 1) + "h"); } });
    const presentes = DIAS.map((_, d) => (fechDia[d] || (tipo === "trans" && d < 2) ? null : ids.filter((id) => cel[id][d] !== "FOLGA" && cel[id][d] !== "regime atual").length));
    return { tipo, datas, fechDia, fechaH, folga, cel, presentes, meta };
  }

  const PAT = /^(\d+)(?::(\d\d))?–(\d+)(?::(\d\d))?h(?: · (\d+)–(\d+)h)?$/;
  function parse(c) { const m = PAT.exec(c || ""); if (!m) return null;
    return { s: +m[1] * 60 + +(m[2] || 0), e: +m[3] * 60 + +(m[4] || 0), l: m[5] ? +m[5] : null }; }
  /** Quantas pessoas ficam na loja em cada hora cheia (8..19) de um dia — considera turno e almoço. */
  function naLojaPorHora(res, d) {
    const out = {};
    for (let h = 8; h < 20; h++) out[h] = Object.keys(res.cel).filter((id) => { const x = parse(res.cel[id][d]); if (!x) return false;
      return x.s <= h * 60 && x.e >= (h + 1) * 60 && x.l !== h; }).length;
    return out;
  }
  /** Horas com gente de menos: precisa de 2 na abertura (8h) e na última hora e de 3 no meio. */
  function alertas(res, d) {
    const nl = naLojaPorHora(res, d), fim = res.fechaH[d], faltas = [];
    for (let h = 8; h < fim; h++) { if (h === 8 && !(nl[8] > 0)) continue; const min = h === 8 || h === fim - 1 ? 2 : 3; if (nl[h] < min) faltas.push({ hora: h, n: nl[h] }); }
    return faltas;
  }

  /** Minutos trabalhados na semana: dia útil = turno − 1h de almoço; sábado = turno − 15 min de intervalo; "regime atual" = 8h. */
  function minutos(res, id) { return res.cel[id].reduce((t, c) => { if (c === "regime atual") return res.tipo === "trans" ? t + 480 : t; const x = parse(c); if (!x) return t; return t + (x.e - x.s) - (x.l !== null ? 60 : 15); }, 0); }
  const hm = (min) => Math.floor(min / 60) + "h" + (min % 60 ? String(min % 60).padStart(2, "0") : "");
  /** Média de minutos por semana ao longo de um ciclo completo (12 semanas, sem feriados, sem trocas). */
  function mediaCiclo(loja) {
    const cfg = LOJAS[loja], tot = {}; ordem(cfg).forEach((id) => (tot[id] = 0));
    for (let i = 0; i < CICLO_SEMANAS; i++) { const r = semana(loja, addDias(CICLO0, 7 * i), { fechados: new Set() }); Object.keys(tot).forEach((id) => (tot[id] += minutos(r, id))); }
    Object.keys(tot).forEach((id) => (tot[id] = Math.round(tot[id] / CICLO_SEMANAS))); return tot;
  }
  const api = { CICLO_SEMANAS, HORARIO_FECHA, SEMANAS_META, LIMITE_MIN, minutos, hm, mediaCiclo, DIAS, LOJAS, FECHADOS_PADRAO, TRANSICAO, CICLO0, ONDAS, ALMOCO_HORAS, alertas, pessoas, ordem, semana, naLojaPorHora, segundaDe, addDias, semanasEntre };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Escala5x2 = api;
})(typeof window !== "undefined" ? window : globalThis);
