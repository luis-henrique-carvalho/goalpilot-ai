# 01: Persistência relacional de marcos e desafios + migração limpa + domínio

**What to build:** Migrar o **Learning Roadmap** do blob `content_json` para tabelas relacionais normalizadas de **Milestones** e **Challenges** com linhagem de propostas (`parent_proposal_id`) e metadados operacionais, mantendo criação, listagem, aprovação, clonagem para proposta de alteração, edição manual e limpeza de histórico funcionando sem perda de dados sobre o PostgreSQL real. Inclui a atualização canônica do glossário de domínio e do registro arquitetural (ADR 0003).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `GLOSSARY.md` documenta os termos canônicos consolidados (`Milestone`, `Diagnostic Brief`, `Exit Proof`) e `docs/adr/0003-roadmap-pipeline-and-relational-schema.md` registra a evolução parcial do ADR 0002 (normalização relacional removendo `content_json` e pipeline com `step.ai.wrap` + `Output.object`).
- [ ] Schema Drizzle define `learning_roadmap_milestone` e `learning_roadmap_challenge` com chaves estrangeiras em cascata, índices por proposta/ordem e colunas pedagógicas v2, além de `parent_proposal_id`, `pedagogical_summary` e `generation_metadata_json` em `learning_roadmap_proposal`, removendo `content_json`.
- [ ] Migration SQL realiza backfill seguro de qualquer `content_json` existente para as novas tabelas antes de remover a coluna `content_json`.
- [ ] Todos os fluxos existentes do **Learning Roadmap** (geração/salvamento de proposta, leitura da última versão e histórico, aprovação transacional com verificação de capacidade compartilhada no **Study Schedule**, cópia de roteiro vigente para rascunho preservando pré-requisitos e edição manual) leem e gravam exclusivamente nas tabelas normalizadas mantendo ordem explícita e locks `FOR UPDATE`.
- [ ] Testes unitários, de integração em Postgres real e seeders de `e2e/roadmap.spec.ts` passam utilizando as novas tabelas normalizadas.
