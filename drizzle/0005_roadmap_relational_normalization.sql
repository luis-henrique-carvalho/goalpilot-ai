CREATE TABLE "learning_roadmap_challenge" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposal_id" text NOT NULL,
	"milestone_id" uuid NOT NULL,
	"order_index" integer NOT NULL,
	"title" text NOT NULL,
	"date" text NOT NULL,
	"duration_minutes" integer NOT NULL,
	"instructions" text NOT NULL,
	"completion_criterion" text NOT NULL,
	"why_it_matters" text,
	"concept_briefing_json" text,
	"common_pitfalls_json" text,
	"steps_json" text,
	"deliverable_json" text,
	"hint" text,
	"worked_example_json" text,
	"self_check_rubric_json" text,
	"resources_json" text,
	"is_reference_challenge" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learning_roadmap_milestone" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposal_id" text NOT NULL,
	"order_index" integer NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"why_this_phase_now" text,
	"target_date" text NOT NULL,
	"duration_weeks" integer,
	"estimated_hours" integer,
	"competency_goal" text,
	"exit_proof" text,
	"exit_criteria_json" text,
	"sub_skills_json" text,
	"topics_json" text DEFAULT '[]' NOT NULL,
	"prerequisite_milestone_ids_json" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "learning_roadmap_proposal" ADD COLUMN "parent_proposal_id" text;--> statement-breakpoint
ALTER TABLE "learning_roadmap_proposal" ADD COLUMN "pedagogical_summary" text;--> statement-breakpoint
ALTER TABLE "learning_roadmap_proposal" ADD COLUMN "generation_metadata_json" text;--> statement-breakpoint
ALTER TABLE "learning_roadmap_challenge" ADD CONSTRAINT "learning_roadmap_challenge_proposal_id_learning_roadmap_proposal_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."learning_roadmap_proposal"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_roadmap_challenge" ADD CONSTRAINT "learning_roadmap_challenge_milestone_id_learning_roadmap_milestone_id_fk" FOREIGN KEY ("milestone_id") REFERENCES "public"."learning_roadmap_milestone"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_roadmap_milestone" ADD CONSTRAINT "learning_roadmap_milestone_proposal_id_learning_roadmap_proposal_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."learning_roadmap_proposal"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "learning_roadmap_challenge_proposal_idx" ON "learning_roadmap_challenge" USING btree ("proposal_id");--> statement-breakpoint
CREATE INDEX "learning_roadmap_challenge_milestone_idx" ON "learning_roadmap_challenge" USING btree ("milestone_id");--> statement-breakpoint
CREATE INDEX "learning_roadmap_challenge_proposal_order_idx" ON "learning_roadmap_challenge" USING btree ("proposal_id","order_index");--> statement-breakpoint
CREATE INDEX "learning_roadmap_challenge_proposal_date_idx" ON "learning_roadmap_challenge" USING btree ("proposal_id","date");--> statement-breakpoint
CREATE INDEX "learning_roadmap_milestone_proposal_idx" ON "learning_roadmap_milestone" USING btree ("proposal_id");--> statement-breakpoint
CREATE INDEX "learning_roadmap_milestone_proposal_order_idx" ON "learning_roadmap_milestone" USING btree ("proposal_id","order_index");--> statement-breakpoint
ALTER TABLE "learning_roadmap_proposal" ADD CONSTRAINT "learning_roadmap_proposal_parent_proposal_id_learning_roadmap_proposal_id_fk" FOREIGN KEY ("parent_proposal_id") REFERENCES "public"."learning_roadmap_proposal"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "learning_roadmap_proposal_parent_idx" ON "learning_roadmap_proposal" USING btree ("parent_proposal_id");--> statement-breakpoint
DO $$
DECLARE
  v_proposal RECORD;
  v_content jsonb;
  v_milestone_map jsonb;
  v_milestone jsonb;
  v_challenge jsonb;
  v_idx integer;
  v_new_milestone_id uuid;
  v_mapped_milestone_id text;
  v_prereq_id text;
  v_mapped_prereqs jsonb;
BEGIN
  FOR v_proposal IN
    SELECT id, week_start, content_json
    FROM "learning_roadmap_proposal"
    WHERE content_json IS NOT NULL AND btrim(content_json) <> ''
  LOOP
    BEGIN
      v_content := v_proposal.content_json::jsonb;
    EXCEPTION WHEN OTHERS THEN
      CONTINUE;
    END;

    IF jsonb_typeof(v_content) <> 'object' THEN
      CONTINUE;
    END IF;

    IF jsonb_typeof(v_content->'pedagogicalSummary') = 'string' THEN
      UPDATE "learning_roadmap_proposal"
      SET pedagogical_summary = v_content->>'pedagogicalSummary'
      WHERE id = v_proposal.id;
    END IF;

    v_milestone_map := '{}'::jsonb;

    IF jsonb_typeof(v_content->'milestones') = 'array' THEN
      v_idx := 0;
      FOR v_milestone IN SELECT value FROM jsonb_array_elements(v_content->'milestones')
      LOOP
        IF jsonb_typeof(v_milestone) = 'object' THEN
          v_new_milestone_id := gen_random_uuid();
          IF COALESCE(v_milestone->>'id', '') <> '' THEN
            v_milestone_map := jsonb_set(
              v_milestone_map,
              ARRAY[v_milestone->>'id'],
              to_jsonb(v_new_milestone_id::text),
              true
            );
          END IF;

          INSERT INTO "learning_roadmap_milestone" (
            "id",
            "proposal_id",
            "order_index",
            "title",
            "description",
            "why_this_phase_now",
            "target_date",
            "duration_weeks",
            "estimated_hours",
            "competency_goal",
            "exit_proof",
            "exit_criteria_json",
            "sub_skills_json",
            "topics_json",
            "prerequisite_milestone_ids_json"
          ) VALUES (
            v_new_milestone_id,
            v_proposal.id,
            v_idx,
            COALESCE(NULLIF(v_milestone->>'title', ''), 'Milestone ' || (v_idx + 1)),
            COALESCE(v_milestone->>'description', ''),
            CASE WHEN jsonb_typeof(v_milestone->'whyThisPhaseNow') = 'string' THEN v_milestone->>'whyThisPhaseNow' ELSE NULL END,
            COALESCE(NULLIF(v_milestone->>'targetDate', ''), v_proposal.week_start),
            CASE WHEN COALESCE(v_milestone->>'durationWeeks', '') ~ '^\d+$' THEN (v_milestone->>'durationWeeks')::integer ELSE NULL END,
            CASE WHEN COALESCE(v_milestone->>'estimatedHours', '') ~ '^\d+$' THEN (v_milestone->>'estimatedHours')::integer ELSE NULL END,
            CASE WHEN jsonb_typeof(v_milestone->'competencyGoal') = 'string' THEN v_milestone->>'competencyGoal' ELSE NULL END,
            CASE WHEN jsonb_typeof(v_milestone->'exitProof') = 'string' THEN v_milestone->>'exitProof' ELSE NULL END,
            CASE WHEN jsonb_typeof(v_milestone->'exitCriteria') = 'array' THEN (v_milestone->'exitCriteria')::text ELSE NULL END,
            CASE WHEN jsonb_typeof(v_milestone->'subSkills') = 'array' THEN (v_milestone->'subSkills')::text ELSE NULL END,
            CASE WHEN jsonb_typeof(v_milestone->'topics') = 'array' THEN (v_milestone->'topics')::text ELSE '[]' END,
            NULL
          );
          v_idx := v_idx + 1;
        END IF;
      END LOOP;

      v_idx := 0;
      FOR v_milestone IN SELECT value FROM jsonb_array_elements(v_content->'milestones')
      LOOP
        IF jsonb_typeof(v_milestone) = 'object' THEN
          IF jsonb_typeof(v_milestone->'prerequisiteMilestoneIds') = 'array' THEN
            v_mapped_prereqs := '[]'::jsonb;
            FOR v_prereq_id IN SELECT jsonb_array_elements_text(v_milestone->'prerequisiteMilestoneIds')
            LOOP
              IF v_milestone_map ? v_prereq_id THEN
                v_mapped_prereqs := v_mapped_prereqs || to_jsonb(v_milestone_map->>v_prereq_id);
              END IF;
            END LOOP;
            IF COALESCE(v_milestone->>'id', '') <> '' AND (v_milestone_map ? (v_milestone->>'id')) THEN
              UPDATE "learning_roadmap_milestone"
              SET prerequisite_milestone_ids_json = v_mapped_prereqs::text
              WHERE id = (v_milestone_map->>(v_milestone->>'id'))::uuid;
            END IF;
          END IF;
          v_idx := v_idx + 1;
        END IF;
      END LOOP;
    END IF;

    IF jsonb_typeof(v_content->'challenges') = 'array' THEN
      v_idx := 0;
      FOR v_challenge IN SELECT value FROM jsonb_array_elements(v_content->'challenges')
      LOOP
        IF jsonb_typeof(v_challenge) = 'object' THEN
          v_mapped_milestone_id := v_milestone_map ->> COALESCE(v_challenge->>'milestoneId', '');
          IF v_mapped_milestone_id IS NOT NULL THEN
            INSERT INTO "learning_roadmap_challenge" (
              "id",
              "proposal_id",
              "milestone_id",
              "order_index",
              "title",
              "date",
              "duration_minutes",
              "instructions",
              "completion_criterion",
              "why_it_matters",
              "concept_briefing_json",
              "common_pitfalls_json",
              "steps_json",
              "deliverable_json",
              "hint",
              "worked_example_json",
              "self_check_rubric_json",
              "resources_json",
              "is_reference_challenge"
            ) VALUES (
              gen_random_uuid(),
              v_proposal.id,
              v_mapped_milestone_id::uuid,
              v_idx,
              COALESCE(NULLIF(v_challenge->>'title', ''), 'Challenge ' || (v_idx + 1)),
              COALESCE(NULLIF(v_challenge->>'date', ''), v_proposal.week_start),
              CASE WHEN COALESCE(v_challenge->>'durationMinutes', '') ~ '^\d+$' THEN (v_challenge->>'durationMinutes')::integer ELSE 0 END,
              COALESCE(v_challenge->>'instructions', ''),
              COALESCE(v_challenge->>'completionCriterion', ''),
              CASE WHEN jsonb_typeof(v_challenge->'whyItMatters') = 'string' THEN v_challenge->>'whyItMatters' ELSE NULL END,
              CASE WHEN jsonb_typeof(v_challenge->'conceptBriefing') = 'object' THEN (v_challenge->'conceptBriefing')::text ELSE NULL END,
              CASE WHEN jsonb_typeof(v_challenge->'commonPitfalls') = 'array' THEN (v_challenge->'commonPitfalls')::text ELSE NULL END,
              CASE WHEN jsonb_typeof(v_challenge->'steps') = 'array' THEN (v_challenge->'steps')::text ELSE NULL END,
              CASE WHEN jsonb_typeof(v_challenge->'deliverable') = 'object' THEN (v_challenge->'deliverable')::text ELSE NULL END,
              CASE WHEN jsonb_typeof(v_challenge->'hint') = 'string' THEN v_challenge->>'hint' ELSE NULL END,
              CASE WHEN jsonb_typeof(v_challenge->'workedExample') = 'object' THEN (v_challenge->'workedExample')::text ELSE NULL END,
              CASE WHEN jsonb_typeof(v_challenge->'selfCheckRubric') = 'array' THEN (v_challenge->'selfCheckRubric')::text ELSE NULL END,
              CASE WHEN jsonb_typeof(v_challenge->'resources') = 'array' THEN (v_challenge->'resources')::text ELSE NULL END,
              CASE WHEN jsonb_typeof(v_challenge->'isReferenceChallenge') = 'boolean' THEN (v_challenge->'isReferenceChallenge')::boolean ELSE false END
            );
            v_idx := v_idx + 1;
          END IF;
        END IF;
      END LOOP;
    END IF;
  END LOOP;
END $$;--> statement-breakpoint
ALTER TABLE "learning_roadmap_proposal" DROP COLUMN "content_json";