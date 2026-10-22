-- أدوار المستخدمين
CREATE TYPE user_role AS ENUM ('ADMIN', 'ENGINEER', 'OWNER');

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role user_role NOT NULL DEFAULT 'ENGINEER',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO users (name, email, password_hash, role)
VALUES (
    'Halil',
    'halil@example.com',
    'hashed_password_here',
    'ENGINEER'
);
SELECT * FROM projects;
INSERT INTO projects (
    name,
    location,
    client,
    floors,
    start_date,
    end_date,
    contingency,
    owner_id,
    created_by
)
VALUES (
    'BuildTrack Project',
    'Istanbul, Turkey',
    'ABC Construction',
    10,
    '2026-11-01',
    '2027-11-01',
    10,
    NULL,
    'b5c3ab32-01d4-4321-a58d-fa288e153706'
);

CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    location VARCHAR(200) NOT NULL,
    client VARCHAR(150) NOT NULL,
    floors INTEGER NOT NULL CHECK (floors > 0),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    contingency NUMERIC(5, 2) NOT NULL DEFAULT 10
        CHECK (contingency >= 0 AND contingency <= 50),
    owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT end_after_start CHECK (end_date > start_date)
);

SELECT * FROM projects;


