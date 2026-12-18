/* Escala 5x2 — lógica pura (sem DOM), usada pela página escala_5x2.html e testada em node.
 * Pessoas são identificadas por id (G=gerente, C=caixa, V0..V3=vendedoras) para que renomear não quebre trocas. */
(function (root) {
  const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  // Folga FIXA por pessoa (0=Seg … 4=Sex): gOff, cOff e vOff[i]. O sábado é o dia de rodízio:
  // a cada semana, nSab vendedoras folgam NO SÁBADO (em vez do dia fixo) e voltam ao dia fixo na semana seguinte.
  // Gerente e caixa nunca folgam sábado. L5: sábado é o 1º dia da semana em faturamento, então ninguém folga.
  // 09/12 (Athila): Itaituba e Santarém NÃO têm folga no sábado — a folga é fixa em dia útil, uma pessoa por dia, e a sexta fica sem folga (dia útil mais forte).
  // Dias escolhidos pela venda média por dia da semana (ERP, 01/09 a 05/12/2026). Santarém: Rose (qua), Diego (ter), Karina (seg) e Davi (qui) nunca folgam no mesmo dia.
  const FECHA18_PADRAO = false; /* L5/L6: true = loja fecha 18h em dia útil; false = 18:30 */
  const process_fecha18 = (typeof process !== "undefined" && process.env && process.env.FECHA18 !== undefined) ? process.env.FECHA18 === "1" : FECHA18_PADRAO;
  const LOJAS = {
    L1: { abre8: true, nome: "L1 · Casa da Beleza Altamira", cSabMes: "ult", gSabRod: true, /* 14/12 (Athila): a Tatiane entra no rodízio do sábado (1 a cada 4); na semana em que folga o sábado, trabalha a quinta */ gerenteVende: true, G: "Tatiane", C: "Marines", V: ["Rayra Luana", "Bárbara Sabrina", "Sofia de Oliveira"], gOff: 3, cOff: 1, vOff: [2, 0, 4], nSab: 1, almC: 13, sozC: 13, natalC: 12, natalL: 15, apoio: [["A", "Alessandra", "Gerente geral (apoio)"], ["K", "Kauan", "Reserva do caixa"], ["I", "Igor", "Administrativo (cobre o caixa)"]] },
    L3: { papel: { G: "Gerente (fica no caixa)", C: "Vendedora (cobre o caixa)" }, /* 18/12 (Athila): em Itaituba quem fica no caixa é a Ana Mira; a Irislene é vendedora e cobre o almoço dela */ abre8: true, natal8: true, /* 14/12 (Athila): Natal sem hora extra p/ caixa e vendedoras, como em Santarém */ caixaV: "V0", /* Athila 09/12 (noite): a Gisele cobre o almoço do caixa quando a gerente ou a Irislene folga */ nome: "L3 · Casa da Beleza Itaituba", gerenteVende: true, G: "Ana Mira", C: "Irislene", V: ["Gisele Pauleane", "Raimunda Erlita"], gOff: 0, cOff: 3, vOff: [2, 1], nSab: 0, onda: { C: 1, G: 3 }, almC: 13, sozC: 13, natalC: 12, natalL: 15 },
    // Alessandra = administrativo (não vende; cobre o caixa da Bia no almoço e na folga, junto com o Cauã). Bruna = melhor vendedora e líder de vendas.
    L4: { abre8: true, nome: "L4 · MissBeleza Altamira", gerenteVende: false, semVenda: true, natalFixo: "V0", G: "Alessandra", C: "Bia", V: ["Bruna Figueiró", "Debora Emily", "Josilene", "Ronald Lima", "Helen Paula", "Tanaia"], entra: { V5: "2026-12-30" }, sai: { V2: "2027-02-01", V3: "2027-02-01" }, sabV: [0, 1, 4], vOffDe: { de: "2027-01-04", v: [1, 0, 3, 1, 3, 4] }, /* a partir de janeiro (4 vendedoras: Bruna, Debora, Helen, Tanaia): uma por dia, como na L1 — Debora seg, Bruna ter, Helen qui, Tanaia sex; quarta é só a Bia */ ordemV: [0, 1, 4, 2, 3, 5],
      natalSeq: ["V2", "V3", "V1", "V4"], apoio: [["K", "Kauan", "Reserva do caixa"], ["I", "Igor", "Administrativo (cobre o caixa)"]], gOff: 1, gSabFolga: true, cSabMes: "pen", onda: { C: 3, G: 1 }, cOff: 2, vOff: [1, 0, 3, 1, 0, 3], /* 14/12 (Athila): nenhuma vendedora folga em dia de almoço de 1h (quarta, folga da Bia, e sexta): Helen passou de quarta p/ segunda (dia FIXO, pedido do Athila) e o Ronald de sexta p/ terça */ nSab: 1, almC: 12, sozC: 11, natalC: 14, natalL: 12 },
    L5: { max8: true, fecha18: !!process_fecha18, abre8: true, caixaV: "V0", nome: "L5 · MissBeleza Santarém", gerenteVende: true, apoio: [["X", "Alexandre", "Administrativo (cobre o caixa)"]], G: "Rosiene Silva (Rose)", C: "Diego", V: ["Rayssa Elis", "Mikaelly Borges"], gOff: 2, cOff: 1, vOff: [0, 3], nSab: 0, almC: 13, sozC: 13, natalC: 12, natalL: 15 },
    // Miss Beleza Express (Santarém, emp 12): abre 8h–18h. Karina = gerente (vende e cobre o caixa). Caixa sem nome definido.
    // Gerente cobre o caixa (sem reserva compartilhada com a L5), então o almoço do caixa pode coincidir. Laiany é nova (entrou nov/26).
    L6: { max8: true, fecha18: !!process_fecha18, abre8: true, caixaV: "V0", nome: "L6 · MissBeleza Express (Santarém)", gerenteVende: true, apoio: [["X", "Alexandre", "Administrativo (cobre o caixa)"]], G: "Karina Paiva", C: "Davi", V: ["Joyce Rafaela", "Laiany Ribeiro"], gOff: 0, cOff: 3, vOff: [2, 1], nSab: 0, onda: { C: 1, G: 3 }, almC: 13, sozC: 13, natalC: 12, natalL: 15 },
  };
  // Folga de cada pessoa na semana de transição (dia 0=seg…5=sáb; 9 = não folga na semana: Rose compensa em janeiro).
  const FORCAR_TRANS = { L1: { G: 3, C: 4, V0: 3, V1: 2, V2: 5 }, L3: { G: 3, C: 4, V0: 2, V1: 5 }, L4: { G: 9, C: 3, V0: 2, V1: 2, V2: 3, V3: 4, V4: 5 }, L5: { G: 9, C: 4, V0: 2, V1: 3 }, L6: { G: 3, C: 4, V0: 2, V1: 5 } };
  // Folga trocada só naquela semana (Athila, 08/12): ninguém-chave folga na véspera de Natal (24/12). Tatiane (L1) folga seg 21/12; caixa da L3 qua 23/12; caixa da L6 ter 22/12
  // (dias em que as outras 3 pessoas da loja estão). Na L5 não há dia útil assim (sempre alguém de folga): o caixa folga o sábado 26/12.
  const FORCAR_SEM = { "2026-12-21": { L1: { G: 0 }, L3: { G: 5, C: 0, V0: 1, V1: 2 } /* Athila: no Natal a Ana Mira folga no sábado 26/12; a Irislene troca com ela e folga na segunda 21/12 */, L5: { V1: 5 }, L6: { C: 5 } }, "2026-12-28": { L4: { V5: 4 }, L5: { C: 3, V1: 1 }, L6: { G: 1, C: 0, V1: 3 } }, "2026-12-14": { L6: { G: 4, C: 0 } } }; /* 14/12 (Athila): a Karina precisou folgar na sexta 18/12 — o Davi folgou na segunda 14 e a quinta fica sem folga. Na terça 29/12 ela folga de novo: o Davi folga na segunda 28 e a Laiany passa da terça para a quinta 31 (decisão do Claude, p/ não ficarem só duas pessoas na terça) */
  const X_FORA = {}; /* 15/12 (Athila): na terça 29/12 o Alexandre cobre o caixa da L6 (folga da Karina); por isso o Diego (L5) troca com a Mikaelly: ele folga na quinta 31/12 e ela na terça 29/12 */ /* Tanaia volta na quarta 30/12: nessa semana a folga dela é o feriado de 01/01 */ // 09/12: com a folga fixa nova, quem folgaria na quinta 24/12 (Irislene, Mikaelly e Davi) folga o sábado 26/12 só nessa semana; o Diego volta à terça dele // L5: Diego folga o sábado 26/12 só nessa semana (Athila, 08/12)
  // Compensação em janeiro das horas extras do Natal (decisão 04/12/2026): h=5 → só trabalha 3h naquele dia (meio dia de folga); h=8 → dia inteiro de folga.
  const COMP = {"L1": [], "L3": [], "L4": [], "L5": [], "L6": []}; // 08/12: sem hora extra a compensar (caixa sai às 18h e semana com feriado tem folga: ficam abaixo de 42h) — dias escolhidos para não coincidir com folgas e cair em dia fraco (ver cartilha)
  // Semana do Natal — quem fica até as 20h em cada dia (0=seg…3=qui), definido pelo Athila (10/12). L1: Sofia na terça, Bárbara na quarta. L3: Raimunda no início da semana, Gisele 23/12, Irislene (caixa) 24/12.
  // L4: Josilene trocou de dia com a Debora; Ronald e Helen (novos) nunca fecham sozinhos — sempre com uma vendedora mais antiga.
  const NATAL_FECHA = { "2026-12-21": { L1: { 0: ["V0"], 1: ["V2"], 2: ["V1"] }, L3: { 0: ["V1"], 1: ["V1"], 2: ["V0"], 3: ["V0"] }, L4: { 0: ["V0", "V2"], 1: ["V1", "V3"], 2: ["V0", "V3"], 3: ["V1", "V4"] } } };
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

  function pessoasBase(cfg) { const pp = cfg.papel || {}; return [["G", cfg.G, pp.G || "Gerente"], ["C", cfg.C, pp.C || "Caixa"], ...cfg.V.map((v, i) => ["V" + i, v, "Vendedora"])]; }
  const ordemBase = (cfg) => pessoasBase(cfg).map((p) => p[0]);
  // Apoio (cobre os caixas das duas lojas de Altamira): aparece na escala, mas não conta como presença de vendedora.
  function pessoas(cfg) { const b = pessoasBase(cfg), v = b.slice(2), o = cfg.ordemV ? cfg.ordemV.map((i) => v[i]) : v; /* ordemV: só a ordem das linhas na tabela (vendedoras na ordem em que folgam o sábado) */ return [b[0], b[1], ...o, ...(cfg.apoio || [])]; }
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
  /* sábado de folga da caixa: "ult" = último sábado do mês (Marines), "pen" = penúltimo (Bia). Dezembro fica de fora (mês de maior movimento); vale a partir de janeiro/2027. */
  const sabMes = (sat) => { if (sat < "2027-01-01" || sat.slice(5, 7) === "12") return null; const m = sat.slice(5, 7); return addDias(sat, 7).slice(5, 7) !== m ? "ult" : addDias(sat, 14).slice(5, 7) !== m ? "pen" : null; };
  // 15/12/2026 (Athila): de janeiro/2027 em diante a folga de sábado é por FORÇA — a vendedora mais forte folga no sábado mais fraco do mês, contado do FIM do mês (1 = último). Base: painel de premiação, mai–nov/2026 (venda por dia de cada semana).
  // L1: último Rayra, penúltimo Bárbara, antepenúltimo Tatiane (nunca com a folga de uma caixa), 4º de trás p/ frente Sofia (fev em diante, Ronald). L4: penúltimo Bruna, último Debora, antepenúltimo Helen. Cada uma folga 1 sábado por mês; nos primeiros sábados (os mais fortes) ninguém folga.
  const SAB_FORCA = { L1: { 1: "V0", 2: "V1", 3: "G", 4: "V2" }, L4: { 1: "V1", 2: "V0", 3: "V4", 4: "V5" /* 15/12 (Athila): a Tanaia também entra; nunca nos dois últimos (folga das caixas: é ela quem cobre o caixa) */ } };
  // Novembro é o contrário (2026: a 2ª metade vendeu mais): contado do COMEÇO do mês. Evidência de um ano só — rever com nov/2027.
  const SAB_FORCA_NOV = { L1: { 1: "G", 2: "V0", 3: "V1", 4: "V2" }, L4: { 1: "V0", 2: "V5", 3: "V4", 4: "V1" } };
  const SAB_FORCA_SEM = { "2027-01-04": { L1: "V0" /* Ronald (cobre a Rayra em janeiro): é novo, folga num sábado forte; a Sofia já folgou em 02/01 */ }, "2027-01-25": { L1: null /* vez da Rayra, que está de férias */ } };
  const sabForca = (loja, isoSeg) => { if (!SAB_FORCA[loja] || isoSeg < "2027-01-04") return undefined; const sat = addDias(isoSeg, 5), m = sat.slice(5, 7); if (m === "12") return undefined; /* dezembro é de movimento crescente: segue o rodízio comum até ser revisto */
    const ex = SAB_FORCA_SEM[isoSeg]; if (ex && ex[loja] !== undefined) return ex[loja]; const nov = m === "11"; let k = 1; while (addDias(sat, (nov ? -7 : 7) * k).slice(5, 7) === m) k++; const id = (nov ? SAB_FORCA_NOV : SAB_FORCA)[loja][k] || null, fer = (x) => (FERIAS[loja] || []).some((f) => f.id === x && sat >= f.de && sat <= f.ate);
    return id && (fer(id) || (loja === "L1" ? id === "G" && fer("C") : id === "V5" && ["L1", "L4"].some((S) => FERIAS[S].some((f) => f.id === "C" && sat >= f.de && sat <= f.ate)) /* férias da Marines ou da Bia: só a Tanaia cobre o almoço no caixa da L4 */)) ? null : id; };
  function semanaAntiga(loja, isoSeg, opts) { // vendedora que ainda não entrou (cfg.entra) fica fora do motor antigo; as linhas dela saem vazias (null)
    const r = semanaAntiga0(loja, isoSeg, opts); ordemBase(LOJAS[loja]).forEach((id) => { if (!r.cel[id]) r.cel[id] = Array(6).fill(null); }); return r; }
  function semanaAntiga0(loja, isoSeg, opts) {
    opts = opts || {};
    const cfg = cfgDe(loja, isoSeg), ids = ordemBase(cfg).filter((id) => !(cfg.entra && cfg.entra[id] && addDias(isoSeg, 6) < cfg.entra[id]) && !(cfg.sai && cfg.sai[id] && isoSeg >= cfg.sai[id])), n = cfg.V.length, gid = "G", semV = cfg.semVenda ? ["G"] : [], gidClose = cfg.semVenda ? cfg.natalFixo : "G";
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
      folga.C = cfg.cOff;
      if (cfg.cSabMes && (tipo === "norm" || tipo === "fer") && sabMes(addDias(isoSeg, 5)) === cfg.cSabMes && !(FERIAS[loja] || []).some((f) => f.id === "G" && addDias(isoSeg, 5) >= f.de && addDias(isoSeg, 5) <= f.ate)) folga.C = 5; /* 14/12 (Athila): uma vez por mês a caixa folga o sábado (semana de menos movimento) e trabalha o dia fixo dela */
      const sab = new Set(), sv = (cfg.sabV || cfg.V.map((_, i) => i)).map((i) => "V" + i), lista = (cfg.gSabRod ? ["G"] : []).concat(sv); if (tipo === "norm" || tipo === "fer") for (let j = 0; j < cfg.nSab; j++) sab.add(lista[(((nSem * cfg.nSab + j) % lista.length) + lista.length) % lista.length]);
      const sf = sabForca(loja, isoSeg); if (sf !== undefined && (tipo === "norm" || tipo === "fer")) { sab.clear(); if (sf) sab.add(sf); }
      if (sf === undefined && cfg.gSabRod && sab.size === 1) { /* Tatiane nunca folga o sábado em que uma caixa folga (penúltimo e último do mês): troca a vez com a semana vizinha */ const pk = (n) => lista[((n % lista.length) + lista.length) % lista.length], blk = (n) => !!sabMes(addDias(CICLO0, 7 * n + 5)), par = (n) => (blk(n + 1) ? n - 1 : n + 1); let p = pk(nSem);
        if (blk(nSem) && p === "G") p = pk(par(nSem)); else if ([nSem - 1, nSem + 1].some((m) => blk(m) && pk(m) === "G" && par(m) === nSem)) p = "G"; sab.clear(); sab.add(p); }
      folga.G = sab.has("G") ? 5 : cfg.gOff;
      cfg.V.forEach((_, i) => { const id = "V" + i; let f = (cfg.vOffDe && isoSeg >= cfg.vOffDe.de ? cfg.vOffDe.v : cfg.vOff)[i];
        // Vendedora nova (< 3 meses): a folga de dia útil muda a cada semana para medirmos o desempenho em todos os dias.
        if (cfg.novas && cfg.novas[id] && isoSeg <= cfg.novas[id]) f = (((cfg.vOff[i] + nSem) % 5) + 5) % 5;
        folga[id] = sab.has(id) ? 5 : f; });
      if (cfg.sab4 && (tipo === "norm" || tipo === "fer") && sabForca(loja, isoSeg) === undefined) { const k = semanasEntre(SAB4_L3, isoSeg); folga[cfg.sab4[((k % 4) + 4) % 4]] = 5; }
      if (cfg.herdaSab && folga[cfg.herdaSab] !== 5) { const quem = sv.find((id) => sab.has(id)); if (quem) folga[cfg.herdaSab] = cfg.vOff[+quem.slice(1)]; } /* L4 (14/12): a Helen folga no dia útil de quem está de folga no sábado (segunda da Debora ou terça da Bruna) — assim nenhuma vendedora folga em dia de almoço de 1h e nunca folgam duas no mesmo dia depois de fevereiro */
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
    if ((FORCAR_SEM[isoSeg] || {})[loja]) Object.assign(folga, FORCAR_SEM[isoSeg][loja]);
    if (tipo === "norm" || tipo === "trans" || tipo === "fer") (opts.trocas || []).forEach(({ a, b }) => {
      if (folga[a] !== undefined && folga[b] !== undefined) { const t = folga[a]; folga[a] = folga[b]; folga[b] = t; } });
    if (opts.forcar) Object.assign(folga, opts.forcar);
    // Feriado que cai no dia de folga de alguém (09/12, Athila): a folga é o próprio feriado; NÃO tira outra folga na semana.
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
  const V2 = { L1: true, L4: true, L3: true, L5: true, L6: true };
  const ALMOCO2 = { L1: { C: 1, G: 2, V0: 1, V1: 2, V2: 1 }, L4: { C: 2, V0: 1, V1: 2, V2: 1, V3: 2, V4: 2, V5: 1 }, L3: { C: 1, V0: 1, G: 2, V1: 2 }, L5: { C: 1, V0: 1, G: 2, V1: 2 }, L6: { C: 1, V0: 1, G: 2, V1: 2 } }; // grupo (1 = 11h–12:30; 2 = 12:30–14h) de cada pessoa. Caixa + vendedoras no grupo 1 na L1; na L4 o caixa vai no grupo 2 (Kauan almoça 11h e cobre 12:30–14h) p/ nunca coincidir com a Alessandra
  const cl = (s0, e0, ls, dur) => fm(s0) + "–" + fm(e0) + "h" + (dur ? " · " + fm(ls) + "–" + fm(ls + dur) + "h" : "");
  const ALMOCO2_MES = {}; // (sem variação por mês desde 09/12: grupos fixos)
  // Almoço de cada um (Athila, 09/12). Marines sempre 11h; Rayra 11h (filho); Tatiane gosta das 13h; Bia 13h–14:30 e Kauan 11h (Kauan cobre a Bia, Alessandra cobre a Marines).
  // Dia só de 1h (gerente ou caixa de folga): intercalado — Marines 11–12, Rayra 12–13, outras depois. Valores em minutos. Quem não está na tabela segue o grupo e a busca ajusta p/ nunca faltar caixa + 1 vendedor.
  const PREF_ALMOCO = { L1: { n: { C: 660, V0: 660, V2: 660, G: 750, V1: 750 }, g: { C: 660, V0: 720, V1: 780, V2: 840, G: 780 }, c: { V0: 660, G: 720, V1: 780, V2: 840 } },
    L4: { n: { V0: 660, V1: 660, V2: 660, V5: 660, C: 750, V3: 750, V4: 750 }, g: { V3: 660, V4: 660, V5: 660, V1: 720, C: 780, V0: 780, V2: 780 }, c: { V3: 660, V4: 660, V5: 660, V1: 720, V0: 780, V2: 780 } } }; /* 14/12 (Athila): Bruna, Josilene e Bia 13h; Ronald, Helen e Kauan 11h */
  // Sábado (1h, mesma hora toda semana): L1 Marines e Rayra 11h, Sofia 12h, Tatiane e Bárbara 13h; L4 Bruna/Josilene/Tanaia 11h, Debora/Helen 12h, Bia/Ronald 13h
  const PREF_SAB = { L3: { C: 780, V0: 720, V1: 780, G: 660 }, L5: { C: 780, V0: 720, V1: 780, G: 660 }, L6: { C: 780, V0: 720, V1: 780, G: 660 }, L1: { C: 660, V0: 660, V1: 720, V2: 780, G: 780 }, L4: { V3: 660, V4: 660, V5: 660, V1: 720, V0: 780, V2: 780, C: 780 } };
  const PP = { C: 660, V0: 720, V1: 780, G: 840 }; /* lojas pequenas (L3, L5, L6): almoço de 1h, intercalado, MESMA hora todo dia: caixa 11h, vendedoras 12h e 13h, gerente 14h */
  PREF_ALMOCO.L3 = PREF_ALMOCO.L5 = PREF_ALMOCO.L6 = { n: PP, g: PP, c: PP };
  const PREF_ALMOCO_MES = { "2027-05": { L1: { n: { V2: 750, V1: 780 } } } }; // maio: a Tatiane está de férias; Ronald e Bárbara almoçam depois p/ nunca ficar só o caixa nas segundas
  const FIXOS_ALMOCO = {};
  const ALT = { L1: true, L4: true };
  const R824 = "2026-12-21"; /* 18/12 (Athila; STF de 16/12 + convenção de Altamira): ninguém passa de 8h24 no dia e a semana fecha 42h = 5 dias de 8h24. L1 e L4: dia útil 8h–18h24 com 2h de almoço; sábado 8h–17h24 com 1h. Só os dias de Natal (loja até 20h) ficam 8h–18h / 10h–20h com 1h36 */
  const R824_L3 = "2026-12-21"; /* Itaituba entra no mesmo modelo de Santarém (8h–18h24, 2h de almoço, sábado 8h–17h24) depois da semana do Natal, que já estava em 8h24 */
  const SAB4_L3 = "2027-01-04", SAB4_ORDEM = ["V1", "V0", "C", "G"]; /* 18/12 (Athila): em Itaituba o sábado de folga gira entre os QUATRO (1 a cada 4 semanas); a Gisele cobre o caixa no almoço quando a Ana Mira ou a Irislene folga. Ordem: decisão do Claude (Ana Mira por último: já folga o sábado 26/12) */
  const cfgDe = (loja, iso) => (loja === "L3" && iso >= R824_L3 ? Object.assign({}, LOJAS.L3, { max8: true }, iso >= SAB4_L3 ? { sab4: SAB4_ORDEM } : {}) : LOJAS[loja]);
  // Hora do almoço de cada pessoa (Athila, 09/12 à tarde). Minutos desde 0h.
  // L1, terça e quinta (1h): Tatiane (ter) ou Marines (qui) + Bárbara 11h · Rayra 12h · Sofia 13h. Seg/qua/sex (1h30; 2h p/ quem folga no sábado): Marines e Rayra 11h · Sofia 12h · Tatiane 13h;
  //   a Bárbara entra na vaga de quem está de folga (qua = vaga da Rayra, 11h; sex = vaga da Sofia, 12h) e, com as 3 vendedoras na loja, sai às 13h.
  // L3/L5/L6, dia de 1h (gerente ou caixa de folga): caixa 11h (a gerente pega a vaga do caixa quando ele folga), vendedoras 12h e 13h. Dia de 1h30: caixa 11h, vendedora 12:30, gerente 14h;
  //   com as 2 vendedoras na loja, a 2ª sai às 11h com o caixa (nunca as duas vendedoras fora ao mesmo tempo).
  const prefTab = (loja, Wv, curto, semApoio, noite) => { const has = (id) => Wv.includes(id);
    // semApoio = a Alessandra está o dia todo no caixa da L4 (folga da Bia): a Tatiane cobre o almoço da Marines, então a Sofia só sai quando a Bárbara/Rayra volta (12:30)
    if (loja === "L1") return curto ? { C: 660, G: has("C") ? 780 : 660, V1: 660, V0: 720, V2: 780 } : { C: 660, V0: 660, V2: semApoio ? 750 : 720, G: 780, V1: !has("V0") ? 660 : !has("V2") ? (semApoio ? 750 : 720) : 780 };
    if (loja === "L4") { if (curto) return PREF_ALMOCO.L4.g; const t = { V3: 660, V4: 660, V5: 660, V1: 720, V0: 780, V2: 780, C: 780 }, vs = Wv.filter((id) => /^V/.test(id)); // 2 turmas (11h e 12:30); se todas as vendedoras do dia caírem na mesma turma, a última passa para a outra
      if (vs.length >= 2 && vs.every((id) => t[id] === t[vs[0]])) t[vs[vs.length - 1] === "V5" && vs.length > 1 ? vs[vs.length - 2] : vs[vs.length - 1]] = t[vs[0]] === 660 ? (vs.length === 2 ? 780 : 720) : 660; /* só duas vendedoras no dia: 11h e 13h, para os almoços de 1h30/2h não se cruzarem */
      if (vs.length >= 3 && !vs.some((id) => t[id] === 780)) t[vs.includes('V1') ? 'V1' : vs[vs.length - 1]] = 780; /* dia em que a Helen (turma das 13h) folga: a Debora passa para as 13h, p/ as três turmas não se cruzarem e a loja nunca ficar só com o caixa */ return t; }
    /* loja até 18:30: almoço de 1h nunca antes das 12h (senão passa de 6h seguidas à tarde) */ /* Athila, 11/12: ninguém almoça às 14h; quem almoçava às 14h passa para as 11h (e nesse dia sai às 18h, p/ não passar de 6h seguidas) */ if (noite) return curto ? { C: 720, G: has("C") ? 840 : 720, V0: 780, V1: 840 } : Wv.length === 3 ? { V0: 660, V1: 660, C: 780, G: 840 } : { C: 660, V1: 660, G: 780, V0: 780 }; /* Natal (loja até 20h): ponto de partida antigo; o ajuste do dia tira o que cair às 14h */ return curto ? { C: 720, G: has("C") ? 660 : 720, V0: 780, V1: 660 } : Wv.length === 3 ? { V0: 780, V1: 780, C: 720, G: 660 } : { C: 660, V1: 660, G: 780, V0: 780 }; };
  const ini2 = (g, curto) => (g === 1 ? 660 : (curto ? 720 : 750)); // grupo 1 sai às 11h; grupo 2 sai quando o 1 volta (12:30; dia curto 12h)
  function semanaV2(loja, isoSeg, opts) {
    opts = opts || {};
    const r0 = semanaAntiga(loja, isoSeg, opts); if (r0.tipo === "antes") return r0;
    const cfg = cfgDe(loja, isoSeg), ids = ordemBase(cfg), datas = r0.datas, nSem = semanasEntre(CICLO0, isoSeg), wv = ((ALMOCO2_MES[addDias(isoSeg, 3).slice(0, 7)] || {})[loja]) || ALMOCO2[loja];
    const fechaH = r0.fechaH.slice(); fechaH[5] = cfg.max8 || (ALT[loja] && isoSeg >= R824) ? 17.4 : 16; const AB = cfg.abreNovo ? 540 : 480, hAB = AB / 60; /* L5 abre às 9h */
    const natalSem = fechaH.some((h, d) => d < 5 && h > 18), fer = r0.fechDia.slice(0, 5).some(Boolean);
    const ferias = FERIAS[loja] || [], subst = (SUBST[loja] || []).filter((x) => datas.some((dt) => dt >= x.de && dt <= x.ate)), nomesSem = {};
    subst.forEach((x) => (nomesSem[x.id] = x.nome));
    const fora = (id, dt) => (!subst.some((x) => x.id === id && dt >= x.de && dt <= x.ate) && ferias.some((f) => f.id === id && dt >= f.de && dt <= f.ate)) ? "FÉRIAS" : null;
    const emOutra = (id, dt) => loja === "L4" && (SUBST.L1 || []).some((x) => x.deId === id && dt >= x.de && dt <= x.ate);
    const cel = {}, NAT = {}; ids.forEach((id) => (cel[id] = Array(6).fill(null)));
    const sabOff = new Set(ids.filter((id) => r0.folga[id] === 5)), curtoDia = {}, l4cOff = loja === "L1" ? (semanaAntiga("L4", isoSeg, { fechados: opts.fechados }).folga || {}).C : -1;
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
      if (d === 5 && !ALT[loja] && !cfg.max8 && ["G", "C", "V0", "V1"].every((id) => Wv.includes(id))) { const cedo = ((nSem % 2) + 2) % 2 === 0 ? ["C", "V0"] : ["G", "V1"]; Wv.forEach((id) => (cel[id][5] = /^V/.test(id) ? (cedo.includes(id) ? "8–14h" : "10–16h") : (cedo.includes(id) ? "8–13h" : "11–16h"))); continue; } /* gerente e caixa fazem 5h no sábado (fecha 42h sem sair mais cedo na semana) */ /* duplas fixas (gerente + vendedora 2; caixa + vendedora treinada): 8–14h e 10–16h, trocando de turno a cada sábado */
      if (d === 5) { const PS = Object.assign({}, PREF_SAB[loja] || {}); if (cfg.sab4 && Wv.length === 3) { const gc = Wv.filter((id) => !/^V/.test(id)), vs = Wv.filter((id) => /^V/.test(id)); if (gc.length === 2) { PS.G = 660; PS[vs[0]] = 720; PS.C = 780; } else { PS[gc[0]] = 660; PS.V0 = 720; PS.V1 = 780; } } Wv.forEach((id) => { const l = Math.min(14, Math.max(11, (loja === "L3" && !cfg.sab4 && id === "C" && r0.folga.G === 5 ? 660 /* gerente de folga no sábado: o caixa pega a vaga das 11h */ : PS[id] !== undefined ? PS[id] : 720) / 60)); cel[id][5] = ((id === 'G' || id === 'C') && loja !== "L1" /* 15/12 (Athila): Marines e Tatiane saem sempre às 16h com a loja — ninguém fica sozinha; semana delas fecha 41h30 */ && !(loja === "L3" && r0.folga.G === 5) /* sem a gerente, a Irislene sai às 16h com as vendedoras (não fica sozinha) */ && loja !== "L4" /* Bia (L4) sai às 16h com as vendedoras — nunca caixa sem vendedor na loja; a meia hora vira 1h de almoço num dia da semana (Athila, 09/12) */ ? hAB + (cfg.max8 ? '–17:24h' : '–16:30h') : cfg.max8 ? hAB + '–17:24h' : hAB + '–16h') + ' · ' + hh(l) + '–' + hh(l + 1) + 'h'; }); if (ALT[loja] && isoSeg >= R824) Wv.forEach((id) => (cel[id][5] = cel[id][5].replace("–16h", "–17:24h"))); continue; } // sábado: almoço de 1h, MESMA hora toda semana (padrão por pessoa)
      const cOff = r0.folga.C === d, gOff = r0.folga.G === d || (!!cfg.gSabRod && cfg.gOff === d), curto = loja === "L1" ? (d === 1 || d === 3) : loja === "L4" ? (d === cfg.cOff || d === 4) /* L4: quarta (folga da Bia) e sexta (nenhuma vendedora folga) */ : (cOff || gOff); /* 09/12 (Athila): Altamira = terça e quinta são os dias de 9h (1h de almoço) para todos; outras cidades = dia em que a gerente ou o caixa folga */ curtoDia[d] = curto; /* férias do caixa/gerente = dia sem caixa/gerente: 1h intercalado */
      const peq = !ALT[loja], novo = !peq && isoSeg >= R824, noite = fechaH[d] > 18, baseDur = novo ? (noite ? 96 : 120) : curto ? 60 : 90, n3 = Wv.length === 3, durDe = (id) => (peq ? (noite || curto ? 60 : (n3 && !/^V/.test(id) ? 60 : 120)) : (!novo && !curto && sabOff.has(id) ? 120 : baseDur)); /* lojas pequenas (09/12 noite): 2h de almoço; 1h no dia em que a gerente ou o caixa folga; com 3 na loja (folga de vendedora) gerente e caixa fazem 1h p/ os três almoços caberem entre 11h e 15h */ /* lojas pequenas no Natal: 1h de almoço (só quem faz 8h–20h almoça 2h) */
      const gr = {}; Wv.forEach((id) => (gr[id] = (wv && wv[id]) || 1)); if (loja === 'L1' && cOff && gr.G) gr.G = 1;
      if (!curto) { const fixos = Wv.filter((id) => /^V/.test(id) && !sabOff.has(id)); Wv.forEach((id) => { if (/^V/.test(id) && sabOff.has(id) && gr[id] === 1 && fixos.some((o) => gr[o] === 1)) gr[id] = 2; }); } // 2h de almoço (folga no sábado) vai no grupo 2, p/ não deixar a loja sem vendedor
      { const vs = Wv.filter((id) => /^V/.test(id)), n1 = vs.filter((id) => gr[id] === 1), n2 = vs.filter((id) => gr[id] === 2); // cada grupo precisa de ao menos 1 vendedor (a gerente da L1 vale no grupo dela)
        const semG2 = loja === 'L1' ? !(Wv.includes('G') && gr.G === 2) && n2.length === 0 : n2.length === 0;
        if (n1.length === 0 && n2.length >= 2) gr[n2[0]] = 1; else if (semG2 && n1.length >= 2) gr[n1[n1.length - 1]] = 2; }
      const grupo = (id) => gr[id];
      const modo = cOff ? 'c' : (gOff ? 'g' : 'n'), PR = Object.assign(prefTab(loja, Wv, curto, loja === "L1" && l4cOff === d, noite), loja === "L1" && curto && Wv.includes("G") && r0.datas[d] >= IGOR_DE ? { G: 780 } : {}) /* 15/12 (Athila): a Tatiane almoça sempre às 13h; na terça quem fica no caixa é o Igor */, prefDe = (id) => { let p = PR[id] !== undefined ? PR[id] : ini2(grupo(id), curto); if (novo && p === 750) p = 780; /* 8h24: a 1ª turma volta 12h36, então a 2ª sai às 13h (não mais 12h30) */ return Math.min(p, novo ? 780 : 900 - durDe(id)); };
      if (!noite) { Wv.forEach((id) => { cel[id][d] = cl(AB, novo ? 1104 : peq && !cfg.fecha18 ? 1110 : 1080, prefDe(id), durDe(id)); }); continue; } /* L3/L5/L6 fecham 18:30 */ // padrão fixo por pessoa: a hora do almoço é sempre a mesma (só muda a duração: 1h, 1h30 ou 2h)
      // dia de Natal (loja até 20h, 09/12): a gerente da L1 fica 8–20h (hora extra paga); o caixa sai às 18h (apoio cobre); as vendedoras que fecham (10–20h) se revezam
      // de forma igual na semana (L1: 1 por dia + a gerente; L4: 2 por dia). Quem abre faz 8–18h. Todos mantêm o horário de almoço de sempre.
      const vend = Wv.filter((id) => /^V/.test(id)), nc = Math.min(vend.length, loja === "L4" ? 2 : (vend.length > 2 ? 1 : 1)), fecha = new Set();
      const forc = ((NATAL_FECHA[isoSeg] || {})[loja] || {})[d], cAte20 = !!forc && forc.includes("C");
      (forc ? forc.filter((id) => vend.includes(id)) : vend.slice().sort((x, y) => ((NAT[x] || 0) - (NAT[y] || 0)) || (((+x.slice(1) + d + nSem) % 7) - ((+y.slice(1) + d + nSem) % 7))).slice(0, nc)).forEach((id) => { fecha.add(id); NAT[id] = (NAT[id] || 0) + 1; });
      Wv.forEach((id) => { const dur = durDe(id);
        const d20 = AB === 480 ? 120 : dur, l20 = Math.min(prefDe(id), 900 - d20); /* 8h–20h: almoço de 2h para não passar de 10h trabalhadas no dia (Athila, 08/12) */
        if (id === "G" && loja !== "L4") cel[id][d] = cl(AB, 1200, l20, d20); // gerente: 8h às 20h
        else if (id === "C" && (!Wv.includes("G") || cAte20) && loja !== "L1" && loja !== "L4") cel[id][d] = cl(AB, 1200, l20, d20); // gerente folga no Natal: o caixa fica até 20h (hora extra paga)
        else if (fecha.has(id)) cel[id][d] = cl(600, 1200, Math.min(Math.max(prefDe(id), 780), 900 - dur), dur); /* quem entra às 10h almoça mais tarde: a partir das 13h (Athila, 08/12) */
        else cel[id][d] = cl(AB, 1080, prefDe(id), dur); }); }
    // Fecha 42h por pessoa (semana sem feriado/Natal): falta = fica até 18:30 em um dia; sobra = alonga o almoço (30 em 30 min)
    if (!natalSem && !fer && !cfg.sem42 && ALT[loja] && isoSeg < R824) ids.forEach((id) => { const vals = cel[id]; if (!vals.some((c) => c && parse(c)) || vals.some((c) => c === "FÉRIAS" || c === "NA L1")) return; if (cfg.semVenda && id === "G") return;
      const res = { cel: { [id]: vals }, tipo: r0.tipo }, ordem = [0, 1, 2, 3, 4].map((d) => (d + id.length + nSem) % 5);
      for (let g = 0; g < 10 && minutos(res, id) <= LIMITE_MIN - 30; g++) { let feito = false;
        for (const d of ordem) { const x = parse(vals[d]); if (!x || x.l === null || curtoDia[d] || x.le - x.l < 2) continue; vals[d] = cl(x.s, x.e, x.l * 60, (x.le - x.l) * 60 - 30); feito = true; break; } /* sábado-off com poucos dias curtos (ex.: Tatiane): primeiro encurta almoço de 2h p/ 1h30 */
        if (feito) continue; if (loja === "L4" || (loja === "L1" && (id === "C" || id === "G"))) break; /* 14/12 (Athila): na L4 o almoço segue UMA regra (quarta e sexta 1h; demais dias 1h30; 2h p/ quem folga o sábado) — quem folga em dia de 1h fecha 41h30 em vez de ganhar um dia fora do padrão */
        for (const d of [4, 2, 0, 3, 1]) { const x = parse(vals[d]); if (!x || x.l === null || curtoDia[d] || x.le - x.l !== 1.5) continue; vals[d] = cl(x.s, x.e, x.l * 60, 60); feito = true; break; } /* folga fixa na terça ou quinta (só um dia de 9h): um 3º dia com 1h de almoço — a loja fecha às 18h */
        if (feito) continue;
        for (const d of ordem) { const x = parse(vals[d]); if (!x || x.e !== 1080) continue; vals[d] = cl(x.s, 1110, x.l !== null ? x.l * 60 : 0, x.l !== null ? (x.le - x.l) * 60 : 0); feito = true; break; }
        if (!feito) break; }
      for (let g = 0; g < 10 && minutos(res, id) >= LIMITE_MIN + 30; g++) { let feito = false;
        for (const d of [0, 2, 4, 1, 3]) { const x = parse(vals[d]); if (!x || x.l === null || curtoDia[d] || x.le + 0.5 > 15 || x.le - x.l >= 2) continue; vals[d] = cl(x.s, x.e, x.l * 60, (x.le - x.l) * 60 + 30); feito = true; break; }
        if (!feito) break; } });
    if (!ALT[loja] && !cfg.fecha18) for (let d = 0; d < 5; d++) if (fechaH[d] === 18) fechaH[d] = cfg.max8 ? 18.4 : 18.5; /* Santarém fecha 18h24 (14/12): todos 8h–18h24 com 2h de almoço = 8h24 */
    const presentes = DIAS.map((_, d) => (r0.fechDia[d] ? null : ids.filter((id) => !(r0.semV || []).includes(id) && parse(cel[id][d])).length));
    return Object.assign({}, r0, { cel, fechaH, presentes, meta: null, nomesSem, comSubst: subst.length > 0 });
  }

  // ===== Apoio (Athila, 09/12): Alessandra e Kauan são do ADMINISTRATIVO. Não ficam "o dia todo" na loja: só cobrem o caixa quando ele não está
  // (almoço do caixa e folga do caixa; Natal: depois que o caixa sai às 18h). Alessandra cobre a L1 (Casa da Beleza); Kauan cobre a L4 (Miss Beleza).
  // Kauan de férias → Tanaia cobre a L4. Alessandra de férias → Kauan cobre a L1 (e a Tanaia a L4). Sempre caixa + 1 vendedor na loja.
  const IGOR_DE = "2026-12-16"; /* Igor entra na quarta 16/12/2026 */
  const APOIO_FERIAS = { K: [{ de: "2027-01-04", ate: "2027-01-31" }], A: [{ de: "2027-02-01", ate: "2027-02-28" }] };
  const noPer = (id, dt) => (APOIO_FERIAS[id] || []).some((f) => dt >= f.de && dt <= f.ate);
  const fh = (h) => fm(Math.round(h * 60));
  function alocarApoio(isoSeg, b1, b4) {
    const datas = b1.datas, out = { A: Array(6).fill(null), K: Array(6).fill(null), I: Array(6).fill(null) }, nota = { A: Array(6).fill(""), K: Array(6).fill(""), I: Array(6).fill(""), V5: Array(6).fill("") }, avisos = [], info = [];
    const nSem = semanasEntre(CICLO0, isoSeg), B = { L1: b1, L4: b4 }, novo = isoSeg >= R824; let viol = 0, poucos = 0;
    const pres = (c, t) => { const x = parse(c); return !!x && x.s <= t * 60 && x.e >= (t + 0.5) * 60 && !(x.l !== null && x.l < t + 0.5 && t < x.le); };
    // confere uma meia hora de uma loja; cob = {pessoa, tipo:'A'|'K'|'V5'} quando alguém do apoio está cobrindo o caixa
    const nomeDe = (S, id) => { const cfg = LOJAS[S], n = (SUBST[S] || []).find((x) => x.id === id); return n ? n.nome.split(" ")[0] : ((pessoasBase(cfg).find((q) => q[0] === id) || [0, id])[1] || id).split(" ")[0]; };
    const conf = (S, d, t, cobre) => { const b = B[S]; let n = 0, sel = 0; const quem = []; Object.keys(b.cel).forEach((id) => { if (id === "A" || id === "K" || (S === "L4" && id === "G")) return; if (!pres(b.cel[id][d], t)) return; n++; quem.push(nomeDe(S, id) + (id === "C" ? " (caixa)" : "")); if (id !== "C") sel++; });
      const cx = pres(b.cel.C[d], t); let staffed = cx, seller = sel;
      if (!cx && cobre) { if (cobre === "V5") seller--; else { n++; quem.push(cobre === "A" ? "Alessandra (caixa)" : cobre === "I" ? "Igor (caixa)" : "Kauan (caixa)"); } staffed = true; }
      // vendedora NÃO pode ficar no caixa (Athila, 09/12). Sem caixa/apoio/Tanaia no caixa, só a gerente da L1 (Tatiane) pode assumir.
      let extra = 0, motivo = "", semCx = false; if (!staffed) { const gId = S === "L1" && pres(b.cel.G[d], t); if (gId) { seller--; extra = 1; } else semCx = true; }
      const soft = semCx && n >= 2 && seller >= 1; /* só falta quem cubra o caixa (há loja e vendedora): "pessoa a contratar" */ const bad = (semCx && !soft) || n < 2 || seller < 1;
      if (bad || soft) motivo = soft ? "CAIXA SEM COBERTURA — pessoa a contratar (administrativo)" : semCx ? (sel === 0 ? "SEM CAIXA e SEM VENDEDOR" : "SEM CAIXA (ninguém autorizado no caixa; vendedora não pode ficar)") : "SEM VENDEDOR (só o caixa)";
      return { n, sel: seller, bad, soft, few: n < 3, extra, motivo, quem: quem.join(", ") || "ninguém — loja vazia" }; };
    const faixas = (ts) => { const r = []; ts.forEach((t) => { const l = r[r.length - 1]; if (l && Math.abs(l.e - t) < 1e-9) l.e = t + 0.5; else r.push({ s: t, e: t + 0.5 }); }); return r.map((x) => fh(x.s) + "–" + fh(x.e)).join(" e "); };
    const pend = { A: Array(6).fill(null), K: Array(6).fill(null) }, CTX = {}, SAB = {}, softD = {}; let semNatalFer = true, softN = 0;
    const temFer = datas.some((dt) => noPer("A", dt) || noPer("K", dt)) || ["L1", "L4"].some((S) => Object.keys(B[S].cel).some((id) => B[S].cel[id].includes("FÉRIAS")));
    for (let d = 0; d < 6; d++) {
      const dt = datas[d], igCont = dt >= IGOR_DE; let IG = null; /* Igor (14/12): administrativo que cobre o caixa das duas lojas; folga na segunda e trabalha todo sábado */
      const igLivre = (t) => !!IG && t < IG.fim && !(IG.L <= t && t < IG.L + IG.D);
      if (b1.fechDia[d]) { ["A", "K"].concat(igCont ? ["I"] : []).forEach((id) => (out[id][d] = "FECHADO")); continue; }
      const fim = d === 5 ? (novo ? 17 : 16) : (b1.fechaH[d] > 18 ? 20 : 18), extraH = fim > 18, f24 = (h) => (novo && (h === 18 || (d === 5 && h === 17)) ? fm(h * 60) + ":24" : fm(Math.round(h * 60))); /* 8h24: a loja fecha 18h24 (sábado 17h24); a conferência vai até a última meia hora cheia e os 24 min finais têm todos na loja */ if (extraH) semNatalFer = false;
      const slots = []; for (let t = 8; t < fim; t += 0.5) slots.push(t);
      if (d === 5) { ["A", "K"].forEach((id) => (out[id][d] = "FOLGA"));
        const cobI = {}; if (igCont) { let bs = null; /* sábado: o Igor cobre o almoço das caixas (e o dia todo se uma está de férias); escolhe a hora do próprio almoço (1h) que deixa menos caixa sem cobertura */
          [12, 13, 11].forEach((l, i) => { const m = {}; let cost = i * 0.5; slots.forEach((t) => { const lv = !(l <= t && t < l + 1); let bc = null;
              [null, "L1", "L4"].forEach((SI) => { if (SI && (!lv || pres(B[SI].cel.C[5], t))) return; let c = 0; ["L1", "L4"].forEach((S) => { const tv = S === "L4" && B.L4.cel.V5 && pres(B.L4.cel.V5[5], t), cx = pres(B[S].cel.C[5], t), cob = SI === S ? "I" : (tv ? "V5" : null), r = conf(S, 5, t, cob); c += r.bad ? 1000 : (r.soft ? 40 : 0) + r.extra + (!cx && cob === "V5" ? 1 : 0); }); if (!bc || c < bc.c) bc = { c, SI }; });
              cost += bc.c; if (bc.SI) m[t] = bc.SI; }); if (!bs || cost < bs.cost) bs = { cost, l, m }; });
          Object.assign(cobI, bs.m); out.I[5] = (novo ? "8–17:24h · " : "8–16h · ") + fh(bs.l) + "–" + fh(bs.l + 1) + "h";
          ["L1", "L4"].forEach((S) => { if (parse(B[S].cel.C[5]) || !slots.some((t) => cobI[t] === S)) return; const ts = slots.filter((t) => bs.l <= t && t < bs.l + 1), id = S === "L1" ? "G" : "V5"; if (!B[S].cel[id] || !ts.every((t) => pres(B[S].cel[id][5], t))) return; const k = S === "L1" ? "L1:G" : "V5"; nota[k] = nota[k] || Array(6).fill(""); nota[k][5] = "cobre o caixa " + fh(bs.l) + "–" + fh(bs.l + 1) + " (almoço do Igor" + (S === "L4" ? ", a mais)" : ")"); }); /* sábado de folga da caixa: quem assume no almoço do Igor */
          const runs = []; slots.forEach((t) => { const S = cobI[t]; if (!S) return; const last = runs[runs.length - 1]; if (last && last.S === S && Math.abs(last.e - t) < 1e-9) last.e = t + 0.5; else runs.push({ s: t, e: t + 0.5, S }); });
          nota.I[5] = !runs.length ? "sem caixa para cobrir hoje (trabalho administrativo)" : new Set(runs.map((x) => x.S)).size > 1 ? "cobre o caixa: " + runs.map((x) => x.S + " " + fh(x.s) + "–" + fh(x.e)).join(" e ") : "cobre o caixa da " + runs[0].S + " " + runs.map((x) => fh(x.s) + "–" + fh(x.e)).join(" e "); }
        ["L1", "L4"].forEach((S) => { const bad = [], few = [], mot = {}, soft = []; slots.forEach((t) => { const tv = S === "L4" && B.L4.cel.V5 && pres(B.L4.cel.V5[5], t); const c = conf(S, d, t, cobI[t] === S ? "I" : (tv ? "V5" : null)); if (c.soft) soft.push(t); if (c.bad) { bad.push(t); (mot[c.motivo + " — só " + c.quem] = mot[c.motivo + " — só " + c.quem] || []).push(t); } else if (c.few) few.push(t); }); SAB[S] = bad; const w = bad.length ? bad : null; if (soft.length) info.push(fmDia(dt) + " (sáb), " + faixas(soft) + ": caixa da " + S + " sem ninguém autorizado (Igor ocupado ou de folga)");
          { const b = B[S], cx = b.cel.C[5]; const xc = parse(cx); if (xc && xc.l !== null) { const ts = slots.filter((t) => t >= xc.l && t < xc.le); if (!(ts.length && ts.every((t) => cobI[t] === S))) { // quem fica no caixa durante o almoço da caixa no sábado (Alessandra e Kauan folgam)
              const ordemC = (S === "L1" ? ["G"] : []).filter((id) => b.cel[id] && parse(b.cel[id][5]) && !(S === "L4" && id === "G"));
              const quem = ordemC.find((id) => ts.every((t) => pres(b.cel[id][5], t))); if (quem) { const k = S + ":" + quem; nota[k] = nota[k] || Array(6).fill(""); nota[k][5] = "cobre o caixa " + fh(xc.l) + "–" + fh(xc.le) + " (almoço da caixa)"; } else if (S === "L4" && b.cel.V5 && parse(b.cel.V5[5]) && ts.every((t) => pres(b.cel.V5[5], t))) { nota.V5 = nota.V5 || Array(6).fill(""); nota.V5[5] = "cobre o caixa " + fh(xc.l) + "–" + fh(xc.le) + " (almoço da caixa, a mais)"; } } } }
          if (w) { viol += w.length; Object.keys(mot).forEach((k) => avisos.push(fmDia(dt) + " (sáb), " + faixas(mot[k]) + ": " + k.split(" — ")[0] + " na " + S + " (na loja: " + k.split(" — ")[1].replace("só ", "") + ")")); } if (few.length) { poucos += few.length; info.push(fmDia(dt) + ": menos de 3 pessoas na " + S + " (2 pessoas) às " + few.map(fh).join(", ")); } }); continue; }
      ["A", "K"].forEach((id) => { if (noPer(id, dt)) out[id][d] = "FÉRIAS"; });
      const igS = !parse(b4.cel.C[d]) && parse(b1.cel.C[d]) ? "L4" : "L1"; /* loja do Igor no dia: L4 quando só a Bia está fora; senão L1 */
      const igOn = igCont && d !== 0, igD = extraH || novo ? 2 : (d >= 3 ? 1.5 : 1), igFim = extraH ? 20 : 18; if (igCont && d === 0) out.I[d] = "FOLGA"; /* Igor (15/12): terça e quarta 1h de almoço (dias em que fica no caixa o dia todo; Alessandra e Kauan também fazem 1h); quinta e sexta 1h30; sábado 8h–16h com 1h: 9+9+8h30+8h30+7 = 42h, igual às vendedoras */
      const aOK = !noPer("A", dt), kOK = !noPer("K", dt), tan = parse(b4.cel.V5 && b4.cel.V5[d]) ? "V5" : null;
      // quem cobre o caixa de cada loja (em ordem de prioridade). Normal: Alessandra→L1, Kauan→L4. Kauan fora: Tanaia na L4. Alessandra fora: Kauan na L1 e Tanaia na L4.
      const provs = { L1: aOK ? ["A"] : (kOK ? ["K"] : []), L4: aOK && kOK ? ["K"].concat(tan ? ["V5"] : []) : (tan ? ["V5"] : []) }; /* Tanaia também cobre o almoço da Bia (recebe a mais, Athila 09/12) quando o Kauan está no próprio almoço */
      const bia = b4.cel.C[d] === "FOLGA";
      if (!igOn && (aOK || kOK) && bia && !(b1.cel.C[d] === "FOLGA" || b1.cel.C[d] === "FÉRIAS") && parse(b1.cel.G[d])) { const principal = aOK ? "A" : "K", segundo = aOK && kOK ? "K" : (tan ? "V5" : null); provs.L4 = [principal, ...(segundo ? [segundo] : [])]; provs.L1 = []; } // caixa da L4 de folga: Alessandra (ou Kauan, se ela está de férias) fica no caixa da Miss Beleza o dia todo; o outro/Tanaia cobre o almoço; Tatiane cobre o da Marines
      const P = [...new Set([...provs.L1, ...provs.L4].filter((p) => p === "A" || p === "K"))];
      const curtoS = (S) => !extraH && (B[S].cel.C[d] === "FOLGA" || B[S].cel.C[d] === "FÉRIAS" || B[S].cel.G[d] === "FOLGA");
      const lojaDe = (p) => (provs.L1.includes(p) ? "L1" : "L4"), cxFora = !extraH && (d === LOJAS.L1.cOff || d === LOJAS.L4.cOff) /* terça e quarta, sempre (mesmo na semana em que a caixa folga o sábado) */ /* férias da caixa: o dia de 1h continua sendo só o dia em que ela folgaria (com o Igor há quem cubra o almoço de 2h nos outros dias) */, dBase = extraH || novo ? 2 : (cxFora ? 1 : 2) /* Athila, 14/12: Alessandra e Kauan folgam todo sábado, então almoçam 2h (como a vendedora que folga o sábado) e só 1h no dia em que uma caixa folga (terça, Marines; quarta, Bia): 3×8h + 2×9h = 42h */, DU = { A: dBase, K: dBase }, dur = (p) => DU[p]; /* Natal (8h–20h): almoço de 2h = 10h trabalhadas */
      const starts = (durs) => { const r = []; durs.forEach((du) => { for (let a = 11; a + du <= 15; a += 0.5) r.push([a, du]); }); return r; };
      const montar = (durs) => { const combos = []; if (P.length === 2) { starts(durs).forEach(([a, da]) => starts(durs).forEach(([k, dk]) => { if (a + da <= k || k + dk <= a) combos.push({ L: { [P[0]]: a, [P[1]]: k }, D: { [P[0]]: da, [P[1]]: dk } }); })); }
        else if (P.length === 1) starts(durs).forEach(([a, da]) => combos.push({ L: { [P[0]]: a }, D: { [P[0]]: da } })); else combos.push({ L: {}, D: {} }); return combos; };
      const kXL1 = provs.L1.length > 0 && !provs.L1.includes("K") && provs.L4.includes("K"); /* Kauan também cobre o almoço da Alessandra na L1 quando não está cobrindo a L4 nessa meia hora */
      const cobrir = (S, t, L, used) => { for (const p of (S === "L1" && kXL1 ? [...provs.L1, ...(pres(b1.cel.G[d], t) ? [] : ["K"])] /* se a Tatiane está na loja, é ela quem cobre o almoço da Alessandra; o Kauan fica na L4 */ : (S === "L4" && aOK && provs.L1.includes("A") && !provs.L4.includes("A") ? [...provs.L4, "A"] : (S === "L4" && kOK && provs.L1.includes("K") && !provs.L4.includes("K") ? [...provs.L4, "K"] : provs[S])))) { if (used && used.has(p)) continue; if (p === "V5") { if (pres(b4.cel.V5[d], t)) { used && used.add(p); return "V5"; } } else if (!(L[p] <= t && t < L[p] + dur(p))) { used && used.add(p); return p; } } return null; };
      const custoCb = (t, r) => ["L1", "L4"].reduce((s, S) => { const c = conf(S, d, t, r[S]); return s + (c.bad ? 1000 : (c.soft ? 40 : 0) + c.extra); }, 0);
      const livre = (p, t, L) => (p === "V5" ? pres(b4.cel.V5[d], t) : !(L[p] <= t && t < L[p] + dur(p)));
      const cobT = (t, L) => { const used = new Set(), r = {}; if (igLivre(t) && !pres(B[igS].cel.C[d], t)) r[igS] = "I"; /* 14/12 (Athila): o Igor é o primeiro a cobrir — caixa da L1 na terça, da L4 na quarta e o almoço da Marines nos outros dias; Alessandra (terça) e Kauan (quarta) cobrem o almoço dele */ ["L1", "L4"].forEach((S) => { if (r[S]) return; r[S] = pres(B[S].cel.C[d], t) ? null : cobrir(S, t, L, used); });
        if (igLivre(t) && r.L1 !== "I" && r.L4 !== "I") { const SI = ["L1", "L4"].find((S) => !pres(B[S].cel.C[d], t) && (!r[S] || r[S] === "V5")); if (SI) r[SI] = "I"; } /* Igor entra onde não há Alessandra nem Kauan — antes da Tanaia e da Tatiane */
        let c0 = custoCb(t, r); if (c0 < 40) return r; /* o guloso (L1 primeiro) deixou falha: tenta as outras combinações — ninguém nas duas lojas na mesma meia hora */
        const op = (S) => (pres(B[S].cel.C[d], t) ? [null] : [null, ...[...new Set([...provs.L1, ...provs.L4, ...(aOK ? ["A"] : []), ...(kOK ? ["K"] : [])])].filter((p) => (p !== "V5" || S === "L4") && livre(p, t, L)), ...(igLivre(t) ? ["I"] : [])]); let best = r;
        op("L1").forEach((p1) => op("L4").forEach((p4) => { if (p1 && p1 === p4) return; const x = { L1: p1, L4: p4 }, c = custoCb(t, x); if (c < c0) { c0 = c; best = x; } })); return best; };
      const gx = parse(b1.cel.G[d]), cAus1 = b1.cel.C[d] === "FOLGA" || b1.cel.C[d] === "FÉRIAS";
      const avalia = (L) => { let cost = 0; if (!igOn && gx && gx.l !== null && cAus1 && L.A !== undefined && provs.L1.includes("A") && L.A < gx.le && gx.l < L.A + dur("A")) cost += 500; /* sem o Igor, a Tatiane cobre o almoço da Alessandra: nunca no mesmo horário */ slots.forEach((t) => { const cb = cobT(t, L); ["L1", "L4"].forEach((S) => { const c = conf(S, d, t, cb[S]); cost += c.bad ? 1000 : (c.soft ? 40 : 0) + (c.few ? 1 : 0) + c.extra; }); });
        P.forEach((p) => { const pref = p === "K" ? (aOK ? 11 : 13) : 13; cost += 6 * Math.abs(L[p] - pref) + (L[p] >= 14 ? 30 : 0); /* Athila, 11/12: almoço começando às 14h é ruim — evitar */ }); return cost; };
      let best = null; const roda = (lst) => lst.forEach((cb) => { Object.assign(DU, cb.D); const c = avalia(cb.L) + P.reduce((s, p) => s + (dBase - cb.D[p]) * 6, 0); if (!best || c < best.cost) best = { cost: c, L: cb.L, D: cb.D }; });
      const FXA = { A: 13, K: 11 }, fixoAp = !temFer && !extraH; /* fixos fora de férias e do Natal: Kauan 11h–13h e Alessandra 13h–15h (dia de 1h: Kauan 12h–13h, Alessandra 13h–14h) */
      const busca = () => { best = null; roda(montar([dBase]).filter((cb) => !fixoAp || P.every((p) => cb.L[p] === FXA[p]))); if (fixoAp && (!best || best.cost >= 40)) roda(montar([dBase])); /* o horário fixo deixaria caixa sem cobertura: procura outra hora */ if (!extraH && best.cost >= 40) roda(montar([...new Set([dBase, 1.5, 1])]).filter((cb) => P.some((p) => cb.D[p] < dBase))); /* mês de férias: se ainda sobra caixa sem cobertura, o almoço do administrativo pode ser de 1h (sai mais cedo no fim do dia) */ };
      { const igC = igOn ? (extraH || d === 4 ? [13, 12, 11] : [12, 13, 11]) : [null]; let tudo = null; for (let i = 0; i < igC.length; i++) { IG = igOn ? { L: igC[i], D: igD, fim: igFim } : null; busca(); const c = best.cost + i * 3; if (!tudo || c < tudo.c) tudo = { c, best, ig: IG }; if (best.cost < 3) break; } best = tudo.best; IG = tudo.ig; } /* almoço do Igor: 12h; só muda (13h, 11h) se assim sobra menos caixa sem cobertura */
      Object.assign(DU, best.D); if (IG) DU.I = IG.D; const L = best.L, rec = { cobre: {} };
      // trechos em que cada pessoa do apoio de fato cobre o caixa
      slots.forEach((t) => { const cb = cobT(t, L); ["L1", "L4"].forEach((S) => { const p = cb[S]; if (!p) return; const r = rec.cobre[p] || (rec.cobre[p] = { S, runs: [] }), last = r.runs[r.runs.length - 1]; if (last && last.S === S && Math.abs(last.e - t) < 1e-9) last.e = t + 0.5; else r.runs.push({ s: t, e: t + 0.5, S }); }); });
      const ctx = { dt, slots, L, DU, cobrir: (S, t) => cobT(t, L)[S], fim }; CTX[d] = ctx;
      P.forEach((p) => { const r = rec.cobre[p], ult = r && r.runs.length ? Math.max(...r.runs.map((x) => x.e)) : 0; pend[p][d] = { fim, ult, ctx }; });
      const txt = (p, h) => { const r = rec.cobre[p]; if (!r || !r.runs.length) return "sem caixa para cobrir hoje (trabalho administrativo)"; const alldia = r.runs.reduce((s, x) => s + (x.e - x.s), 0) >= (fim - 8) - (p === "V5" ? 0 : dur(p)) - 0.01;
        const multi = new Set(r.runs.map((y) => y.S)).size > 1;
        return (multi ? "cobre o caixa: " + r.runs.map((x) => x.S + " " + fh(x.s) + "–" + fh(x.e)).join(" e ") : "cobre o caixa da " + r.S + " " + (alldia ? "o dia todo" : r.runs.map((x) => fh(x.s) + "–" + fh(x.e)).join(" e "))) + (h ? " (hora extra)" : ""); };
      P.forEach((p) => (nota[p][d] = txt(p, extraH))); if (IG) { out.I[d] = "8–" + f24(IG.fim) + "h · " + fh(IG.L) + "–" + fh(IG.L + IG.D) + "h"; nota.I[d] = txt("I", extraH); } if (rec.cobre.V5) nota.V5[d] = txt("V5", false);
    }
    // conferência de um dia: o que falta (caixa ou vendedor) e quem está na loja
    const checar = (d) => { const x = CTX[d]; const res = []; let nbad = 0, nfew = 0; if (!x) return { res, nbad, nfew };
      ["L1", "L4"].forEach((S) => { const bad = [], few = [], mot = {}, soft = []; x.slots.forEach((t) => { const c = conf(S, d, t, x.cobrir(S, t)); if (c.soft) soft.push(t); if (c.bad) { bad.push(t); const k = c.motivo + " — só " + c.quem; (mot[k] = mot[k] || []).push(t); } else if (c.few) few.push(t); }); nbad += bad.length; nfew += few.length; res.push({ S, bad, few, mot, soft }); });
      return { res, nbad, nfew }; };
    // 42h: o administrativo encurta o fim do dia (nunca antes de terminar de cobrir o caixa) — semana normal, sem feriado/Natal
    const fer = b1.fechDia.slice(0, 5).some(Boolean);
    ["A", "K"].forEach((p) => { const dias = pend[p].map((x, d) => (x ? d : -1)).filter((d) => d >= 0); if (!dias.length) return;
      if (novo) dias.forEach((d) => { const x = pend[p][d], teto = 8 + x.ctx.DU[p] + 8.4; if (!(x.fim <= 18 && x.fim > teto + 1e-9)) return; if (teto >= x.ult - 1e-9) { x.fim = teto; return; }
        /* fica no caixa até o fim do dia (férias da caixa + folga do Igor): sai no teto de 8h24 e outra pessoa autorizada assume o caixa até fechar */
        const ts = x.ctx.slots.filter((t) => t + 0.5 > teto + 1e-9), Ss = [...new Set(ts.map((t) => ["L1", "L4"].find((S) => x.ctx.cobrir(S, t) === p)).filter(Boolean))]; if (Ss.length !== 1) return; const S = Ss[0], o = p === "A" ? "K" : "A", po = pend[o][d], faixa = "cobre o caixa da " + S + " " + fm(Math.round(teto * 60)) + "–18";
        const oLivre = po && po.fim >= 18 && 18 - 8 - po.ctx.DU[o] <= 8.4 + 1e-9 && ts.every((t) => !(po.ctx.L[o] <= t && t < po.ctx.L[o] + po.ctx.DU[o]) && x.ctx.cobrir("L1", t) !== o && x.ctx.cobrir("L4", t) !== o);
        if (oLivre) { nota[o][d] = /^sem caixa/.test(nota[o][d]) ? faixa : nota[o][d] + " e " + faixa.replace("cobre o caixa da ", ""); po.ult = 18; x.fim = teto; }
        else if (S === "L1" && ts.every((t) => pres(b1.cel.G[d], t))) { nota["L1:G"] = nota["L1:G"] || Array(6).fill(""); nota["L1:G"][d] = (nota["L1:G"][d] ? nota["L1:G"][d] + " e " : "cobre o caixa ") + fm(Math.round(teto * 60)) + "–18"; x.fim = teto; }
        else if (S === "L4" && b4.cel.V5 && ts.every((t) => pres(b4.cel.V5[d], t))) { nota.V5[d] = (nota.V5[d] ? nota.V5[d] + " e " : "cobre o caixa da L4 ") + fm(Math.round(teto * 60)) + "–18"; x.fim = teto; }
        else info.push(fmDia(datas[d]) + ": " + (p === "A" ? "Alessandra" : "Kauan") + " passa de 8h24 no dia (hora extra) — ninguém para assumir o caixa da " + S + " no fim do dia"); }); /* almoço encurtado (mês de férias): sai mais cedo p/ não passar de 8h24 */ const tot = () => Math.round(dias.reduce((s, d) => s + (pend[p][d].fim - 8 - pend[p][d].ctx.DU[p]) * 60, 0)), ls = (d) => pend[p][d].ctx.L[p], du = (d) => pend[p][d].ctx.DU[p], outro = p === "A" ? "K" : "A";
      if (semNatalFer && !fer) for (let g = 0; g < 20 && tot() > LIMITE_MIN; g++) { const ordem = dias.slice().sort((a, b) => ((a + nSem + (p === "K" ? 2 : 0)) % 5) - ((b + nSem + (p === "K" ? 2 : 0)) % 5)); let feito = false;
        for (const d of ordem) { const x = pend[p][d]; if (x.fim - 0.5 >= Math.max(17, x.ult, ls(d) + du(d))) { x.fim -= 0.5; feito = true; break; } } if (!feito) break; }
      // sem dia para encurtar: alonga o almoço em 30 min no dia/lado onde NÃO falta caixa + 1 vendedor
      if (semNatalFer && !fer) for (let g = 0; g < 6 && tot() > LIMITE_MIN; g++) { let melhor = null;
        dias.forEach((d) => { const c = pend[p][d].ctx; [["fim", 0], ["ini", -0.5]].forEach(([tipo, dl]) => { const a0 = c.L[p], d0 = c.DU[p]; const ns = a0 + dl; if (d0 + 0.5 > 2) return; /* almoço nunca passa de 2h (CLT art. 71) */ if (ns < 11 || ns + d0 + 0.5 > 15 || (tipo === "fim" && a0 + d0 + 0.5 > 15)) return;
            const ov = c.L[outro] !== undefined && pend[outro][d] && !(ns + d0 + 0.5 <= c.L[outro] || c.L[outro] + c.DU[outro] <= ns); if (ov) return;
            c.L[p] = ns; c.DU[p] = d0 + 0.5; const sc = checar(d).nbad * 1000 + checar(d).nfew; c.L[p] = a0; c.DU[p] = d0; if (!melhor || sc < melhor.sc) melhor = { sc, d, ns, nd: d0 + 0.5 }; }); });
        if (!melhor) break; const c = pend[p][melhor.d].ctx; c.L[p] = melhor.ns; c.DU[p] = melhor.nd; }
      dias.forEach((d) => { const x = pend[p][d]; out[p][d] = "8–" + (novo && x.fim === 18 ? "18:24" : fm(Math.round(x.fim * 60))) + "h · " + fh(ls(d)) + "–" + fh(ls(d) + du(d)) + "h"; }); });
    const bad = {}; // dia -> loja -> meias-horas sem caixa+1 vendedor (usado no reparo de almoços)
    for (let d = 0; d < 6; d++) { if (!CTX[d]) continue; const r = checar(d); bad[d] = {}; r.res.forEach(({ S, bad: bd, few, mot, soft }) => { bad[d][S] = bd; if (soft && soft.length) { softN += soft.length; softD[d] = (softD[d] || 0) + soft.length; } if (soft && soft.length) info.push(fmDia(CTX[d].dt) + ", " + faixas(soft) + ": caixa da " + S + " sem ninguém autorizado (Igor ocupado ou de folga)"); viol += bd.length; poucos += few.length;
        Object.keys(mot).forEach((k) => avisos.push(fmDia(CTX[d].dt) + ", " + faixas(mot[k]) + ": " + k.split(" — ")[0] + " na " + S + " (na loja: " + k.split(" — ")[1].replace("só ", "") + ")")); if (few.length) info.push(fmDia(CTX[d].dt) + ": menos de 3 pessoas na " + S + " (2 pessoas) às " + few.map(fh).join(", ")); }); }
    if (SAB.L1 || SAB.L4) bad[5] = { L1: SAB.L1 || [], L4: SAB.L4 || [] };
    return { out, nota, avisos, info, viol, poucos, bad, soft: softN, softD };
  }
  const hh = (h) => (Number.isInteger(h) ? h : Math.floor(h) + ":30");
  const fmDia = (iso) => { const [y, m, dd] = iso.split("-"); return dd + "/" + m; };
  // Reparo (Athila, 09/12): se ainda falta caixa + 1 vendedor, mexe no almoço de quem não é fixo (Marines e Tanaia ficam): desloca a hora ou encurta 30–60 min
  // (e sai o mesmo tempo mais cedo no fim do dia, p/ manter as horas da semana). Só aceita se melhorar; nunca sai de 11h–15h.
  function reparar(isoSeg, b1, b4) {
    let ap = alocarApoio(isoSeg, b1, b4);
    const B = { L1: b1, L4: b4 }, fixos = (S) => (S === "L1" ? ["C"] : ["V5"]), pontos = (a) => a.viol * 1000 + (a.soft || 0) * 20 + a.poucos * 0.2;
    // Semana com férias (alguém da loja ou do apoio): o motor PODE deslocar a hora do almoço de alguém só naquele dia, p/ nunca faltar caixa nem vendedor. Fora de férias só encurta (hora de sair nunca muda).
    const natal = b1.fechaH.some((h) => h > 18), temFerias = natal || b1.datas.some((dt) => noPer("A", dt) || noPer("K", dt)) || ["L1", "L4"].some((S) => Object.keys(B[S].cel).some((id) => B[S].cel[id].includes("FÉRIAS")));
    const falta = (a) => a.viol > 0 || (temFerias && a.soft > 0); if (!falta(ap)) return ap;
    const cands = (d) => { const lst = []; ["L1", "L4"].forEach((S) => { const b = B[S]; Object.keys(b.cel).forEach((id) => { if (id === "A" || id === "K" || (S === "L4" && id === "G")) return; const fixo = fixos(S).includes(id); if (fixo && !temFerias) return; const x = parse(b.cel[id][d]); if (!x || x.l === null) return; const longo = x.e > (isoSeg >= R824 ? 1104 : 1080); if (longo && !(natal && S === "L1" && id === "G")) return;
        const len = x.le - x.l, orig = b.cel[id][d], pen = (fixo ? 30 : 0) + (S === "L1" && id === "V0" ? 10 : 0);
        for (let nl = len; nl >= (longo ? len : Math.max(1, len - 1)); nl -= 0.5) for (let ns = (temFerias ? 11 : x.l); ns + nl <= 15 && (ns < 14 || ns === x.l) /* nunca desloca um almoço para as 14h (Athila, 11/12) */ && (temFerias || ns === x.l); ns += 0.5) { if (ns === x.l && nl === len) continue; const cut = len - nl, fimNovo = x.e / 60 - cut; if (cut > 0 && fimNovo < 17) continue;
          b.cel[id][d] = cl(x.s, Math.round(fimNovo * 60), Math.round(ns * 60), Math.round(nl * 60)); const t = alocarApoio(isoSeg, b1, b4); const nv = b.cel[id][d]; b.cel[id][d] = orig; lst.push({ S, id, d, novo: nv, p: pontos(t), sc: pontos(t) + cut * 10 + Math.abs(ns - x.l) * 2 + pen }); } }); }); return lst; };
    const pulados = new Set();
    for (let it = 0; it < 30 && falta(ap); it++) {
      const dias = Object.keys(ap.bad).map(Number).filter((d) => !pulados.has(d) && (["L1", "L4"].some((S) => ap.bad[d][S].length) || (temFerias && ap.softD[d]))); if (!dias.length) break; const d = dias[0], cur = pontos(ap);
      const lst = cands(d).sort((a, b) => a.sc - b.sc), bom = lst.find((c) => c.p < cur - 0.5);
      if (bom) { B[bom.S].cel[bom.id][bom.d] = bom.novo; ap = alocarApoio(isoSeg, b1, b4); continue; }
      if (!["L1", "L4"].some((S) => ap.bad[d][S].length)) { pulados.add(d); continue; } /* só falta "pessoa a contratar": tenta 1 ajuste por vez; pares e trios ficam para falha de verdade */
      // nenhum ajuste isolado resolve: tenta pares (encurta um e depois outro)
      let par = null; lst.sort((a, b) => a.p - b.p).slice(0, 8).forEach((c1) => { if (par) return; const orig = B[c1.S].cel[c1.id][c1.d]; B[c1.S].cel[c1.id][c1.d] = c1.novo; const l2 = cands(d).filter((c) => c.p < cur - 0.5).sort((a, b) => a.sc - b.sc); if (l2.length) par = { c1, c2: l2[0] }; B[c1.S].cel[c1.id][c1.d] = orig; });
      if (!par && temFerias) { /* mês de férias: 3 ajustes seguidos */
        const tri = []; lst.sort((a, b) => a.p - b.p).slice(0, 5).forEach((c1) => { if (tri.length) return; const o1 = B[c1.S].cel[c1.id][c1.d]; B[c1.S].cel[c1.id][c1.d] = c1.novo;
          cands(d).sort((a, b) => a.p - b.p).slice(0, 4).forEach((c2) => { if (tri.length) return; const o2 = B[c2.S].cel[c2.id][c2.d]; B[c2.S].cel[c2.id][c2.d] = c2.novo; const l3 = cands(d).filter((c) => c.p < cur - 0.5).sort((a, b) => a.sc - b.sc); if (l3.length) tri.push({ c1, c2, c3: l3[0] }); B[c2.S].cel[c2.id][c2.d] = o2; }); B[c1.S].cel[c1.id][c1.d] = o1; });
        if (tri.length) { const t = tri[0]; [t.c1, t.c2, t.c3].forEach((c) => (B[c.S].cel[c.id][c.d] = c.novo)); ap = alocarApoio(isoSeg, b1, b4); continue; } }
      if (!par) { pulados.add(d); continue; }
      B[par.c1.S].cel[par.c1.id][par.c1.d] = par.c1.novo; B[par.c2.S].cel[par.c2.id][par.c2.d] = par.c2.novo; ap = alocarApoio(isoSeg, b1, b4);
    }
    return ap;
  }
  /* L3, L5, L6: sem apoio. A gerente cobre o caixa (almoço/folga do caixa); vendedora não fica no caixa. Confere cada meia hora: loja com 2+ pessoas, 1+ vendedora e caixa coberto. */
  function outrasLojas(loja, base) { let limD = 1e9; /* fim do dia em minutos: a última meia hora de uma loja que fecha 18h24 vale até 18h24 */
    base.avisos = []; base.info = []; base.viol = 0; base.poucos = 0; if (LOJAS[loja].apoio) { base.cel.X = Array(6).fill(null); base.semV = [...(base.semV || []), "X"]; } if (base.tipo === "antes") return base;
    const cfg = cfgDe(loja, base.datas[0]), pres = (c, t) => { const x = parse(c); return !!x && x.s <= t * 60 && x.e >= Math.min((t + 0.5) * 60, limD) && !(x.l !== null && x.l < t + 0.5 && t < x.le); }, ids = ordemBase(cfg);
    const nome = (id) => (pessoasBase(cfg).find((q) => q[0] === id) || [0, id])[1].split(" ")[0];
    // Santarém (09/12 noite): o Alexandre (administrativo) cobre o caixa o dia todo na folga do caixa (Diego ter, Davi qui) e o almoço do caixa no dia de folga da gerente (Karina seg, Rose qua)
    const xCel = (d) => { if (!cfg.apoio || base.fechDia[d] || (X_FORA[base.datas[d]] || {})[loja]) return null; const c = base.cel.C[d], g = base.cel.G[d]; if (c === "FOLGA") return d === 5 ? (cfg.max8 ? "8–17:24h · 12–13h" : "8–16h · 12–13h") : cfg.max8 && base.fechaH[d] < 20 ? (cfg.fecha18 ? "8–18h · 13–15h" : "8–18:24h · 13–15h") : cfg.max8 ? "8–18:24h · 13–15h" : "8–18:30h · 13–15h"; if (d === 5) return null; const x = parse(c); if (cfg.max8 && base.fechaH[d] >= 20 && g === "FOLGA" && x) return "10:36–20h · 14–15h"; /* Natal, folga da gerente: o Alexandre entra 10h36, cobre o almoço do caixa e fica no caixa das 17h24 às 20h */ if (g === "FOLGA" && x && x.l !== null) return fh(x.l) + "–" + fh(x.le) + "h"; return null; };
    const meia = (d, t) => { limD = Math.round((base.fechaH[d] || 18) * 60); const q = ids.filter((id) => pres(base.cel[id][d], t)), xp = !q.includes("C") && pres(xCel(d), t), cx = q.includes("C") || xp, g = q.includes("G"), nv = q.filter((id) => /^V/.test(id)).length;
      let seller = nv + (cx && g ? 1 : 0), cover = null;
      let semTreino = false, semCx = false; if (!cx && !g) { if (!cfg.caixaV) { seller = nv; semCx = true; } /* L3 (Athila, 10/12): só a Ana Mira e a Irislene ficam no caixa; nessa hora o caixa fica sem ninguém autorizado (aviso, não falha) */ else if (q.includes(cfg.caixaV)) { seller = nv - 1; cover = cfg.caixaV; } else { seller = 0; semTreino = nv > 0; } } else if (!cx && g) seller = nv; /* sem gerente nem caixa: só a vendedora TREINADA (cfg.caixaV, recebe a mais) assume o caixa — e precisa sobrar outra vendedora vendendo */
      const bad = q.length + (xp ? 1 : 0) < 2 || seller < 1; return { q, bad, cover, semCx: semCx && !bad, motivo: bad ? (semTreino ? "SEM CAIXA (a vendedora treinada não está na loja)" : (cx || g || cover) ? "SEM CAIXA + 1 VENDEDOR" : "SEM CAIXA (só vendedora na loja)") : "" }; };
    const fim = (d) => base.fechaH[d] || 18, ab = cfg.abreNovo ? 9 : 8;
    const ruins = (d) => { let n = 0; for (let t = ab; t < fim(d); t += 0.5) { const m = meia(d, t); if (m.bad) n += 100; else if (m.cover || m.semCx) n++; } return n; }; /* sair mais cedo nunca pode deixar a loja sem gerente e sem caixa (não aumenta o tempo da vendedora no caixa) */
    // teto de 42h: a loja pequena tem almoço de 1h, então quem passa de 42h sai mais cedo (nunca antes das 17h) em dia em que a loja continua coberta
    if (!cfg.max8 && !cfg.sem42 && !base.fechaH.slice(0, 5).some((h) => h >= 20)) ids.forEach((id) => { const vals = base.cel[id]; if (vals.some((c) => c === "FÉRIAS")) return; const res = { cel: { [id]: vals }, tipo: base.tipo };
      for (let g = 0; g < 12 && minutos(res, id) > LIMITE_MIN; g++) { let feito = false;
        for (const d of [0, 1, 2, 3, 4, 5].sort((x, y) => ((x * 7 + id.length) % 6) - ((y * 7 + id.length) % 6))) { const x = parse(vals[d]); if (!x || x.e <= 990) continue; const orig = vals[d], antes = ruins(d); vals[d] = cl(x.s, x.e - 30, x.l !== null ? x.l * 60 : 0, x.l !== null ? (x.le - x.l) * 60 : 0); if (ruins(d) > antes) vals[d] = orig; else { feito = true; break; } }
        if (!feito) break; } });
    // Natal (loja até 20h): escolhe a hora do almoço de 2h de quem faz 8–20h (11, 12 ou 13h) e do almoço de 1h das vendedoras (quem entra às 10h só a partir das 13h) para a loja nunca ficar descoberta
    // Dia útil comum (09/12): parte da hora-padrão de cada pessoa e só desloca (de 30 em 30 min, dentro de 11h–15h; gerente até 15:30 no dia de 1h30) se a loja ficaria descoberta
    for (let d = 0; d < 5; d++) { if (base.fechDia[d]) continue; const nat = base.fechaH[d] >= 20, rg = (a, b) => { const r = []; for (let h = a; h <= b + 1e-9; h += 0.5) r.push(h); return r; };
      if (cfg.max8 && !nat) { /* Santarém (11/12, termo do sindicato): no máximo 8h por dia. Escolhe entrada, saída e almoço (1h ou 2h, entre 11h e 15h, nunca começando às 14h) de cada um p/ a loja ficar coberta. Só passa de 8h (hora extra, avisada) se não houver outro jeito */
        const F = fim(d), nS = Math.ceil((F - ab) * 2 - 1e-9), W = ids.filter((id) => parse(base.cel[id][d])), xs = xCel(d), xFull = xs && /·/.test(xs), xLunch = !!xs && !xFull;
        limD = Math.round(F * 60); const xp = []; for (let k = 0; k < nS; k++) xp.push(xFull && pres(xs, ab + k / 2));
        const mk = (id, x0, s, e, h, du, ext) => { const p = []; let lu = []; for (let k = 0; k < nS; k++) { const t = ab + k / 2; lu.push(t >= h && t < h + du / 60); p.push(s <= t && e >= Math.min(t + 0.5, F) - 1e-9 && !(t >= h && t < h + du / 60)); }
          const base0 = x0.l !== null ? x0.l : 12, c = Math.abs(h - base0) * 10 + (h % 1 ? 8 : 0) + ext * 2000 + (du === 60 && (id === "C") !== (s > ab) ? 6 : 0) /* no dia de 3 pessoas: o caixa entra às 9h e a vendedora sai às 17h24 */ + (du === 60 ? 500 : 0) /* almoço de 1h só se não houver outro jeito de cobrir a loja */; return { s, e, h, du, p, lu, c, str: cl(Math.round(s * 60), Math.round(e * 60), h * 60, du) }; };
        const T8 = 8.4, /* 14/12 (Athila): em Santarém ninguém passa de 8h24 no dia, nem no sábado — fica o minuto quebrado */ opc = (id, ext) => { const x0 = parse(base.cel[id][d]), o = []; (ext || id === "G" ? [120] : [120, 60]).forEach((du) => { /* gerente (Rose, Karina) sempre abre e fecha a loja: 8h–18h24 com 2h de almoço (Athila, 14/12) */ const tot = T8 + du / 60, ss = ext ? [ab] : [ab, Math.round((F - tot) * 60) / 60]; ss.filter((v, i) => ss.indexOf(v) === i && v >= ab).forEach((s) => { const e = ext ? F : Math.round((s + tot) * 60) / 60; for (let h = 11; h <= 13; h += 0.5) { if (h + du / 60 > 15 || h - s > 6 || e - (h + du / 60) > 6) continue; o.push(mk(id, x0, s, e, h, du, e - s - du / 60 > T8 + 0.01 ? 1 : 0)); } }); }); return o; };
        const busca = (maxExt) => { const O = W.map((id) => { let o = opc(id, 0); for (let x = 1; x <= maxExt; x++) o = o.concat(opc(id, x)); return o; }), iC = W.indexOf("C"), iG = W.indexOf("G"), iT = cfg.caixaV ? W.indexOf(cfg.caixaV) : -1, isV = W.map((id) => /^V/.test(id)), pick = []; let best = null;
          const aval = (custo) => { let r = custo; for (let k = 0; k < nS; k++) { let n = 0, nv = 0; for (let i = 0; i < W.length; i++) if (pick[i].p[k]) { n++; if (isV[i]) nv++; }
              const c = iC >= 0 && pick[iC].p[k], g = iG >= 0 && pick[iG].p[k], x = !c && (xp[k] || (xLunch && iC >= 0 && pick[iC].lu[k])), cx = c || x; let seller = nv + (cx && g ? 1 : 0), cover = false;
              if (!cx && !g) { if (iT >= 0 && pick[iT].p[k]) { seller = nv - 1; cover = true; } else seller = 0; } else if (!cx && g) seller = nv;
              if (n + (x ? 1 : 0) < 2 || seller < 1) r += 100000; else { if (cover) r += 300; if (n + (x ? 1 : 0) < 3) r += 20; } if (best && r >= best.r) return; }
            if (!best || r < best.r) best = { r, v: pick.map((o) => o.str) }; };
          const rec = (i, custo) => { if (best && custo >= best.r) return; if (i === W.length) return aval(custo); for (const o of O[i]) { pick[i] = o; rec(i + 1, custo + o.c); } }; rec(0, 0); return best; };
        let b = busca(0); if (b && b.r >= 100000) { const b2 = busca(1); if (b2 && b2.r < b.r) b = b2; }
        if (b) W.forEach((id, i) => { base.cel[id][d] = b.v[i]; const x = parse(b.v[i]), min = (x.e - x.s) - (x.l !== null ? (x.le - x.l) * 60 : 0); if (min > 504) base.info.push(fmDia(base.datas[d]) + ": " + nome(id) + " faz " + fh(min / 60) + "h na " + loja + " (" + (min - 504) + " min acima de 8h24 = hora extra) — sem isso a loja abriria ou fecharia com uma pessoa só"); });
        continue; }
      if ((cfg.max8 || cfg.natal8) && nat) ids.forEach((id) => { const x = parse(base.cel[id][d]); if (!x || id === "G" || (id === "C" && x.e >= 1200)) return; /* gerente de folga: o caixa abre e fecha no lugar dela */ const l = x.l !== null ? x.l : 12; base.cel[id][d] = /^V/.test(id) && x.s >= 600 ? cl(636, 1200, 13 * 60, 60) : cl(480, 1044, Math.min(l, 13) * 60, 60); }); /* 14/12 (Athila): Natal em Santarém sem hora extra — caixa e quem abre 8h–17h24; quem fecha 10h36–20h; 1h de almoço = 8h24. Só a gerente faz 8h–20h */
      const mov = ids.map((id) => { const x = parse(base.cel[id][d]); if (!x || x.l === null) return null; const du = (x.le - x.l) * 60;
        if (!nat) return { id, x, du, ops: rg(11, Math.min(13, 15 - du / 60)).filter((h) => h * 60 - x.s <= 360 && x.e - (h * 60 + du) <= 390) }; /* nunca mais de 6h seguidas: almoço de 1h às 11h = sai às 18h (fimDe) */
        if (du === 120) return { id, x, du, ops: [11, 12, 13] }; if (/^V/.test(id)) return { id, x, du, ops: x.s >= 600 ? rg(13, 14) : rg(11, 13) }; if ((cfg.max8 || cfg.natal8) && id === "C") return { id, x, du, ops: rg(11, 13) }; /* quem entra às 10h almoça das 13h em diante (14h só aqui: é o meio do turno dela); quem entra às 8h nunca às 14h */ return null; }).filter(Boolean); const fimDe = (m, h) => (nat ? m.x.e : Math.min(m.x.e, h * 60 + m.du + 360));
      let best = null; const rec = (k, custo) => { if (k === mov.length) { const r = ruins(d) * 10 + custo; if (!best || r < best.r) best = { r, v: mov.map((m) => base.cel[m.id][d]) }; return; } const m = mov[k]; m.ops.forEach((h) => { base.cel[m.id][d] = cl(m.x.s, fimDe(m, h), h * 60, m.du); rec(k + 1, custo + Math.abs(h - m.x.l) * (m.x.l === 11 && m.du === 60 ? 4 : 1)); }); };
      if (mov.length) { rec(0, 0); mov.forEach((m, k) => (base.cel[m.id][d] = best.v[k])); } }
    if (cfg.max8 && !base.fechDia[5]) { /* sábado até 17h30 (Athila, 11/12): uma dupla abre (8h–17h24) e a outra fecha (8h06–17h30), trocando a cada sábado; com menos de 4 na loja todos ficam 8h–17h30 */ const W5 = ids.filter((id) => parse(base.cel[id][5])), par = Math.round(Date.parse(base.datas[0]) / 6048e5) % 2 === 0, fecha5 = par ? ["C", "V0"] : ["G", "V1"];
      W5.forEach((id) => { const x = parse(base.cel[id][5]), l = x.l !== null ? x.l * 60 : 0, du = x.l !== null ? (x.le - x.l) * 60 : 0; base.cel[id][5] = cl(480, 1044, l, du); /* sábado: todos 8h–17h24 com 1h de almoço */ }); }
    if (cfg.max8) ids.forEach((id) => { const vals = base.cel[id], x = parse(vals[5]), sobra = minutos({ cel: { [id]: vals }, tipo: base.tipo }, id) - LIMITE_MIN; if (x && sobra > 0 && sobra <= 60 && !base.fechaH.slice(0, 5).some((h) => h >= 20)) vals[5] = cl(x.s > 480 ? x.s + sobra : x.s, x.s > 480 ? x.e : x.e - sobra, x.l !== null ? x.l * 60 : 0, x.l !== null ? (x.le - x.l) * 60 : 0); }); /* quem fez 8h30 num dia sai 6 min antes no sábado: semana fecha em 42h */
    if (cfg.apoio) for (let d = 0; d < 6; d++) { const c = xCel(d); base.cel.X[d] = base.fechDia[d] ? (d < 5 ? "FECHADO" : null) : c; if (c) { base.notas = base.notas || {}; (base.notas.X = base.notas.X || Array(6).fill(""))[d] = /^10:36/.test(c) ? "cobre o almoço do caixa e fica no caixa das 17h24 às 20h (folga da gerente)" : /·/.test(c) ? "cobre o caixa o dia todo (folga do caixa)" : "cobre o almoço do caixa (folga da gerente)"; } }
    for (let d = 0; d < 6; d++) { if (base.fechDia[d]) continue; const mot = {}, cob = [], sfc = [];
      for (let t = ab; t < fim(d); t += 0.5) { const m = meia(d, t); if (m.cover) cob.push(t); if (m.semCx) sfc.push(t); if (m.bad) { const kk = m.motivo + " — só " + (m.q.map(nome).join(", ") || "ninguém"); (mot[kk] = mot[kk] || []).push(t); } }
      const fx = (ts) => { const r = []; ts.forEach((t) => { const l = r[r.length - 1]; if (l && Math.abs(l.e - t) < 1e-9) l.e = t + 0.5; else r.push({ s: t, e: t + 0.5 }); }); return r.map((x) => fh(x.s) + "–" + fh(x.e)).join(" e "); };
      if (sfc.length) base.info.push(fmDia(base.datas[d]) + (d === 5 ? " (sáb)" : "") + ", " + fx(sfc) + ": caixa da " + loja + " sem ninguém autorizado (gerente e caixa fora ao mesmo tempo)");
      if (cob.length) { base.info.push(fmDia(base.datas[d]) + (d === 5 ? " (sáb)" : "") + ", " + fx(cob) + ": " + nome(cfg.caixaV) + " (vendedora treinada) cobre o caixa da " + loja + " — sem gerente nem caixa na loja"); base.notas = base.notas || {}; (base.notas[cfg.caixaV] = base.notas[cfg.caixaV] || Array(6).fill(""))[d] = "cobre o caixa " + fx(cob) + " (recebe a mais)"; }
      Object.keys(mot).forEach((k) => { base.viol += mot[k].length; base.avisos.push(fmDia(base.datas[d]) + (d === 5 ? " (sáb)" : "") + ", " + fx(mot[k]) + ": " + k.split(" — ")[0] + " na " + loja + " (na loja: " + k.split(" — ")[1].replace("só ", "") + ")"); }); }
    return base; }
  function semana(loja, isoSeg, opts) {
    opts = opts || {}; const SB = (l) => (V2[l] ? semanaV2 : semanaBase)(l, isoSeg, opts), base = SB(loja);
    if (loja !== "L1" && loja !== "L4") return outrasLojas(loja, base);
    const cfg = LOJAS[loja], extra = (cfg.apoio || []).map((p) => p[0]);
    if (base.tipo === "antes") { extra.forEach((id) => (base.cel[id] = Array(6).fill("regime atual"))); return base; }
    const outra = (V2[loja === "L1" ? "L4" : "L1"] ? semanaV2 : semanaBase)(loja === "L1" ? "L4" : "L1", isoSeg, { fechados: opts.fechados }), b1 = loja === "L1" ? base : outra, b4 = loja === "L1" ? outra : base;
    const ap = reparar(isoSeg, b1, b4), cel = Object.assign({}, base.cel), notas = {}; Object.keys(ap.nota).forEach((k) => { if (k.indexOf(loja + ":") === 0) notas[k.slice(3)] = ap.nota[k]; });
    if (loja === "L1") { cel.A = ap.out.A; cel.K = ap.out.K; cel.I = ap.out.I; notas.A = ap.nota.A; notas.K = ap.nota.K; notas.I = ap.nota.I; }
    else { cel.G = cel.G.map((c, d) => (c === "FÉRIAS" || c === "FECHADO" || c === "regime atual" ? c : d === 5 ? c : ap.out.A[d] || c)); cel.K = ap.out.K; cel.I = ap.out.I; notas.G = ap.nota.A; notas.K = ap.nota.K; notas.I = ap.nota.I; notas.V5 = ap.nota.V5; }
    const ocultar = loja === "L1" ? (ap.nota.K.some((n) => /L1/.test(n)) ? [] : ["K"]) : (ap.nota.A.some((n) => /L4/.test(n)) ? [] : ["G"]); /* 14/12 (Athila): o Kauan só aparece na folha da Casa da Beleza na semana em que cobre caixa lá; a Alessandra só aparece na da Miss Beleza quando cobre lá */
    return Object.assign({}, base, { ocultar, cel, notas, avisos: ap.avisos, info: ap.info, viol: ap.viol, poucos: ap.poucos, semV: [...(base.semV || []), ...extra] });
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
  function minutos(res, id) { return res.cel[id].reduce((t, c) => { if (c === "regime atual") return res.tipo === "trans" ? t + 480 : t; const x = parse(c); if (!x) return t; return t + (x.e - x.s) - (x.l !== null ? Math.round((x.le - x.l) * 60) : 0); }, 0); }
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
