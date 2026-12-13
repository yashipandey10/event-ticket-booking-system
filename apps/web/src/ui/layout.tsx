import { Link, NavLink, Outlet } from 'react-router';
import { useSession } from '../auth/session';
import { Icon } from './icon';

export function Layout() {
  const { session, signOut } = useSession();
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="wrap site-header__inner">
          <Link className="wordmark" to={session ? '/' : '/login'}>
            <span>
              <Icon name="ticket" />
            </span>
            Eventora
          </Link>
          {session && (
            <nav className="site-nav" aria-label="Primary">
              <NavLink to="/" end>
                Discover
              </NavLink>
              <NavLink to="/bookings">My bookings</NavLink>
              {session.user.role === 'admin' && (
                <NavLink to="/admin">Admin</NavLink>
              )}
            </nav>
          )}
          {session && (
            <button
              className="button button--secondary sign-out"
              onClick={signOut}
            >
              Sign out
            </button>
          )}
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="wrap">
          <strong>Eventora</strong>
          <span>Make time for good events.</span>
        </div>
      </footer>
    </>
  );
}
