HEAD
# live-pulse
# LIVE PULSE — Phase 2 Authentication

## Setup
1. Copy `.env.example` to a new file named `.env` in this folder.
2. Put your Supabase Project URL and **publishable** key in `.env`.
3. Never put a Supabase secret/service-role key in a browser app.
4. In PowerShell, run:
   `npm.cmd install`
   `npm.cmd run dev`

## Supabase Auth settings
- Enable Email provider.
- For local development, set Site URL to `http://localhost:5173`.
- Add `http://localhost:5173/**` to Redirect URLs.
- If email confirmation is enabled, users must confirm their email before logging in.

## What is connected
- Sign up with email/password, display name and username.
- Sign in with email/password.
- Session persistence and sign out.
- Reads the user's profile created by the database trigger.
- Submits new posts as `pending` for moderation.

Likes, comments, answers and reports are not yet connected in this phase.
 4d124a7 (Initial LIVE PULSE project upload)
