CREATE TABLE "accounts" (
	"account_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_code" varchar(20) NOT NULL,
	"account_name" varchar(200) NOT NULL,
	"account_type" varchar(20) NOT NULL,
	"normal_balance" varchar(6) NOT NULL,
	"parent_account_id" uuid,
	"is_active" boolean DEFAULT true NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ai_annotations" (
	"annotation_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"target_table" varchar(50) NOT NULL,
	"target_id" uuid NOT NULL,
	"model_name" varchar(100) NOT NULL,
	"task_type" varchar(50) NOT NULL,
	"input_summary" text,
	"output_json" jsonb NOT NULL,
	"confidence" numeric(3, 2),
	"processing_ms" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "api_keys" (
	"key_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"key_hash" varchar(255) NOT NULL,
	"key_prefix" varchar(8) NOT NULL,
	"name" varchar(100),
	"is_active" boolean DEFAULT true NOT NULL,
	"last_used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"log_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"action" varchar(50) NOT NULL,
	"target_table" varchar(50) NOT NULL,
	"target_id" uuid NOT NULL,
	"old_values" jsonb,
	"new_values" jsonb,
	"ip_address" varchar(45),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "currencies" (
	"currency_code" varchar(3) PRIMARY KEY NOT NULL,
	"currency_name" varchar(100) NOT NULL,
	"decimal_places" smallint DEFAULT 2 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "currency_rates" (
	"rate_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"base_currency" varchar(3) NOT NULL,
	"target_currency" varchar(3) NOT NULL,
	"rate" numeric(18, 8) NOT NULL,
	"rate_date" date NOT NULL,
	"source" varchar(100)
);
--> statement-breakpoint
CREATE TABLE "document_line_links" (
	"link_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"line_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"document_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"file_url" text NOT NULL,
	"file_type" varchar(50),
	"file_hash" varchar(64),
	"file_size" integer,
	"raw_text" text,
	"source" varchar(100),
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "entity_tags" (
	"entity_tag_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entity_table" varchar(50) NOT NULL,
	"entity_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fiscal_periods" (
	"fiscal_period_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"period" varchar(7) NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"is_closed" boolean DEFAULT false NOT NULL,
	"closed_at" timestamp with time zone,
	"closed_by" varchar(200),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "journal_lines" (
	"line_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"journal_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"line_no" smallint NOT NULL,
	"amount" numeric(18, 2) NOT NULL,
	"currency" varchar(3) DEFAULT 'JPY' NOT NULL,
	"amount_in_currency" numeric(18, 2),
	"tax_class_id" uuid,
	"description" text,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ai_suggested" boolean DEFAULT false NOT NULL,
	"ai_confidence" numeric(3, 2),
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_jlines_journal_lineno" UNIQUE("journal_id","line_no"),
	CONSTRAINT "chk_jlines_amount_nonzero" CHECK (amount <> 0)
);
--> statement-breakpoint
CREATE TABLE "journals" (
	"journal_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"journal_date" date NOT NULL,
	"description" text,
	"source_type" varchar(50),
	"source_id" uuid,
	"status" varchar(20) DEFAULT 'draft' NOT NULL,
	"fiscal_period" varchar(7),
	"created_by" varchar(200),
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plugins" (
	"plugin_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"version" varchar(20) NOT NULL,
	"description" text,
	"author" varchar(200),
	"entry_point" varchar(500) NOT NULL,
	"permissions" text[] DEFAULT '{}' NOT NULL,
	"hooks" text[] DEFAULT '{}' NOT NULL,
	"config_schema" jsonb DEFAULT '{}'::jsonb,
	"config_values" jsonb DEFAULT '{}'::jsonb,
	"status" varchar(20) DEFAULT 'registered' NOT NULL,
	"error_message" text,
	"last_health_check" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "refresh_tokens" (
	"token_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" varchar(128) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" varchar(45),
	"user_agent" text
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"tag_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category" varchar(100) NOT NULL,
	"value" varchar(200) NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tax_classes" (
	"tax_class_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tax_code" varchar(20) NOT NULL,
	"tax_name" varchar(100) NOT NULL,
	"rate" numeric(5, 4) NOT NULL,
	"tax_type" varchar(20) DEFAULT 'both' NOT NULL,
	"calc_method" varchar(20) DEFAULT 'exclusive' NOT NULL,
	"rounding" varchar(20) DEFAULT 'round_down' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"user_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" varchar(100) NOT NULL,
	"email" varchar(255),
	"password_hash" varchar(255),
	"role" varchar(50) DEFAULT 'editor' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"must_change_password" boolean DEFAULT false NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_parent_account_id_accounts_account_id_fk" FOREIGN KEY ("parent_account_id") REFERENCES "public"."accounts"("account_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "currency_rates" ADD CONSTRAINT "currency_rates_base_currency_currencies_currency_code_fk" FOREIGN KEY ("base_currency") REFERENCES "public"."currencies"("currency_code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "currency_rates" ADD CONSTRAINT "currency_rates_target_currency_currencies_currency_code_fk" FOREIGN KEY ("target_currency") REFERENCES "public"."currencies"("currency_code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_line_links" ADD CONSTRAINT "document_line_links_document_id_documents_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("document_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_line_links" ADD CONSTRAINT "document_line_links_line_id_journal_lines_line_id_fk" FOREIGN KEY ("line_id") REFERENCES "public"."journal_lines"("line_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entity_tags" ADD CONSTRAINT "entity_tags_tag_id_tags_tag_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("tag_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_journal_id_journals_journal_id_fk" FOREIGN KEY ("journal_id") REFERENCES "public"."journals"("journal_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_account_id_accounts_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("account_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_currency_currencies_currency_code_fk" FOREIGN KEY ("currency") REFERENCES "public"."currencies"("currency_code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_tax_class_id_tax_classes_tax_class_id_fk" FOREIGN KEY ("tax_class_id") REFERENCES "public"."tax_classes"("tax_class_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journals" ADD CONSTRAINT "journals_source_id_documents_document_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."documents"("document_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_code_uq" ON "accounts" USING btree ("account_code");--> statement-breakpoint
CREATE INDEX "idx_accounts_type" ON "accounts" USING btree ("account_type");--> statement-breakpoint
CREATE INDEX "idx_accounts_parent" ON "accounts" USING btree ("parent_account_id");--> statement-breakpoint
CREATE INDEX "idx_ai_annotations_target" ON "ai_annotations" USING btree ("target_table","target_id");--> statement-breakpoint
CREATE INDEX "idx_ai_annotations_model" ON "ai_annotations" USING btree ("model_name","task_type");--> statement-breakpoint
CREATE INDEX "idx_ai_annotations_created" ON "ai_annotations" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_api_keys_user" ON "api_keys" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_api_keys_prefix" ON "api_keys" USING btree ("key_prefix");--> statement-breakpoint
CREATE INDEX "idx_audit_logs_user_created" ON "audit_logs" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_audit_logs_target" ON "audit_logs" USING btree ("target_table","target_id");--> statement-breakpoint
CREATE INDEX "idx_audit_logs_action" ON "audit_logs" USING btree ("action");--> statement-breakpoint
CREATE UNIQUE INDEX "currency_rates_pair_date_uq" ON "currency_rates" USING btree ("base_currency","target_currency","rate_date");--> statement-breakpoint
CREATE INDEX "idx_crates_pair_date" ON "currency_rates" USING btree ("base_currency","target_currency");--> statement-breakpoint
CREATE UNIQUE INDEX "doc_line_links_uq" ON "document_line_links" USING btree ("document_id","line_id");--> statement-breakpoint
CREATE INDEX "idx_doc_line_links_doc" ON "document_line_links" USING btree ("document_id");--> statement-breakpoint
CREATE INDEX "idx_doc_line_links_line" ON "document_line_links" USING btree ("line_id");--> statement-breakpoint
CREATE INDEX "idx_documents_status" ON "documents" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_documents_hash" ON "documents" USING btree ("file_hash");--> statement-breakpoint
CREATE INDEX "idx_documents_created" ON "documents" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "entity_tags_uq" ON "entity_tags" USING btree ("entity_table","entity_id","tag_id");--> statement-breakpoint
CREATE INDEX "idx_entity_tags_entity" ON "entity_tags" USING btree ("entity_table","entity_id");--> statement-breakpoint
CREATE INDEX "idx_entity_tags_tag" ON "entity_tags" USING btree ("tag_id");--> statement-breakpoint
CREATE UNIQUE INDEX "fiscal_periods_period_uq" ON "fiscal_periods" USING btree ("period");--> statement-breakpoint
CREATE INDEX "idx_jlines_journal" ON "journal_lines" USING btree ("journal_id");--> statement-breakpoint
CREATE INDEX "idx_jlines_account" ON "journal_lines" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "idx_jlines_journal_account" ON "journal_lines" USING btree ("journal_id","account_id");--> statement-breakpoint
CREATE INDEX "idx_jlines_tax_class" ON "journal_lines" USING btree ("tax_class_id");--> statement-breakpoint
CREATE INDEX "idx_journals_date" ON "journals" USING btree ("journal_date");--> statement-breakpoint
CREATE INDEX "idx_journals_status" ON "journals" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_journals_period" ON "journals" USING btree ("fiscal_period");--> statement-breakpoint
CREATE INDEX "idx_journals_source" ON "journals" USING btree ("source_type","source_id");--> statement-breakpoint
CREATE INDEX "idx_journals_created_by" ON "journals" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "idx_journals_date_status" ON "journals" USING btree ("journal_date","status");--> statement-breakpoint
CREATE UNIQUE INDEX "plugins_name_uq" ON "plugins" USING btree ("name");--> statement-breakpoint
CREATE INDEX "idx_plugins_status" ON "plugins" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_refresh_tokens_user" ON "refresh_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_refresh_tokens_expires" ON "refresh_tokens" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tags_category_value_uq" ON "tags" USING btree ("category","value");--> statement-breakpoint
CREATE UNIQUE INDEX "tax_classes_code_uq" ON "tax_classes" USING btree ("tax_code");--> statement-breakpoint
CREATE UNIQUE INDEX "users_username_uq" ON "users" USING btree ("username");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_uq" ON "users" USING btree ("email");--> statement-breakpoint
CREATE VIEW "public"."v_account_balances" AS (
  SELECT
    a.account_id,
    a.account_code,
    a.account_name,
    a.account_type,
    COALESCE(SUM(CASE WHEN jl.amount > 0 THEN jl.amount ELSE 0 END), 0) AS total_debit,
    COALESCE(SUM(CASE WHEN jl.amount < 0 THEN ABS(jl.amount) ELSE 0 END), 0) AS total_credit,
    COALESCE(SUM(jl.amount), 0) AS balance
  FROM accounts a
  LEFT JOIN journal_lines jl ON jl.account_id = a.account_id
    AND jl.journal_id IN (SELECT journal_id FROM journals WHERE status = 'confirmed')
  GROUP BY a.account_id, a.account_code, a.account_name, a.account_type
);--> statement-breakpoint
CREATE VIEW "public"."v_ai_safe_transactions" AS (
  SELECT
    j.journal_id,
    j.journal_date,
    j.description AS journal_description,
    j.status,
    j.fiscal_period,
    j.source_type,
    jl.line_id,
    jl.line_no,
    a.account_code,
    a.account_name,
    a.account_type,
    jl.amount,
    jl.currency,
    jl.description AS line_description,
    tc.tax_code,
    jl.ai_suggested,
    jl.ai_confidence,
    j.created_at
  FROM journals j
  INNER JOIN journal_lines jl ON jl.journal_id = j.journal_id
  INNER JOIN accounts a ON a.account_id = jl.account_id
  LEFT JOIN tax_classes tc ON tc.tax_class_id = jl.tax_class_id
  WHERE j.status IN ('confirmed', 'reversed')
);--> statement-breakpoint
CREATE VIEW "public"."v_flat_transactions" AS (
  SELECT
    j.journal_id,
    j.journal_date,
    j.description AS journal_description,
    j.status,
    j.fiscal_period,
    j.source_type,
    j.created_by,
    jl.line_id,
    jl.line_no,
    a.account_code,
    a.account_name,
    a.account_type,
    jl.amount,
    jl.currency,
    jl.description AS line_description,
    tc.tax_code,
    tc.tax_name,
    jl.ai_suggested,
    jl.ai_confidence,
    j.created_at
  FROM journals j
  INNER JOIN journal_lines jl ON jl.journal_id = j.journal_id
  INNER JOIN accounts a ON a.account_id = jl.account_id
  LEFT JOIN tax_classes tc ON tc.tax_class_id = jl.tax_class_id
);--> statement-breakpoint
CREATE VIEW "public"."v_trial_balance" AS (
  SELECT
    a.account_id,
    a.account_code,
    a.account_name,
    a.account_type,
    a.parent_account_id,
    COALESCE(SUM(CASE WHEN jl.amount > 0 THEN jl.amount ELSE 0 END), 0) AS debit_total,
    COALESCE(SUM(CASE WHEN jl.amount < 0 THEN ABS(jl.amount) ELSE 0 END), 0) AS credit_total,
    COALESCE(SUM(jl.amount), 0) AS closing_balance
  FROM accounts a
  LEFT JOIN journal_lines jl ON jl.account_id = a.account_id
    AND jl.journal_id IN (SELECT journal_id FROM journals WHERE status = 'confirmed')
  GROUP BY a.account_id, a.account_code, a.account_name, a.account_type, a.parent_account_id
);