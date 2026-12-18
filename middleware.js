// Server-side gate. Runs before any file is served, so locked content is never sent.
// WHO is this site's person ('' = public splash page: only bot-blocking + noindex).
import { next } from '@vercel/functions';

const WHO = 'viridian';
const SPLASH = 'https://xmas.chefmyklove.com/';
// Known AI/data crawlers. Advisory only (UAs can be faked) - the cookie check below is the real lock.
const BOTS = /GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|Claude-Web|Claude-User|anthropic-ai|CCBot|Google-Extended|PerplexityBot|Bytespider|Amazonbot|Applebot-Extended|cohere-ai|Diffbot|FacebookBot|meta-externalagent|omgili|ImagesiftBot|YouBot|Timpibot|AI2Bot/i;

export const config = { matcher: '/((?!robots\\.txt$).*)' };

async function valid(request) {
  try {
    const m = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)fam_${WHO}=([^;]+)`));
    if (!m) return false;
    const [exp, sig] = m[1].split('.');
    if (!(Number(exp) > Date.now() / 1000)) return false;
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(process.env.FAM_SECRET),
      { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    return await crypto.subtle.verify('HMAC', key, Buffer.from(sig, 'base64url'), new TextEncoder().encode(`${WHO}.${exp}`));
  } catch {
    return false; // missing secret, bad cookie, anything odd: locked
  }
}

export default async function middleware(request) {
  if (BOTS.test(request.headers.get('user-agent') || '')) return new Response('Forbidden', { status: 403 });
  if (WHO && !(await valid(request))) return Response.redirect(`${SPLASH}?for=${WHO}`, 302);
  return next({ headers: { 'X-Robots-Tag': 'noindex, nofollow, noarchive, noimageai', 'Cache-Control': 'private, no-store' } });
}
