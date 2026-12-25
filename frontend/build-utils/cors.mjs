// Reads or sets the CORS rules of the storage buckets (storage-*-cors.json) with gsutil. By hand only: it changes live
// buckets, and no task, build or workflow runs it. See documentation/docs/operations/cors.md.
//
//   node frontend/build-utils/cors.mjs --set               every bucket
//   node frontend/build-utils/cors.mjs --media --set|--get one bucket (see BUCKETS)
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const BUCKETS = {
  '--frontend-release': ['ji-cloud-frontend-origin-eu-001', 'storage-frontend-cors.json'],
  '--frontend-sandbox': ['ji-cloud-sandbox-frontend-origin-eu-001', 'storage-frontend-cors.json'],
  '--uploads-release': ['ji-cloud-uploads-origin-eu-001', 'storage-uploads-cors.json'],
  '--uploads-sandbox': ['ji-cloud-sandbox-uploads-origin-eu-001', 'storage-uploads-cors.json'],
  '--media': ['ji-cloud-media-origin-eu-001', 'storage-media-cors.json'],
  '--legacy': ['ji-cloud-legacy-eu-001', 'storage-legacy-cors.json'],
};

const args = process.argv.slice(2);
const action = args.at(-1);
const chosen = args.length === 1 && action === '--set' ? Object.keys(BUCKETS) : args.length === 2 && ['--set', '--get'].includes(action) ? [args[0]] : [];
if (chosen.length === 0 || chosen.some((flag) => !Object.hasOwn(BUCKETS, flag))) {
  console.error(`usage: cors.mjs --set | cors.mjs <bucket> --set|--get   (bucket: ${Object.keys(BUCKETS).join(' ')})`);
  process.exit(2);
}

for (const flag of chosen) {
  const [name, rules] = BUCKETS[flag];
  const bucket = `gs://${name}`;
  const { status, error } = spawnSync('gsutil', action === '--set' ? ['cors', 'set', path.join(here, rules), bucket] : ['cors', 'get', bucket], { stdio: 'inherit' });
  if (error) console.error(`gsutil: ${error.message}`);
  if (status !== 0) process.exit(status ?? 1);
}
