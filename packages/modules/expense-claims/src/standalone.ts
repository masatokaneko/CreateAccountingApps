import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { HttpCoreClient } from '@accounting/sdk';
import mod from './index.js';

const client = new HttpCoreClient({
  baseUrl: process.env.CORE_API_URL ?? 'http://localhost:3002',
  apiKey: process.env.CORE_API_KEY ?? '',
});

mod.initialize(client);

const app = new Hono();
app.route('/', mod.routes);

serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 3015) });
console.log(`Module ${mod.name} listening on port ${process.env.PORT ?? 3015}`);
