CREATE TABLE "access_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	CONSTRAINT "access_requests_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "email" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "role" text DEFAULT 'member' NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "status" text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "permissions" jsonb DEFAULT '["characters","journal","market"]'::jsonb NOT NULL;--> statement-breakpoint
UPDATE "profiles" SET "role" = 'admin', "email" = 'tamer.akdeniz3@gmail.com', "permissions" = '["characters","journal","market","api"]'::jsonb WHERE "id" = '00000000-0000-4000-8000-000000000001';