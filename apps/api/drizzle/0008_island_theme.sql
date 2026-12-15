CREATE TYPE "public"."island_theme" AS ENUM('garden', 'forest');--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "island_theme" "island_theme" DEFAULT 'garden' NOT NULL;