export class ApiError extends Error {
  readonly status: number
  readonly type?: string

  constructor(message: string, status: number, type?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.type = type
  }
}

/** The access token is missing, expired or has been revoked. */
export class UnauthorizedError extends ApiError {
  constructor(message = 'Your put.io session has expired') {
    super(message, 401, 'UNAUTHORIZED')
    this.name = 'UnauthorizedError'
  }
}

export const isUnauthorized = (error: unknown): error is UnauthorizedError =>
  error instanceof UnauthorizedError

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong'
