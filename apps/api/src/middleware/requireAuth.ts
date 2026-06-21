import { requireAuth as clerkRequireAuth, getAuth } from '@clerk/express'
import type { Request, Response, NextFunction } from 'express'

// Blocks unauthenticated requests. Use on any protected route.
export const requireAuth = clerkRequireAuth()

type Role = 'admin' | 'employee'

// Blocks requests where the Clerk user does not have one of the required roles.
// Must be used after requireAuth.
export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const auth = getAuth(req)
    const role = auth.sessionClaims?.metadata?.role as Role | undefined

    if (!role || !roles.includes(role)) {
      res.status(403).json({ error: 'Forbidden' })
      return
    }

    next()
  }
}
