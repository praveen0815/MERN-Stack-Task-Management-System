import express from 'express'
import cors from 'cors'
import authRouter from './routes/auth.routes.js'
import healthRouter from './routes/health.routes.js'
import taskRouter from './routes/task.routes.js'
import { errorHandler } from './middleware/error.middleware.js'

const app = express()

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  credentials: true,
}))
app.use(express.json())
app.use('/api/v1/health', healthRouter)
app.use('/api/v1/auth', authRouter)
app.use('/api/v1/tasks', taskRouter)
app.use(errorHandler)

export default app
