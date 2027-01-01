import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import {
  getCurrentUser,
  login,
  logout,
  register,
} from '../modules/auth/auth.controller.js'
import { requireAuthentication } from '../middleware/auth.middleware.js'

const authRouter = Router()

function createAuthLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    handler(_request, response) {
      response.status(429).json({
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts' },
      })
    },
  })
}

authRouter.post('/register', createAuthLimiter(), register)
authRouter.post('/login', createAuthLimiter(), login)
authRouter.post('/logout', logout)
authRouter.get('/me', requireAuthentication, getCurrentUser)

export default authRouter
