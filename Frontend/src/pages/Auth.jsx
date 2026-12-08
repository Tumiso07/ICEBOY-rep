import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { errorMessage, fieldErrors } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Field } from '../components/ui';

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="container-x pt-20 sm:pt-28">
      <div className="mx-auto max-w-md">
        <h1 className="h-page text-center">{title}</h1>
        <p className="mt-4 text-center text-[14px] text-muted">{subtitle}</p>
        <div className="mt-12">{children}</div>
      </div>
    </div>
  );
}

export function Login() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/account';
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to={user.role === 'ADMIN' && from === '/account' ? '/admin' : from} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) return setError('Enter your email and password.');
    setLoading(true);
    setError('');
    try {
      const u = await login(form.email, form.password);
      navigate(u.role === 'ADMIN' && from === '/account' ? '/admin' : from, { replace: true });
    } catch (err) {
      if (err?.response?.data?.reason === 'EMAIL_NOT_VERIFIED') {
        return navigate('/verify-email', { state: { email: form.email.trim().toLowerCase(), from, resendIn: 60 } });
      }
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Sign in" subtitle="Access your orders and check out faster.">
      <form onSubmit={submit} className="space-y-5" noValidate>
        {error && <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</div>}
        <Field label="Email"><input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" /></Field>
        <Field label="Password"><input type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input" /></Field>
        <button disabled={loading} className="btn-dark w-full">{loading ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <div className="mt-12 space-y-3 border-t border-line pt-8 text-center text-[13px] text-muted">
        <p>New to ICE BOY? <Link to="/register" state={location.state} className="link text-ink">Create an account</Link></p>
        <p>Checking an order? <Link to="/track-order" className="link text-ink">Track your order</Link></p>
      </div>
    </AuthShell>
  );
}

export function Register() {
  const { register, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/account';
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to={from} replace />;

  const validate = () => {
    const e = {};
    if (form.name.trim().length < 2) e.name = 'Please enter your name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Enter a valid email address.';
    if (form.password.length < 8) e.password = 'Use at least 8 characters.';
    else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) e.password = 'Include at least one letter and one number.';
    if (form.confirm !== form.password) e.confirm = 'Passwords do not match.';
    return e;
  };

  const submit = async (e) => {
    e.preventDefault();
    const v = validate();
    setErrors(v);
    if (Object.keys(v).length) return;
    setLoading(true);
    setError('');
    try {
      const r = await register({ name: form.name, email: form.email, phone: form.phone, password: form.password });
      navigate('/verify-email', { state: { email: r.email, from, resendIn: r.resendIn } });
    } catch (err) {
      setError(errorMessage(err));
      setErrors(fieldErrors(err));
      setLoading(false);
    }
  };

  const f = (k, props = {}) => <input value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className={`input ${errors[k] ? 'input-error' : ''}`} {...props} />;

  return (
    <AuthShell title="Create account" subtitle="Faster checkout and your full order history.">
      <form onSubmit={submit} className="space-y-5" noValidate>
        {error && <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</div>}
        <Field label="Full name" error={errors.name}>{f('name', { autoComplete: 'name' })}</Field>
        <Field label="Email" error={errors.email}>{f('email', { type: 'email', autoComplete: 'email' })}</Field>
        <Field label="Phone (optional)" error={errors.phone}>{f('phone', { type: 'tel', autoComplete: 'tel' })}</Field>
        <Field label="Password" error={errors.password} hint="At least 8 characters, with letters and numbers.">{f('password', { type: 'password', autoComplete: 'new-password' })}</Field>
        <Field label="Confirm password" error={errors.confirm}>{f('confirm', { type: 'password', autoComplete: 'new-password' })}</Field>
        <button disabled={loading} className="btn-dark w-full">{loading ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="mt-12 border-t border-line pt-8 text-center text-[13px] text-muted">
        Already have an account? <Link to="/login" state={location.state} className="link text-ink">Sign in</Link>
      </p>
    </AuthShell>
  );
}

export function VerifyEmail() {
  const { verifyEmail, resendCode, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email;
  const from = location.state?.from || '/account';
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(location.state?.resendIn ?? 60);
  const inputs = useRef([]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    inputs.current[0]?.focus();
  }, []);

  if (user) return <Navigate to={from} replace />;
  if (!email) return <Navigate to="/register" replace />;

  const submit = async (code) => {
    if (code.length !== 6) return setError('Enter the 6-digit code.');
    setLoading(true);
    setError('');
    setNotice('');
    try {
      await verifyEmail(email, code);
      navigate(from, { replace: true, state: { welcome: true } });
    } catch (err) {
      setError(errorMessage(err));
      setDigits(['', '', '', '', '', '']);
      setLoading(false);
      inputs.current[0]?.focus();
    }
  };

  const setAt = (i, value) => {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[i] = '';
      return setDigits(next);
    }
    // Typing one digit fills this box; pasting a whole code fills from here onward.
    const next = [...digits];
    clean.slice(0, 6 - i).split('').forEach((d, k) => (next[i + k] = d));
    setDigits(next);
    const filled = Math.min(i + clean.length, 5);
    inputs.current[filled]?.focus();
    if (next.every(Boolean)) submit(next.join(''));
  };

  const onKeyDown = (i, e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
    if (e.key === 'ArrowLeft' && i > 0) inputs.current[i - 1]?.focus();
    if (e.key === 'ArrowRight' && i < 5) inputs.current[i + 1]?.focus();
  };

  const resend = async () => {
    setError('');
    setNotice('');
    try {
      const r = await resendCode(email);
      setNotice(r.message);
      setCooldown(r.resendIn ?? 60);
      setDigits(['', '', '', '', '', '']);
      inputs.current[0]?.focus();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <AuthShell title="Verify your email" subtitle={<>We sent a 6-digit code to <span className="text-ink">{email}</span>. It expires in 10 minutes.</>}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(digits.join(''));
        }}
        className="space-y-8"
        noValidate
      >
        {error && <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</div>}
        {notice && <div className="border border-line bg-frost px-4 py-3 text-sm text-ink" role="status">{notice}</div>}
        <div className="flex justify-center gap-2 sm:gap-3" role="group" aria-label="Verification code">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => (inputs.current[i] = el)}
              value={d}
              onChange={(e) => setAt(i, e.target.value)}
              onKeyDown={(e) => onKeyDown(i, e)}
              onFocus={(e) => e.target.select()}
              inputMode="numeric"
              autoComplete={i === 0 ? 'one-time-code' : 'off'}
              maxLength={6}
              disabled={loading}
              aria-label={`Digit ${i + 1}`}
              className={`h-14 w-11 rounded-md border bg-white text-center font-display text-2xl text-ink focus:border-ink focus:outline-none sm:h-16 sm:w-12 ${error ? 'border-red-300' : 'border-line'}`}
            />
          ))}
        </div>
        <button disabled={loading} className="btn-dark w-full">{loading ? 'Verifying…' : 'Verify email'}</button>
      </form>
      <div className="mt-12 space-y-3 border-t border-line pt-8 text-center text-[13px] text-muted">
        <p>
          Didn't get it? Check your spam folder or{' '}
          {cooldown > 0 ? (
            <span>resend in {cooldown}s</span>
          ) : (
            <button type="button" onClick={resend} className="link text-ink">send a new code</button>
          )}
          .
        </p>
        <p>Wrong email? <Link to="/register" className="link text-ink">Start again</Link></p>
      </div>
    </AuthShell>
  );
}
