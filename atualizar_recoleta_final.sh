#!/bin/bash
# atualizar_recoleta_final.sh — PREVENÇÃO (seg de manhã): recolhe o valor FINAL da semana que
# acabou de fechar (janela inteira, inclui o sábado todo) e grava via atualiza_semana_fechada.mjs,
# ANTES do congelamento. Corrige a raiz do incidente nov/2026 (S2/S5 congelaram com sábado parcial).
# Idempotente: se a semana já está final, atualiza_semana_fechada recusa a queda >2% e não muda nada.
# Exit: 0 ok/nada-a-fazer · 10 coleta falhou · 11 atualiza recusou · 30 lock.
set -uo pipefail
REPO=/Users/elkgomes/Desktop/claude/dashboard-equipe
SCRIPTS="$REPO/scripts"
LOG(){ echo "[recoleta-final $(date '+%H:%M:%S')] $*"; }
cd "$REPO" || exit 20
caffeinate -s -w $$ &

TARGET=$(node "$SCRIPTS/recoleta_final_semana.mjs")
if [ -z "$TARGET" ]; then LOG "nenhuma semana fechada pendente de recoleta final — nada a fazer."; exit 0; fi
MES="${TARGET%%|*}"; REST="${TARGET#*|}"; SEM="${REST%%|*}"; REST="${REST#*|}"; DI="${REST%%|*}"; DF="${REST##*|}"
LOG "semana a recoletar: $MES $SEM ($DI–$DF)"

# trava compartilhada do perfil Microvix
source ~/.claude/lib_lock_erp.sh
travar_erp 12 || { LOG "perfil ocupado — abortando (tenta no próximo)"; exit 30; }
trap 'soltar_erp 2>/dev/null' EXIT

JAN="[{\"id\":\"$SEM\",\"di\":\"$DI\",\"df\":\"$DF\"}]"
LOG "coletando Etapa 1 (final) da janela..."
if ! node "$SCRIPTS/cron_etapa1_vendas.mjs" "$JAN" > /tmp/recfinal_e1.json 2>/tmp/recfinal_e1_err.txt; then
  LOG "coleta Etapa 1 falhou:"; tail -3 /tmp/recfinal_e1_err.txt; exit 10; fi
node "$SCRIPTS/coleta_cliente8.mjs" "$JAN" 8 > /tmp/recfinal_c8.json 2>/dev/null || echo '{}' > /tmp/recfinal_c8.json

LOG "aplicando atualiza_semana_fechada ($MES $SEM)..."
node "$SCRIPTS/atualiza_semana_fechada.mjs" "$MES" "$SEM" /tmp/recfinal_e1.json /tmp/recfinal_c8.json \
  --commit "premiação: recoleta final automática de $MES $SEM (sábado completo, pré-congelamento)"
RC=$?
if [ "$RC" = "0" ]; then LOG "OK — $MES $SEM recoletada/atualizada (ou já estava final)."; exit 0; fi
LOG "atualiza_semana_fechada recusou/ falhou (rc=$RC) — ver guardas (queda>2%, já congelada, etc.)."; exit 11
