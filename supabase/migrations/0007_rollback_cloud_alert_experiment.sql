-- Reconcile the cloud-alert experiment that was applied and then rolled back.
-- This migration intentionally restores the pre-cloud-alert schema. The client
-- continues to use localStorage until the complete anonymous-auth workflow,
-- UI integration and end-to-end tests are ready.

drop function if exists public.mth_create_user_alert(text, uuid, text, uuid[], text, date, text);
drop index if exists public.mth_user_alerts_user_dedupe_uidx;

revoke all privileges on table public.mth_user_alerts from anon, authenticated;
revoke all privileges on table public.mth_alert_theatres from anon, authenticated;

alter table public.mth_user_alerts
  drop column if exists dedupe_key;
