import { and, eq, gte, lte } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { currencies, currencyRates, taxClasses } from '../db/schema/index.js';
import type { Currency, CurrencyRate, TaxClass } from '../types/domain.js';

export type CurrencyRateFilters = {
  base_currency?: string;
  target_currency?: string;
  date_from?: string;
  date_to?: string;
};

export const masterRepo = {
  async findAllTaxClasses(): Promise<TaxClass[]> {
    const db = getDb();
    return db.select().from(taxClasses).orderBy(taxClasses.taxCode);
  },

  async findTaxClassById(id: string): Promise<TaxClass | null> {
    const db = getDb();
    const rows = await db.select().from(taxClasses).where(eq(taxClasses.taxClassId, id)).limit(1);
    return rows[0] ?? null;
  },

  async findTaxClassByCode(code: string): Promise<TaxClass | null> {
    const db = getDb();
    const rows = await db.select().from(taxClasses).where(eq(taxClasses.taxCode, code)).limit(1);
    return rows[0] ?? null;
  },

  async createTaxClass(data: Omit<TaxClass, 'taxClassId'>): Promise<TaxClass> {
    const db = getDb();
    const rows = await db.insert(taxClasses).values(data).returning();
    return rows[0]!;
  },

  async updateTaxClass(id: string, data: Partial<Omit<TaxClass, 'taxClassId'>>): Promise<TaxClass | null> {
    const db = getDb();
    const rows = await db.update(taxClasses).set(data).where(eq(taxClasses.taxClassId, id)).returning();
    return rows[0] ?? null;
  },

  async findAllCurrencies(): Promise<Currency[]> {
    const db = getDb();
    return db.select().from(currencies).orderBy(currencies.currencyCode);
  },

  async findCurrencyByCode(code: string): Promise<Currency | null> {
    const db = getDb();
    const rows = await db.select().from(currencies).where(eq(currencies.currencyCode, code)).limit(1);
    return rows[0] ?? null;
  },

  async findRates(filters: CurrencyRateFilters = {}): Promise<CurrencyRate[]> {
    const db = getDb();
    const where = [] as Array<ReturnType<typeof and>>;
    if (filters.base_currency) where.push(eq(currencyRates.baseCurrency, filters.base_currency));
    if (filters.target_currency) where.push(eq(currencyRates.targetCurrency, filters.target_currency));
    if (filters.date_from) where.push(gte(currencyRates.rateDate, filters.date_from));
    if (filters.date_to) where.push(lte(currencyRates.rateDate, filters.date_to));

    return db.select().from(currencyRates).where(where.length ? and(...where) : undefined).orderBy(currencyRates.rateDate);
  },

  async createRate(data: Omit<CurrencyRate, 'rateId'>): Promise<CurrencyRate> {
    const db = getDb();
    const rows = await db.insert(currencyRates).values(data).returning();
    return rows[0]!;
  },
};
