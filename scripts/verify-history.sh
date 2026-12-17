#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
project="qurlio-check-$(node -p 'crypto.randomUUID().slice(0,18)')"
export QURLIO_PORT=18080 INBOX_PORT=18081
export LOCAL_TEST_SIGNING_KEY="$(node -p 'crypto.randomBytes(32).toString("hex")')"
compose() { docker compose -p "$project" -f compose.yaml -f scripts/auth-test/compose.yaml "$@"; }
browser() { agent-browser --session "$project" "$@"; }
cleanup() {
  if [ "${started:-}" = yes ]; then browser close || true; fi
  compose down --volumes
}
compose config --quiet
docker info --format '{{.ServerVersion}}'
trap cleanup EXIT
compose up --build -d --wait
node scripts/check-compose.mjs
browser open "http://127.0.0.1:$QURLIO_PORT"
started=yes
browser fill 'input[name=url]' https://example.org/guest-seed
browser click 'form button.action'
browser wait --fn '!!document.querySelector("dialog[open]")'
browser wait --fn '!!document.querySelector("dialog a[download]") && !document.querySelector("#overview, input[name=alias], dialog section")'
browser press Escape
browser wait --fn '!!document.querySelector("article") && !document.querySelector("article button[title=ดูกราฟ], button[aria-label=เปรียบเทียบยอดเข้าชม]")'
browser click '#privacy-note button'
password="$(node -p '"Qr8!"+crypto.randomUUID()')"
browser fill 'input[name=name]' Tester
browser fill 'input[name=email]' history@qurlio.test
browser fill 'input[name=password]' "$password"
browser fill 'input[name=confirm]' "$password"
browser click 'dialog button[type=submit]'
browser wait --fn '!!document.querySelector("input[name=otp]")'
otp="$(node --input-type=module <<'JS'
const inbox='http://127.0.0.1:'+process.env.INBOX_PORT+'/api/v1/'
for (let n=0;n<50;n++) {
  const {messages}=await (await fetch(inbox+'messages')).json()
  const item=messages.find(m=>m.To[0].Address==='history@qurlio.test')
  if (item) {
    const {HTML}=await (await fetch(inbox+'message/'+item.ID)).json()
    const token=HTML.match(/>(\d{6})</)?.[1]
    if (token) {process.stdout.write(token);process.exit(0)}
  }
  await new Promise(resolve=>setTimeout(resolve,200))
}
throw Error('Mailpit delivery timeout')
JS
)"
browser fill 'input[name=otp]' "$otp"
browser click 'dialog button[type=submit]'
browser wait --fn '!!document.querySelector("#overview") && !document.querySelector("article")'
browser fill 'input[name=url]' https://example.org/member-seed
browser click 'form button.action'
browser wait --fn '!!document.querySelector("dialog[open]")'
compose exec -T db psql -U qurlio -d qurlio -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO urls(original_url,short_code,created_at,user_id)
SELECT 'https://domain'||n||'.example.org/'||repeat('a',500),
       'code'||lpad(n::text,4,'0'), now()-n*interval '1 minute',
       (SELECT user_id FROM urls WHERE original_url='https://example.org/member-seed')
FROM generate_series(1,1000) n;
INSERT INTO click_events(url_id)
SELECT id FROM urls CROSS JOIN generate_series(1,5) WHERE short_code='code0999';
SQL
browser open "http://127.0.0.1:$QURLIO_PORT"
started=yes
browser wait --fn 'document.querySelectorAll("article").length===10'
browser wait --fn 'document.querySelectorAll("article canvas").length===10 && !document.querySelector("[role=option] canvas")'
for width in 1440 768 375 320; do
  browser set viewport "$width" 900
  browser wait --fn "innerWidth===$width && document.documentElement.scrollWidth<=innerWidth"
  browser click 'input[role=combobox]'
  browser wait --fn 'document.querySelectorAll("[role=option]").length===26 && document.querySelectorAll("[role=option] canvas").length===25 && document.documentElement.scrollWidth<=innerWidth'
  browser press Escape
done
browser select 'select[name=pageSize]' 25
browser wait --fn 'document.querySelectorAll("article").length===25 && document.querySelectorAll("article canvas").length===25'
browser click 'button[aria-label=หน้าถัดไป]'
browser wait --fn 'document.querySelector("article a")?.href.endsWith("code0025")'
browser click 'button[aria-label="หน้า 3"]'
browser wait --fn 'document.querySelector("button[aria-current=page]")?.textContent==="3" && document.querySelector("article a")?.href.endsWith("code0050")'
browser select 'select[name=sort]' most
browser wait --fn 'document.querySelector("article a")?.href.endsWith("code0999")'
browser fill 'input[name=search]' code0999
browser wait --fn 'document.querySelectorAll("article").length===1'
browser click 'article button[title=แก้ไขชื่อเล่น]'
browser fill 'dialog input[name=alias]' Campaign
browser click 'dialog button.action'
browser wait --fn 'document.querySelector("article strong")?.textContent==="Campaign"'
browser click '#overview button[aria-pressed]:nth-child(2)'
browser click 'article button[title=ดูกราฟ]'
browser wait --fn 'document.querySelector("[role=combobox]").value==="Campaign" && document.querySelector("[aria-pressed=true]").textContent.includes("30") && document.querySelector("figcaption strong")?.textContent.includes("5 คลิก")'
browser wait --fn 'Math.abs(document.querySelector("#overview").getBoundingClientRect().top - parseFloat(getComputedStyle(document.querySelector("#overview")).scrollMarginTop)) < 2'
browser find role button click --name ดูทุกลิงก์
browser wait --fn 'document.querySelector("[role=combobox]").value==="ทุกลิงก์"'
browser set viewport 1440 900
browser click '[role=combobox]'
browser fill '[role=combobox]' code0001
browser wait --fn 'document.querySelector("[role=option]")?.textContent.includes("code0001")'
browser press ArrowDown
browser press Enter
browser wait --fn 'document.querySelector("[role=combobox]").value==="domain1.example.org"'
browser click '#overview button[aria-pressed]:nth-child(3)'
browser wait --fn 'document.querySelector("figcaption")?.textContent.includes("90 วัน")'
browser click 'header summary'
browser find role button click --name ออกจากระบบ
browser wait --fn '!!document.querySelector("article") && !document.querySelector("#overview, input[name=alias]") && document.querySelector("article p")?.textContent.includes("guest-seed")'
browser errors
browser console
browser network requests --status 400-599
