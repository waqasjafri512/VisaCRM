import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let code = 'INTERNAL_SERVER_ERROR';
    let details: any = undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        message = (exceptionResponse as any).message || message;
        code = (exceptionResponse as any).error || 'HTTP_EXCEPTION';
        details = (exceptionResponse as any).details || undefined;
      } else {
        message = exception.message || String(exceptionResponse);
      }
    } else if (exception instanceof Error) {
      message = exception.message;
      if (exception.name === 'ValidationError') {
        status = HttpStatus.BAD_REQUEST;
        code = 'DATABASE_VALIDATION_ERROR';
        details = (exception as any).errors;
      } else if ((exception as any).code === 11000) {
        status = HttpStatus.CONFLICT;
        code = 'DUPLICATE_KEY_ERROR';
        details = (exception as any).keyValue;
      } else if (exception.name === 'ZodError') {
        status = HttpStatus.BAD_REQUEST;
        code = 'VALIDATION_ERROR';
        details = (exception as any).errors || (exception as any).issues;
      } else {
        code = exception.name.replace(/Error$/, '').toUpperCase() + '_ERROR';
      }
      // Log unhandled non-HTTP errors
      console.error('Unhandled Exception:', exception);
    } else {
      console.error('Unhandled Exception (unknown type):', exception);
    }

    response.status(status).json({
      success: false,
      error: {
        code,
        message: Array.isArray(message) ? message[0] : message,
        details,
      },
      meta: {
        timestamp: new Date().toISOString(),
        path: request.url,
      },
    });
  }
}
