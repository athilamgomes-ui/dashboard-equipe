#!/usr/bin/env node
/**
 * recoleta_final_semana.mjs — acha a semana MAIS RECENTE que já FECHOU mas AINDA NÃO foi
 * congelada em HISTORICO_PREMIOS, e imprime "mesKey|semId|di|df" pro wrapper recoletar o
 * valor FINAL (janela inteira, inclui o sábado todo) e passar pelo atualiza_semana_fechada.mjs.
 *
 * POR QUE (incidente nov/2026): o pipeline só coleta a semana CORRENTE; o último run dela é no
 * sábado durante o expediente (parcial). Se nada recoleta depois que a semana fecha, ela congela
 * com o sábado pela metade (S2/S5 de nov vieram subcontadas → Tatiane perdeu prêmio). Este passo
 * (segunda de manhã) garante a recoleta FINAL antes do congelamento.
 *
 * Imprime vazio (exit 0) se não há semana fechada pendente. Só LEITURA — não grava nada.
 */
import fs from "node:fs";
const PAINEL = "/Users/elkgomes/Desktop/claude/dashboard-equipe/dashboard_premiacao.html";
const html = fs.readFileSync(PAINEL, "utf8");
const dd = html.match(/const DADOS\s*=\s*(\{[\s\S]*?\});\s*\n/);
let DADOS; eval("DADOS=" + dd[1]);
const hp = html.match(/const HISTORICO_PREMIOS\s*=\s*(\{[\s\S]*?\n\};)/)[1].replace(/;$/, "");
let HIST; eval("HIST=" + hp);

const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
function fimPeriodo(periodo, ano) {
  const m = String(periodo).match(/(\d{2})\/(\d{2})\s*[–—-]\s*(\d{2})\/(\d{2})/);
  if (!m) return null;
  return new Date(ano, +m[4] - 1, +m[3]);
}
function congelada(mesKey, semId) {
  const h = HIST[mesKey]; if (!h) return false;
  // congelada se ALGUMA loja tem _pool definido pra essa semana
  return ["L1", "L3", "L4", "L5"].some(l => h[l] && h[l]._pool && h[l]._pool[semId] !== undefined);
}
let best = null;
for (const mesKey of Object.keys(DADOS)) {
  const mes = DADOS[mesKey]; if (!mes || !/^\d{4}-\d{2}$/.test(mesKey)) continue;
  const ano = +mesKey.slice(0, 4);
  const semanas = (mes.L1 && mes.L1.semanas) || [];
  for (const s of semanas) {
    const fim = fimPeriodo(s.periodo, ano); if (!fim) continue;
    fim.setHours(0, 0, 0, 0);
    if (fim < hoje && !congelada(mesKey, s.id)) {
      // candidata: fechada e não congelada. Pega a de FIM mais recente.
      if (!best || fim > best.fim) {
        const m = String(s.periodo).match(/(\d{2})\/(\d{2})\s*[–—-]\s*(\d{2})\/(\d{2})/);
        best = { mesKey, semId: s.id, di: `${m[1]}/${m[2]}/${ano}`, df: `${m[3]}/${m[4]}/${ano}`, fim };
      }
    }
  }
}
if (best) process.stdout.write(`${best.mesKey}|${best.semId}|${best.di}|${best.df}`);
process.exit(0);
