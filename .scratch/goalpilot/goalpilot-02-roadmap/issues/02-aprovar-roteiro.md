# 02: Aprovar roteiro e validar agenda compartilhada

**What to build:** A pessoa aprova uma proposta válida, com verificação atualizada da agenda compartilhada e de outros roteiros ativos, e consulta a versão ativa.

**Blocked by:** 01: Gerar e recuperar proposta de roteiro.

**Status:** done

- [x] Revalidar datas, durações, vínculos, semana local, agenda atual e soma diária de desafios de outras metas antes de ativar; explicar falhas.
- [x] Permitir semana vazia quando não houver disponibilidade nos dias restantes; recusar desafios de semana anterior.
- [x] Ativar uma única versão por meta atomicamente, preservando histórico, inclusive sob envio repetido ou concorrente.
- [x] Proteger operações por usuário e assinatura e testar concorrência, isolamento e validação com PostgreSQL real.
