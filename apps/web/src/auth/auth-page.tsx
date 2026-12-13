import { useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { api, apiError } from '../api/client';
import { Icon } from '../ui/icon';
import { Notice } from '../ui/feedback';
import { useSession, type User } from './session';

export function AuthPage({ register = false }: { register?: boolean }) {
  const { session, signIn } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const requested: unknown = location.state?.from;
  const destination =
    typeof requested === 'string' && /^\/(?!\/)/.test(requested)
      ? requested
      : '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>(
    {},
  );
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const title = register ? 'Create account' : 'Sign in';

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    const validation = {
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ? undefined
        : 'Enter a valid email address.',
      password:
        password.length < 8 || new TextEncoder().encode(password).length > 72
          ? 'Use at least 8 characters and no more than 72 UTF-8 bytes.'
          : undefined,
    };
    setErrors(validation);
    setError('');
    if (validation.email || validation.password) return;

    inFlight.current = true;
    setPending(true);
    try {
      const body = { email: email.trim(), password };
      if (register) {
        await api.post('/auth/register', body);
        navigate('/login', {
          replace: true,
          state: { from: destination, registered: true },
        });
      } else {
        const { data } = await api.post<{
          token: string;
          user: User;
          expiresIn: number;
        }>('/auth/login', body);
        signIn(data);
        navigate(destination, { replace: true });
      }
    } catch (failure) {
      setError(apiError(failure));
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  if (session) return <Navigate to={destination} replace />;

  return (
    <div className="wrap access-layout">
      <aside className="access-art">
        <Icon name="ticket" />
        <p className="eyebrow">The good kind of plans</p>
        <h2>Life happens on the other side of the ticket.</h2>
        <p>
          Find your next night out, a new favourite artist, or a room full of
          ideas.
        </p>
      </aside>
      <section className="surface auth-card">
        <p className="eyebrow">
          {register ? 'Your first ticket starts here' : 'Welcome back'}
        </p>
        <h1>{title}</h1>
        {!register && location.state?.registered && (
          <Notice kind="success">Account created. You can now sign in.</Notice>
        )}
        {!register && location.state?.from && !location.state?.registered && (
          <p className="subtle">Sign in to continue.</p>
        )}
        <form
          className="form-stack"
          noValidate
          onSubmit={(event) => void submit(event)}
        >
          <div className="field">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            {errors.email && (
              <p className="field-error" id="email-error">
                {errors.email}
              </p>
            )}
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <div className="password-field">
              <input
                id="password"
                type={visible ? 'text' : 'password'}
                autoComplete={register ? 'new-password' : 'current-password'}
                value={password}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? 'password-error' : undefined
                }
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button
                className="button button--secondary"
                type="button"
                aria-label={visible ? 'Hide password' : 'Show password'}
                aria-pressed={visible}
                onClick={() => setVisible(!visible)}
              >
                <Icon name="eye" />
              </button>
            </div>
            {errors.password && (
              <p className="field-error" id="password-error">
                {errors.password}
              </p>
            )}
          </div>
          {error && <Notice kind="error">{error}</Notice>}
          <button
            type="submit"
            className="button button--primary"
            disabled={pending}
          >
            {pending ? (register ? 'Creating account…' : 'Signing in…') : title}{' '}
            <Icon name="arrow" />
          </button>
        </form>
        <p className="subtle">
          {register ? 'Already have an account? ' : 'New to Eventora? '}
          <Link
            key={title}
            to={register ? '/login' : '/register'}
            state={{ from: requested }}
          >
            {register ? 'Sign in' : 'Create account'}
          </Link>
        </p>
      </section>
    </div>
  );
}
