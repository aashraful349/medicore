import pino, { type LoggerOptions } from 'pino';
import { env } from './env';

const loggerOptions: LoggerOptions = {
  level: env.IS_TEST ? 'silent' : env.LOG_LEVEL,
  base: {
    service: 'medicore-server',
    env: env.NODE_ENV,
  },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      'password',
      'token',
      'accessToken',
      'refreshToken',
    ],
    censor: '[REDACTED]',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
};

if (env.IS_DEVELOPMENT) {
  loggerOptions.transport = {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'SYS:standard',
      ignore: 'pid,hostname',
    },
  };
}

export const logger = pino(loggerOptions);
