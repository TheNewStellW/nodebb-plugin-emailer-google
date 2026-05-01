# nodebb-plugin-emailer-google

NodeBB emailer that delivers transactional mail through Gmail or Google Workspace. Two authentication modes:

- **OAuth web flow** — one-click "Connect with Google" inside the ACP. Works for personal Gmail and Workspace user accounts.
- **Service account** — Workspace domain-wide delegation. Impersonate any user in the org without per-user refresh tokens.

## Requirements

- NodeBB **4.x**
- Node.js **18+**
- A Google account (personal Gmail or Workspace)

## Install

```sh
cd /path/to/nodebb
npm install nodebb-plugin-emailer-google
./nodebb activate nodebb-plugin-emailer-google
./nodebb build && ./nodebb restart
```

Open **ACP → Plugins → Emailer (Google)** to configure.

## OAuth quick start (~3 minutes)

1. **Create an OAuth client** in [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials):
   - Application type: **Web application**
   - Authorized redirect URI: paste the URI shown at the top of the plugin's ACP page (it looks like `https://forum.example.com/admin/plugins/emailer-google/oauth/callback`)
2. Copy the **Client ID** and **Client Secret** into the plugin's ACP page and click **Save**.
3. Click **Connect with Google**. You'll be redirected to Google's consent screen; approve the requested scope (`Send email on your behalf`).
4. Google redirects you back to the plugin page with a green "Connected as …" badge. The refresh token is now stored.
5. Click **Send test email** to verify delivery end-to-end.

The first time you connect, Google issues a refresh token that the plugin uses to mint short-lived access tokens automatically. Tokens are refreshed transparently on each send — no manual rotation.

> **Note:** if you previously consented to the same client, Google may not return a new refresh token. The plugin requests `prompt=consent` on every connect to avoid this, but if you see a "no refresh token" error, revoke prior consent at [myaccount.google.com/permissions](https://myaccount.google.com/permissions) and retry.

## Workspace service-account setup

Use this when you want to send mail as any user in your Workspace domain without storing per-user refresh tokens.

1. In Google Cloud Console, **create a service account** and generate a JSON key.
2. In Workspace admin → **Security → API controls → Domain-wide delegation**, add the service account's client ID and grant the scope `https://mail.google.com/`.
3. In the plugin ACP page, switch the auth mode to **Service account (Workspace)**.
4. Paste the JSON (or upload the file) into the **Service-account JSON** field.
5. Set **Impersonation email** to the Workspace user the plugin should send as.
6. Save. The status badge turns green; click **Send test email** to verify.

## Security note

NodeBB has no field-level encryption for plugin settings. The Client Secret, refresh token, and service-account JSON are stored as-is in your NodeBB database. Treat database backups as sensitive material; restrict admin access; rotate credentials if you suspect exposure.

## Troubleshooting

| Error | Cause | Fix |
|---|---|---|
| `invalid_grant` on send | Refresh token expired or revoked. Common after 6 months of inactivity for unverified OAuth apps, or after Google account password change. | Click **Disconnect** then **Connect with Google** again to mint a new refresh token. |
| `unauthorized_client` (service account) | Domain-wide delegation not granted, or wrong scope. | In Workspace admin, confirm the service account's client ID is listed under DWD with scope `https://mail.google.com/`. |
| `Daily Sending Quota Exceeded` | Personal Gmail caps at 500 recipients/day; Workspace at 2,000. | Switch to a Workspace account, or use a dedicated transactional provider for high volume. |
| `EAUTH: Invalid login` | OAuth app is in "Testing" mode and the connected user isn't a listed test user. | In the OAuth consent screen settings, either add the user as a test user or publish the app. |
| Test email succeeds but real flows don't fire | NodeBB falls back to local sendmail if no `static:email.send` listeners are registered — confirm the plugin shows "Active" in ACP → Plugins. | Reactivate, rebuild, restart NodeBB. |

## Development

```sh
npm install
npm test          # node:test, no NodeBB needed — pure unit tests
npm run lint
```

Symlink into a NodeBB checkout for end-to-end testing:

```sh
ln -s $(pwd) /path/to/NodeBB/node_modules/nodebb-plugin-emailer-google
cd /path/to/NodeBB
./nodebb activate nodebb-plugin-emailer-google
./nodebb build && ./nodebb dev
```

## License

MIT — see [LICENSE](LICENSE).
