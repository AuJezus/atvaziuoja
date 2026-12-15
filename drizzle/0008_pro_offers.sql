CREATE TABLE `pro_offers` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`pro_id` text NOT NULL,
	`token` text NOT NULL,
	`status` text DEFAULT 'sent' NOT NULL,
	`emailed` integer DEFAULT false NOT NULL,
	`responded_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`request_id`) REFERENCES `requests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pro_id`) REFERENCES `pros`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pro_offers_token_unique` ON `pro_offers` (`token`);--> statement-breakpoint
CREATE UNIQUE INDEX `pro_offers_request_pro_idx` ON `pro_offers` (`request_id`,`pro_id`);--> statement-breakpoint
CREATE INDEX `pro_offers_pro_idx` ON `pro_offers` (`pro_id`,`created_at`);