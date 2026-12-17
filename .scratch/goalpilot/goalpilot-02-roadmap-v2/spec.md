# GoalPilot AI · 02 v2 · Roadmap Pedagógico Profundo, Pipeline Estruturado e Ajuste com Coach

**Especificação para confirmação de escopo** · [Pesquisa de diagnóstico](../goalpilot-02-roadmap/research.md) · [Especificação anterior (02 v1)](../goalpilot-02-roadmap/spec.md) · [PRD](../PRD/prd.md) · [Plano de custos](../PRD/custos.md) · [Glossário](../../../GLOSSARY.md)

**Dependências:** [01 · Diagnóstico inicial](../goalpilot-01-diagnostico/spec.md)
**Protótipo UI validado:** branch `prototype/goalpilot-02-roadmap-v2-ui` (`1c8d7af`, **Variante C aprovada**: Cockpit + Modo Estudo Focado com Breadcrumb em 3 fases)
**Desbloqueia:** [03 · Hoje, desafios e conversa com o coach](../goalpilot-03-hoje/spec.md), [04 · Relato de prática e desempenho](../goalpilot-04-progresso/spec.md), [05 · Revisão semanal e replanejamento](../goalpilot-05-revisao/spec.md)

---

## 1. Problema e Motivação

A implementação inicial da Etapa 02 entregou fluxos sólidos de agenda compartilhada, aprovação e visualização em Mapa/Lista, mas o **conteúdo gerado do Learning Roadmap ficou raso demais** em relação ao núcleo de valor do GoalPilot AI:

1. **Perda de contexto na entrada:** A conversa do **Diagnostic** (Etapa 01) era descartada ao salvar a **Learning Goal**, deixando para o gerador apenas 7 campos curtos — sem ferramentas/stack preferida, travas relatadas ou restrições de contexto.
2. **Subestimação da agenda recorrente:** O gerador recebia apenas os dias restantes da semana atual ao montar o roadmap completo até a data-alvo, cegando o planejamento dos marcos para a capacidade semanal real do aprendiz.
3. **Geração de 1 passo sem rigor pedagógico:** Um único prompt simples em `gpt-4o-mini` retornava JSON via texto livre sem schema estrito no provedor, produzindo marcos genéricos e desafios sem passo a passo acionável, entregável concreto, dica, exemplo guiado, rubrica de autoavaliação ou materiais verificados.
4. **Persistência monolítica:** Toda a árvore do roteiro ficava em um único blob JSON (`content_json`), dificultando evolução incremental, vínculo com versões anteriores e consumo relacional por `03-hoje` e `05-revisao`.
5. **Falta de ajuste conversacional pontual:** Para corrigir um dia ou um marco específico, o usuário precisava editar manualmente formulário por formulário ou regenerar o roteiro inteiro do zero.

Esta especificação define a reformulação completa (**`goalpilot-02-roadmap-v2`**) para tornar o **Learning Roadmap** concreto, acionável, verificável e claramente superior a um prompt genérico de chat.

---

## 2. Decisões Fechadas de Produto e Arquitetura

| Eixo | Decisão Confirmada |
| :--- | :--- |
| **Escopo de Contexto (01 + 02)** | Capturar `DiagnosticBrief` estruturado na Etapa 01, exibi-lo de forma enxuta/editável no resumo da meta e enviá-lo junto com o **Study Schedule** semanal recorrente completo e `baselineStatus` para o gerador da Etapa 02. |
| **Profundidade do Modelo Pedagógico** | **Marcos (Milestones):** contexto no arco da meta (`whyThisPhaseNow`), objetivo de competência (`competencyGoal`), pré-requisitos entre marcos, duração em semanas e horas estimadas, sub-habilidades estruturadas (`subSkills`: o que dominar + erro típico de iniciante) e prova de saída com critérios objetivos (`exitProof` + `exitCriteria[]`).<br>**Desafios da Semana (Challenges):** justificativa personalizada (`whyItMatters`), mini-aula conceitual com modelo mental (`conceptBriefing`), armadilhas comuns e como evitar (`commonPitfalls[]`), passos cronometrados com código/prompt inicial e checkpoint (`steps[]`), entregável concreto com restrições (`deliverable`), dica curta (`hint`), exemplo análogo comentado linha a linha (`workedExample`), rubrica "feito bem vs. feito raso" (`selfCheckRubric[]`), flag de **Reference Challenge** e leitura dirigida com fontes verificadas. |
| **Pipeline de Geração (Inngest + AI SDK)** | Workflow durável em 3 estágios (**Arquiteto de Marcos → Curador Web + Designer da Semana → Verificador Simbólico + Crítico Pedagógico**) usando `step.ai.wrap` + Vercel AI SDK `Output.object` (schema estrito no provedor) com no máximo 1 reparo dirigido automático caso o Crítico reprove. |
| **Modelos Configuráveis por Etapa** | Tier mais capaz configurável via variáveis de ambiente para Arquiteto e Designer; modelo rápido/estruturado para Crítico e ajustes do Coach; fallback seguro para o provedor/modelo padrão já configurado. |
| **Baseline Pendente na Semana 1** | Quando `baselineStatus` for `"pending"`, a Semana 1 inclui automaticamente um **Reference Challenge** diagnóstico inicial alinhado ao `firstChallenge` e ao `successCriterion`. |
| **Materiais com Busca Web Nativa** | Utilizar busca web nativa dos provedores já integrados ao SDK (`googleSearch` no Gemini / `webSearch` em OpenAI e Anthropic) em etapa dedicada de curadoria, aplicando validação estrita de fontes + checagem leve de URL e fallback automático para termos de busca (`searchQuery`) offline/em erro — **proibindo URLs inventadas**. |
| **Persistência Relacional (Corte Limpo)** | Migrar para tabelas normalizadas dedicadas (`learning_roadmap_milestone` e `learning_roadmap_challenge`), backfill dos dados existentes na migration, remoção definitiva de `content_json` e adição de linhagem (`parent_proposal_id`) + metadados operacionais de geração. Atualizar seeders unitários e E2E para as novas tabelas. |
| **Ajuste Síncrono com o Coach** | Chat síncrono via Vercel AI SDK `Output.object` dentro da tela do Roadmap para ajustar um nó específico ou a semana inteira, com preview (`Aplicar no rascunho` / `Descartar`) antes de salvar no banco, clonagem automática para rascunho quando o roteiro exibido for o vigente e histórico da conversa em memória da sessão. |
| **UI Rica & Criação Manual** | Preservar cards compactos (`w-60`) no Mapa React Flow; adicionar arestas visuais de pré-requisito entre marcos; exibir toda a profundidade pedagógica nos detalhes (Modal do Mapa / Lista); permitir criar e remover **Marcos** manualmente na edição; preservar todos os seletores e garantias de capacidade existentes. |
| **Suíte de Qualidade (Eval)** | Entregar script automatizado de avaliação offline/CLI cobrindo 20 metas diversas com verificadores determinísticos e opção de LLM-as-Judge alinhada ao patamar `16/20` do PRD. |

---

## 3. Requisitos e Comportamento por Fluxo

### 3.1 Etapa 01 · Captura e Exibição do Briefing do Diagnóstico (`DiagnosticBrief`)

1. O **Coach** do Diagnóstico conduz a conversa mantendo o fluxo natural atual e preenche, além dos 7 campos obrigatórios da meta, o objeto estruturado opcional `DiagnosticBrief`:
   - `toolsOrStack`: ferramentas, linguagens, materiais ou plataforma que o aluno já usa ou escolheu.
   - `blockers`: dificuldades específicas, erros frequentes ou travas declaradas.
   - `studyPreferences`: preferências de formato (ex.: projetos práticos, drills curtos, revisão guiada).
   - `constraints`: limitações práticas (ex.: sem acesso a computador em certos dias, ambiente silencioso).
   - `notes`: síntese curta complementar.
2. O resumo da meta na criação e edição exibe esses detalhes de maneira enxuta e opcional, permitindo corrigir ou complementar antes de confirmar a meta ou gerar o roteiro.
3. Metas já existentes no banco sem `DiagnosticBrief` continuam válidas e geram roteiros normalmente sem erro.

### 3.2 Etapa 02 · Pipeline Durável de Geração do Roadmap (Inngest)

Cada geração dispara um workflow durável com isolamento por `proposalId` e rastreamento agregado de tokens/custo operacional por execução:

1. **Etapa 1 · Arquiteto de Marcos (`architect-milestones`):**
   - Recebe a meta completa, `DiagnosticBrief`, `masteredTopics` já marcados pelo usuário, data-alvo e a **capacidade recorrente completa da semana** (`mondayMinutes`..`sundayMinutes`).
   - Produz `pedagogicalSummary` e a sequência de marcos até a data-alvo com `competencyGoal`, `exitProof`, `estimatedHours`, lista de sub-habilidades (`topics`) e `prerequisiteIndexes/Ids`.
   - Uma camada determinística valida aciclicidade dos pré-requisitos, ordenação temporal até a data-alvo e coerência básica com a carga horária semanal recorrente.

2. **Etapa 2 · Curadoria Web + Designer de Sessões da Semana:**
   - **Subetapa 2a (`curate-study-resources`):** Consulta a ferramenta de busca nativa do provedor de IA ativo (Gemini `googleSearch` / OpenAI `webSearch` / Anthropic `webSearch`) com base no marco inicial, `DiagnosticBrief.toolsOrStack` e idioma do usuário (`en` ou `pt-BR`). Extrai apenas fontes reais presentes na resposta de citações do provedor (opcionalmente verificadas via requisição HTTP segura com timeout curto e proteção contra SSRF). Se a busca não estiver disponível, falhar ou não retornar fontes válidas, segue sem abortar usando orientações de busca (`searchQuery`).
   - **Subetapa 2b (`design-week-challenges`):** Recebe os marcos aprovados na Etapa 1, o catálogo verificado de URLs da Subetapa 2a, o `baselineStatus`, o `firstChallenge`, `masteredTopics` e os **slots reais disponíveis na semana-alvo** (agenda recorrente menos minutos já ocupados por outras metas ativas).
   - Para evitar compressão e perda de profundidade nos últimos dias da semana, o detalhamento dos desafios da semana pode dividir o planejamento de slots da semana da geração profunda por sessão (garantindo orçamento de tokens dedicado para `conceptBriefing`, `commonPitfalls[]`, `steps[]` com código/prompt inicial e `checkpoint`, `workedExample` comentado, `deliverable` com restrições, `selfCheckRubric[]` "bom vs. raso" e leitura dirigida `focusSection`/`whyReadThis`).
   - Quando `baselineStatus === "pending"`, o primeiro desafio da semana é marcado obrigatoriamente como **Reference Challenge** focado em aferir o ponto de partida real do usuário.

3. **Etapa 3 · Verificador Simbólico + Crítico Pedagógico (`verify-and-critique`):**
   - **Verificador Simbólico (código determinístico):**
     - Impede qualquer data fora da janela da semana ou em dia sem minutos livres.
     - Impede estouro da capacidade restante considerando outras metas ativas.
     - Garante consistência aritmética: `soma(steps[].minutes) === durationMinutes`.
     - Remove qualquer URL em `resources[]` que não corresponda estritamente às URLs reais retornadas pela Subetapa 2a (mantendo `searchQuery` como fallback seguro).
     - Garante presença do desafio diagnóstico inicial quando `baselineStatus === "pending"`.
     - Detecta omissões estruturais (passos vazios, entregável genérico, tópicos já dominados repetidos como conteúdo inédito).
   - **Crítico Pedagógico (chamada LLM estruturada independente):**
     - Avalia alinhamento com a meta e com `DiagnosticBrief`, progressão didática na semana, concretude dos entregáveis e clareza da rubrica de autoavaliação.
   - **Reparo dirigido limitado:** Se o Verificador Simbólico ou o Crítico encontrar defeitos bloqueantes, dispara **no máximo 1 chamada de reparo dirigido** levando exatamente os erros encontrados para ajustar apenas os desafios problemáticos, revalidando antes da persistência final nas tabelas normalizadas.

### 3.3 Persistência Relacional Normalizada e Compatibilidade de Fluxo

1. **Modelo relacional:**
   - `learning_roadmap_proposal` mantém status (`generating`, `pending`, `active`, `archived`, `failed`), `weekStart`, `timezone`, `locale`, `parentProposalId` (rastreando de qual versão nasceu o rascunho ou a clonagem), `pedagogicalSummary`, `generationMetadataJson`, e deixa de armazenar `content_json`.
   - `learning_roadmap_milestone` pertence em cascata a `learning_roadmap_proposal` e armazena ordem explícita (`orderIndex`), dados de marco (`title`, `description`, `whyThisPhaseNow`, `targetDate`, `durationWeeks`, `estimatedHours`, `competencyGoal`, `exitProof`, `exitCriteriaJson`, `subSkillsJson`, `topicsJson`, `prerequisiteMilestoneIdsJson`).
   - `learning_roadmap_challenge` pertence em cascata a `learning_roadmap_proposal` e `learning_roadmap_milestone`, armazenando ordem explícita (`orderIndex`), agendamento (`date`, `durationMinutes`), resumo compatível (`title`, `instructions`, `completionCriterion`) e profundidade pedagógica completa (`whyItMatters`, `conceptBriefingJson`, `commonPitfallsJson`, `stepsJson`, `deliverableJson`, `hint`, `workedExampleJson`, `selfCheckRubricJson`, `resourcesJson`, `isReferenceChallenge`).
2. **Transações e locks:** Todos os fluxos de geração, cópia (`Proposta de alteração`), edição manual e aprovação mantêm a ordem estrita de lock `FOR UPDATE` (`learningGoal → studySchedule → learningRoadmapProposal`), garantindo unicidade de proposta ativa e pendente por meta e consistência de capacidade cruzada entre metas.
3. **Domínio já marcado (`masteredTopics`):** Tópicos marcados como `"Já domino"` continuam sincronizados por `goalId` e passam a instruir tanto a geração de novas propostas quanto os ajustes do Coach para evitar retrabalho redundante.

### 3.4 Visualização Rica, Edição Manual e "Ajustar com o Coach"

1. **Cockpit de Visão Geral + Modo Estudo Focado (`Variante C` aprovada no protótipo `1c8d7af`):**
   - **Visão Geral (Cockpit):** Mapa React Flow (`w-60` compacto, sem sobreposição, arestas tracejadas verdes de pré-requisito entre marcos, badges de horas e Desafio de Referência) ou Lista em Acordeão ao centro, acompanhados de barra superior do Coach e rail lateral fixa com `Briefing do Diagnóstico` e capacidade diária da semana.
   - **Modo Estudo Focado com Breadcrumb (sem modal para estudo):** Clicar em qualquer Marco ou Desafio abre o Modo Estudo Focado em largura plena na área principal — impossível fechar sem querer por clique fora ou `Esc` — com breadcrumb (`← Voltar ao Mapa/Lista → Marco → Aula`), navegação `← Anterior | Próxima →`, atalho lateral de sessões da semana e 3 abas progressivas para os desafios: **`1. Aprender`** (mini-aula + armadilhas comuns + leitura dirigida), **`2. Praticar`** (passos cronometrados com código/prompt inicial e checkpoint + dica e exemplo análogo comentado) e **`3. Verificar`** (entregável com restrições + rubrica interativa "feito bem vs. feito raso").
   - Abrir um Marco exibe contexto ("por que agora"), competência-alvo, sub-habilidades com erros típicos e toggle `"Já domino"`, critérios de saída e lista clicável de suas aulas.
2. **Edição Manual Ampliada:**
   - Em modo rascunho (`pending`), o usuário pode adicionar, editar e remover **Marcos** (com proteção automática ao remover marcos que tenham desafios vinculados ou remanejamento claro) além de editar desafios e seus campos pedagógicos sem perder compatibilidade com os controles rápidos (`Título`, `Duração`, `Instruções`, `Critério de conclusão`).
3. **"Ajustar com o Coach" (Síncrono em Rascunho):**
   - Usuário envia uma solicitação em linguagem natural (escopo: semana inteira, um marco selecionado ou um desafio selecionado).
   - Se estiver visualizando o **roteiro vigente** (`active`), o sistema clona automaticamente para uma proposta em rascunho (`pending`) preservando o roteiro ativo intacto antes de aplicar o preview.
   - A resposta do Coach retorna explicação curta + conjunto estruturado de alterações validadas em schema e capacidade de agenda, exibidas em **preview (`Aplicar no rascunho` / `Descartar`)**. Só após aplicar e salvar (usando os controles existentes de rascunho) o banco é atualizado.
   - O histórico de mensagens dessa conversa permanece em memória durante a sessão na página (sem criar tabela própria de chat nesta etapa).

### 3.5 Alterações de Documentação de Domínio Planejadas para a Implementação

Na execução desta entrega (na branch dedicada), serão atualizados os documentos canônicos conforme as regras do repositório:
- **`GLOSSARY.md`:** Inclusão de termos canônicos consolidados (**Milestone / Marco**, **Diagnostic Brief / Briefing do Diagnóstico** e **Exit Proof / Prova de Saída**) caso aprovados junto à entrega.
- **`docs/adr/`:** Novo registro arquitetural (`0003`) documentando a evolução parcial sobre o `ADR 0002` (substituição de `step.ai.infer` em texto livre por workflow em etapas com `step.ai.wrap` + Vercel AI SDK `Output.object` + busca nativa e normalização relacional removendo `content_json`).

---

## 4. Invariantes Não-Negociáveis

1. **Capacidade compartilhada inviolável:** Nenhuma geração, ajuste do Coach, edição manual ou aprovação pode exceder os minutos disponíveis do dia somando os desafios ativos de outras metas.
2. **Roteiro vigente imutável em produção:** Pedidos de ajuste via Coach ou edição enquanto o usuário visualiza o roteiro `active` nunca modificam a versão ativa diretamente; geram ou reutilizam uma proposta `pending`.
3. **Zero links fabricados:** Nenhuma URL externa exibida ao usuário pode vir apenas de memória paramétrica do modelo sem constar nas fontes retornadas pela busca web verificada da execução.
4. **Integridade de passos:** Todo desafio gerado com `steps[]` deve manter a soma dos minutos dos passos coerente com `durationMinutes` após normalização determinística.
5. **Privacidade na telemetria:** Eventos em `learning_analytics_event` continuam registrando apenas contadores numéricos, flags categóricas, duração, provedor/modelo e códigos de erro — nunca texto livre de diagnóstico, marcos ou desafios.
6. **Preservação dos contratos de i18n e acessibilidade:** Paridade estrita de chaves e placeholders entre `en` e `pt-BR`, e manutenção dos papéis/rótulos acessíveis existentes nos fluxos de Mapa, Lista, Modal de Detalhes e edição.

---

## 5. Fronteiras de Teste (`Testing Seams`) e Suíte de Eval

1. **Fronteira Real vs. Determinística:**
   - **Real:** PostgreSQL local com Drizzle migrations (`up` com backfill e remoção de `content_json`), transações e locks `FOR UPDATE`, capacidade cruzada entre metas, funções e etapas do Inngest, validações simbólicas, interface React/Next.js e testes Playwright E2E em desktop e mobile.
   - **Mock Determinístico:** Chamadas remotas às APIs de LLM (`generateText`) e busca web nativa nos testes unitários, de integração e E2E, além de verificação opcional de conectividade HTTP isolada por interface mockável.
2. **Suíte de Avaliação de Qualidade (`Eval` CLI sob demanda):**
   - Conjunto de 20 casos representativos (programação, idiomas, exames, habilidades criativas, baseline pendente, tópicos dominados, restrições de agenda parciais/fim de semana e metas concorrentes).
   - Camada determinística obrigatória + avaliador LLM-as-Judge opcional sob demanda aferindo a meta de qualidade `>= 16/20` do PRD antes de alterações futuras de prompt.

---

## 6. Fora de Escopo (Explicitamente Adiado)

- Execução diária de sessões (`concluir`, `adiar`, `pular`) e tabela de histórico persistido de chat com Coach em produção -> **Etapa 03 (`03-hoje`)**.
- Relato estruturado de prática e histórico comparativo de **Reference Challenges** -> **Etapa 04 (`04-progresso`)**.
- Revisão semanal automatizada e replanejamento baseado em registros reais -> **Etapa 05 (`05-revisao`)**.
- Calibração de pesos de **Learning Credits** e limites de plano -> **Etapa 08 (`08-custos`)**, alimentada pelos novos dados de uso medido por etapa.
- Provedor externo dedicado de busca (ex.: Tavily/Serper) com chave extra no `.env` -> somente se a busca nativa dos provedores do SDK se mostrar insuficiente em avaliação prática.
