import { getDb, closeDb } from './index.js';
import { accounts, taxClasses, currencies, users } from './schema/index.js';
import bcrypt from 'bcrypt';

const SALT_ROUNDS = 12;

const NORMAL_BALANCE: Record<string, string> = {
  asset: 'debit',
  expense: 'debit',
  liability: 'credit',
  revenue: 'credit',
  equity: 'credit',
};

async function seed() {
  const db = getDb();

  console.log('Seeding currencies...');
  await db.insert(currencies).values([
    { currencyCode: 'JPY', currencyName: '日本円', decimalPlaces: 0 },
    { currencyCode: 'USD', currencyName: '米ドル', decimalPlaces: 2 },
    { currencyCode: 'EUR', currencyName: 'ユーロ', decimalPlaces: 2 },
  ]).onConflictDoNothing();

  console.log('Seeding tax classes...');
  await db.insert(taxClasses).values([
    { taxCode: 'tax_10_sales', taxName: '課税売上10%', rate: '0.1000', taxType: 'sales', calcMethod: 'exclusive', rounding: 'round_down' },
    { taxCode: 'tax_8r_sales', taxName: '軽減税率売上8%', rate: '0.0800', taxType: 'sales', calcMethod: 'exclusive', rounding: 'round_down' },
    { taxCode: 'tax_10_purch', taxName: '課税仕入10%', rate: '0.1000', taxType: 'purchase', calcMethod: 'exclusive', rounding: 'round_down' },
    { taxCode: 'tax_8r_purch', taxName: '課税仕入(軽減)8%', rate: '0.0800', taxType: 'purchase', calcMethod: 'exclusive', rounding: 'round_down' },
    { taxCode: 'non_taxable', taxName: '非課税', rate: '0.0000', taxType: 'both', calcMethod: 'exclusive', rounding: 'round_down' },
    { taxCode: 'tax_exempt', taxName: '免税', rate: '0.0000', taxType: 'sales', calcMethod: 'exclusive', rounding: 'round_down' },
    { taxCode: 'not_applicable', taxName: '不課税', rate: '0.0000', taxType: 'both', calcMethod: 'exclusive', rounding: 'round_down' },
  ]).onConflictDoNothing();

  console.log('Seeding chart of accounts (Japanese standard)...');
  const accountData = [
    // 資産
    { accountCode: '1000', accountName: '流動資産', accountType: 'asset' as const },
    { accountCode: '1100', accountName: '現金及び預金', accountType: 'asset' as const },
    { accountCode: '1110', accountName: '現金', accountType: 'asset' as const },
    { accountCode: '1120', accountName: '普通預金', accountType: 'asset' as const },
    { accountCode: '1130', accountName: '当座預金', accountType: 'asset' as const },
    { accountCode: '1200', accountName: '売掛金', accountType: 'asset' as const },
    { accountCode: '1300', accountName: '棚卸資産', accountType: 'asset' as const },
    { accountCode: '1400', accountName: '前払費用', accountType: 'asset' as const },
    { accountCode: '1500', accountName: '仮払金', accountType: 'asset' as const },
    { accountCode: '1510', accountName: '仮払消費税', accountType: 'asset' as const },
    { accountCode: '1600', accountName: '未収入金', accountType: 'asset' as const },
    { accountCode: '2000', accountName: '固定資産', accountType: 'asset' as const },
    { accountCode: '2100', accountName: '建物', accountType: 'asset' as const },
    { accountCode: '2200', accountName: '車両運搬具', accountType: 'asset' as const },
    { accountCode: '2300', accountName: '工具器具備品', accountType: 'asset' as const },
    { accountCode: '2400', accountName: 'ソフトウェア', accountType: 'asset' as const },
    // 負債
    { accountCode: '3000', accountName: '流動負債', accountType: 'liability' as const },
    { accountCode: '3100', accountName: '買掛金', accountType: 'liability' as const },
    { accountCode: '3200', accountName: '未払金', accountType: 'liability' as const },
    { accountCode: '3300', accountName: '未払費用', accountType: 'liability' as const },
    { accountCode: '3400', accountName: '仮受金', accountType: 'liability' as const },
    { accountCode: '3410', accountName: '仮受消費税', accountType: 'liability' as const },
    { accountCode: '3500', accountName: '預り金', accountType: 'liability' as const },
    { accountCode: '3600', accountName: '短期借入金', accountType: 'liability' as const },
    { accountCode: '4000', accountName: '固定負債', accountType: 'liability' as const },
    { accountCode: '4100', accountName: '長期借入金', accountType: 'liability' as const },
    // 純資産
    { accountCode: '5000', accountName: '資本金', accountType: 'equity' as const },
    { accountCode: '5100', accountName: '資本剰余金', accountType: 'equity' as const },
    { accountCode: '5200', accountName: '利益剰余金', accountType: 'equity' as const },
    { accountCode: '5210', accountName: '繰越利益剰余金', accountType: 'equity' as const },
    // 収益
    { accountCode: '6000', accountName: '売上高', accountType: 'revenue' as const },
    { accountCode: '6100', accountName: '受取利息', accountType: 'revenue' as const },
    { accountCode: '6200', accountName: '雑収入', accountType: 'revenue' as const },
    // 費用
    { accountCode: '7000', accountName: '売上原価', accountType: 'expense' as const },
    { accountCode: '7010', accountName: '仕入高', accountType: 'expense' as const },
    { accountCode: '7100', accountName: '消耗品費', accountType: 'expense' as const },
    { accountCode: '7200', accountName: '事務用品費', accountType: 'expense' as const },
    { accountCode: '7300', accountName: '旅費交通費', accountType: 'expense' as const },
    { accountCode: '7400', accountName: '通信費', accountType: 'expense' as const },
    { accountCode: '7500', accountName: '接待交際費', accountType: 'expense' as const },
    { accountCode: '7600', accountName: '地代家賃', accountType: 'expense' as const },
    { accountCode: '7700', accountName: '水道光熱費', accountType: 'expense' as const },
    { accountCode: '7800', accountName: '支払手数料', accountType: 'expense' as const },
    { accountCode: '7900', accountName: '減価償却費', accountType: 'expense' as const },
    { accountCode: '8000', accountName: '給料手当', accountType: 'expense' as const },
    { accountCode: '8100', accountName: '法定福利費', accountType: 'expense' as const },
    { accountCode: '8200', accountName: '福利厚生費', accountType: 'expense' as const },
    { accountCode: '8300', accountName: '広告宣伝費', accountType: 'expense' as const },
    { accountCode: '8400', accountName: '保険料', accountType: 'expense' as const },
    { accountCode: '8500', accountName: '支払利息', accountType: 'expense' as const },
    { accountCode: '8600', accountName: '租税公課', accountType: 'expense' as const },
    { accountCode: '8700', accountName: '雑損失', accountType: 'expense' as const },
    { accountCode: '9000', accountName: '法人税等', accountType: 'expense' as const },
  ].map((a) => ({
    ...a,
    normalBalance: NORMAL_BALANCE[a.accountType]!,
  }));

  for (const acct of accountData) {
    await db.insert(accounts).values(acct).onConflictDoNothing();
  }

  console.log('Seeding admin user...');
  const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@example.com';
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'changeme';
  const passwordHash = await bcrypt.hash(adminPassword, SALT_ROUNDS);

  await db.insert(users).values({
    username: 'admin',
    email: adminEmail,
    passwordHash,
    role: 'admin',
    mustChangePassword: true,
  }).onConflictDoNothing();

  console.log('Seed completed.');
  await closeDb();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
