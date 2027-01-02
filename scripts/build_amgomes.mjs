#!/usr/bin/env node
/**
 * build_amgomes.mjs — renderiza TODOS os blocos de dados do dashboard_amgomes.html
 * de forma 100% determinística, a partir dos JSONs coletados. SEM LLM.
 *
 * Uso: node build_amgomes.mjs <lojas_out.json> <vend_out.json>
 *   (fatMensal/YoY é atualizado separadamente por atualiza_fatmensal.mjs, ANTES deste build)
 *
 * Regenera, no dashboard_amgomes.html:
 *   - timestamp real (#lastUpdate), badge de data, título da Seção 1
 *   - 4 KPI cards (valor, %meta do período, badge, ordenados por ranking)
 *   - arrays faturado / maiAcum / metas
 *   - rótulos e ordem dos gráficos por loja (makeStoreChart)
 *   - bloco `vendedores` (preservando m12 já existente por nome)
 *
 * Escrita única (read → transforma tudo em memória → write). Idempotente.
 */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const HTML = join(__dirname, "..", "dashboard_amgomes.html");

// ── Config (editável) ──
// Metas mensais: LIDAS da premiação (fonte da verdade) por mês corrente; este é só o FALLBACK
// caso a leitura falhe (mantido nos valores correntes p/ nunca ranquear com meta errada).
const META_MENSAL_FALLBACK = { L1: 160000, L3: 90000, L4: 160000, L5: 90000, L6: 90000 };  // L6 = MissBeleza Express (emp 12, inaugurada 16/11/2026): metas por mês em META_L6_POR_MES (definidas pelo Athila 13/11/2026)
const META_L6_POR_MES = { '2026-11': 90000, '2026-12': 200000 };
const PREMIACAO_HTML = join(__dirname, "..", "dashboard_premiacao.html");
// Lê meta_mensal por loja do bloco 'AAAA-MM' do DADOS da premiação. Robusto: meta_mensal é o
// PRIMEIRO campo de cada bloco de loja, então o regex não cruza pra outra loja. null se não achar.
function lerMetasPremiacao(aaaa, mmStr) {
  try {
    const src = fs.readFileSync(PREMIACAO_HTML, "utf8");
    const chave = `'${aaaa}-${mmStr}'`;                 // ex '2026-09'
    const iMes = src.indexOf(chave + ":");
    if (iMes < 0) return null;
    const resto = src.slice(iMes + chave.length);
    const mProx = resto.slice(1).match(/'\d{4}-\d{2}'\s*:/);   // próxima chave de mês limita o bloco
    const bloco = mProx ? resto.slice(0, mProx.index + 1) : resto;
    const out = {};
    for (const L of ["L1", "L3", "L4", "L5", "L6"]) {
      const m = bloco.match(new RegExp(`${L}\\s*:\\s*\\{\\s*meta_mensal\\s*:\\s*(\\d+)`));
      if (m) out[L] = parseInt(m[1], 10);
    }
    return Object.keys(out).length ? out : null;
  } catch { return null; }
}
const LOJA = {
  L1: { emp: "1",  nome: "Casa Beleza Altamira",  cor: "#d97706", chart: "chart_L1", chartTitle: "Casa ATM",      vendTitle: "Casa Altamira" },
  L3: { emp: "3",  nome: "MissBeleza Itaituba",  cor: "#0891b2", chart: "chart_L3", chartTitle: "MissBeleza Itaituba", vendTitle: "MissBeleza Itaituba" },
  L4: { emp: "4",  nome: "MissBeleza Altamira",   cor: "#dc2626", chart: "chart_L4", chartTitle: "MB Altamira",   vendTitle: "MB Altamira" },
  L5: { emp: "10", nome: "MissBeleza Santarém",   cor: "#6366f1", chart: "chart_L5", chartTitle: "MB Santarém",   vendTitle: "MB Santarém" },
  L6: { emp: "12", nome: "MissBeleza Express",    cor: "#0d9488", chart: "chart_L6", chartTitle: "MB Express",    vendTitle: "MB Express" },
};
const ORDEM_ARR = ["L5", "L4", "L1", "L3", "L6"];   // ordem dos arrays faturado/maiAcum/metas e idx do chart
const IDX = { L5: 0, L4: 1, L1: 2, L3: 3, L6: 4 };
const PESO_DIA = { 0: 0, 1: 19, 2: 16, 3: 15, 4: 16, 5: 16, 6: 18 }; // getDay() → peso (Dom=0)
const MES_ABBR = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
const MEDALHA = ["🥇", "🥈", "🥉", "4º", "5º"];

const log = (...a) => console.error("[build]", ...a);
const die = (m) => { log("ERRO:", m); process.exit(1); };

const intBR = s => Math.round(parseFloat(String(s).replace(/\./g, "").replace(",", ".")) || 0);
const floatBR = s => parseFloat(String(s).replace(/\./g, "").replace(",", ".")) || 0;
const fmtMil = n => n.toLocaleString("pt-BR");
const fmtPct = p => p.toFixed(1).replace(".", ",") + "%";
const primeiroNome = full => {
  const w = full.replace(/\s*\(\d+\)\s*$/, "").trim().split(/\s+/)[0].replace(/\uFFFD/g, "");
  return w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w;
};

// ── Ler entradas ──
const arqLojas = process.argv[2] || "/tmp/lojas_out.json";
const arqVend = process.argv[3] || "/tmp/vend_out.json";
const lojasData = JSON.parse(fs.readFileSync(arqLojas, "utf8"));
// vend_out pode vir vazio/{} quando o coletor REST não pôde autenticar (ERP migrou auth 30/07/2026).
// Nesse caso NÃO regeneramos a aba Vendedores — preservamos o bloco anterior do HTML (em vez de estourar no JSON.parse).
let vendData = {};
try {
  const _v = JSON.parse(fs.readFileSync(arqVend, "utf8"));
  if (_v && typeof _v === "object") vendData = _v;
} catch { /* vend_out ausente/inválido → vendData {} → preserva bloco anterior */ }
const vendVazio = !["L1", "L3", "L4", "L5", "L6"].some(L => Array.isArray(vendData[L]) && vendData[L].length);
let html = fs.readFileSync(HTML, "utf8");

// ── Data/hora atuais ──
const agora = new Date();
const dd = String(agora.getDate()).padStart(2, "0");
const mm = String(agora.getMonth() + 1).padStart(2, "0");
const aaaa = agora.getFullYear();
const hh = String(agora.getHours()).padStart(2, "0");
const mi = String(agora.getMinutes()).padStart(2, "0");
const mesIdx = agora.getMonth();           // 0-based
const mesLabel = MES_ABBR[mesIdx];
const mesAntLabel = MES_ABBR[(mesIdx + 11) % 12];
const diaHoje = agora.getDate();

// ── Metas mensais do mês corrente, LIDAS da premiação (alinha o ranking com o dashboard de premiação) ──
const metasPrem = lerMetasPremiacao(aaaa, mm);
const META_MENSAL = { ...META_MENSAL_FALLBACK, ...(metasPrem || {}) };
if (!(metasPrem && metasPrem.L6)) META_MENSAL.L6 = META_L6_POR_MES[`${aaaa}-${mm}`] ?? META_MENSAL_FALLBACK.L6;  // premiação ainda não tem a L6
if (metasPrem && Object.keys(metasPrem).length === 5)
  log(`metas mensais lidas da premiação (${aaaa}-${mm}): ` + ["L1", "L3", "L4", "L5", "L6"].map(k => `${k} ${(META_MENSAL[k] / 1000)}k`).join(" · "));
else
  log(`⚠️ metas da premiação incompletas/não lidas p/ ${aaaa}-${mm} — usando ${metasPrem ? "parcial+fallback" : "fallback"}: ` + JSON.stringify(META_MENSAL));

// fração decorrida do mês (por pesos de dia útil) → meta do período
const diasNoMes = new Date(aaaa, mesIdx + 1, 0).getDate();
let pesoElapsed = 0, pesoTotal = 0;
for (let d = 1; d <= diasNoMes; d++) {
  const w = PESO_DIA[new Date(aaaa, mesIdx, d).getDay()];
  pesoTotal += w;
  if (d <= diaHoje) pesoElapsed += w;
}
const fracMes = pesoTotal > 0 ? pesoElapsed / pesoTotal : 1;
log(`período: 01..${dd}/${mm}/${aaaa} · fração do mês = ${(fracMes * 100).toFixed(1)}%`);

// ── Extrair métricas por loja ──
const M = {};
for (const [k, info] of Object.entries(LOJA)) {
  const cells = lojasData?.[info.emp]?.cells;
  // L6 (Express, emp 12): o relatório do ERP só lista a loja depois da 1ª venda → ausente = zero (não é erro).
  if (!cells && k !== "L6") die(`empresa ${info.emp} (${k}) ausente em ${arqLojas}`);
  const vliq = cells ? intBR(cells[5]) : 0;
  const qtd = cells ? intBR(cells[1]) : 0;
  const margem = cells ? floatBR(cells[8]) : 0;
  const metaMensal = META_MENSAL[k];
  const metaPeriodo = Math.round(metaMensal * fracMes);
  const pct = metaPeriodo > 0 ? (vliq / metaPeriodo) * 100 : 0;
  M[k] = { ...info, loja: k, vliq, qtd, margem, metaMensal, metaPeriodo, pct };
}

// Sanity-check: pelo menos 1 loja com venda > 0 e 4 lojas presentes
if (Object.keys(M).length !== 5) die("faltam lojas");
if (Object.values(M).every(m => m.vliq === 0)) die("todas as lojas com V.Líquida 0 — coleta suspeita, abortando");

// ── Sanity: soma dos vendedores × acumulado da loja (não-fatal; tolerância 5% ou R$ 1.000) ──
{
  const SANITY_FILE = "/tmp/amgomes_sanity_warn.txt";
  const avisos = [];
  for (const k of Object.keys(LOJA)) {
    const arr = (Array.isArray(vendData[k]) ? vendData[k] : []).filter(x => x && x.n && Number.isFinite(Number(x.v)));
    if (!arr.length) continue; // coleta de vendedores vazia p/ esta loja — check pulado
    const soma = Math.round(arr.reduce((s, x) => s + Number(x.v), 0));
    const ref = M[k].vliq;
    const tol = Math.max(1000, ref * 0.05);
    if (Math.abs(soma - ref) > tol) {
      const pct = ref > 0 ? ((soma - ref) / ref) * 100 : 0;
      const linha = `⚠️ SANITY: ${k} soma vendedores R$${fmtMil(soma)} vs acumulado loja R$${fmtMil(ref)} (Δ ${fmtPct(pct)})`;
      avisos.push(linha);
      log(linha);
    }
  }
  if (avisos.length) fs.writeFileSync(SANITY_FILE, avisos.join("\n") + "\n");
  else { try { fs.unlinkSync(SANITY_FILE); } catch { /* ausente, ok */ } }
}

// ── Ranking (por % meta; fração cancela → equivalente a vliq/metaMensal) ──
const ranking = Object.values(M).sort((a, b) => (b.vliq / b.metaMensal) - (a.vliq / a.metaMensal));
ranking.forEach((m, i) => { m.rank = i + 1; });
log("ranking: " + ranking.map(m => `${m.loja}(${fmtPct(m.pct)})`).join(" > "));

const badgeDe = pct => pct >= 80
  ? { cls: "badge-green", txt: "✔ Bom" }
  : pct >= 60 ? { cls: "badge-yellow", txt: "⚡ Atenção" }
              : { cls: "badge-red", txt: "⚠ Risco" };

// ── 1) Badge de data + título + timestamp ──
const badgeData = diaHoje === 1
  ? `📅 01/${mm}/${aaaa} — início do mês (1º dia)`
  : `📅 01–${dd}/${mm}/${aaaa} — acumulado do mês`;
const tituloSecao = diaHoje === 1
  ? `Ranking de Desempenho — 01/${mm}/${aaaa} (início do mês)`
  : `Ranking de Desempenho — 01–${dd}/${mm}/${aaaa} (acumulado do mês)`;

html = html.replace(/<div class="date-badge">[^<]*<\/div>/,
  `<div class="date-badge">${badgeData}</div>`);
html = html.replace(/<div class="last-update" id="lastUpdate">[^<]*<\/div>/,
  `<div class="last-update" id="lastUpdate">Atualizado em ${dd}/${mm}/${aaaa} às ${hh}:${mi}</div>`);
html = html.replace(/(<div class="section-title"><div class="num">1<\/div> )Ranking de Desempenho[^<]*(<\/div>)/,
  `$1${tituloSecao}$2`);

// ── 2) KPI cards (ordenados por rank) ──
function kpiCard(m) {
  const b = badgeDe(m.pct);
  const w = Math.min(100, Math.max(2, Math.round(m.pct)));
  return `    <!-- ${m.nome} — ${m.rank}º por % de meta (${fmtPct(m.pct)}) — ${mesLabel}/${aaaa} (V. Líquida) -->
    <div class="kpi-card rank${m.rank}">
      <div class="kpi-store">${MEDALHA[m.rank - 1]} ${m.nome}</div>
      <div class="kpi-value" style="color:${m.cor};">R$&nbsp;${fmtMil(m.vliq)}</div>
      <div class="kpi-meta">Meta período R$ ${fmtMil(m.metaPeriodo)} · <strong>${fmtPct(m.pct)}</strong></div>
      <span class="badge ${b.cls}">${b.txt}</span>
      <div class="progress-wrap">
        <div class="progress-label"><span>Atingido</span><span>${fmtPct(m.pct)}</span></div>
        <div class="progress-bar"><div class="progress-fill" style="width:${w}%;background:${m.cor};"></div></div>
      </div>
      <div class="metrics">
        <div class="metric"><div class="metric-label">Qtde Peças</div><div class="metric-value" style="font-size:15px;">${fmtMil(m.qtd)}</div></div>
        <div class="metric"><div class="metric-label">V. Líquida</div><div class="metric-value" style="font-size:15px;color:${m.cor};">R$${fmtMil(m.vliq)}</div></div>
        <div class="metric"><div class="metric-label">Margem</div><div class="metric-value" style="font-size:15px;color:#059669;">${fmtPct(m.margem)}</div></div>
        <div class="metric"><div class="metric-label">Meta Mensal</div><div class="metric-value" style="font-size:15px;color:var(--muted);">R$${fmtMil(m.metaMensal)}</div></div>
      </div>
    </div>`;
}
const novoGrid = `  <div class="grid4" style="margin-bottom:16px;">\n` +
  ranking.map(kpiCard).join("\n") + `\n  </div>\n\n`;
{
  const i0 = html.indexOf('  <div class="grid4" style="margin-bottom:16px;">');
  const i1 = html.indexOf("  <!-- Comparativo mês a mês");
  if (i0 < 0 || i1 < 0) die("âncoras do grid KPI não encontradas");
  html = html.slice(0, i0) + novoGrid + html.slice(i1);
}

// ── 3) Arrays faturado / maiAcum / metas ──
// faturado = mês fechado anterior (lido do fatMensal já atualizado)
const anoMesAnt = mesIdx === 0 ? aaaa - 1 : aaaa;
let faturadoArr;
{
  const mFat = html.match(/atual:\s*\{[\s\S]*?L1:\s*\[([^\]]*)\][\s\S]*?L3:\s*\[([^\]]*)\][\s\S]*?L4:\s*\[([^\]]*)\][\s\S]*?L5:\s*\[([^\]]*)\][\s\S]*?L6:\s*\[([^\]]*)\]/);
  const prevIdx = mesIdx - 1; // índice 0-based do mês anterior dentro do array (Jan=0)
  if (prevIdx < 0) {
    // Janeiro: o mês anterior é DEZEMBRO do ano fechado, que o fatMensal já não guarda.
    const h = JSON.parse(fs.readFileSync(join(__dirname, "..", "fat_historico.json"), "utf8")).anos[String(aaaa - 1)];
    if (!h) die(`fat_historico.json sem o ano ${aaaa - 1} — não dá para saber o dezembro fechado`);
    faturadoArr = ORDEM_ARR.map(k => h[k]?.[11] ?? 0);
  } else if (mFat) {
    const get = g => g.split(",").map(x => intBR(x.trim()));
    const a = { L1: get(mFat[1]), L3: get(mFat[2]), L4: get(mFat[3]), L5: get(mFat[4]), L6: get(mFat[5]) };
    faturadoArr = ORDEM_ARR.map(k => a[k]?.[prevIdx] ?? 0);
  } else {
    // fallback: mantém o faturado atual do HTML
    const cur = html.match(/const faturado = \[([^\]]*)\]/);
    faturadoArr = cur ? cur[1].split(",").map(x => intBR(x.trim())) : ORDEM_ARR.map(() => 0);
  }
}
const maiAcumArr = ORDEM_ARR.map(k => M[k].vliq);
const metasArr = ORDEM_ARR.map(k => META_MENSAL[k]);

html = html.replace(/const faturado = \[[^\]]*\];[^\n]*/,
  `const faturado = [${faturadoArr.join(", ")}];   // ${mesAntLabel}/${anoMesAnt} — mês completo`);
html = html.replace(/const maiAcum  = \[[^\]]*\];[^\n]*/,
  `const maiAcum  = [${maiAcumArr.join(", ")}];   // ${mesLabel}/${aaaa} — acum 01–${dd}/${mm} (V. Líquida — Vendas por Lojas)`);
html = html.replace(/const metas    = \[[^\]]*\];[^\n]*/,
  `const metas    = [${metasArr.join(", ")}];   // Meta ${mesLabel}/${aaaa}`);

// ── 4) Rótulos e ordem dos gráficos ──
html = html.replace(/labels: \[[^\]]*Acum[^\]]*\],/,
  `labels: ['${mesAntLabel}/${String(anoMesAnt).slice(2)}', '${mesLabel} Acum', 'Meta ${mesLabel}'],`);
{
  const novoCharts = ranking.map(m =>
    `makeStoreChart('${m.chart}', ${IDX[m.loja]}, '${m.cor}');  // ${m.loja} ${m.nome} — rank${m.rank}`
  ).join("\n");
  html = html.replace(/(makeStoreChart\('chart_L\d+', \d+, '#[0-9a-fA-F]+'\);[^\n]*\n?){4,5}/, novoCharts + "\n");
}

// ── 4b) Cards dos gráficos (DOM) na MESMA ordem do ranking dos KPIs (lojas correspondem 1-a-1) ──
{
  const iIni = html.indexOf("<!-- CHARTSGRID_INICIO -->");
  const iFim = html.indexOf("<!-- CHARTSGRID_FIM -->");
  if (iIni < 0 || iFim < 0) {
    log("aviso: marcadores CHARTSGRID ausentes — ordem dos gráficos não sincronizada.");
  } else {
    const yy2 = String(aaaa).slice(2);
    const cards = ranking.map(m =>
`    <div class="card">
      <div class="card-title"><span>📊</span> ${m.chartTitle} · ${mesAntLabel}/${String(anoMesAnt).slice(2)} · ${mesLabel} Acum · Meta</div>
      <div style="position:relative;height:180px;"><canvas id="${m.chart}"></canvas></div>
    </div>`).join("\n");
    const novoGrid =
`<!-- CHARTSGRID_INICIO --> <!-- ordem = ranking dos KPIs (gerado por build_amgomes.mjs) -->
  <div class="grid4">
${cards}
  </div>
  `;
    html = html.slice(0, iIni) + novoGrid + html.slice(iFim);
  }
}

// ── 4c) Cards de Vendedores (DOM) na MESMA ordem do ranking (corresponde aos KPIs/gráficos) ──
{
  const iIni = html.indexOf("<!-- VENDGRID_INICIO -->");
  const iFim = html.indexOf("<!-- VENDGRID_FIM -->");
  if (iIni < 0 || iFim < 0) {
    log("aviso: marcadores VENDGRID ausentes — ordem das tabelas de vendedores não sincronizada.");
  } else {
    // janela m12 = 12 meses terminando no mês anterior (ex.: jun → Jun/25–Mai/26)
    const prevM = mesIdx === 0 ? 11 : mesIdx - 1;
    const prevY = mesIdx === 0 ? aaaa - 1 : aaaa;
    let sM = prevM - 11, sY = prevY;
    while (sM < 0) { sM += 12; sY -= 1; }
    const m12Label = `${MES_ABBR[sM]}/${String(sY).slice(2)}–${MES_ABBR[prevM]}/${String(prevY).slice(2)}`;
    const th = (extra, txt, ti) =>
      `          <th style="text-align:${extra};padding:3px 4px;color:var(--muted);font-size:10px;font-weight:600;${extra === "left" ? "text-transform:uppercase;" : ""}"${ti ? ` title="${ti}"` : ""}>${txt}</th>`;
    const cards = ranking.map(m =>
`    <div class="card" style="padding:14px;">
      <div class="card-title" style="margin-bottom:10px;"><span>👤</span> Vendedores · ${m.vendTitle}</div>
      <table style="width:100%;border-collapse:collapse;">
        <thead><tr style="border-bottom:1px solid var(--border);">
${th("left", "Vendedor")}
${th("right", "Venda")}
${th("right", "Tkt")}
${th("right", "TM")}
          <th style="text-align:right;padding:3px 4px;color:var(--accent);font-size:10px;font-weight:600;" title="Média mensal dos últimos 12 meses (${m12Label})">Méd 12M</th>
        </tr></thead>
        <tbody id="vend_${m.loja}" style="font-size:11px;"></tbody>
      </table>
    </div>`).join("\n\n");
    const novoGrid =
`<!-- VENDGRID_INICIO --> <!-- ordem = ranking dos KPIs (gerado por build_amgomes.mjs) -->
  <div class="grid4" style="margin-bottom:16px;">

${cards}

  </div>
  `;
    html = html.slice(0, iIni) + novoGrid + html.slice(iFim);
  }
}

// ── 4b) Topo do gestor: margem do mês por loja e última conferência de caixa completa ──
{
  let caixaOk = null;
  try { caixaOk = (fs.readFileSync(join(process.env.HOME, ".claude/logs/caixa/ultimo_sucesso.txt"), "utf8").match(/\d{4}-\d{2}-\d{2}/) || [null])[0]; } catch { /* sem log de caixa */ }
  const topo = { margem: Object.fromEntries(Object.entries(M).map(([k, v]) => [k, v.margem])), caixaOk };
  if (!html.includes("/* TOPO_INICIO */")) log("aviso: marcador TOPO ausente — topo sem margem/caixa.");
  html = html.replace(/\/\* TOPO_INICIO \*\/[\s\S]*?\/\* TOPO_FIM \*\//, () => `/* TOPO_INICIO */ const topoData = ${JSON.stringify(topo)}; /* TOPO_FIM */`);
}

// ── 5) Vendedores (preserva m12 por nome) ──
if (vendVazio) {
  log("aba Vendedores: vend_out vazio (ERP migrou auth, coletor REST sem token) — PRESERVANDO bloco anterior do HTML.");
} else {
  const iIni = html.indexOf("// ─── VENDEDORES_INICIO");
  const iFim = html.indexOf("// ─── VENDEDORES_FIM");
  if (iIni < 0 || iFim < 0) die("marcadores VENDEDORES não encontrados");
  const trecho = html.slice(iIni, iFim);
  // m12 atual por loja+primeiroNome
  const m12Map = {};
  const objMatch = trecho.match(/const vendedores = (\{[\s\S]*\});/);
  if (objMatch) {
    try {
      const atual = Function('"use strict";return (' + objMatch[1] + ');')();
      for (const [loja, arr] of Object.entries(atual)) {
        m12Map[loja] = {};
        for (const v of arr) if (v.m12 != null) m12Map[loja][primeiroNome(v.n).toLowerCase()] = v.m12;
      }
    } catch (e) { log("aviso: não consegui parsear vendedores antigos p/ m12: " + e.message); }
  }
  const linhasLoja = loja => {
    const arr = (Array.isArray(vendData[loja]) ? vendData[loja] : []).filter(x => x && x.n);
    return arr.map(v => {
      const nome = primeiroNome(v.n);
      const m12 = m12Map[loja]?.[nome.toLowerCase()];
      const campo = `{n:'${nome}', v:${v.v}, t:${v.t}, tm:${v.tm}${m12 != null ? `, m12:${m12}` : ""}}`;
      return "    " + campo;
    }).join(",\n");
  };
  const novoVend = `// ─── VENDEDORES_INICIO ───────────────────────────────
// Formato: {n: nome, v: venda_liquida, t: tickets, tm: ticket_medio, m12: média 12m}
// Gerado por build_amgomes.mjs — NÃO editar manualmente
const vendedores = {
  L1: [
${linhasLoja("L1")}
  ],
  L3: [
${linhasLoja("L3")}
  ],
  L4: [
${linhasLoja("L4")}
  ],
  L5: [
${linhasLoja("L5")}
  ],
  L6: [
${linhasLoja("L6")}
  ]
};
`;
  html = html.slice(0, iIni) + novoVend + html.slice(iFim);
}

// ── 7) Top 10 Marcas por LOJA com 3 métricas (un/R$/margem) — lê /tmp/marca_metricas.json ──
{
  const mIni = "/* MARCAMETRICAS_INICIO */", mFim = "/* MARCAMETRICAS_FIM */";
  const iIni = html.indexOf(mIni), iFim = html.indexOf(mFim);
  let mm = null;
  try { mm = JSON.parse(fs.readFileSync("/tmp/marca_metricas.json", "utf8")); } catch { /* ausente */ }
  const temDados = mm && ["L1", "L3", "L4", "L5", "L6"].some(L => mm[L] && Object.keys(mm[L]).length);
  if (iIni < 0 || iFim < 0) {
    log("aviso: marcadores MARCAMETRICAS ausentes — Top 10 marcas não atualizado.");
  } else if (!temDados) {
    log("aviso: marca_metricas.json indisponível — Top 10 marcas PRESERVADO (não atualizado).");
  } else {
    const ordem = ranking.map(m => m.loja);
    const titulo = {}; ranking.forEach(m => { titulo[m.loja] = m.vendTitle; });
    const dataObj = { geradoEm: mm.geradoEm || "", periodo: mm.periodo || {}, ordem, titulo };
    for (const L of ["L1", "L3", "L4", "L5", "L6"]) dataObj[L] = mm[L] || {};
    html = html.slice(0, iIni + mIni.length) + ` const marcaMetricasData = ${JSON.stringify(dataObj)}; ` + html.slice(iFim);
    const p = mm.periodo || {};
    if (p.ini && p.fim) html = html.replace(/(<span id="topMarcasPeriodo"[^>]*>)[^<]*(<\/span>)/, `$1${p.ini} a ${p.fim}$2`);
    log(`Top 10 marcas (3 métricas) atualizado (ranking ${ordem.join(",")}).`);
  }
}

// ─── MARGEM DESCONTAMINADA (custo de hoje, produtos de custo inválido excluídos) ───
// Fonte: /tmp/margem_limpa.json (coleta_margem_limpa.mjs, só no run das 18:30). PRESERVA se ausente.
{
  const mIni = "/* MARGEMLIMPA_INICIO */", mFim = "/* MARGEMLIMPA_FIM */";
  const iIni = html.indexOf(mIni), iFim = html.indexOf(mFim);
  let ml = null;
  try { ml = JSON.parse(fs.readFileSync("/tmp/margem_limpa.json", "utf8")); } catch { /* ausente */ }
  const temDados = ml && ["L1", "L3", "L4", "L5", "L6"].some(L => ml[L] && typeof ml[L].margemLimpa === "number");
  if (iIni < 0 || iFim < 0) {
    log("aviso: marcadores MARGEMLIMPA ausentes — card não atualizado.");
  } else if (!temDados) {
    log("aviso: margem_limpa.json indisponível — margem descontaminada PRESERVADA (não atualizada).");
  } else {
    html = html.slice(0, iIni + mIni.length) + ` const margemLimpaData = ${JSON.stringify(ml)}; ` + html.slice(iFim);
    const lojas = ["L1", "L3", "L4", "L5", "L6"].filter(L => ml[L]);
    log(`Margem descontaminada atualizada (${lojas.map(L => `${L} ${ml[L].margemRaw}→${ml[L].margemLimpa}%`).join(" · ")}).`);
  }
}

fs.writeFileSync(HTML, html);
log(`OK — dashboard regenerado (${mesLabel}/${aaaa}, ${dd}/${mm} ${hh}:${mi}).`);
process.exit(0);
