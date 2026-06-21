import { Routes, Route, Navigate } from 'react-router-dom'
import { SignIn, SignedIn, SignedOut } from '@clerk/clerk-react'
import DashboardPage from './pages/DashboardPage'

export default function App() {
  return (
    <Routes>
      <Route
        path="/sign-in"
        element={
          <div className="min-h-screen flex items-center justify-center bg-gray-50">
            <SignIn routing="path" path="/sign-in" />
          </div>
        }
      />

      <Route
        path="/*"
        element={
          <>
            <SignedOut>
              <Navigate to="/sign-in" replace />
            </SignedOut>
            <SignedIn>
              <DashboardPage />
            </SignedIn>
          </>
        }
      />
    </Routes>
  )
}
