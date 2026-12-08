# Browser push deployment

## Generate a key pair

From `backend`, run this once on a trusted local machine:

```powershell
python scripts/generate_vapid_keys.py
```

The script uses `py-vapid` to generate a P-256 key pair, prints a URL-safe
unpadded public key and a PKCS#8 PEM private key encoded with `\n`, and refuses
to generate replacements when real keys are already present in the environment
or `backend/.env`. Store the output securely. Never commit it, paste the private
key into a browser/Vite setting, or regenerate keys as part of application
startup. The public/private pair must remain the same for subscriptions to
remain valid.

## Render configuration

Set these on the **backend web service** in Render:

```text
VAPID_PUBLIC_KEY=<generated unpadded public key>
VAPID_PRIVATE_KEY=<generated PEM value; literal \n separators are accepted>
VAPID_SUBJECT=mailto:admin@example.com
```

Set `VITE_API_BASE_URL=https://<your-backend-service>.onrender.com` on the
frontend build service, then rebuild/redeploy the frontend. Do not define
`VAPID_PRIVATE_KEY` in the frontend or any `VITE_*` setting.

Keep the existing PostgreSQL `DATABASE_URL` and include the deployed frontend
origin in backend `CORS_ORIGINS`. Web Push requires HTTPS, which Render and
localhost provide. `GET /notifications/push/status` reports readiness to signed
in users; `GET /notifications/push/diagnostics` reports missing/invalid setting
names to administrators only and never returns secrets.

## Run reminder and push processing

Deploy a Render **Background Worker** using the same repository, backend
dependencies, and PostgreSQL `DATABASE_URL` as the API:

```text
Root directory: backend
Build command: pip install -r requirements.txt
Start command: python -m app.reminder_worker
```

The worker processes durable reminder, email, and push-delivery rows. It can be
restarted safely; PostgreSQL row locks and delivery uniqueness prevent workers
from processing the same pending delivery concurrently. Keep `REMINDER_POLL_SECONDS`
at its default unless there is a specific polling requirement.

## Local checks

Configure the three VAPID values in `backend/.env` (the private PEM can use
literal `\n` sequences), then run:

```powershell
cd backend
python -m pytest -q
python -m uvicorn app.main:app --reload
```

In another terminal:

```powershell
cd backend
python -m app.reminder_worker
```

Run the frontend over `http://localhost` or HTTPS, sign in, and enable Browser /
desktop push under Settings. Permission is requested only after enabling the
setting. Click **Send test notification** to verify that requests reach the
push provider for the current account's subscribed browser devices. A provider
acceptance is not confirmation that the browser or operating system displayed
the notification; this application does not currently collect display
acknowledgements. A real device test requires permission, a live push endpoint,
the running worker, and valid production VAPID configuration.

## Operational behavior

- Each authenticated browser subscription is saved against its user. Repeated
  registration of the same endpoint updates the existing row.
- Notification preferences gate normal push deliveries. The explicit test
  endpoint sends only to that user's active subscriptions.
- Expired endpoints (HTTP 404/410) are deactivated. Permanent client errors
  fail the delivery; transient/network errors are retried with bounded
  backoff. The API reports notification creation, attempts, provider
  acceptance, failures, and queued retries separately.
- The private key is validated as unencrypted P-256 PEM and checked against the
  configured public key before it is used. It is converted to a `py-vapid`
  signer object because `pywebpush` does not accept PEM contents as its
  `vapid_private_key` string argument.
