import type { APIRoute } from 'astro';
import { getEnv, randomToken, setSessionCookie, sessionExpiryISO } from '../../../lib/server/auth';

export const prerender = false;

// GitHub redirects back here with ?code&state. Verify state, exchange the code
// for an access token, fetch the user, upsert into D1, mint a session, redirect.
export const GET: APIRoute = async (context) => {
  const env = getEnv(context);
  const url = new URL(context.request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expected = context.cookies.get('oauth_state')?.value;
  context.cookies.delete('oauth_state', { path: '/' });

  if (!code || !state || !expected || state !== expected) {
    return new Response('Invalid OAuth state.', { status: 400 });
  }
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    return new Response('GitHub OAuth not configured.', { status: 503 });
  }

  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      'user-agent': 'labindex',
    },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${url.origin}/api/auth/callback`,
    }),
  });
  let tokenJson: any = null;
  try {
    tokenJson = await tokenRes.json();
  } catch {
    // Upstream returned non-JSON (e.g. HTML error page).
  }
  const accessToken = tokenJson?.access_token;
  if (!tokenRes.ok || !accessToken) {
    const errCode =
      typeof tokenJson?.error === 'string' ? tokenJson.error : `http_${tokenRes.status}`;
    console.error('[auth/callback] token exchange failed:', {
      status: tokenRes.status,
      error: tokenJson?.error ?? null,
      error_description: tokenJson?.error_description ?? null,
    });
    // Use 500 instead of 502: Cloudflare's custom-domain proxy intercepts 502
    // responses from Pages Functions and replaces them with a generic 502 page.
    return new Response(`OAuth token exchange failed (${errCode}).`, { status: 500 });
  }

  const ghRes = await fetch('https://api.github.com/user', {
    headers: {
      authorization: `Bearer ${accessToken}`,
      'user-agent': 'labindex',
      accept: 'application/vnd.github+json',
    },
  });
  let gh: any = null;
  try {
    gh = await ghRes.json();
  } catch {
    // Upstream returned non-JSON.
  }
  if (!ghRes.ok || !gh?.id) {
    console.error('[auth/callback] GitHub profile fetch failed:', {
      status: ghRes.status,
      message: gh?.message ?? null,
    });
    return new Response(`Failed to load GitHub profile (http_${ghRes.status}).`, { status: 500 });
  }

  const row = await env.DB.prepare(
    `INSERT INTO users (gh_id, login, name, avatar_url)
       VALUES (?, ?, ?, ?)
     ON CONFLICT(gh_id) DO UPDATE SET
       login = excluded.login, name = excluded.name,
       avatar_url = excluded.avatar_url, last_seen_at = datetime('now')
     RETURNING id`,
  )
    .bind(gh.id, gh.login, gh.name ?? null, gh.avatar_url ?? null)
    .first();
  if (!row?.id) {
    console.error('[auth/callback] D1 user upsert returned no row');
    return new Response('Failed to create user session.', { status: 500 });
  }

  const token = randomToken(32);
  await env.DB.prepare(`INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)`)
    .bind(token, row.id, sessionExpiryISO())
    .run();

  setSessionCookie(context, token);
  return context.redirect('/account', 302);
};
