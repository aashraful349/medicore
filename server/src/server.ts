import { createServer } from 'node:http';
import { app } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/env';
import { logger } from './config/logger';
import { closeSocket, initializeSocket } from './config/socket';

const httpServer = createServer(app);
initializeSocket(httpServer);

let isShuttingDown = false;

async function shutdown(signal: string, exitCode = 0): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  logger.info({ signal }, 'Graceful shutdown initiated');

  const forceExitTimer = setTimeout(() => {
    logger.error('Graceful shutdown timed out; forcing process exit');
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  try {
    await closeSocket();

    if (httpServer.listening) {
      await new Promise<void>((resolve, reject) => {
        httpServer.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });
      logger.info('HTTP server closed');
    }

    await disconnectDatabase();
    clearTimeout(forceExitTimer);
    logger.info('Graceful shutdown completed');
    process.exit(exitCode);
  } catch (error) {
    clearTimeout(forceExitTimer);
    logger.error({ err: error }, 'Error during graceful shutdown');
    process.exit(1);
  }
}

async function bootstrap(): Promise<void> {
  try {
    await connectDatabase();
  } catch (error) {
    if (env.IS_PRODUCTION) {
      throw error;
    }
    logger.warn(
      { err: error },
      'Could not connect to PostgreSQL on startup; continuing in non-production mode',
    );
  }

  httpServer.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        env: env.NODE_ENV,
        apiPrefix: env.API_PREFIX,
        corsOrigins: env.CORS_ORIGINS,
      },
      `MediCore server listening on http://localhost:${env.PORT}`,
    );
  });
}

process.on('SIGINT', () => {
  void shutdown('SIGINT', 0);
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM', 0);
});

process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Unhandled promise rejection');
  void shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (error) => {
  logger.fatal({ err: error }, 'Uncaught exception');
  void shutdown('uncaughtException', 1);
});

void bootstrap().catch((error: unknown) => {
  logger.fatal({ err: error }, 'Failed to start MediCore server');
  process.exit(1);
});
