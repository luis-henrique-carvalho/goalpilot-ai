# 05: Ajuste síncrono com o Coach no Roteiro (preview e auto-clonagem)

**What to build:** Permitir que o aprendiz converse com o **Coach** diretamente na barra do Cockpit ou dentro do **Modo Estudo Focado** (referência UI: `prototype/goalpilot-02-roadmap-v2-ui`, commit `1c8d7af`) para ajustar um **Challenge**, um **Milestone** ou a semana inteira de forma síncrona (`Output.object`), clonando automaticamente o roteiro vigente em proposta de alteração quando necessário e apresentando preview com destaque nos nós antes de aplicar no rascunho.

**Blocked by:** 01: Persistência relacional de marcos e desafios + migração limpa + domínio, 02: Briefing estruturado do Diagnóstico na meta e resumo editável, 04: Cockpit, Mapa com pré-requisitos e Modo Estudo Focado (Variante C)

**Status:** ready-for-agent

- [ ] Endpoint/ação autenticada recebe a solicitação, contexto completo da proposta, **Diagnostic Brief**, `masteredTopics` e disponibilidade líquida da semana (subtraindo outras metas ativas), respondendo com mensagem curta do **Coach** + patch estruturado validado via Vercel AI SDK `Output.object`.
- [ ] Se o aprendiz estiver visualizando o roteiro vigente (`active`), o primeiro pedido de ajuste clona automaticamente para uma proposta em rascunho (`pending`) com `parent_proposal_id` preenchido sem alterar a versão ativa.
- [ ] UI exibe banner de preview (`Aplicar no rascunho` / `Descartar`), destaca visualmente os nós afetados no Mapa, na Lista e na lista lateral de sessões, e aplica o patch somente no estado do rascunho mantendo histórico em memória da sessão e validação de capacidade antes do salvamento final no banco.
- [ ] Alterações sugeridas passam por verificação determinística de schema, soma dos minutos dos passos e limites diários de **Study Schedule** antes de serem aceitas.
- [ ] Testes integrados da rota/ação (mockando LLM de forma determinística e exercitando auto-clonagem no Postgres real) + cenário E2E de ajuste pelo Coach passando.
