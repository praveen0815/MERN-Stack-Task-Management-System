import 'dotenv/config'
import app from './app.js'
import { connectToDatabase } from './config/database.js'
import { getAuthConfig } from './config/auth.js'

const port = Number(process.env.PORT) || 5000

async function startServer() {
  getAuthConfig()
  await connectToDatabase()

  app.listen(port, () => {
    console.log(`TaskFlow API listening on port ${port}`)
  })
}

startServer().catch((error) => {
  console.error(`TaskFlow API startup failed: ${error.name}`)
  process.exitCode = 1
})
