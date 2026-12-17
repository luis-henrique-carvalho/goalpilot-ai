# AI Engineering (Fases 11–17) Resources

## Knowledge

- [Local Repo: `ai-engineering-from-scratch` (`ROADMAP.md` e Fases 11–17)](/home/luis/repositories/ai-engineering-from-scratch/ROADMAP.md)
  Currículo estruturado com teoria, diagramas e labs executáveis em TypeScript (`npx tsx`). Use para: fundamentos e labs de Structured Outputs (`11·03`, `13·04`), Context Engineering (`11·05`), RAG (`11·06–07`), Evals (`11·10`, `14·30`), Workflows/CRITIC/HTN (`14·05`, `14·11`, `14·12`), Cost Governors & Propose-Then-Commit (`15·13`, `15·15`), Role Specialization (`16·08`) e FinOps/Routing (`17·16`, `17·27`).
- [Docs Locais do SDK: Vercel AI SDK — Generating Structured Data](../../node_modules/ai/docs/03-ai-sdk-core/10-generating-structured-data.mdx)
  Documentação oficial instalada na versão exata do projeto (`ai@7.1.5`). Use para: `generateText`/`streamText` com `Output.object`, `Output.array`, `Output.choice`, `.describe()` e tratamento de `NoObjectGeneratedError` / `NoOutputGeneratedError`.
- [OpenAI API Guide: Structured Outputs](https://platform.openai.com/docs/guides/structured-outputs)
  Referência primária para `strict: true`, constrained decoding (CFG), exigência de `additionalProperties: false`, todas as chaves em `required` (usando `nullable` para opcionais) e campo tipado `refusal`. Use para: evitar erros 400 e falhas silenciosas de schema.
- [Anthropic Research: Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
  Guia primário de Schluntz & Zhang distinguindo workflows (Prompt Chaining, Routing, Parallelization, Orchestrator-Workers, Evaluator-Optimizer) de agentes autônomos. Use para: desenhar o pipeline do Roadmap no Inngest sem over-engineering.
- [Anthropic Engineering: Effective Context Engineering for AI Agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
  Referência prática sobre orçamento de janela de contexto, compactação e posicionamento de sinais. Use para: estruturar o `DiagnosticBrief` e a memória entre Etapas 01–05.
- [Google DeepMind: LearnLM — Pedagogical Instruction Following](https://arxiv.org/abs/2412.16429) *(verificado via Google Research / LearnLM)*
  Framework primário de IA educacional (5 princípios: aprendizagem ativa, carga cognitiva, curiosidade, adaptação ao nível e metacognição). Use para: desenhar prompts pedagógicos que não devolvem apenas listas passivas.
- [Madaan et al. (`Self-Refine`, arXiv:2303.17651) & Gou et al. (`CRITIC`, arXiv:2305.11738)](https://arxiv.org/abs/2305.11738)
  Papers primários que fundamentam loops gerador → verificador externo → refinamento. Use para: evitar o anti-padrão de LLM "auto-aprovando" o próprio roadmap.
- [Gopalakrishnan et al. (`ChatHTN`, arXiv:2505.11814)](https://arxiv.org/abs/2505.11814)
  Planejamento hierárquico híbrido onde a camada simbólica garante correção estrutural e o LLM entra apenas para decomposição com validação. Use para: separar criatividade pedagógica de invariantes de agenda/pré-requisitos.
- [Inngest Docs: Durable Execution (`step.run`, `step.ai.infer`, `step.ai.wrap`)](https://www.inngest.com/docs/features/inngest-functions/steps-workflows)
  Documentação oficial da camada de durabilidade instalada no projeto (`inngest@3.54.2`). Use para: dividir pipelines de IA em etapas memoizadas e envolver chamadas do Vercel AI SDK com `step.ai.wrap`.
- [Hamel Husain — Applied AI Evals & Field Notes](https://hamel.dev/)
  Guia prático de análise de erros, LLM-as-Judge calibrado e suítes de avaliação sem "vibe checks". Use para: construir o benchmark das 20 metas do GoalPilot.

## Wisdom (Communities)

- [Latent Space (Podcast & Community)](https://www.latent.space/)
  Comunidade e entrevistas técnicas de referência para AI Engineers em produção (patterns de agentes, evals, contexto e arquitetura de produto).
- [AI Engineer Summit / Discord](https://www.ai.engineer/)
  Hub de engenheiros de IA aplicando LLMs em produção — útil para validar trade-offs de arquitetura e preparação para entrevistas.
- [r/LocalLLaMA](https://www.reddit.com/r/LocalLLaMA/)
  Comunidade técnica focada em inferência, constrained decoding (grammars/FSM), benchmarks práticos e trade-offs de modelos abertos vs. proprietários.

## Gaps

- **Google Gemini API Structured Outputs (`responseSchema`):** confirmar na doc oficial (`ai.google.dev`) eventuais diferenças de suporte de JSON Schema ao testar o fallback Gemini no GoalPilot.
- **Anthropic Strict Tool Use (`output_config.format` / `strict: true`):** validar no adapter `@ai-sdk/anthropic` instalado como `Output.object` traduz `.describe()` e `nullable` na versão atual do SDK.
