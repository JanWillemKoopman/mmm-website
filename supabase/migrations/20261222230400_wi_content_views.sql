-- Website Intelligence: samengevatte aantallen voor de contentanalyse, zodat het dashboard geen duizenden rijen hoeft op te halen.
create view public.wi_vw_topic_counts with (security_invoker = true) as
select p.competitor_id, t.topic, p.in_baseline, date_trunc('week', p.first_seen_at at time zone 'Europe/Amsterdam')::date week_start, count(*) pages
from public.wi_page_topics t join public.wi_pages p on p.id = t.page_id where p.status not in ('removed','redirected') group by 1, 2, 3, 4;
create view public.wi_vw_page_type_counts with (security_invoker = true) as
select competitor_id, page_group, page_type, count(*) pages, count(*) filter (where snapshot_count > 0) read_pages
from public.wi_pages where status not in ('removed','redirected') group by 1, 2, 3;
revoke all on public.wi_vw_topic_counts, public.wi_vw_page_type_counts from anon, authenticated;
grant select on public.wi_vw_topic_counts, public.wi_vw_page_type_counts to anon, authenticated;
