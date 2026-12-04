import { client } from './index.js';

async function migratePartyLedger() {
  console.log('🔄 Creating standalone party ledger tables...');
  try {
    await client.unsafe(`
      CREATE TABLE IF NOT EXISTS party_ledgers (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        party_name VARCHAR(255) NOT NULL,
        mobile_number VARCHAR(30),
        notes TEXT,
        opening_gold_weight NUMERIC(12, 3) NOT NULL DEFAULT 0.000,
        opening_silver_weight NUMERIC(12, 3) NOT NULL DEFAULT 0.000,
        current_gold_weight NUMERIC(12, 3) NOT NULL DEFAULT 0.000,
        current_silver_weight NUMERIC(12, 3) NOT NULL DEFAULT 0.000,
        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS party_ledger_entries (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        party_id UUID NOT NULL REFERENCES party_ledgers(id) ON DELETE CASCADE,
        entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
        entry_type VARCHAR(30) NOT NULL,
        metal_type VARCHAR(20) NOT NULL,
        amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
        rate_cut NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
        rate_unit VARCHAR(20) NOT NULL DEFAULT 'per_1g',
        weight_grams NUMERIC(12, 3) NOT NULL DEFAULT 0.000,
        remarks TEXT,
        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_party_ledger_entries_party_id ON party_ledger_entries(party_id);
      CREATE INDEX IF NOT EXISTS idx_party_ledger_entries_date ON party_ledger_entries(entry_date);

      ALTER TABLE party_ledgers ADD COLUMN IF NOT EXISTS opening_amount_balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00;
      ALTER TABLE party_ledgers ADD COLUMN IF NOT EXISTS current_amount_balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00;

      ALTER TABLE party_ledger_entries ADD COLUMN IF NOT EXISTS gross_weight NUMERIC(12, 3);
      ALTER TABLE party_ledger_entries ADD COLUMN IF NOT EXISTS purity_percent NUMERIC(6, 2);
    `);
    console.log('✅ Party ledger tables created successfully in PostgreSQL!');
  } catch (err) {
    console.error('❌ Party ledger migration error:', err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

migratePartyLedger();
