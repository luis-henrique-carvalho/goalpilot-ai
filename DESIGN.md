---
name: GoalPilot AI
colors:
  fundo: "#f6f4ef"
  superficie: "#ffffff"
  rebaixo: "#ece9e1"
  tinta: "#171614"
  tinta-2: "#4e4a44"
  tinta-3: "#6c675f"
  linha: "rgba(23, 22, 20, 0.10)"
  linha-forte: "rgba(23, 22, 20, 0.20)"
  acao: "#1b4d89"
  acao-texto: "#ffffff"
  ok: "#156d37"
  alerta: "#9a5407"
  erro: "#b8252b"
  info: "#1b4d89"
  fita: "#b83227"
  dark-fundo: "#121110"
  dark-superficie: "#1a1917"
  dark-tinta: "#f3f1ec"
---

# Design System: GoalPilot AI

Partes 1–5 descrevem os tokens ativos em [`src/app/globals.css`](src/app/globals.css) e o carregamento de fontes em [`src/app/[locale]/layout.tsx`](src/app/[locale]/layout.tsx). A Parte 6 traz as regras que valem daqui pra frente para toda tela nova ou refatorada: onde o código atual divergir, a regra deste `DESIGN.md` manda. A Parte 7 é a rotina de verificação obrigatória antes de commitar mudanças de interface.

## 1. Atmosfera

**Mundo: Caderno de Bordo Técnico.**

- **Material:** Papel mineral morno (`#f6f4ef`), folhas brancas (`#ffffff`) e rebaixo em papel creme (`#ece9e1`), com grão físico de papel (`.papel-grao` via `feTurbulence`), pauta cartográfica de `48px` (`.papel-pauta`) e bordas de folha cortada (`4px`) ou papel rasgado (`.papel-rasgado`) nas costuras.
- **Luz e profundidade:** Cena ilustrada própria no Hero ([hero-logbook.jpg](public/images/hero-logbook.jpg)) com área calma à esquerda sob véu protetor (`--hero-veil-*`) e ajuste noturno no escuro (`--hero-img-filter`). No restante da interface, borda seca de `1px` (`--linha`/`--linha-forte`) separa superfícies; sombra existe apenas no que flutua (popovers, gavetas, modais) e na costura do friso rasgado.
- **A cor de ação e assinatura:** Azul Cobalto de caneta técnica (`#1b4d89` claro / `#6fa3e8` escuro) para ação principal, rota e ponto final; **fita carmim** (`--fita`: `#b83227` claro / `#e05a4f` escuro) usada uma única vez por tela como rasura/pino de marco. Zero roxo-azul padrão de IA (`hue 274`).
- **A voz da letra:** `Bricolage Grotesque` nos títulos (grotesca larga com caráter editorial) + `Instrument Sans` no texto de trabalho + `IBM Plex Mono` (`tabular-nums`) para durações, datas, métricas numéricas e identificadores.
- **Público e uso:** Aprendizes independentes usando o app no celular entre compromissos durante a semana (360–390px) e no desktop na revisão semanal (1440px). Precisam de clareza imediata, zero ruído e separação honesta entre frequência de prática e desempenho comparável.

Travas:
- Zero roxo-azul padrão de IA (`hue 274` / índigo genérico).
- Zero vidro (`backdrop-blur`) em cards ou painéis — só permitido no véu de modal/alerta, se estritamente necessário.
- Zero sombra pesada + borda colorida no mesmo card.
- Zero card dentro de card.
- Zero gamificação enganosa (streaks que confundem presença com progresso).

Temas: Claro (padrão do papel) e escuro (`.dark` via `next-themes` / `ThemeProvider` respeitando preferência do sistema ou escolha manual).

## 2. Cores e papéis

Use sempre o token (`var(--token)` ou classes Tailwind `bg-fundo`, `bg-superficie`, `text-tinta`, `border-linha`, `bg-acao`, etc.). Nunca use hex solto em componentes web. *(Exceção única documentada: [`src/lib/email/transport.server.ts`](src/lib/email/transport.server.ts) usa hex inline por compatibilidade com clientes de e-mail.)*

| Token | Claro | Escuro | Papel |
|---|---|---|---|
| `--fundo` | `#f6f4ef` | `#121110` | Mesa, fundo geral da página (`--background`) |
| `--superficie` | `#ffffff` | `#1a1917` | Folha, card, painel (`--card`, `--popover`) |
| `--rebaixo` | `#ece9e1` | `#24221f` | Campo, trilho, área afundada, sidebar (`--muted`, `--secondary`) |
| `--tinta` | `#171614` | `#f3f1ec` | Texto principal (`--foreground`) |
| `--tinta-2` | `#4e4a44` | `#beb8ae` | Texto de apoio, subtítulo (`--muted-foreground`) |
| `--tinta-3` | `#6c675f` | `#928c82` | Rótulo, metadado, placeholder (AA ≥ 4,5:1) |
| `--linha` | `rgba(23, 22, 20, 0.10)` | `rgba(243, 241, 236, 0.10)` | Divisória, borda de card (`--border`) |
| `--linha-forte` | `rgba(23, 22, 20, 0.20)` | `rgba(243, 241, 236, 0.20)` | Borda de campo, hover de card (`--input`) |
| `--acao` | `#1b4d89` | `#6fa3e8` | Botão primário, item ativo, link, ponto final (`--primary`) |
| `--acao-forte` | `#143b6b` | `#8cb7ef` | Hover do botão primário |
| `--acao-suave` | `9%` de `--acao` | `14%` de `--acao` | Fundo de destaque ativo (`--accent`) |
| `--acao-texto` | `#ffffff` | `#121110` | Texto sobre `--acao` (`--primary-foreground`) |
| `--ok` / `--ok-suave` | `#156d37` / `#e7f4ec` | `#4ade80` / `rgba(74,222,128,.14)` | Estado concluído / avanço |
| `--alerta` / `--alerta-suave` | `#9a5407` / `#fcf2e3` | `#f0b45a` / `rgba(240,180,90,.14)` | Estado atenção / carga excedida |
| `--erro` / `--erro-suave` | `#b8252b` / `#fcebeb` | `#f38b8b` / `rgba(243,139,139,.14)` | Estado erro / falha (`--destructive`) |
| `--info` / `--info-suave` | `#1b4d89` / `#ebf1f9` | `#6fa3e8` / `rgba(111,163,232,.14)` | Estado informativo |
| `--fita` | `#b83227` | `#e05a4f` | Assinatura única (rasura no título, pino do marco atual) |
| `--foco` | `#1b4d89` | `#6fa3e8` | Anel de foco `2px` (`--ring`) |

## 3. Tipografia

Carregadas via `next/font/google` com `display: "swap"` em [`src/app/[locale]/layout.tsx`](src/app/[locale]/layout.tsx):

- **Bricolage Grotesque** (`--font-display`, pesos 600–800, `font-optical-sizing: auto`): títulos (`h1` tracking `-0.032em`, `h2`–`h3` tracking `-0.022em`, entrelinha `1.15`, `text-wrap: balance`).
- **Instrument Sans** (`--font-sans`): texto de leitura e controles, corpo base `16px`, entrelinha `1.5`, medida máxima de leitura `66ch`.
- **IBM Plex Mono** (`--font-mono`): durações (`45 min`), datas, contadores e números comparáveis com `font-variant-numeric: tabular-nums`.

Escala 1,25 a partir de `16px`:
`13px` (`--t-rotulo`) · `16px` (`--t-corpo`) · `20px` (`--t-1`) · `25px` (`--t-2`) · `31px` (`--t-3`) · `39px` (`--t-4`) · `49px` (`--t-5`) · `61px` (`--t-6`) · `76px` (`--t-7`).

Rótulos em maiúsculas: `13px`, peso `600`, tracking `+0.06em`, cor `--tinta-3`. Proibido texto de leitura abaixo de `15px` ou tamanho fora da escala sem comentário justificando.

## 4. Componentes

- **Botão:** altura mínima `44px` (`--alvo`); CTA principal `48px` (`--alvo-cta`), raio `10px` (`--r-controle`), anel de foco `2px solid var(--foco)` com `offset 2px`. Nunca `transition: all` — animar apenas `background-color, border-color, color, transform` em `120–180ms`.
- **Campo:** altura mínima `44px`, fundo `--superficie` ou `--rebaixo`, borda `1px solid var(--linha-forte)`, raio `10px` (`--r-controle`).
- **Card / painel:** fundo `--superficie`, borda `1px solid var(--linha)`, raio `16px` (`--r-card`), sem sombra decorativa. **Nunca card dentro de card.** Lista é lista, tabela é tabela.
- **Selo / chip:** raio `999px` (`--r-pilula`), padding `4px 10px`, apenas para estado real ou categoria funcional.
- **Tabela:** cabeçalho em `.rotulo`, células com `tabular-nums` alinhadas à direita para números, divisória `1px solid var(--linha)`.
- **Gaveta / modal:** única camada com `--sombra-gaveta` / `--sombra-alta`, largura máxima de gaveta lateral `440px`.
- **Estado vazio:** título curto, uma linha explicando o próximo passo e um único botão de ação.

## 5. Layout

- **Contêineres:** `72rem` (`--conteudo`) no painel e `64rem` para leitura longa; margem lateral fluida `clamp(16px, 5vw, 40px)`.
- **Espaço:** base `8px` (`--e-1` a `--e-16`). `4px` (`--e-meio`) apenas dentro de componente pequeno (ícone + texto, chip). Ritmo: `1×` (`24–32px`) quando o assunto continua, `2×` (`48–64px`) quando muda, `3×` (`96–128px`) na virada de seção.
- **Grade:** 12 colunas, goteira `clamp(16px, 2vw, 24px)`. Arranjos com tensão: `8/4`, `7/5`, `4/8`, `3/9`. `6/6` apenas para comparação equivalente. Evitar `4/4/4` genérico.
- **Raios:** `10px` (botão, campo, chip), `16px` (card), `999px` (pílula, avatar).
- **Movimento:** `--d-rapida` (`120ms`), `--d-media` (`180ms`), `--d-gaveta` (`260ms`), curva `cubic-bezier(0.2, 0.8, 0.2, 1)`. Tudo zera em `prefers-reduced-motion: reduce`.

## 6. Regras daqui pra frente

### 6.1 Moldura igual em toda tela
Toda tela autenticada do produto repete a mesma moldura no topo:
1. **Sobrelinha:** traço curto + texto em maiúsculas na cor `--acao` (ex.: `— HOJE · TERÇA`).
2. **Título curto com ponto final** em `Bricolage Grotesque` (ex.: `Hoje.`, `Roteiro.`, `Progresso.`). O ponto pode usar `--acao`.
3. **Uma linha de subtítulo** em `--tinta-2`. Nunca dois parágrafos.
4. **Controles à direita** na linha do título (no celular descem abaixo do subtítulo).

### 6.2 Miolo diferente em cada tela
Duas telas seguidas nunca podem ter a mesma estrutura dominante (ex.: faixa de 4 KPIs + tabela). Antes de implementar ou refatorar uma tela, confira ou registre sua estrutura dominante na tabela 6.8.

### 6.3 Números
Número grande `tabular-nums` + rótulo pequeno em maiúsculas (`13px`, `--tinta-3`); variação em chip `▲`/`▼`; comparação em uma linha curta. Sempre separar **frequência de prática** de **desempenho em tentativas comparáveis**.

### 6.4 Cards
Borda de `1px solid var(--linha)`, sem sombra. **Um único bloco cheio na cor `--acao` por tela** (o desafio de hoje ou a decisão principal); todo o resto em `--superficie` ou `--rebaixo`.

### 6.5 Imagem, marca e ícones
Marca própria em SVG (`20×20`, caderno com traço de rota em `--acao` e pino em `--fita`). Arte própria do mundo no Hero ([hero-logbook.jpg](public/images/hero-logbook.jpg)) com dimensão explícita e filtro por tema. Ícones de interface exclusivamente de `lucide-react`, com traço uniforme. Proibido emoji como ícone de interface.

### 6.6 Pouco texto
Onde cabe um número, uma linha do tempo ou um botão, não vai parágrafo explicativo.

### 6.7 Acessibilidade e responsivo
Contraste AA (`4,5:1` texto, `3:1` elementos grandes) em claro e escuro; leitura `≥ 15px` (base `16px`); zero rolagem horizontal a `360px`; alvo de toque `≥ 44px` (`48px` no CTA principal); `prefers-reduced-motion` respeitado.

### 6.8 Estrutura dominante de cada tela

| Tela | Estrutura dominante | Por quê |
|---|---|---|
| **Landing** (`/`) | **Cena ilustrada + friso rasgado + vitrine viva do caderno** (Hero `7/5` sobre arte própria com rasura única, friso `.papel-rasgado`, vitrine interativa com meta digitável e simulação `3h` vs. `90 min`, trilho `01–04`, contraste `5/7`) | Mostra a filosofia na abertura e prova o método ao vivo com a meta do visitante |
| **Diagnóstico / Nova Meta** | **Wizard guiado em 3 passos** (1. Objetivo e nível → 2. Rotina e prazo → 3. Prova final com sugestão IA → Prévia do Roteiro) | Elimina formulário denso de 7 campos e leva direto à prévia acionável |
| **Roadmap** (`/goals`, `/goals/[goalId]/roadmap`) | **Fita de Capítulos + Estúdio 7/5** (fita horizontal numerada de marcos com pino `--fita` + prova final no topo; pôster `--acao` da próxima sessão + sessões do marco à esquerda `7/12`; ritmo e pendências à direita `5/12`; gaveta `Sheet` para detalhes de qualquer marco; estudo focado `8/4` em `.caderno-pautado`) | Dá visão completa do horizonte até a meta e destaca a única ação imediata sem ruído de edição |
| **Hoje** (`/dashboard`) | **Pôster de decisão** (`8/4`: sessão de hoje em bloco cheio `--acao` com atalho direto para estudo e roteiro à esquerda; lista limpa das metas com progresso real à direita) | A tela existe para uma ação imediata por vez |
| **Progresso** | **Comparador lado a lado + extrato de tentativas** (desempenho comparável `7/5` separado da frequência semanal) | Impede confundir horas estudadas com evolução real |
| **Revisão Semanal** | **Prontuário de decisão** (relatos da semana + ajuste proposto antes/depois para aprovar, editar ou recusar) | O aprendiz decide conscientemente a carga da próxima semana |
| **Agenda** | **Calendário semanal com capacidade diária** (blocos de tempo compartilhados entre metas) | Garante que a soma das metas caiba nas horas reais |
| **Amostras** | **Gaveta de análise sobre peça** (texto, código, imagem ou áudio à esquerda + feedback pontual à direita) | Mantém a peça do aprendiz como centro da atenção |
| **Perfil e Cobrança** (`/profile`, `/billing`) | **Extrato e painel de controle** (saldo/franquia, sessões e conta em blocos limpos) | Consulta rápida de estado sem ruído |

## 7. Rotina de verificação visual

Obrigatória em toda tarefa que mexe em tela. Só commitar depois de passar:

1. Varredura estática: `node /home/luis/.gemini/config/skills/cara-propria/scripts/varredura.mjs .` sem `ERRO`.
2. Subir o app (`pnpm dev`) e abrir no navegador.
3. Autenticar com usuário de teste do banco local quando a tela for protegida.
4. Inspecionar a tela alterada em `360px`, `390px` e `1440px`, nos temas claro e escuro.
5. Executar `scripts/medir-no-navegador.js` no console do navegador para validar rolagem horizontal, tamanho de fonte, alvos de toque e contraste.
6. Conferir com a Parte 6 deste `DESIGN.md` e com `referencias/10-anti-ia.md`.
7. Corrigir e repetir até zerar falhas. Prints não vão para o repositório.
