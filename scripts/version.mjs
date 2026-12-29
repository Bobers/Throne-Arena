// Vercel runs this on every deployment and serves the result, so the page can show which version is live.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const versionFile = (env, now = new Date()) => `window.VERSION=${JSON.stringify({
  number: JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version,
  commit: (env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7) || 'local', where: env.VERCEL_ENV || 'local', built: now.toISOString() })};\n`;
if (process.argv[1] === fileURLToPath(import.meta.url)) fs.writeFileSync(path.join(root, 'public/version.js'), versionFile(process.env));
