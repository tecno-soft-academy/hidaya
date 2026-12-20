/**
 * Route B — trigger only, for a Cloudflare Worker cron.
 *
 * It deliberately does NOT send the push itself. It calls the existing
 * GitHub Actions workflow, so the VAPID keys, the subscription and the
 * "already sent" claim stay in one place and this file holds no secret
 * except a fine-grained token that can only dispatch that one workflow.
 *
 * Deploy only if route B is chosen (nothing is deployed now):
 *   npm i -g wrangler
 *   wrangler secret put GH_TOKEN     # fine-grained PAT: Actions = write on tecno-soft-academy/hidaya
 *   wrangler deploy
 *
 * The cron is every 5 minutes on purpose: the sender already sleeps to the
 * exact prayer second, so the trigger only has to be roughly on time.
 * A 1-minute cron would triple the run count for no extra accuracy.
 */

const REPO = 'tecno-soft-academy/hidaya';
const WORKFLOW = 'adhan-push.yml';

export async function trigger(env, fetchImpl = fetch) {
  const url = `https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`;
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GH_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'hidaya-adhan-cron'
    },
    body: JSON.stringify({ ref: 'main', inputs: { mode: 'run' } })
  });
  return { status: res.status, ok: res.ok };
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      trigger(env)
        .then((r) => console.log('dispatch', r.status))
        .catch((e) => console.log('dispatch failed', e && e.message))
    );
  },
  async fetch(request, env) {
    const r = await trigger(env);
    return new Response(JSON.stringify(r), { headers: { 'content-type': 'application/json' } });
  }
};
