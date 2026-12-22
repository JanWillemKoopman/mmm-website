-- Volledige opzet in één bestand. Voer dit één keer uit op een lege omgeving.
-- Concurrentiedashboard: eigen schema, los van de andere projecten in deze database.
-- Niets hierin is rechtstreeks leesbaar via de API. Lezen kan alleen met een toegangscode
-- (concurrentie_lees), schrijven alleen met de geheime sleutel (concurrentie_opslaan).

create schema if not exists concurrentie;
revoke all on schema concurrentie from public, anon, authenticated;

create table concurrentie.toegang (
  code_sha256 text primary key,
  naam text not null,
  gemaakt_op timestamptz not null default now()
);

create table concurrentie.merken (
  id text primary key,
  naam text not null,
  is_eigen boolean not null default false,
  volgorde int not null default 0
);

create table concurrentie.runs (
  id bigint generated always as identity primary key,
  dag date not null unique,
  bijgewerkt_op timestamptz not null default now(),
  bronnen jsonb not null default '[]'
);

create table concurrentie.paginas (
  merk text not null references concurrentie.merken(id),
  url text not null,
  gewijzigd date,
  eerst_gezien date not null,
  laatst_gezien date not null,
  verdwenen_op date,
  nulmeting boolean not null default false,
  primary key (merk, url)
);

create table concurrentie.pagina_versies (
  id bigint generated always as identity primary key,
  merk text not null references concurrentie.merken(id),
  url text not null,
  gezien_op date not null,
  titel text,
  tekst text,
  hash text not null
);
create index on concurrentie.pagina_versies (merk, url, id desc);

create table concurrentie.prijzen (
  merk text not null references concurrentie.merken(id),
  product text not null,
  dag date not null,
  prijs numeric not null,
  url text,
  was numeric,
  geldig_tot date,
  primary key (merk, product, dag)
);

create table concurrentie.advertenties (
  platform text not null,
  ad_id text not null,
  merk text not null references concurrentie.merken(id),
  titel text,
  tekst text,
  url text,
  beeld text,
  start date,
  eind date,
  vertoningen text,
  eerst_gezien date not null,
  laatst_gezien date not null,
  primary key (platform, ad_id)
);
create index on concurrentie.advertenties (merk, eind desc);

create table concurrentie.videos (
  id text primary key,
  merk text not null references concurrentie.merken(id),
  titel text,
  gepubliceerd date,
  url text
);

create table concurrentie.video_metingen (
  video_id text not null references concurrentie.videos(id),
  dag date not null,
  weergaven bigint not null,
  primary key (video_id, dag)
);

create table concurrentie.nieuws (
  url text primary key,
  merk text not null references concurrentie.merken(id),
  titel text not null,
  bron text,
  dag date
);

create table concurrentie.analyses (
  id bigint generated always as identity primary key,
  gemaakt_op timestamptz not null default now(),
  dag date not null,
  titel text not null,
  samenvatting text not null,
  resultaat jsonb not null
);

create table concurrentie.campagnes (
  id text primary key,
  merk text not null references concurrentie.merken(id),
  naam text not null,
  soort text,
  start date,
  start_zekerheid text check (start_zekerheid in ('bevestigd','gemeten','gezien')),
  eind date,
  eind_zekerheid text check (eind_zekerheid in ('bevestigd','gemeten','gezien')),
  korting text,
  boodschap text,
  kanalen text[] not null default '{}',
  bewijs jsonb not null default '[]',
  eerste_analyse bigint references concurrentie.analyses(id),
  laatste_analyse bigint references concurrentie.analyses(id)
);

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'concurrentie' loop
    execute format('alter table concurrentie.%I enable row level security', t);
    execute format('revoke all on concurrentie.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- Schrijven: alleen met de geheime sleutel (service_role).
create or replace function public.concurrentie_opslaan(p_soort text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $fn$
declare
  v_dag date := coalesce((p_data->>'dag')::date, (now() at time zone 'Europe/Amsterdam')::date);
  v_id bigint;
begin
  if p_soort = 'verzameling' then
    insert into concurrentie.merken (id, naam, is_eigen, volgorde)
    select m->>'id', m->>'naam', coalesce((m->>'is_eigen')::boolean, false), o
    from jsonb_array_elements(coalesce(p_data->'merken','[]')) with ordinality x(m,o)
    on conflict (id) do update set naam = excluded.naam, is_eigen = excluded.is_eigen, volgorde = excluded.volgorde;

    -- Pagina's: alleen vergelijken voor merken waarvan de sitemap vandaag is gelukt.
    insert into concurrentie.paginas (merk, url, gewijzigd, eerst_gezien, laatst_gezien, nulmeting)
    select distinct on (p->>'merk', p->>'url') p->>'merk', p->>'url', (p->>'gewijzigd')::date, v_dag, v_dag,
           not exists (select 1 from concurrentie.paginas o where o.merk = p->>'merk' and o.eerst_gezien < v_dag)
    from jsonb_array_elements(coalesce(p_data->'paginas','[]')) p
    on conflict (merk, url) do update set gewijzigd = excluded.gewijzigd, laatst_gezien = excluded.laatst_gezien, verdwenen_op = null;

    update concurrentie.paginas g set verdwenen_op = v_dag
    where g.verdwenen_op is null and g.laatst_gezien < v_dag
      and g.merk in (select jsonb_array_elements_text(coalesce(p_data->'sitemap_compleet','[]')));

    insert into concurrentie.pagina_versies (merk, url, gezien_op, titel, tekst, hash)
    select t->>'merk', t->>'url', v_dag, t->>'titel', t->>'tekst', t->>'hash'
    from jsonb_array_elements(coalesce(p_data->'teksten','[]')) t
    where t->>'hash' is distinct from (
      select v.hash from concurrentie.pagina_versies v where v.merk = t->>'merk' and v.url = t->>'url' order by v.id desc limit 1);

    insert into concurrentie.prijzen (merk, product, dag, prijs, url, was, geldig_tot)
    select distinct on (p->>'merk', p->>'product') p->>'merk', p->>'product', v_dag, (p->>'prijs')::numeric, p->>'url', (p->>'was')::numeric, (p->>'geldig_tot')::date
    from jsonb_array_elements(coalesce(p_data->'prijzen','[]')) p
    order by p->>'merk', p->>'product', (p->>'prijs')::numeric
    on conflict (merk, product, dag) do update set prijs = excluded.prijs, url = excluded.url, was = coalesce(excluded.was, concurrentie.prijzen.was), geldig_tot = coalesce(excluded.geldig_tot, concurrentie.prijzen.geldig_tot);

    insert into concurrentie.advertenties (platform, ad_id, merk, titel, tekst, url, beeld, start, eind, vertoningen, eerst_gezien, laatst_gezien)
    select distinct on (a->>'platform', a->>'ad_id') a->>'platform', a->>'ad_id', a->>'merk', a->>'titel', a->>'tekst', a->>'url', a->>'beeld',
           (a->>'start')::date, (a->>'eind')::date, a->>'vertoningen', v_dag, v_dag
    from jsonb_array_elements(coalesce(p_data->'advertenties','[]')) a
    on conflict (platform, ad_id) do update set titel = excluded.titel, tekst = excluded.tekst, url = excluded.url, beeld = excluded.beeld,
      start = coalesce(excluded.start, concurrentie.advertenties.start), eind = coalesce(excluded.eind, concurrentie.advertenties.eind),
      vertoningen = coalesce(excluded.vertoningen, concurrentie.advertenties.vertoningen), laatst_gezien = excluded.laatst_gezien;

    insert into concurrentie.videos (id, merk, titel, gepubliceerd, url)
    select v->>'id', v->>'merk', v->>'titel', (v->>'gepubliceerd')::date, v->>'url'
    from jsonb_array_elements(coalesce(p_data->'videos','[]')) v
    on conflict (id) do update set titel = excluded.titel;

    insert into concurrentie.video_metingen (video_id, dag, weergaven)
    select v->>'id', v_dag, (v->>'weergaven')::bigint
    from jsonb_array_elements(coalesce(p_data->'videos','[]')) v where v->>'weergaven' is not null
    on conflict (video_id, dag) do update set weergaven = excluded.weergaven;

    insert into concurrentie.nieuws (url, merk, titel, bron, dag)
    select distinct on (n->>'url') n->>'url', n->>'merk', n->>'titel', n->>'bron', (n->>'dag')::date
    from jsonb_array_elements(coalesce(p_data->'nieuws','[]')) n
    on conflict (url) do nothing;

    if p_data ? 'bronnen' then
      insert into concurrentie.runs (dag, bronnen) values (v_dag, p_data->'bronnen')
      on conflict (dag) do update set bronnen = excluded.bronnen, bijgewerkt_op = now() returning id into v_id;
    end if;
    return jsonb_build_object('ok', true, 'run', v_id);

  elsif p_soort = 'analyse' then
    insert into concurrentie.analyses (dag, titel, samenvatting, resultaat)
    values (v_dag, p_data->>'titel', p_data->>'samenvatting', p_data - 'campagnes')
    returning id into v_id;

    insert into concurrentie.campagnes (id, merk, naam, soort, start, start_zekerheid, eind, eind_zekerheid, korting, boodschap, kanalen, bewijs, eerste_analyse, laatste_analyse)
    select c->>'id', c->>'merk', c->>'naam', c->>'soort', (c->>'start')::date, c->>'start_zekerheid', (c->>'eind')::date, c->>'eind_zekerheid',
           c->>'korting', c->>'boodschap', array(select jsonb_array_elements_text(coalesce(c->'kanalen','[]'))), coalesce(c->'bewijs','[]'), v_id, v_id
    from jsonb_array_elements(coalesce(p_data->'campagnes','[]')) c
    on conflict (id) do update set naam = excluded.naam, soort = excluded.soort, start = excluded.start, start_zekerheid = excluded.start_zekerheid,
      eind = excluded.eind, eind_zekerheid = excluded.eind_zekerheid, korting = excluded.korting, boodschap = excluded.boodschap,
      kanalen = excluded.kanalen, bewijs = excluded.bewijs, laatste_analyse = excluded.laatste_analyse;
    return jsonb_build_object('ok', true, 'analyse', v_id);
  end if;
  raise exception 'onbekende soort: %', p_soort;
end $fn$;

-- Alles wat het dashboard en de skill nodig hebben, in één keer.
create or replace function concurrentie.overzicht(p_analyse bigint default null)
returns jsonb language sql stable set search_path = '' as $fn$
with laatste as (select max(dag) dag from concurrentie.runs),
a as (select * from concurrentie.analyses where id = coalesce(p_analyse, (select max(id) from concurrentie.analyses)))
select jsonb_build_object(
  'meetdag', (select dag from laatste),
  'eerste_meetdag', (select min(dag) from concurrentie.runs),
  'bronnen', (select bronnen from concurrentie.runs r, laatste l where r.dag = l.dag),
  'merken', (select jsonb_agg(jsonb_build_object('id', id, 'naam', naam, 'is_eigen', is_eigen) order by volgorde) from concurrentie.merken),
  'analyse', (select resultaat || jsonb_build_object('id', id, 'dag', dag, 'gemaakt_op', gemaakt_op) from a),
  'analyses', (select jsonb_agg(jsonb_build_object('id', id, 'dag', dag, 'titel', titel) order by id desc) from concurrentie.analyses),
  'campagnes', (select coalesce(jsonb_agg(to_jsonb(c) order by c.start desc nulls last), '[]') from concurrentie.campagnes c),
  'advertenties', (select coalesce(jsonb_agg(to_jsonb(x) order by x.start desc nulls last), '[]') from (
      select platform, ad_id, merk, titel, tekst, url, beeld, start, eind, vertoningen, eerst_gezien, laatst_gezien,
             (laatst_gezien = (select dag from laatste) and coalesce(eind, laatst_gezien) >= (select dag from laatste) - 3) actief
      from concurrentie.advertenties) x),
  'paginas', (select coalesce(jsonb_agg(to_jsonb(p) order by p.dag desc, p.url), '[]') from (
      select * from (
        select merk, url, eerst_gezien dag, 'nieuw' wat from concurrentie.paginas where not nulmeting and eerst_gezien > (select dag from laatste) - 60
        union all select merk, url, verdwenen_op, 'verdwenen' from concurrentie.paginas where verdwenen_op > (select dag from laatste) - 60
        union all select merk, url, gewijzigd, 'gewijzigd' from concurrentie.paginas
          where gewijzigd > (select dag from laatste) - 60 and verdwenen_op is null
            and merk in (select merk from concurrentie.paginas group by merk having count(gewijzigd) > count(*) * 0.8 and count(distinct gewijzigd) > 5)
            and url ~* '(actie|aanbied|deal|sale|promoti|korting|voordeel|black-?friday|kerst|nieuw|blog|verhalen|inspiratie|campagne)' and url !~* '/(winkels|klantenservice)/'
      ) q order by dag desc limit 400) p),
  'aantal_paginas', (select jsonb_object_agg(merk, n) from (select merk, count(*) n from concurrentie.paginas where verdwenen_op is null group by merk) q),
  'prijswijzigingen', (select coalesce(jsonb_agg(to_jsonb(q) order by q.dag desc), '[]') from (
      select merk, product, dag, prijs, vorige, url from (
        select merk, product, dag, prijs, url, lag(prijs) over (partition by merk, product order by dag) vorige from concurrentie.prijzen) z
      where vorige is not null and vorige <> prijs and dag > (select dag from laatste) - 90) q),
  'prijzen', (select coalesce(jsonb_agg(to_jsonb(q) order by q.merk, q.prijs), '[]') from (
      select merk, product, prijs, url, was, geldig_tot from concurrentie.prijzen where dag = (select dag from laatste)) q),
  'videos', (select coalesce(jsonb_agg(to_jsonb(q) order by q.gepubliceerd desc), '[]') from (
      select v.*, (select weergaven from concurrentie.video_metingen m where m.video_id = v.id order by dag desc limit 1) weergaven,
        (select weergaven from concurrentie.video_metingen m where m.video_id = v.id and m.dag <= (select dag from laatste) - 7 order by dag desc limit 1) weergaven_week_terug
      from concurrentie.videos v where v.gepubliceerd > (select dag from laatste) - 730) q),
  'nieuws', (select coalesce(jsonb_agg(to_jsonb(q) order by q.dag desc), '[]') from (
      select * from concurrentie.nieuws where dag > (select dag from laatste) - 365 order by dag desc limit 150) q)
)
$fn$;
revoke all on function concurrentie.overzicht(bigint) from public, anon, authenticated;

-- Lezen voor het dashboard: alleen met een geldige toegangscode.
create or replace function public.concurrentie_lees(p_code text, p_analyse bigint default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $fn$
begin
  if not exists (select 1 from concurrentie.toegang where code_sha256 = encode(extensions.digest(coalesce(p_code,''), 'sha256'), 'hex')) then
    raise exception 'ongeldige toegangscode' using errcode = '28000';
  end if;
  return concurrentie.overzicht(p_analyse);
end $fn$;

-- Lezen voor de skill: overzicht plus de teksten van actiepagina's (nieuwste en vorige versie).
create or replace function public.concurrentie_werkset()
returns jsonb language sql stable security definer set search_path = '' as $fn$
  select concurrentie.overzicht() || jsonb_build_object('teksten', (
    select coalesce(jsonb_agg(jsonb_build_object('merk', merk, 'url', url, 'titel', titel, 'gezien_op', gezien_op, 'tekst', tekst, 'vorige', vorige)), '[]')
    from (select v.*, lag(tekst) over (partition by merk, url order by id) vorige,
                 row_number() over (partition by merk, url order by id desc) rn from concurrentie.pagina_versies v) q
    where rn = 1))
$fn$;

revoke all on function public.concurrentie_opslaan(text, jsonb) from public, anon, authenticated;
revoke all on function public.concurrentie_werkset() from public, anon, authenticated;
revoke all on function public.concurrentie_lees(text, bigint) from public;
grant execute on function public.concurrentie_opslaan(text, jsonb) to service_role;
grant execute on function public.concurrentie_werkset() to service_role;
grant execute on function public.concurrentie_lees(text, bigint) to anon, authenticated, service_role;
