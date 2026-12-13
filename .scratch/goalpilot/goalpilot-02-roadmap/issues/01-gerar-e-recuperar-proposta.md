# 01: Gerar e recuperar proposta de roteiro

**What to build:** Uma pessoa com meta confirmada inicia a geração em segundo plano e acompanha ou recupera uma proposta persistida com marcos até o prazo e desafios apenas da semana local atual.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Gerar marcos e desafios com dados da meta, diagnóstico e disponibilidade por dia; respeitar a semana local e deixar a semana vazia se não houver tempo restante.
- [ ] Exibir datas, durações, instruções, critérios de conclusão, marcos e carga disponível; retornar após sair da página sem perder o estado.
- [ ] Exibir falhas e oferecer nova tentativa; proteger leituras, geração e job por usuário e assinatura; medir uso e falhas sem texto livre.
- [ ] Cobrir comportamento nos limites apropriados, em português e inglês.
