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

## Reformulação visual do roteiro

**Status: ready-for-agent — escopo e tickets 05–07 confirmados.** Esta seção especifica a evolução da interface e complementa as regras da etapa 02 acima. Referência visual: projeto Stitch “GoalPilot AI Roadmap Generator”, telas “Mapa Mental Orgânico” e “Show Nó” para desktop e mobile. O HTML fornecido é protótipo com dados fictícios; a fonte de verdade continua sendo o modelo e as regras do produto.

### Problema e solução

A pessoa precisa compreender o caminho entre sua meta, os marcos e os desafios da semana sem perder o controle sobre qual versão está vigente e quanto tempo tem disponível. Reorganizar a página em um mapa mental navegável com React Flow e uma visualização alternativa em lista, preservando o design system e todos os fluxos existentes de geração, revisão e aprovação.

### Histórias de usuário

1. Como pessoa que estuda, quero ver minha meta no centro e os marcos ao redor, numerados por prazo, para compreender a sequência do roteiro.
2. Quero expandir um marco e ver seus desafios da semana, para explorar detalhes progressivamente.
3. Quero mover, ampliar, reduzir e reenquadrar o mapa no computador e no celular, para navegar mesmo em roteiros extensos.
4. Quero selecionar um marco ou desafio e ver seus detalhes sem deixar a página, para manter meu contexto.
5. No celular, quero abrir e fechar os detalhes em um painel inferior sem perder a posição e o zoom, para retornar ao ponto que estava explorando.
6. Quero alternar para uma lista com os mesmos dados e ações, para escolher a forma de navegação mais confortável e acessível.
7. Quero encontrar novamente minha última escolha entre mapa e lista neste dispositivo.
8. Quero identificar o roteiro vigente e as propostas disponíveis e alternar entre elas, para saber qual versão estou revisando.
9. Quero editar marcos e desafios no painel do rascunho, salvando ou cancelando, para ajustar o roteiro antes de aprová-lo.
10. Quero adicionar um desafio a partir do marco e removê-lo a partir de seus detalhes, com confirmação, para organizar a semana.
11. Quero ser avisado antes de trocar de nó com alterações não salvas, para escolher salvar, descartar ou continuar editando.
12. Quero criar uma proposta separada a partir do roteiro vigente, sem afetá-lo nem perder outros rascunhos, para propor alterações sem usar geração de IA.
13. Quero ser orientado quando a cópia tiver desafios de uma semana passada, para não mover automaticamente atividades antigas para a semana atual.
14. Quero consultar minha carga e disponibilidade por dia, incluindo compromissos de outras metas, para propor uma semana viável.
15. Quero continuar acessando roteiros em modo de leitura sem assinatura ativa e perceber falhas ou geração em andamento, para não perder acesso ao meu histórico.
16. Quero usar a interface por teclado e em português ou inglês, para acessar as mesmas informações e ações independentemente do dispositivo ou idioma.

### Decisões de implementação e regras

- Adicionar **React Flow (`@xyflow/react`)** como biblioteca de visualização do mapa. Usar nós e conexões customizados com os tokens semânticos e componentes existentes; preservar fontes, identidade, navegação global e temas claro/escuro do GoalPilot AI. Não incorporar o CDN, dados estáticos ou scripts imperativos do protótipo.
- Construir uma projeção dos dados reais: meta → marcos → desafios vinculados. Numerar os marcos em ordem de prazo; apresentar a meta e marcos inicialmente, com desafios de cada marco recolhidos até sua expansão. As conexões representam agrupamento, não dependências entre marcos ou conclusão.
- Posicionar nós automaticamente ao redor da meta, sem permitir arrastar ou persistir posições. O desenho precisa lidar com textos variáveis e os limites existentes de até 40 marcos e 30 desafios, mantendo nós legíveis e acessíveis. Escolher o algoritmo de layout durante a implementação, com base em teste com dados representativos; nenhuma biblioteca adicional de layout é previamente exigida.
- Permitir seleção, deslocamento, zoom e ação para enquadrar o conteúdo visível. No celular, arrastar dentro do mapa desloca-o; fora dele, a página rola. Mostrar controles de ampliar, reduzir e reenquadrar, também acionáveis sem gestos.
- Mostrar detalhes em painel na mesma página, mantendo o mapa visível no desktop. No celular, usar painel inferior e preservar posição e zoom do mapa ao abri-lo e fechá-lo. Seleção, expansão e ações devem ser acessíveis por teclado e leitores de tela; fornecer lista alternativa equivalente em dados e ações em ambos os formatos.
- Lembrar a última visualização mapa/lista no dispositivo. A aplicação deve continuar utilizável se esse armazenamento não estiver disponível; a preferência não precisa ser sincronizada entre dispositivos.
- Identificar claramente versões e mostrar uma por vez. Quando houver roteiro ativo, abri-lo inicialmente e sinalizar rascunhos disponíveis; permitir alternar para qualquer proposta recuperável. Preservar geração em segundo plano, erros, tentativa novamente, comparação por seleção e leitura sem assinatura.
- Nos rascunhos, editar marcos e desafios no painel, com salvar e cancelar; adicionar desafio no painel de marco e removê-lo no painel do desafio após confirmação. Proteger alterações não salvas ao trocar de nó, oferecendo salvar, descartar ou continuar editando. Ao trocar de versão ou visualização, aplicar a mesma proteção para não perder o formulário.
- A edição de conteúdo não altera o roteiro vigente. A declaração de tópico já dominado preserva a semântica existente: é associada à pessoa e à meta, considerada em gerações futuras e não é uma medição de desempenho. Preservar o acesso e as autorizações atuais dessa ação.
- Oferecer ao assinante ativo a criação explícita de uma nova proposta a partir da versão vigente, sem geração de IA, mantendo ativa e outros rascunhos intactos. Copiar marcos e, quando forem da semana local atual, os desafios existentes; se forem de semana passada, não copiá-los e orientar a adicionar desafios atuais ou solicitar uma nova proposta. A cópia permanece sujeita às validações existentes de datas e capacidade, inclusive após a agenda mudar. Não presumir disponibilidade nem mover desafios automaticamente.
- Resumo compacto da carga planejada e disponível deve dar acesso aos dados por dia e aos compromissos de outras metas. Calcular usando a agenda e o fuso atuais; manter a validação autoritativa no servidor e a aprovação explícita, transacional e idempotente.
- Seguir a arquitetura vertical existente: componentes interativos no cliente, leituras autorizadas na DAL, ações autenticadas e regras de cópia no domínio do servidor. A cópia deve verificar propriedade e assinatura, preservar integridade dos vínculos e não atualizar versões antigas. A inclusão da biblioteca React Flow está autorizada pelo escopo desta especificação; não alterar a geração por IA nem adicionar dependências de layout sem necessidade demonstrada.
- Preservar o limite de detalhamento à semana atual, a ausência de dados inventados de conclusão/progresso e a distinção entre marcos futuros e desempenho registrado. Não exibir progresso ou conclusão apenas a partir de cores, marcação de domínio ou datas.

### Cenários de aceite e testes

- Testar no limite de interface, com dados reais representativos, seleção e expansão de nós, alternância mapa/lista e versões, edição e confirmação de descarte; usar os padrões existentes de Vitest e Testing Library, sem testar detalhes internos do React Flow.
- Testar o caminho de cópia e aprovação em PostgreSQL de teste: isolamento entre usuários, assinatura, preservação do ativo e dos rascunhos, vínculos corretos, cópia de semana atual, exclusão de desafios de semana passada e validação da agenda atual, incluindo outras metas.
- Em Playwright, cobrir computador e celular (incluindo 390 × 844), navegação do mapa, controles de zoom, painel inferior com posição preservada, alternativa em lista, teclado, criação e edição de proposta, dados não salvos e aprovação. Cobrir `pt-BR`, `en`, modo de leitura e temas claro/escuro.
- Exercitar cenários com muitos marcos, títulos longos, ausência de desafios, proposta em geração ou falha, semana antiga, nenhuma disponibilidade restante e conflito de agenda. Verificar que a organização não esconde ou sobrepõe conteúdo necessário e que a lista continua funcional.
- Executar a verificação exigida pelo projeto com E2E; testes devem verificar comportamento observável e limites reais, não detalhes de implementação ou respostas reais de provedor externo.

### Fora do escopo da reformulação

Posicionamento manual ou salvo de nós; criação de dependências entre marcos; semanas futuras detalhadas; execução ou conclusão de desafios, registros de prática e métricas de desempenho; mudança de provedor ou lógica de geração por IA; quotas e cobrança de créditos; troca global de design system ou navegação.

### Notas

A referência de acessibilidade e nós customizados é a documentação oficial do React Flow. Os tickets 05–07 foram revisados e aprovados; a implementação seguiu a variante C validada no protótipo capturado na branch `prototype/goalpilot-02-roadmap-ui` (painel editorial dividido com carga semanal fixa à direita, modal responsivo por nó, lista em acordeão com chips de domínio e mapa ordenado da esquerda para baixo e depois à direita).
