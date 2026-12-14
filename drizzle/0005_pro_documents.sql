CREATE TABLE `pro_documents` (
	`id` text PRIMARY KEY NOT NULL,
	`pro_id` text NOT NULL,
	`kind` text NOT NULL,
	`series` text NOT NULL,
	`number` integer NOT NULL,
	`client_id` text,
	`job_id` text,
	`parent_id` text,
	`seller` text NOT NULL,
	`buyer` text NOT NULL,
	`lines` text NOT NULL,
	`total` real NOT NULL,
	`issue_date` text NOT NULL,
	`due_date` text,
	`note` text,
	`status` text DEFAULT 'issued' NOT NULL,
	`paid_date` text,
	`paid_method` text,
	`accepted_at` integer,
	`public_token` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`pro_id`) REFERENCES `pros`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`client_id`) REFERENCES `pro_clients`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`job_id`) REFERENCES `pro_jobs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pro_documents_public_token_unique` ON `pro_documents` (`public_token`);--> statement-breakpoint
CREATE UNIQUE INDEX `pro_documents_number_idx` ON `pro_documents` (`pro_id`,`kind`,`series`,`number`);--> statement-breakpoint
CREATE INDEX `pro_documents_job_idx` ON `pro_documents` (`job_id`);--> statement-breakpoint
ALTER TABLE `pros` ADD `seller` text;