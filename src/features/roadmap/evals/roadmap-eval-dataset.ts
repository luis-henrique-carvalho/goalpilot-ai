import type {
  BaselineStatus,
  DailyMinutesFields,
  DiagnosticBrief,
} from "@/features/goals/goals.schemas";
import { getRemainingAvailability } from "@/features/roadmap/roadmap.schemas";

export type RoadmapEvalCategory =
  "programming-ai" | "languages" | "academic-exams" | "creative-skills";

export interface RoadmapEvalCompetingChallenge {
  date: string;
  durationMinutes: number;
  goalTitle: string;
}

export interface RoadmapEvalScenario {
  id: string;
  label: string;
  category: RoadmapEvalCategory;
  locale: "en" | "pt-BR";
  today: string;
  goal: {
    id: string;
    outcome: string;
    targetDate: string;
    currentLevel: string | null;
    successCriterion: string;
    targetValue: string | null;
    baselineStatus: BaselineStatus;
    baselineValue: string | null;
    firstChallenge: string;
    diagnosticContext: DiagnosticBrief | null;
  };
  schedule: DailyMinutesFields & { timezone: string };
  masteredTopics: string[];
  otherGoalChallenges: RoadmapEvalCompetingChallenge[];
  expectedVerifiedUrls: string[];
}

/**
 * Computes remaining open study minutes per day for the scenario's current week,
 * subtracting competing active goal sessions and filtering past `goal.targetDate`.
 */
export function computeScenarioRemainingDays(
  scenario: RoadmapEvalScenario,
): { date: string; minutes: number }[] {
  return getRemainingAvailability(scenario.today, scenario.schedule)
    .filter((day) => day.date <= scenario.goal.targetDate)
    .map((day) => {
      const occupiedMinutes = scenario.otherGoalChallenges
        .filter((item) => item.date === day.date)
        .reduce((sum, item) => sum + item.durationMinutes, 0);
      return {
        date: day.date,
        minutes: Math.max(0, day.minutes - occupiedMinutes),
      };
    });
}

export const ROADMAP_EVAL_DATASET: readonly RoadmapEvalScenario[] = [
  {
    id: "ai-evals-en",
    label:
      "AI Engineering · LLM Eval & Guardrails (EN, recorded, competing goal)",
    category: "programming-ai",
    locale: "en",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-01",
      outcome:
        "Build and ship an automated LLM evaluation harness with Zod guardrails",
      targetDate: "2027-02-28",
      currentLevel: "Intermediate TypeScript developer",
      successCriterion:
        "Pass 20 deterministic and rubric-based eval cases at >= 80%",
      targetValue: "16/20 cases passing",
      baselineStatus: "recorded",
      baselineValue: "6/20 ad-hoc checks passing",
      firstChallenge:
        "Write a strict Zod schema and deterministic grader for structured extraction",
      diagnosticContext: {
        toolsOrStack: ["TypeScript", "Zod", "Vercel AI SDK", "Vitest"],
        blockers: [
          "Prompt drift across model upgrades",
          "Silent JSON schema mismatches",
        ],
        studyPreferences: [
          "Test-first coding drills",
          "Real debugging exercises",
        ],
        constraints: ["No local GPU; cloud API calls only"],
        notes:
          "Wants production-grade verification habits rather than toy notebooks.",
      },
    },
    schedule: {
      timezone: "America/New_York",
      mondayMinutes: 60,
      tuesdayMinutes: 0,
      wednesdayMinutes: 60,
      thursdayMinutes: 0,
      fridayMinutes: 45,
      saturdayMinutes: 90,
      sundayMinutes: 0,
    },
    masteredTopics: ["JSON Schema basics", "Basic OpenAI API calls"],
    otherGoalChallenges: [
      {
        date: "2026-12-14",
        durationMinutes: 30,
        goalTitle: "System Design Reading",
      },
    ],
    expectedVerifiedUrls: [
      "https://ai-sdk.dev/docs/ai-sdk-core/generating-structured-data",
    ],
  },
  {
    id: "ts-backend-pt",
    label:
      "Backend TypeScript · Módulos profundos e TDD (PT-BR, pending baseline)",
    category: "programming-ai",
    locale: "pt-BR",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-02",
      outcome:
        "Projetar serviços backend testáveis em TypeScript com Drizzle e TDD",
      targetDate: "2027-03-15",
      currentLevel: "Pleno em Node.js sem rotina de TDD",
      successCriterion:
        "Entregar módulo transacional com suíte de integração sem mocks frágeis",
      targetValue: "3 módulos revisados sem defeitos críticos",
      baselineStatus: "pending",
      baselineValue: null,
      firstChallenge:
        "Escrever teste de integração que falha para reserva atômica de créditos",
      diagnosticContext: {
        toolsOrStack: ["TypeScript", "PostgreSQL", "Drizzle ORM", "Vitest"],
        blockers: ["Acoplamento entre regras de negócio e queries SQL"],
        studyPreferences: ["Ciclos curtos Red-Green-Refactor"],
        constraints: ["Estuda após o expediente"],
        notes: null,
      },
    },
    schedule: {
      timezone: "America/Sao_Paulo",
      mondayMinutes: 45,
      tuesdayMinutes: 45,
      wednesdayMinutes: 0,
      thursdayMinutes: 45,
      fridayMinutes: 0,
      saturdayMinutes: 60,
      sundayMinutes: 0,
    },
    masteredTopics: ["Sintaxe TypeScript básica"],
    otherGoalChallenges: [],
    expectedVerifiedUrls: ["https://orm.drizzle.team/docs/transactions"],
  },
  {
    id: "python-etl-en",
    label: "Data Engineering · Polars & DuckDB Pipeline (EN, weekend-only)",
    category: "programming-ai",
    locale: "en",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-03",
      outcome:
        "Replace slow pandas ETL jobs with tested Polars and DuckDB pipelines",
      targetDate: "2027-03-31",
      currentLevel: "Comfortable with pandas scripts",
      successCriterion:
        "Process 5M rows in under 10s with idempotent Parquet partitions",
      targetValue: "< 10s runtime",
      baselineStatus: "recorded",
      baselineValue: "85s pandas script",
      firstChallenge:
        "Benchmark lazy Polars scan vs eager DataFrame on a 1M-row CSV",
      diagnosticContext: {
        toolsOrStack: ["Python 3.12", "Polars", "DuckDB", "pytest"],
        blockers: ["Out-of-memory crashes on joins"],
        studyPreferences: ["Benchmark-driven practice"],
        constraints: ["Only free on Saturday and Sunday mornings"],
        notes: "16GB laptop memory ceiling.",
      },
    },
    schedule: {
      timezone: "Europe/London",
      mondayMinutes: 0,
      tuesdayMinutes: 0,
      wednesdayMinutes: 0,
      thursdayMinutes: 0,
      fridayMinutes: 0,
      saturdayMinutes: 120,
      sundayMinutes: 120,
    },
    masteredTopics: ["Python list comprehensions", "Basic SQL SELECT"],
    otherGoalChallenges: [
      {
        date: "2026-12-19",
        durationMinutes: 60,
        goalTitle: "Acoustic Fingerpicking",
      },
    ],
    expectedVerifiedUrls: ["https://docs.pola.rs/user-guide/lazy/"],
  },
  {
    id: "nextjs-auth-pt",
    label:
      "Full-Stack Next.js · App Router e Isolamento Server/Client (PT-BR, late-week)",
    category: "programming-ai",
    locale: "pt-BR",
    today: "2026-12-17",
    goal: {
      id: "eval-goal-04",
      outcome:
        "Dominar Server Actions seguras e validação de fronteira no Next.js 16",
      targetDate: "2027-03-01",
      currentLevel:
        "Cria páginas React mas mistura código de servidor no cliente",
      successCriterion:
        "Implementar fluxo CRUD multi-tenant sem vazamento entre contas",
      targetValue: "100% das rotas protegidas com testes",
      baselineStatus: "pending",
      baselineValue: null,
      firstChallenge:
        "Auditar e isolar uma Server Action validando sessão e propriedade",
      diagnosticContext: {
        toolsOrStack: ["Next.js 16", "React 19", "Zod", "Better Auth"],
        blockers: ["Dúvida entre Server Components e Client Components"],
        studyPreferences: ["Refatoração guiada com checklist"],
        constraints: ["Semana atual já está na quinta-feira"],
        notes: null,
      },
    },
    schedule: {
      timezone: "America/Sao_Paulo",
      mondayMinutes: 45,
      tuesdayMinutes: 45,
      wednesdayMinutes: 45,
      thursdayMinutes: 45,
      fridayMinutes: 45,
      saturdayMinutes: 60,
      sundayMinutes: 0,
    },
    masteredTopics: ["HTML e CSS básicos", "Componentes React simples"],
    otherGoalChallenges: [],
    expectedVerifiedUrls: [
      "https://nextjs.org/docs/app/building-your-application/data-fetching/server-actions-and-mutations",
    ],
  },
  {
    id: "rust-cli-en",
    label: "Systems Programming · Rust CLI Indexer (EN, 30-min micro-sessions)",
    category: "programming-ai",
    locale: "en",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-05",
      outcome:
        "Build a fast parallel file search CLI in Rust with clean error handling",
      targetDate: "2027-04-30",
      currentLevel: "Read The Rust Book chapters 1-6",
      successCriterion:
        "Ship CLI passing integration tests for symlinks and UTF-8 edge cases",
      targetValue: "Zero clippy warnings + 10 integration tests",
      baselineStatus: "recorded",
      baselineValue: "Compiles small single-file exercises",
      firstChallenge:
        "Implement Result-based error propagation across two modules",
      diagnosticContext: {
        toolsOrStack: ["Rust", "cargo", "clap", "thiserror"],
        blockers: ["Borrow checker fights when sharing iterators"],
        studyPreferences: ["30-minute daily focused drills"],
        constraints: ["Strictly 30 minutes before work on weekdays"],
        notes: null,
      },
    },
    schedule: {
      timezone: "America/Chicago",
      mondayMinutes: 30,
      tuesdayMinutes: 30,
      wednesdayMinutes: 30,
      thursdayMinutes: 30,
      fridayMinutes: 30,
      saturdayMinutes: 0,
      sundayMinutes: 0,
    },
    masteredTopics: ["Cargo init and run", "Basic struct syntax"],
    otherGoalChallenges: [],
    expectedVerifiedUrls: [
      "https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html",
    ],
  },
  {
    id: "eng-interview-pt",
    label:
      "Idiomas · Entrevista Técnica em Inglês (PT-BR, pending, competing goal)",
    category: "languages",
    locale: "pt-BR",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-06",
      outcome:
        "Conduzir uma entrevista técnica de 20 minutos em inglês sem travar",
      targetDate: "2027-05-15",
      currentLevel: "B1 com boa leitura, trava ao falar sob pressão",
      successCriterion:
        "Simulação de 20 minutos respondendo 3 follow-ups sem recorrer ao português",
      targetValue: "20 minutos contínuos em inglês",
      baselineStatus: "pending",
      baselineValue: null,
      firstChallenge:
        "Gravar explicação de 2 minutos de uma decisão técnica sem ler roteiro",
      diagnosticContext: {
        toolsOrStack: ["Gravador de voz", "Cartões de vocabulário técnico"],
        blockers: [
          "Tradução mental antes de responder",
          "Preposições em trade-offs",
        ],
        studyPreferences: ["Prática oral curta com autoescuta"],
        constraints: ["Ambiente silencioso apenas após 20h"],
        notes: "Caso clássico de referência do piloto.",
      },
    },
    schedule: {
      timezone: "America/Sao_Paulo",
      mondayMinutes: 0,
      tuesdayMinutes: 60,
      wednesdayMinutes: 0,
      thursdayMinutes: 45,
      fridayMinutes: 0,
      saturdayMinutes: 60,
      sundayMinutes: 30,
    },
    masteredTopics: ["Present Simple", "Vocabulário básico de TI"],
    otherGoalChallenges: [
      {
        date: "2026-12-15",
        durationMinutes: 30,
        goalTitle: "Arquitetura de Sistemas",
      },
    ],
    expectedVerifiedUrls: [
      "https://learnenglish.britishcouncil.org/skills/speaking",
    ],
  },
  {
    id: "spanish-relocation-en",
    label: "Languages · Conversational Spanish (EN, 30-min micro-sessions)",
    category: "languages",
    locale: "en",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-07",
      outcome:
        "Handle apartment hunting, banking, and clinic visits in Spanish",
      targetDate: "2027-04-01",
      currentLevel: "A1 false beginner",
      successCriterion:
        "Complete three 5-minute unscripted roleplays at natural speed",
      targetValue: "3 roleplays without English fallback",
      baselineStatus: "recorded",
      baselineValue: "Orders food with memorized phrases",
      firstChallenge:
        "Record a 90-second apartment inquiry roleplay using past and future frames",
      diagnosticContext: {
        toolsOrStack: ["Audio recorder", "Spaced repetition deck"],
        blockers: [
          "Confusing por vs para",
          "Listening to fast native speakers",
        ],
        studyPreferences: ["Scenario roleplays", "Shadowing short dialogues"],
        constraints: ["Commute-friendly 30m audio sessions"],
        notes: null,
      },
    },
    schedule: {
      timezone: "America/Los_Angeles",
      mondayMinutes: 30,
      tuesdayMinutes: 30,
      wednesdayMinutes: 0,
      thursdayMinutes: 30,
      fridayMinutes: 30,
      saturdayMinutes: 30,
      sundayMinutes: 0,
    },
    masteredTopics: ["Basic greetings", "Numbers 1-100"],
    otherGoalChallenges: [],
    expectedVerifiedUrls: [
      "https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/",
    ],
  },
  {
    id: "japanese-jlpt-n4-pt",
    label: "Idiomas · Preparação JLPT N4 (PT-BR, pending, weekend-only)",
    category: "languages",
    locale: "pt-BR",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-08",
      outcome:
        "Alcançar pontuação de aprovação em simulado completo do JLPT N4",
      targetDate: "2027-06-01",
      currentLevel: "JLPT N5 concluído",
      successCriterion:
        "Fazer >= 110/180 em simulado oficial cronometrado de N4",
      targetValue: "110/180 pontos",
      baselineStatus: "pending",
      baselineValue: null,
      firstChallenge:
        "Resolver bloco diagnóstico de 15 questões de gramática e escuta N4",
      diagnosticContext: {
        toolsOrStack: ["Anki", "Áudios de simulado JLPT"],
        blockers: [
          "Confusão entre formas passiva e causativa",
          "Leitura lenta de kanji",
        ],
        studyPreferences: ["Drills cronometrados de leitura e escuta"],
        constraints: ["Disponível apenas sábados e domingos"],
        notes: null,
      },
    },
    schedule: {
      timezone: "America/Sao_Paulo",
      mondayMinutes: 0,
      tuesdayMinutes: 0,
      wednesdayMinutes: 0,
      thursdayMinutes: 0,
      fridayMinutes: 0,
      saturdayMinutes: 90,
      sundayMinutes: 90,
    },
    masteredTopics: ["Hiragana", "Katakana", "Partículas básicas wa ga wo"],
    otherGoalChallenges: [],
    expectedVerifiedUrls: ["https://www.jlpt.jp/e/samples/sampleindex.html"],
  },
  {
    id: "french-b2-en",
    label:
      "Languages · French B2 Argumentative Speaking (EN, late-week + competing goal)",
    category: "languages",
    locale: "en",
    today: "2026-12-18",
    goal: {
      id: "eval-goal-09",
      outcome:
        "Defend an opinionated 8-minute French presentation with counter-arguments",
      targetDate: "2027-04-15",
      currentLevel: "B1 conversational",
      successCriterion:
        "Deliver DELF B2 production orale simulation with <= 3 connector gaps",
      targetValue: "16/25 speaking rubric",
      baselineStatus: "recorded",
      baselineValue: "11/25 on sample DELF B2 prompt",
      firstChallenge:
        "Record a 3-minute two-sided argument using explicit discourse markers",
      diagnosticContext: {
        toolsOrStack: ["Voice memos", "RFI Savoirs transcripts"],
        blockers: ["Overusing 'mais' and 'donc'", "Subjunctive hesitation"],
        studyPreferences: [
          "Structured argument templates",
          "Transcript comparison",
        ],
        constraints: ["Only Friday evening through Sunday left this week"],
        notes: null,
      },
    },
    schedule: {
      timezone: "Europe/Paris",
      mondayMinutes: 45,
      tuesdayMinutes: 0,
      wednesdayMinutes: 45,
      thursdayMinutes: 0,
      fridayMinutes: 45,
      saturdayMinutes: 90,
      sundayMinutes: 45,
    },
    masteredTopics: ["Passe compose vs imparfait basics"],
    otherGoalChallenges: [
      {
        date: "2026-12-19",
        durationMinutes: 45,
        goalTitle: "AWS Solutions Architect",
      },
    ],
    expectedVerifiedUrls: ["https://savoirs.rfi.fr/fr/apprendre-enseigner"],
  },
  {
    id: "pt-presentation-en",
    label:
      "Languages · Brazilian Portuguese Product Pitch (EN, pending, null diagnosticContext)",
    category: "languages",
    locale: "en",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-10",
      outcome:
        "Present a 10-minute SaaS product demo in natural Brazilian Portuguese",
      targetDate: "2027-03-20",
      currentLevel: "A2 reading, hesitant speaking",
      successCriterion:
        "Run a 10-minute demo and answer 4 customer questions in Portuguese",
      targetValue: "10-minute demo + 4 Q&A",
      baselineStatus: "pending",
      baselineValue: null,
      firstChallenge:
        "Record a 2-minute product overview in Portuguese without English words",
      diagnosticContext: null,
    },
    schedule: {
      timezone: "America/New_York",
      mondayMinutes: 40,
      tuesdayMinutes: 0,
      wednesdayMinutes: 40,
      thursdayMinutes: 0,
      fridayMinutes: 40,
      saturdayMinutes: 0,
      sundayMinutes: 0,
    },
    masteredTopics: [],
    otherGoalChallenges: [],
    expectedVerifiedUrls: ["https://www.gov.br/mre/pt-br"],
  },
  {
    id: "aws-saa-en",
    label:
      "Exams · AWS Solutions Architect Associate (EN, recorded, masteredTopics)",
    category: "academic-exams",
    locale: "en",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-11",
      outcome:
        "Score 820+ on AWS Solutions Architect Associate (SAA-C03) mock exams",
      targetDate: "2027-03-10",
      currentLevel:
        "Uses EC2 and S3 at work, weak on VPC peering and cost trade-offs",
      successCriterion:
        "Score >= 82% across two full 65-question timed practice exams",
      targetValue: "820/1000 score",
      baselineStatus: "recorded",
      baselineValue: "61% on 30-question diagnostic",
      firstChallenge:
        "Diagram and compare 3 multi-AZ VPC routing scenarios under latency constraints",
      diagnosticContext: {
        toolsOrStack: ["AWS Free Tier", "Official SAA-C03 Exam Guide"],
        blockers: [
          "Confusing Transit Gateway vs VPC Peering",
          "DynamoDB capacity modes",
        ],
        studyPreferences: [
          "Scenario comparison tables",
          "Timed question post-mortems",
        ],
        constraints: [
          "No paid exam simulator yet; using official docs and self-tests",
        ],
        notes: null,
      },
    },
    schedule: {
      timezone: "America/Toronto",
      mondayMinutes: 45,
      tuesdayMinutes: 45,
      wednesdayMinutes: 60,
      thursdayMinutes: 45,
      fridayMinutes: 0,
      saturdayMinutes: 60,
      sundayMinutes: 0,
    },
    masteredTopics: ["IAM users and roles", "S3 bucket permissions"],
    otherGoalChallenges: [
      {
        date: "2026-12-16",
        durationMinutes: 30,
        goalTitle: "French B2 Practice",
      },
    ],
    expectedVerifiedUrls: [
      "https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html",
    ],
  },
  {
    id: "enem-math-pt",
    label: "Exames · Matemática ENEM 36/45 (PT-BR, pending, micro-sessions)",
    category: "academic-exams",
    locale: "pt-BR",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-12",
      outcome:
        "Subir desempenho em Matemática do ENEM para 36 acertos em 45 questões",
      targetDate: "2027-05-30",
      currentLevel: "21/45 acertos no último simulado",
      successCriterion:
        "Acertar >= 36/45 em simulado oficial respeitando média de 3 min/questão",
      targetValue: "36/45 questões",
      baselineStatus: "pending",
      baselineValue: null,
      firstChallenge:
        "Resolver bloco cronometrado de 10 questões mistas de funções e geometria",
      diagnosticContext: {
        toolsOrStack: ["Caderno de erros", "Provas anteriores do INEP"],
        blockers: ["Perder tempo na interpretação de enunciados longos"],
        studyPreferences: ["Blocos curtos cronometrados com revisão de erro"],
        constraints: ["Sessões curtas de 30 min nos dias úteis"],
        notes: "Já domina aritmética básica.",
      },
    },
    schedule: {
      timezone: "America/Sao_Paulo",
      mondayMinutes: 30,
      tuesdayMinutes: 30,
      wednesdayMinutes: 30,
      thursdayMinutes: 30,
      fridayMinutes: 0,
      saturdayMinutes: 60,
      sundayMinutes: 0,
    },
    masteredTopics: ["Regra de três simples", "Porcentagem básica"],
    otherGoalChallenges: [],
    expectedVerifiedUrls: [
      "https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem/provas-e-gabaritos",
    ],
  },
  {
    id: "oab-constitucional-pt",
    label:
      "Exames · Direito Constitucional OAB (PT-BR, recorded, weekend-only)",
    category: "academic-exams",
    locale: "pt-BR",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-13",
      outcome:
        "Acertar 90% das questões de Controle de Constitucionalidade e Direitos Fundamentais na OAB",
      targetDate: "2027-04-20",
      currentLevel:
        "Acerta 50% por confundir competências do STF e ações de controle",
      successCriterion:
        "Resolver 30 questões inéditas da FGV com >= 27 acertos justificados",
      targetValue: "27/30 questões",
      baselineStatus: "recorded",
      baselineValue: "15/30 no último bloco FGV",
      firstChallenge:
        "Construir matriz comparativa entre ADI, ADC, ADPF e controle difuso",
      diagnosticContext: {
        toolsOrStack: [
          "Constituição Federal comentada",
          "Banco de questões FGV",
        ],
        blockers: ["Trocar legitimados ativos e efeitos modulados"],
        studyPreferences: ["Quadros comparativos + bateria de questões"],
        constraints: [
          "Estágio em tempo integral na semana; foco no fim de semana",
        ],
        notes: null,
      },
    },
    schedule: {
      timezone: "America/Sao_Paulo",
      mondayMinutes: 0,
      tuesdayMinutes: 0,
      wednesdayMinutes: 0,
      thursdayMinutes: 0,
      fridayMinutes: 0,
      saturdayMinutes: 120,
      sundayMinutes: 90,
    },
    masteredTopics: ["Organização básica dos Três Poderes"],
    otherGoalChallenges: [],
    expectedVerifiedUrls: [
      "https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm",
    ],
  },
  {
    id: "calc2-integrals-en",
    label:
      "Academic · Multivariable Calculus Exam (EN, pending, full day blocked by other goal)",
    category: "academic-exams",
    locale: "en",
    today: "2026-12-17",
    goal: {
      id: "eval-goal-14",
      outcome: "Pass university Vector Calculus midterm with >= 85%",
      targetDate: "2027-02-20",
      currentLevel:
        "Solid on single-variable integration, rusty on coordinate transforms",
      successCriterion:
        "Solve 6 unseen line/surface integral problems in 60 minutes with full proofs",
      targetValue: "85% on timed practice exam",
      baselineStatus: "pending",
      baselineValue: null,
      firstChallenge:
        "Complete a 3-problem diagnostic on double integrals in polar coordinates",
      diagnosticContext: {
        toolsOrStack: ["Paper notebook", "Paul's Online Math Notes"],
        blockers: ["Setting region bounds when switching integration order"],
        studyPreferences: ["Worked derivations before speed drills"],
        constraints: [
          "Thursday is completely booked by another course deadline",
        ],
        notes: null,
      },
    },
    schedule: {
      timezone: "America/New_York",
      mondayMinutes: 45,
      tuesdayMinutes: 45,
      wednesdayMinutes: 45,
      thursdayMinutes: 45,
      fridayMinutes: 60,
      saturdayMinutes: 90,
      sundayMinutes: 0,
    },
    masteredTopics: ["Single-variable u-substitution", "Partial derivatives"],
    otherGoalChallenges: [
      {
        date: "2026-12-17",
        durationMinutes: 45,
        goalTitle: "Linear Algebra Lab",
      },
    ],
    expectedVerifiedUrls: [
      "https://tutorial.math.lamar.edu/Classes/CalcIII/DoubleIntegrals.aspx",
    ],
  },
  {
    id: "gre-quant-pt",
    label:
      "Exames · GRE Quantitative Reasoning 164+ (PT-BR, recorded, competing goal)",
    category: "academic-exams",
    locale: "pt-BR",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-15",
      outcome:
        "Alcançar 164+ em GRE Quantitative Reasoning para candidatura de mestrado",
      targetDate: "2027-04-10",
      currentLevel: "155 em simulado diagnóstico",
      successCriterion:
        "Completar duas seções adaptativas de 27 questões dentro do tempo com >= 164",
      targetValue: "164/170 Quant",
      baselineStatus: "recorded",
      baselineValue: "155 Quant",
      firstChallenge:
        "Atacar 12 questões de Quantitative Comparison sobre desigualdades e contagem",
      diagnosticContext: {
        toolsOrStack: ["ETS Official Guide", "Cronômetro"],
        blockers: [
          "Armadilhas com números negativos e zero em Quantitative Comparison",
        ],
        studyPreferences: ["Análise de atalhos algébricos vs teste de casos"],
        constraints: ["Segunda-feira já tem 30m ocupados por inglês"],
        notes: null,
      },
    },
    schedule: {
      timezone: "America/Sao_Paulo",
      mondayMinutes: 60,
      tuesdayMinutes: 0,
      wednesdayMinutes: 60,
      thursdayMinutes: 0,
      fridayMinutes: 45,
      saturdayMinutes: 60,
      sundayMinutes: 0,
    },
    masteredTopics: ["Equações lineares", "Média aritmética simples"],
    otherGoalChallenges: [
      {
        date: "2026-12-14",
        durationMinutes: 30,
        goalTitle: "Entrevista em Inglês",
      },
    ],
    expectedVerifiedUrls: [
      "https://www.ets.org/gre/test-takers/general-test/prepare/content/quantitative-reasoning.html",
    ],
  },
  {
    id: "portrait-photo-pt",
    label:
      "Criativo · Portfólio de Retratos com Luz Natural (PT-BR, pending, weekend-only)",
    category: "creative-skills",
    locale: "pt-BR",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-16",
      outcome:
        "Montar um portfólio consistente de 10 retratos externos com luz natural",
      targetDate: "2027-04-25",
      currentLevel:
        "Fotografa no modo automático, sem controle intencional de contraste",
      successCriterion:
        "Entregar 10 retratos editados com exposição equilibrada e direção clara",
      targetValue: "10 retratos aprovados em rubrica",
      baselineStatus: "pending",
      baselineValue: null,
      firstChallenge:
        "Fazer ensaio diagnóstico de 15 fotos perto de uma janela usando apenas luz lateral",
      diagnosticContext: {
        toolsOrStack: ["Câmera mirrorless 50mm f/1.8", "Darktable"],
        blockers: ["Sombras duras no rosto ao meio-dia", "Poses travadas"],
        studyPreferences: [
          "Prática com modelo em sessões curtas",
          "Crítica visual",
        ],
        constraints: [
          "Só consegue fotografar com luz natural no fim de semana",
        ],
        notes: "Exemplo direto do PRD de fotografia.",
      },
    },
    schedule: {
      timezone: "America/Sao_Paulo",
      mondayMinutes: 0,
      tuesdayMinutes: 0,
      wednesdayMinutes: 0,
      thursdayMinutes: 0,
      fridayMinutes: 0,
      saturdayMinutes: 90,
      sundayMinutes: 90,
    },
    masteredTopics: ["Triângulo de exposição básico"],
    otherGoalChallenges: [],
    expectedVerifiedUrls: ["https://docs.darktable.org/usermanual/4.8/en/"],
  },
  {
    id: "fingerstyle-guitar-en",
    label:
      "Creative · Acoustic Fingerpicking at 90 BPM (EN, recorded, 30-min micro-sessions)",
    category: "creative-skills",
    locale: "en",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-17",
      outcome:
        "Play 3 Travis-picking acoustic guitar arrangements cleanly at 90 BPM",
      targetDate: "2027-04-15",
      currentLevel: "Plays open chords and simple arpeggios at 65 BPM",
      successCriterion:
        "Record 3 full arrangements to metronome at 90 BPM with steady thumb bass",
      targetValue: "3 clean takes at 90 BPM",
      baselineStatus: "recorded",
      baselineValue: "16 bars at 65 BPM with thumb hesitation",
      firstChallenge:
        "Drill alternating-bass thumb independence over C and G for 10 minutes",
      diagnosticContext: {
        toolsOrStack: ["Steel-string acoustic guitar", "Metronome app"],
        blockers: [
          "Right-hand thumb drifts off beat when adding melody syncopation",
        ],
        studyPreferences: [
          "Slow-tempo isolation loops",
          "Self-recording review",
        ],
        constraints: ["30-minute evening cap to avoid waking family"],
        notes: null,
      },
    },
    schedule: {
      timezone: "America/Denver",
      mondayMinutes: 30,
      tuesdayMinutes: 30,
      wednesdayMinutes: 0,
      thursdayMinutes: 30,
      fridayMinutes: 30,
      saturdayMinutes: 30,
      sundayMinutes: 0,
    },
    masteredTopics: ["Open chords C G D Em", "Basic down-up strumming"],
    otherGoalChallenges: [],
    expectedVerifiedUrls: [
      "https://www.justinguitar.com/guitar-lessons/travis-picking-pattern-fo-102",
    ],
  },
  {
    id: "figma-design-system-pt",
    label:
      "Criativo · Design System Acessível no Figma (PT-BR, recorded, competing goal)",
    category: "creative-skills",
    locale: "pt-BR",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-18",
      outcome:
        "Construir biblioteca de componentes com tokens e contraste WCAG AA no Figma",
      targetDate: "2027-03-25",
      currentLevel:
        "Monta telas soltas com Auto Layout sem variáveis semânticas",
      successCriterion:
        "Publicar kit com 12 componentes responsivos, tokens claro/escuro e contraste AA",
      targetValue: "12 componentes com 0 falhas WCAG AA",
      baselineStatus: "recorded",
      baselineValue: "3 botões sem tokens de estado",
      firstChallenge:
        "Estruturar coleção de variáveis primitivas e semânticas para botão e input",
      diagnosticContext: {
        toolsOrStack: ["Figma Variables", "Stark Contrast Checker"],
        blockers: [
          "Nomenclatura inconsistente de tokens",
          "Estados de foco ignorados",
        ],
        studyPreferences: ["Construção incremental de biblioteca real"],
        constraints: [
          "Terça tem parte do horário ocupado por estudo de idiomas",
        ],
        notes: null,
      },
    },
    schedule: {
      timezone: "America/Sao_Paulo",
      mondayMinutes: 45,
      tuesdayMinutes: 60,
      wednesdayMinutes: 0,
      thursdayMinutes: 45,
      fridayMinutes: 0,
      saturdayMinutes: 60,
      sundayMinutes: 0,
    },
    masteredTopics: ["Auto Layout básico", "Frames e grids simples"],
    otherGoalChallenges: [
      {
        date: "2026-12-15",
        durationMinutes: 30,
        goalTitle: "Espanhol Conversação",
      },
    ],
    expectedVerifiedUrls: [
      "https://help.figma.com/hc/en-us/articles/15339657135383-Guide-to-variables-in-Figma",
    ],
  },
  {
    id: "watercolor-sketch-en",
    label:
      "Creative · Urban Watercolor Sketching (EN, pending, late-week micro-sessions)",
    category: "creative-skills",
    locale: "en",
    today: "2026-12-18",
    goal: {
      id: "eval-goal-19",
      outcome:
        "Paint 12 expressive 20-minute urban watercolor sketches with controlled washes",
      targetDate: "2027-04-30",
      currentLevel:
        "Sketches with fineliner, struggles with muddy watercolor layers",
      successCriterion:
        "Complete 12 dated sketchbook spreads with clean value separation",
      targetValue: "12 completed spreads",
      baselineStatus: "pending",
      baselineValue: null,
      firstChallenge:
        "Paint a 2-value monochrome street corner study focusing on dry-vs-wet timing",
      diagnosticContext: {
        toolsOrStack: [
          "Pocket 12-pan watercolor set",
          "300gsm cold-press sketchbook",
        ],
        blockers: ["Overworking damp paper causing blooms and muddy grays"],
        studyPreferences: [
          "Timed 20-minute studies",
          "Limited 3-pigment palette",
        ],
        constraints: [
          "Only 30 minutes per day from Friday to Sunday this week",
        ],
        notes: null,
      },
    },
    schedule: {
      timezone: "Europe/Berlin",
      mondayMinutes: 30,
      tuesdayMinutes: 0,
      wednesdayMinutes: 30,
      thursdayMinutes: 0,
      fridayMinutes: 30,
      saturdayMinutes: 30,
      sundayMinutes: 30,
    },
    masteredTopics: ["Basic two-point perspective ink lines"],
    otherGoalChallenges: [],
    expectedVerifiedUrls: ["https://www.handprint.com/HP/WCL/water.html"],
  },
  {
    id: "podcast-editing-pt",
    label:
      "Criativo · Produção e Mixagem de Podcast (PT-BR, recorded, null diagnosticContext)",
    category: "creative-skills",
    locale: "pt-BR",
    today: "2026-12-14",
    goal: {
      id: "eval-goal-20",
      outcome:
        "Roteirizar, editar e masterizar 4 episódios piloto de podcast narrativo em -16 LUFS",
      targetDate: "2027-03-30",
      currentLevel: "Grava áudio bruto mas sem consistência de volume e ritmo",
      successCriterion:
        "Exportar 4 episódios de 10 minutos sem ruído audível e loudness em -16 LUFS",
      targetValue: "4 episódios masterizados",
      baselineStatus: "recorded",
      baselineValue: "1 piloto bruto com -24 LUFS e respiração alta",
      firstChallenge:
        "Aplicar cadeia de EQ, compressão e normalização em trecho de 3 minutos",
      diagnosticContext: null,
    },
    schedule: {
      timezone: "America/Sao_Paulo",
      mondayMinutes: 0,
      tuesdayMinutes: 45,
      wednesdayMinutes: 0,
      thursdayMinutes: 45,
      fridayMinutes: 0,
      saturdayMinutes: 90,
      sundayMinutes: 0,
    },
    masteredTopics: ["Corte básico de silêncios no Audacity"],
    otherGoalChallenges: [
      {
        date: "2026-12-19",
        durationMinutes: 45,
        goalTitle: "Retratos em Luz Natural",
      },
    ],
    expectedVerifiedUrls: [
      "https://manual.audacityteam.org/man/loudness_normalization.html",
    ],
  },
];
