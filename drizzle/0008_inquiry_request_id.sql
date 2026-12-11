ALTER TABLE "inquiries" ADD COLUMN "request_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "inquiries_request_id_unique" ON "inquiries" USING btree ("request_id");