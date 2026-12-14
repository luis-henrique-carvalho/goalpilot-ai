CREATE TABLE "learning_roadmap_proposal" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"goal_id" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"locale" text NOT NULL,
	"week_start" text NOT NULL,
	"timezone" text NOT NULL,
	"content_json" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "learning_roadmap_proposal" ADD CONSTRAINT "learning_roadmap_proposal_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_roadmap_proposal" ADD CONSTRAINT "learning_roadmap_proposal_goal_id_learning_goal_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."learning_goal"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "learning_roadmap_proposal_goal_idx" ON "learning_roadmap_proposal" USING btree ("goal_id");--> statement-breakpoint
CREATE UNIQUE INDEX "learning_roadmap_proposal_pending_goal_idx" ON "learning_roadmap_proposal" USING btree ("goal_id") WHERE "learning_roadmap_proposal"."status" = 'pending';