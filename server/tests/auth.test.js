import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { after, before, test } from 'node:test'
import { AUTH_COOKIE_NAME } from '../src/config/auth.js'
import app from '../src/app.js'
import User from '../src/models/User.js'

const TEST_SECRET = 'test-secret-with-more-than-thirty-two-characters'
process.env.JWT_SECRET = TEST_SECRET

let server
let baseUrl

before(async () => {
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
})

function findOneResult(user) {
  const query = Promise.resolve(user)
  query.select = async () => user
  return query
}

async function withUserMocks(mocks, callback) {
  const originals = {}
  for (const [method, implementation] of Object.entries(mocks)) {
    originals[method] = User[method]
    User[method] = implementation
  }

  try {
    return await callback()
  } finally {
    for (const [method, implementation] of Object.entries(originals)) {
      User[method] = implementation
    }
  }
}

function makeUser(overrides = {}) {
  return {
    _id: 'user-123',
    name: 'Taylor Task',
    email: 'taylor@example.com',
    passwordHash: '$2a$12$stored-hash',
    ...overrides,
  }
}

test('registration creates a user with a bcrypt hash and returns a safe user', async () => {
  let createdUser
  await withUserMocks({
    findOne: () => findOneResult(null),
    create: async (data) => {
      createdUser = makeUser(data)
      return createdUser
    },
  }, async () => {
    const response = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Taylor Task',
        email: ' Taylor@Example.com ',
        password: 'strongpass123',
      }),
    })
    const body = await response.json()

    assert.equal(response.status, 201)
    assert.deepEqual(body, {
      success: true,
      data: { user: { id: 'user-123', name: 'Taylor Task', email: 'taylor@example.com' } },
    })
    assert.equal(createdUser.email, 'taylor@example.com')
    assert.notEqual(createdUser.passwordHash, 'strongpass123')
    assert.equal(await bcrypt.compare('strongpass123', createdUser.passwordHash), true)
    assert.match(response.headers.get('set-cookie'), new RegExp(`^${AUTH_COOKIE_NAME}=`))
    assert.doesNotMatch(JSON.stringify(body), /passwordHash|strongpass123/)
  })
})

test('registration rejects each missing required field', async () => {
  const cases = [
    { body: { email: 'taylor@example.com', password: 'strongpass123' }, code: 'INVALID_NAME' },
    { body: { name: 'Taylor', password: 'strongpass123' }, code: 'INVALID_EMAIL' },
    { body: { name: 'Taylor', email: 'taylor@example.com' }, code: 'WEAK_PASSWORD' },
  ]

  for (const { body, code } of cases) {
    const response = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })

    assert.equal(response.status, 400)
    assert.equal((await response.json()).error.code, code)
  }
})

test('registration rejects malformed email addresses', async () => {
  const response = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Taylor', email: 'not-an-email', password: 'strongpass123' }),
  })

  assert.equal(response.status, 400)
  assert.equal((await response.json()).error.code, 'INVALID_EMAIL')
})

test('registration rejects weak passwords', async () => {
  const response = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Taylor', email: 'taylor@example.com', password: 'short' }),
  })

  assert.equal(response.status, 400)
  assert.equal((await response.json()).error.code, 'WEAK_PASSWORD')
})

test('registration rejects an existing email address', async () => {
  await withUserMocks({
    findOne: () => findOneResult(makeUser()),
  }, async () => {
    const response = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Taylor',
        email: 'TAYLOR@example.com',
        password: 'strongpass123',
      }),
    })

    assert.equal(response.status, 409)
    assert.equal((await response.json()).error.code, 'EMAIL_ALREADY_REGISTERED')
  })
})

test('login returns safe user information and sets an authentication cookie', async () => {
  const user = makeUser({ passwordHash: await bcrypt.hash('strongpass123', 4) })
  await withUserMocks({
    findOne: () => findOneResult(user),
  }, async () => {
    const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'TAYLOR@example.com', password: 'strongpass123' }),
    })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(body.data.user, {
      id: 'user-123',
      name: 'Taylor Task',
      email: 'taylor@example.com',
    })
    assert.match(response.headers.get('set-cookie'), new RegExp(`^${AUTH_COOKIE_NAME}=`))
    assert.doesNotMatch(JSON.stringify(body), /passwordHash|strongpass123/)
  })
})

test('login rejects an incorrect password with a generic credentials error', async () => {
  const user = makeUser({ passwordHash: await bcrypt.hash('strongpass123', 4) })
  await withUserMocks({
    findOne: () => findOneResult(user),
  }, async () => {
    const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'taylor@example.com', password: 'wrongpass123' }),
    })

    assert.equal(response.status, 401)
    assert.deepEqual((await response.json()).error, {
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password',
    })
  })
})

test('GET /me rejects a missing authentication cookie', async () => {
  const response = await fetch(`${baseUrl}/api/v1/auth/me`)

  assert.equal(response.status, 401)
  assert.equal((await response.json()).error.code, 'AUTHENTICATION_REQUIRED')
})

test('GET /me rejects an invalid JWT', async () => {
  const response = await fetch(`${baseUrl}/api/v1/auth/me`, {
    headers: { cookie: `${AUTH_COOKIE_NAME}=not.a.jwt` },
  })

  assert.equal(response.status, 401)
  assert.equal((await response.json()).error.code, 'INVALID_AUTHENTICATION')
})

test('GET /me rejects an expired JWT', async () => {
  const token = jwt.sign({ sub: 'user-123' }, TEST_SECRET, { expiresIn: -1 })
  const response = await fetch(`${baseUrl}/api/v1/auth/me`, {
    headers: { cookie: `${AUTH_COOKIE_NAME}=${token}` },
  })

  assert.equal(response.status, 401)
  assert.equal((await response.json()).error.code, 'INVALID_AUTHENTICATION')
})

test('GET /me returns the authenticated user from the database', async () => {
  let receivedId
  const token = jwt.sign({ sub: 'user-123' }, TEST_SECRET, { expiresIn: 60 })
  await withUserMocks({
    findById: async (id) => {
      receivedId = id
      return makeUser()
    },
  }, async () => {
    const response = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { cookie: `${AUTH_COOKIE_NAME}=${token}` },
    })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(receivedId, 'user-123')
    assert.deepEqual(body.data.user, {
      id: 'user-123',
      name: 'Taylor Task',
      email: 'taylor@example.com',
    })
  })
})

test('GET /me handles a user deleted after token issuance', async () => {
  const token = jwt.sign({ sub: 'deleted-user' }, TEST_SECRET, { expiresIn: 60 })
  await withUserMocks({ findById: async () => null }, async () => {
    const response = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { cookie: `${AUTH_COOKIE_NAME}=${token}` },
    })

    assert.equal(response.status, 401)
    assert.equal((await response.json()).error.code, 'INVALID_AUTHENTICATION')
  })
})

test('logout clears the authentication cookie and returns success', async () => {
  const response = await fetch(`${baseUrl}/api/v1/auth/logout`, { method: 'POST' })
  const body = await response.json()
  const cookie = response.headers.get('set-cookie')

  assert.equal(response.status, 200)
  assert.deepEqual(body, {
    success: true,
    data: { message: 'Logged out successfully' },
  })
  assert.match(cookie, new RegExp(`^${AUTH_COOKIE_NAME}=;`))
  assert.match(cookie, /Expires=Thu, 01 Jan 1970/i)
  assert.match(cookie, /HttpOnly/i)
  assert.match(cookie, /SameSite=Lax/i)
})

test('auth cookie is Secure in production and CORS permits credentialed requests', async () => {
  const previousEnvironment = process.env.NODE_ENV
  process.env.NODE_ENV = 'production'
  try {
    const response = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' },
    })

    assert.match(response.headers.get('set-cookie'), /Secure/i)
    assert.equal(
      response.headers.get('access-control-allow-origin'),
      process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    )
    assert.equal(response.headers.get('access-control-allow-credentials'), 'true')
  } finally {
    if (previousEnvironment === undefined) {
      delete process.env.NODE_ENV
    } else {
      process.env.NODE_ENV = previousEnvironment
    }
  }
})
