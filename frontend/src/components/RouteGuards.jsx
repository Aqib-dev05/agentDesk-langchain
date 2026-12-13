import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../context/hooks.js'
import { Button, ErrorState, Spinner } from './ui.jsx'

export function ProtectedRoute() {
  const { status, retry } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner label="Loading your workspace" />
      </div>
    )
  }

  if (status === 'unreachable') {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md items-center px-4">
        <div className="w-full">
          <ErrorState error={new Error('Cannot reach the server. Check that the backend is running.')} />
          <div className="mt-4 text-center">
            <Button onClick={retry}>Reload</Button>
          </div>
        </div>
      </div>
    )
  }

  if (status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }

  return <Outlet />
}

// Login/register: signed-in users get sent on to the app.
export function PublicRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner />
      </div>
    )
  }
  if (status === 'authenticated') {
    return <Navigate to={location.state?.from ?? '/'} replace />
  }
  return <Outlet />
}
