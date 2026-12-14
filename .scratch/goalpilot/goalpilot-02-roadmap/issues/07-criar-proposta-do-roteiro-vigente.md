# 07: Criar proposta a partir do roteiro vigente

**What to build:** A pessoa cria uma proposta de alteração separada a partir do roteiro vigente, sem gerar conteúdo por IA, e a revisa e aprova usando os fluxos existentes.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Oferecer a assinantes ativos uma ação explícita para copiar o roteiro vigente em um novo rascunho, sem substituir o roteiro ativo nem os demais rascunhos.
- [ ] Copiar marcos e desafios da semana local atual, preservando vínculos; se os desafios forem de semana passada, copiar apenas os marcos e orientar a adicionar desafios atuais ou solicitar uma nova proposta.
- [ ] Não mover desafios antigos automaticamente; manter a semana vazia quando permitido pela disponibilidade e aplicar as regras existentes de data e capacidade ao aprovar.
- [ ] Verificar autenticação, propriedade e assinatura no servidor; manter dados históricos intactos e revalidar a agenda compartilhada atual, inclusive compromissos de outras metas.
- [ ] Testar com PostgreSQL real isolamento entre pessoas, cópia de semana atual e passada, integridade de vínculos, preservação de versões e validação na aprovação.
- [ ] Testar o percurso de criação e revisão na interface em português e inglês, incluindo leitura sem assinatura; integrar a ação aos painéis do mapa e à lista quando disponíveis.

## Referência

[Especificação da reformulação](../spec.md#reformulação-visual-do-roteiro).
