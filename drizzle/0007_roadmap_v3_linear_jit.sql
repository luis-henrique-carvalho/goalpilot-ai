ALTER TABLE "learning_roadmap_mastered_topic" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "learning_roadmap_mastered_topic" CASCADE;--> statement-breakpoint
ALTER TABLE "learning_roadmap_proposal" DROP CONSTRAINT "learning_roadmap_proposal_parent_proposal_id_learning_roadmap_proposal_id_fk";
--> statement-breakpoint
DROP INDEX "learning_roadmap_proposal_parent_idx";--> statement-breakpoint
ALTER TABLE "learning_roadmap_challenge" ALTER COLUMN "instructions" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "learning_roadmap_challenge" ALTER COLUMN "completion_criterion" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "learning_roadmap_challenge" ADD COLUMN "week_number" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "learning_roadmap_challenge" ADD COLUMN "day_number" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "learning_roadmap_challenge" ADD COLUMN "scheduled_date_label" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "learning_roadmap_challenge" ADD COLUMN "modality" text DEFAULT 'practice' NOT NULL;--> statement-breakpoint
ALTER TABLE "learning_roadmap_challenge" ADD COLUMN "focus_summary" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "learning_roadmap_challenge" ADD COLUMN "jit_generated" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "learning_roadmap_challenge" ADD COLUMN "completed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "learning_roadmap_challenge" ADD COLUMN "completed_note" text;--> statement-breakpoint
ALTER TABLE "learning_roadmap_proposal" ADD COLUMN "progress_day_index" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "learning_roadmap_proposal" ADD COLUMN "final_proof_taken" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "learning_roadmap_proposal" ADD COLUMN "final_proof_score" integer;--> statement-breakpoint
ALTER TABLE "learning_roadmap_proposal" DROP COLUMN "parent_proposal_id";