import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { EmptyState } from '../components/ui'

export default function NotFound() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <EmptyState
        icon={Compass}
        title="Page not found"
        text="The page you are looking for does not exist or was moved."
        action={<Link className="btn" to="/">Go to the home page</Link>}
      />
    </div>
  )
}
