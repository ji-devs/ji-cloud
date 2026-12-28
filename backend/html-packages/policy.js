// What a browser is told with every file of a package. The package server, Fastly (`cdn/vcl.js`) and
// the test browser all use this, so a package is tested under the rules that it plays under. After
// a change, run `cdn/setup.js` again: nothing else brings it to Fastly.

// The same list as `FILE_TYPES` in `shared/rust/src/domain/html_package.rs`, where a test compares
// them.
const FILE_TYPES = require('./file-types.json');

/** What stands in for a package that was switched off or removed. */
const NOT_AVAILABLE = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Not available</title>
<style>
  body { margin: 0; height: 100vh; display: grid; place-content: center; padding: 24px; box-sizing: border-box; }
  p { margin: 0; font: 600 20px/1.5 Poppins, system-ui, sans-serif; color: #4a4a4a; text-align: center; }
</style>
<p>This activity isn’t available right now.</p>
</html>
`;

/** Files that get much smaller */
const COMPRESSES = /^(?:text\/|application\/(?:json|manifest|wasm)|model\/|image\/svg)/;

/** The content type of a file, or undefined for a type that isn't allowed. */
function contentType(path) {
  const extension = path.slice(path.lastIndexOf('.') + 1).toLowerCase();
  return Object.hasOwn(FILE_TYPES, extension) ? FILE_TYPES[extension] : undefined;
}

/**
 * The headers of a file. `base` is the full address of the package's folder, with a slash at the
 * end: nothing outside it can be loaded. `reportTo` is for the test browser: an address that hears
 * what was stopped. There the `Connection-Allowlist` is left out, because it stops things silently
 * that browsers without it let through, and the test has to see those.
 */
function policyHeaders(base, reportTo) {
  const policy = [
    'sandbox allow-scripts',
    `default-src ${base} blob: data:`,
    `script-src ${base} 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: data:`,
    `style-src ${base} 'unsafe-inline' blob: data:`,
    `connect-src ${base} blob: data:`,
    `worker-src ${base} blob: data:`,
    "form-action 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-src 'none'",
  ];
  if (reportTo) policy.push(`report-uri ${reportTo}`);
  return {
    'Content-Security-Policy': policy.join('; '),
    // Also stops WebRTC and early connections, which the policy above doesn't cover. Browsers
    // that don't know this header ignore it.
    ...(reportTo ? {} : { 'Connection-Allowlist': `("${base}*")` }),
    'X-DNS-Prefetch-Control': 'off',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy':
      'camera=(), microphone=(), geolocation=(), display-capture=(), payment=(), usb=(), serial=(), hid=(), midi=()',
    // A sandboxed page has no origin of its own, so without this it can't read its own files.
    'Access-Control-Allow-Origin': '*',
    'Cross-Origin-Resource-Policy': 'cross-origin',
  };
}

module.exports = { COMPRESSES, FILE_TYPES, NOT_AVAILABLE, contentType, policyHeaders };
