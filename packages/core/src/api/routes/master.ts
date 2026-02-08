import { Hono } from 'hono';
import { taxClassRoutes } from './tax-classes.js';
import { currencyRoutes } from './currencies.js';
import { tagRoutes } from './tags.js';
import { entityTagRoutes } from './entity-tags.js';
import { pluginRoutes } from './plugins.js';
import { fiscalPeriodRoutes } from './fiscal-periods.js';
import type { AppEnv } from '../types.js';

export const masterRoutes = new Hono<AppEnv>();

masterRoutes.route('/', taxClassRoutes);
masterRoutes.route('/', currencyRoutes);
masterRoutes.route('/', tagRoutes);
masterRoutes.route('/', entityTagRoutes);
masterRoutes.route('/', pluginRoutes);
masterRoutes.route('/', fiscalPeriodRoutes);
