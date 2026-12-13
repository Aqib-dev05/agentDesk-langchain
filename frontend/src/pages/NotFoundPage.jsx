import { Compass } from 'lucide-react'
import { Link } from 'react-router'
import { Button, EmptyState } from '../components/ui.jsx'

export default function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      description="The page you are looking for doesn't exist or has moved."
      action={
        <Link to="/">
          <Button>Go to dashboard</Button>
        </Link>
      }
    />
  )
}
