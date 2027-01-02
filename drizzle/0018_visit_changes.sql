CREATE TABLE `visit_changes` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`pro_id` text NOT NULL,
	`day` text NOT NULL,
	`time` text NOT NULL,
	`status` text DEFAULT 'asked' NOT NULL,
	`answered_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`request_id`) REFERENCES `requests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pro_id`) REFERENCES `pros`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `visit_changes_request_idx` ON `visit_changes` (`request_id`);