-- SF V database migration 20261202-performance-indexes-v1
-- Applied automatically by functions/api/[[path]].js after the core tables exist.
-- Safe to run more than once.
CREATE INDEX IF NOT EXISTS idx_sessions_user_expiry ON sessions(user_id,expires_at);
CREATE INDEX IF NOT EXISTS idx_tasks_department_created ON tasks(department_id,created_at);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee_created ON tasks(assignee_id,created_at);
CREATE INDEX IF NOT EXISTS idx_activity_user_id ON activity(user_id,id);
CREATE INDEX IF NOT EXISTS idx_staff_reviews_user_created ON staff_reviews(user_id,created_at);
CREATE INDEX IF NOT EXISTS idx_staff_reviews_reviewer ON staff_reviews(reviewer_id);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_read_created ON notifications(recipient_id,read_at,created_at);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_phone_created ON orders(customer_phone,created_at);
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_attendance_user_created ON attendance(user_id,created_at);
CREATE INDEX IF NOT EXISTS idx_leave_user_created ON leave_requests(user_id,created_at);
CREATE INDEX IF NOT EXISTS idx_leave_status_created ON leave_requests(status,created_at);
CREATE INDEX IF NOT EXISTS idx_finance_entry_date_created ON finance_entries(entry_date,created_at);
CREATE INDEX IF NOT EXISTS idx_payroll_deductions_user_month ON payroll_deductions(user_id,month);
CREATE INDEX IF NOT EXISTS idx_payroll_payments_user_month ON payroll_payments(user_id,month);
CREATE INDEX IF NOT EXISTS idx_employee_files_user_created ON employee_files(user_id,created_at);
CREATE INDEX IF NOT EXISTS idx_chat_members_user_room ON chat_room_members(user_id,room_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_room_created ON chat_messages(room_id,created_at);
CREATE INDEX IF NOT EXISTS idx_suggestions_created ON suggestions(created_at);
CREATE INDEX IF NOT EXISTS idx_points_ledger_phone_created ON points_ledger(phone,created_at);
CREATE INDEX IF NOT EXISTS idx_referrals_referrer_bonus ON customer_referrals(referrer_phone,bonus_awarded);
CREATE INDEX IF NOT EXISTS idx_terminations_created ON staff_terminations(terminated_at);
CREATE INDEX IF NOT EXISTS idx_invoices_created ON invoices(created_at);
