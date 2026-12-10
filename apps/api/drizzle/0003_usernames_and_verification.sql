-- Hand-edited: "username" is added as nullable, filled in for existing accounts, then made required.
ALTER TABLE "users" ADD COLUMN "username" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email_verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email_verify_token_hash" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email_verify_expires_at" timestamp with time zone;--> statement-breakpoint
-- Existing accounts get a starter username from their email (new@mail.com -> "new"), with "_2", "_3"...
-- when two would clash, padded from the id when too short. They can change it in Settings.
WITH base AS (
  SELECT
    id,
    created_at,
    left(trim(BOTH '._' FROM regexp_replace(lower(split_part(email, '@', 1)), '[^a-z0-9_.]', '', 'g')), 16) AS name
  FROM "users"
),
padded AS (
  SELECT
    id,
    created_at,
    CASE WHEN length(name) < 3 THEN name || substr(replace(id::text, '-', ''), 1, 6) ELSE name END AS name
  FROM base
),
numbered AS (
  SELECT id, name, row_number() OVER (PARTITION BY name ORDER BY created_at, id) AS n FROM padded
)
UPDATE "users" u
SET "username" = CASE WHEN numbered.n = 1 THEN numbered.name ELSE numbered.name || '_' || numbered.n END
FROM numbered
WHERE numbered.id = u.id;--> statement-breakpoint
-- Accounts made before verification existed are trusted as they are.
UPDATE "users" SET "email_verified_at" = "created_at";--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "username" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_username_unique" UNIQUE("username");
