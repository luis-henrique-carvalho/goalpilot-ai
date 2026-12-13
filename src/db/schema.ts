import { relations, sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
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
    status: text("status").notNull().default("pending"),
    locale: text("locale").notNull(),
    weekStart: text("week_start").notNull(),
    timezone: text("timezone").notNull(),
    contentJson: text("content_json"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("learning_roadmap_proposal_goal_idx").on(table.goalId),
    uniqueIndex("learning_roadmap_proposal_active_goal_idx")
      .on(table.goalId)
      .where(sql`${table.status} = 'active'`),
    uniqueIndex("learning_roadmap_proposal_pending_goal_idx")
      .on(table.goalId)
      .where(sql`${table.status} = 'pending'`),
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
    analyticsEvents: many(learningAnalyticsEvent),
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
export type LearningAnalyticsEvent = typeof learningAnalyticsEvent.$inferSelect;
export type NewLearningAnalyticsEvent =
  typeof learningAnalyticsEvent.$inferInsert;
