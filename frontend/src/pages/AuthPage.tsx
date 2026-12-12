import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, ErrorNote, Field, Input } from '../components/ui';
import { useAuth } from '../lib/auth';

/** One form for both /login and /register: registering only adds a name field and signs you in afterwards. */
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const isRegister = mode === 'register';
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (isRegister) await register(form.name, form.email, form.password);
      else await login(form.email, form.password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-5xl items-center gap-10 px-4 py-10 md:grid-cols-[1.1fr_1fr]">
      <section>
        <p className="font-display text-2xl font-bold text-brand">Boxoffice</p>
        <h1 className="mt-6 text-5xl font-bold leading-[1.02] sm:text-6xl">Your seat is waiting.</h1>
        <p className="mt-4 max-w-md text-lg text-muted">Browse concerts, conferences, matches and plays, then book the number of tickets you need in a few taps.</p>
      </section>

      <form onSubmit={submit} className="space-y-4 rounded-2xl bg-card p-6 shadow-sm ring-1 ring-line">
        <h2 className="text-2xl font-semibold">{isRegister ? 'Create your account' : 'Log in'}</h2>
        {isRegister && <Field label="Full name"><Input required autoComplete="name" value={form.name} onChange={set('name')} /></Field>}
        <Field label="Email"><Input required type="email" autoComplete="email" value={form.email} onChange={set('email')} /></Field>
        <Field label="Password" hint={isRegister ? 'At least 8 characters' : undefined}>
          <Input required type="password" minLength={isRegister ? 8 : undefined} autoComplete={isRegister ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}</Button>
        <p className="text-center text-sm text-muted">
          {isRegister ? 'Already have an account?' : 'New here?'}{' '}
          <Link className="font-semibold text-brand underline-offset-4 hover:underline" to={isRegister ? '/login' : '/register'}>
            {isRegister ? 'Log in' : 'Create an account'}
          </Link>
        </p>
      </form>
    </main>
  );
}
