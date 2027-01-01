import assert from 'node:assert/strict'
import jwt from 'jsonwebtoken'
import { after, before, test } from 'node:test'
import { AUTH_COOKIE_NAME } from '../src/config/auth.js'
import app from '../src/app.js'
import Task from '../src/models/Task.js'

const TEST_SECRET = 'test-secret-with-more-than-thirty-two-characters'
const OWNER_ID = '64b64c7f5f1d2c0012345678'
const OTHER_OWNER_ID = '64b64c7f5f1d2c0012345679'
const TASK_ID = '74b64c7f5f1d2c0012345678'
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

function tokenFor(userId = OWNER_ID) {
  return jwt.sign({ sub: userId }, TEST_SECRET, { expiresIn: 60 })
}

async function request(path, { method = 'GET', body, token = tokenFor() } = {}) {
  const headers = {}
  if (token) {
    headers.cookie = `${AUTH_COOKIE_NAME}=${token}`
  }
  if (body !== undefined) {
    headers['content-type'] = 'application/json'
  }

  return fetch(`${baseUrl}/api/v1/tasks${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}

function queryResult(result, record = {}) {
  const query = Promise.resolve(result)
  query.sort = (sort) => {
    record.sort = sort
    return query
  }
  query.skip = (skip) => {
    record.skip = skip
    return query
  }
  query.limit = (limit) => {
    record.limit = limit
    return query
  }
  query.lean = () => query
  return query
}

async function withTaskMocks(mocks, callback) {
  const originals = {}
  for (const [method, implementation] of Object.entries(mocks)) {
    originals[method] = Task[method]
    Task[method] = implementation
  }

  try {
    return await callback()
  } finally {
    for (const [method, implementation] of Object.entries(originals)) {
      Task[method] = implementation
    }
  }
}

function makeTask(overrides = {}) {
  return {
    _id: TASK_ID,
    title: 'Complete task API',
    description: 'Implement TaskFlow task management',
    status: 'todo',
    priority: 'high',
    dueDate: new Date('2026-12-20T00:00:00.000Z'),
    owner: OWNER_ID,
    createdAt: new Date('2026-12-14T00:00:00.000Z'),
    updatedAt: new Date('2026-12-14T00:00:00.000Z'),
    ...overrides,
  }
}

test('POST /tasks creates a task owned by the authenticated user', async () => {
  let created
  await withTaskMocks({
    create: async (fields) => {
      created = fields
      return makeTask(fields)
    },
  }, async () => {
    const response = await request('/', {
      method: 'POST',
      body: {
        title: ' Complete MERN assessment ',
        description: 'Implement TaskFlow task management',
        status: 'todo',
        priority: 'high',
        dueDate: '2026-12-20',
      },
    })
    const body = await response.json()

    assert.equal(response.status, 201)
    assert.equal(created.owner, OWNER_ID)
    assert.equal(created.title, 'Complete MERN assessment')
    assert.equal(created.dueDate.toISOString(), '2026-12-20T00:00:00.000Z')
    assert.deepEqual(body.data.task, {
      id: TASK_ID,
      title: 'Complete MERN assessment',
      description: 'Implement TaskFlow task management',
      status: 'todo',
      priority: 'high',
      dueDate: '2026-12-20',
      createdAt: '2026-12-14T00:00:00.000Z',
      updatedAt: '2026-12-14T00:00:00.000Z',
    })
  })
})

test('POST /tasks rejects a missing title', async () => {
  const response = await request('/', {
    method: 'POST',
    body: { description: 'Description without a title' },
  })

  assert.equal(response.status, 400)
  assert.equal((await response.json()).error.code, 'INVALID_TASK')
})

test('POST /tasks rejects invalid status, priority, and calendar dates', async () => {
  const cases = [
    { status: 'blocked' },
    { priority: 'urgent' },
    { dueDate: '2026-02-31' },
  ]

  for (const invalidField of cases) {
    const response = await request('/', {
      method: 'POST',
      body: { title: 'A task', ...invalidField },
    })
    assert.equal(response.status, 400)
    assert.equal((await response.json()).error.code, 'INVALID_TASK')
  }
})

test('POST /tasks validates description type and rejects a request-supplied owner', async () => {
  for (const body of [
    { title: 'A task', description: { $ne: '' } },
    { title: 'A task', owner: OTHER_OWNER_ID },
  ]) {
    const response = await request('/', { method: 'POST', body })
    assert.equal(response.status, 400)
    assert.equal((await response.json()).success, false)
  }
})

test('all task endpoints reject unauthenticated requests', async () => {
  const cases = [
    { path: '/', method: 'POST', body: { title: 'A task' } },
    { path: '/', method: 'GET' },
    { path: `/${TASK_ID}`, method: 'GET' },
    { path: `/${TASK_ID}`, method: 'PATCH', body: { title: 'Changed' } },
    { path: `/${TASK_ID}`, method: 'DELETE' },
  ]

  for (const route of cases) {
    const response = await request(route.path, { ...route, token: null })
    assert.equal(response.status, 401)
    assert.equal((await response.json()).success, false)
  }
})

test('GET /tasks scopes results and count to the owner and applies filters, paging, search, and sort', async () => {
  let queryFilter
  let countFilter
  const queryOptions = {}
  const task = makeTask()

  await withTaskMocks({
    find: (filter) => {
      queryFilter = filter
      return queryResult([task], queryOptions)
    },
    countDocuments: async (filter) => {
      countFilter = filter
      return 6
    },
  }, async () => {
    const response = await request(
      '/?page=2&limit=5&status=todo&priority=high&search=assessment&sortBy=dueDate&order=asc',
    )
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(queryFilter, {
      owner: OWNER_ID,
      status: 'todo',
      priority: 'high',
      $text: { $search: 'assessment' },
    })
    assert.deepEqual(countFilter, queryFilter)
    assert.deepEqual(queryOptions, { sort: { dueDate: 1 }, skip: 5, limit: 5 })
    assert.deepEqual(body.data.pagination, {
      totalRecords: 6,
      totalPages: 2,
      currentPage: 2,
      pageSize: 5,
    })
    assert.equal(body.data.tasks[0].id, TASK_ID)
  })
})

test('GET /tasks defaults to newest-first pagination and caps the requested limit', async () => {
  const defaultOptions = {}
  const cappedOptions = {}
  await withTaskMocks({
    find: () => queryResult([], defaultOptions),
    countDocuments: async () => 0,
  }, async () => {
    const defaultsResponse = await request('/')
    const defaultsBody = await defaultsResponse.json()
    assert.deepEqual(defaultOptions, { sort: { createdAt: -1 }, skip: 0, limit: 10 })
    assert.deepEqual(defaultsBody.data.pagination, {
      totalRecords: 0,
      totalPages: 0,
      currentPage: 1,
      pageSize: 10,
    })

    Task.find = () => queryResult([], cappedOptions)
    const cappedResponse = await request('/?limit=150')
    const cappedBody = await cappedResponse.json()
    assert.equal(cappedResponse.status, 200)
    assert.equal(cappedOptions.limit, 100)
    assert.equal(cappedBody.data.pagination.pageSize, 100)
  })
})

test('GET /tasks rejects invalid and unsupported query parameters', async () => {
  const invalidQueries = [
    '?page=0',
    '?page=1.5',
    '?limit=-1',
    '?status=unknown',
    '?priority=urgent',
    '?sortBy=owner',
    '?order=sideways',
    '?unexpected=value',
    '?search%5B%5D=term',
  ]

  await withTaskMocks({
    find: () => {
      throw new Error('Invalid query reached Task.find')
    },
    countDocuments: () => {
      throw new Error('Invalid query reached Task.countDocuments')
    },
  }, async () => {
    for (const query of invalidQueries) {
      const response = await request(`/${query}`)
      assert.equal(response.status, 400, query)
      assert.equal((await response.json()).error.code, 'INVALID_TASK', query)
    }
  })
})

test('GET /tasks/:id retrieves a task using both task ID and owner', async () => {
  let selector
  await withTaskMocks({
    findOne: (filter) => {
      selector = filter
      return queryResult(makeTask())
    },
  }, async () => {
    const response = await request(`/${TASK_ID}`)
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(selector, { _id: TASK_ID, owner: OWNER_ID })
    assert.equal(body.data.task.id, TASK_ID)
  })
})

test('GET, PATCH, and DELETE reject invalid ObjectIds before querying', async () => {
  await withTaskMocks({
    findOne: () => {
      throw new Error('Invalid ID reached Task.findOne')
    },
    findOneAndUpdate: () => {
      throw new Error('Invalid ID reached Task.findOneAndUpdate')
    },
    findOneAndDelete: () => {
      throw new Error('Invalid ID reached Task.findOneAndDelete')
    },
  }, async () => {
    const cases = [
      { method: 'GET' },
      { method: 'PATCH', body: { title: 'Changed' } },
      { method: 'DELETE' },
    ]

    for (const route of cases) {
      const response = await request('/not-an-object-id', route)
      assert.equal(response.status, 400)
      assert.equal((await response.json()).error.code, 'INVALID_TASK_ID')
    }
  })
})

test('GET /tasks/:id returns the same 404 for missing and foreign-owned tasks', async () => {
  const selectors = []
  await withTaskMocks({
    findOne: (filter) => {
      selectors.push(filter)
      return queryResult(null)
    },
  }, async () => {
    const responses = await Promise.all([
      request(`/${TASK_ID}`),
      request(`/${TASK_ID}`, { token: tokenFor(OTHER_OWNER_ID) }),
    ])
    const bodies = await Promise.all(responses.map((response) => response.json()))

    assert.deepEqual(responses.map((response) => response.status), [404, 404])
    assert.deepEqual(bodies[0], bodies[1])
    assert.deepEqual(selectors, [
      { _id: TASK_ID, owner: OWNER_ID },
      { _id: TASK_ID, owner: OTHER_OWNER_ID },
    ])
  })
})

test('PATCH /tasks/:id updates only supplied allowed fields for the owner', async () => {
  let selector
  let update
  let options
  await withTaskMocks({
    findOneAndUpdate: (filter, changes, updateOptions) => {
      selector = filter
      update = changes
      options = updateOptions
      return queryResult(makeTask({ title: 'Updated title' }))
    },
  }, async () => {
    const response = await request(`/${TASK_ID}`, {
      method: 'PATCH',
      body: { title: 'Updated title' },
    })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(selector, { _id: TASK_ID, owner: OWNER_ID })
    assert.deepEqual(update, { $set: { title: 'Updated title' } })
    assert.deepEqual(options, { new: true, runValidators: true })
    assert.equal(body.data.task.title, 'Updated title')
  })
})

test('PATCH /tasks/:id rejects invalid status and unsupported or owner fields', async () => {
  await withTaskMocks({
    findOneAndUpdate: () => {
      throw new Error('Invalid update reached Task.findOneAndUpdate')
    },
  }, async () => {
    for (const body of [
      { status: 'blocked' },
      { owner: OTHER_OWNER_ID },
      { title: 'Changed', isAdmin: true },
      {},
    ]) {
      const response = await request(`/${TASK_ID}`, { method: 'PATCH', body })
      assert.equal(response.status, 400)
      assert.equal((await response.json()).success, false)
    }
  })
})

test('PATCH /tasks/:id does not update a task owned by another user', async () => {
  let selector
  await withTaskMocks({
    findOneAndUpdate: (filter) => {
      selector = filter
      return queryResult(null)
    },
  }, async () => {
    const response = await request(`/${TASK_ID}`, {
      method: 'PATCH',
      token: tokenFor(OTHER_OWNER_ID),
      body: { title: 'Attempted change' },
    })

    assert.equal(response.status, 404)
    assert.equal((await response.json()).error.code, 'TASK_NOT_FOUND')
    assert.deepEqual(selector, { _id: TASK_ID, owner: OTHER_OWNER_ID })
  })
})

test('DELETE /tasks/:id deletes an owned task and returns a success message', async () => {
  let selector
  await withTaskMocks({
    findOneAndDelete: (filter) => {
      selector = filter
      return queryResult(makeTask())
    },
  }, async () => {
    const response = await request(`/${TASK_ID}`, { method: 'DELETE' })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(selector, { _id: TASK_ID, owner: OWNER_ID })
    assert.deepEqual(body, {
      success: true,
      data: { message: 'Task deleted successfully' },
    })
  })
})

test('DELETE /tasks/:id returns not found for missing or another user’s task', async () => {
  const selectors = []
  await withTaskMocks({
    findOneAndDelete: (filter) => {
      selectors.push(filter)
      return queryResult(null)
    },
  }, async () => {
    const responses = await Promise.all([
      request(`/${TASK_ID}`, { method: 'DELETE' }),
      request(`/${TASK_ID}`, {
        method: 'DELETE',
        token: tokenFor(OTHER_OWNER_ID),
      }),
    ])
    const bodies = await Promise.all(responses.map((response) => response.json()))

    assert.deepEqual(responses.map((response) => response.status), [404, 404])
    assert.deepEqual(bodies[0], bodies[1])
    assert.deepEqual(selectors, [
      { _id: TASK_ID, owner: OWNER_ID },
      { _id: TASK_ID, owner: OTHER_OWNER_ID },
    ])
  })
})
