import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Box, Clock, Layers, Plus, Scale, Search, Sparkles, Star, Trash2 } from 'lucide-react';
import CountUp from '../components/ui/CountUp.jsx';
import { modelApi } from '../api/endpoints.js';
import { errMsg } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';

function Card({ m, i, onFav, onDel }) {
  const badge = m.status === 'completed' ? 'ok' : m.status === 'failed' ? 'err' : 'warn';
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.05, 0.4) }}>
      <Link to={`/models/${m.id}`} className="mcard">
        <div className="cover">
          {m.sourceCount > 0 ? <img src={modelApi.sourceUrl(m.id, 0)} alt={m.name} loading="lazy" /> : <Box size={54} className="ph" />}
          <div className="tl"><span className={`badge ${badge}`}>{m.status === 'processing' ? 'Processing…' : m.status}</span></div>
          <div className="tr">
            <button className={`round-btn ${m.favorite ? 'on' : ''}`} aria-label="Favourite" onClick={(e) => { e.preventDefault(); onFav(m); }}><Star size={15} fill={m.favorite ? 'currentColor' : 'none'} /></button>
            <button className="round-btn" aria-label="Delete" onClick={(e) => { e.preventDefault(); onDel(m); }}><Trash2 size={15} /></button>
          </div>
        </div>
        <div className="body">
          <h3>{m.name}</h3>
          <div className="row spread" style={{ marginTop: 8 }}>
            <span className="muted" style={{ fontSize: 13 }}>{m.detection?.label || (m.mode === 'text' ? 'text prompt' : '-')} · {new Date(m.createdAt).toLocaleDateString()}</span>
            {m.printability && <span className="badge">{m.printability.score}/100</span>}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

export default function Gallery() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [stats, setStats] = useState(null);
  const [q, setQ] = useState('');
  const [fav, setFav] = useState(false);
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    try { setData(await modelApi.list({ q: q || undefined, favorite: fav || undefined, page, limit: 12 })); } catch (e) { toast.error(errMsg(e)); }
  }, [q, fav, page, toast]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => { modelApi.stats().then(setStats).catch(() => {}); }, []);
  useEffect(() => {
    if (!data?.items.some((m) => m.status === 'processing')) return undefined;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [data, load]);

  const toggleFav = async (m) => { await modelApi.patch(m.id, { favorite: !m.favorite }).catch((e) => toast.error(errMsg(e))); load(); };
  const del = async (m) => { if (!window.confirm(`Delete “${m.name}”?`)) return; await modelApi.remove(m.id).catch((e) => toast.error(errMsg(e))); load(); modelApi.stats().then(setStats); };

  const cards = stats && [
    { icon: Layers, v: stats.total, l: 'Models created' }, { icon: Sparkles, v: stats.avgScore, l: 'Avg. print score' },
    { icon: Scale, v: stats.filamentG, l: 'Grams of filament planned', s: '' }, { icon: Clock, v: stats.printHours, l: 'Print hours planned', d: 1 },
  ];

  return (
    <div className="page"><div className="container">
      <div className="row spread wrap page-head">
        <div><div className="eyebrow">Library</div><h1>My <span className="grad-text">models</span></h1></div>
        <Link to="/studio" className="btn btn-primary"><Plus size={18} /> New model</Link>
      </div>
      {cards && <div className="stat-cards">{cards.map((c) => <div key={c.l} className="stat-card"><c.icon className="ico" size={26} /><b><CountUp value={c.v} decimals={c.d || 0} /></b><span>{c.l}</span></div>)}</div>}
      <div className="toolbar">
        <div className="search"><Search size={16} /><input className="input" placeholder="Search your models…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
        <button className={`btn ${fav ? 'btn-gold' : 'btn-ghost'}`} onClick={() => { setFav((f) => !f); setPage(1); }}><Star size={16} /> Favourites</button>
      </div>

      {!data ? <div className="model-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 290 }} />)}</div>
        : data.items.length === 0 ? (
          <div className="empty card"><div className="ico"><Box size={32} /></div><h2>{q || fav ? 'Nothing matches' : 'No models yet'}</h2>
            <p className="muted" style={{ margin: '8px 0 22px' }}>{q || fav ? 'Try a different search.' : 'Upload your first photo to see the magic.'}</p>
            {!q && !fav && <Link to="/studio" className="btn btn-primary">Open Studio</Link>}</div>
        ) : <div className="model-grid">{data.items.map((m, i) => <Card key={m.id} m={m} i={i} onFav={toggleFav} onDel={del} />)}</div>}

      {data?.pages > 1 && <div className="pager">
        <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="badge">{page} / {data.pages}</span>
        <button className="btn btn-ghost btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button></div>}
    </div></div>
  );
}
