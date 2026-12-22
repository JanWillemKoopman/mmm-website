#!/usr/bin/env bash
# Start een lokale teststapel. Gebruik: [WI_PORT_BASE=5544] STACK_DIR=/pad POSTGREST=/pad/postgrest tests/stack/start.sh
set -euo pipefail
: "${STACK_DIR:?}" "${POSTGREST:?}"; HERE="$(cd "$(dirname "$0")" && pwd)"; BIN="$(ls -d /usr/lib/postgresql/*/bin | tail -1)"
B="${WI_PORT_BASE:-5543}"; export PG_PORT=${B}2 REST_PORT=${B}0 PORT=${B}1
as_pg() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }
mkdir -p "$STACK_DIR/files"
if [ ! -d "$STACK_DIR/pg" ]; then
  [ "$(id -u)" = 0 ] && chown postgres "$STACK_DIR"
  as_pg "$BIN/initdb" -D "$STACK_DIR/pg" -A trust -U postgres >/dev/null
  as_pg "$BIN/pg_ctl" -D "$STACK_DIR/pg" -o "-p $PG_PORT -k $STACK_DIR -c listen_addresses=127.0.0.1" -l "$STACK_DIR/pg.log" -w start >/dev/null
  P=(psql -q -v ON_ERROR_STOP=1 -h "$STACK_DIR" -p $PG_PORT -U postgres); "${P[@]}" -c 'create database wi'
  "${P[@]}" -d wi -f "$HERE/bootstrap.sql"; for f in "$HERE"/../../supabase/migrations/*.sql; do "${P[@]}" -d wi -f "$f"; done
  node -e 'const c=require("crypto"),fs=require("fs"),r=()=>c.randomBytes(32).toString("hex"),d=process.env.STACK_DIR,s=r(),t="wi_collector_"+r(),a="wi_analyst_"+r(),p=r().slice(0,20),h=x=>c.createHash("sha256").update(x).digest("hex");
    fs.writeFileSync(d+"/stack.env",`JWT_SECRET=${s}\nANON_KEY=sb_publishable_lokaal_${r().slice(0,12)}\nSUPABASE_URL=http://127.0.0.1:${process.env.PORT}\nWI_COLLECTOR_TOKEN=${t}\nWI_ANALYST_TOKEN=${a}\nE2E_PASSWORD=${p}\n`);
    fs.writeFileSync(d+"/seed.sql",`insert into wi_access_tokens(name,role,token_hash) values (${"\x27lokaal\x27,\x27collector\x27"},\x27${h(t)}\x27),(\x27lokaal\x27,\x27analyst\x27,\x27${h(a)}\x27);
      with u as (insert into auth.users(email,password) values (\x27beheer@example.test\x27,\x27${h(p)}\x27),(\x27lezer@example.test\x27,\x27${h(p)}\x27),(\x27buiten@example.test\x27,\x27${h(p)}\x27) returning id,email) insert into wi_profiles(user_id,full_name,role) select id,\x27Testaccount\x27,case when email like \x27beheer%\x27 then \x27admin\x27 else \x27viewer\x27 end from u where email not like \x27buiten%\x27;`)'
  "${P[@]}" -d wi -f "$STACK_DIR/seed.sql"; rm "$STACK_DIR/seed.sql"
else as_pg "$BIN/pg_ctl" -D "$STACK_DIR/pg" status >/dev/null || as_pg "$BIN/pg_ctl" -D "$STACK_DIR/pg" -o "-p $PG_PORT -k $STACK_DIR -c listen_addresses=127.0.0.1" -l "$STACK_DIR/pg.log" -w start >/dev/null; fi
set -a; . "$STACK_DIR/stack.env"; set +a
grep -q PUBLISHABLE "$STACK_DIR/stack.env" || echo "SUPABASE_PUBLISHABLE_KEY=$ANON_KEY" >> "$STACK_DIR/stack.env"
PGRST_DB_URI="postgres://authenticator:lokaal@127.0.0.1:$PG_PORT/wi" PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET="$JWT_SECRET" PGRST_JWT_AUD= PGRST_SERVER_PORT=$REST_PORT PGRST_SERVER_HOST=127.0.0.1 PGRST_DB_MAX_ROWS=1000 "$POSTGREST" > "$STACK_DIR/rest.log" 2>&1 & echo $! > "$STACK_DIR/rest.pid"
node "$HERE/gateway.mjs" > "$STACK_DIR/gateway.log" 2>&1 & echo $! > "$STACK_DIR/gateway.pid"
for _ in $(seq 40); do curl -sf -o /dev/null "http://127.0.0.1:$PORT/rest/v1/" && exit 0; sleep 0.25; done; echo "stapel start niet"; tail "$STACK_DIR"/*.log; exit 1
