import Task from '../../models/Task.js'

function buildTaskFilter(ownerId, { status, priority, search }) {
  const filter = { owner: ownerId }

  if (status) {
    filter.status = status
  }
  if (priority) {
    filter.priority = priority
  }
  if (search) {
    filter.$text = { $search: search }
  }

  return filter
}

export function createTaskForOwner(ownerId, fields) {
  return Task.create({ ...fields, owner: ownerId })
}

export async function listTasksForOwner(ownerId, options) {
  const filter = buildTaskFilter(ownerId, options)
  const [tasks, totalRecords] = await Promise.all([
    Task.find(filter)
      .sort({ [options.sortBy]: options.sortOrder })
      .skip(options.skip)
      .limit(options.limit)
      .lean(),
    Task.countDocuments(filter),
  ])

  return {
    tasks,
    pagination: {
      totalRecords,
      totalPages: Math.ceil(totalRecords / options.limit),
      currentPage: options.page,
      pageSize: options.limit,
    },
  }
}

export function findTaskForOwner(ownerId, taskId) {
  return Task.findOne({ _id: taskId, owner: ownerId }).lean()
}

export function updateTaskForOwner(ownerId, taskId, fields) {
  return Task.findOneAndUpdate(
    { _id: taskId, owner: ownerId },
    { $set: fields },
    { new: true, runValidators: true },
  ).lean()
}

export function deleteTaskForOwner(ownerId, taskId) {
  return Task.findOneAndDelete({ _id: taskId, owner: ownerId }).lean()
}
