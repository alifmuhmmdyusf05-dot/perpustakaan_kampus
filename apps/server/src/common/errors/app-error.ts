export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  ACCOUNT_NOT_ACTIVE: 'ACCOUNT_NOT_ACTIVE',
  BOOK_COPY_UNAVAILABLE: 'BOOK_COPY_UNAVAILABLE',
  LOAN_ALREADY_RETURNED: 'LOAN_ALREADY_RETURNED',
  INVALID_STATE: 'INVALID_STATE',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export interface FieldError {
  field: string;
  message: string;
}

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | string,
    message: string,
    readonly details?: FieldError[],
    cause?: unknown,
  ) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'AppError';
  }
}

export const badRequest = (message: string, details?: FieldError[]): AppError =>
  new AppError(400, ERROR_CODES.VALIDATION_ERROR, message, details);

export const unauthenticated = (message = 'Sesi tidak valid. Silakan masuk kembali.'): AppError =>
  new AppError(401, ERROR_CODES.UNAUTHENTICATED, message);

export const forbidden = (message = 'Anda tidak memiliki akses.'): AppError =>
  new AppError(403, ERROR_CODES.FORBIDDEN, message);

export const notFound = (message = 'Data tidak ditemukan.'): AppError =>
  new AppError(404, ERROR_CODES.NOT_FOUND, message);

export const conflict = (message = 'Data bertentangan dengan kondisi saat ini.'): AppError =>
  new AppError(409, ERROR_CODES.CONFLICT, message);

export const invalidState = (message: string): AppError =>
  new AppError(422, ERROR_CODES.INVALID_STATE, message);

export const rateLimited = (message = 'Terlalu banyak permintaan. Coba lagi nanti.'): AppError =>
  new AppError(429, ERROR_CODES.RATE_LIMITED, message);
