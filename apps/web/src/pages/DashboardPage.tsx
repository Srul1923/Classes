import { useUser, useClerk } from '@clerk/clerk-react'

export default function DashboardPage() {
  const { user } = useUser()
  const { signOut } = useClerk()

  return (
    <div className="min-h-screen bg-gray-50 p-8" dir="rtl">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Ice Peaks — ניהול חוגים</h1>
          <button
            onClick={() => signOut()}
            className="text-sm text-gray-500 hover:text-gray-700 underline"
          >
            התנתק
          </button>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-4">
          <p className="text-gray-600 text-sm mb-1">מחובר בתור</p>
          <p className="font-medium">{user?.primaryEmailAddress?.emailAddress}</p>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 text-center">
          <p className="text-amber-800 font-medium">Phase 0 — תשתית בלבד</p>
          <p className="text-amber-600 text-sm mt-1">
            Auth עובד. DB מחובר. ממשק הניהול ייבנה ב-Phase 2.
          </p>
        </div>
      </div>
    </div>
  )
}
