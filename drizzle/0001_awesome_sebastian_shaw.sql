CREATE TABLE "learning_analytics_event" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"goal_id" text,
	"event_type" text NOT NULL,
	"metadata_json" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learning_goal" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"outcome" text NOT NULL,
	"target_date" text NOT NULL,
	"current_level" text,
	"success_criterion" text NOT NULL,
	"target_value" text,
	"baseline_value" text,
	"baseline_status" text DEFAULT 'pending' NOT NULL,
	"first_challenge" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "study_schedule" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"timezone" text NOT NULL,
	"monday_minutes" integer DEFAULT 0 NOT NULL,
	"tuesday_minutes" integer DEFAULT 0 NOT NULL,
	"wednesday_minutes" integer DEFAULT 0 NOT NULL,
	"thursday_minutes" integer DEFAULT 0 NOT NULL,
	"friday_minutes" integer DEFAULT 0 NOT NULL,
	"saturday_minutes" integer DEFAULT 0 NOT NULL,
	"sunday_minutes" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "study_schedule_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
ALTER TABLE "learning_analytics_event" ADD CONSTRAINT "learning_analytics_event_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_analytics_event" ADD CONSTRAINT "learning_analytics_event_goal_id_learning_goal_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."learning_goal"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_goal" ADD CONSTRAINT "learning_goal_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_schedule" ADD CONSTRAINT "study_schedule_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "learning_analytics_event_userId_idx" ON "learning_analytics_event" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "learning_analytics_event_goalId_idx" ON "learning_analytics_event" USING btree ("goal_id");--> statement-breakpoint
CREATE INDEX "learning_goal_userId_idx" ON "learning_goal" USING btree ("user_id");