#!/usr/bin/env node
/**
 * arquiva_ano_fat.mjs <ANO> [--force]
 *
 * Grava no arquivo PERMANENTE `fat_historico.json` o faturamento mensal (Venda Líquida, líquida
 * do cliente 8) de um ANO CIVIL JÁ FECHADO, recoletado do ERP — a versão AUTORITATIVA.
 *
 * POR QUE EXISTE (10/12/2026, auditoria da virada de ano):
 *   O `fatMensal` do dashboard_amgomes.html só tem espaço para DOIS anos. Na virada, o
 *   atualiza_fatmensal.mjs grava atual=ano novo e trunca o anterior — em 1º de janeiro, 12 meses
 *   viravam 1 mês e o ano mais antigo DESAPARECIA do painel. A guarda de retenção do
 *   atualiza_fatmensal.mjs já impede a perda copiando o que está no HTML, mas essa cópia é
 *   PROVISÓRIA: se o pipeline não rodou em 31/12 (Mac desligado, por exemplo), o dezembro que
 *   está no HTML é PARCIAL e viraria o registro permanente de um ano inteiro.
 *   Este script resolve isso recoletando o ano fechado do ERP com os 12 meses CHEIOS e marcando
 *   o registro como `_autoritativo`. Roda uma vez por ano, no primeiro run de janeiro.
 *
 * REGRAS
 *   - NUNCA arquiva o ano corrente (ano em curso não está fechado). Sai 2.
 *   - Registro já `_autoritativo` é IMUTÁVEL: no-op, sai 0. Só `--force` reescreve.
 *   - Valida 12 meses e L1/L3/L4/L5 com todo mês > 0 antes de gravar. Senão sai 1 e NÃO toca
 *     o arquivo (melhor manter o provisório do que gravar um ano furado).
 *   - L6 (MissBeleza Express, emp 12, inaugurada 16/11/2026) pode ter meses zerados: é loja nova,
 *     zero antes da inauguração é o valor correto.
 *   - Se já existia registro provisório, o delta vs o autoritativo vai pro log (é a medida de
 *     quanto o dezembro parcial estava mentindo).
 *
 * USO (toca o ERP → precisa da trava compartilhada do perfil Microvix):
 *   bash scripts/com_lock_erp.sh node scripts/arquiva_ano_fat.mjs 2026
 *   (dentro do atualizar_amgomes.sh a trava já está tomada — chamar o node direto)
 *
 * Exit: 0 = arquivado (ou no-op por já ser autoritativo) · 1 = coleta/validação falhou
 *       · 2 = argumento inválido / ano não fechado
 */
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const HIST = join(__dirname, "..", "fat_historico.json");
const COLETOR = join(__dirname, "coleta_amgomes_mensal.mjs");
const LOJAS = ["L1", "L3", "L4", "L5", "L6"];
const OBRIG = ["L1", "L3", "L4", "L5"];   // L6 é loja nova: zero é legítimo

const log = (...a) => console.error("[arquiva-ano]", ...a);
const die = (msg, code = 1) => { log("ERRO:", msg); process.exit(code); };

const ANO = parseInt(process.argv[2] || "", 10);
const FORCE = process.argv.includes("--force");
// ANO_CIVIL_FORCE: só para testar a virada fora de 1º de janeiro (mesma convenção do
// atualiza_fatmensal.mjs e dos HOJE=/DIA= dos outros pipelines). Em produção nunca é definido.
const ANO_CIVIL = parseInt(process.env.ANO_CIVIL_FORCE || "", 10) || new Date().getFullYear();

if (!ANO || ANO < 2000 || ANO > 2100) die("uso: arquiva_ano_fat.mjs <ANO> [--force]", 2);
if (ANO >= ANO_CIVIL) die(`${ANO} ainda não é um ano fechado (ano civil corrente = ${ANO_CIVIL}) — não arquivo ano em curso`, 2);

// ── 1) Estado atual do arquivo ───────────────────────────────────────────────
let hist;
try { hist = JSON.parse(fs.readFileSync(HIST, "utf8")); }
catch { hist = { _descricao: "Arquivo PERMANENTE do faturamento mensal por ano civil fechado.", anos: {} }; }
if (!hist.anos) hist.anos = {};

const antes = hist.anos[String(ANO)];
if (antes && antes._autoritativo && !FORCE) {
  log(`${ANO} já está arquivado como AUTORITATIVO (recoletado do ERP) — nada a fazer. Use --force para reescrever.`);
  process.exit(0);
}

// ── 2) Recoletar o ano CHEIO do ERP (12 meses, todos até o último dia) ───────
// Sem MES_FINAL/DIA_FINAL o coletor pega 1..12 inteiros — exatamente o que um ano fechado é.
log(`recoletando ${ANO} inteiro do ERP (12 meses cheios, ~2min)...`);
let dados = null;
for (let t = 1; t <= 3; t++) {
  // retry: coleta_amgomes_mensal estoura "Execution context destroyed" de forma intermitente
  // no meio dos 12 meses (flaky conhecido — memória coleta_mensal_corrida_contexto_destruido).
  const r = spawnSync(process.execPath, [COLETOR, String(ANO)], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status === 0 && r.stdout && r.stdout.trim()) {
    try { dados = JSON.parse(r.stdout); break; } catch (e) { log(`tentativa ${t}: JSON inválido (${e.message})`); }
  } else {
    log(`tentativa ${t}: coletor rc=${r.status} — ${String(r.stderr || "").trim().split("\n").slice(-2).join(" | ")}`);
  }
  if (t < 3) { log("retry em 5s..."); spawnSync("sleep", ["5"]); }
}
if (!dados) die(`coleta de ${ANO} falhou 3x — arquivo NÃO alterado (mantém o que já estava)`);

// ── 3) Validar antes de gravar ───────────────────────────────────────────────
const n = (dados.L1 || []).length;
if (n !== 12) die(`coleta de ${ANO} veio com ${n} meses, esperado 12 — NÃO gravo ano incompleto`);
for (const l of OBRIG) {
  const s = dados[l] || [];
  const zerado = s.findIndex(v => !(v > 0));
  if (zerado >= 0) die(`${ANO}: ${l} tem mês ${zerado + 1} <= 0 — coleta suspeita, NÃO gravo (${s.join(",")})`);
}

const reg = { ano: ANO, meses: Array.from({ length: 12 }, (_, i) => i + 1) };
for (const l of LOJAS) reg[l] = (dados[l] || Array(12).fill(0)).slice(0, 12).map(v => Math.round(v || 0));
reg._fechado = true;
reg._autoritativo = true;
reg._fonte = `coleta_amgomes_mensal.mjs ${ANO} (12 meses cheios, direto do ERP) em ${new Date().toLocaleString("pt-BR")}`;

// ── 4) Delta vs o que havia (mede o quanto o provisório estava errado) ───────
if (antes) {
  const difs = [];
  for (const l of LOJAS) {
    const a = antes[l] || [], b = reg[l];
    for (let i = 0; i < 12; i++) if ((a[i] || 0) !== b[i]) difs.push(`${l}/${i + 1}: ${a[i] ?? "—"} → ${b[i]}`);
  }
  if (difs.length) log(`substituindo registro ${antes._autoritativo ? "autoritativo" : "PROVISÓRIO"} — ${difs.length} valor(es) mudaram: ${difs.slice(0, 8).join(" · ")}${difs.length > 8 ? " …" : ""}`);
  else log("registro anterior já era idêntico ao do ERP (nada mudou) — só promovido a autoritativo");
}

hist.anos[String(ANO)] = reg;
hist._atualizado_em = new Date().toLocaleString("pt-BR");
fs.writeFileSync(HIST, JSON.stringify(hist, null, 2));

const tot = LOJAS.reduce((s, l) => s + reg[l].reduce((a, v) => a + v, 0), 0);
log(`OK: ${ANO} arquivado como AUTORITATIVO · total grupo R$ ${tot.toLocaleString("pt-BR")} · anos no arquivo = [${Object.keys(hist.anos).sort().join(", ")}]`);
log("Lembrete: o painel só passa a exibir no próximo build (build_amgomes.mjs grava o FAT_HISTORICO no HTML).");
process.exit(0);
