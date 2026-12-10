#!/usr/bin/env node
/**
 * atualiza_fatmensal.mjs — atualiza o bloco `fatMensal` do dashboard_amgomes.html
 * de forma EFICIENTE, reescrevendo apenas o trecho entre os marcadores
 * `// ─── FATMENSAL_INICIO ───` e `// ─── FATMENSAL_FIM ───`.
 *
 * Modos:
 *   light <lojas_out.json>
 *     - Atualiza SOMENTE o mês corrente (último elemento de cada série de `atual`)
 *       reaproveitando a coleta da Etapa 1 (faturamento por loja do mês corrente).
 *     - NÃO faz nenhuma consulta nova ao ERP.
 *     - Se detectar virada de mês / divergência (mês atual ≠ nº de meses armazenados),
 *       NÃO altera nada e sai com código 3 → sinaliza que a skill deve rodar `full`.
 *
 *   full <mensal_atual.json> <mensal_ant.json>
 *     - Reconstrói `atual` e `anterior` a partir das coletas mensais completas
 *       (coleta_amgomes_mensal.mjs). `anterior` é truncado ao mesmo nº de meses de `atual`.
 *
 * lojas_out.json  : {"1":{nome,cells[...]}, "3":..., "4":..., "10":...}  (V.Líquida = cells[5])
 * mensal_*.json   : {ano, meses:[...], L5:[...], L4:[...], L1:[...], L3:[...]}
 *
 * Saída: imprime no stderr o que fez; reescreve o HTML in-place.
 */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const HTML = join(__dirname, "..", "dashboard_amgomes.html");
const HIST = join(__dirname, "..", "fat_historico.json");
const MARK_INI = "// ─── FATMENSAL_INICIO ───";
const MARK_FIM = "// ─── FATMENSAL_FIM ───";

const log = (...a) => console.error("[fatmensal]", ...a);
const die = (msg, code = 1) => { log("ERRO:", msg); process.exit(code); };

// ─── GUARDA DE RETENÇÃO ANUAL (10/12/2026) ──────────────────────────────────
// O `fatMensal` do HTML só tem espaço para DOIS anos (atual + anterior). Na virada do ano o
// modo `full` grava atual=ano novo e trunca `anterior` com .slice(0, n), onde n = meses já
// decorridos do ano corrente. Em 01/janeiro isso reduz 12 meses a 1 e o ano mais antigo
// DESAPARECE do painel — perda silenciosa (verificado por simulação em 10/12/2026: 2025 sumia
// e 2026 virava só janeiro).
// Correção: antes de QUALQUER reescrita, todo ano civil JÁ FECHADO que estiver no HTML é
// copiado para fat_historico.json — append-only, imutável, versionado no git. Se a gravação
// falhar, o script ABORTA em vez de truncar. Um ano já arquivado nunca é reescrito aqui (quem
// faz a versão autoritativa, recoletada do ERP, é o arquiva_ano_fat.mjs).
// ANO_CIVIL_FORCE existe só para TESTAR a virada de ano fora de 1º de janeiro (mesma convenção
// dos HOJE=/DIA= dos outros pipelines). Em produção nunca é definido.
const ANO_CIVIL = parseInt(process.env.ANO_CIVIL_FORCE || "", 10) || new Date().getFullYear();

function lerHistorico() {
  try { return JSON.parse(fs.readFileSync(HIST, "utf8")); }
  catch { return { _descricao: "Arquivo PERMANENTE do faturamento mensal por ano civil fechado.", anos: {} }; }
}

// Arquiva `series` como o ano `ano`, se e somente se: ano < ano civil corrente (= fechado),
// tem os 12 meses, e ainda não há no arquivo uma versão com 12 meses. Retorna true se gravou.
function arquivarSeFechado(hist, ano, series, origem) {
  if (!ano || ano >= ANO_CIVIL) return false;              // ano corrente nunca é "fechado"
  const base = series && series.L1;
  if (!Array.isArray(base) || base.length !== 12) return false;  // ano incompleto → não arquiva
  const ja = hist.anos[String(ano)];
  if (ja && Array.isArray(ja.meses) && ja.meses.length >= 12) return false;  // IMUTÁVEL
  const reg = { ano, meses: Array.from({ length: 12 }, (_, i) => i + 1) };
  for (const l of LOJAS) reg[l] = (series[l] || Array(12).fill(0)).slice(0, 12).map(v => Math.round(v || 0));
  reg._fechado = true;
  reg._fonte = `${origem} do dashboard_amgomes.html, arquivado automaticamente em ${new Date().toLocaleString("pt-BR")} pela guarda de retenção do atualiza_fatmensal.mjs`;
  hist.anos[String(ano)] = reg;
  return true;
}

// Chamada antes de reescrever o bloco. Aborta (exit 4) se precisava arquivar e não conseguiu —
// truncar um ano fechado sem cópia é exatamente a perda que esta guarda existe para impedir.
function guardarAnosFechados(fm) {
  const hist = lerHistorico();
  let gravou = 0;
  if (arquivarSeFechado(hist, fm.anoAtual, fm.atual, "fatMensal.atual")) gravou++;
  if (arquivarSeFechado(hist, fm.anoAnterior, fm.anterior, "fatMensal.anterior")) gravou++;
  if (!gravou) return hist;
  hist._atualizado_em = new Date().toLocaleString("pt-BR");
  try {
    fs.writeFileSync(HIST, JSON.stringify(hist, null, 2));
    log(`GUARDA: ${gravou} ano(s) fechado(s) arquivado(s) em fat_historico.json → anos = [${Object.keys(hist.anos).sort().join(", ")}]`);
  } catch (e) {
    die(`GUARDA: não consegui gravar fat_historico.json (${e.message}) — ABORTANDO para não truncar ano fechado sem cópia`, 4);
  }
  return hist;
}

const modo = process.argv[2];
if (!["light", "full"].includes(modo)) die("uso: atualiza_fatmensal.mjs light|full ...", 2);

// ── Ler HTML e extrair o objeto fatMensal atual ──
const html = fs.readFileSync(HTML, "utf8");
const iIni = html.indexOf(MARK_INI);
const iFim = html.indexOf(MARK_FIM);
if (iIni < 0 || iFim < 0 || iFim < iIni) die("marcadores FATMENSAL não encontrados no HTML");

const bloco = html.slice(iIni + MARK_INI.length, iFim);
// Extrai o literal do objeto (do primeiro "{" após "const fatMensal =" até o "};")
const m = bloco.match(/const\s+fatMensal\s*=\s*(\{[\s\S]*?\});/);
if (!m) die("não consegui localizar o literal de fatMensal");
let fatMensal;
try {
  // O literal é JS confiável (nosso arquivo) — avaliar em sandbox de Function.
  fatMensal = Function('"use strict"; return (' + m[1] + ');')();
} catch (e) { die("falha ao avaliar fatMensal: " + e.message); }

const LOJAS = ["L1", "L3", "L4", "L5", "L6"];
const intBR = s => Math.round(parseFloat(String(s).replace(/\./g, "").replace(",", ".")) || 0);

// Atualiza fatMensal.anteriorParcial{Lx} = faturamento do mês corrente do ANO ANTERIOR até o MESMO
// dia de hoje (parcial SIMÉTRICO), a partir de uma coleta coleta_amgomes_lojas (arq). Usado só no
// Δ% e no acumulado do mês em curso — a coluna de 2025 segue mostrando o mês CHEIO (fatMensal.anterior).
// Se a coleta faltar/quebrar, preserva o que já estava (não zera). Loja inexistente no ano anterior = 0.
function atualizarAnteriorParcial(fatMensal, arq, empToLoja) {
  if (!arq || !fs.existsSync(arq)) {
    log("AVISO: sem coleta do ano anterior — anteriorParcial (Δ%/acum do mês em curso) mantém valor anterior");
    return;
  }
  try {
    const d = JSON.parse(fs.readFileSync(arq, "utf8"));
    const ap = fatMensal.anteriorParcial || {};
    for (const [emp, loja] of Object.entries(empToLoja)) {
      const cells = d?.[emp]?.cells;
      ap[loja] = cells ? intBR(cells[5]) : 0;
    }
    fatMensal.anteriorParcial = ap;
    log("anteriorParcial (parcial simétrico do mês em curso) → " + LOJAS.map(l => `${l}=${ap[l] ?? 0}`).join(" "));
  } catch (e) {
    log(`AVISO: anteriorParcial NÃO atualizado (${e.message}) — mantém valor anterior`);
  }
}

// ── GUARDA DE RETENÇÃO: roda ANTES de light/full, porque os dois SOBRESCREVEM
// anoAtual/anoAnterior/atual/anterior. Chamada depois disso, a guarda via o ano novo já no
// lugar do antigo e não arquivava nada (erro pego no teste de simulação, 10/12/2026).
const histArq = guardarAnosFechados(fatMensal);

if (modo === "light") {
  const arq = process.argv[3] || "/tmp/lojas_out.json";
  const data = JSON.parse(fs.readFileSync(arq, "utf8"));
  const empToLoja = { "1": "L1", "3": "L3", "4": "L4", "10": "L5", "12": "L6" };
  const atualMes = {};
  for (const [emp, loja] of Object.entries(empToLoja)) {
    const cells = data?.[emp]?.cells;
    if (!cells) {
      if (emp === "12") { atualMes[loja] = 0; continue; }   // L6 (Express): sem venda no mês ainda → ERP nem lista a loja
      die(`empresa ${emp} ausente em ${arq}`);
    }
    atualMes[loja] = intBR(cells[5]); // V.Líquida
  }

  const n = fatMensal.atual.L1.length;          // nº de meses já armazenados
  const mesAtual = new Date().getMonth() + 1;   // 1..12
  if (mesAtual !== n) {
    log(`mês atual (${mesAtual}) ≠ meses armazenados (${n}) → virada de mês/divergência. Pedir FULL.`);
    process.exit(3); // sinaliza à skill: rodar modo full
  }

  // Mesmo mês: substituir o último elemento de cada série de `atual`
  for (const loja of LOJAS) {
    if (!fatMensal.atual[loja]) { fatMensal.atual[loja] = Array(n).fill(0); fatMensal.anterior[loja] = Array(n).fill(0); }  // loja nova (L6)
    fatMensal.atual[loja][n - 1] = atualMes[loja];
  }
  fatMensal.mesParcial = mesAtual;

  // ⚠️ `anterior` (ano passado) = mês CHEIO (ano fechado) — NÃO mexer aqui no light; fica como o
  // último full gravou. O que o light atualiza do ano anterior é o `anteriorParcial`: o mês corrente
  // do ano passado até o MESMO dia de hoje (parcial SIMÉTRICO), usado SÓ no Δ% e no acumulado do mês
  // em curso (senão comparar dez parcial de 2026 com dez CHEIO de 2025 daria % absurdo). A coluna/
  // barra de 2025 mostra o mês cheio; o Δ%/acum do mês em curso usa este parcial. argv[4] = coleta
  // do ano anterior (coleta_amgomes_lojas, mesmo intervalo de dias). Ver [[vendas_yoy_parcial_virada_mes]].
  atualizarAnteriorParcial(fatMensal, process.argv[4], empToLoja);

  log(`light OK — mês ${mesAtual} atualizado: ` +
      LOJAS.map(l => `${l}=${atualMes[l]}`).join(" "));
} else {
  // full
  const arqA = process.argv[3] || "/tmp/mensal_atual.json";
  const arqB = process.argv[4] || "/tmp/mensal_ant.json";
  const A = JSON.parse(fs.readFileSync(arqA, "utf8"));
  const B = JSON.parse(fs.readFileSync(arqB, "utf8"));
  const n = A.L1.length;
  if (!n) die("mensal_atual sem meses");

  fatMensal.anoAtual = A.ano;
  fatMensal.anoAnterior = B.ano;
  fatMensal.mesParcial = A.meses[A.meses.length - 1]; // último mês coletado = corrente
  fatMensal.atual = {};
  fatMensal.anterior = {};
  for (const loja of LOJAS) {
    fatMensal.atual[loja] = (A[loja] || Array(n).fill(0)).slice(0, n).map(v => Math.round(v));
    // anterior = ano fechado → meses CHEIOS (mensal_ant coletado com o último dia do mês corrente)
    fatMensal.anterior[loja] = (B[loja] || []).slice(0, n).map(v => Math.round(v));
    while (fatMensal.anterior[loja].length < n) fatMensal.anterior[loja].push(0);
  }
  // parcial simétrico do mês em curso (ano anterior, mesmos dias) → Δ%/acum do mês em curso
  const empToLojaFull = { "1": "L1", "3": "L3", "4": "L4", "10": "L5", "12": "L6" };
  atualizarAnteriorParcial(fatMensal, process.argv[5], empToLojaFull);
  log(`full OK — ${n} meses · atual=${A.ano} anterior=${B.ano} (anterior CHEIO)`);
}

// ── Re-serializar fatMensal como JS legível ──
const arr = a => "[" + a.join(", ") + "]";
// anteriorParcial{Lx}: parcial simétrico do mês em curso (ano anterior, mesmos dias). Se faltar p/
// alguma loja, cai no mês CHEIO do anterior (fallback — pior caso compara vs cheio, nunca zera).
const _ap = fatMensal.anteriorParcial || {};
const _nn = fatMensal.anterior.L1.length;
const apVal = l => (_ap[l] != null ? Math.round(_ap[l]) : (fatMensal.anterior[l] ? fatMensal.anterior[l][_nn - 1] : 0));
const novo = `${MARK_INI}
const fatMensal = {
  mesesLabel: ${JSON.stringify(fatMensal.mesesLabel).replace(/","/g, "','").replace(/\["/, "['").replace(/"\]/, "']")},
  anoAtual: ${fatMensal.anoAtual},
  anoAnterior: ${fatMensal.anoAnterior},
  mesParcial: ${fatMensal.mesParcial == null ? "null" : fatMensal.mesParcial},
  atual: {
    L1: ${arr(fatMensal.atual.L1)},
    L3: ${arr(fatMensal.atual.L3)},
    L4: ${arr(fatMensal.atual.L4)},
    L5: ${arr(fatMensal.atual.L5)},
    L6: ${arr(fatMensal.atual.L6)}
  },
  anterior: {
    L1: ${arr(fatMensal.anterior.L1)},
    L3: ${arr(fatMensal.anterior.L3)},
    L4: ${arr(fatMensal.anterior.L4)},
    L5: ${arr(fatMensal.anterior.L5)},
    L6: ${arr(fatMensal.anterior.L6)}
  },
  anteriorParcial: { L1: ${apVal('L1')}, L3: ${apVal('L3')}, L4: ${apVal('L4')}, L5: ${apVal('L5')}, L6: ${apVal('L6')} }
};
// FAT_HISTORICO — faturamento mensal de cada ANO CIVIL FECHADO, espelho de fat_historico.json
// (fonte: arquiva_ano_fat.mjs + guarda de retenção). O fatMensal acima só guarda 2 anos; é daqui
// que o painel monta o seletor "comparar com" e a visão de todos os anos. Não editar à mão.
const FAT_HISTORICO = ${JSON.stringify(histArq.anos || {})};
`;

const htmlNovo = html.slice(0, iIni) + novo + html.slice(iFim);
fs.writeFileSync(HTML, htmlNovo);
log("HTML reescrito com sucesso.");
process.exit(0);
