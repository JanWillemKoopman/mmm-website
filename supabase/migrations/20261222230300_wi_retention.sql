-- Website Intelligence: opruimen van schermafbeeldingen. Gebeurt nooit automatisch, alleen op verzoek van een beheerder met een ingestelde termijn.
create function public.wi_unlinked_screenshots(p_days int) returns table (id uuid, storage_path text, bytes int)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.wi_require(array['admin']);
  if p_days < 30 then raise exception 'De bewaartermijn is minimaal 30 dagen'; end if;
  return query select s.id, s.storage_path, s.bytes from public.wi_screenshots s join public.wi_pages p on p.id = s.page_id
   where not p.is_homepage and s.last_confirmed_at < now() - make_interval(days => p_days)
     and exists (select 1 from public.wi_screenshots n where n.page_id = s.page_id and n.device = s.device and n.kind = s.kind and n.last_confirmed_at > s.last_confirmed_at)
     and not exists (select 1 from public.wi_change_groups g where s.id in (g.before_screenshot_id, g.after_screenshot_id))
     and not exists (select 1 from public.wi_campaign_pages c where c.page_id = s.page_id) limit 500;
end $$;
revoke all on function public.wi_unlinked_screenshots(int) from public;
grant execute on function public.wi_unlinked_screenshots(int) to authenticated;
create policy wi_admin_delete on public.wi_screenshots for delete to authenticated using ((select public.wi_role()) = 'admin');
create policy wi_screenshots_delete on storage.objects for delete to authenticated using (bucket_id = 'website-monitor' and (select public.wi_role()) = 'admin');
