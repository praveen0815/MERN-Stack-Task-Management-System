export class HttpError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

export function errorHandler(error, _request, response, next) {
  if (response.headersSent) {
    next(error)
    return
  }

  if (error.code === 11000) {
    response.status(409).json({
      success: false,
      error: { code: 'EMAIL_ALREADY_REGISTERED', message: 'Email is already registered' },
    })
    return
  }

  if (error.name === 'ValidationError' || error.type === 'entity.parse.failed') {
    response.status(400).json({
      success: false,
      error: { code: 'INVALID_REQUEST', message: 'Request data is invalid' },
    })
    return
  }

  const status = error instanceof HttpError ? error.status : 500
  const code = error instanceof HttpError ? error.code : 'INTERNAL_SERVER_ERROR'
  const message = error instanceof HttpError ? error.message : 'An unexpected error occurred'

  response.status(status).json({
    success: false,
    error: { code, message },
  })
}
