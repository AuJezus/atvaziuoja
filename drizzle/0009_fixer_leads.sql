CREATE TABLE `fixer_leads` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`trades` text NOT NULL,
	`only_problems` text,
	`source` text,
	`status` text DEFAULT 'new' NOT NULL,
	`unanswered` integer DEFAULT 0 NOT NULL,
	`last_sms_at` integer,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `fixer_leads_phone_unique` ON `fixer_leads` (`phone`);--> statement-breakpoint
CREATE TABLE `lead_offers` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`lead_id` text NOT NULL,
	`token` text NOT NULL,
	`status` text DEFAULT 'sent' NOT NULL,
	`responded_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`request_id`) REFERENCES `requests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`lead_id`) REFERENCES `fixer_leads`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `lead_offers_token_unique` ON `lead_offers` (`token`);--> statement-breakpoint
CREATE UNIQUE INDEX `lead_offers_request_lead_idx` ON `lead_offers` (`request_id`,`lead_id`);--> statement-breakpoint
CREATE INDEX `lead_offers_created_idx` ON `lead_offers` (`created_at`);