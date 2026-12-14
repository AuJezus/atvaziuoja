CREATE TABLE `pros` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`email` text,
	`trades` text NOT NULL,
	`areas` text NOT NULL,
	`availability` text NOT NULL,
	`note` text,
	`locale` text DEFAULT 'lt' NOT NULL,
	`offers_consent_at` integer NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`admin_notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pros_phone_unique` ON `pros` (`phone`);--> statement-breakpoint
ALTER TABLE `requests` ADD `pro_id` text REFERENCES pros(id);