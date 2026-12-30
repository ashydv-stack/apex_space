-- Apex Space (Amplify Gen 3 Postgres Schema)
-- Run in Amplify SQL Editor to initialize tables if not already provisioned.

CREATE TABLE IF NOT EXISTS user_profiles (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  badge TEXT NOT NULL DEFAULT 'Global User',
  college_domain TEXT,
  github_handle TEXT,
  leetcode_handle TEXT,
  hackerrank_handle TEXT,
  tryhackme_handle TEXT,
  codechef_handle TEXT,
  github_repos INTEGER NOT NULL DEFAULT 0,
  github_followers INTEGER NOT NULL DEFAULT 0,
  leetcode_solved INTEGER NOT NULL DEFAULT 0,
  apex_score INTEGER NOT NULL DEFAULT 0,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  channel TEXT NOT NULL DEFAULT 'global',
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_badge TEXT NOT NULL DEFAULT 'Global User',
  content TEXT NOT NULL CHECK (char_length(content) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
