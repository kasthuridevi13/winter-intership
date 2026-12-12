import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { Logo } from '../components/layout/Navbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { errMsg, fieldErrors } from '../api/client.js';

const PERKS = ['Photo or text → textured 3D model', 'Print-readiness score & auto-orientation', 'STL · OBJ · GLB export, real-world scale', 'Send to OctoPrint / Klipper printers'];

function Shell({ title, subtitle, children, footer }) {
  return (
    <div className="auth">
      <div className="auth-side">
        <Logo />
        <h2>Turn <span className="grad-text">any photo</span> into a printable object.</h2>
        <p className="muted">Secure workspace for your models, printers and share links.</p>
        <ul>{PERKS.map((p) => <li key={p}><Check size={18} />{p}</li>)}</ul>
      </div>
      <div className="auth-form-wrap">
        <motion.div className="card auth-card" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <h1>{title}</h1>
          <p className="muted" style={{ marginBottom: 24 }}>{subtitle}</p>
          {children}
          <p className="center muted" style={{ marginTop: 22, fontSize: 14 }}>{footer}</p>
        </motion.div>
      </div>
    </div>
  );
}

function PasswordInput({ value, onChange, autoComplete, placeholder = '••••••••' }) {
  const [show, setShow] = useState(false);
  return (
    <div className="input-wrap">
      <input className="input" type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} placeholder={placeholder} required />
      <button type="button" className="eye" onClick={() => setShow((s) => !s)} aria-label="Toggle password">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
    </div>
  );
}

function strength(p) {
  let s = 0;
  if (p.length >= 8) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 14) s++;
  return s;
}

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await login(f); nav(loc.state?.from || '/studio', { replace: true }); } catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  return (
    <Shell title="Welcome back" subtitle="Sign in to your workspace." footer={<>New here? <Link to="/register">Create an account</Link></>}>
      <form className="stack" onSubmit={submit}>
        <div className="field"><label>Email</label><div className="input-wrap"><input className="input" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="you@example.com" required /></div></div>
        <div className="field"><label>Password</label><PasswordInput value={f.password} onChange={(v) => setF({ ...f, password: v })} autoComplete="current-password" /></div>
        {err && <div className="field-error" role="alert">{err}</div>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? <span className="spinner" /> : <Lock size={16} />} Sign in</button>
      </form>
    </Shell>
  );
}

export function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const [fe, setFe] = useState({});
  const [busy, setBusy] = useState(false);
  const score = useMemo(() => strength(f.password), [f.password]);
  const colors = ['#ff6b7d', '#f2994a', '#d6b370', '#6fcf97'];

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr(''); setFe({});
    try { await register(f); nav('/studio', { replace: true }); } catch (x) { setErr(errMsg(x)); setFe(fieldErrors(x)); } finally { setBusy(false); }
  };
  return (
    <Shell title="Create your account" subtitle="Start turning photos into prints." footer={<>Already registered? <Link to="/login">Sign in</Link></>}>
      <form className="stack" onSubmit={submit}>
        <div className="field"><label>Full name</label><input className="input" autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ada Lovelace" required minLength={2} />{fe.name && <span className="field-error">{fe.name}</span>}</div>
        <div className="field"><label>Email</label><input className="input" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="you@example.com" required />{fe.email && <span className="field-error">{fe.email}</span>}</div>
        <div className="field"><label>Password</label>
          <PasswordInput value={f.password} onChange={(v) => setF({ ...f, password: v })} autoComplete="new-password" placeholder="8+ chars, upper, lower, number" />
          <div className="strength">{[0, 1, 2, 3].map((i) => <i key={i} style={{ background: i < score ? colors[score - 1] : undefined }} />)}</div>
          {fe.password && <span className="field-error">{fe.password}</span>}
        </div>
        {err && !Object.keys(fe).length && <div className="field-error" role="alert">{err}</div>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? <span className="spinner" /> : <User size={16} />} Create account</button>
        <p className="hint center"><Mail size={12} style={{ verticalAlign: -2 }} /> Passwords are hashed with bcrypt; sessions use httpOnly cookies.</p>
      </form>
    </Shell>
  );
}
