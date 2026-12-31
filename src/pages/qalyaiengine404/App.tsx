import { useAppStore } from '@/store/useAppStore'
import { ROUTES } from '@/lib/routes'
import { CinematicErrorPage } from '@/components/error/CinematicErrorPage'

export default function App() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated)
  const homeTo = isAuthenticated ? ROUTES.dashboard : ROUTES.landing

  return (
    <CinematicErrorPage
      code="404"
      title="Oops! Looks like we're lost."
      description="The page you're looking for may have been moved, deleted, or never existed."
      accentTone="blue"
      primaryAction={{
        label: 'Back to Home',
        to: homeTo,
        icon: 'home',
      }}
      secondaryAction={{
        label: 'Go Back',
        icon: 'back',
      }}
    />
  )
}
