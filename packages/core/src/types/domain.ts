import type { Table } from 'drizzle-orm';
import type { InferSelectModel } from 'drizzle-orm';
import {
  accounts,
  journals,
  journalLines,
  taxClasses,
  currencies,
  currencyRates,
  documents,
  documentLineLinks,
  fiscalPeriods,
  aiAnnotations,
  users,
  apiKeys,
  refreshTokens,
  auditLogs,
  tags,
  entityTags,
  plugins,
} from '../db/schema/index.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type InferSelect<T extends Table<any>> = InferSelectModel<T>;

export type Account = InferSelect<typeof accounts>;
export type Journal = InferSelect<typeof journals>;
export type JournalLine = InferSelect<typeof journalLines>;
export type TaxClass = InferSelect<typeof taxClasses>;
export type Currency = InferSelect<typeof currencies>;
export type CurrencyRate = InferSelect<typeof currencyRates>;
export type Document = InferSelect<typeof documents>;
export type AiAnnotation = InferSelect<typeof aiAnnotations>;
export type User = InferSelect<typeof users>;
export type ApiKey = InferSelect<typeof apiKeys>;
export type RefreshToken = InferSelect<typeof refreshTokens>;
export type AuditLog = InferSelect<typeof auditLogs>;
export type Tag = InferSelect<typeof tags>;
export type EntityTag = InferSelect<typeof entityTags>;
export type DocumentLineLink = InferSelect<typeof documentLineLinks>;
export type FiscalPeriod = InferSelect<typeof fiscalPeriods>;
export type Plugin = InferSelect<typeof plugins>;
