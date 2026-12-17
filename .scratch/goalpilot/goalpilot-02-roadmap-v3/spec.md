# GoalPilot AI · 02 v3 · Roteiro Completo com JIT, Navegação Unificada e Estúdio Variante C

**Status:** `ready-for-agent`  
**Protótipo UI validado:** branch `prototype/goalpilot-roadmap-v3` (`ad24ac8`, **Variante C aprovada: Fita de Capítulos + Estúdio 7/5**)  
**ADR:** [0004 · Complete Skeleton with JIT Challenges and Locked Execution](../../../docs/adr/0004-linear-jit-roadmap-and-locked-execution.md)  
**Referências:** [Glossário](../../../GLOSSARY.md) · [DESIGN.md](../../../DESIGN.md) · [PRD](../PRD/prd.md)

---

## Problem Statement

A experiência atual de criação de **Learning Goal**, navegação e **Learning Roadmap** apresenta atrito excessivo para o aprendiz:

1. **Navegação fragmentada e redundante:** A barra lateral separa `Painel`, `Metas` e `Nova meta`, exigindo múltiplos saltos para abrir o roteiro ativo da meta principal e expondo um formulário denso de 7 campos junto a um chat na criação.
2. **Sensação de plano incompleto:** Apenas os **Challenges** da semana atual são gerados e exibidos, deixando os **Milestones** futuros sem lista de sessões nem marco final claro de prova da meta.
3. **Complexidade de edição e adaptação contínua:** Edição manual de nós, histórico de rascunhos, clonagem automática de roteiro ativo (`parent_proposal_id`), toggles manuais de tópicos dominados e controles de ajuste pós-ativação competem com a execução diária do estudo.
4. **Inconsistência visual e de fluxo:** A tela de roadmap parece uma mesa de edição em grafo em vez de uma jornada clara alinhada ao Caderno de Bordo Técnico (`DESIGN.md`).

## Solution

Reconstruir ponta a ponta o fluxo de **Diagnostic**, navegação principal e **Learning Roadmap** em torno de uma jornada simples, previsível e focada em execução (inspirada na arquitetura do Freelingo e validada na Variante C do protótipo):

1. **Navegação consolidada:** Barra lateral com apenas dois destinos de trabalho — **Hoje** (`/dashboard`) e **Metas e Roteiros** (`/goals`, exibindo diretamente o roteiro da meta selecionada, seletor de metas em tabs, botão `+ Nova meta` e gaveta da **Study Schedule** compartilhada) — com conta, perfil e assinatura no rodapé.
2. **Criação guiada em 3 passos:** Substituir o formulário denso por um fluxo sequencial enxuto (`1. Objetivo e nível inicial` → `2. Dias da semana, duração por sessão e horizonte` → `3. Prova final com sugestão opcional da IA`) que cria a **Learning Goal** e dispara imediatamente a geração da **Roadmap Preview**.
3. **Esqueleto completo no início + conteúdo detalhado Just-in-Time (JIT):** Na criação, o pipeline gera todos os **Milestones** até a data-alvo e o esboço completo de todos os **Challenges** previstos até o fim (pré-hidratando as sessões iniciais), encerrando com a **Prova Final** vinculada ao `successCriterion`. Quando o **User** abre uma sessão futura cujo conteúdo profundo ainda não foi gerado, o sistema gera e persiste os detalhes pedagógicos sob demanda (JIT).
4. **Coach apenas na Prévia e execução travada após confirmação:** Antes de confirmar, o **User** pode pedir ajustes ao **Coach** na **Roadmap Preview** ou gerar outra versão. Ao confirmar, o **Learning Roadmap** trava para execução linear: cursor automático (`progress_day_index`), **Milestones** futuros bloqueados por pré-requisito até concluir o anterior, lista de pendências para retomar, vista focada de estudo (`8/4` em `.caderno-pautado`) com autoavaliação e conclusão em um clique (`Concluir sessão e avançar`), além de registro da **Prova Final** ao concluir todos os marcos.
5. **Visual Variante C (`DESIGN.md` + Shadcn UI):** Fita horizontal de capítulos (`01`, `02`, ..., `Prova final`) com marcador `--fita` no marco atual + Estúdio `7/5` (`Próxima sessão` no único bloco cheio `--acao`, sessões do marco atual, ritmo global e pendências) + gavetas `Sheet` para detalhes de qualquer marco e agenda semanal compartilhada.

---

## User Stories

1. As a Pro learner, I want a clean sidebar with only **Hoje** and **Metas e Roteiros** (plus profile/billing in the footer), so that I do not get confused by redundant navigation entries like a separate "Nova meta" nav item.
2. As a Pro learner, I want to create a new **Learning Goal** through a guided 3-step wizard (outcome & starting level, weekly schedule & horizon, and final proof with optional AI suggestion), so that I reach a concrete **Roadmap Preview** without filling out a dense 7-field form.
3. As a Pro learner, I want opening **Metas e Roteiros** to display my active **Learning Goal**'s roadmap directly with tabs to switch goals, an **Agenda** drawer, and a `+ Nova meta` button, so that I avoid extra intermediate clicks.
4. As a Pro learner, I want to see every **Milestone**, every planned **Challenge** (week/day, title, modality, duration), and the **Final Proof** from Day 1, so that I understand the entire path to my goal.
5. As a Pro learner, I want to ask the **Coach** to adjust my **Roadmap Preview** (e.g., shorter sessions or extra practice) and clearly see what changed before confirming, so that I feel confident in the schedule before locking it.
6. As a Pro learner, I want the **Learning Roadmap** to lock into pure execution mode once I click **Confirmar e iniciar roteiro** (hiding Coach/edit controls, version history, and manual node forms), so that nothing distracts me from studying.
7. As a Pro learner, I want future **Challenges** to be generated Just-in-Time when I open them (while initial sessions are ready immediately), so that roadmap creation stays fast and token-efficient without sacrificing full-journey visibility.
8. As a Pro learner, I want future **Milestones** with unmet prerequisites to show as locked in the top ribbon and detail drawer until the previous **Milestone** finishes, so that progression stays structured.
9. As a Pro learner, I want missed earlier sessions to appear in **Pendências** so I can resume them without blocking today's progress.
10. As a Pro learner, I want clicking a session to open a focused `8/4` study view with a 2-minute concept briefing, timed steps, worked example, interactive self-check rubric, optional note, and a single **Concluir sessão e avançar** button that moves the cursor forward and unlocks the next **Milestone** automatically.
11. As a Pro learner, I want a **Hoje** view (`/dashboard`) highlighting today's single next session in one clear action card alongside real completion progress across my goals, so that I can start studying in one click.
12. As a Pro learner, I want to record the **Final Proof** once all **Milestones** and **Challenges** are completed, comparing the result against my initial **Baseline**.
13. As a non-Pro user, I want read-only visibility into previously created **Learning Goals** and **Learning Roadmaps** with clear upgrade prompts instead of broken actions.

---

## Implementation Decisions

- **Clean Schema Evolution (Migration `0007`):**
  - Keep existing migrations `0000`–`0006` intact and add a clean migration `0007` dropping `learning_roadmap_mastered_topic`, dropping `parent_proposal_id` from `learning_roadmap_proposal`, adding `progress_day_index`, `final_proof_taken`, and `final_proof_score` to `learning_roadmap_proposal`, and adding `week_number`, `day_number`, `scheduled_date_label`, `modality`, `focus_summary`, `jit_generated`, `completed`, and `completed_note` to `learning_roadmap_challenge`.
  - Allow clean replacement/reset of test roadmap rows during `0007` migration (the database contains only local test data).
- **Retire Legacy Complexity:**
  - Remove manual roadmap/node editing, post-activation roadmap cloning/copying, multi-version proposal history switchers, React Flow graph/map editor views, and manual `masteredTopics` toggles.
  - Restrict the synchronous **Coach** API (`POST /api/goals/[goalId]/roadmap/coach`) strictly to pre-confirmation previews (`status = "completed"`), returning an explicit conflict/not-ready error if called on an `active` roadmap.
- **2-Tier AI Generation & JIT Enrichment:**
  - Asynchronous Inngest workflow generates the full **Milestone** DAG (`architect-milestones`), curates safe HTTPS study resources (`curate-study-resources`), builds the complete scheduled **Challenge** outline across the target horizon (`outline-full-journey`) preserving `Reference Challenge` when `baselineStatus === "pending"`, pre-hydrates the opening session(s) (`jit_generated = true`), and validates topology/schedule capacity deterministically.
  - Opening a session where `jit_generated === false` triggers an idempotent server action / service call that generates and persists its deep study payload (`conceptBriefing`, `commonPitfalls`, timed `steps` summing to `durationMinutes`, `deliverable`, `hint`, `workedExample`, `selfCheckRubric`, verified `resources`) via strict `Output.object`.
- **Linear Progression & Completion:**
  - Completing a session marks `completed = true`, stores optional `completed_note`, advances `progress_day_index` atomically, and pre-triggers/hydrates the next scheduled session when applicable.
  - Unlocking a **Milestone** is derived deterministically from its `prerequisiteMilestoneIds` completion state (`completedMilestoneIds`) and current cursor position.
- **Unified Routes & UI (`DESIGN.md` + Shadcn UI):**
  - Keep `/dashboard` as **Hoje.** (preserving auth redirects) and `/goals` as **Metas e Roteiros** (supporting `?goalId=` and deep-linking `/goals/[goalId]/roadmap` into the same Variant C workspace). Redirect or retire `/goals/new` into the 3-step creation wizard invoked from `+ Nova meta`.
  - Compose production components strictly from `src/components/ui/*` (Shadcn) paired with `DESIGN.md` tokens (`--fundo`, `--superficie`, `--rebaixo`, `--acao`, `--fita`, `Bricolage Grotesque`, `Instrument Sans`, `IBM Plex Mono`) matching the validated prototype structure in `prototype/goalpilot-roadmap-v3` (`ad24ac8`):

```ts
// Core derived journey state (from prototype/goalpilot-roadmap-v3)
type DerivedRoadmapMetrics = {
  completedCount: number;
  totalCount: number;
  percent: number;
  pendingSessions: ChallengeDTO[];   // !completed && index < progressDayIndex
  todaySession: ChallengeDTO | null; // first !completed at/after cursor, fallback pending
  currentMilestoneId: string | null;
  completedMilestoneIds: Set<string>;
  lockedMilestoneIds: Set<string>;
  allSessionsCompleted: boolean;
};
```

- **Bilingual Parity & Static Compliance:**
  - Maintain strict key/placeholder parity between `en` and `pt-BR` messages and pass `cara-propria`'s `varredura.mjs` + responsive verification at `360px`, `390px`, and `1440px` in light and dark themes.

---

## Testing Decisions

Test behavior at the highest realistic seams rather than internal component/helper wiring:

1. **Postgres Persistence & Linear Cursor Seam:** Real Postgres integration tests (`createTestDb`) covering `0007` schema, full-skeleton persistence, pre-confirmation **Coach** updates, approval locking (`active`), rejecting edits/clones/Coach calls after activation, session completion advancing `progress_day_index`, and final goal proof persistence.
2. **AI Pipeline & JIT Enrichment Seam:** Integration tests with deterministic mocked AI `Output.object` responses and URL probes verifying full-journey skeleton generation, arithmetic/capacity/prerequisite verification, `Reference Challenge` calibration, and idempotent JIT generation when opening an unhydrated future **Challenge**.
3. **Server Actions & Auth/Pro Boundary Seam:** Boundary tests on 3-step goal creation, roadmap generation queuing, approval, JIT detail loading, session completion, and final proof recording verifying session auth, Pro entitlement, and shared **Study Schedule** capacity checks.
4. **End-to-End Browser Seam (Desktop + Mobile `360px`/`390px`):** Playwright E2E suites covering consolidated navigation (`Hoje` + `Metas e Roteiros`), 3-step `+ Nova meta` wizard, **Roadmap Preview** + **Coach** adjustment, confirmation lock, Variant C ribbon + `7/5` studio + `Sheet` drawers, JIT study view + session completion advancing progress, and zero horizontal overflow / accessible touch targets.

---

## Out of Scope

- Mid-journey AI replanning or weekly retrospective adaptation after confirmation (deferred unless explicitly revisited in a future stage).
- Manual milestone/challenge editors, version history switchers, React Flow node graphs, and manual `masteredTopics` checkboxes.
- Multi-modal practice sample uploads (text/code/image/audio grading remains in Stage 07).
- Credit quotas and metered billing enforcement (Stage 08).

---

## Further Notes

- Prototype reference branch: `prototype/goalpilot-roadmap-v3` (commit `ad24ac8`).
- `DESIGN.md` section `6.8` has been updated to reflect the approved Variant C (**Fita de Capítulos + Estúdio 7/5**) structure for Roadmap and the simplified **Hoje.** / 3-step wizard structures.
