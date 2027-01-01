import jwt from 'jsonwebtoken'
import { AUTH_COOKIE_NAME, getAuthConfig } from '../config/auth.js'

function getCookieValue(cookieHeader, name) {
  for (const cookie of (cookieHeader || '').split(';')) {
    const separator = cookie.indexOf('=')
    if (separator === -1) {
      continue
    }

    if (cookie.slice(0, separator).trim() === name) {
      return cookie.slice(separator + 1).trim()
    }
  }

  return undefined
}

export function requireAuthentication(request, response, next) {
  const token = getCookieValue(request.headers.cookie, AUTH_COOKIE_NAME)

  if (!token) {
    response.status(401).json({
      success: false,
      error: { code: 'AUTHENTICATION_REQUIRED', message: 'Authentication required' },
    })
    return
  }

  const { secret } = getAuthConfig()

  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] })
    if (typeof payload !== 'object' || typeof payload.sub !== 'string' || !payload.sub) {
      throw new Error('Invalid token subject')
    }

    request.auth = Object.freeze({ userId: payload.sub })
    next()
  } catch {
    response.status(401).json({
      success: false,
      error: { code: 'INVALID_AUTHENTICATION', message: 'Authentication required' },
    })
  }
}
