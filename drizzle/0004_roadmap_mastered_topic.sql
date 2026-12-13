CREATE TABLE "learning_roadmap_mastered_topic" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"goal_id" text NOT NULL,
	"topic" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "learning_roadmap_mastered_topic" ADD CONSTRAINT "learning_roadmap_mastered_topic_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_roadmap_mastered_topic" ADD CONSTRAINT "learning_roadmap_mastered_topic_goal_id_learning_goal_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."learning_goal"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "learning_roadmap_mastered_topic_goal_topic_idx" ON "learning_roadmap_mastered_topic" USING btree ("goal_id","topic");