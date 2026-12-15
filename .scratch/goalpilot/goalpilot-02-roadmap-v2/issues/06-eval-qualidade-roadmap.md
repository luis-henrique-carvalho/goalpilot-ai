# 06: Suíte automatizada de Eval de qualidade (20 cenários / meta 16/20)

**What to build:** Construir uma suíte de avaliação reprodutível via CLI (`pnpm eval:roadmap`) para medir e proteger a qualidade pedagógica do novo pipeline de geração de **Learning Roadmap** em 20 metas representativas, combinando verificadores determinísticos de estrutura/agenda/grounding com avaliador opcional LLM-as-Judge alinhado à barra `>= 16/20` do PRD.

**Blocked by:** 03: Pipeline IA durável em 3 etapas com busca web nativa e Crítico Pedagógico

**Status:** ready-for-agent

- [ ] Dataset versionado contém 20 cenários diversos cobrindo programação, idiomas, exames, habilidades criativas, **Baseline** pendente, `masteredTopics` preenchidos, agendas restritas (ex.: apenas fim de semana ou semana já avançada) e minutos ocupados por metas concorrentes.
- [ ] Avaliador determinístico pontua e falha casos que violem capacidade compartilhada, soma de minutos dos passos, ausência de **Reference Challenge** quando `baselineStatus = "pending"`, repetição de tópicos dominados, links externos fora da fonte buscada ou campos pedagógicos vazios/rasos.
- [ ] Flag opcional (`--judge`) executa avaliação LLM-as-Judge com rubrica explícita (alinhamento diagnóstico, clareza da mini-aula, executabilidade dos passos e concretude do entregável), imprimindo relatório consolidado contra a meta `>= 16/20`.
- [ ] Script `eval:roadmap` registrado no `package.json` e verificado em modo offline/determinístico nos testes sem exigir chamada de rede externa no CI padrão.
