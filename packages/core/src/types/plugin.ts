import type { Journal, Account, TaxClass, Currency, AiAnnotation, FiscalPeriod, Document } from './domain.js';

// --- Permissions ---

export type PluginPermission =
  | 'read:journals'
  | 'write:journals'
  | 'read:accounts'
  | 'write:accounts'
  | 'read:documents'
  | 'write:documents'
  | 'read:balances'
  | 'read:ai_annotations'
  | 'write:ai_annotations';

// --- Hooks ---

export type PluginHook =
  | 'onJournalCreated'
  | 'onJournalConfirmed'
  | 'onJournalReversed'
  | 'onPeriodClosed'
  | 'onDocumentUploaded';

// --- Manifest ---

export interface PluginManifest {
  name: string;
  version: string;
  description: string;
  author: string;
  permissions: PluginPermission[];
  hooks: PluginHook[];
  configSchema?: Record<string, unknown>;
}

// --- Context ---

export type AccountDictionary = Record<string, Account>;

export interface FlatTransaction {
  journal_id: string;
  journal_date: string;
  description: string | null;
  status: 'draft' | 'confirmed' | 'reversed';
  account_code: string;
  account_name: string;
  amount: string;
}

export interface PluginContext {
  companyData: {
    accounts: AccountDictionary;
    taxClasses: TaxClass[];
    currencies: Currency[];
  };
  recentJournals: FlatTransaction[];
  config: Record<string, unknown>;
  aiProvider: AiProvider;
}

// --- AI Provider ---

export interface AiProvider {
  chat(messages: { role: string; content: string }[]): Promise<string>;
  embed(texts: string[]): Promise<number[][]>;
  complete(prompt: string): Promise<string>;
}

// --- Journal Entry (for plugin I/O) ---

export interface JournalEntry {
  journal_date: string;
  description?: string;
  lines: {
    account_code: string;
    amount: string;
    tax_code?: string | null;
    description?: string;
  }[];
}

// --- Plugin Interface ---

export interface AccountingPlugin {
  name: string;
  version: string;
  generateJournals(context: PluginContext): Promise<JournalEntry[]>;
  onJournalCreated?(journal: Journal): Promise<void>;
  onJournalConfirmed?(journal: Journal): Promise<void>;
  onJournalReversed?(journal: Journal): Promise<void>;
  onPeriodClosed?(period: FiscalPeriod): Promise<void>;
  onDocumentUploaded?(document: Document): Promise<void>;
}

// --- AI Processing Plugin ---

export interface AIProcessResult {
  suggestedChanges?: Partial<JournalEntry>;
  annotations?: AiAnnotation[];
  confidence: number;
  reasoning: string;
}

export interface AIProcessingPlugin extends AccountingPlugin {
  processJournal(journal: JournalEntry, context: PluginContext): Promise<AIProcessResult>;
}

// --- Plugin Registration ---

export interface PluginRegistration {
  pluginId: string;
  status: 'registered' | 'active' | 'inactive' | 'uninstalled';
  registeredAt: Date;
}

// --- Plugin Lifecycle ---

export interface PluginLifecycle {
  register(manifest: PluginManifest): Promise<PluginRegistration>;
  activate(pluginId: string): Promise<void>;
  deactivate(pluginId: string): Promise<void>;
  uninstall(pluginId: string): Promise<void>;
}
