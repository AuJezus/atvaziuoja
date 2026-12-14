CREATE TABLE `pro_journal_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`pro_id` text NOT NULL,
	`date` text NOT NULL,
	`kind` text NOT NULL,
	`document` text NOT NULL,
	`content` text NOT NULL,
	`amount` real NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`pro_id`) REFERENCES `pros`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `pro_journal_pro_date_idx` ON `pro_journal_entries` (`pro_id`,`date`);