# 05: Suíte E2E completa e auditoria visual `DESIGN.md` / `cara-propria`

**What to build:** Atualizar a suíte Playwright E2E (desktop e mobile `360px`/`390px`), validar conformidade estática e visual de `DESIGN.md` / `cara-propria` e finalizar os documentos do repositório para liberar a etapa.

**Blocked by:** 04: Interface Variante C (`Fita + Estúdio 7/5`), Estudo Focado e Tela `Hoje`

**Status:** ready-for-agent

- [ ] `e2e/goals-diagnostic.spec.ts`, `e2e/roadmap.spec.ts` e `e2e/dashboard-i18n.spec.ts` cobrem o fluxo completo: sidebar consolidada (`Hoje` + `Metas e Roteiros`), wizard em 3 passos, prévia com Coach e confirmação, Variante C (`Fita` + `Estúdio 7/5` + gavetas `Sheet`), estudo JIT + conclusão avançando cursor e desbloqueando próximo marco, Prova Final e preservação somente-leitura para plano gratuito.
- [ ] Auditoria estática (`node /home/luis/.gemini/config/skills/cara-propria/scripts/varredura.mjs .`) sem nenhum `ERRO` e inspeção em navegador nos tamanhos `360px`, `390px` e `1440px` (claro e escuro) com zero overflow horizontal e alvos de toque `>= 44px`.
- [ ] `./.agents/scripts/verify.sh --e2e` executa integralmente verde (typecheck, lint, build, Vitest Postgres e Playwright E2E).
- [ ] `.scratch/README.md` atualizado marcando `goalpilot-02-roadmap-v3` como concluído e removendo referências obsoletas caso aplicável.
