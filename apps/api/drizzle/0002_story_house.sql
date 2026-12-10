CREATE TYPE "public"."accent" AS ENUM('sage', 'lavender', 'peach', 'sky', 'rose');--> statement-breakpoint
CREATE TYPE "public"."companion_kind" AS ENUM('cat', 'fox', 'spirit');--> statement-breakpoint
CREATE TABLE "achievements" (
	"user_id" uuid NOT NULL,
	"key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"seen_at" timestamp with time zone,
	CONSTRAINT "achievements_user_id_key_pk" PRIMARY KEY("user_id","key")
);
--> statement-breakpoint
CREATE TABLE "mood_checkins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"checkin_date" date NOT NULL,
	"mood_id" uuid,
	"intensity" smallint DEFAULT 3 NOT NULL,
	"energy_level" smallint,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mood_checkins_intensity_range" CHECK ("mood_checkins"."intensity" BETWEEN 1 AND 5),
	CONSTRAINT "mood_checkins_energy_level_range" CHECK ("mood_checkins"."energy_level" IS NULL OR "mood_checkins"."energy_level" BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE "quest_completions" (
	"user_id" uuid NOT NULL,
	"quest_date" date NOT NULL,
	"quest_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quest_completions_user_id_quest_date_quest_key_pk" PRIMARY KEY("user_id","quest_date","quest_key"),
	CONSTRAINT "quest_completions_key" CHECK ("quest_completions"."quest_key" IN ('check_mood', 'write_memory', 'reflect'))
);
--> statement-breakpoint
ALTER TABLE "journal_entries" ADD COLUMN "prompt_key" text;--> statement-breakpoint
ALTER TABLE "letters" ADD COLUMN "opened_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "accent" "accent" DEFAULT 'sage' NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "companion_kind" "companion_kind";--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "companion_name" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "quests_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "celebrations_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "companion_chatter" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "support_contact" text;--> statement-breakpoint
ALTER TABLE "achievements" ADD CONSTRAINT "achievements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mood_checkins" ADD CONSTRAINT "mood_checkins_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mood_checkins" ADD CONSTRAINT "mood_checkins_mood_id_moods_id_fk" FOREIGN KEY ("mood_id") REFERENCES "public"."moods"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quest_completions" ADD CONSTRAINT "quest_completions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mood_checkins_user_id_checkin_date_idx" ON "mood_checkins" USING btree ("user_id","checkin_date");