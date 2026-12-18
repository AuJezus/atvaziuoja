CREATE TABLE `job_closeouts` (
	`request_id` text PRIMARY KEY NOT NULL,
	`pro_id` text,
	`asked_at` integer,
	`ask_count` integer DEFAULT 0 NOT NULL,
	`outcome` text,
	`final_price` real,
	`via` text,
	`answered_at` integer,
	`review_asked_at` integer,
	`customer_report` text,
	`customer_report_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`request_id`) REFERENCES `requests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pro_id`) REFERENCES `pros`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`pro_id` text,
	`rating` integer NOT NULL,
	`text` text,
	`author_name` text NOT NULL,
	`category` text NOT NULL,
	`locale` text DEFAULT 'lt' NOT NULL,
	`hidden` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`request_id`) REFERENCES `requests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pro_id`) REFERENCES `pros`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reviews_request_id_unique` ON `reviews` (`request_id`);--> statement-breakpoint
CREATE INDEX `reviews_created_idx` ON `reviews` (`created_at`);