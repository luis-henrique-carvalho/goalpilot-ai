# 04: Cockpit, Mapa com pré-requisitos e Modo Estudo Focado (Variante C)

**What to build:** Atualizar a interface de **Learning Roadmap** seguindo o layout aprovado na **Variante C** do protótipo (`prototype/goalpilot-02-roadmap-v2-ui`, commit `1c8d7af`): Mapa/Lista em visão geral acompanhados de rail com **Diagnostic Brief** e capacidade semanal, arestas visuais de pré-requisito entre **Milestones**, criação e remoção manual de **Milestones** em rascunho e **Modo Estudo Focado com Breadcrumb** (`1. Aprender → 2. Praticar → 3. Verificar`) no lugar do modal fechável acidentalmente.

**Blocked by:** 01: Persistência relacional de marcos e desafios + migração limpa + domínio, 03: Pipeline IA durável em 3 etapas com busca web nativa e Crítico Pedagógico

**Status:** ready-for-agent

- [ ] Mapa React Flow preserva nós compactos (`w-60`) sem sobreposição, exibe sinalização de horas estimadas e **Reference Challenge**, e desenha arestas direcionadas de pré-requisito entre **Milestones**.
- [ ] Clicar em qualquer **Milestone** ou **Challenge** no Mapa ou na Lista abre o **Modo Estudo Focado** inline (sem `<Dialog>` com backdrop que feche ao clicar fora ou apertar `Esc`), com breadcrumb (`← Voltar ao Mapa/Lista → Marco → Aula`), navegação `← Anterior | Próxima →` e rail lateral com as sessões da semana.
- [ ] Modo Estudo Focado renderiza toda a profundidade v2 em 3 abas (`1. Aprender`: mini-aula, armadilhas comuns e leitura dirigida; `2. Praticar`: passos com código/prompt inicial e checkpoint, dica e exemplo comentado; `3. Verificar`: entregável com restrições e rubrica interativa "feito bem vs. feito raso") e para **Milestones** exibe contexto, competência-alvo, sub-habilidades com erros típicos, toggles `"Já domino"` e critérios de saída.
- [ ] Edição manual em proposta `pending` permite adicionar e remover **Milestones** (remanejando/protegendo desafios vinculados e atualizando estado de alterações não salvas) além de editar desafios sem quebrar proteções de capacidade compartilhada.
- [ ] Paridade estrita de chaves/placeholders entre `messages/en/goals.json` e `messages/pt-BR/goals.json` e suíte E2E desktop + mobile (`390x844`) atualizada e verde.
