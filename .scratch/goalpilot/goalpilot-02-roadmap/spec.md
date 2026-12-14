# GoalPilot AI · 02 · Roadmap e primeira semana

**Status: escopo e tickets confirmados — ready-for-agent** · [Índice do MVP](../../README.md#goalpilot-mvp-roadmap) · [Glossário](../../../GLOSSARY.md)

**Dependência:** [01 · Meta e diagnóstico](../goalpilot-01-diagnostico/spec.md).

## Problema

Uma pessoa com uma meta de aprendizagem precisa entender os marcos até o resultado desejado e saber o que praticar nesta semana, sem assumir uma carga maior que o tempo disponível na sua agenda compartilhada.

## Solução

Gerar em segundo plano uma proposta de roteiro com marcos até a data da meta e desafios detalhados somente para a semana local atual. A pessoa pode retornar à proposta, revisar e editar marcos e desafios, comparar a carga com sua disponibilidade e aprová-la. Uma versão aprovada continua vigente até que outra seja aprovada explicitamente.

## Histórias de usuário

1. Como pessoa com uma meta confirmada, quero gerar um roteiro relacionado ao meu diagnóstico, prazo, critério de sucesso e agenda, para entender o caminho até meu objetivo.
2. Quero explorar os marcos futuros e a ligação deles com a meta, sem gerar antecipadamente um curso completo.
3. Quero ver os desafios da semana atual, suas datas, durações, instruções, critérios de conclusão e marcos associados, para decidir se a proposta é viável.
4. Quero marcar tópicos como já dominados, para que o coach considere minha declaração em uma nova proposta sem confundi-la com uma avaliação de desempenho.
5. Quero editar marcos e desafios, inclusive datas e durações, e solicitar outra proposta, para adequar o roteiro à minha realidade.
6. Quero fechar a página durante a geração e voltar ao estado salvo, para não perder o trabalho.
7. Quero escolher entre o rascunho anterior e a nova proposta quando a geração terminar, sem perder minhas edições enquanto ela estiver em andamento.
8. Quero ver a carga prevista junto à disponibilidade e aos desafios já aprovados para outras metas, para não comprometer mais tempo que possuo.
9. Quero aprovar explicitamente uma proposta válida, sabendo que apenas um roteiro por meta estará vigente.
10. Quero receber orientação quando a agenda mudar ou as datas deixarem de ser válidas, para corrigir ou gerar uma nova proposta antes de aprovar.
11. Quero poder aprovar marcos mesmo sem tempo disponível no restante da semana, reconhecendo que a semana ficará sem desafios.
12. Quero acessar meus roteiros existentes em modo de leitura se minha assinatura deixar de estar ativa, mantendo o padrão da etapa 01.
13. Como operador, quero medir o uso e as falhas da geração sem registrar o texto livre da pessoa em eventos analíticos, para avaliar confiabilidade e custos.

## Decisões e regras

### Proposta e aprovação

- A geração considera os dados confirmados da meta e o primeiro desafio acordado no diagnóstico. A IA deve considerar incluí-lo na primeira semana, adaptando-o à disponibilidade; a pessoa pode editá-lo.
- A sequência de marcos cobre o horizonte até o prazo da meta. Apenas a semana local atual recebe desafios detalhados; a semana vai de segunda a domingo no fuso da agenda compartilhada.
- Se o uso começar no último dia da semana, a proposta usa somente o tempo disponível nesse dia. Se não houver tempo nos dias restantes, a proposta pode conter somente marcos e ser aprovada com a semana atual vazia. O planejamento de uma semana posterior pertence a uma etapa futura.
- A proposta é persistida e a geração ocorre em segundo plano. Apresentar estados de processamento, conclusão e falha, com nova tentativa em caso de falha. Fechar a página não cancela o trabalho nem apaga o rascunho.
- Ao solicitar outra proposta, preservar o rascunho anterior e suas edições durante a geração. Quando pronta, oferecer a escolha entre as duas; a versão aprovada continua vigente até a aprovação explícita de outra.
- A pessoa pode editar marcos e desafios antes da aprovação, inclusive datas e durações. A marcação de tópico como dominado é persistida, não altera automaticamente a proposta e é considerada quando a pessoa solicita uma nova. A declaração não é uma medição de desempenho.
- No momento da aprovação, validar novamente os dados atuais da agenda, as datas, as durações e os vínculos entre desafios e marcos. Somar os minutos dos desafios aprovados de outras metas por dia e impedir aprovação que ultrapasse a disponibilidade diária. Mostrar o motivo e permitir correção.
- Um rascunho com desafios datados de uma semana anterior permanece consultável, mas não pode ser aprovado: solicitar uma proposta para a semana atual. Não mover desafios automaticamente.
- Uma única versão fica ativa por meta; uma nova aprovação substitui a ativa de forma atômica e preserva o histórico. Repetições de envio não devem criar ativações ou desafios duplicados.
- Não apresentar estimativa numérica de créditos nem cobrar créditos nesta etapa. Pesos, cotas e cobrança serão definidos na etapa 08 com base em medições.

### Integração e limites

- Reutilizar metas, agenda compartilhada, autenticação, assinatura, localização e infraestrutura Inngest existentes. As operações de escrita e geração exigem assinatura ativa; leituras de roteiros pertencentes à pessoa continuam disponíveis em modo de leitura sem assinatura ativa, em linha com a etapa 01.
- Validar propriedade da meta e do roteiro em todas as leituras, escritas e tarefas assíncronas. Seguir a arquitetura de funcionalidades verticais, DAL, Server Actions e Drizzle do projeto.
- A interface e a geração respeitam `pt-BR` e `en`, preservando a experiência responsiva. Usar os eventos e a observabilidade existentes para medir provedor, modelo, uso, duração e falhas, sem salvar texto livre em eventos analíticos.

## Cenários de aceitação e testes

- Com 180 minutos disponíveis na semana e nenhuma outra meta ocupando esse tempo, a proposta não excede 180 minutos e também respeita os limites de cada dia. Mostrar marcos futuros sem desafios detalhados de semanas futuras.
- Se uma meta já ocupa 45 dos 60 minutos disponíveis em um dia, uma proposta de outra meta com mais de 15 minutos nesse dia não pode ser aprovada. A verificação usa a agenda e os roteiros ativos atuais, inclusive se mudarem durante a geração ou edição.
- Fechar a página durante a geração, retornar e recuperar o resultado ou a falha. Uma falha preserva o rascunho anterior e qualquer versão ativa. Uma nova proposta mantém as edições anteriores disponíveis para escolha.
- Ao tentar aprovar uma proposta de semana passada ou uma proposta inválida após edição, explicar a razão e impedir a ativação. Com zero disponibilidade restante, permitir aprovação dos marcos sem desafios.
- Testar aprovação concorrente e repetida, versão ativa única, isolamento entre pessoas, verificação de assinatura e persistência em transações usando PostgreSQL de teste real nos limites de domínio e de ações.
- Testar a interface nos fluxos de geração, revisão, edição, escolha entre propostas, erro e aprovação; cobrir o percurso autenticado de ponta a ponta em português e inglês, incluindo tela móvel e retorno após fechar a página. Usar os padrões existentes de Vitest, Testing Library e Playwright.

## Fora de escopo

Curso completo ou desafios detalhados para semanas futuras; execução diária, registros e comparação de desempenho; revisões semanais e replanejamento; distribuição automática de horas entre metas; verificação de domínio por desafio; estimativas ou cobrança de créditos.
