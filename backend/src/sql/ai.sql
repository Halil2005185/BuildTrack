-- AI assistant: prepaid packages of messages for each company, and what was used.
-- Safe to run on an existing database, also more than once.

-- How many AI messages this person may send per month. 0 = no AI. The company admin changes it.
ALTER TABLE users ADD COLUMN IF NOT EXISTS ai_monthly_messages INTEGER NOT NULL DEFAULT 30 CHECK (ai_monthly_messages >= 0);

-- The company admin started this person's count again from 0. Messages from before are not counted for the person,
-- but they stay used in the package of the company.
ALTER TABLE users ADD COLUMN IF NOT EXISTS ai_reset_at TIMESTAMPTZ;

-- A package the company paid for. The rows are also the payment history.
CREATE TABLE IF NOT EXISTS ai_packages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    company_id UUID NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
    messages INTEGER NOT NULL CHECK (messages > 0),
    price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),       -- USD
    created_by UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One row per answered message. Messages left = all packages - these rows.
CREATE TABLE IF NOT EXISTS ai_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    company_id UUID NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
    user_id UUID REFERENCES users (id) ON DELETE SET NULL,
    model VARCHAR(100) NOT NULL,
    input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    cost NUMERIC(12, 6) NOT NULL DEFAULT 0,                 -- USD, estimated from the tokens
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_packages_company ON ai_packages (company_id);
CREATE INDEX IF NOT EXISTS idx_ai_usage_company ON ai_usage (company_id);
CREATE INDEX IF NOT EXISTS idx_ai_usage_user ON ai_usage (user_id, created_at);
