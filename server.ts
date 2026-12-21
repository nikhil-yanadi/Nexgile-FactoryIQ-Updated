import 'dotenv/config';
import cookieParser from 'cookie-parser';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {initDatabase} from './server/db';
import {initPhase2Database} from './server/schemaPhase2';
import authRoutes from './server/routes/auth';
import adminRoutes from './server/routes/admin';
import contactRoutes from './server/routes/contact';
import factoryRoutes from './server/routes/factory';

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

initDatabase();
initPhase2Database();

async function startServer(): Promise<void> {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({limit: '1mb'}));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({status: 'ok'});
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/contact', contactRoutes);
  app.use('/api', factoryRoutes);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({error: 'API route not found.'});
  });

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true as const,
        hmr: process.env.DISABLE_HMR === 'true' ? false : true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.use(
    (
      err: Error,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      console.error('Unhandled server error:', err);
      if (res.headersSent) {
        next(err);
        return;
      }
      if (req.path.startsWith('/api/')) {
        res.status(500).json({error: 'Internal server error.'});
        return;
      }
      res.status(500).send('Unable to load FactoryIQ right now. Please refresh.');
    }
  );

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FactoryIQ server listening on http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start FactoryIQ server:', err);
  process.exit(1);
});
