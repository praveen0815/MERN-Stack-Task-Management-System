import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { AUTH_COOKIE_NAME, getAuthConfig } from '../../config/auth.js'
import { HttpError } from '../../middleware/error.middleware.js'
import User from '../../models/User.js'

const BCRYPT_ROUNDS = 12

function requireBodyObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'INVALID_REQUEST', 'Request body must be a JSON object')
  }
}

function normalizeEmail(value) {
  if (typeof value !== 'string') {
    throw new HttpError(400, 'INVALID_EMAIL', 'A valid email address is required')
  }

  const email = value.trim().toLowerCase()
  if (
    email.length > 254
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new HttpError(400, 'INVALID_EMAIL', 'A valid email address is required')
  }

  return email
}

function validatePassword(password) {
  if (
    typeof password !== 'string'
    || [...password].length < 8
    || [...password].length > 72
    || Buffer.byteLength(password, 'utf8') > 72
    || !/[A-Za-z]/.test(password)
    || !/[0-9]/.test(password)
  ) {
    throw new HttpError(
      400,
      'WEAK_PASSWORD',
      'Password must be 8-72 characters and include at least one letter and number',
    )
  }
}

function safeUser(user) {
  return {
    id: String(user._id ?? user.id),
    name: user.name,
    email: user.email,
  }
}

function cookieOptions(clear = false) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    ...(clear ? {} : { maxAge: getAuthConfig().expiresInSeconds * 1000 }),
  }
}

function issueToken(userId) {
  const { secret, expiresInSeconds } = getAuthConfig()
  return jwt.sign({ sub: String(userId) }, secret, {
    algorithm: 'HS256',
    expiresIn: expiresInSeconds,
  })
}

export async function register(request, response) {
  requireBodyObject(request.body)

  const { name, email: rawEmail, password } = request.body
  if (typeof name !== 'string' || !name.trim()) {
    throw new HttpError(400, 'INVALID_NAME', 'Name is required')
  }
  if (name.trim().length > 80) {
    throw new HttpError(400, 'INVALID_NAME', 'Name must be 80 characters or fewer')
  }

  const email = normalizeEmail(rawEmail)
  validatePassword(password)

  if (await User.findOne({ email })) {
    throw new HttpError(409, 'EMAIL_ALREADY_REGISTERED', 'Email is already registered')
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
  const user = await User.create({ name: name.trim(), email, passwordHash })

  response.cookie(AUTH_COOKIE_NAME, issueToken(user._id), cookieOptions())
  response.status(201).json({ success: true, data: { user: safeUser(user) } })
}

export async function login(request, response) {
  requireBodyObject(request.body)

  const email = normalizeEmail(request.body.email)
  if (typeof request.body.password !== 'string' || !request.body.password) {
    throw new HttpError(400, 'INVALID_REQUEST', 'Email and password are required')
  }

  const user = await User.findOne({ email }).select('+passwordHash')
  const passwordMatches = user
    ? await bcrypt.compare(request.body.password, user.passwordHash)
    : false

  if (!passwordMatches) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password')
  }

  response.cookie(AUTH_COOKIE_NAME, issueToken(user._id), cookieOptions())
  response.status(200).json({ success: true, data: { user: safeUser(user) } })
}

export function logout(_request, response) {
  response.clearCookie(AUTH_COOKIE_NAME, cookieOptions(true))
  response.status(200).json({ success: true, data: { message: 'Logged out successfully' } })
}

export async function getCurrentUser(request, response) {
  const user = await User.findById(request.auth.userId)
  if (!user) {
    throw new HttpError(401, 'INVALID_AUTHENTICATION', 'Authentication required')
  }

  response.status(200).json({ success: true, data: { user: safeUser(user) } })
}
