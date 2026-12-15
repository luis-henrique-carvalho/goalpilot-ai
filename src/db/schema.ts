import { relations, sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_userId_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("account_userId_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

export const subscription = pgTable(
  "subscription",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "cascade" }),
    stripeCustomerId: text("stripe_customer_id").notNull().unique(),
    stripeSubscriptionId: text("stripe_subscription_id").unique(),
    stripePriceId: text("stripe_price_id"),
    planKey: text("plan_key").default("free").notNull(),
    billingInterval: text("billing_interval"),
    status: text("status").default("incomplete").notNull(),
    trialUsed: boolean("trial_used").default(false).notNull(),
    trialEndsAt: timestamp("trial_ends_at"),
    currentPeriodEnd: timestamp("current_period_end"),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("subscription_userId_idx").on(table.userId)],
);

export const stripeWebhookEvent = pgTable("stripe_webhook_event", {
  eventId: text("event_id").primaryKey(),
  type: text("type").notNull(),
  processedAt: timestamp("processed_at").defaultNow().notNull(),
});

export const studySchedule = pgTable("study_schedule", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  timezone: text("timezone").notNull(),
  mondayMinutes: integer("monday_minutes").default(0).notNull(),
  tuesdayMinutes: integer("tuesday_minutes").default(0).notNull(),
  wednesdayMinutes: integer("wednesday_minutes").default(0).notNull(),
  thursdayMinutes: integer("thursday_minutes").default(0).notNull(),
  fridayMinutes: integer("friday_minutes").default(0).notNull(),
  saturdayMinutes: integer("saturday_minutes").default(0).notNull(),
  sundayMinutes: integer("sunday_minutes").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const learningGoal = pgTable(
  "learning_goal",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    outcome: text("outcome").notNull(),
    targetDate: text("target_date").notNull(),
    currentLevel: text("current_level"),
    successCriterion: text("success_criterion").notNull(),
    targetValue: text("target_value"),
    baselineValue: text("baseline_value"),
    baselineStatus: text("baseline_status").default("pending").notNull(),
    firstChallenge: text("first_challenge").notNull(),
    diagnosticContextJson: text("diagnostic_context_json"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("learning_goal_userId_idx").on(table.userId)],
);

export const learningRoadmapProposal = pgTable(
  "learning_roadmap_proposal",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    goalId: text("goal_id")
      .notNull()
      .references(() => learningGoal.id, { onDelete: "cascade" }),
    parentProposalId: text("parent_proposal_id").references(
      (): AnyPgColumn => learningRoadmapProposal.id,
      { onDelete: "set null" },
    ),
    status: text("status").notNull().default("pending"),
    locale: text("locale").notNull(),
    weekStart: text("week_start").notNull(),
    timezone: text("timezone").notNull(),
    pedagogicalSummary: text("pedagogical_summary"),
    generationMetadataJson: text("generation_metadata_json"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("learning_roadmap_proposal_goal_idx").on(table.goalId),
    index("learning_roadmap_proposal_parent_idx").on(table.parentProposalId),
    uniqueIndex("learning_roadmap_proposal_active_goal_idx")
      .on(table.goalId)
      .where(sql`${table.status} = 'active'`),
    uniqueIndex("learning_roadmap_proposal_pending_goal_idx")
      .on(table.goalId)
      .where(sql`${table.status} = 'pending'`),
  ],
);

export const learningRoadmapMilestone = pgTable(
  "learning_roadmap_milestone",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    proposalId: text("proposal_id")
      .notNull()
      .references(() => learningRoadmapProposal.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    whyThisPhaseNow: text("why_this_phase_now"),
    targetDate: text("target_date").notNull(),
    durationWeeks: integer("duration_weeks"),
    estimatedHours: integer("estimated_hours"),
    competencyGoal: text("competency_goal"),
    exitProof: text("exit_proof"),
    exitCriteriaJson: text("exit_criteria_json"),
    subSkillsJson: text("sub_skills_json"),
    topicsJson: text("topics_json").default("[]").notNull(),
    prerequisiteMilestoneIdsJson: text("prerequisite_milestone_ids_json"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("learning_roadmap_milestone_proposal_idx").on(table.proposalId),
    index("learning_roadmap_milestone_proposal_order_idx").on(
      table.proposalId,
      table.orderIndex,
    ),
  ],
);

export const learningRoadmapChallenge = pgTable(
  "learning_roadmap_challenge",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    proposalId: text("proposal_id")
      .notNull()
      .references(() => learningRoadmapProposal.id, { onDelete: "cascade" }),
    milestoneId: uuid("milestone_id")
      .notNull()
      .references(() => learningRoadmapMilestone.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull(),
    title: text("title").notNull(),
    date: text("date").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    instructions: text("instructions").notNull(),
    completionCriterion: text("completion_criterion").notNull(),
    whyItMatters: text("why_it_matters"),
    conceptBriefingJson: text("concept_briefing_json"),
    commonPitfallsJson: text("common_pitfalls_json"),
    stepsJson: text("steps_json"),
    deliverableJson: text("deliverable_json"),
    hint: text("hint"),
    workedExampleJson: text("worked_example_json"),
    selfCheckRubricJson: text("self_check_rubric_json"),
    resourcesJson: text("resources_json"),
    isReferenceChallenge: boolean("is_reference_challenge")
      .default(false)
      .notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("learning_roadmap_challenge_proposal_idx").on(table.proposalId),
    index("learning_roadmap_challenge_milestone_idx").on(table.milestoneId),
    index("learning_roadmap_challenge_proposal_order_idx").on(
      table.proposalId,
      table.orderIndex,
    ),
    index("learning_roadmap_challenge_proposal_date_idx").on(
      table.proposalId,
      table.date,
    ),
  ],
);

export const learningRoadmapMasteredTopic = pgTable(
  "learning_roadmap_mastered_topic",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    goalId: text("goal_id")
      .notNull()
      .references(() => learningGoal.id, { onDelete: "cascade" }),
    topic: text("topic").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("learning_roadmap_mastered_topic_goal_topic_idx").on(
      table.goalId,
      table.topic,
    ),
  ],
);

export const learningAnalyticsEvent = pgTable(
  "learning_analytics_event",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    goalId: text("goal_id").references(() => learningGoal.id, {
      onDelete: "set null",
    }),
    eventType: text("event_type").notNull(),
    metadataJson: text("metadata_json"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("learning_analytics_event_userId_idx").on(table.userId),
    index("learning_analytics_event_goalId_idx").on(table.goalId),
  ],
);

export const userRelations = relations(user, ({ many, one }) => ({
  sessions: many(session),
  accounts: many(account),
  subscription: one(subscription),
  studySchedule: one(studySchedule),
  learningGoals: many(learningGoal),
  learningAnalyticsEvents: many(learningAnalyticsEvent),
}));

export const studyScheduleRelations = relations(studySchedule, ({ one }) => ({
  user: one(user, {
    fields: [studySchedule.userId],
    references: [user.id],
  }),
}));

export const learningGoalRelations = relations(
  learningGoal,
  ({ many, one }) => ({
    user: one(user, {
      fields: [learningGoal.userId],
      references: [user.id],
    }),
    roadmapProposals: many(learningRoadmapProposal),
    masteredTopics: many(learningRoadmapMasteredTopic),
    analyticsEvents: many(learningAnalyticsEvent),
  }),
);

export const learningRoadmapProposalRelations = relations(
  learningRoadmapProposal,
  ({ many, one }) => ({
    user: one(user, {
      fields: [learningRoadmapProposal.userId],
      references: [user.id],
    }),
    goal: one(learningGoal, {
      fields: [learningRoadmapProposal.goalId],
      references: [learningGoal.id],
    }),
    parentProposal: one(learningRoadmapProposal, {
      fields: [learningRoadmapProposal.parentProposalId],
      references: [learningRoadmapProposal.id],
      relationName: "proposalLineage",
    }),
    childProposals: many(learningRoadmapProposal, {
      relationName: "proposalLineage",
    }),
    milestones: many(learningRoadmapMilestone),
    challenges: many(learningRoadmapChallenge),
  }),
);

export const learningRoadmapMilestoneRelations = relations(
  learningRoadmapMilestone,
  ({ many, one }) => ({
    proposal: one(learningRoadmapProposal, {
      fields: [learningRoadmapMilestone.proposalId],
      references: [learningRoadmapProposal.id],
    }),
    challenges: many(learningRoadmapChallenge),
  }),
);

export const learningRoadmapChallengeRelations = relations(
  learningRoadmapChallenge,
  ({ one }) => ({
    proposal: one(learningRoadmapProposal, {
      fields: [learningRoadmapChallenge.proposalId],
      references: [learningRoadmapProposal.id],
    }),
    milestone: one(learningRoadmapMilestone, {
      fields: [learningRoadmapChallenge.milestoneId],
      references: [learningRoadmapMilestone.id],
    }),
  }),
);

export const learningRoadmapMasteredTopicRelations = relations(
  learningRoadmapMasteredTopic,
  ({ one }) => ({
    user: one(user, {
      fields: [learningRoadmapMasteredTopic.userId],
      references: [user.id],
    }),
    goal: one(learningGoal, {
      fields: [learningRoadmapMasteredTopic.goalId],
      references: [learningGoal.id],
    }),
  }),
);

export const learningAnalyticsEventRelations = relations(
  learningAnalyticsEvent,
  ({ one }) => ({
    user: one(user, {
      fields: [learningAnalyticsEvent.userId],
      references: [user.id],
    }),
    goal: one(learningGoal, {
      fields: [learningAnalyticsEvent.goalId],
      references: [learningGoal.id],
    }),
  }),
);

export const subscriptionRelations = relations(subscription, ({ one }) => ({
  user: one(user, {
    fields: [subscription.userId],
    references: [user.id],
  }),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));

export type User = typeof user.$inferSelect;
export type NewUser = typeof user.$inferInsert;
export type Session = typeof session.$inferSelect;
export type NewSession = typeof session.$inferInsert;
export type Account = typeof account.$inferSelect;
export type NewAccount = typeof account.$inferInsert;
export type Verification = typeof verification.$inferSelect;
export type NewVerification = typeof verification.$inferInsert;
export type Subscription = typeof subscription.$inferSelect;
export type NewSubscription = typeof subscription.$inferInsert;
export type StripeWebhookEvent = typeof stripeWebhookEvent.$inferSelect;
export type NewStripeWebhookEvent = typeof stripeWebhookEvent.$inferInsert;
export type StudySchedule = typeof studySchedule.$inferSelect;
export type NewStudySchedule = typeof studySchedule.$inferInsert;
export type LearningGoal = typeof learningGoal.$inferSelect;
export type NewLearningGoal = typeof learningGoal.$inferInsert;
export type LearningRoadmapProposal =
  typeof learningRoadmapProposal.$inferSelect;
export type NewLearningRoadmapProposal =
  typeof learningRoadmapProposal.$inferInsert;
export type LearningRoadmapMilestone =
  typeof learningRoadmapMilestone.$inferSelect;
export type NewLearningRoadmapMilestone =
  typeof learningRoadmapMilestone.$inferInsert;
export type LearningRoadmapChallenge =
  typeof learningRoadmapChallenge.$inferSelect;
export type NewLearningRoadmapChallenge =
  typeof learningRoadmapChallenge.$inferInsert;
export type LearningRoadmapMasteredTopic =
  typeof learningRoadmapMasteredTopic.$inferSelect;
export type NewLearningRoadmapMasteredTopic =
  typeof learningRoadmapMasteredTopic.$inferInsert;
export type LearningAnalyticsEvent = typeof learningAnalyticsEvent.$inferSelect;
export type NewLearningAnalyticsEvent =
  typeof learningAnalyticsEvent.$inferInsert;
