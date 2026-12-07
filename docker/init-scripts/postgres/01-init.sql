-- PostgreSQL initialization script
-- This runs automatically when the container starts for the first time

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- For full-text search
CREATE EXTENSION IF NOT EXISTS "btree_gin"; -- For composite GIN indexes

-- Set timezone
SET timezone = 'UTC';

-- Log that initialization completed
DO $$
BEGIN
  RAISE NOTICE 'AI Customer Support Platform database initialized successfully';
END $$;
