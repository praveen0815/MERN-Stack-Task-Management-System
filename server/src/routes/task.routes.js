import { Router } from 'express'
import { requireAuthentication } from '../middleware/auth.middleware.js'
import {
  createTask,
  deleteTask,
  getTask,
  listTasks,
  updateTask,
} from '../modules/tasks/task.controller.js'

const taskRouter = Router()

taskRouter.use(requireAuthentication)
taskRouter.post('/', createTask)
taskRouter.get('/', listTasks)
taskRouter.get('/:id', getTask)
taskRouter.patch('/:id', updateTask)
taskRouter.delete('/:id', deleteTask)

export default taskRouter
