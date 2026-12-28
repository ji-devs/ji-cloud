// Runs while Google Cloud builds a function. Only the test browser needs Chrome.
if (process.env.GOOGLE_FUNCTION_TARGET !== 'servePackage') {
  await import('./node_modules/puppeteer/install.mjs');
}
