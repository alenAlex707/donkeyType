# Setting up accounts

Sign-in is optional. Until the two settings in step 5 exist, the game hides it and works as before.

Paste client secrets only into the Supabase dashboard. Never put them, or the secret key from step 6, in this repository, in Vercel, or in a chat.

## 1. Create the project

1. Sign in at [supabase.com/dashboard](https://supabase.com/dashboard) and create a project on the Free plan. Pick a region near your players.
2. Open **SQL Editor**, paste in all of [schema.sql](schema.sql), and select **Run**.

## 2. Allow the game's addresses

Open **Authentication**, then **URL Configuration**.

- **Site URL:** `https://donkeytype-fawn.vercel.app/`
- **Redirect URLs:** add `https://donkeytype-fawn.vercel.app/` and `http://localhost:5173/**`

## 3. GitHub sign-in

1. In Supabase, open **Authentication**, **Sign In / Providers**, **GitHub**, and copy the **Callback URL**.
2. On GitHub, open [OAuth apps](https://github.com/settings/developers) and register a new application. The homepage is `https://donkeytype-fawn.vercel.app`, and the authorization callback is the URL you copied. Leave **Device Flow** off.
3. Generate a client secret. Paste the client ID and secret into the GitHub page in Supabase, turn it on, and save.

## 4. Google sign-in

1. In the [Google Auth Platform](https://console.cloud.google.com/auth/overview), create a project and set the audience to **External**.
2. Under **Branding**, use `https://donkeytype-fawn.vercel.app/privacy.html` as the privacy policy link.
3. Under **Data Access**, keep only `openid`, `userinfo.email`, and `userinfo.profile`. Anything more can need a Google review.
4. Under **Clients**, create a **Web application**. Add `https://donkeytype-fawn.vercel.app` and `http://localhost:5173` as JavaScript origins, and the callback URL from Supabase's Google page as the redirect URI.
5. Paste the client ID and secret into the Google page in Supabase, turn it on, and save.
6. Under **Audience**, publish the app. While it is in testing, only the test users you list can sign in.

## 5. Connect the game

In Supabase, open **Settings**, **API Keys**, and copy the key that starts with `sb_publishable_`. It is safe in a web page. Never use one that starts with `sb_secret_`.

To try it on your computer, create `.env.local` in the repository root and restart `npm run dev`:

```sh
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

To turn it on for the live site, add the same two settings in Vercel and redeploy.

## 6. Save multiplayer results

1. In **SQL Editor**, run all of [race_results.sql](race_results.sql).
2. In **Settings**, **API Keys**, create a new secret key just for the race server. It starts with `sb_secret_`. Having its own key means you can revoke it without affecting anything else.
3. In Render, open the race server's **Environment** page and add `SUPABASE_URL` and `SUPABASE_SECRET_KEY`.

This key can read and change the whole database. Paste it only into Render and, to try it on your computer, into `server/.env`:

```sh
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...
```

## Good to know

Supabase may pause a free project after a week with little activity. The game keeps working, but nobody can sign in until you restore the project from its dashboard.
