import type { APIRoute } from 'astro';
import { getEnv, randomToken, setSessionCookie, sessionExpiryISO } from '../../../lib/server/auth';
import {
  GITHUB_USER_AGENT,
  extractDiagnostics,
  fetchWithRetry,
  isRetryableStatus,
} from '../../../lib/server/github-oauth';

export const prerender = false;

function escapeHtml(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function errorHtmlResponse(opts: {
  title: string;
  message: string;
  detail?: string;
  status: number;
  retryAfterSeconds?: number | null;
}): Response {
  const headers: Record<string, string> = {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'private, no-store',
  };
  if (opts.retryAfterSeconds && opts.retryAfterSeconds > 0) {
    headers['retry-after'] = String(opts.retryAfterSeconds);
  }
  const detailHtml = opts.detail
    ? `<p class="detail"><code>${escapeHtml(opts.detail)}</code></p>`
    : '';
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(opts.title)} — Lab Index</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 0; padding: 2rem 1rem; color: #1f2328; background: #fff; }
    main { max-width: 520px; margin: 3rem auto; }
    h1 { font-size: 1.35rem; margin: 0 0 0.75rem; }
    p { line-height: 1.55; margin: 0 0 1rem; color: #444; }
    .detail { font-size: 0.85rem; color: #666; }
    .actions { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 1.25rem; }
    .btn { display: inline-block; padding: 0.55rem 1rem; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 0.95rem; }
    .btn-primary { background: #24292f; color: #fff; }
    .btn-secondary { border: 1px solid #d0d7de; color: #24292f; }
  </style>
</head>
<body>
  <main>
    <h1>${escapeHtml(opts.title)}</h1>
    <p>${escapeHtml(opts.message)}</p>
    ${detailHtml}
    <div class="actions">
      <a class="btn btn-primary" href="/api/auth/login">Try signing in again</a>
      <a class="btn btn-secondary" href="/">Back to Lab Index</a>
    </div>
  </main>
</body>
</html>`;
  return new Response(html, { status: opts.status, headers });
}

// GitHub redirects back here with ?code&state. Verify state, exchange the code
// for an access token, fetch the user, upsert into D1, mint a session, redirect.
export const GET: APIRoute = async (context) => {
  const env = getEnv(context);
  const url = new URL(context.request.url);
  const cfColo: string | null = (context.request as any).cf?.colo ?? null;
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expected = context.cookies.get('oauth_state')?.value;

  if (!code || !state || !expected || state !== expected) {
    context.cookies.delete('oauth_state', { path: '/' });
    return errorHtmlResponse({
      title: 'Sign-in link expired',
      message: 'Your OAuth login state was missing or expired. Start a fresh sign-in below.',
      detail: 'invalid_oauth_state',
      status: 400,
    });
  }
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    context.cookies.delete('oauth_state', { path: '/' });
    return new Response('GitHub OAuth not configured.', { status: 503 });
  }

  // RFC 6749 form-encoded POST with Accept: application/json and bounded retry
  // on transient upstream 429 / 5xx (shared Cloudflare edge egress IPs can be
  // briefly rate-limited by GitHub's edge before the code is consumed).
  const form = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    client_secret: env.GITHUB_CLIENT_SECRET,
    code,
    redirect_uri: `${url.origin}/api/auth/callback`,
  });

  const tokenExchange = await fetchWithRetry('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      accept: 'application/json',
      'user-agent': GITHUB_USER_AGENT,
    },
    body: form.toString(),
  });
  const tokenRes = tokenExchange.response;
  const tokenText = await tokenRes.text();
  let tokenJson: any = null;
  try {
    tokenJson = JSON.parse(tokenText);
  } catch {
    // Upstream returned non-JSON (e.g. HTML/text 429 rate-limit page).
  }

  const accessToken = tokenJson?.access_token;
  if (!tokenRes.ok || !accessToken) {
    const retryable = isRetryableStatus(tokenRes.status);
    // Only clear oauth_state on non-retryable outcomes; if GitHub edge throttled
    // before consuming the code, keeping the cookie allows a browser refresh OR
    // clicking "Try signing in again" (which mints a fresh state).
    if (!retryable) {
      context.cookies.delete('oauth_state', { path: '/' });
    }
    const errCode =
      typeof tokenJson?.error === 'string' ? tokenJson.error : `http_${tokenRes.status}`;
    const diag = extractDiagnostics(tokenRes, tokenJson ? '' : tokenText, cfColo);
    console.error('[auth/callback] token exchange failed:', {
      ...diag,
      attempts: tokenExchange.attempts,
      error: tokenJson?.error ?? null,
      error_description: tokenJson?.error_description ?? null,
    });

    // Never return 502: Cloudflare's custom-domain proxy intercepts 502
    // responses from Pages Functions and replaces them with a generic 502 page.
    if (tokenRes.status === 429) {
      const waitHint = tokenExchange.retryAfterSeconds
        ? ` Please wait about ${tokenExchange.retryAfterSeconds} seconds and try again.`
        : ' Please wait a few seconds and try again.';
      const reqIdNote = diag.githubRequestId ? ` · req ${diag.githubRequestId}` : '';
      return errorHtmlResponse({
        title: 'GitHub temporarily rate-limited sign-in',
        message: `GitHub returned HTTP 429 during the OAuth token exchange (typically caused by shared edge IP throttling). Your account is unaffected.${waitHint}`,
        detail: `${errCode} (attempts=${tokenExchange.attempts}${cfColo ? `, colo=${cfColo}` : ''}${reqIdNote})`,
        status: 503,
        retryAfterSeconds: tokenExchange.retryAfterSeconds,
      });
    }

    return errorHtmlResponse({
      title: 'Sign-in failed',
      message: 'GitHub did not complete the OAuth token exchange. Please try signing in again.',
      detail: errCode,
      status: retryable ? 503 : 500,
    });
  }

  context.cookies.delete('oauth_state', { path: '/' });

  const ghProfile = await fetchWithRetry('https://api.github.com/user', {
    headers: {
      authorization: `Bearer ${accessToken}`,
      'user-agent': GITHUB_USER_AGENT,
      accept: 'application/vnd.github+json',
    },
  });
  const ghRes = ghProfile.response;
  const ghText = await ghRes.text();
  let gh: any = null;
  try {
    gh = JSON.parse(ghText);
  } catch {
    // Upstream returned non-JSON.
  }
  if (!ghRes.ok || !gh?.id) {
    const diag = extractDiagnostics(ghRes, gh ? '' : ghText, cfColo);
    console.error('[auth/callback] GitHub profile fetch failed:', {
      ...diag,
      attempts: ghProfile.attempts,
      message: gh?.message ?? null,
    });
    return errorHtmlResponse({
      title: 'Could not load GitHub profile',
      message: 'GitHub sign-in succeeded, but loading your profile failed. Please try again.',
      detail: `http_${ghRes.status}`,
      status: isRetryableStatus(ghRes.status) ? 503 : 500,
      retryAfterSeconds: ghProfile.retryAfterSeconds,
    });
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
    return errorHtmlResponse({
      title: 'Could not create session',
      message: 'A database error prevented completing sign-in. Please try again.',
      detail: 'd1_upsert_empty',
      status: 500,
    });
  }

  const token = randomToken(32);
  await env.DB.prepare(`INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)`)
    .bind(token, row.id, sessionExpiryISO())
    .run();

  setSessionCookie(context, token);
  return context.redirect('/account', 302);
};
