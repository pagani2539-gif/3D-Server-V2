const { PHASE_DEVELOPMENT_SERVER } = require('next/constants');

/** @type {import('next').NextConfig} */
const createNextConfig = (phase) => ({
  // Keep development artifacts separate from the production build used by PM2.
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',

  async rewrites() {
    return {
      beforeFiles: [{
        source: '/backend/:path*',
        destination: 'http://127.0.0.1:3210/:path*',
      }],
      // Preserve legacy bookmarks without ever turning missing JS/API assets into HTML.
      afterFiles: [{
        source: '/:path((?!_next(?:/|$)|backend(?:/|$)).*)',
        destination: '/',
      }],
      fallback: [],
    };
  },
});

module.exports = createNextConfig;
