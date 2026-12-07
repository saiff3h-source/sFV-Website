CREATE TABLE IF NOT EXISTS departments(id TEXT PRIMARY KEY,name TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,whatsapp_phone TEXT,password_salt TEXT NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('owner','deputy_ceo','manager','deputy_manager','assistant_manager','employee','secret_agent','secret_employee','deputy')),department_id TEXT REFERENCES departments(id),active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY,title TEXT NOT NULL,description TEXT,department_id TEXT REFERENCES departments(id),assignee_id TEXT REFERENCES users(id),status TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id TEXT REFERENCES users(id),message TEXT NOT NULL,created_at TEXT NOT NULL);
INSERT OR IGNORE INTO departments(id,name) VALUES
('dept-admin','الإدارة'),('dept-marketing','التسويق والإعلانات'),('dept-sales','المبيعات'),
('dept-support','خدمة العملاء'),('dept-finance','الحسابات والمالية'),('dept-ops','العمليات والتنفيذ');