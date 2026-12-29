-- Existing /n/:tenantSlug links stay intact. Never publish an email-derived slug as a hostname.
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS blog_subdomain text
  CHECK (length(blog_subdomain) <= 63 AND blog_subdomain ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
CREATE UNIQUE INDEX IF NOT EXISTS tenants_blog_subdomain_unique ON tenants (blog_subdomain);
