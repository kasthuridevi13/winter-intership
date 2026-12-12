import { useEffect, useState } from 'react';
import { CheckCircle2, LogOut, Plug, Plus, Printer, ShieldCheck, Trash2 } from 'lucide-react';
import { authApi, printerApi } from '../api/endpoints.js';
import { errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function Settings() {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [printers, setPrinters] = useState([]);
  const [pf, setPf] = useState({ name: '', type: 'octoprint', baseUrl: 'http://octopi.local', apiKey: '' });

  const load = () => printerApi.list().then(setPrinters).catch(() => {});
  useEffect(() => { load(); }, []);

  const wrap = (fn, ok) => async (e) => { e?.preventDefault?.(); try { await fn(); if (ok) toast.success(ok); } catch (x) { toast.error(errMsg(x)); } };

  return (
    <div className="page"><div className="container" style={{ maxWidth: 900 }}>
      <div className="page-head"><div className="eyebrow">Account</div><h1>Settings</h1></div>
      <div className="stack" style={{ gap: 22 }}>
        <form className="card stack" onSubmit={wrap(async () => { const r = await authApi.profile({ name }); setUser(r.user); }, 'Profile saved')}>
          <div className="card-title">Profile</div>
          <div className="field"><label>Name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={50} required /></div>
          <div className="field"><label>Email</label><input className="input" value={user.email} disabled /></div>
          <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>Save profile</button>
        </form>

        <form className="card stack" onSubmit={wrap(async () => { await authApi.changePassword(pw); setPw({ currentPassword: '', newPassword: '' }); }, 'Password changed - other sessions signed out')}>
          <div className="card-title"><ShieldCheck size={14} /> Security</div>
          <div className="opt-grid">
            <div className="field"><label>Current password</label><input className="input" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required /></div>
            <div className="field"><label>New password</label><input className="input" type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required minLength={8} /></div>
          </div>
          <div className="row wrap">
            <button className="btn btn-primary">Change password</button>
            <button type="button" className="btn btn-ghost" onClick={wrap(async () => { await authApi.logoutAll(); await logout(); }, '')}><LogOut size={16} /> Sign out everywhere</button>
          </div>
        </form>

        <div className="card stack">
          <div className="card-title"><Printer size={14} /> 3D printers</div>
          {printers.map((p) => (
            <div key={p.id} className="printer-item">
              <Printer size={20} color="#d6b370" />
              <div className="grow"><b>{p.name}</b><div className="faint" style={{ fontSize: 12.5 }}>{p.type} · {p.baseUrl}</div></div>
              <button className="btn btn-ghost btn-sm" onClick={wrap(async () => { const r = await printerApi.test(p.id); toast.success(`Connected: ${r.info}`); })}><Plug size={14} /> Test</button>
              <button className="btn btn-danger btn-sm btn-icon" aria-label="Remove" onClick={wrap(async () => { await printerApi.remove(p.id); load(); })}><Trash2 size={14} /></button>
            </div>
          ))}
          {!printers.length && <p className="muted">No printers yet.</p>}
          <div className="divider" style={{ margin: '4px 0' }} />
          <form className="stack" onSubmit={wrap(async () => { await printerApi.create(pf); setPf({ ...pf, name: '', apiKey: '' }); load(); }, 'Printer added')}>
            <div className="opt-grid">
              <div className="field"><label>Name</label><input className="input" value={pf.name} onChange={(e) => setPf({ ...pf, name: e.target.value })} placeholder="Ender 3 (garage)" required /></div>
              <div className="field"><label>Type</label><select className="select" value={pf.type} onChange={(e) => setPf({ ...pf, type: e.target.value })}><option value="octoprint">OctoPrint</option><option value="moonraker">Klipper / Moonraker</option></select></div>
              <div className="field"><label>Base URL</label><input className="input" value={pf.baseUrl} onChange={(e) => setPf({ ...pf, baseUrl: e.target.value })} placeholder="http://192.168.1.50" required /></div>
              <div className="field"><label>API key</label><input className="input" type="password" autoComplete="off" value={pf.apiKey} onChange={(e) => setPf({ ...pf, apiKey: e.target.value })} placeholder="Encrypted at rest (AES-256-GCM)" /></div>
            </div>
            <button className="btn btn-ghost" style={{ alignSelf: 'flex-start' }}><Plus size={16} /> Add printer</button>
            <p className="hint"><CheckCircle2 size={12} style={{ verticalAlign: -2 }} /> The backend must be able to reach the printer's network - run it locally for LAN printers.</p>
          </form>
        </div>
      </div>
    </div></div>
  );
}
