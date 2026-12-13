# GoalPilot AI · Documento de requisitos do produto

Versão 0.2 · 13 de dezembro de 2026 · Rascunho exploratório de escopo aberto

Todas as funcionalidades ainda serão refinadas. Os exemplos, critérios, métricas e prazos ajudam a discutir o produto e podem mudar antes da definição do MVP.

**Objetivo do produto** — Ajudar uma pessoa a transformar uma meta de longo prazo em prática semanal, medir o que aprendeu e ajustar a próxima semana com base nos resultados.

**Decisões de origem** — Nome provisório GoalPilot AI, prioridade comercial como SaaS, desenvolvimento em TypeScript com Next.js e Inngest e dedicação de 15 horas semanais ao projeto. O escopo do piloto, os limites comerciais e os critérios de sucesso abaixo são propostas.

## 1. Problema e hipótese

“Quero aprender inglês este ano” deixa três perguntas em aberto. O que pratico hoje? Como descubro se melhorei? O que faço quando perco uma semana? Um calendário de estudos perde utilidade quando a rotina muda ou a prática deixa de produzir avanço.

Começaremos com profissionais que estudam por conta própria para atingir uma meta de carreira e têm poucas horas disponíveis por semana. A hipótese é que, ao ver uma evidência concreta do próprio progresso e receber um ajuste viável, essas pessoas voltam a praticar na semana seguinte.

O primeiro teste de valor acontece na segunda semana. A pessoa precisa conseguir explicar o que mudou no plano, por quê e qual atividade fará a seguir.

## 2. Experiência de referência

Ana quer conduzir uma entrevista técnica em inglês daqui a seis meses. Pode estudar três horas por semana. Hoje consegue explicar um projeto por dois minutos, recorrendo ao português.

1. **Diagnóstico.** Ana escolhe como prova final uma entrevista simulada de 20 minutos em inglês com três perguntas de acompanhamento. Define os dias disponíveis e registra o ponto de partida.
2. **Roteiro.** O agente propõe um marco para o primeiro trimestre, sustentar dez minutos de conversa. Para o primeiro mês, sugere apresentar um projeto em cinco minutos e responder a uma pergunta. Ana revisa a carga antes de ativar o plano.
3. **Primeira semana.** Na terça, Ana grava uma explicação sem roteiro e identifica lacunas em 45 minutos. Na quinta, pratica os trechos difíceis por 45 minutos. No sábado, faz uma simulação de 60 minutos. No domingo, usa 30 minutos para comparar tentativas e revisar a semana.
4. **Revisão.** Ana conclui as duas primeiras práticas. Registra três minutos sem recorrer ao português e informa que terá só 90 minutos na semana seguinte.
5. **Adaptação.** O agente propõe duas sessões de 45 minutos, priorizando a simulação pendente e uma nova tentativa com feedback. Mostra qual conteúdo foi adiado. Ana aceita e vê a primeira sessão na tela Hoje.

O tempo de fala é uma medida intermediária. Apenas o resultado da simulação final permite confirmar se Ana alcançou a meta.

## 3. Funcionalidades em exploração

### Roadmap de aprendizagem gerado pela IA

Ao abrir uma meta, a pessoa deve conseguir responder a três perguntas. Onde estou no caminho até meu objetivo? O que vou aprender esta semana? Por onde começo hoje?

A partir do objetivo, do conhecimento atual e do tempo disponível, o agente propõe uma sequência completa de módulos e tópicos até o resultado desejado. Cada módulo mostra por que importa, quais conhecimentos vêm antes e o que a pessoa deverá conseguir fazer ao final. O calendário distribui esse conteúdo ao longo das semanas. A pessoa pode explorar etapas futuras e voltar ao ponto em que parou.

| Visão | Inglês para entrevistas | Engenharia de IA |
| --- | --- | --- |
| Caminho completo | Apresentação pessoal → descrição de projetos → decisões técnicas → entrevistas simuladas | Fundamentos de modelos de linguagem → saídas estruturadas → busca de documentos e RAG → avaliação → aplicação em produção |
| Esta semana | Explicar decisões de um projeto em inglês | Aprender a transformar texto livre em dados estruturados |
| Hoje | Ouvir uma resposta de exemplo, identificar como ela expressa uma escolha e gravar a própria resposta | Definir os campos de uma tarefa em TypeScript, extrair os dados de três frases e validar as respostas |
| Como verificar | Explicar a escolha e uma alternativa sem ler o roteiro | Identificar uma resposta inválida e explicar qual regra ela violou |

**Ao abrir um tópico**, a pessoa encontra uma explicação curta, um exemplo aplicado à sua meta, uma atividade e uma forma de conferir o resultado. Pode pedir à IA que explique de outro jeito, dê outro exemplo ou esclareça uma dúvida sem perder o ponto de estudo.

Por exemplo, durante o exercício de Engenharia de IA, a pessoa pergunta “Se o modelo já devolveu JSON, por que preciso validar?”. O agente mostra uma tarefa com o campo de duração preenchido como “meia hora” quando o exercício exige minutos em número. Em seguida, convida a pessoa a identificar o erro e testar a correção.

**Ao retomar os estudos**, a tela Hoje mostra o módulo atual, o último exercício e a próxima ação. Se um tópico continuar difícil, o agente pode sugerir uma prática de reforço antes de avançar e mostrar como isso afeta as próximas semanas.

**Para refinar** — Quanto conteúdo gerar de uma vez? As aulas devem incluir materiais externos ou ser produzidas dentro do app? Como permitir que a pessoa pule um assunto que já domina? O que indica que ela está pronta para avançar?

### Hipóteses para o MVP

| Área | Comportamento proposto | Como validar |
| --- | --- | --- |
| Meta | Registrar resultado desejado, prazo, nível atual, indicador, valor inicial, alvo, disponibilidade por dia e fuso horário. Permitir que o agente sugira um indicador. | O usuário confirma como vai avaliar o resultado. Sem disponibilidade ou com prazo passado, recebe uma orientação para corrigir os dados. |
| Planejamento | Gerar em segundo plano um roteiro de conteúdos e marcos até o prazo, com visão anual, trimestral e mensal quando aplicável. Detalhar a primeira semana em sessões diárias. | O usuário pode fechar a página e voltar ao rascunho. Cada sessão tem data, duração, instruções, vínculo com um marco e critério de conclusão. |
| Roadmap de aprendizagem | Conectar módulos, tópicos, semanas e atividades diárias. Oferecer explicações no contexto do tópico. | A pessoa consegue ir da visão geral ao exercício de hoje, tirar uma dúvida e retomar o exercício sem perder o progresso. |
| Aprovação | Permitir editar, solicitar nova versão ou aprovar o rascunho. Mostrar carga prevista e disponível lado a lado. | A aprovação exige datas e durações válidas. Uma única versão fica ativa por meta. |
| Hoje | Mostrar a próxima ação, o resultado esperado e as sessões da semana. Permitir concluir, adiar ou pular uma sessão. | A pessoa registra tempo real, observação e resultado quando aplicável. Adiar respeita a capacidade do dia escolhido. |
| Progresso | Exibir sessões realizadas, tempo investido e evolução do indicador desde o diagnóstico. | Uma semana com todas as sessões concluídas e indicador estável mostra ambos os fatos. A ausência de medição aparece como “Sem registro”. |
| Revisão semanal | Disponibilizar no app um resumo no fim da semana local. Pedir resultado, dificuldade principal e disponibilidade futura. | A revisão pode ser retomada. Sem resposta, a semana permanece pendente e o agente não presume desempenho. |
| Replanejamento | Propor a semana seguinte com justificativa, mudanças de carga e impacto nos marcos. Permitir aceitar, editar ou recusar. | A recusa preserva o plano vigente. A aprovação mantém o histórico e impede duplicação de sessões. |
| Encerramento | Permitir pausar, retomar e encerrar a meta. Solicitar avaliação final ao atingir o prazo. | A pausa suspende novas revisões. Ao retomar, o usuário reconfirma o prazo. Só o usuário confirma a conquista. |

### Regras do agente

- Aplicar princípios de *Ultraaprendizado* por meio de prática direta, recuperação de memória, feedback e repetição dos pontos fracos. Cada semana deve incluir uma tentativa observável da habilidade e uma forma de avaliá-la.
- Usar os registros do usuário para justificar recomendações. Distinguir resultados informados, estimativas e dados ausentes. Quando faltar uma medida inicial, propor uma atividade de diagnóstico.
- Se a carga exceder o tempo disponível, oferecer redução de escopo ou mudança de prazo e pedir uma escolha. Nunca acumular automaticamente as tarefas atrasadas.
- Se houver boa adesão e pouco avanço, sugerir uma mudança de exercício. Se a barreira for falta de tempo, reduzir ou redistribuir a carga antes de aumentar a dificuldade.
- Em falha de geração, preservar a última versão aprovada, informar o estado e oferecer nova tentativa. O registro de prática continua disponível.

## 4. Escopo comercial

O piloto começa com uma meta ativa por pessoa, uso individual e interface em português do Brasil. A estrutura deve preservar o suporte existente a inglês. O agente atua no diagnóstico, no planejamento, na explicação dos tópicos e na revisão. O piloto dispensa chat aberto, calendário externo, análise automática de áudio, equipes e aplicativo móvel nativo.

**Hipótese de monetização** — Oferecer gratuitamente o ciclo completo de uma meta. Testar interesse em um plano Pro com metas simultâneas e análise histórica avançada. Medir cliques em “Tenho interesse no Pro” e entrevistar interessados antes de fixar preço ou implementar cobrança. A tela deve deixar claro que se trata de uma lista de interesse.

## 5. Métricas e decisão do piloto

**Métrica principal** — Percentual de usuários que completam dois ciclos semanais nos primeiros 21 dias após ativar o primeiro plano. Cada ciclo exige uma prática registrada, uma revisão enviada e uma decisão explícita sobre a próxima semana. Recusar uma sugestão também conta como decisão.

| Pergunta | Medida | Referência inicial |
| --- | --- | --- |
| O plano gera ação? | Usuários que registram a primeira prática em até 72 horas / usuários que ativaram um plano | 60% |
| O ciclo se repete? | Usuários com dois ciclos / usuários ativados há pelo menos 21 dias, medidos na janela inicial | 40% |
| Há avanço observável? | Usuários com melhora no indicador em 28 dias / ativados com 28 dias de observação e linha de base | 30% |
| O serviço é sustentável? | Custo somado das gerações e novas tentativas / ciclos concluídos | Medir antes de definir preço |

Avaliar a primeira turma de 20 usuários ativados após 28 dias. Se menos de oito completarem dois ciclos, entrevistar quem abandonou e corrigir a etapa com maior perda antes de ampliar o piloto. Se a adesão for alta e o avanço baixo, revisar os exercícios e os indicadores. A turma serve para orientar a próxima iteração.

Registrar diagnóstico concluído, plano solicitado, gerado, rejeitado ou ativado, prática registrada, indicador medido, revisão enviada e decisão de ajuste. Usar identificadores internos e datas, sem enviar texto livre para a ferramenta de análise.

## 6. Diretrizes técnicas e qualidade de IA

Manter uma aplicação full-stack em Next.js e TypeScript. Reutilizar autenticação, PostgreSQL e Drizzle do NotebookAi. Validar a propriedade da meta em cada leitura e escrita, inclusive nas tarefas assíncronas. Separar o roteiro de estudos do plano comercial da conta.

| Componente | Responsabilidade |
| --- | --- |
| Next.js | Coletar e validar entradas, controlar acesso, persistir solicitações e exibir progresso. |
| Inngest | Coordenar geração, revisões agendadas e novas tentativas. Processar uma solicitação uma única vez do ponto de vista do usuário. |
| Camada de IA | Produzir propostas estruturadas com base no diagnóstico, na versão vigente e nos registros. |
| Aplicação e banco | Calcular métricas, validar limites, guardar versões e aplicar decisões do usuário. |

O Vercel AI SDK é candidato para geração estruturada. A [especificação de IA existente](../ai-inngest/spec.md) adota inferência nativa do Inngest. Antes de adicionar outra integração, comparar as duas opções com os mesmos casos e escolher uma para o piloto. Medir validade, latência e custo por proposta aceita.

**Modelo mínimo de dados** — Uma pessoa possui metas. Cada meta guarda diagnóstico, versões do roteiro, módulos, tópicos, marcos, sessões, registros de prática, medições e revisões semanais. Cada proposta referencia a versão que a originou. Se a disponibilidade mudar durante a geração, exigir nova validação antes de ativar o resultado.

**Critérios para liberar o piloto**

- Testar metas vagas, prazo curto, disponibilidade zero, semana perdida, progresso estagnado e mudança de agenda. Nenhuma proposta inválida pode ser ativada.
- Avaliar manualmente 20 propostas quanto a clareza, prática direta, viabilidade e justificativa baseada nos registros. Exigir pelo menos 16 aprovadas nos quatro critérios e corrigir qualquer resultado inventado.
- Simular evento duplicado, falha do provedor, recarregamento da página e acesso entre duas contas. Confirmar ausência de duplicações, perda de histórico e exposição de dados.
- Versionar instruções e registrar modelo, duração, custo estimado e erros de validação. Avaliar RAG quando houver uma coleção de conteúdos autorizados e lacunas mensuráveis. Considerar ajuste fino apenas após reunir exemplos avaliados.

## 7. Sequência de entrega proposta

Estimativa inicial a revisar após definir a profundidade das aulas e do roadmap. A proposta considera oito semanas de desenvolvimento a 15 horas semanais, totalizando 120 horas antes do acompanhamento do piloto.

| Semanas | Entrega demonstrável |
| --- | --- |
| 1–2 | Criar uma meta, confirmar a medida de sucesso e salvar disponibilidade. Preparar os casos de avaliação. |
| 3–4 | Gerar, validar, editar e ativar o roteiro. Recuperar o rascunho após sair do app. |
| 5–6 | Abrir um tópico, pedir uma explicação, registrar práticas na tela Hoje, comparar resultados e concluir a revisão semanal. |
| 7–8 | Aprovar ajustes, verificar histórico e isolamento de dados, avaliar a IA e instrumentar o piloto. |

**Decisões a validar com os primeiros usuários** — Começar exclusivamente por inglês profissional ou incluir outras habilidades desde o piloto? Qual evidência de progresso as pessoas conseguem registrar toda semana? Qual benefício justificaria pagar após o primeiro mês?
