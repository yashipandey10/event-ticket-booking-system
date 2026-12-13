import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from 'react-router';
import { AuthPage } from './auth/auth-page';
import { SessionProvider, useSession } from './auth/session';
import { Layout } from './ui/layout';
import { Notice } from './ui/feedback';

function Protected({ admin = false }: { admin?: boolean }) {
  const { session } = useSession();
  const location = useLocation();
  if (!session)
    return (
      <Navigate
        replace
        to="/login"
        state={{ from: location.pathname + location.search }}
      />
    );
  if (admin && session.user.role !== 'admin')
    return (
      <div className="wrap page">
        <Notice kind="error">Administrator access is required.</Notice>
      </div>
    );
  return <Outlet />;
}

export function App() {
  return (
    <BrowserRouter>
      <SessionProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/login" element={<AuthPage key="login" />} />
            <Route
              path="/register"
              element={<AuthPage key="register" register />}
            />
            <Route element={<Protected />}>
              <Route
                index
                element={
                  <div className="wrap page">
                    <h1>Discover events</h1>
                  </div>
                }
              />
              <Route
                path="bookings"
                element={
                  <div className="wrap page">
                    <h1>My bookings</h1>
                  </div>
                }
              />
            </Route>
            <Route element={<Protected admin />}>
              <Route
                path="admin"
                element={
                  <div className="wrap page">
                    <h1>Manage events</h1>
                  </div>
                }
              />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </SessionProvider>
    </BrowserRouter>
  );
}
