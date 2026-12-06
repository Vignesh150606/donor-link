import { handleApi } from './api';
import { googleJwks } from './auth';
import type { Env } from './env';

// The Worker runs only for /api/* (wrangler.jsonc: assets.run_worker_first). Everything else is static.
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    return handleApi(req, env, { now: () => new Date(), jwks: googleJwks });
  },
};
