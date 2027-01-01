import { HttpError } from '../../middleware/error.middleware.js'
import { TASK_PRIORITIES, TASK_STATUSES } from '../../models/Task.js'

const TASK_FIELDS = new Set(['title', 'description', 'status', 'priority', 'dueDate'])
const LIST_QUERY_FIELDS = new Set([
  'page',
  'limit',
  'status',
  'priority',
  'search',
  'sortBy',
  'order',
])

function invalidTask(message) {
  throw new HttpError(400, 'INVALID_TASK', message)
}

function requireObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    invalidTask(`${label} must be an object`)
  }
}

function rejectUnknownFields(value, allowedFields, label) {
  const unsupported = Object.keys(value).filter((key) => !allowedFields.has(key))
  if (unsupported.length > 0) {
    invalidTask(`Unsupported ${label}: ${unsupported.join(', ')}`)
  }
}

function validateTitle(value, required) {
  if (value === undefined && !required) {
    return undefined
  }
  if (typeof value !== 'string' || value.trim().length === 0) {
    invalidTask('Title must be a non-empty string')
  }
  return value.trim()
}

function validateDescription(value) {
  if (value === undefined) {
    return undefined
  }
  if (typeof value !== 'string') {
    invalidTask('Description must be a string')
  }
  return value.trim()
}

function validateEnum(value, allowedValues, label) {
  if (value === undefined) {
    return undefined
  }
  if (typeof value !== 'string' || !allowedValues.includes(value)) {
    invalidTask(`Invalid ${label}`)
  }
  return value
}

function validateDueDate(value) {
  if (value === undefined || value === null) {
    return value
  }

  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    invalidTask('Due date must use YYYY-MM-DD format')
  }

  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    invalidTask('Due date must be a valid calendar date')
  }
  return date
}

function validateTaskFields(body, requiredTitle) {
  requireObject(body, 'Request body')
  rejectUnknownFields(body, TASK_FIELDS, 'task fields')

  const fields = {
    title: validateTitle(body.title, requiredTitle),
    description: validateDescription(body.description),
    status: validateEnum(body.status, TASK_STATUSES, 'status'),
    priority: validateEnum(body.priority, TASK_PRIORITIES, 'priority'),
    dueDate: validateDueDate(body.dueDate),
  }

  return Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== undefined),
  )
}

export function validateCreateTask(body) {
  return validateTaskFields(body, true)
}

export function validateTaskUpdate(body) {
  const fields = validateTaskFields(body, false)
  if (Object.keys(fields).length === 0) {
    invalidTask('At least one supported task field is required')
  }
  return fields
}

function parsePositiveInteger(value, label, defaultValue) {
  if (value === undefined) {
    return defaultValue
  }
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    invalidTask(`${label} must be a positive integer`)
  }

  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed)) {
    invalidTask(`${label} is outside the supported range`)
  }
  return parsed
}

export function validateTaskListQuery(query) {
  requireObject(query, 'Query parameters')
  rejectUnknownFields(query, LIST_QUERY_FIELDS, 'query parameters')

  const page = parsePositiveInteger(query.page, 'Page', 1)
  const requestedLimit = parsePositiveInteger(query.limit, 'Limit', 10)
  const limit = Math.min(requestedLimit, 100)
  const status = validateEnum(query.status, TASK_STATUSES, 'status')
  const priority = validateEnum(query.priority, TASK_PRIORITIES, 'priority')
  const sortBy = query.sortBy === undefined ? 'createdAt' : query.sortBy
  const order = query.order === undefined ? 'desc' : query.order

  if (!['createdAt', 'dueDate'].includes(sortBy)) {
    invalidTask('Sort field must be createdAt or dueDate')
  }
  if (!['asc', 'desc'].includes(order)) {
    invalidTask('Sort order must be asc or desc')
  }
  if (query.search !== undefined && typeof query.search !== 'string') {
    invalidTask('Search must be a string')
  }

  const search = typeof query.search === 'string' ? query.search.trim() : ''
  const skip = (page - 1) * limit
  if (!Number.isSafeInteger(skip)) {
    invalidTask('Page is outside the supported range')
  }

  return {
    page,
    limit,
    skip,
    sortBy,
    sortOrder: order === 'asc' ? 1 : -1,
    status,
    priority,
    search,
  }
}

export function validateTaskId(value) {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
    throw new HttpError(400, 'INVALID_TASK_ID', 'Task ID must be a valid MongoDB ObjectId')
  }
  return value
}
