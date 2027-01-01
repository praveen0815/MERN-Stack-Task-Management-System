export const AUTH_COOKIE_NAME = 'taskflow_token'

const DEFAULT_TOKEN_LIFETIME_SECONDS = 24 * 60 * 60

export function getAuthConfig() {
  const secret = process.env.JWT_SECRET
  const expiresInSeconds = Number(
    process.env.JWT_EXPIRES_IN_SECONDS || DEFAULT_TOKEN_LIFETIME_SECONDS,
  )

  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 characters')
  }

  if (!Number.isSafeInteger(expiresInSeconds) || expiresInSeconds <= 0) {
    throw new Error('JWT_EXPIRES_IN_SECONDS must be a positive integer')
  }

  return { secret, expiresInSeconds }
}
