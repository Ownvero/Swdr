BEGIN;

CREATE TABLE IF NOT EXISTS swdr_team_sessions (
  digest text PRIMARY KEY,
  email text NOT NULL,
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS swdr_team_projects (
  id text PRIMARY KEY,
  version integer NOT NULL CHECK (version > 0),
  body jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS swdr_team_grants (
  project_id text NOT NULL REFERENCES swdr_team_projects (id),
  email text NOT NULL,
  role text NOT NULL CHECK (role IN ('owner', 'editor', 'reviewer', 'viewer')),
  episode_ids text[],
  PRIMARY KEY (project_id, email)
);

CREATE TABLE IF NOT EXISTS swdr_team_documents (
  project_id text NOT NULL REFERENCES swdr_team_projects (id),
  document_id text NOT NULL,
  episode_id text,
  PRIMARY KEY (project_id, document_id)
);

CREATE TABLE IF NOT EXISTS swdr_team_versions (
  project_id text NOT NULL REFERENCES swdr_team_projects (id),
  version integer NOT NULL,
  body jsonb NOT NULL,
  PRIMARY KEY (project_id, version)
);

CREATE TABLE IF NOT EXISTS swdr_team_operations (
  project_id text NOT NULL REFERENCES swdr_team_projects (id),
  operation_id text NOT NULL,
  email text NOT NULL,
  version integer NOT NULL,
  PRIMARY KEY (project_id, operation_id)
);

CREATE TABLE IF NOT EXISTS swdr_team_notes (
  project_id text NOT NULL REFERENCES swdr_team_projects (id),
  id text NOT NULL,
  document_id text NOT NULL,
  revision_id text NOT NULL,
  block_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('comment', 'suggestion')),
  author text NOT NULL,
  body text NOT NULL,
  original text,
  state text NOT NULL CHECK (state IN ('open', 'resolved', 'accepted', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, id)
);

CREATE TABLE IF NOT EXISTS swdr_team_lines (
  project_id text NOT NULL REFERENCES swdr_team_projects (id),
  document_id text NOT NULL,
  block_id text NOT NULL,
  version integer NOT NULL,
  previous_text text NOT NULL,
  body text NOT NULL,
  author text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, document_id, block_id, version)
);

CREATE TABLE IF NOT EXISTS swdr_team_reviews (
  digest text PRIMARY KEY,
  project_id text NOT NULL REFERENCES swdr_team_projects (id),
  snapshot_id text NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);

-- Accounts, invitations and sign-in throttling (added for self-service team accounts).
-- Every statement is idempotent so the whole file can be re-applied to an existing database.

ALTER TABLE swdr_team_sessions ADD COLUMN IF NOT EXISTS method text NOT NULL DEFAULT 'access-key';
ALTER TABLE swdr_team_sessions ADD COLUMN IF NOT EXISTS key_version text;
ALTER TABLE swdr_team_reviews ADD COLUMN IF NOT EXISTS issuer text;
-- Earlier text history did not record whether the source was a private annotation.
ALTER TABLE swdr_team_lines ADD COLUMN IF NOT EXISTS episode_visible boolean NOT NULL DEFAULT false;
ALTER TABLE swdr_team_notes ADD COLUMN IF NOT EXISTS episode_visible boolean NOT NULL DEFAULT false;
ALTER TABLE swdr_team_sessions ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS swdr_team_sessions_email ON swdr_team_sessions (email);
CREATE INDEX IF NOT EXISTS swdr_team_sessions_expiry ON swdr_team_sessions (expires_at);

ALTER TABLE swdr_team_grants ADD COLUMN IF NOT EXISTS added_at timestamptz DEFAULT now();
CREATE INDEX IF NOT EXISTS swdr_team_grants_email ON swdr_team_grants (email);

CREATE TABLE IF NOT EXISTS swdr_team_users (
  email text PRIMARY KEY CHECK (email = lower(email)),
  name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_active_at timestamptz
);

CREATE TABLE IF NOT EXISTS swdr_team_credentials (
  email text PRIMARY KEY REFERENCES swdr_team_users (email) ON DELETE CASCADE,
  scheme text NOT NULL,
  salt bytea NOT NULL,
  hash bytea NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS swdr_team_invitations (
  id text PRIMARY KEY,
  digest text NOT NULL UNIQUE,
  project_id text REFERENCES swdr_team_projects (id),
  email text NOT NULL CHECK (email = lower(email)),
  role text CHECK (role IN ('owner', 'editor', 'reviewer', 'viewer')),
  episode_ids text[],
  invited_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  accepted_by text,
  revoked_at timestamptz,
  CHECK ((project_id IS NULL) = (role IS NULL))
);
CREATE INDEX IF NOT EXISTS swdr_team_invitations_project ON swdr_team_invitations (project_id, email);

CREATE TABLE IF NOT EXISTS swdr_team_login_attempts (
  scope text PRIMARY KEY,
  failures integer NOT NULL DEFAULT 0,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz
);

-- Who is in a project right now and where their cursor is. Rows older than a minute are ignored.
CREATE TABLE IF NOT EXISTS swdr_team_presence (
  project_id text NOT NULL REFERENCES swdr_team_projects (id) ON DELETE CASCADE,
  email text NOT NULL,
  document_id text,
  block_id text,
  cursor_offset integer,
  typing boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, email)
);

-- AI partner requests per account per day, for the daily allowance.
CREATE TABLE IF NOT EXISTS swdr_ai_usage (
  email text NOT NULL,
  day date NOT NULL,
  requests integer NOT NULL DEFAULT 0,
  PRIMARY KEY (email, day)
);

ALTER TABLE swdr_ai_usage ADD COLUMN IF NOT EXISTS reserved_cents integer NOT NULL DEFAULT 0;

-- Plans: free or the lifetime Pro upgrade bought through Stripe.
ALTER TABLE swdr_team_users ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'free';
ALTER TABLE swdr_team_users ADD COLUMN IF NOT EXISTS pro_since timestamptz;
ALTER TABLE swdr_team_users ADD COLUMN IF NOT EXISTS stripe_session text;

CREATE TABLE IF NOT EXISTS swdr_stripe_checkouts (
  session_id text PRIMARY KEY,
  email text NOT NULL REFERENCES swdr_team_users (email) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  fulfilled_at timestamptz
);

-- Keep old checkouts and manual Pro grants intact. Never use email alone to apply a refund.
ALTER TABLE swdr_stripe_checkouts ADD COLUMN IF NOT EXISTS payment_intent text;
ALTER TABLE swdr_stripe_checkouts ADD COLUMN IF NOT EXISTS refunded_at timestamptz;
ALTER TABLE swdr_stripe_checkouts ADD COLUMN IF NOT EXISTS subtotal integer;
ALTER TABLE swdr_stripe_checkouts ADD COLUMN IF NOT EXISTS currency text;
CREATE UNIQUE INDEX IF NOT EXISTS swdr_stripe_payment ON swdr_stripe_checkouts (payment_intent);
CREATE INDEX IF NOT EXISTS swdr_stripe_customer ON swdr_stripe_checkouts (email);

-- Stripe can deliver a full refund before the corresponding completed session.
CREATE TABLE IF NOT EXISTS swdr_stripe_refunds (
  payment_intent text PRIMARY KEY,
  refunded_at timestamptz NOT NULL DEFAULT now()
);

-- Password reset links (digest only), single use, one hour.
CREATE TABLE IF NOT EXISTS swdr_team_resets (
  digest text PRIMARY KEY,
  email text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
CREATE INDEX IF NOT EXISTS swdr_team_resets_email ON swdr_team_resets (email);

-- Personal connector links (digest only). Previous releases issued account-wide links.
CREATE TABLE IF NOT EXISTS swdr_mcp_tokens (
  digest text PRIMARY KEY,
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS swdr_mcp_tokens_email ON swdr_mcp_tokens (email);
ALTER TABLE swdr_mcp_tokens ADD COLUMN IF NOT EXISTS project_id text REFERENCES swdr_team_projects (id);
ALTER TABLE swdr_mcp_tokens ADD COLUMN IF NOT EXISTS episode_ids text[];
ALTER TABLE swdr_mcp_tokens ADD COLUMN IF NOT EXISTS expires_at timestamptz;
ALTER TABLE swdr_mcp_tokens ADD COLUMN IF NOT EXISTS auth_method text CHECK (auth_method IN ('password', 'access-key'));
ALTER TABLE swdr_mcp_tokens ADD COLUMN IF NOT EXISTS auth_version text;
UPDATE swdr_mcp_tokens SET revoked_at = now() WHERE project_id IS NULL AND revoked_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS swdr_mcp_tokens_active_email ON swdr_mcp_tokens (email) WHERE revoked_at IS NULL;

COMMIT;
