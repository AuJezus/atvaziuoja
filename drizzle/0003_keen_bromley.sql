CREATE TABLE `pro_blocks` (
	`id` text PRIMARY KEY NOT NULL,
	`pro_id` text NOT NULL,
	`starts_at` integer NOT NULL,
	`ends_at` integer NOT NULL,
	`note` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`pro_id`) REFERENCES `pros`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `pro_blocks_pro_starts_idx` ON `pro_blocks` (`pro_id`,`starts_at`);--> statement-breakpoint
CREATE TABLE `pro_clients` (
	`id` text PRIMARY KEY NOT NULL,
	`pro_id` text NOT NULL,
	`name` text NOT NULL,
	`phone` text,
	`email` text,
	`address` text,
	`note` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`pro_id`) REFERENCES `pros`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `pro_clients_pro_idx` ON `pro_clients` (`pro_id`);--> statement-breakpoint
CREATE TABLE `pro_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`pro_id` text NOT NULL,
	`client_id` text,
	`request_id` text,
	`title` text NOT NULL,
	`note` text,
	`address` text,
	`starts_at` integer,
	`duration_min` integer DEFAULT 60 NOT NULL,
	`status` text DEFAULT 'scheduled' NOT NULL,
	`price` real,
	`done_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`pro_id`) REFERENCES `pros`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`client_id`) REFERENCES `pro_clients`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`request_id`) REFERENCES `requests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pro_jobs_request_id_unique` ON `pro_jobs` (`request_id`);--> statement-breakpoint
CREATE INDEX `pro_jobs_pro_starts_idx` ON `pro_jobs` (`pro_id`,`starts_at`);--> statement-breakpoint
CREATE TABLE `pro_login_tokens` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`pro_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`used_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`pro_id`) REFERENCES `pros`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `pro_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`pro_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`pro_id`) REFERENCES `pros`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `pros` ADD `work_hours` text;