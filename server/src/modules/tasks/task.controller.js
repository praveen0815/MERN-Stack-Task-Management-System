import { HttpError } from '../../middleware/error.middleware.js'
import {
  createTaskForOwner,
  deleteTaskForOwner,
  findTaskForOwner,
  listTasksForOwner,
  updateTaskForOwner,
} from './task.service.js'
import {
  validateCreateTask,
  validateTaskId,
  validateTaskListQuery,
  validateTaskUpdate,
} from './task.validation.js'

function taskNotFound() {
  return new HttpError(404, 'TASK_NOT_FOUND', 'Task not found')
}

function toTaskResponse(task) {
  return {
    id: String(task._id ?? task.id),
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate == null
      ? null
      : new Date(task.dueDate).toISOString().slice(0, 10),
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  }
}

export async function createTask(request, response) {
  const fields = validateCreateTask(request.body)
  const task = await createTaskForOwner(request.auth.userId, fields)

  response.status(201).json({ success: true, data: { task: toTaskResponse(task) } })
}

export async function listTasks(request, response) {
  const options = validateTaskListQuery(request.query)
  const result = await listTasksForOwner(request.auth.userId, options)

  response.status(200).json({
    success: true,
    data: {
      tasks: result.tasks.map(toTaskResponse),
      pagination: result.pagination,
    },
  })
}

export async function getTask(request, response) {
  const taskId = validateTaskId(request.params.id)
  const task = await findTaskForOwner(request.auth.userId, taskId)
  if (!task) {
    throw taskNotFound()
  }

  response.status(200).json({ success: true, data: { task: toTaskResponse(task) } })
}

export async function updateTask(request, response) {
  const taskId = validateTaskId(request.params.id)
  const fields = validateTaskUpdate(request.body)
  const task = await updateTaskForOwner(request.auth.userId, taskId, fields)
  if (!task) {
    throw taskNotFound()
  }

  response.status(200).json({ success: true, data: { task: toTaskResponse(task) } })
}

export async function deleteTask(request, response) {
  const taskId = validateTaskId(request.params.id)
  const task = await deleteTaskForOwner(request.auth.userId, taskId)
  if (!task) {
    throw taskNotFound()
  }

  response.status(200).json({
    success: true,
    data: { message: 'Task deleted successfully' },
  })
}
