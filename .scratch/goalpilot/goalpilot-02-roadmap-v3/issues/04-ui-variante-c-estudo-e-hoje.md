# 04: Interface Variante C (`Fita + Estúdio 7/5`), Estudo Focado e Tela `Hoje`

**What to build:** Implementar em produção a experiência visual aprovada na Variante C do protótipo (`prototype/goalpilot-roadmap-v3`, `ad24ac8`) usando componentes Shadcn UI e tokens de `DESIGN.md`: banner de ajuste com **Coach** apenas na **Roadmap Preview**, Fita de Capítulos + Estúdio `7/5` no roteiro ativo, gavetas `Sheet` de marco e agenda, vista focada de estudo `8/4` com loading JIT e conclusão, e tela **Hoje** (`/dashboard`) consolidada.

**Blocked by:** 02: Navegação unificada (`Hoje` + `Metas e Roteiros`) e Criação de Meta em 3 passos, 03: Pipeline IA de esqueleto completo, enriquecimento JIT e Coach apenas na Prévia

**Status:** ready-for-agent

- [ ] Na fase de prévia (`status === "completed"`), exibe o banner do **Coach** com campo de ajuste, presets rápidos, resposta do Coach e CTA único **Confirmar e iniciar roteiro**; após confirmar (`active`), todo controle de ajuste, edição ou versionamento desaparece.
- [ ] Roteiro ativo renderiza a Variante C: **Fita de marcos** horizontal com pino carmim (`--fita`) no marco atual, bloqueio visual de marcos com pré-requisito pendente e card de **Prova final**; Estúdio `7/5` com pôster da **Próxima sessão** no único bloco cheio `--acao`, lista de sessões do marco atual, ritmo global e **Pendências** para retomar.
- [ ] Clicar em qualquer marco abre a gaveta lateral `Sheet` (`<= 440px`) com progresso, competência, `exitProof`, tópicos previstos e ações de sessão; clicar em `Agenda` abre a gaveta da **Study Schedule** compartilhada.
- [ ] Clicar em **Iniciar** / **Abrir** / **Retomar** abre a vista focada de estudo (`8/4` com `.caderno-pautado`, roteiro cronometrado, exemplo comentado, checklist interativo de rubrica, nota opcional e CTA **Concluir sessão e avançar**), exibindo feedback de preparação JIT quando necessário e atualizando o progresso linear ao concluir.
- [ ] Tela **Hoje** (`/dashboard`) renderiza o pôster de decisão `8/4` com a próxima sessão da meta ativa e lista lateral com progresso real das metas; paridade estrita `en` / `pt-BR` e testes de componente Vitest passando.
