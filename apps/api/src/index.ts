import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { clerkMiddleware } from '@clerk/express'
import { healthRouter } from './routes/health'

const app = express()
const PORT = process.env.PORT ?? 3001

// ── Middleware ────────────────────────────────────────────────────────────────

app.use(cors({
  origin: process.env.WEB_URL ?? 'http://localhost:5173',
  credentials: true,
}))

app.use(express.json())

// Attaches auth state to every request — does not block unauthenticated requests
app.use(clerkMiddleware())

// ── Routes ────────────────────────────────────────────────────────────────────

app.use('/api/health', healthRouter)

// 404
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' })
})

// Error handler
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err)
  res.status(500).json({ error: 'Internal server error' })
})

// ── Start ─────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`)
})
