# Pesquisa: Diagnóstico da Implementação Atual do Roadmap e Alternativas para Torná-lo o Core Concreto do GoalPilot AI

**Data:** 2026-12-14  
**Escopo:** Auditoria completa da implementação atual da Etapa 02 (`goalpilot-02-roadmap`), do handoff da Etapa 01 (`goalpilot-01-diagnostico`), da infraestrutura de IA/Inngest, da interface Mapa/Lista, do alinhamento com o PRD e etapas futuras (`03`–`09`), e pesquisa de alternativas pedagógicas e arquiteturais baseadas em fontes primárias.

---

## 1. Sumário Executivo

A percepção do produto está **tecnicamente confirmada pelo código**: enquanto a camada de visualização e edição manual recebeu uma evolução sólida (mapa mental com React Flow, lista em acordeão, painel de carga semanal entre metas, modais responsivos, proteção contra perda de edição e cópia de roteiro ativo), o **motor de geração e o modelo de dados do Roadmap** são estruturalmente rasos.

Na implementação atual, um roadmap inteiro é gerado por **uma única chamada de texto livre** ao modelo padrão **`gpt-4o-mini`** (`src/lib/ai/ai-models.server.ts:15-23`), sem JSON Schema no provedor, sem `retries` (`retries: 0` em `src/features/roadmap/server/roadmap-job.server.ts:200`), sem ferramentas/busca, com um **system prompt de 8 linhas** focado quase só em formato JSON/datas (`roadmap-job.server.ts:99-110`), alimentado por apenas **7 campos curtos** da meta (`roadmap-job.server.ts:80-88`) — sem o histórico do diagnóstico e **sem a agenda semanal recorrente completa** (recebe apenas os minutos restantes da semana atual).

O resultado é um schema mínimo onde cada marco tem apenas `{ title, description, targetDate, topics[] }` e cada desafio tem apenas `{ title, date, durationMinutes, instructions, completionCriterion }` (`src/features/roadmap/roadmap.schemas.ts:12-38`). Como não existem campos nem prompts para **protocolo passo a passo**, **entregável concreto**, **recursos/referências primárias**, **exemplos resolvidos**, **rubricas observáveis**, **dicas**, nem **critérios de saída do marco**, mesmo um modelo mais capaz tende a preencher `description` e `instructions` com 1 ou 2 frases genéricas.

Paradoxalmente, o próprio PRD já define um diferencial muito mais forte do que uma lista do ChatGPT — **ciclo de Ultraaprendizado, desafio de referência comparável, prática guiada por agenda compartilhada entre metas e adaptação semanal explicável** (`.scratch/goalpilot/PRD/prd.md:15-21, 51-72, 90`) — mas quase nada disso chegou ao contrato de dados ou ao pipeline de geração da Etapa 02.

---

## 2. Auditoria Técnica da Implementação Atual (Fontes Primárias no Código)

### 2.1. Handoff da Etapa 01 (Diagnóstico → Meta) e Perda de Contexto

1. **Transcrição do Diagnóstico descartada no cliente:**
   - O painel `DiagnosticCoachPanel` mantém as mensagens do chat apenas em estado React no navegador (`src/features/goals/components/diagnostic-coach-panel.tsx:71-101`) e envia até 40 turnos + `draft` para `POST /api/diagnostic` (`src/app/api/diagnostic/route.ts:20-88`).
   - A especificação da Etapa 01 confirma explicitamente que transcrições não são persistidas (`.scratch/goalpilot/goalpilot-01-diagnostico/spec.md:51, 77`).
   - **Impacto:** Toda a riqueza qualitativa discutida no diagnóstico (stack/ferramentas usadas, equipamento disponível, o que o aluno já tentou, travas específicas, formato preferido, restrições práticas) é descartada ao salvar a meta.
2. **Persistência enxuta e limites rígidos (`learning_goal`):**
   - `persistLearningGoalTransaction` (`src/features/goals/server/goals.server.ts:192-232`) grava em `learning_goal` (`src/db/schema.ts:140-162`) apenas os campos validados por `createLearningGoalInputSchemaForToday` (`src/features/goals/goals.schemas.ts:193-213`):
     - `outcome` (1–500 chars)
     - `targetDate` (`YYYY-MM-DD` futuro)
     - `currentLevel` (opcional, até 300 chars)
     - `successCriterion` (1–500 chars)
     - `targetValue` (opcional, até 200 chars)
     - `baselineValue` (opcional, até 200 chars) e `baselineStatus` (`"pending" | "recorded"`)
     - `firstChallenge` (1–500 chars)
   - Após a criação, `updateLearningGoalInputSchemaForToday` (`src/features/goals/goals.schemas.ts:263-278`) permite alterar **apenas** `targetDate` e `studySchedule`; não há edição nem enriquecimento posterior de contexto da meta.
3. **Contraste técnico importante (Etapa 01 já usa AI SDK estruturado; Etapa 02 não):**
   - `runDiagnosticCoachTurn` (`src/features/goals/server/diagnostic-ai.server.ts:126-151`) usa `generateText` do Vercel AI SDK (`"ai": "^7.1.5"`, `package.json:46`) com `Output.object({ schema: diagnosticCoachRawModelOutputSchema })`, timeout explícito (`25_000` ms, linha 35) e tracking de `estimatedCostUsd` (linhas 81-101, 480-484).
   - Já a geração de roadmap (`src/features/roadmap/server/roadmap-job.server.ts:93-114`) ignora o AI SDK e usa `executeAiInference` → Inngest `step.ai.infer` via `buildOpenAiBody` / `buildGeminiBody` / `buildAnthropicBody` (`src/lib/ai/ai-models.server.ts:117-179`), que envia apenas texto puro e extrai JSON com regex + `JSON.parse`.

### 2.2. Anatomia Exata do Contexto, Prompt e Modelo na Geração do Roadmap

1. **Modelo e infraestrutura padrão (`src/lib/ai/ai-models.server.ts`):**
   - `DEFAULT_AI_PROVIDER = "openai"` (`linha 15`).
   - `DEFAULT_AI_MODELS = { openai: "gpt-4o-mini", gemini: "gemini-2.5-flash", anthropic: "claude-3-5-sonnet-latest" }` (`linhas 19-23`).
   - Como `inferRoadmap` (`src/features/roadmap/server/roadmap-job.server.ts:93-114`) não especifica `provider`, `model` nem `temperature`, a geração roda por padrão em **`gpt-4o-mini`** (a menos que `AI_DEFAULT_PROVIDER` / `AI_DEFAULT_MODEL` estejam definidos no ambiente, `.env.example:38-39`).
   - `maxTokens` fixo em `4096` (`roadmap-job.server.ts:98`), `retries: 0` (`linha 200`), zero tools, zero busca web ou recuperação (RAG).

2. **Payload de entrada enviado ao modelo (`src/features/roadmap/server/roadmap-job.server.ts:79-92`):**
   ```json
   {
     "goal": {
       "outcome": "...",
       "targetDate": "YYYY-MM-DD",
       "currentLevel": "... | null",
       "successCriterion": "...",
       "targetValue": "... | null",
       "baselineValue": "... | null",
       "firstChallenge": "..."
     },
     "today": "YYYY-MM-DD",
     "availability": [{ "date": "YYYY-MM-DD", "minutes": 60 }],
     "masteredTopics": ["..."]
   }
   ```
   - **Lacuna crítica #1 — Cegueira de carga semanal recorrente:** `availability` vem de `getRemainingAvailability(today, schedule)` (`src/features/roadmap/roadmap.schemas.ts:61-82`, filtrada em `roadmap-job.server.ts:46-70`), que faz `minutes.slice(day)` — ou seja, envia **somente os dias restantes da semana atual (segunda a domingo)** descontando compromissos desta semana. O objeto semanal completo (`mondayMinutes..sundayMinutes`) **não é enviado**. Se o usuário gerar o roadmap na sexta-feira ou no domingo (ou com 0 min livres restantes na semana), o modelo **não sabe quantas horas por semana** o aluno tem nos próximos meses para dimensionar o ritmo e o tamanho dos marcos!
   - **Lacuna crítica #2 — `baselineStatus` omitido:** `RoadmapContext` (`roadmap-job.server.ts:28-43`) não seleciona nem envia `baselineStatus`, dificultando distinguir um baseline pendente que precisa de desafio diagnóstico inicial.
   - **Lacuna crítica #3 — Regeneração cega:** Ao clicar em `"Gerar outra proposta"` (`src/features/roadmap/hooks/use-roadmap-actions.ts:115-118`), o usuário não envia motivo, feedback, nem a proposta anterior/editada — a única mudança no prompt são eventuais chips em `masteredTopics`.

3. **System Prompt literal atual (`src/features/roadmap/server/roadmap-job.server.ts:99-110`):**
   ```text
   You are the GoalPilot AI learning coach. Generate a learning roadmap with milestones in chronological order, between the current local date and the goal target date, leading to the goal.
   Write all descriptive text in Brazilian Portuguese. [ou English]
   Return a JSON object only, no markdown, with keys milestones and challenges. No other output.
   Each milestone: id (unique string), title, description, targetDate (YYYY-MM-DD), topics (array of short strings).
   Each challenge: id (unique string), milestoneId (existing milestone id), title, date (YYYY-MM-DD), durationMinutes (positive integer), instructions, completionCriterion.
   Only schedule challenges on availability dates with positive minutes; their durations combined on each day cannot exceed that day's minutes. If all days have zero minutes, challenges must be an empty array; otherwise include at least one challenge.
   Use the firstChallenge from the diagnostic where practical, adapting it to available time. Include no detailed future-week challenges.
   Consider masteredTopics as learner declarations, not verified performance, when designing the roadmap.
   ```
   - **Diagnóstico do prompt:** Dos 8 parágrafos/linhas do `systemPrompt`, **6 tratam apenas de formato JSON e restrições de data/capacidade**. Há **zero diretriz pedagógica**:
     - Nada sobre design reverso a partir de `outcome` e `successCriterion`;
     - Nada sobre granularidade ou cadência de marcos entre `today` e `targetDate` (o schema aceita de `1` a `40` marcos, permitindo 2 ou 3 blocos vagos);
     - `"topics (array of short strings)"` incentiva explicitamente rótulos genéricos de 1–2 palavras (ex.: `"Fundamentos"`, `"Prática"`) em vez de competências verificáveis;
     - Nada define o que torna `instructions` acionável minuto a minuto, nem o que torna `completionCriterion` observável e comparável;
     - Nada orienta sobre como tratar `masteredTopics` (pular, compactar, ou incluir checagem rápida) além de uma frase abstrata.

### 2.3. Schema de Saída, Banco de Dados e Fluxo de Edição/Aprovação

1. **Contrato de dados atual (`src/features/roadmap/roadmap.schemas.ts:12-38`):**
   - `milestones` (`min 1, max 40`): `id`, `title`, `description`, `targetDate`, `topics` (`string[]`, `max 30`).
   - `challenges` (`max 30`): `id`, `milestoneId`, `title`, `date`, `durationMinutes` (`1..720`), `instructions`, `completionCriterion`.
   - Todas as strings descritivas são `shortText` (`1..2000` chars) sem estrutura interna.
2. **Persistência monolítica (`src/db/schema.ts:164-194`):**
   - `learning_roadmap_proposal` guarda tudo em uma única coluna `content_json` (`text`). Não existem tabelas normalizadas para `milestone`, `challenge`, `session` ou `practice_record`, nem `parent_proposal_id` ou metadados de versão de prompt/modelo.
   - As ações de validação (`validateRoadmapContent` em `roadmap.schemas.ts:92-135` e `validateApproval` em `src/features/roadmap/server/roadmap-approval.server.ts:107-170`) são muito bem construídas para **integridade de calendário e capacidade compartilhada** (incluindo lock `FOR UPDATE` em `learningGoal` → `studySchedule` → `learningRoadmapProposal`), mas não validam qualidade semântica nem completude pedagógica.
   - Nota lateral de consistência: `saveRoadmapProposalForUser` (`src/features/roadmap/server/roadmap-editing.server.ts:63-103`) valida apenas `roadmapContentSchema`, deixando a validação estrita de capacidade/datas para `approveRoadmapForUser`.

### 2.4. Auditoria da Interface (O que já está bom vs. o que falta exibir/editar)

A reformulação visual (`spec.md:65-122`, tickets `05`–`07`, expressamente proibida de mexer na lógica de IA pelas linhas `105` e `118`) entregou uma base de UX forte:
- **O que funciona bem:**
  - Alternância fluida entre **Mapa** (`RoadmapMap` com `@xyflow/react`, `src/features/roadmap/components/roadmap-map.tsx`) e **Lista** (`CompletedRoadmap` com `Accordion`, `src/features/roadmap/components/completed-roadmap.tsx`), com persistência em `localStorage` (`roadmap-display.tsx:15-50`).
  - Layout radial sem sobreposição até 40 marcos / 30 desafios (`layoutRoadmap`, `roadmap-map-layout.ts:16-61`), nós customizados (`GoalFlowNode`, `MilestoneFlowNode`, `ChallengeFlowNode`), painel lateral fixo de orçamento semanal entre múltiplas metas (`RoadmapAvailability` / `RoadmapBudgetDays`), modal responsivo (`Dialog` no desktop / `Sheet` no mobile em `roadmap-node-modal.tsx:97-126`) com proteção de alterações não salvas (`UnsavedDialog`), e clonagem do roteiro vigente (`copyActiveRoadmapForUser`, `roadmap-copy.server.ts`).
- **Lacunas da UI para suportar um roadmap profundo:**
  1. `src/app/[locale]/(app)/goals/[goalId]/roadmap/page.tsx:50-65` passa para `RoadmapWorkspace` apenas `goal.outcome` e `goal.targetDate` — ocultando `currentLevel`, `successCriterion`, `baselineValue`/`baselineStatus` e `firstChallenge`.
  2. `MilestoneFlowNode` (`flow-milestone-node.tsx:76-131`) mostra apenas título (2 linhas), data e contadores (`X tópicos`, `Y desafios`) — esconde `description` e os tópicos; `ChallengeFlowNode` (`flow-challenge-node.tsx:55-77`) mostra título, data, duração e 1 linha do critério — esconde o protocolo prático.
  3. `roadmap-map-graph.tsx:75-86, 168-175` modela apenas agrupamento (`meta → marco → desafio`), sem indicar sequência/dependência entre marcos.
  4. `RoadmapNodeDetails` (`roadmap-node-details.tsx:72-187`) renderiza apenas um `<p>` simples para `description` e outro `<p>` simples para `instructions` — sem checklist de passos com timebox, badge de tipo de prática, entregável esperado, materiais/fontes, dicas de destravamento ou rubrica.
  5. `RoadmapEditor` e `RoadmapNodeForm` não permitem adicionar nem remover marcos (apenas desafios), e não há nenhum campo para o usuário pedir refinamento guiado por IA sobre um marco, desafio ou rascunho.

---

## 3. Alinhamento com PRD, Glossário, Custos e Etapas Futuras (`03`–`09`)

Ao cruzar o que foi entregue na Etapa 02 com o restante da documentação em `.scratch/goalpilot/`, ficam evidentes **seis desalinhamentos críticos** que explicam por que o roadmap atual parece inferior ao ChatGPT:

| Área | Expectativa no PRD / Etapas `03`–`07` / Glossário | Realidade atual na Etapa 02 | Fonte primária |
|---|---|---|---|
| **Por que importa + Dica + Exemplo** | A tela **Hoje (`03`)** exige justificativa contextual do desafio (*"por que o desafio de hoje importa"*), dica curta, exemplo sob demanda e indicação clara do que tentar, quanto tempo reservar e como observar o resultado. | `Challenge` só possui `instructions` (texto livre único) e `completionCriterion`. Não há justificativa, dica nem exemplo. | `prd.md:55, 57, 61`; `goalpilot-03-hoje/spec.md:13-15, 19-20, 25` |
| **Desafio de Referência & Baseline** | Separar frequência de prática do desempenho em tentativas comparáveis (**Reference Challenge**); propor diagnóstico inicial quando faltar medida base (`baselineStatus === "pending"`). | `baselineStatus` sequer entra no prompt da IA; desafios não distinguem prática comum de `Reference Challenge` nem definem protocolo comparável (questão em aberto em `04-progresso/spec.md:31`). | `prd.md:53, 59, 67, 83, 91`; `GLOSSARY.md:35-37`; `goalpilot-04-progresso/spec.md:15, 25-26, 31` |
| **Ultraaprendizado & Autoavaliação** | Aplicar prática direta, recuperação de memória, feedback e repetição de pontos fracos; fornecer critérios de autoavaliação e aderência a modalidades (texto, código, imagem, fala) na etapa `07-amostras`. | Prompt não menciona Ultraaprendizado, prática direta, drill ou autoavaliação por formato. | `prd.md:41, 90`; `goalpilot-07-amostras/spec.md:13-15, 25, 30` |
| **Roadmap Preview & Refinamento** | `GLOSSARY.md` define **Roadmap Preview** (prévia editável de marcos antes de confirmar). `custos.md` manda testar atualização incremental de trecho afetado vs. regeneração completa. | Etapa 02 gera tudo às cegas e só oferece edição manual campo a campo ou regeneração integral do zero. | `GLOSSARY.md:51-53`; `custos.md:10`; `goalpilot-08-custos/spec.md:19` |
| **Verificação de `"Já domino"`** | `prd.md` prevê marcar tópico como `"Já domino"` + *"fazer um desafio opcional para conferir"*. | Etapa 02 colocou verificação de domínio fora de escopo; `03`–`05` não assumiram esse fluxo (ficou sem dono). | `prd.md:40`; `goalpilot-02-roadmap/spec.md:63` |
| **Persistência para Execução e Revisão** | `prd.md` especifica entidades separadas (*marcos, desafios, sessões, registros de prática, medições, revisões*) + referência à versão de origem + impacto nos marcos na revisão semanal (`05`) sem duplicar ou apagar histórico. | Tudo está em `contentJson` imutável em `learning_roadmap_proposal`, sem camada de `session` para adiar/pular/concluir em `03-hoje` e sem rastreio de impacto nos marcos em `05-revisao`. | `prd.md:46, 82, 138`; `goalpilot-02-roadmap/spec.md:102`; `goalpilot-05-revisao/spec.md:20` |

### Orçamento e Margem de Manobra (`PRD/custos.md` e `goalpilot-08-custos/spec.md`)

- **Não há cotas ou pesos travados ainda:** `custos.md:5, 14` e `goalpilot-08-custos/spec.md:36` estabelecem explicitamente que preço, pesos de crédito e franquias dependem de medições reais do piloto (e `MODEL_PRICING_USD_PER_MILLION` em `diagnostic-ai.server.ts:73-75` está vazio `{}`).
- **Métrica certa de custo:** `prd.md:136` pede explicitamente comparar arquiteturas de IA por validade, latência e **custo por proposta aceita** (não custo bruto de uma única chamada barata que o usuário descarta por ser rasa!).
- **Por que enriquecer o Roadmap cabe no orçamento:** Como apenas a **semana atual** recebe desafios detalhados (`custos.md:9`), metas de 6 ou 12 meses escalam somente no número de marcos. Além disso, o job roda em **Inngest** sem limite de timeout HTTP (`docs/adr/0002-vercel-ai-sdk-interactive-coach.md:3`), permitindo pipelines multi-etapas com modelos mais fortes na criação/revisão sem degradar o chat síncrono.
- **Meta de qualidade definida no PRD (ainda não verificada):** `prd.md:143` exige avaliação manual de **20 propostas** em clareza, prática direta, viabilidade e justificativa baseada nos registros, aprovando **>= 16/20** antes de liberar o piloto.

---

## 4. Por que o ChatGPT hoje entrega mais valor percebido (e onde o GoalPilot deve superá-lo)

Quando um usuário pede um plano no ChatGPT, ele normalmente fornece um prompt conversacional rico e recebe uma resposta longa em Markdown com fases, tópicos concretos, recursos sugeridos, exercícios e exemplos — embora sem agenda real, sem persistência, sem checagem de conflito entre metas e sem acompanhamento semanal.

No GoalPilot atual, o usuário passa pelo Diagnóstico, vê o valor da agenda e do mapa visual, mas recebe **pior profundidade pedagógica do que um prompt único no ChatGPT** porque:
1. O modelo pequeno (`gpt-4o-mini`) tenta caber em 4.096 tokens sem esquema rígido nem etapas de elaboração;
2. O contexto conversacional do Diagnóstico foi jogado fora antes de gerar o roteiro;
3. O sistema envia só o resto da semana corrente como disponibilidade (cegando o planejamento de longo prazo);
4. O schema de saída e a UI não têm lugares específicos para *como estudar na prática* (passos, recursos, entregáveis, exemplos, dicas, rubricas);
5. Não há interação guiada para refinar o roteiro com o Coach ("detalhe mais o marco 2", "prefiro projetos práticos a teoria", "troque este exercício porque não tenho câmera DSLR ainda").

**O diferencial defensável pelo qual alguém paga no GoalPilot** não é concorrer com o ChatGPT em "gerar um textão bonito uma vez", e sim unir **três coisas que o ChatGPT não faz juntas de forma confiável**:
1. **Currículo concreto e acionável em tempo real na sua rotina real** (encaixado nos minutos exatos dos seus dias livres e compartilhado entre todas as suas metas);
2. **Design instrucional focado em execução e evidência** (cada marco termina em uma entrega verificável; cada desafio da semana tem protocolo cronometrado, o que observar, critério de autoavaliação e referência comparável);
3. **Evolução adaptativa semanal (`rolling wave`) conectada ao que você realmente fez e travou** (na semana 2+, o roteiro deixa de ser estático e passa a reagir ao histórico confirmado).

---

## 5. Alternativas Baseadas em Fontes Primárias (Pedagogia + Arquitetura de IA)

### 5.1. Fundamentos Pedagógicos Primários Aplicáveis

1. **Backward Design (Wiggins & McTighe, *Understanding by Design*):**
   - Planejamento em 3 estágios em ordem inversa ao "conteúdo primeiro":
     - *Estágio 1 (Resultados desejados):* Competências reais de cada marco até o objetivo final;
     - *Estágio 2 (Evidência aceitável):* **Antes** de listar atividades, definir qual tarefa de desempenho, projeto ou teste comprova domínio daquele marco;
     - *Estágio 3 (Plano de aprendizagem):* Só então desenhar os desafios semanais que constroem diretamente a capacidade exigida pela evidência do marco.
   - *Aplicação direta no GoalPilot:* Todo marco deve nascer com uma **Evidência de Conclusão do Marco (`milestoneExitProof`)** concreta e observável, e cada desafio da semana deve declarar explicitamente qual lacuna dessa evidência está treinando (`whyItMatters`).

2. **Teoria da Carga Cognitiva, Exemplos Resolvidos e Scaffolding (John Sweller) + Ultraaprendizado (Scott Young):**
   - Sweller demonstra que iniciantes sofrem sobrecarga na memória de trabalho diante de tarefas abertas ("pratique programação assíncrona"); eles aprendem significativamente mais rápido com **exemplos resolvidos (*worked examples*)**, **passos de conclusão guiados (*completion problems*)** e remoção gradual do apoio (*scaffolding fading*) conforme ganham fluência.
   - Scott Young (*Ultralearning*, já citado em `prd.md:90`) estrutura o progresso em: **Metalinguagem/Mapa** (entender dependências e proporção conceitos/prática), **Prática Direta (*Directness*)** (treinar no ambiente real da meta desde o dia 1), **Drill** (isolar o gargalo específico), **Feedback** (de resultado, informacional e corretivo) e **Fontes Primárias** (documentação oficial, especificações, textos originais em vez de tutoriais genéricos).
   - *Aplicação direta no GoalPilot:* Proibir desafios genéricos do tipo *"Estude X por 45 min"*. Todo desafio precisa especificar **modo de prática** (`diagnostic_baseline`, `worked_example`, `direct_practice`, `isolated_drill`, `retrieval_recall`, `reference_attempt`), um **roteiro cronometrado em blocos** dentro dos `durationMinutes` (ex.: 10 min setup/referência → 25 min execução guiada → 10 min autochecagem), **o que produzir ao final** (`deliverable`) e um **exemplo ou dica sob demanda**.

3. **Alinhamento Pedagógico de LLMs — LearnLM (Google DeepMind):**
   - Pesquisas do Google DeepMind sobre o LearnLM mostram que LLMs padrão são otimizados como "assistentes prestativos" (entregam resumos ou respostas prontas), o que prejudica a aprendizagem ativa. Modelos instruídos por **pedagogical instruction following** seguem 5 princípios operacionais: (1) estimular prática ativa em vez de leitura passiva; (2) gerenciar carga cognitiva em blocos menores; (3) conectar com motivação/contexto real do aluno; (4) calibrar à Zona de Desenvolvimento Proximal (`currentLevel`); (5) aprofundar metacognição (levar o aluno a observar seus próprios erros).
   - *Aplicação direta no GoalPilot:* Substituir o prompt atual de 8 linhas por instruções pedagógicas explícitas com critérios de qualidade verificáveis e exemplos contrastivos (o que é um desafio raso proibido vs. um desafio concreto esperado).

4. **Grafos de Pré-requisitos / Árvores de Habilidades + Geração Multi-Etapas (SkillTree / K12-KGraph + Inngest + Vercel AI SDK `Output.object`):**
   - Pesquisas sobre geração curricular com LLMs (como *SkillTree* e *K12-KGraph*) mostram que gerar uma trilha linear em passe único faz o modelo pular pré-requisitos ou produzir listas superficiais. A arquitetura padrão divide o problema em:
     1. Extração de dependências e pré-requisitos entre competências;
     2. Sequenciamento topológico calibrado ao nível inicial e tempo disponível;
     3. Expansão detalhada apenas da janela imediata (encaixa perfeitamente na decisão `rolling wave` do GoalPilot!).
   - Na stack atual do repositório (`ai` v7.1.5 + `inngest` v3.31.0), o padrão recomendado pela documentação oficial de Inngest + Vercel AI SDK é executar `generateText({ output: Output.object({ schema }) })` dentro de `step.run(...)` duráveis no Inngest — garantindo **zero erro de parsing JSON**, **checkpoints por etapa** (se o passo 2 falhar, o passo 1 não é pago nem reexecutado) e **especialização de modelo por etapa**.

---

### 5.2. Comparação de Alternativas Arquiteturais para Evoluir o Roadmap

| Dimensão | Alternativa A: Melhoria Rápida de Prompt + Schema (1 passo) | Alternativa B: Pipeline Multi-Etapas no Inngest + Contrato Pedagógico Rico *(Recomendada)* | Alternativa C: Pipeline Multi-Etapas + Grounding Web / Fontes Verificadas + Refinamento Conversacional com Coach |
|---|---|---|---|
| **Como funciona** | Troca modelo padrão para modelo mais forte, passa agenda semanal completa + `baselineStatus` + resumo enriquecido do diagnóstico, usa `Output.object` e amplia `roadmapContentSchema`. | **Step 1 (Arquiteto de Currículo):** gera árvore de marcos com design reverso (`exitProof`, horas estimadas, dependências, tópicos específicos).<br>**Step 2 (Designer Tático da Semana):** expande apenas a semana atual com passos cronometrados, entregável, dicas, exemplo, rubrica, recursos e marcação de `Reference Challenge`.<br>**Step 3 (Crítico Determinístico + IA):** valida capacidade e qualidade pedagógica antes de salvar. | Tudo da **Alternativa B**, somado a:<br>1. Enriquecimento com busca web/curadoria para links e recursos reais sem alucinação;<br>2. **Ação de Refinamento Guiado pelo Coach** na tela do Roadmap (ex.: editar apenas um marco/desafio ou regenerar um trecho com instrução livre do usuário via AI SDK). |
| **Impacto na profundidade** | Médio — melhora o texto e evita erros de JSON, mas em 1 chamada o modelo ainda sofre pressão de janela de saída quando há vários marcos + desafios detalhados. | **Alto** — separa pensamento estratégico (longo prazo) de desenho instrucional micro-detalhado (semana atual), eliminando superficialidade em ambos. | **Máximo** — além da profundidade estrutural, resolve o problema de recursos inventados e dá controle interativo que supera o ChatGPT. |
| **Custo por proposta e latência** | Baixo/Médio; 1 chamada. Risco de desperdício se o usuário rejeitar e regenerar tudo (`prd.md:136`). | Médio (~2–3 chamadas focadas, sendo a Semana 1 restrita a poucos dias); checkpoints do Inngest evitam reexecução total em erro. | Médio-Alto por criação + baixo em ajustes pontuais (`custos.md:10`), pois evita regenerar o roadmap inteiro para ajustar 1 marco/semana. |
| **Impacto em Schema / DB / UI** | Baixo: novos campos opcionais/estruturados no JSON + renderização rica no `RoadmapNodeDetails`. | Médio: novos campos no `roadmapContentSchema`, normalização recomendada (ou schema versionado em `contentJson`), upgrade em `RoadmapNodeDetails` e na Etapa 01. | Médio-Alto: adiciona tool/search provider (ou curadoria), endpoint/ação de refinamento de trecho e evolução do `learning_goal` / `diagnostic_brief`. |
| **Alinhamento com PRD & `03`–`07`** | Parcial — ainda sem foco claro de refinamento parcial e sem base forte para `03-hoje` e `04-progresso`. | **Forte** — já entrega exatamente o que `03-hoje`, `04-progresso`, `05-revisao` e `07-amostras` precisam consumir. | **Completo** — cobre `Roadmap Preview` / ajuste incremental (`custos.md:10`) e elimina alucinação de links. |

---

## 6. Recomendações Práticas Priorizadas (Caminho Evolutivo)

### Fase 1 — Corrigir Cegueira de Contexto e Infraestrutura de IA (Alto impacto, baixo risco)
1. **Persistir um `DiagnosticBrief` estruturado na Etapa 01 (`learning_goal`):**
   - Além de `outcome`, `currentLevel` e `successCriterion`, capturar e salvar em coluna estruturada (`diagnostic_context_json` ou colunas dedicadas): **ferramentas/ambiente/materiais disponíveis**, **experiência prévia e principais travas**, **preferência de formato de prática** (projetos, drills, leitura + aplicação, áudio/fala), e **restrições práticas** relatadas no chat.
2. **Passar a agenda semanal recorrente completa + `baselineStatus` + `otherGoalsSummary` ao gerador:**
   - Em `roadmap-job.server.ts`, continuar usando `availability` (dias restantes da semana atual descontados de outras metas) para agendar os desafios desta semana, **mas enviar também `weeklyRecurringMinutes` e o padrão semanal (`studySchedule`) menos compromissos recorrentes de outras metas**, permitindo que a IA calibre quantas horas reais existem entre `today` e `targetDate`.
3. **Migrar `inferRoadmap` de texto cru para Vercel AI SDK `Output.object` dentro de `step.run` do Inngest + `retries: 2` + modelo com raciocínio adequado:**
   - Unificar com a decisão técnica da Etapa 01 (`diagnostic-ai.server.ts:135-141`), removendo o frágil `JSON.parse` manual; parar de depender de `gpt-4o-mini` como padrão para planejamento curricular (ou configurar um modelo superior específico para planejamento enquanto mantém modelo leve no chat se necessário) e registrar **versão de prompt + `estimatedCostUsd`** na telemetria (`prd.md:146`, `custos.md:11`).

### Fase 2 — Enriquecer o Contrato Pedagógico de Marcos e Desafios (Resolve o "raso")
Evoluir `roadmapContentSchema` (`src/features/roadmap/roadmap.schemas.ts`) para obrigar concretude estrutural tanto na geração quanto na renderização (`RoadmapNodeDetails`, `MilestoneFlowNode`, `ChallengeFlowNode`, `CompletedRoadmap`):

1. **Marco (`Milestone`) com Design Reverso e Dependências:**
   - `competencyGoal`: o que o aluno passa a conseguir fazer ao concluir o marco (além do título curto);
   - `prerequisites`: IDs de marcos anteriores (permite evoluir arestas no React Flow para mostrar sequência real sem inventar progresso);
   - `estimatedHours`: esforço total estimado (verificável contra semanas restantes × capacidade semanal);
   - `topics`: **sub-habilidades específicas e verificáveis** (ex.: `"Configurar exposição manual em retratos com luz lateral"` em vez de `"Iluminação"`), com opção de `masteryCheckHint`;
   - `exitProof`: **entregável ou teste concreto de conclusão do marco** (Wiggins & McTighe — Estágio 2).

2. **Desafio (`Challenge`) como Protocolo Executável para `03-hoje`, `04-progresso` e `07-amostras`:**
   - `practiceMode`: `"baseline_check" | "guided_build" | "isolated_drill" | "active_recall" | "reference_attempt"`;
   - `whyItMatters`: 1–2 frases ligando a tarefa de hoje ao marco e ao critério final (`03-hoje/spec.md:19`);
   - `steps`: lista ordenada de **micro-passos com timebox** (`{ order, action, minutes }`) cuja soma corresponde a `durationMinutes`, reduzindo atrito na hora de sentar para estudar;
   - `deliverable`: artefato concreto produzido ao terminar a sessão (ex.: *"3 fotos em RAW variando abertura f/1.8, f/4 e f/8"* ou *"script `validator.ts` passando 3 casos de teste"*);
   - `materialsOrQueries`: materiais específicos, tópicos de documentação oficial ou termos de busca recomendados (e, na Fase 3, URLs verificadas);
   - `workedExample` e `hint`: apoio progressivo sob demanda para quando o aluno travar (`prd.md:55`, `03-hoje/spec.md:15`);
   - `selfCheckRubric`: lista de 2–4 checkboxes objetivos de autoavaliação (`prd.md:41`, `07-amostras/spec.md:15`);
   - `referenceChallenge`: metadado opcional (`{ isReference: boolean, comparableProtocol?: string, observedMetric?: string }`) respondendo à pergunta em aberto de `04-progresso/spec.md:31` e gerando desafio diagnóstico na Semana 1 quando `baselineStatus === "pending"` (`prd.md:91`).

### Fase 3 — Pipeline Multi-Etapas + Crítico de Qualidade + Refinamento Conversacional
1. **Pipeline de 3 etapas no Inngest (`generateRoadmapJob`):**
   - **Etapa 1 (Arquiteto de Marcos):** Gera a coluna vertebral completa até `targetDate` usando `studySchedule` semanal recorrente, `DiagnosticBrief`, `masteredTopics` e data-alvo, verificando viabilidade de horas por marco.
   - **Etapa 2 (Designer da Semana Atual):** Recebe o Marco atual + `firstChallenge` + `baselineStatus` + dias livres exatos da semana atual e projeta desafios passo a passo com timebox e rubrica.
   - **Etapa 3 (Crítico Pedagógico + Validador Determinístico):** Rejeita ou reescreve automaticamente qualquer desafio que use verbos genéricos sem entregável/passos ("estude", "revise", "leia sobre") ou que desrespeite `firstChallenge` / capacidade diária.
2. **Refinamento dirigido por IA na UI do Roadmap (evita regenerar tudo no escuro):**
   - Na visualização em Mapa e Lista (`RoadmapNodeDetails` / barra do rascunho), permitir que o usuário clique em **"Ajustar com o Coach"** com um pedido curto (*"Tenho só 15 min hoje e prefiro algo mais prático"*, *"Detalhe melhor o marco 2 com foco em backend Node.js"*), executando patch apenas no marco/semana afetada (testando diretamente a hipótese de custo de `PRD/custos.md:10`).
3. **Normalização do banco antes da Etapa 03 (`03-hoje`):**
   - Planejar a extração de marcos, desafios e sessões de execução de `contentJson` para tabelas relacionais (ou ao menos `roadmap_milestone` e `roadmap_challenge` + `practice_session`), permitindo que `03-hoje` conclua, adie ou pule sessões sem violar a imutabilidade do roteiro aprovado nem exigir regeneração por IA.
4. **Benchmark e Barra de Qualidade do PRD (`prd.md:136, 143`):**
   - Criar um conjunto fixo de **20 metas representativas** (idiomas, programação/Engenharia de IA, fotografia, música, certificações, cenários de prazo curto/domingo/múltiplas metas) e avaliar a saída atual vs. a nova arquitetura nos 4 critérios do PRD (clareza, prática direta, viabilidade e aderência aos registros), exigindo **>= 16/20** e medindo o **custo por proposta aceita**.

---

## 7. Mapeamento das Fases 11–17 (`ai-engineering-from-scratch`) para o Core do Roadmap & Plano de Estudo

Aproveitando o currículo local em `/home/luis/repositories/ai-engineering-from-scratch/phases/` (**Fases 11 a 17**), é possível evoluir o Roadmap do GoalPilot aplicando engenharia de IA real em produção enquanto você domina cada disciplina na prática (especialmente usando os laboratórios em TypeScript com `npx tsx` já existentes no repositório).

### 7.1. Matriz Fase a Fase: O que Estudar, O que Aplicar no GoalPilot e O que Pular Agora

| Fase (`ai-engineering-from-scratch`) | Lições / Conceitos de Maior Alavancagem | Aplicação Direta no Core do Roadmap (GoalPilot AI) | O que Pular Agora (baixo ROI imediato) |
|---|---|---|---|
| **Phase 11: LLM Engineering** | - `01-prompt-engineering` & `02-few-shot-cot`<br>- `03-structured-outputs`<br>- `05-context-engineering`<br>- `06-rag` & `07-advanced-rag`<br>- `10-evaluation`<br>- `12-guardrails`<br>- `15-prompt-caching` | - Trocar `JSON.parse` frágil por **Schema Mode / Constrained Decoding** (Zod via Vercel AI SDK `Output.object`) com campos `nullable` explícitos e retry tipado.<br>- **Context Engineering:** combater *lost-in-the-middle* colocando instruções/rubricas no topo, resumo do diagnóstico no meio e agenda/semana atual no final; incluir `studySchedule` semanal completo.<br>- **Prompt Caching:** manter prefixo estável (system prompt + rubrica pedagógica + exemplos contrastivos) no topo para economizar 50–90% em revisões e refinamentos.<br>- **RAG Híbrido (BM25 + Vetor + Rerank):** indexar fontes primárias/curadas (ex.: roadmaps de referência, docs oficiais) para eliminar recomendações genéricas.<br>- **Guardrail Sandwich + Eval Dataset:** validar entradas contra prompt injection, bloquear verbos vagos/URLs inventadas na saída e rodar o **benchmark de 20 metas** (`prd.md:143`) com LLM-as-judge ancorado (1–5) + pairwise comparison. | `08-fine-tuning-lora` (`prd.md:146` já adia fine-tuning para depois de reunir exemplos avaliados) e `16-langgraph-state-machines` / `17-agent-framework-tradeoffs` (o stack já usa Inngest + AI SDK). |
| **Phase 12: Multimodal AI** | - `22-document-diagram-understanding`<br>- `24-multimodal-rag-cross-modal`<br>- `19-audio-language-whisper-to-af3` | - **Ingestão de contexto rico na criação do Roadmap (opcional):** permitir anexar ementa/syllabus (PDF, print de curso, diagrama) para extrair marcos já ancorados no material real do aluno.<br>- **Contrato de `Practice Sample` nos desafios (`07-amostras`):** cada desafio gerado pelo Roadmap já declara qual modalidade de amostra aceita (`text`, `code`, `image`, `audio`) e critérios de avaliação grounded nessa modalidade (sem inferir pronúncia só de transcrição, `07-amostras/spec.md:25`). | `01`–`18`, `20`–`21`, `25` (internos de ViT, CLIP, difusão, VLA e robótica) — irrelevantes para o core SaaS agora. |
| **Phase 13: Tools & Protocols** | - `01-the-tool-interface` & `05-tool-schema-design`<br>- `04-structured-output` *(TS)*<br>- `20-opentelemetry-genai` *(TS)*<br>- `21-llm-routing-layer` *(TS)*<br>- `24-skill-discovery-and-progressive-disclosure` *(TS)* | - **Tool Contracts & Search Grounding:** dar ferramentas explícitas ao gerador de roadmap (ex.: `checkScheduleCapacity`, `lookupCuratedSources`, `fetchGoalHistory`) com schemas estritos (`additionalProperties: false`) e tratamento de `refusal`.<br>- **Progressive Disclosure (Skills/Playbooks por domínio):** em vez de um prompt único genérico, carregar dinamicamente playbooks pedagógicos conforme o tipo da meta (Idiomas, Programação/IA, Artes Visuais, Certificações).<br>- **LLM Routing + OTel GenAI:** desacoplar provedor via roteador com fallback (`openai` ↔ `anthropic` ↔ `gemini`) e padronizar spans em `src/lib/observability/` (`gen_ai.system`, `gen_ai.request.model`, `gen_ai.usage.*`). | `32`–`45` (engenharia reversa de binários ELF/Ghidra) e `06`–`18`, `28`–`31` (construção completa de servidores/gateways MCP com OAuth 2.1, exceto se expor o GoalPilot como MCP no futuro). |
| **Phase 14: Agent Engineering** *(fase mais central para o produto)* | - `12-anthropic-workflow-patterns` *(TS)*<br>- `02-rewoo-plan-and-execute` *(TS)*<br>- `11-planning-htn-and-evolutionary` *(TS)*<br>- `05-self-refine-and-critic` *(TS)*<br>- `07-memory-virtual-context-memgpt` & `09-hybrid-memory-mem0` *(TS)*<br>- `30-eval-driven-agent-development` *(TS)*<br>- `47`–`52` (Product Judgment) | - **Workflow > Agent (`12`):** usar **Prompt Chaining + Evaluator-Optimizer** no Inngest (fluxo determinístico controlado por código, previsível em custo e tempo), não um loop autônomo solto.<br>- **Planejamento Híbrido ChatHTN (`11`):** o LLM propõe decomposição hierárquica (`Meta → Marcos → Sub-habilidades → Passos da Semana`), mas uma **camada simbólica em TypeScript** garante pré-condições, datas e capacidade diária.<br>- **CRITIC > Self-Refine (`05`):** nunca usar o mesmo prompt para auto-aprovar; separar um **Crítico Pedagógico** + **Verificador Determinístico** (checa soma dos minutos dos passos, ausência de clichês vagos, aderência ao `firstChallenge`).<br>- **Memória Híbrida (`09`):** separar memória estruturada **KV** (`DiagnosticBrief`, agenda), **Grafo** (pré-requisitos entre marcos e `masteredTopics`) e **Episódica** (relatos de `04-progresso` e dificuldades para alimentar `05-revisao`).<br>- **Eval-Driven Development (`30`):** suite de avaliação versionada ao lado do código bloqueando regressão de qualidade em prompts. | `14`–`22` (AutoGen, CrewAI, Computer Use, LiveKit) e `31`–`46` (agent workbench para coding agents), exceto para consulta conceitual. |
| **Phase 15: Autonomous Systems** | - `12-durable-execution` *(TS)*<br>- `13-cost-governors` *(TS)*<br>- `15-propose-then-commit` *(TS)*<br>- `16-checkpoints-rollback` *(TS)* | - **Execução Durável com Checkpoints (`12`):** dividir a geração em `step.run` independentes no Inngest para que falha na etapa tática da Semana 1 não reexecute nem cobre de novo a arquitetura dos marcos.<br>- **Cost Governors em Camadas (`13`):** impor teto por etapa (`max_tokens`), teto por geração (`max_refinements <= 2`), limite de velocidade de regeneração por usuário e kill switch — alimentando diretamente `PRD/custos.md` e `08-custos`.<br>- **Propose-Then-Commit (`15`):** evoluir a aprovação do roteiro com explicação de **data lineage** (por que esses desafios), **blast radius** (impacto na agenda das outras metas) e chave de idempotência.<br>- **Checkpoints & Rollback (`16`):** guardar `parentProposalId` para comparar versões, fazer diff e restaurar rascunhos sem risco. | `03`–`08` (AlphaEvolve, Darwin Gödel, AI Scientist, auto-modificação recursiva) e `19`–`22` (frameworks de risco existencial/RSP). |
| **Phase 16: Multi-Agent & Swarms** | - `01-why-multi-agent` *(TS)*<br>- `05-supervisor-orchestrator-pattern` *(TS)*<br>- `08-role-specialization` *(TS)*<br>- `23-failure-modes-mast-groupthink` *(TS)* | - **Especialização `Planner / Executor / Critic / Verifier` (`08`):**<br>  1. *Curriculum Architect (Planner):* Backward Design dos marcos + `exitProof`;<br>  2. *Session Designer (Executor):* Desafios passo a passo da semana atual;<br>  3. *Pedagogical Critic (Critic):* Prompt/modelo distinto avaliando clareza e prática direta (evitando *groupthink* de `23`);<br>  4. *Code Verifier (Verifier):* Validador determinístico em TS (papel decisivo que evita falhas silenciosas).<br>- Usar `01-why-multi-agent` para medir tokens/latência vs. chamada única antes de manter papéis separados. | `14`–`21` (consenso bizantino BFT, economias de agentes, MARL, PSO/ACO). |
| **Phase 17: Infrastructure & Production** | - `13-llm-observability` *(TS)*<br>- `14-prompt-semantic-caching` *(TS)*<br>- `16-model-routing` *(TS)*<br>- `20-shadow-canary-progressive` & `21-ab-testing-llm-features` *(TS)*<br>- `27-finops-llms` *(TS)* | - **Model Routing por Complexidade (`16`):** modelo de raciocínio forte para `Curriculum Architect` & `Session Designer`; modelo rápido/econômico para `Critic` e turnos simples do Coach; monitorar taxa de fallback/escalonamento.<br>- **LLM FinOps (`27`):** instrumentar 4 camadas (`prompt`, `tool`, `memory`, `response`) com `user_id`, `goal_id`, `task_id` (`architect` / `week_designer` / `critic` / `refine`) e `route`, medindo a métrica unitária de `prd.md:136`: **custo por roteiro aprovado (não apenas $/1M tokens)**.<br>- **Shadow & A/B (`20`–`21`):** comparar Prompt v1 vs. Pipeline v2 nas mesmas 20 metas e depois em retenção da Semana 2 (`prd.md:19, 108`). | `03`–`12`, `17`–`18`, `28` (infraestrutura self-hosted de GPU, vLLM, PagedAttention, TensorRT-LLM, quantização Blackwell). |

---

### 7.2. Trilha Prática "Aprender Construindo" (4 Sprints no GoalPilot)

Para que você aprenda **AI Engineering de forma aplicada** sem virar estudo puramente teórico, a ordem abaixo conecta cada sprint de estudo no `/home/luis/repositories/ai-engineering-from-scratch` a uma entrega concreta no GoalPilot AI:

1. **Sprint 1 — Fundamentos Confiáveis (`Phase 11 · 01, 02, 03, 05` + `Phase 13 · 04`):**
   - *Estudar (2–3h):* Rode `npx tsx` nas lições TS equivalentes e leia `03-structured-outputs`, `05-context-engineering` e `13/04-structured-output`.
   - *Construir no GoalPilot:* Persistir `DiagnosticBrief` estruturado na Etapa 01, passar o `studySchedule` recorrente completo + `baselineStatus` para o gerador, migrar `roadmap-job.server.ts` para Vercel AI SDK `Output.object` e ampliar `roadmapContentSchema` com `exitProof`, `steps[]` cronometrados, `deliverable`, `whyItMatters`, `hint`, `workedExample` e `selfCheckRubric[]`.

2. **Sprint 2 — Arquitetura de Workflow & Crítico (`Phase 14 · 05, 11, 12` + `Phase 15 · 12, 15` + `Phase 16 · 08`):**
   - *Estudar (3–4h):* Rode os códigos TS em `14/12-anthropic-workflow-patterns/code/main.ts`, `14/05-self-refine-and-critic/code/main.ts`, `14/11-planning-htn-and-evolutionary/code/main.ts` e `16/08-role-specialization/code/main.ts`.
   - *Construir no GoalPilot:* Refatorar `generateRoadmapJob` em 3 `step.run` duráveis no Inngest (*Planner de Marcos* → *Designer da Semana* → *Crítico Pedagógico + Verificador Determinístico HTN*), adicionar ação de **refinamento pontual pelo Coach** (sem regenerar tudo) e atualizar `RoadmapNodeDetails` / `RoadmapMap` para exibir o passo a passo rico.

3. **Sprint 3 — Evals, Guardrails e Grounding (`Phase 11 · 06, 07, 10, 12` + `Phase 13 · 24` + `Phase 14 · 30`):**
   - *Estudar (3–4h):* Estude `11/10-evaluation`, `14/30-eval-driven-agent-development`, `11/12-guardrails`, `11/06-rag` / `07-advanced-rag` e `13/24-skill-discovery-and-progressive-disclosure`.
   - *Construir no GoalPilot:* Montar o **suite de evals com as 20 metas do `prd.md:143`** (`evals/roadmap/` no repo com juiz ancorado + regras determinísticas contra verbos vagos), criar playbooks pedagógicos por domínio (carregamento progressivo) e opcionalmente conectar busca/curadoria de fontes primárias para que os materiais recomendados não sejam inventados.

4. **Sprint 4 — Roteamento, Cache, Observabilidade e FinOps (`Phase 11 · 15` + `Phase 13 · 20, 21` + `Phase 15 · 13` + `Phase 17 · 13, 16, 27`):**
   - *Estudar (2–3h):* Leia `11/15-prompt-caching`, `17/16-model-routing`, `15/13-cost-governors`, `17/13-llm-observability` e `17/27-finops-llms` (rode `13/21-llm-routing-layer/code/main.ts`).
   - *Construir no GoalPilot:* Implementar roteamento por etapa (*Architect/Designer* em modelo mais capaz, *Critic* em modelo rápido), layout de prompt otimizado para cache de prefixo, `CostGovernor` (teto de iterações/regenerações) e telemetria completa (`prompt_version`, `task_id`, `estimatedCostUsd`, **custo por roteiro aprovado**) destravando diretamente as medições da Etapa `08-custos` e do piloto (`09-piloto`).

---

## 8. Fontes Primárias Citadas

### Código-fonte e Documentação do Repositório (`/home/luis/repositories/goalpilot-ai`)
- `src/features/roadmap/server/roadmap-job.server.ts` (linhas 28–43, 46–70, 72–125, 127–160, 162–201, 213–274)
- `src/features/roadmap/roadmap.schemas.ts` (linhas 4–38, 61–82, 92–135)
- `src/features/roadmap/server/roadmap.server.ts` (linhas 39–232)
- `src/features/roadmap/server/roadmap-approval.server.ts` (linhas 38–97, 107–170, 173–252)
- `src/features/roadmap/server/roadmap-editing.server.ts` (linhas 21–170)
- `src/features/roadmap/server/roadmap-copy.server.ts` (linhas 19–90)
- `src/features/roadmap/hooks/use-roadmap-actions.ts` (linhas 115–155)
- `src/features/roadmap/components/` (`roadmap-workspace.tsx`, `roadmap-display.tsx`, `roadmap-map.tsx`, `roadmap-map-graph.tsx`, `roadmap-map-layout.ts`, `flow-goal-node.tsx`, `flow-milestone-node.tsx`, `flow-challenge-node.tsx`, `completed-roadmap.tsx`, `roadmap-node-details.tsx`, `roadmap-node-form.tsx`, `roadmap-editor.tsx`, `challenge-editor.tsx`, `roadmap-availability.tsx`, `roadmap-budget.ts`)
- `src/app/[locale]/(app)/goals/[goalId]/roadmap/page.tsx` (linhas 19–68)
- `src/db/schema.ts` (linhas 119–235)
- `src/lib/ai/ai-models.server.ts` (linhas 15–29, 47–179) & `src/lib/ai/ai.schemas.ts` (linhas 17–70)
- `src/lib/inngest/functions.ts` (linhas 160–243)
- `src/features/goals/server/diagnostic-ai.server.ts` (linhas 35, 73–151, 174–221, 406–622)
- `src/features/goals/server/goals.server.ts` (linhas 154–263) & `src/features/goals/goals.schemas.ts` (linhas 20–28, 193–278, 350–404)
- `src/features/goals/components/diagnostic-coach-panel.tsx` (linhas 71–118)
- `.scratch/goalpilot/PRD/prd.md` (seções 1–7) & `.scratch/goalpilot/PRD/custos.md` (linhas 1–20)
- `GLOSSARY.md` (linhas 1–58)
- `docs/adr/0002-vercel-ai-sdk-interactive-coach.md` (linhas 1–8)
- `.scratch/goalpilot/goalpilot-01-diagnostico/spec.md` (linhas 11–82)
- `.scratch/goalpilot/goalpilot-02-roadmap/spec.md` (linhas 1–122) & `issues/01`–`07`
- `.scratch/goalpilot/goalpilot-03-hoje/spec.md`, `goalpilot-04-progresso/spec.md`, `goalpilot-05-revisao/spec.md`, `goalpilot-06-agenda/spec.md`, `goalpilot-07-amostras/spec.md`, `goalpilot-08-custos/spec.md`, `goalpilot-09-piloto/spec.md`

### Currículo Local de Engenharia de IA (`/home/luis/repositories/ai-engineering-from-scratch`)
- `ROADMAP.md` (Fases 11–17, linhas 276–527) & `README.md` das fases `11-llm-engineering` até `17-infrastructure-and-production`
- **Phase 11:** `03-structured-outputs/docs/en.md`, `05-context-engineering/docs/en.md`, `06-rag/docs/en.md`, `07-advanced-rag/docs/en.md`, `10-evaluation/docs/en.md`, `12-guardrails/docs/en.md`, `15-prompt-caching/docs/en.md`
- **Phase 12:** `24-multimodal-rag-cross-modal/docs/en.md`
- **Phase 13:** `README.md` (`01`–`45`), `04-structured-output/docs/en.md`, `21-llm-routing-layer/docs/en.md`
- **Phase 14:** `05-self-refine-and-critic/{docs/en.md,code/main.ts}`, `09-hybrid-memory-mem0/docs/en.md`, `11-planning-htn-and-evolutionary/docs/en.md`, `12-anthropic-workflow-patterns/{docs/en.md,code/main.ts}`, `30-eval-driven-agent-development/docs/en.md`
- **Phase 15:** `12-durable-execution/docs/en.md`, `13-cost-governors/docs/en.md`, `15-propose-then-commit/docs/en.md`
- **Phase 16:** `README.md`, `08-role-specialization/docs/en.md`
- **Phase 17:** `13-llm-observability/docs/en.md`, `16-model-routing/docs/en.md`, `27-finops-llms/docs/en.md`

### Literatura Primária de Design Instrucional, IA Educacional e Orquestração
- **Backward Design:** Wiggins, G., & McTighe, J. — *Understanding by Design (UbD)* (3 estágios: Resultados Desejados → Evidências Aceitáveis/Tarefas de Desempenho → Atividades de Aprendizagem).
- **Cognitive Load Theory & Worked Examples / Scaffolding:** Sweller, J. — Teoria da Carga Cognitiva (memória de trabalho limitada, redução de carga extrínseca, uso de *worked examples* e *fading scaffolding* para aquisição de esquemas por iniciantes).
- **Deliberate Practice & Ultralearning:** Ericsson, K. A. (prática deliberada isolando subcomponentes no limite de competência com feedback imediato) e Young, S. — *Ultralearning* (Metalinguagem, Prática Direta, Drill, Feedback e Fontes Primárias, já adotado no `prd.md:90`).
- **Pedagogical Instruction Following para Tutores de IA:** Google DeepMind — *LearnLM* (5 princípios pedagógicos: aprendizagem ativa, gestão de carga cognitiva, curiosidade/motivação, adaptação ao nível e metacognição; superando o viés de "assistente que dá respostas prontas").
- **Currículos Baseados em Grafos de Pré-requisitos & Orquestração Durável:** Frameworks acadêmicos *SkillTree* e *K12-KGraph* (mapeamento explícito de pré-requisitos e competências antes da expansão tática) combinados ao padrão oficial **Vercel AI SDK `Output.object` + Inngest durable `step.run`** (`ai-sdk.dev` / `inngest.com`).
