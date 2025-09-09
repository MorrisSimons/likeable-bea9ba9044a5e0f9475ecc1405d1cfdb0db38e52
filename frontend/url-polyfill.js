// URL polyfill with fileURLToPath support
const url = require('url');

// Add fileURLToPath function
function fileURLToPath(fileURL) {
  if (typeof fileURL === 'string') {
    fileURL = new URL(fileURL);
  }
  if (fileURL.protocol !== 'file:') {
    throw new TypeError('The URL must be of scheme file');
  }
  return decodeURIComponent(fileURL.pathname);
}

// Export all url methods plus fileURLToPath
module.exports = {
  ...url,
  fileURLToPath,
  URL: globalThis.URL || url.URL,
  URLSearchParams: globalThis.URLSearchParams || url.URLSearchParams,
};