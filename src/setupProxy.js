const { createProxyMiddleware } = require('http-proxy-middleware');
const express = require('express');

module.exports = function(app) {

  // ─── Auth & Reviews Proxy ───────────────────────────────────────────────────
  // Proxy /auth/* and /api/reviews API requests to backend (port 4000)
  app.use(
    createProxyMiddleware({
      target: 'http://localhost:4000',
      changeOrigin: true,
      pathFilter: (pathname) =>
        (pathname.startsWith('/auth') && pathname !== '/auth') ||
        pathname.startsWith('/api/reviews'),
    })
  );

  // ─── Credentials for Apimo (from environment variables) ──────────────────
  // Read from .env.local by react-scripts' config/env.js at startup. That module
  // runs exactly once, so a value added or edited in .env.local is NOT picked up
  // until the dev server is restarted.
  const providerId = process.env.APIMO_PROVIDER_ID;
  const token = process.env.APIMO_TOKEN;
  const credentials = providerId && token ? `${providerId}:${token}` : '';
  const base64Credentials = credentials ? Buffer.from(credentials).toString('base64') : '';

  if (base64Credentials) {
    console.log('🔐 [Apimo proxy] Credentials loaded for provider ' + providerId);
  } else {
    console.error(
      '\n' +
        '='.repeat(72) + '\n' +
        '❌ APIMO CREDENTIALS MISSING — property listings will not load.\n' +
        '   APIMO_PROVIDER_ID and APIMO_TOKEN were not found in the environment.\n' +
        '   Add them to .env.local, then RESTART the dev server (react-scripts\n' +
        '   reads .env files once at startup and never reloads them).\n' +
        '   Without them Apimo answers: {"detail":"Please provide the token"}\n' +
        '='.repeat(72) + '\n'
    );
  }

  console.log('🚀 Setting up proxy middleware...');

  // ─── ChromaDB Proxy ────────────────────────────────────────────────────────
  app.use(
    '/chroma',
    createProxyMiddleware({
      target: 'http://localhost:8000',
      changeOrigin: true,
      timeout: 60000,
      proxyTimeout: 60000,
      pathRewrite: {
        '^/chroma': '',
      },
      onProxyReq: (proxyReq, req, res) => {
        console.log('🔵 ChromaDB Proxy:', req.method, req.url);
      },
      onProxyRes: (proxyRes, req, res) => {
        console.log('✅ ChromaDB Response:', proxyRes.statusCode);
      },
      onError: (err, req, res) => {
        console.error('❌ Proxy Error:', err.message);
        res.status(500).json({ error: 'Proxy error', message: err.message });
      },
      logLevel: 'debug',
    })
  );

  // ─── Vacances Public API — REAL proxy to api.squaremeter.ma ─────────────
  // In dev, fetch('/api/public/vacances/...') is proxied to https://api.squaremeter.ma
  // which is the real CRUD backend for Toolbox → Vacances (category:3 APIMO).
  // This matches production data exactly (mock only via ?mockVacances=1).
  app.use(
    '/api/public/vacances',
    createProxyMiddleware({
      target: 'https://api.squaremeter.ma',
      changeOrigin: true,
      secure: true,
      logLevel: 'debug',
      onProxyReq: (proxyReq) => {
        console.log(`[Vacances Proxy] ${proxyReq.method} ${proxyReq.path} -> https://api.squaremeter.ma${proxyReq.path}`);
      },
      onProxyRes: (proxyRes, req) => {
        console.log(`[Vacances Proxy] response ${proxyRes.statusCode} for ${req.originalUrl}`);
      },
      onError: (err, req, res) => {
        console.error('[Vacances Proxy] error', err.message);
        if (!res.headersSent) res.status(502).json({ error: 'Vacances proxy error', message: err.message });
      },
    })
  );

  // ─── Apimo Proxy ───────────────────────────────────────────────────────────
  // Fail fast with a readable message instead of forwarding an empty
  // `Authorization: Basic` header, which Apimo answers with HTTP 400
  // "Please provide the token" and which the UI would show as an empty listing.
  app.use('/api/apimo', (req, res, next) => {
    if (!base64Credentials) {
      return res.status(500).json({
        properties: [],
        total_items: 0,
        error:
          'API configuration error: APIMO_PROVIDER_ID/APIMO_TOKEN are not set. ' +
          'Add them to .env.local and restart the dev server.',
      });
    }
    next();
  });

  app.use(
    '/api/apimo',
    createProxyMiddleware({
      target: 'https://api.apimo.pro',
      changeOrigin: true,
      secure: false,
      pathRewrite: {
        '^/api/apimo': '',
      },
      headers: {
        'Authorization': `Basic ${base64Credentials}`,
      },
      onProxyReq: (proxyReq, req, res) => {
        console.log('🔐 Proxy: Request intercepted');
        console.log('🔗 Proxy: Path:', req.url);
      },
      onProxyRes: (proxyRes, req, res) => {
        if (proxyRes.statusCode >= 400) {
          console.error('📥 Proxy: Upstream error', proxyRes.statusCode, 'for', req.url);
        }
      },
      onError: (err, req, res) => {
        console.error('❌ Apimo proxy error:', err.message);
        if (!res.headersSent) {
          res.status(502).json({
            properties: [],
            total_items: 0,
            error: 'Temporary connection error - please try again',
            message: err.message,
          });
        }
      },
      logLevel: 'debug',
    })
  );

  // ─── Google Reviews ────────────────────────────────────────────────────────
  app.get('/api/google-reviews', async (req, res) => {
    try {
      console.log('📊 Google Reviews endpoint called');
      const handler = require('../api/google-reviews.js');
      await handler(req, res);
    } catch (error) {
      console.error('❌ Error in Google Reviews handler:', error);
      res.status(500).json({
        success: false,
        error: error.message,
        reviews: [],
        count: 0,
        source: 'error',
      });
    }
  });

  // ─── Article Views ─────────────────────────────────────────────────────────
  app.all('/api/article-views', async (req, res) => {
    try {
      console.log(`📈 Article views endpoint called: ${req.method}`);
      const handler = require('../api/article-views.js');
      await handler(req, res);
    } catch (error) {
      console.error('❌ Error in article views handler:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });



  // ─── Property Inquiry Email ────────────────────────────────────────────────
  const jsonParser = express.json({ limit: '50mb' });
  app.post('/api/send-property-inquiry', jsonParser, async (req, res) => {
    try {
      console.log('📧 Email endpoint called');
      if (!req.body || Object.keys(req.body).length === 0) {
        console.error('❌ req.body is empty');
        return res.status(400).json({
          success: false,
          error: 'Request body is empty. Make sure Content-Type is application/json',
        });
      }
      const handler = require('../api/send-property-inquiry.js');
      await handler(req, res);
    } catch (error) {
      console.error('Error in email handler:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ─── Property Statistics ───────────────────────────────────────────────────
  const statsParser = express.json({ limit: '50mb' });
  app.all('/api/property-stats', statsParser, async (req, res) => {
    try {
      console.log(`📊 Property stats endpoint called: ${req.method}`, req.url);
      if (
        (req.method === 'POST' || req.method === 'PUT') &&
        (!req.body || Object.keys(req.body).length === 0)
      ) {
        console.error('❌ Property-stats: req.body is empty');
        return res.status(400).json({
          success: false,
          error: 'Request body is empty. Make sure Content-Type is application/json',
        });
      }
      const handler = require('../api/property-stats.js');
      await handler(req, res);
    } catch (error) {
      console.error('❌ Error in property-stats handler:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });
};
