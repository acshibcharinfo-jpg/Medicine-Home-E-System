-- =============================================================================
-- Medicine Home — Supabase PostgreSQL Schema
-- Project: medicine home (rqpwtsmvoltsfrmfgtrj)
-- Run this script once in Supabase Dashboard -> SQL Editor -> New Query
-- =============================================================================

-- 1. Users table (Admin, Manager, Employee/Staff)
CREATE TABLE IF NOT EXISTS public.mh_users (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('admin', 'manager', 'employee')),
  full_name TEXT NOT NULL,
  mobile TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  signature_data_url TEXT,
  photo_data_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.mh_users ADD COLUMN IF NOT EXISTS photo_data_url TEXT;

-- 2. Companies table (Default + Custom pharma companies)
CREATE TABLE IF NOT EXISTS public.mh_companies (
  name TEXT PRIMARY KEY,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Requests table (Requisition From & Expired Medicine List)
CREATE TABLE IF NOT EXISTS public.mh_requests (
  id TEXT PRIMARY KEY,
  ref_no TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('requisition', 'expired')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')) DEFAULT 'pending',
  staff_id TEXT NOT NULL,
  staff_name TEXT NOT NULL,
  staff_signature TEXT,
  company_name TEXT,
  date DATE NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  approved_by_id TEXT,
  approved_by_name TEXT,
  approved_by_signature TEXT,
  reviewed_at TIMESTAMPTZ,
  rejection_reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_mh_requests_status ON public.mh_requests (status);
CREATE INDEX IF NOT EXISTS idx_mh_requests_staff_id ON public.mh_requests (staff_id);
CREATE INDEX IF NOT EXISTS idx_mh_requests_submitted_at ON public.mh_requests (submitted_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.mh_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_requests ENABLE ROW LEVEL SECURITY;

-- Policies for internal pharmacy portal access via anon key.
-- IMPORTANT FOR PRODUCTION: Before exposing publicly, migrate authentication
-- to Supabase Auth (auth.uid()) or a server-side API route with password hashing
-- and tighten these policies to authenticated roles only.
DROP POLICY IF EXISTS "Allow portal access to mh_users" ON public.mh_users;
CREATE POLICY "Allow portal access to mh_users"
  ON public.mh_users FOR ALL
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow portal access to mh_companies" ON public.mh_companies;
CREATE POLICY "Allow portal access to mh_companies"
  ON public.mh_companies FOR ALL
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow portal access to mh_requests" ON public.mh_requests;
CREATE POLICY "Allow portal access to mh_requests"
  ON public.mh_requests FOR ALL
  USING (true)
  WITH CHECK (true);

-- Seed default pharma companies
INSERT INTO public.mh_companies (name, is_default) VALUES
  ('ACME Laboratories Ltd.', TRUE),
  ('Aristopharma Ltd.', TRUE),
  ('Beximco Pharmaceuticals Ltd.', TRUE),
  ('Drug International Ltd.', TRUE),
  ('Eskayef Pharmaceuticals Ltd.', TRUE),
  ('Healthcare Pharmaceuticals Ltd.', TRUE),
  ('Incepta Pharmaceuticals Ltd.', TRUE),
  ('Opsonin Pharma Ltd.', TRUE),
  ('Popular Pharmaceuticals Ltd.', TRUE),
  ('Radiant Pharmaceuticals Ltd.', TRUE),
  ('Renata PLC', TRUE),
  ('Square Pharmaceuticals PLC', TRUE)
ON CONFLICT (name) DO NOTHING;

-- Seed default starter accounts (change passwords after first login)
INSERT INTO public.mh_users (id, role, full_name, mobile, password, is_active) VALUES
  ('usr-admin-1', 'admin', 'System Administrator', 'Admin', 'Admin', TRUE),
  ('usr-mgr-1', 'manager', 'Md. Rafiqul Islam', '01711000222', '1234', TRUE),
  ('usr-emp-1', 'employee', 'Tanvir Ahmed', '01812000333', '1234', TRUE),
  ('usr-emp-2', 'employee', 'Nusrat Jahan', '01913000444', '1234', TRUE)
ON CONFLICT (mobile) DO NOTHING;
