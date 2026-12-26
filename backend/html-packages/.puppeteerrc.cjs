const { join } = require('path');

/**
 * @type {import("puppeteer").Configuration}
 */
module.exports = {
    // Inside the function's folder, so that Google Cloud keeps the browser with it.
    cacheDirectory: join(__dirname, '.cache', 'puppeteer'),
};
