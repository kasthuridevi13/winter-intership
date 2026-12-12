import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, CircleMarker, Popup, useMapEvents } from 'react-leaflet';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { api, API, socket } from './api.js';

const STEPS = ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved', 'Verified'];
const NEXT = { 'Submitted': 'Under Review', 'Under Review': 'Assigned', 'Assigned': 'In Progress', 'In Progress': 'Resolved', 'Reopened': 'Under Review' };
const CENTER = [10.6609, 77.0048]; // Pollachi; change to your city

function Login({ onAuth }) {
  const [mode, setMode] = useState('login'); const [f, setF] = useState({}); const [err, setErr] = useState('');
  const go = async e => { e.preventDefault(); try { const r = await api('/auth/' + mode, { method: 'POST', body: f }); localStorage.setItem('token', r.token); onAuth(r.user); } catch (x) { setErr(x.message); } };
  const set = k => e => setF({ ...f, [k]: e.target.value });
  return <main><h1>Report it. Track it. See it fixed.</h1>
    <form onSubmit={go}>{mode === 'register' && <label>Name<input required onChange={set('name')} /></label>}
      <label>Email<input type="email" required onChange={set('email')} /></label>
      <label>Password<input type="password" required minLength={6} onChange={set('password')} /></label>
      {err && <p className="err" role="alert">{err}</p>}
      <button>{mode === 'login' ? 'Log in' : 'Create account'}</button>
      <button type="button" className="ghost" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}</button></form></main>;
}

function Pick({ pos, setPos }) { useMapEvents({ click: e => setPos([e.latlng.lat, e.latlng.lng]) }); return pos ? <Marker position={pos} /> : null; }

function Report({ done }) {
  const [pos, setPos] = useState(null); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  useEffect(() => { navigator.geolocation?.getCurrentPosition(p => setPos([p.coords.latitude, p.coords.longitude])); }, []);
  const submit = async e => {
    e.preventDefault(); setErr(''); if (!pos) return setErr('Tap the map to set the issue location.');
    const fd = new FormData(e.target); fd.set('lat', pos[0]); fd.set('lng', pos[1]); fd.set('anonymous', fd.get('anonymous') === 'on');
    try { const r = await api('/complaints', { method: 'POST', form: fd }); e.target.reset();
      setMsg(`Complaint ${r.complaint.complaintId} filed as ${r.complaint.category} (${r.complaint.priority} priority).` + (r.duplicateOf ? ` It was grouped with existing report ${r.duplicateOf}.` : '')); done(); } catch (x) { setErr(x.message); }
  };
  return <form onSubmit={submit}><h2>Report an issue</h2>
    <label>Title<input name="title" required /></label>
    <label>What is wrong?<textarea name="description" rows={3} required /></label>
    <label>Address or landmark<input name="address" /></label>
    <label>Photo<input type="file" name="image" accept="image/*" /></label>
    <div className="map"><MapContainer center={pos || CENTER} zoom={14} style={{ height: '100%' }}><TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" /><Pick pos={pos} setPos={setPos} /></MapContainer></div>
    <label className="row"><input type="checkbox" name="anonymous" style={{ width: 'auto' }} /> Hide my name from officials</label>
    {err && <p className="err" role="alert">{err}</p>}{msg && <p role="status">{msg}</p>}<button>Submit report</button></form>;
}

function Card({ c, user, reload, workers }) {
  const [note, setNote] = useState('');
  useEffect(() => { socket.emit('watch', c._id); const h = d => d.id === c._id && reload(); socket.on('status', h); return () => socket.off('status', h); }, [c._id]);
  const step = (status, extra = {}) => async e => {
    const fd = new FormData(); fd.set('status', status); Object.entries(extra).forEach(([k, v]) => fd.set(k, v));
    const file = document.getElementById('f' + c._id)?.files[0]; if (file) fd.set('afterImage', file);
    try { await api(`/complaints/${c._id}/status`, { method: 'PATCH', form: fd }); reload(); } catch (x) { alert(x.message); }
  };
  const [w, setW] = useState('');
  const idx = STEPS.indexOf(c.status); const staff = ['officer', 'worker', 'admin'].includes(user.role);
  const next = NEXT[c.status];
  return <div className="item"><div className={'bar ' + c.priority} />
    <div><strong>{c.title}</strong> <span className="tag">{c.category}</span> <span className="tag">{c.priority} · {c.priorityScore}</span>
      {c.duplicateCount > 0 && <span className="tag">{c.duplicateCount} duplicate reports</span>}
      <div className="muted">{c.complaintId} · {c.department?.name || 'Unassigned'} · {c.address}</div>
      <div className="steps" aria-label={'Status: ' + c.status}>{STEPS.map((s, i) => <span key={s} className={i <= idx ? 'done' : ''} title={s} />)}</div>
      <div>{c.status}{c.worker && ` · ${c.worker.name}`}</div>
      {c.image && <img src={API + c.image} alt="Reported issue" height="70" />}
      {c.resolution?.afterImage && <img src={API + c.resolution.afterImage} alt="After repair" height="70" />}
      {staff && next && <div className="row" style={{ marginTop: '.5rem' }}>
        {next === 'Assigned' && <select value={w} onChange={e => setW(e.target.value)}><option value="">Choose worker</option>{workers.map(x => <option key={x._id} value={x._id}>{x.name}</option>)}</select>}
        {next === 'Resolved' && <><input id={'f' + c._id} type="file" accept="image/*" aria-label="After photo" /><input placeholder="Completion note" value={note} onChange={e => setNote(e.target.value)} /></>}
        <button onClick={step(next, { workerId: w, note })}>Mark as {next}</button></div>}
      {user.role === 'citizen' && c.status === 'Resolved' && <div className="row"><button onClick={() => api(`/complaints/${c._id}/feedback`, { method: 'POST', body: { rating: 5 } }).then(reload)}>Confirm fixed</button>
        <button className="ghost" onClick={() => api(`/complaints/${c._id}/feedback`, { method: 'POST', body: { reopen: true } }).then(reload)}>Not fixed, reopen</button></div>}
    </div></div>;
}

function Dashboard() {
  const [a, setA] = useState(null); useEffect(() => { api('/analytics').then(setA); }, []);
  if (!a) return <p>Loading…</p>; const open = a.byStatus.filter(s => !['Verified'].includes(s._id)).reduce((x, y) => x + y.n, 0);
  const col = { Critical: '#b3261e', High: '#c98a00', Medium: '#1d6b58', Low: '#7a8b86' };
  return <><div className="stats"><div><b>{a.total}</b>Total complaints</div><div><b>{open}</b>Not yet verified</div><div><b>{a.avgResolutionHours ?? '–'}</b>Avg hours to resolve</div></div>
    <div className="grid2"><div><h3>By category</h3><ResponsiveContainer height={220}><BarChart data={a.byCategory.map(x => ({ name: x._id, n: x.n }))}><XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="n" fill="#1d6b58" /></BarChart></ResponsiveContainer></div>
      <div><h3>Department workload</h3><ResponsiveContainer height={220}><BarChart data={a.byDept}><XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="n" fill="#c98a00" /></BarChart></ResponsiveContainer></div></div>
    <h3>Complaint heatmap</h3><div className="map"><MapContainer center={CENTER} zoom={13} style={{ height: '100%' }}><TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {a.points.map(p => <CircleMarker key={p._id} center={[p.location.coordinates[1], p.location.coordinates[0]]} radius={8 + p.duplicateCount * 2} pathOptions={{ color: col[p.priority], fillOpacity: .45 }}><Popup>{p.title} ({p.category})</Popup></CircleMarker>)}</MapContainer></div></>;
}

export default function App() {
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem('user')); } catch { return null; } });
  const [tab, setTab] = useState(''); const [list, setList] = useState([]); const [workers, setWorkers] = useState([]);
  const auth = u => { localStorage.setItem('user', JSON.stringify(u)); setUser(u); };
  const reload = () => api('/complaints').then(setList).catch(() => {});
  useEffect(() => { if (!user) return; setTab(user.role === 'citizen' ? 'report' : 'queue'); reload(); if (['officer', 'admin'].includes(user.role)) api('/users/workers').then(setWorkers); socket.on('complaint:update', reload); return () => socket.off('complaint:update', reload); }, [user]);
  if (!user) return <Login onAuth={auth} />;
  const tabs = user.role === 'citizen' ? [['report', 'Report an issue'], ['mine', 'My complaints']] : [['queue', user.role === 'worker' ? 'My tasks' : 'Complaint queue'], ...(user.role !== 'worker' ? [['dash', 'Analytics']] : [])];
  return <><header><b>CivicLens</b><nav>{tabs.map(([k, l]) => <button key={k} className={'ghost ' + (tab === k ? 'on' : '')} onClick={() => setTab(k)}>{l}</button>)}</nav>
    <span className="muted">{user.name} ({user.role})</span><button className="ghost" onClick={() => { localStorage.clear(); setUser(null); }}>Log out</button></header>
    <main>{tab === 'report' && <Report done={reload} />}{tab === 'dash' && <Dashboard />}
      {['mine', 'queue'].includes(tab) && (list.length ? list.map(c => <Card key={c._id} c={c} user={user} reload={reload} workers={workers} />) : <p className="muted">No complaints yet.</p>)}</main></>;
}
