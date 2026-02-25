import type { CoreClient, CreateJournalInput, JournalResult, JournalRef, AppEnv } from '@accounting/sdk';
import type { Hono } from 'hono';
import { journalService } from '../services/journal.service.js';
import { getDb as getCoreDb } from '../db/index.js';

export class LocalCoreClient implements CoreClient {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private moduleRoutes = new Map<string, Hono<any>>();

  async createJournal(input: CreateJournalInput, createdBy?: string): Promise<JournalResult> {
    return journalService.createJournal(input as any, createdBy) as any;
  }

  async confirmJournal(id: string): Promise<JournalRef> {
    return journalService.confirmJournal(id) as any;
  }

  async reverseJournal(id: string): Promise<JournalRef> {
    return journalService.reverseJournal(id) as any;
  }

  async callModule<T>(moduleName: string, method: string, path: string, body?: unknown): Promise<T> {
    const routes = this.moduleRoutes.get(moduleName);
    if (!routes) throw new Error(`Module not loaded: ${moduleName}`);
    const url = `http://localhost${path}`;
    const req = new Request(url, {
      method,
      body: body ? JSON.stringify(body) : undefined,
      headers: { 'Content-Type': 'application/json' },
    });
    const res = await routes.fetch(req);
    const json = await res.json() as { ok: boolean; data?: T; error?: { code: string; message: string } };
    if (!json.ok) {
      throw new Error(`Module ${moduleName} error: ${json.error?.code ?? 'UNKNOWN'} - ${json.error?.message ?? 'Unknown error'}`);
    }
    return json.data as T;
  }

  getDb() {
    return getCoreDb();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerModule(name: string, routes: Hono<any>) {
    this.moduleRoutes.set(name, routes);
  }
}
