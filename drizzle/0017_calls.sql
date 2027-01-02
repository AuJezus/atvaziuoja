CREATE TABLE `calls` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`caller` text,
	`seconds` integer DEFAULT 0 NOT NULL,
	`job` text,
	`actions` text NOT NULL,
	`transcript` text NOT NULL,
	`problem` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `calls_created_idx` ON `calls` (`created_at`);