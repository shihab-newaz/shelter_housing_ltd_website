CREATE TYPE "public"."audit_action" AS ENUM('create', 'update', 'publish', 'unpublish', 'reorder', 'delete');--> statement-breakpoint
CREATE TYPE "public"."audit_entity" AS ENUM('project', 'testimonial');--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_email" text NOT NULL,
	"action" "audit_action" NOT NULL,
	"entity_type" "audit_entity" NOT NULL,
	"entity_id" uuid,
	"entity_label" text NOT NULL,
	"changed_fields" text[]
);
--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "first_published_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "audit_log_at" ON "audit_log" USING btree ("at" DESC NULLS LAST);