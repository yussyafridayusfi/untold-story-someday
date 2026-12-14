CREATE TABLE "jar_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"key" text,
	"body" text NOT NULL,
	"source" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "jar_notes_key_unique" UNIQUE("key"),
	CONSTRAINT "jar_notes_body_length" CHECK (char_length("jar_notes"."body") BETWEEN 1 AND 400),
	CONSTRAINT "jar_notes_source_length" CHECK (char_length("jar_notes"."source") <= 120),
	CONSTRAINT "jar_notes_curated_or_own" CHECK (("jar_notes"."user_id" is null) <> ("jar_notes"."key" is null))
);
--> statement-breakpoint
ALTER TABLE "user_calls" ADD COLUMN "category" text DEFAULT 'general' NOT NULL;--> statement-breakpoint
ALTER TABLE "jar_notes" ADD CONSTRAINT "jar_notes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "jar_notes_user_id_idx" ON "jar_notes" USING btree ("user_id");