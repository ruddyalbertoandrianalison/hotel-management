/** Protection provisoire de la recette distante G0. Aucun accès sans secret. */
import { timingSafeEqual } from 'node:crypto';

export function createGuardedWorker(runtime) {
  return {
    async fetch(request, env) {
      const deny = () => new Response('Not found', {status: 404, headers: {'Cache-Control': 'no-store'}});
      const secret = env.G0_GATE_SECRET;
      if (env.G0_ENABLE !== 'remote-validation' || typeof secret !== 'string' || !/^[a-f0-9]{96}$/.test(secret)) return deny();
      if (typeof env.BASE_URL !== 'string' || new URL(request.url).origin !== env.BASE_URL) return deny();
      const value = request.headers.get('Authorization') || '';
      const expected = `Bearer ${secret}`;
      if (value.length !== expected.length) return deny();
      const a = Buffer.from(value, 'utf8'), b = Buffer.from(expected, 'utf8');
      if (a.length !== b.length || !timingSafeEqual(a, b)) return deny();
      const headers = new Headers(request.headers);
      headers.delete('Authorization');
      const forwarded = new Request(request, {headers});
      // Le runtime original reste inchangé et n'est appelé qu'après le contrôle.
      const path = new URL(request.url).pathname;
      if (path.startsWith('/api/')) return runtime.fetch(forwarded, {...env, G0_ENABLE:'local-validation'});
      if (!['GET','HEAD'].includes(request.method) || !env.ASSETS) return deny();
      const asset = await env.ASSETS.fetch(forwarded);
      const safe = new Headers(asset.headers);
      safe.set('Cache-Control', 'private, no-store');
      return new Response(asset.body, {status:asset.status, statusText:asset.statusText, headers:safe});
    }
  };
}
