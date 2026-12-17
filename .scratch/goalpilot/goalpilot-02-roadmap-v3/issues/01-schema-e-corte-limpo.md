# 01: Schema relacional v3, limpeza de legado e modelagem de domínio

**What to build:** Atualizar o modelo de dados relacional para suportar o esqueleto completo da jornada, estado Just-in-Time (JIT) por sessão, cursor linear de progresso e prova final da meta, removendo fluxos e tabelas legadas de edição manual, clonagem de versões ativas e tópicos marcados manualmente (`masteredTopics`), com documentação de domínio consolidada.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `GLOSSARY.md`, `docs/adr/0004-linear-jit-roadmap-and-locked-execution.md` e `DESIGN.md` refletem o ciclo Prévia (Coach) → Execução Travada (Fita de Capítulos + Estúdio 7/5 + JIT).
- [ ] Migration `0007` aplicada sobre `0000`–`0006` sem quebrar bancos limpos ou de teste: remove `learning_roadmap_mastered_topic` e `parent_proposal_id`; adiciona `progress_day_index`, `final_proof_taken` e `final_proof_score` em `learning_roadmap_proposal`; adiciona `week_number`, `day_number`, `scheduled_date_label`, `modality`, `focus_summary`, `jit_generated`, `completed` e `completed_note` em `learning_roadmap_challenge`.
- [ ] Serviços de edição manual de nós, clonagem/cópia de roteiro ativo, histórico de múltiplas versões e toggles de `masteredTopics` são removidos do backend e das Server Actions.
- [ ] Aprovação transacional trava a proposta em `active` respeitando capacidade compartilhada no **Study Schedule** e inicializa `progress_day_index = 0`.
- [ ] Nova ação/serviço de conclusão de sessão marca `completed = true`, grava nota opcional, avança `progress_day_index` atomicamente e permite registrar a prova final quando todas as sessões estiverem concluídas.
- [ ] Testes de integração em Postgres real cobrem criação do esqueleto, bloqueio de mutação após ativação, avanço de cursor e registro da prova final.
