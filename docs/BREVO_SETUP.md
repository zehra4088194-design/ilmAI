# Resend email + Brevo WhatsApp setup

The main Study app uses **Resend** for transactional email, including account-deletion
confirmation codes, application notifications and admin email. Brevo is the separate
optional provider for school/college WhatsApp notifications. Supabase Auth's own signup,
password recovery, and authentication emails have a separate SMTP configuration (see
[Supabase Auth email setup](SUPABASE_AUTH_EMAIL_SETUP.md)).

## 1. Application email (required for account deletion)

1. In [Resend Domains](https://resend.com/domains), add the sending domain you control
   (for example `ilmai.study`), add the DNS records Resend gives you, and wait for
   sending status to show Verified.
2. In [Resend API Keys](https://resend.com/api-keys), create a **Sending access** key,
   preferably scoped to that domain. Keep the key private.
3. In Coolify's Study application, set these runtime environment variables on the
   web service (not `NEXT_PUBLIC_*` and not just build arguments):
   - `RESEND_API_KEY` = the Resend sending API key.
   - `EMAIL_FROM` = `ilm AI <noreply@ilmai.study>` if that exact domain is verified,
     otherwise use an address on the verified sending domain.
4. Redeploy the web service. Do not use Resend's testing sender for real students,
   because the testing domain sends only to the Resend account's own address.
5. For a failed account-deletion request, check Coolify web logs for
   `Account deletion email unavailable`. A `not_configured` reason means the
   runtime key or sender is blank; `network_failure` means the delivery request
   could not complete. A `provider_rejected` reason includes a sanitized HTTP
   status/code. Check the matching error at [Resend Logs](https://resend.com/logs)
   privately (request bodies can contain OTPs and recipient details), fixing a
   verified-sender/key problem or a delivery limit as applicable.
6. Verify request delivery using a dedicated disposable account that belongs to
   the operator and has a verified email. Request a code; check the inbox and
   provider delivery status. Do not confirm account deletion unless deliberately
   testing that disposable account.

Resend's [error reference](https://resend.com/docs/api-reference/errors) describes
provider status codes. The existing admin diagnostic may report HTTP 401 from the
domains list for a valid Sending access key; it cannot prove delivery. Do not grant
Full access just to make this read check pass (see
[permissions](https://resend.com/docs/dashboard/api-keys/permissions)). A successful
`POST /emails` returns a message ID, indicating acceptance, not inbox delivery.

`BREVO_API_KEY`, `SMTP_*`, and Supabase Auth settings do not replace the two
Resend runtime variables above. The deletion flow must verify the six-digit
code that was sent to the signed-in account's confirmed address.

## 2. WhatsApp (optional, needed for automated WhatsApp delivery)

WhatsApp's Business API requires Meta to approve both a sender number and every message template
before a business can message someone who hasn't messaged them first — this cannot be skipped or
worked around, it's a WhatsApp platform rule.

1. In Brevo, go to **WhatsApp > Senders** and connect a WhatsApp Business number (Meta review is
   usually a few days).
2. Go to **WhatsApp > Templates** and create one template per notification kind below. Each
   template's body should declare two variables, `{{1}}` and `{{2}}` — the app fills `{{1}}` with
   the message title and `{{2}}` with the message body. Example template body:
   > *{{1}}*
   > {{2}}
3. Submit each for Meta approval (usually same-day to a few days).
4. Once approved, set:
   - `BREVO_WHATSAPP_SENDER` — the connected number, digits only with country code (e.g. `923001234567`)
   - `BREVO_WHATSAPP_TEMPLATE_FEE_REMINDER` — that template's id
   - `BREVO_WHATSAPP_TEMPLATE_ABSENCE_ALERT`
   - `BREVO_WHATSAPP_TEMPLATE_WEEKLY_REPORT`
   - `BREVO_WHATSAPP_TEMPLATE_LEAVE_UPDATE`

Until these are set, WhatsApp is simply skipped — the same reminders still go out over in-app,
push, and email, so nothing breaks by leaving WhatsApp unconfigured.

## 3. What now runs automatically

Both `/api/cron/school-notifications` and `/api/cron/college-notifications` run twice a day
(`.github/workflows/free-cron.yml`, needs `APP_URL` + `CRON_SECRET` repo secrets) and queue, per
guardian who has `receives_alerts = true`:

| Category            | When                                             | Channels                          |
|----------------------|---------------------------------------------------|------------------------------------|
| `fee_reminder`       | invoice due within 3 days, or overdue (monthly repeat) | in_app, push, whatsapp*            |
| `attendance_alert`   | student marked absent today                        | in_app, push, whatsapp* (+ instant in_app/push the moment attendance is saved) |
| `weekly_report`      | every Monday — attendance % + fee pending for the last 7 days | in_app, push, whatsapp*, email |
| `leave_update`       | a leave request is approved/declined, once per request | in_app, push, whatsapp*, email |

\* whatsapp only sends once `BREVO_WHATSAPP_SENDER` + that category's template id are set.

Every row is deduped (`organization_id, channel, dedupe_key`), so re-running the cron never
double-sends. Failed sends retry up to 3 times with backoff; a delivery stuck in `processing` for
>15 minutes (e.g. the function was killed mid-send) is recovered as `failed` on the next run.
