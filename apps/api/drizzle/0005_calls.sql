CREATE TABLE "call_openings" (
	"user_id" uuid NOT NULL,
	"call_key" text NOT NULL,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "call_openings_user_id_call_key_pk" PRIMARY KEY("user_id","call_key")
);
--> statement-breakpoint
CREATE TABLE "user_calls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"caller_name" text NOT NULL,
	"drive_file_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_calls_title_length" CHECK (char_length("user_calls"."title") BETWEEN 1 AND 60),
	CONSTRAINT "user_calls_caller_name_length" CHECK (char_length("user_calls"."caller_name") BETWEEN 1 AND 30)
);
--> statement-breakpoint
ALTER TABLE "call_openings" ADD CONSTRAINT "call_openings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_calls" ADD CONSTRAINT "user_calls_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "user_calls_user_id_idx" ON "user_calls" USING btree ("user_id");