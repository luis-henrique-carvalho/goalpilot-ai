# 02: Navegação unificada (`Hoje` + `Metas e Roteiros`) e Criação de Meta em 3 passos

**What to build:** Simplificar a navegação autenticada removendo o item redundante `Nova meta` da barra lateral, unificar a página de Metas com a visualização direta do roteiro da meta ativa (com troca entre metas e gaveta da **Study Schedule** compartilhada) e substituir o formulário/chat pesado de criação de meta por um fluxo guiado em 3 passos que já dispara a **Roadmap Preview**.

**Blocked by:** 01: Schema relacional v3, limpeza de legado e modelagem de domínio

**Status:** ready-for-agent

- [ ] Barra lateral autenticada exibe apenas os dois destinos de trabalho (**Hoje** em `/dashboard` e **Metas e Roteiros** em `/goals`), mantendo Perfil e Assinatura no rodapé do usuário e removendo o item `Nova meta` da sidebar.
- [ ] Acessar **Metas e Roteiros** (`/goals`) exibe diretamente o roteiro da meta selecionada (com seletor em tabs quando há múltiplas metas, gaveta de **Agenda** compartilhada e botão `+ Nova meta`), mantendo estado vazio claro quando não há metas e preservação somente-leitura para não assinantes Pro.
- [ ] Fluxo `+ Nova meta` executa wizard guiado em 3 passos (`1. Objetivo e nível inicial` → `2. Dias da semana, duração por sessão e horizonte` → `3. Prova final com sugestão opcional da IA`) respeitando validação de **Study Schedule** e criando a **Learning Goal** já enfileirando a geração da **Roadmap Preview**.
- [ ] Rota legada `/goals/new` redireciona ou aciona o novo fluxo guiado sem quebrar bookmarks existentes, e `/goals/[goalId]/roadmap` abre diretamente a meta solicitada na mesma interface unificada.
- [ ] Paridade estrita de mensagens `en` e `pt-BR` e testes unitários/integração do wizard e das ações de criação passando.
