import mongoose from 'mongoose'

export const TASK_STATUSES = Object.freeze(['todo', 'in-progress', 'completed'])
export const TASK_PRIORITIES = Object.freeze(['low', 'medium', 'high'])

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: 'todo',
      required: true,
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: 'medium',
      required: true,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
  },
  { timestamps: true },
)

taskSchema.index({ owner: 1, createdAt: -1 })
taskSchema.index({ owner: 1, dueDate: 1 })
taskSchema.index({ title: 'text', description: 'text' })

const Task = mongoose.models.Task || mongoose.model('Task', taskSchema)

export default Task
