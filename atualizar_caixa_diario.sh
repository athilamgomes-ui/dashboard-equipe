#!/bin/bash
# ─────────────────────────────────────────────────────────────────────────────
# atualizar_caixa_diario.sh — a rotina diária inteira, sem ninguém no meio.
#
#   1) ERP        → atualizar_conferencia_caixa.sh (movimento do dia fechado)
#   2) InfinitePay→ coleta_infinitepay.mjs (L1/L3/L5) + Azulzinha (L4), do D-1
#   3) conciliação→ conciliar_headless.mjs (motor do painel, fora do navegador)
#   4) histórico  → grava cifrado no Supabase (o painel abre e você investiga)
#   5) aviso      → WhatsApp (cai para Telegram se falhar)
#
# POR QUE 07:45 E NÃO DE NOITE: o relatório do dia anterior só fecha depois da
# meia-noite, e rodar de manhã garante que o ERP tem o dia INTEIRO. A regra
# "dia coletado ≠ dia fechado" já produziu divergência falsa aqui (30/07/2026):
# a coleta das 14:50 fazia toda venda da tarde virar "cobrança sem venda".
#
# Exit: 0=ok · 10=coleta falhou (preserva o anterior) · 20=conciliação falhou
#       · 30=lock · 40=avisei ninguém (rodou, mas o resumo não saiu)
#
# Rodar manualmente:
#   bash /Users/elkgomes/Desktop/claude/dashboard-equipe/atualizar_caixa_diario.sh
#   DIA=2026-08-04 bash .../atualizar_caixa_diario.sh     (refazer um dia)
# ─────────────────────────────────────────────────────────────────────────────
set -u
REPO="/Users/elkgomes/Desktop/claude/dashboard-equipe"
SCRIPTS="$REPO/scripts"
NODE="/opt/homebrew/bin/node"
ARQ="$HOME/.claude/caixa-arquivos"
LOCK="/tmp/caixa_diario.lock"
# ⚠️ LOG NÃO VAI PARA /tmp. O macOS limpa /tmp (e reboot apaga tudo): em
# 14/08/2026 a rotina falhou e não havia UM log para dizer por quê — só dava
# para deduzir. Log de rotina diária precisa sobreviver a reboot.
LOGDIR="$HOME/.claude/logs/caixa"
mkdir -p "$LOGDIR"
HOJE_LOG="$LOGDIR/$(date +%Y-%m-%d)"
find "$LOGDIR" -type f -mtime +30 -delete 2>/dev/null   # guarda 30 dias
LOJAS="L1 L3 L5"                       # InfinitePay
# A L4 (MissBeleza Altamira) não é InfinitePay: a maquininha dela é a Azulzinha
# da Caixa, que tem portal e coletor próprios (coleta_azulzinha.mjs).
DIA="${DIA:-$(date -v-1d +%Y-%m-%d)}"
log(){ echo "[caixa-diario $(date +%H:%M:%S)] $*"; }

# Há quantos dias a conferência não sai. Serve para o aviso ESCALAR em vez de
# repetir a mesma frase todo dia.
# ⚠️ Motivo real: entre 16 e 23/09/2026 a sessão da InfinitePay caiu e o Athila
# recebeu NOVE avisos idênticos, nenhum deles dizendo que já eram nove dias.
# Aviso que não muda de tom vira paisagem, e o silêncio de uma semana fica
# indistinguível do silêncio de um dia.
dias_sem_conferencia(){
  local f="$LOGDIR/ultimo_sucesso.txt"
  [ -f "$f" ] || { echo 0; return; }
  local ult; ult=$(cat "$f" 2>/dev/null)
  local t_ult t_hoje
  t_ult=$(date -j -f %Y-%m-%d "$ult" +%s 2>/dev/null) || { echo 0; return; }
  t_hoje=$(date +%s)
  echo $(( (t_hoje - t_ult) / 86400 ))
}

avisar_falha(){                        # falha silenciosa é o pior modo de falhar
  # $1 = motivo · $2 = o que fazer (opcional)
  local N; N=$(dias_sem_conferencia)
  if [ "$N" -ge 2 ]; then set -- "⛔ HÁ $N DIAS SEM CONFERÊNCIA — $1" "${2:-}"; fi
  /usr/bin/osascript -e "display notification \"${1:0:200}\" with title \"⚠️ Conferência de caixa\" sound name \"Basso\"" 2>/dev/null
  echo "[caixa-diario] $1" > $LOGDIR/ultimo_erro.txt

  # ⚠️ NOTIFICAÇÃO DO MAC NÃO BASTA. Entre 29 e 31/08/2026 a sessão da InfinitePay expirou
  # e o Athila passou TRÊS DIAS sem relatório sem saber por quê: ele lê WhatsApp, não fica
  # olhando a tela do Mac. A conferência que NÃO rodou precisa avisar pelo mesmo canal da
  # que roda — senão o silêncio é indistinguível de "está tudo bem".
  # Uma mensagem por dia, no máximo: a rotina pode ser repetida à mão várias vezes.
  local marca="$LOGDIR/$(date +%Y-%m-%d).falha-avisada"
  if [ ! -f "$marca" ]; then
    if $NODE "$SCRIPTS/aviso_caixa.mjs" --falha="$1" ${2:+--acao="$2"} "$DIA" \
         >> "$HOJE_LOG-aviso-falha.log" 2>&1; then
      touch "$marca"
      log "  falha avisada no WhatsApp"
    else
      log "  ⚠️ nem o aviso de falha saiu (ver $HOJE_LOG-aviso-falha.log)"
    fi
  fi
}

# ── SE SOLTA DE QUEM CHAMOU ───────────────────────────────────────────────────
# Quem dispara esta rotina é o agente de uma tarefa agendada, numa ÚNICA chamada de
# Bash que fica esperando o fim. Em 25/08/2026 essa chamada levou SIGTERM aos 29 min,
# no meio da 2ª tentativa da coleta do ERP — e como o WhatsApp é a ÚLTIMA etapa, o
# Athila simplesmente não recebeu a conferência. Sem erro, sem aviso: o pipeline não
# falhou, foi morto.
# Agora o processo se solta: quem chama volta na hora e a rotina segue até o fim,
# mesmo que o terminal, o agente ou a sessão morram no caminho.
if [ "${CAIXA_ANEXADO:-0}" != "1" ]; then
  # Caminho ABSOLUTO e via bash: "$0" vem relativo quando alguém roda de dentro da
  # pasta ("bash atualizar_caixa_diario.sh"), e o nohup procura isso no PATH, não no
  # diretório atual — o filho morria na hora com "No such file or directory".
  CAIXA_ANEXADO=1 DIA="$DIA" nohup /bin/bash "$REPO/atualizar_caixa_diario.sh" "$@" \
    >> "$HOJE_LOG-pipeline.log" 2>&1 &
  DESANEXADO=$!
  disown "$DESANEXADO" 2>/dev/null || true
  echo "[caixa-diario] rodando destacado (pid $DESANEXADO) · dia $DIA"
  echo "[caixa-diario] log:    $HOJE_LOG-pipeline.log"
  echo "[caixa-diario] status: $LOGDIR/ultimo_status.txt (escrito no fim)"
  exit 0
fi

# Estado final em arquivo: como o chamador não espera mais o fim, é por aqui que ele
# (e o watchdog) descobrem o que aconteceu.
# ⚠️ "ok" tem que ser AFIRMADO, nunca deduzido do código de saída. Ao levar SIGTERM o
# bash roda o trap de EXIT com $? = 0, então uma rodada morta no meio se registrava como
# "ok" — a mesma mentira por omissão que esta rotina existe para não contar. Só a última
# linha do script marca CONCLUIU=1.
CONCLUIU=0
trap 'exit 143' TERM
trap 'exit 130' INT
registrar_status(){
  local code=$?
  local situacao
  if [ "$CONCLUIU" = "1" ] && [ $code -eq 0 ]; then situacao="ok"
  elif [ $code -eq 143 ] || [ $code -eq 130 ]; then situacao="interrompido (morto no meio)"
  else situacao="falhou"
  fi
  printf '%s|%s|%s|%s\n' "$(date +%Y-%m-%dT%H:%M:%S)" "$DIA" "$code" "$situacao" \
    > "$LOGDIR/ultimo_status.txt"
}

if ! mkdir "$LOCK" 2>/dev/null; then
  if [ -d "$LOCK" ] && [ "$(find "$LOCK" -maxdepth 0 -mmin +90)" ]; then
    log "lock órfão (>90min) — removendo"; rm -rf "$LOCK"; mkdir "$LOCK"
  else
    # ⚠️ ESTE ERA O ÚNICO CAMINHO DE SAÍDA SEM AVISO NENHUM: sem log em arquivo
    # (o script morre antes de abrir qualquer um), sem notificação, sem nada.
    # Um lock preso aqui mata a conferência em silêncio absoluto — foi o
    # suspeito nº 1 do sumiço de 14/08/2026, e não deu para confirmar
    # justamente porque não sobrou rastro.
    IDADE=$(( ($(date +%s) - $(stat -f %m "$LOCK" 2>/dev/null || date +%s)) / 60 ))
    log "já há execução em andamento (lock de ${IDADE}min) — abortando"
    avisar_falha "conferência de $DIA não rodou: lock de ${IDADE}min em $LOCK. Se não houver processo rodando, apague o lock."
    exit 30
  fi
fi
trap 'registrar_status; rm -rf "$LOCK"' EXIT

log "conferência do dia $DIA"

# ── 1) ERP ───────────────────────────────────────────────────────────────────
# Roda o pipeline que já existe: coleta o Microvix, publica o painel e faz push.
#
# PULA_ERP=1 existe só para DEPURAR as etapas seguintes sem esperar 3 min de
# coleta — e sem disputar o ~/.claude/microvix-profile com a precificação, que
# roda de 15 em 15 min em dia útil. Nunca usar no agendamento: sem o ERP do dia,
# a conciliação cruza contra dado velho.
if [ "${PULA_ERP:-0}" = "1" ]; then
  log "⚠️ PULA_ERP=1 — pulando a atualização do ERP (modo depuração)"
  ERP=0
else
  log "atualizando o ERP..."
  bash "$REPO/atualizar_conferencia_caixa.sh" > $HOJE_LOG-erp.log 2>&1
  ERP=$?

  # exit 30 = lock: OUTRA execução do ERP está rodando agora. Isso não é falha —
  # é justamente alguém buscando o dado que a gente quer. Esperar e tentar de
  # novo é o certo; abortar joga fora a conferência do dia por um detalhe de
  # concorrência.
  #
  # Aconteceu em 07/08/2026: as tarefas da noite anterior (20:40 e a repescagem
  # das 21:35) não rodaram porque o Claude estava fechado e dispararam de manhã,
  # no primeiro lançamento, em cima da nossa das 07:20. As três brigaram pelo
  # mesmo lock, a nossa perdeu e o Athila ficou sem o resumo.
  ESPERA=0
  while [ $ERP -eq 30 ] && [ $ESPERA -lt 20 ]; do
    ESPERA=$((ESPERA + 1))
    log "  ERP ocupado por outra execução — aguardando 60s (${ESPERA}/20)"
    sleep 60
    bash "$REPO/atualizar_conferencia_caixa.sh" > $HOJE_LOG-erp.log 2>&1
    ERP=$?
  done
  [ $ERP -eq 0 ] && [ $ESPERA -gt 0 ] && log "  ERP liberado após ${ESPERA} min de espera"
fi
# ⚠️ Falha de PUBLICAÇÃO não é falha de DADO. Em 17/11/2026 a coleta e o build
# do ERP foram bem às 08:22 e só o `git push` deu timeout de rede — mesmo assim
# a rotina abortou e o dia 16/11 ficou sem conferência. A conciliação lê o JSON
# local; o GitHub Pages é só vitrine. Se o dado do dia está lá, segue.
if [ $ERP -ne 0 ]; then
  RAW_DIA=$($NODE -e "const D=require(process.argv[1]);const d=new Date(D.geradoEm);const z=n=>String(n).padStart(2,0);console.log(d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate()))" "$REPO/conferencia_caixa_raw.json" 2>/dev/null)
  if [ "$RAW_DIA" = "$(date +%Y-%m-%d)" ]; then
    log "ERP saiu com $ERP, mas o dado de hoje ESTÁ coletado — provável falha de push. Seguindo."
    avisar_falha "o painel nao foi publicado hoje (ERP exit $ERP), mas a conferencia de $DIA foi feita com o dado local"
    ERP=0
  fi
fi
if [ $ERP -ne 0 ]; then
  # Sem ERP do dia, conciliar produziria "cobrança sem venda" para o dia todo —
  # alarme falso pior que silêncio. Para aqui.
  log "ERRO: pipeline do ERP saiu com $ERP — abortando (não dá para conciliar contra dado velho)"
  tail -5 $HOJE_LOG-erp.log
  avisar_falha "ERP não atualizou (exit $ERP) — conferência de $DIA não rodou"
  exit 10
fi
log "ERP ok"

# ── 2) InfinitePay ───────────────────────────────────────────────────────────
mkdir -p "$ARQ"
# Limpa SÓ os arquivos do dia que vai ser conciliado. O motor precisa de um dia
# por vez (sobra de ontem faria ele conciliar dois dias e contar movimento
# repetido), mas apagar a pasta INTEIRA destrói coleta feita por fora.
# ⚠️ Aconteceu em 29/10/2026: 20 dias da L4, recém-coletados à mão com o token
# do portal da Caixa, foram varridos por esta linha quando a rotina diária
# entrou na etapa de coleta — e o token só pode ser digitado por uma pessoa.
DD_LIMPA="$(echo "$DIA" | cut -d- -f3)-$(echo "$DIA" | cut -d- -f2)"
rm -f "$ARQ"/*"$DD_LIMPA".csv
FALHAS=""
for L in $LOJAS; do
  log "coletando InfinitePay $L..."
  if ! $NODE "$SCRIPTS/coleta_infinitepay.mjs" "$L" "$DIA" >> $HOJE_LOG-infinitepay.log 2>&1; then
    FALHAS="$FALHAS $L"
    log "  FALHA na $L (ver $HOJE_LOG-infinitepay.log)"
  fi
done
if [ -n "$FALHAS" ]; then
  # Sessão expirada é o caso esperado: o acesso é por QR Code, não há re-login
  # automático possível. Avisa para alguém escanear — e segue com quem deu certo.
  avisar_falha "InfinitePay: sessão expirada nas lojas$FALHAS — a conferência de $DIA não pôde ser feita" "no Mac, rode: node ~/Desktop/claude/dashboard-equipe/scripts/infinitepay_sessao.mjs login e escaneie o QR no app"
fi
# ── 2b) L4 · Azulzinha da Caixa ──────────────────────────────────────────────
# ⚠️ Este coletor abre JANELA VISÍVEL por ~30s. Não é escolha estética: o portal
# é protegido por Radware Bot Manager e devolve CAPTCHA para navegador headless.
# Falha aqui não derruba a conferência das outras três — a L4 simplesmente fica
# de fora do dia, e o aviso diz isso.
log "coletando Azulzinha L4..."
if ! $NODE "$SCRIPTS/coleta_azulzinha.mjs" "$DIA" >> $HOJE_LOG-azulzinha.log 2>&1; then
  log "  FALHA na L4 (ver $HOJE_LOG-azulzinha.log)"
  avisar_falha "Azulzinha: não consegui coletar a L4 em $DIA — as outras lojas seguem normalmente" "no Mac, rode: node ~/Desktop/claude/dashboard-equipe/scripts/azulzinha_sessao.mjs login"
fi

if [ -z "$(ls -A "$ARQ"/*.csv 2>/dev/null)" ]; then
  log "ERRO: nenhum arquivo coletado — nada a conciliar"
  exit 10
fi

# ── 2c) tira o que não é venda ───────────────────────────────────────────────
# Aporte de capital, transferência entre contas e afins existem de verdade na
# adquirente mas não têm venda no ERP — apareceriam como "cobrança sem venda" e
# mandariam o Athila caçar dinheiro que está no lugar. Regras em
# ~/.claude/caixa-exclusoes.json, casamento estrito por loja+dia+valor.
$NODE "$SCRIPTS/caixa_exclusoes.mjs" 2>&1 | tee -a "$HOJE_LOG-exclusoes.log"

# ── 3+4) conciliação + histórico cifrado ─────────────────────────────────────
log "conciliando..."
RES="$HOJE_LOG-resumos.json"
# ⚠️ Passa os arquivos DO DIA, nunca --dir na pasta inteira. Até 29/10/2026 a
# rotina apagava todos os CSVs antes de coletar, então "a pasta" era "o dia" e
# --dir funcionava. Quando a limpeza passou a ser por dia (para não destruir
# coleta feita à mão), a pasta virou um histórico — e o --dir passou a conciliar
# SEMANAS de uma vez: em 09/11/2026 gravou registros de 150 KB rotulados como
# 30/10 e 28/10 numa rodada que era do dia 08/11. Conferência de dia nenhum.
if ! $NODE "$SCRIPTS/conciliar_headless.mjs" "$ARQ"/*"$DD_LIMPA".csv --salvar --json "$RES" > $HOJE_LOG-conciliacao.log 2>&1; then
  log "ERRO na conciliação"; tail -8 $HOJE_LOG-conciliacao.log
  avisar_falha "conciliação de $DIA falhou"
  exit 20
fi
cat $HOJE_LOG-conciliacao.log
# ⚠️ Marca o sucesso AQUI: a conferência está feita e guardada. Antes ficava no
# fim, depois do envio — e com o número do WhatsApp recolhido pela Meta toda
# rodada terminava em exit 40, então o contador dizia "17 DIAS SEM CONFERÊNCIA"
# enquanto o painel tinha os cinco dias da semana. Alarme que exagera vira ruído
# tão rápido quanto alarme que falta. Falta de AVISO é outro problema e tem o
# seu próprio aviso.
date +%Y-%m-%d > "$LOGDIR/ultimo_sucesso.txt"

# ── 5) aviso ─────────────────────────────────────────────────────────────────
log "avisando..."
# ⚠️ NÃO transformar isto em `if ! comando | tail`: num pipeline o `$?` é o do
# ÚLTIMO comando (o tail, que sempre dá 0), então a falha do envio passava
# despercebida e a rotina terminava com "pronto" e exit 0. Descoberto no
# primeiro teste ponta a ponta (05/08/2026): o WhatsApp recusou por template
# ainda não aprovado e mesmo assim o pipeline se declarou bem-sucedido.
# Justamente o modo de falha que esta rotina existe para não ter: ninguém
# avisado e ninguém sabendo disso.
$NODE "$SCRIPTS/aviso_caixa.mjs" "$RES" "$DIA" > $HOJE_LOG-aviso.log 2>&1
AV=$?
tail -4 $HOJE_LOG-aviso.log
if [ $AV -eq 3 ]; then
  # Enfileirado sem template aprovado: a Meta aceita e descarta em silêncio se a
  # janela de 24h estiver fechada. Não é sucesso nem falha — é "não dá para
  # saber", e dizer "pronto" aqui seria a mesma mentira de 06/08/2026.
  log "AVISO: resumo enfileirado, mas a entrega NÃO é garantida (sem template aprovado)"
  avisar_falha "resumo de $DIA foi enfileirado no WhatsApp, mas pode não chegar — template ainda não aprovado"
elif [ $AV -ne 0 ]; then
  log "ERRO: o resumo NÃO foi enviado"
  avisar_falha "conferência de $DIA rodou, mas o resumo não chegou em você"
  exit 40
fi

# HEARTBEAT (10/12/2026): marca que o resumo REALMENTE saiu. O watchdog externo olha a idade
# deste arquivo — sem ele, uma recusa da Meta deixava a entrega morta em silêncio (foi o que
# aconteceu com o relatório de vendedores: 5 semanas sem chegar e nenhum alerta). Só é tocado
# no caminho de sucesso; o enfileirado sem template (AV=3) NÃO toca, porque ali a entrega não
# é garantida e marcar seria repetir a mentira que o próprio script evita acima.
[ $AV -eq 0 ] && date "+%Y-%m-%d %H:%M $DIA" >> "$HOME/.claude/caixa_aviso_enviado.txt"

CONCLUIU=1

log "pronto."
exit 0
