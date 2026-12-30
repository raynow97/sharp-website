# Sharp accounts and payments: setup

The app is at `/app/`. If `app/config.js` has no Supabase URL, the app runs in local mode. In local mode there are no accounts, and every book is open. Data stays on the device.

## 1. Supabase (free plan)

1. Create a project named `sharp` on the free plan. Region: Mumbai (`ap-south-1`).
2. Open the SQL editor. Run `supabase/schema.sql`. (Done 2026-12-09 for project `qqmtwvjyvylodtyrsfmq`, together with the functions.) Then run each file in `supabase/migrations/`, oldest first.
3. Open **Authentication > Sign In / Providers > Email**. Turn on Email. Turn off "Confirm email" if it blocks the code flow.
4. Open **Authentication > Emails**. In both the **Confirm signup** and **Magic Link** templates, put the code in the body, for example: `Your Sharp code is {{ .Token }}`. New users get Confirm signup and returning users get Magic Link. The app asks for the code, not a link. Set `OTP_LEN` in app/config.js to match **Sign In / Providers > Email > Email OTP length** (now 8).
5. Open **Authentication > URL Configuration**. Set Site URL to `https://www.getsharpapp.com/app/`.
6. Set up custom SMTP (**Authentication > Emails > SMTP**). The built-in mailer sends only a few emails an hour. Brevo's free plan sends 300 a day.
7. Copy the project URL and the anon (public) key into `app/config.js`.

Note: a free project pauses after 7 days with little use. `api/keepalive.mjs` reads the database four times a day to prevent this (schedule in `vercel.json`). Only a paid Supabase plan guarantees no pause. To restore a paused project, open the dashboard.

## 2. Server functions

Install the Supabase CLI, then run from the repo root:

```
supabase link --project-ref <ref>
supabase functions deploy pay
supabase functions deploy delete-account
supabase secrets set RAZORPAY_KEY_ID=rzp_live_xxx RAZORPAY_KEY_SECRET=xxx PRICE_PAISE=99900
```

Never put the Razorpay key secret or the service role key in `app/config.js`. That file is public.

## 3. Razorpay

1. In the Razorpay dashboard, set payment capture to automatic.
2. Put the public key id (`rzp_live_...`) in `app/config.js` as `RAZORPAY_KEY_ID`.
3. Test once with test keys (`rzp_test_...`) before you go live.

## 4. Free and paid

`FREE` in `app/config.js` sets what a free account can open. The server is the only writer of `profiles.plan`. Users cannot set it themselves.

`HOMEPAGE_LIMIT` sets what the homepage opens with no account. `true`: only the books in `FREE`. `false`: every chapter. A chapter link that a teacher shares always opens.

These limits run in the browser, and the chapter files are public. They stop normal use, not a person who can read code.

## 5. Institute codes

The paid plan is Sharp Pro: one year from one payment (₹999, MRP ₹1,499) or one institute code. It does not renew by itself. Institute seats are about ₹600 each, and the institute sets its own price.

One code opens Pro for a fixed number of students. Each student gets one year from the day they use the code. Always set a last day, so that old codes stop working. Use the SQL editor:

```sql
select create_licence('ABC Classes', 100, '2027-06-30');   -- returns the code; the date is the last day to use it
update licences set seats = 150 where code = 'ABCD-EFGH-JK';
select * from licence_usage();                             -- seats used by each institute
select revoke_licence('ABCD-EFGH-JK');                     -- takes the unused time back
select refund_payment('order_xxx');                        -- after you refund a payment in Razorpay
```

Send the institute this link: `https://www.getsharpapp.com/app/#join/ABCD-EFGH-JK`. The student opens it, signs in and presses **Use code**.

Codes work on the website only. Apple does not allow codes that open content inside an app. After a student uses the code on the web, the phone app opens every book for the same email.

## 6. Mobile apps

The iOS and Android apps show no buy button and no link to buy. Google allows this. Apple allows a plan bought on the web to open in the app only if Apple agrees that Sharp is a reader app, or if the app sells the plan too. Do not sell Pro to single users before that. See mobile/STORE.md.

## 7. Blocked email services

New accounts cannot use a throwaway email service. The database does the check, so it covers the website and both phone apps. Accounts that exist already still sign in.

The list is `supabase/blocked-domains.txt`. It comes from the public domain list [disposable-email-domains](https://github.com/disposable-email-domains/disposable-email-domains), plus the domains blocked in Echo and a few test domains. To load it, or to load a newer copy after a merge, run this in the SQL editor:

```sql
create extension if not exists http with schema extensions;
insert into blocked_email_domains (domain)
select unnest(string_to_array(trim(e'\n' from content), e'\n'))
from extensions.http_get('https://raw.githubusercontent.com/raynow97/sharp-website/main/supabase/blocked-domains.txt')
where status = 200
on conflict do nothing;
```

To change one domain:

```sql
insert into blocked_email_domains (domain, note) values ('example-spam.com', 'fake sign-ups');
delete from blocked_email_domains where domain = 'example-spam.com';
```

To turn the block off, empty the list: `delete from blocked_email_domains;`.
