const webpack = require('webpack');
const path = require('path');

module.exports = function override(config) {
  // Add fallbacks for Node.js core modules
  config.resolve.fallback = {
    ...config.resolve.fallback,
    "process": require.resolve("process/browser"),
    "assert": require.resolve("assert-browserify"),
    "stream": require.resolve("stream-browserify"),
    "crypto": require.resolve("crypto-browserify"),
    "url": require.resolve("url/"),
    "path": require.resolve("path-browserify"),
    "events": require.resolve("events/"),
    "buffer": require.resolve("buffer/"),
    "fs": false,
    "fs/promises": false,
    "string_decoder": require.resolve("string_decoder/"),
    "zlib": require.resolve("browserify-zlib"),
    "vm": require.resolve("vm-browserify"),
  };

  // Add webpack plugins
  config.plugins = [
    ...config.plugins,
    new webpack.ProvidePlugin({
      process: 'process/browser',
      Buffer: ['buffer', 'Buffer'],
    }),
    new webpack.NormalModuleReplacementPlugin(
      /^node:/,
      (resource) => {
        const mod = resource.request.replace(/^node:/, '');
        switch (mod) {
          case 'assert':
            resource.request = 'assert-browserify';
            break;
          case 'crypto':
            resource.request = 'crypto-browserify';
            break;
          case 'events':
            resource.request = 'events';
            break;
          case 'fs':
            resource.request = path.resolve(__dirname, 'empty.js');
            break;
          case 'fs/promises':
            resource.request = path.resolve(__dirname, 'empty.js');
            break;
          case 'path':
            resource.request = 'path-browserify';
            break;
          case 'stream':
            resource.request = 'stream-browserify';
            break;
          case 'string_decoder':
            resource.request = 'string_decoder';
            break;
          case 'url':
            // Create a custom polyfill for URL with fileURLToPath
            resource.request = path.resolve(__dirname, 'url-polyfill.js');
            break;
          default:
            break;
        }
      }
    ),
  ];

  // Handle .mjs files with proper extension resolution
  config.module.rules.push({
    test: /\.m?js/,
    resolve: {
      fullySpecified: false
    }
  });

  // Add alias for process/browser to handle ESM imports
  config.resolve.alias = {
    ...config.resolve.alias,
    'process/browser': require.resolve('process/browser'),
  };

  // Update module rules to handle node: protocol
  config.module.rules.forEach(rule => {
    if (rule.oneOf) {
      rule.oneOf.forEach(loader => {
        if (loader.test && loader.test.toString().includes('js')) {
          loader.resolve = {
            ...loader.resolve,
            fullySpecified: false
          };
        }
      });
    }
  });

  return config;
};