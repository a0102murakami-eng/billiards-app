import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function validateUrl(value, { allowLocalHttp = false } = {}) {
  let url;
  try { url = new URL(value); } catch { throw new Error('APP_URL must be a valid HTTPS public URL.'); }
  const localHttp = allowLocalHttp && url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !localHttp) || url.username || url.password || url.search || url.hash) {
    throw new Error('APP_URL must use HTTPS without credentials, query parameters or fragments.');
  }
  return url;
}

export async function checkUrl(value, {
  attempts = 5,
  delayMs = 5000,
  timeoutMs = 10000,
  allowLocalHttp = false,
  fetchImpl = globalThis.fetch,
  sleep = (ms) => new Promise((done) => setTimeout(done, ms)),
  log = console.log,
  validateResponse,
} = {}) {
  const url = validateUrl(value, { allowLocalHttp });
  for (let attempt = 1; attempt <= attempts; attempt++) {
    let response;
    let reason;
    try {
      response = await fetchImpl(url, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
      if (response.status === 200) {
        if (validateResponse) await validateResponse(response);
        log(`Public URL check succeeded: HTTP 200 (attempt ${attempt}/${attempts}).`);
        return;
      }
      reason = `HTTP ${response.status}`;
    } catch {
      // Do not log exception text: it may contain a URL, credentials or response data.
      reason = 'network, timeout or response validation error';
    } finally {
      try { await response?.body?.cancel(); } catch { /* The body may already be consumed. */ }
    }
    log(`Public URL check attempt ${attempt}/${attempts} failed: ${reason}.`);
    if (attempt < attempts) await sleep(delayMs);
  }
  throw new Error(`Public URL check failed after ${attempts} attempts.`);
}

async function main() {
  const url = validateUrl(process.env.APP_URL);
  if (process.argv.includes('--validate-only')) {
    console.log('Public URL configuration is valid.');
    return;
  }
  const options = {};
  if (process.argv.includes('--health')) {
    url.pathname = '/health';
    const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8'));
    const expectedApp = config.env?.[process.env.DEPLOY_ENVIRONMENT]?.vars?.APP_NAME ?? config.vars?.APP_NAME;
    if (!expectedApp) throw new Error('Missing expected app name for health check.');
    options.validateResponse = async (response) => {
      const result = await response.json();
      if (result.status !== 'ok' || result.app !== expectedApp) throw new Error('Unexpected health response.');
    };
  }
  await checkUrl(url, options);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(() => {
    console.error('::error::Public URL verification failed. Check APP_URL and application availability.');
    process.exitCode = 1;
  });
}
