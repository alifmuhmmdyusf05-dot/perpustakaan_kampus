import { ZodError } from 'zod';
import { AppError, ERROR_CODES, type FieldError } from './app-error.js';

interface PrismaLikeError {
  code: string;
  meta?: { target?: unknown; modelName?: string };
}

function isPrismaLike(error: unknown): error is PrismaLikeError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string' &&
    /^P\d{4}$/.test((error as { code: string }).code)
  );
}

function zodDetails(error: ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));
}

export function mapError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  if (error instanceof ZodError) {
    return new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Periksa kembali data yang dikirim.',
      zodDetails(error),
    );
  }

  if (isPrismaLike(error)) {
    switch (error.code) {
      case 'P2002':
        return new AppError(409, ERROR_CODES.CONFLICT, 'Data sudah ada.');
      case 'P2025':
        return new AppError(404, ERROR_CODES.NOT_FOUND, 'Data tidak ditemukan.');
      case 'P2003':
        return new AppError(409, ERROR_CODES.CONFLICT, 'Data masih direferensikan.');
      case 'P2034':
        return new AppError(409, ERROR_CODES.CONFLICT, 'Terjadi konflik data. Coba lagi.');
      default:
        return new AppError(500, ERROR_CODES.INTERNAL_ERROR, 'Terjadi kesalahan pada server.');
    }
  }

  if (error instanceof SyntaxError && 'body' in error) {
    return new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Payload JSON tidak valid.');
  }

  return new AppError(500, ERROR_CODES.INTERNAL_ERROR, 'Terjadi kesalahan pada server.');
}
