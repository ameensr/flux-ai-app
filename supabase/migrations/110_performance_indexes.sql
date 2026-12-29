-- 110_performance_indexes.sql
-- Additive composite B-tree indexes for hot Dashboard, Report, Tracker, and Ticket Bowl queries.
-- Safe and idempotent: adds indexes only, never modifies or deletes tables, columns, rows, or policies.

CREATE INDEX IF NOT EXISTS idx_tb_fh_project_wp_changed
  ON public.ticket_bowl_forwarding_history (project_id, work_package_id, changed_at DESC);

CREATE INDEX IF NOT EXISTS idx_tb_wp_project_forwarded_updated
  ON public.ticket_bowl_work_packages (project_id, latest_forwarded_at DESC NULLS LAST, updated_at_op DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_announcement_acks_user
  ON public.announcement_acknowledgements (user_id);

CREATE INDEX IF NOT EXISTS idx_daily_support_logs_project_sort
  ON public.daily_support_logs (project_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_daily_support_logs_project_user_sort
  ON public.daily_support_logs (project_id, user_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_daily_release_status_project_sort
  ON public.daily_release_testing_status (project_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_daily_release_status_project_user_sort
  ON public.daily_release_testing_status (project_id, user_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_weekly_reports_project_generated
  ON public.weekly_reports (project_id, generated_date DESC);

CREATE INDEX IF NOT EXISTS idx_weekly_reports_user_generated
  ON public.weekly_reports (user_id, generated_date DESC);

CREATE INDEX IF NOT EXISTS idx_support_issues_project_sl_no
  ON public.support_issues (project_id, sl_no);

CREATE INDEX IF NOT EXISTS idx_support_issues_project_status_updated
  ON public.support_issues (project_id, testing_status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_release_tasks_project_deleted_sl
  ON public.release_tasks (project_id, is_deleted, sl_no);

CREATE INDEX IF NOT EXISTS idx_release_tasks_project_deleted_status_updated
  ON public.release_tasks (project_id, is_deleted, task_status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_daily_report_col_mappings_dup
  ON public.daily_report_column_mappings (dup_column_id);
