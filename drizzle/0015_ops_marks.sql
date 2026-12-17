CREATE TABLE `ops_marks` (
	`key` text PRIMARY KEY NOT NULL,
	`at` integer NOT NULL,
	`count` integer DEFAULT 1 NOT NULL,
	`note` text
);
--> statement-breakpoint
ALTER TABLE `sms_messages` ADD `gateway_id` text;