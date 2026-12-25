// Checks that the ports of the task setup are the ones the Rust code compiles in (run by `task tasks:check`; Node 20+,
// no dependencies): taskfiles/config.yml against the CORS origins and fallbacks in backend/ji_core/src/config.rs and
// shared/rust/src/config.rs, and the database proxy scripts of build-utils/package.json against SQL_PROXY_PORT.
// A pattern that no longer matches the Rust code is a failure, not a skip: change it here together with the code.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const failures = [];

const CONFIG = 'taskfiles/config.yml';
const CORE = 'backend/ji_core/src/config.rs';
const SHARED = 'shared/rust/src/config.rs';
const PACKAGE = 'build-utils/package.json';

function port(name) {
  const found = read(CONFIG).match(new RegExp(`^  ${name}: '(\\d+)'`, 'm'))?.[1];
  if (found === undefined) failures.push(`${CONFIG}: no ${name}`);
  return found;
}

function find(file, pattern, what) {
  const found = read(file).match(pattern)?.[1];
  if (found === undefined) failures.push(`${file}: cannot find ${what}`);
  return found;
}

function same(name, expected, where) {
  const found = port(name);
  if (found !== undefined && expected !== undefined && found !== expected) failures.push(`${CONFIG}: ${name} is ${found}, but ${where} is ${expected}`);
}

const origins = find(CORE, /pub const CORS_ORIGINS: &\[&str\] = &\[([\s\S]*?)\];/, 'CORS_ORIGINS') ?? '';
const [main, iframe] = [...origins.matchAll(/"http:\/\/localhost:(\d+)"/g)].map((match) => match[1]);
if (main === undefined || iframe === undefined) failures.push(`${CORE}: CORS_ORIGINS needs two http://localhost:<port> origins`);
same('FRONTEND_PORT_MAIN', main, `the first local CORS origin in ${CORE}`);
same('FRONTEND_PORT_IFRAME', iframe, `the second local CORS origin in ${CORE}`);

const fallback = (name) => find(SHARED, new RegExp(`env_var\\("${name}"\\)\\s*\\.unwrap_or\\(format!\\("http://\\{LOCALHOST\\}:(\\d+)`), `the fallback of ${name}`);
same('BACKEND_DEV_PORT', fallback('LOCAL_API_URL'), `the fallback of LOCAL_API_URL in ${SHARED}`);
same('FRONTEND_PORT_MAIN', fallback('LOCAL_FRONTEND_URL'), `the fallback of LOCAL_FRONTEND_URL in ${SHARED}`);

const proxy = find(CORE, /pub const SQL_PROXY_PORT: u16 = (\d+);/, 'SQL_PROXY_PORT');
const { scripts } = JSON.parse(read(PACKAGE));
for (const name of ['cloud-sql-proxy-sandbox', 'cloud-sql-proxy-release']) {
  if (!scripts[name]?.includes(`=tcp:${proxy}`)) failures.push(`${PACKAGE}: ${name} does not use port ${proxy} (SQL_PROXY_PORT in ${CORE})`);
}

if (failures.length > 0) {
  console.error(`check-ports: ${failures.length} failure(s):\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log('check-ports: ok');
