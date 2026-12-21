-- Legacy goals were unscoped. Keep their IDs, titles and completion history
-- and associate each with the week it was created, using Twigora's old default timezone.
begin;
alter table public.checklist_items
  add column if not exists period text,
  add column if not exists period_date date;
update public.checklist_items
set period = coalesce(period, 'week'),
    period_date = coalesce(period_date, date_trunc('week', created_at at time zone 'Asia/Kolkata')::date)
where period is null or period_date is null;
alter table public.checklist_items
  alter column period set default 'week',
  alter column period set not null,
  alter column period_date set default (date_trunc('week', now() at time zone 'Asia/Kolkata')::date),
  alter column period_date set not null;
alter table public.checklist_items
  drop constraint if exists checklist_items_period_check,
  drop constraint if exists checklist_items_week_start_check;
alter table public.checklist_items
  add constraint checklist_items_period_check check (period in ('day', 'week')),
  add constraint checklist_items_week_start_check check (period <> 'week' or extract(isodow from period_date) = 1);
create index if not exists idx_checklist_user_period on public.checklist_items(user_id, period, period_date);
commit;
