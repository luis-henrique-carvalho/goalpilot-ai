# GoalPilot AI · Documento de requisitos do produto

Versão 0.6 · 13 de dezembro de 2026 · Rascunho exploratório de escopo aberto

Todas as funcionalidades ainda serão refinadas. Os exemplos, critérios, métricas e prazos ajudam a discutir o produto e podem mudar antes da definição do MVP.

**Objetivo do produto** — O GoalPilot é um coach de aprendizagem. Ele estrutura o caminho até a meta, propõe desafios, acompanha o desempenho e ajuda a pessoa a decidir o próximo passo.

**Decisões de origem** — Nome provisório GoalPilot AI, prioridade comercial como SaaS, desenvolvimento em TypeScript com Next.js e Inngest e dedicação de 15 horas semanais ao projeto. Os limites comerciais e os critérios de sucesso seguem em discussão.

[Abrir as nove etapas do MVP](#7-etapas-do-mvp)

## 1. Problema e hipótese

“Quero aprender inglês este ano” deixa três perguntas em aberto. O que pratico hoje? Como descubro se melhorei? O que faço quando perco uma semana? Um calendário de estudos perde utilidade quando a rotina muda ou a prática deixa de produzir avanço.

**Direção confirmada para o piloto** — O público inclui pessoas com metas variadas de aprendizagem. Inglês para entrevistas e Engenharia de IA são exemplos. O roteiro conecta marcos a desafios práticos. A geração antecipada de um curso inteiro sai do escopo.

**Hipótese de retorno** — Ao ver uma evidência concreta do próprio progresso e receber um ajuste viável, essas pessoas voltam a praticar na semana seguinte.

O primeiro teste de valor acontece na segunda semana. A pessoa precisa conseguir explicar o que mudou no plano, por quê e qual atividade fará a seguir.

## 2. Experiência de referência

Ana quer conduzir uma entrevista técnica em inglês daqui a seis meses. Pode estudar três horas por semana. Hoje consegue explicar um projeto por dois minutos, recorrendo ao português.

1. **Diagnóstico.** Ana escolhe como prova final uma entrevista simulada de 20 minutos em inglês com três perguntas de acompanhamento. Define os dias disponíveis e registra o ponto de partida.
2. **Roteiro.** O agente propõe um marco para o primeiro trimestre, sustentar dez minutos de conversa. Para o primeiro mês, sugere apresentar um projeto em cinco minutos e responder a uma pergunta. Ana revisa a carga antes de ativar o plano.
3. **Primeira semana.** Na terça, Ana grava uma explicação sem roteiro e identifica lacunas em 45 minutos. Na quinta, pratica os trechos difíceis por 45 minutos. No sábado, faz uma simulação de 60 minutos. No domingo, usa 30 minutos para comparar tentativas e revisar a semana.
4. **Revisão.** Ana conclui as duas primeiras práticas. Registra três minutos sem recorrer ao português e informa que terá só 90 minutos na semana seguinte.
5. **Adaptação.** O agente propõe duas sessões de 45 minutos, priorizando a simulação pendente e uma nova tentativa com feedback. Mostra o que ficou para depois e como isso afeta o próximo marco. Ana aceita e vê a primeira sessão na tela Hoje.

O tempo de fala é uma medida intermediária. Apenas o resultado da simulação final permite confirmar se Ana alcançou a meta.

## 3. Funcionalidades em exploração

### Experiência de aprendizagem confirmada

- A pessoa pode começar com “quero aprender fotografia”, sem prazo ou resultado definido. A IA conversa sobre interesses, experiência e rotina até que ambos combinem um primeiro desafio. Se faltar um prazo, a IA sugere uma data final com base na rotina e no objetivo. A pessoa confirma a data antes da geração do roteiro. O prazo corresponde à conquista final, como montar um portfólio de dez retratos. O primeiro desafio pode ser tirar um retrato com luz natural.
- A pessoa pode explorar o caminho até a meta e localizar o marco atual. Pode marcar um tópico como “Já domino” e fazer um desafio opcional para conferir. Essa declaração por si só não comprova desempenho em um exercício.
- Para práticas fora do app, a pessoa recebe critérios de autoavaliação. Pode anexar uma amostra da prática para receber feedback da IA. A IA aceita texto, código, imagens e gravações de fala no piloto. O registro da prática independe do envio de uma amostra. Quando identifica uma dificuldade, a IA explica o problema e sugere reforço. A pessoa decide se avança.

### Ajustes e retomada confirmados

- A IA propõe ajustes assim que a pessoa informa uma mudança de disponibilidade e também na revisão semanal. Mostra as alterações e explica os motivos. A pessoa pode aceitar, editar ou recusar. O roteiro vigente permanece até a aprovação.
- Reagendar uma prática existente não gera cobrança adicional.
- Ao voltar depois de duas semanas sem registros, a pessoa encontra na tela Hoje uma retomada curta. Informa o que praticou e quanto tempo tem agora. Pode retomar sem preencher cada revisão perdida e sem acumular atividades atrasadas.

### Como o coach acompanha o desempenho

**Horizonte do roteiro** — Desde o primeiro dia, a pessoa vê os marcos até a meta. Somente a semana atual tem desafios detalhados. Na revisão, o coach propõe o foco da próxima semana com base no desempenho e na disponibilidade.

**Desempenho** — O coach compara tentativas de um desafio de referência em condições semelhantes. A frequência de prática aparece separadamente. A pessoa escolhe quando repetir o desafio de referência. A revisão semanal não exige um novo teste. A primeira tentativa estabelece o ponto de partida. Se a dificuldade mudar, o coach explica a diferença antes de comparar os resultados.

**Apoio durante a prática** — Quando a pessoa trava, o coach oferece uma dica curta e propõe uma nova tentativa. Se ela pedir, mostra um exemplo.

**Tela Hoje** — Reúne o desafio do dia com sua justificativa e último resultado comparável, o painel de evolução de todas as metas com agenda e a conversa com o coach. A hierarquia visual ainda está em discussão.

**Registro por relato livre** — A pessoa descreve como foi a prática. A IA resume o relato e a pessoa confere antes de salvar. Por exemplo, “travei na segunda pergunta, mas consegui terminar” permite registrar a dificuldade e a conclusão. O número de respostas sem ajuda continua desconhecido. Uma prática comum só entra na comparação do desafio de referência quando a pessoa escolhe realizar esse teste.

**Proposta de apresentação** — Cada desafio indica o que tentar, quanto tempo reservar e como observar o resultado. O coach usa os registros para explicar por que recomenda repetir, avançar ou mudar a prática.

| Pergunta | Inglês para entrevistas | Engenharia de IA |
| --- | --- | --- |
| Qual é o próximo marco? | Defender uma decisão técnica em inglês | Validar dados extraídos de texto livre |
| O que faço hoje? | Explicar uma decisão e responder a três perguntas sem roteiro | Testar um validador com três entradas, uma delas inválida |
| O que registro? | Quantas perguntas respondi sem ajuda e onde travei | Quais casos classifiquei corretamente e qual regra falhou |
| Como o coach adapta a prática? | Se a apresentação flui, mas as perguntas travam, treinar respostas improvisadas | Se um tipo inválido passou, testar outras entradas com o mesmo erro |

**Exemplo de retorno na tela Hoje** — “Você praticou nos três dias combinados. Na última simulação, respondeu a uma das três perguntas sem ajuda, como na tentativa anterior. Hoje, reserve 15 minutos para responder a duas perguntas sobre uma decisão técnica. Depois, registre em qual delas precisou de apoio.”

Esse exemplo pressupõe duas tentativas comparáveis registradas. Sem uma segunda medida, a tela mostra o último resultado e sugere quando medir de novo.

### Hipóteses para o MVP

| Área | Comportamento proposto | Como validar |
| --- | --- | --- |
| Meta | Registrar resultado desejado, prazo, nível atual, indicador, valor inicial, alvo, disponibilidade diária compartilhada entre metas e fuso horário. Permitir que o agente sugira um indicador. | O usuário confirma como vai avaliar o resultado. Sem disponibilidade ou com prazo passado, recebe uma orientação para corrigir os dados. |
| Planejamento | Gerar em segundo plano o roteiro de marcos até o prazo. Detalhar somente a semana atual em desafios distribuídos pelos dias disponíveis. | O usuário pode fechar a página e voltar ao rascunho. Cada sessão tem data, duração, instruções, vínculo com um marco e critério de conclusão. |
| Roadmap de aprendizagem | Conectar cada desafio ao marco que ele ajuda a alcançar. | A pessoa identifica o próximo desafio, sua finalidade e como avaliar a tentativa. |
| Aprovação | Permitir editar, solicitar nova versão ou aprovar o rascunho. Mostrar carga prevista e disponível lado a lado. | A aprovação exige datas e durações válidas. Uma única versão fica ativa por meta. |
| Hoje | Reunir desafio, painel das metas, agenda e conversa com o coach. Permitir concluir, adiar ou pular uma sessão. | A pessoa relata a prática e confirma o resumo antes de salvar. Adiar respeita a capacidade do dia escolhido. |
| Progresso | Mostrar a evolução no desafio de referência separada da frequência e do tempo investido. | Uma semana com todas as sessões concluídas e indicador estável mostra ambos os fatos. A ausência de medição aparece como “Sem registro”. |
| Revisão semanal | Disponibilizar no app um resumo no fim da semana local. Consultar relatos confirmados e pedir dificuldade principal e disponibilidade futura. A revisão pode prosseguir sem novo teste. | A revisão pode ser retomada. Sem resposta, a semana permanece pendente e o agente não presume desempenho. |
| Replanejamento | Propor ajustes para a semana atual ou seguinte com justificativa, mudanças de carga e impacto nos marcos. Permitir aceitar, editar ou recusar. | A recusa preserva o plano vigente. A aprovação mantém o histórico e impede duplicação de sessões. |
| Encerramento | Permitir pausar, retomar e encerrar a meta. Solicitar avaliação final ao atingir o prazo. | A pausa suspende novas revisões. Ao retomar, o usuário reconfirma o prazo. Só o usuário confirma a conquista. |

### Regras do agente

- Aplicar princípios de *Ultraaprendizado* por meio de prática direta, recuperação de memória, feedback e repetição dos pontos fracos. Cada semana deve oferecer uma oportunidade de prática observável. A pessoa decide quando se testar.
- Usar os registros do usuário para justificar recomendações. Distinguir resultados informados, estimativas e dados ausentes. Quando faltar uma medida inicial, propor uma atividade de diagnóstico.
- Se a carga exceder o tempo disponível, oferecer redução de escopo ou mudança de prazo e pedir uma escolha. Nunca acumular automaticamente as tarefas atrasadas.
- Se houver boa adesão e pouco avanço, sugerir uma mudança de exercício. Se a barreira for falta de tempo, reduzir ou redistribuir a carga antes de aumentar a dificuldade.
- Em falha de geração, preservar a última versão aprovada, informar o estado e oferecer nova tentativa. O registro de prática continua disponível.

## 4. Escopo comercial

**Decisões confirmadas** — O piloto oferece uma assinatura mensal sem teste gratuito. Antes de pagar, a pessoa pode explorar um exemplo completo. O diagnóstico pessoal exige pagamento confirmado. Brasil e exterior terão preços locais definidos separadamente. Após o cancelamento, ao terminar o período pago, o histórico e os roteiros já criados ficam disponíveis somente para leitura, sem novas gerações.

**Regra escolhida para teste** — A criação de roteiros, as respostas do chat e as revisões consomem créditos de um saldo mensal compartilhado entre as metas. Avaliações de amostras têm franquia separada, com limites de tamanho e duração a calibrar. Ao atingir o limite de dúvidas extras, o chat pausa até a renovação e o estudo continua. Medir os custos reais antes de definir pesos, saldo mensal e franquias. Permanecem em aberto o tratamento do diagnóstico, da prévia e das revisões sem saldo. Ver [custos e cotas por assinante](custos.md).

**Agenda de estudos** — Cada pessoa pode manter várias metas ativas. Uma agenda única distribui o tempo disponível entre elas. A IA sugere a divisão conforme prioridades e prazos. A pessoa pode ajustar a proposta antes de aprovar. Se Ana tem três horas por semana para inglês e fotografia, a soma das duas cargas deve caber nas três horas.

**Proposta de escopo** — Uso individual e interface em português do Brasil. A estrutura deve preservar o suporte existente a inglês. O coach atua no diagnóstico, no planejamento, nos desafios e na revisão. A ajuda contextual começa com uma dica curta e inclui exemplos a pedido. O piloto dispensa chat aberto, calendário externo, equipes e aplicativo móvel nativo.

## 5. Métricas e decisão do piloto

**Métrica principal confirmada** — Taxa de primeira renovação paga da assinatura mensal.

**Cálculo proposto** — Entre os assinantes de uma mesma turma que já chegaram à data prevista para a primeira renovação, medir a parcela com o segundo pagamento confirmado. Incluir quem cancelou antes dessa data ou nunca ativou um roteiro no denominador. Separar falhas de cobrança de cancelamentos na análise.

**Indicador secundário proposto** — Percentual de usuários que completam dois ciclos semanais nos primeiros 21 dias após ativar o primeiro roteiro. Cada ciclo exige uma prática registrada, uma revisão enviada e uma decisão explícita sobre a próxima semana. Recusar uma sugestão também conta como decisão.

| Pergunta | Medida | Referência inicial |
| --- | --- | --- |
| O plano gera ação? | Usuários que registram a primeira prática em até 72 horas / usuários que ativaram um plano | 60% |
| O ciclo se repete? | Usuários com dois ciclos / usuários ativados há pelo menos 21 dias, medidos na janela inicial | 40% |
| Há avanço observável? | Usuários com melhora no indicador em 28 dias / ativados com 28 dias de observação e linha de base | 30% |
| O serviço é sustentável? | Margem por assinante e mercado, incluindo gerações, novas tentativas e usuários sem ciclos concluídos | Medir antes de definir preço |

Usar as medidas de prática, revisão e aprendizagem para investigar os motivos de continuidade ou abandono. Definir a janela para recuperar cobranças e o limiar para ampliar o piloto.

Registrar pagamento inicial, continuidade paga, diagnóstico concluído, plano solicitado, gerado, rejeitado ou ativado, prática registrada, indicador medido, revisão enviada e decisão de ajuste. Usar identificadores internos e datas, sem enviar texto livre para a ferramenta de análise.

## 6. Diretrizes técnicas e qualidade de IA

Manter uma aplicação full-stack em Next.js e TypeScript. Reutilizar autenticação, PostgreSQL e Drizzle do NotebookAi. Validar a propriedade da meta em cada leitura e escrita, inclusive nas tarefas assíncronas. Separar o roteiro de estudos do plano comercial da conta.

| Componente | Responsabilidade |
| --- | --- |
| Next.js | Coletar e validar entradas, controlar acesso, persistir solicitações e exibir progresso. |
| Inngest | Coordenar geração, revisões agendadas e novas tentativas. Processar uma solicitação uma única vez do ponto de vista do usuário. |
| Camada de IA | Produzir propostas estruturadas com base no diagnóstico, na versão vigente e nos registros. |
| Aplicação e banco | Calcular métricas, validar limites, guardar versões e aplicar decisões do usuário. |

O Vercel AI SDK é candidato para geração estruturada. A [especificação de IA existente](../ai-inngest/spec.md) adota inferência nativa do Inngest. Antes de adicionar outra integração, comparar as duas opções com os mesmos casos e escolher uma para o piloto. Medir validade, latência e custo por proposta aceita.

**Modelo mínimo de dados** — Uma pessoa possui uma agenda compartilhada entre suas metas. Cada meta guarda diagnóstico, versões do roteiro, marcos, desafios, sessões, registros de prática, medições e revisões semanais. Cada proposta referencia a versão que a originou. Se a disponibilidade mudar durante a geração, exigir nova validação antes de ativar o resultado.

**Critérios para liberar o piloto**

- Testar metas vagas, prazo curto, disponibilidade zero, semana perdida, progresso estagnado e mudança de agenda. Nenhuma proposta inválida pode ser ativada.
- Avaliar manualmente 20 propostas quanto a clareza, prática direta, viabilidade e justificativa baseada nos registros. Exigir pelo menos 16 aprovadas nos quatro critérios e corrigir qualquer resultado inventado.
- Comparar duas semanas com a mesma frequência de prática e resultados diferentes. Verificar se o coach explica a mudança com base nos registros e evita inventar avanço quando faltam dados.
- Simular evento duplicado, falha do provedor, recarregamento da página e acesso entre duas contas. Confirmar ausência de duplicações, perda de histórico e exposição de dados.
- Versionar instruções e registrar modelo, duração, custo estimado e erros de validação. Avaliar RAG quando houver uma coleção de conteúdos autorizados e lacunas mensuráveis. Considerar ajuste fino apenas após reunir exemplos avaliados.

## 7. Etapas do MVP

Cada etapa tem um rascunho independente para refinar com `$grill-me`. A ordem é uma proposta sem datas. As dependências indicam o que precisa existir para demonstrar a entrega.

| Etapa | Entrega | Depende de |
| --- | --- | --- |
| [01 · Meta e diagnóstico](../goalpilot-01-diagnostico/spec.md) | Transformar uma intenção vaga em uma meta com prazo e critério de sucesso. | — |
| [02 · Roadmap e primeira semana](../goalpilot-02-roadmap/spec.md) | Aprovar um roteiro de marcos até a meta com desafios detalhados para a semana atual. | 01 |
| [03 · Hoje, desafios e conversa com o coach](../goalpilot-03-hoje/spec.md) | Executar o desafio do dia com orientação contextual e acesso à agenda. | 02 |
| [04 · Relato de prática e desempenho](../goalpilot-04-progresso/spec.md) | Confirmar um relato livre e comparar tentativas sem confundir prática com melhora. | 03 |
| [05 · Revisão semanal e replanejamento](../goalpilot-05-revisao/spec.md) | Transformar o histórico em uma próxima semana ajustada e aprovada. | 04 |
| [06 · Múltiplas metas e agenda compartilhada](../goalpilot-06-agenda/spec.md) | Conciliar metas simultâneas e acompanhar pausas, retomadas e encerramentos. | 05 |
| [07 · Feedback sobre amostras de prática](../goalpilot-07-amostras/spec.md) | Receber feedback opcional sobre texto, código, imagem ou fala. | 04 |
| [08 · Custos reais, créditos e franquias](../goalpilot-08-custos/spec.md) | Medir o custo do acompanhamento e testar limites com os dados obtidos. | 06, 07 |
| [09 · Assinatura, demonstração e piloto pago](../goalpilot-09-piloto/spec.md) | Demonstrar a experiência, cobrar a assinatura e medir a primeira renovação. | 08 |

**Primeira demonstração do ciclo completo** — Ao concluir a etapa 05, uma pessoa consegue definir uma meta, praticar, conferir resultados e aprovar a próxima semana. A etapa 07 pode ser refinada em paralelo à 05 após a 04. O acesso externo ao piloto pago depende da 09.

**Desde a primeira etapa** — Validar isolamento entre usuários, preservar o suporte a português e inglês e medir custo, latência e falhas de cada operação de IA desde a sua introdução. Registrar os eventos da seção 5 ao entregar cada fluxo. A etapa 08 consolida as medições e a 09 valida a jornada comercial.

**Como validar** — Para cada spec, começar pela jornada observável no navegador, seguindo os testes existentes de dashboard, autenticação e cobrança. Cobrir horários, persistência, limites e repetição de eventos em testes de integração quando necessário. Validar os cenários com o usuário durante o refinamento.

**Como avançar** — Abrir uma spec, executar o comando no fim do arquivo e confirmar as decisões da etapa. Criar os tickets da etapa depois do alinhamento.

**Decisões a validar com os primeiros usuários** — Qual evidência de progresso as pessoas conseguem registrar toda semana? Qual benefício motivou a renovação ou fez falta no primeiro mês?
