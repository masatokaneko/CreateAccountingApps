import type { CoreClient } from '@accounting/sdk';

let _client: CoreClient;

export function setClient(client: CoreClient) {
  _client = client;
}

export function getDb() {
  if (!_client) throw new Error('Module not initialized. Call initialize() first.');
  return _client.getDb();
}

export function getClient(): CoreClient {
  if (!_client) throw new Error('Module not initialized. Call initialize() first.');
  return _client;
}
