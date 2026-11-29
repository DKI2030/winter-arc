# 90 Days Winter Arc — Cloud-ready Growth Tracker

## Existing features retained
- Custom start date with automatic D1-D90 date calculation
- Five growth pillars, daily tasks, notes, weekly and 90-day analytics
- Task scope management, JSON backup/restore and CSV export

## New cloud account features
- Email/password sign up and login through Supabase Auth
- Forgot Password email flow and secure password update page
- Show/Hide password controls on login, signup and reset forms
- Per-account cloud state stored in Supabase PostgreSQL (JSONB)
- Row Level Security ensures users can access only their own state
- First-login migration from this browser's existing localStorage state
- Logout and multi-device access

## Setup required before use
1. Create a Supabase project at https://supabase.com/.
2. Open SQL Editor and run `SUPABASE_SETUP.sql`.
3. In Project Settings > API, copy the Project URL and Publishable key.
4. Paste both values into `js/cloud.js` (replace the YOUR_ placeholders).
5. In Supabase Authentication > URL Configuration, set your Site URL and add both your deployed website URL and its `reset-password.html` URL to Redirect URLs (for example, `https://your-domain.vercel.app/reset-password.html`).
6. Enable Email provider in Authentication settings. Confirm the email template/confirmation settings suit your launch.
7. Deploy the complete `winter-arc` folder contents to Vercel or another HTTPS static host. Serve through HTTPS; do not open the app as a `file://` page.

## Important migration note
The first account that logs in on a browser with existing localStorage data will upload that browser's saved state if the account has no cloud state yet. The local copy is retained as a backup. If different people previously used the same browser, export/backup and separate their data before account migration. A cloud record for an account takes priority over localStorage on later logins.

## Security
Only the Supabase Publishable key belongs in `js/cloud.js`. Never place a service_role/secret key in frontend files. Keep RLS enabled.

## Current storage design
To minimize changes to the existing analytics and UI code, the complete 90-day state object is stored in one JSONB row per authenticated user. This preserves the app's current data model. A normalized multi-table schema can be introduced later if needed.
