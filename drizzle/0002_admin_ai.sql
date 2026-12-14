ALTER TABLE `requests` ADD `locale` text DEFAULT 'lt' NOT NULL;--> statement-breakpoint
ALTER TABLE `requests` ADD `ai_triage` text;--> statement-breakpoint
ALTER TABLE `requests` ADD `reply_draft` text;--> statement-breakpoint
ALTER TABLE `requests` ADD `reply_sent_at` integer;