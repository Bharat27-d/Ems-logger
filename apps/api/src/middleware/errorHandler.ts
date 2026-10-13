import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
) {
  // Handle Zod Validation Errors
  if (err instanceof ZodError) {
    logger.warn('Request validation failed', {
      path: req.path,
      method: req.method,
      errors: err.errors,
    });
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details: err.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        })),
      },
    });
  }

  // Handle Known Operational Errors
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error(`Server error: ${err.message}`, {
        path: req.path,
        method: req.method,
        statusCode: err.statusCode,
        stack: err.stack,
      });
    } else {
      logger.warn(`Client error: ${err.message}`, {
        path: req.path,
        method: req.method,
        statusCode: err.statusCode,
        details: err.details,
      });
    }

    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.name,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  // Unhandled Unexpected Errors
  logger.error(`Unhandled Exception: ${err.message}`, {
    path: req.path,
    method: req.method,
    stack: err.stack,
  });

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: env.NODE_ENV === 'production' 
        ? 'An unexpected error occurred. Please contact EMS administrators.' 
        : err.message,
      ...(env.NODE_ENV !== 'production' ? { stack: err.stack } : {}),
    },
  });
}
