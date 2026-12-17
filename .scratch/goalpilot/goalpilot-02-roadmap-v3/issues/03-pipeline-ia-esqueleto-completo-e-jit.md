# 03: Pipeline IA de esqueleto completo, enriquecimento JIT e Coach apenas na Prévia

**What to build:** Evoluir o workflow durável de geração para produzir todos os **Milestones** e o esboço completo de **Challenges** até o prazo final da meta (pré-hidratando a abertura da jornada), adicionar enriquecimento sob demanda (Just-in-Time) ao abrir sessões futuras e restringir o **Coach** exclusivamente à **Roadmap Preview** antes da confirmação.

**Blocked by:** 01: Schema relacional v3, limpeza de legado e modelagem de domínio

**Status:** ready-for-agent

- [ ] Pipeline assíncrono no Inngest (`executeRoadmapGeneration`) gera todos os **Milestones** acíclicos até a data-alvo e distribui o esboço completo dos **Challenges** (`weekNumber`, `dayNumber`, `scheduledDateLabel`, `title`, `modality`, `durationMinutes`, `focusSummary`, `isReference`) respeitando a capacidade recorrente menos outras metas ativas, pré-hidratando os primeiros desafios (`jitGenerated = true`) e mantendo `jitGenerated = false` para sessões futuras.
- [ ] Verificação determinística valida aciclicidade, datas monotônicas, orçamento semanal, presença de **Reference Challenge** quando `baselineStatus === "pending"`, e URLs seguras obtidas apenas de busca web real (com fallback seguro para `searchQuery`).
- [ ] Serviço e Server Action de detalhamento JIT geram e persistem de forma idempotente (`Output.object`) `conceptBriefing`, `commonPitfalls`, `steps` (somando exatamente `durationMinutes`), `deliverable`, `hint`, `workedExample`, `selfCheckRubric` e `resources` na primeira abertura de qualquer sessão futura com `jitGenerated === false`.
- [ ] Endpoint do **Coach** (`/api/goals/[goalId]/roadmap/coach`) opera exclusivamente sobre propostas em prévia (`status === "completed"`), aplica o ajuste validado diretamente na prévia e rejeita qualquer solicitação sobre roteiro confirmado (`active`), sem auto-clonagem.
- [ ] Testes de integração (com LLM determinística mockada e Postgres real) cobrindo geração do esqueleto completo, enriquecimento JIT idempotente e bloqueio do Coach após ativação passam integralmente.
