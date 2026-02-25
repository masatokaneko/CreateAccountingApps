import type { CoreClient, CreateJournalInput, JournalResult, JournalRef } from './types.js';

export interface HttpCoreClientConfig {
  baseUrl: string;
  apiKey: string;
}

export class HttpCoreClient implements CoreClient {
  private baseUrl: string;
  private apiKey: string;

  constructor(config: HttpCoreClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.apiKey = config.apiKey;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.apiKey}`,
    };

    const res = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    const json = await res.json() as { ok: boolean; data?: T; error?: { code: string; message: string } };
    if (!json.ok) {
      throw new Error(`Core API error: ${json.error?.code} - ${json.error?.message}`);
    }
    return json.data as T;
  }

  async createJournal(input: CreateJournalInput, createdBy?: string): Promise<JournalResult> {
    const body = createdBy ? { ...input, created_by: createdBy } : input;
    return this.request<JournalResult>('POST', '/journals', body);
  }

  async confirmJournal(id: string): Promise<JournalRef> {
    return this.request<JournalRef>('POST', `/journals/${id}/confirm`);
  }

  async reverseJournal(id: string): Promise<JournalRef> {
    return this.request<JournalRef>('POST', `/journals/${id}/reverse`);
  }

  async callModule<T>(_moduleName: string, method: string, path: string, body?: unknown): Promise<T> {
    // path should already include the full route (e.g., '/quotes/123')
    // moduleName is used for routing in standalone mode but not for path construction
    return this.request<T>(method, path, body);
  }

  getDb(): never {
    throw new Error('getDb() is not available in standalone (HTTP) mode. Use CoreClient API methods instead.');
  }
}
