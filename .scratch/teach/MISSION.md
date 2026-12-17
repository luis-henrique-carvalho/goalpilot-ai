# Mission: AI Engineering Aplicada (Fases 11–17) no Core do GoalPilot AI

## Why
Transformar o motor de Roadmaps do GoalPilot AI — hoje raso e inferior a um chat comum — em uma arquitetura de IA de produção defensável (contexto rico, saídas estruturadas, workflow multi-etapas com crítico/verificador, evals e FinOps), enquanto domino Engenharia de IA na prática para construir o produto e sustentar entrevistas técnicas e portfólio de AI Engineer.

## Success looks like
- Projetar e justificar tecnicamente cada decisão da nova arquitetura do Roadmap (Structured Outputs, Context Engineering, Workflows/HTN/CRITIC, Evals, Model Routing e FinOps) com precisão de entrevista sênior.
- Substituir a geração atual em texto puro de `roadmap-job.server.ts` por um pipeline estruturado, verificado e mensurado por evals no GoalPilot AI.
- Atingir a barra de qualidade do PRD (`>= 16/20` metas aprovadas na suíte de avaliação) com custo por proposta aceita instrumentado.

## Constraints
- Base atual já dominada: TypeScript, Next.js 16, Zod e chamadas básicas de LLM; focar além do básico (`Phase 11` a `Phase 17`).
- Idioma das lições: Português (BR), mantendo termos canônicos de engenharia e código em inglês.
- Sessões curtas e objetivas, cada uma gerando um ganho concreto aplicável ao GoalPilot AI.

## Out of scope
- Treinamento/pré-treino de modelos do zero, matemática de transformadores e serving GPU self-hosted (`Phases 00–10`, `17·03–12`).
- Engenharia reversa de binários (`Phase 13·32–45`) e segurança/alinhamento de fronteira (`Phase 18`).
