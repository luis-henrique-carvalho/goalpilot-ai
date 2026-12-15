# 02: Briefing estruturado do Diagnóstico na meta e resumo editável

**What to build:** Enriquecer a conversa de **Diagnostic** da Etapa 01 para capturar também um **Diagnostic Brief** estruturado opcional (ferramentas/stack, travas relatadas, preferências de estudo, restrições de rotina e nota complementar), persistir esse contexto na **Learning Goal** sem quebrar metas existentes e exibi-lo de forma enxuta e editável no resumo e edição da meta.

**Blocked by:** 01: Persistência relacional de marcos e desafios + migração limpa + domínio

**Status:** ready-for-agent

- [ ] Schema e migração adicionam `diagnostic_context_json` nullable em `learning_goal`; metas legadas sem esse campo continuam sendo lidas, editadas e usadas na geração normalmente.
- [ ] Output estruturado estrito do **Coach** no Diagnóstico (`Output.object`) extrai e normaliza `diagnosticContext` quando houver sinal na conversa, mantendo compatibilidade estrita do schema com OpenAI/Gemini e fixtures existentes.
- [ ] Card de resumo da **Learning Goal** e diálogo de edição exibem um bloco enxuto/opcional para visualizar ou ajustar o **Diagnostic Brief** sem alterar os seletores e comportamentos obrigatórios dos 7 campos principais.
- [ ] Telemetria (`learning_analytics_event`) continua livre de qualquer texto livre proveniente de `diagnosticContext`.
- [ ] Testes unitários, de integração e E2E de diagnóstico e edição de meta passam integralmente.
