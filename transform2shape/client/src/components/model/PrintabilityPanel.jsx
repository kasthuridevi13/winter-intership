import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Clock, Coins, Info, Scale, XCircle } from 'lucide-react';
import { modelApi } from '../../api/endpoints.js';
import { errMsg } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';

function Gauge({ score }) {
  const r = 62;
  const c = 2 * Math.PI * r;
  const color = score >= 85 ? '#6fcf97' : score >= 70 ? '#d6b370' : score >= 50 ? '#f2994a' : '#ff6b7d';
  return (
    <div className="gauge">
      <svg width="150" height="150" viewBox="0 0 150 150">
        <circle cx="75" cy="75" r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="11" />
        <motion.circle cx="75" cy="75" r={r} fill="none" stroke={color} strokeWidth="11" strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - score / 100) }} transition={{ duration: 1.4, ease: 'easeOut' }} />
      </svg>
      <div className="val"><div><b style={{ color }}>{score}</b><br /><span>/ 100</span></div></div>
    </div>
  );
}

const ICON = { error: XCircle, warn: AlertTriangle, info: Info, ok: CheckCircle2 };

export default function PrintabilityPanel({ model, onUpdated }) {
  const toast = useToast();
  const p = model.printability;
  const [form, setForm] = useState({ material: p.material, infillPercent: p.infill_percent, layerHeightMm: p.layer_height_mm, height: model.dimensions.height_mm });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm({ material: p.material, infillPercent: p.infill_percent, layerHeightMm: p.layer_height_mm, height: model.dimensions.height_mm });
  }, [p.material, p.infill_percent, p.layer_height_mm, model.dimensions.height_mm]);

  const apply = async (extra = {}) => {
    setBusy(true);
    try {
      const updated = await modelApi.printSettings(model.id, {
        material: form.material, infillPercent: Number(form.infillPercent), layerHeightMm: Number(form.layerHeightMm),
        ...(Number(form.height) !== model.dimensions.height_mm ? { targetHeightMm: Number(form.height) } : {}),
        ...extra,
      });
      onUpdated(updated);
      toast.success('Print analysis updated');
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  const o = model.orientation;
  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="row" style={{ gap: 22 }}>
        <Gauge score={p.score} />
        <div>
          <div className="eyebrow" style={{ marginBottom: 4 }}>Print readiness</div>
          <h3 style={{ fontSize: 26 }}>{p.grade}</h3>
          <p className="muted" style={{ fontSize: 13.5, marginTop: 6 }}>{p.supports_recommended ? 'Supports recommended.' : 'Prints without supports.'} {p.fits_bed ? 'Fits a standard bed.' : `Scale to ${(p.max_fit_scale * 100).toFixed(0)}% to fit.`}</p>
        </div>
      </div>

      <div className="tiles">
        <div className="tile"><Clock size={16} color="#d6b370" /><b>{p.print_time_label}</b><span>PRINT TIME</span></div>
        <div className="tile"><Scale size={16} color="#d6b370" /><b>{p.filament_g} g</b><span>{p.material} FILAMENT</span></div>
        <div className="tile"><Coins size={16} color="#d6b370" /><b>₹{Math.round(p.cost)}</b><span>MATERIAL COST</span></div>
      </div>

      <div className="stack" style={{ gap: 8 }}>
        {p.issues.map((i, k) => { const Ico = ICON[i.level] || Info; return <div key={k} className={`issue ${i.level}`}><Ico size={16} /><span>{i.text}</span></div>; })}
      </div>

      {o && (
        <div className="issue info"><Info size={16} /><span><b>Auto-orientation:</b> STL is exported <b>{o.name.toLowerCase()}</b>{o.improved ? ` - overhangs cut from ${(o.overhang_ratio_original * 100).toFixed(0)}% to ${(o.overhang_ratio * 100).toFixed(0)}%` : ' (already the best of 6 orientations)'}.</span></div>
      )}

      <div className="divider" style={{ margin: '2px 0' }} />
      <div className="card-title" style={{ marginBottom: 0 }}>Print studio</div>
      <div className="opt-grid">
        <div className="field"><label>Material</label>
          <select className="select" value={form.material} onChange={(e) => setForm({ ...form, material: e.target.value })}>{['PLA', 'PETG', 'ABS', 'TPU'].map((m) => <option key={m}>{m}</option>)}</select></div>
        <div className="field"><label>Layer height (mm)</label>
          <select className="select" value={form.layerHeightMm} onChange={(e) => setForm({ ...form, layerHeightMm: e.target.value })}>{[0.1, 0.15, 0.2, 0.28, 0.32].map((m) => <option key={m} value={m}>{m}</option>)}</select></div>
        <div className="field" style={{ gridColumn: '1 / -1' }}><label>Infill: {form.infillPercent}%</label>
          <input type="range" min="5" max="100" step="5" value={form.infillPercent} onChange={(e) => setForm({ ...form, infillPercent: e.target.value })} /></div>
        <div className="field" style={{ gridColumn: '1 / -1' }}><label>Model height: {Number(form.height).toFixed(0)} mm</label>
          <input type="range" min="10" max="400" step="1" value={form.height} onChange={(e) => setForm({ ...form, height: e.target.value })} /></div>
      </div>
      <div className="row wrap">
        <button className="btn btn-primary" disabled={busy} onClick={() => apply()}>{busy ? <span className="spinner" /> : null} Recalculate</button>
        {!p.fits_bed && <button className="btn btn-ghost" disabled={busy} onClick={() => apply({ targetHeightMm: Math.round(model.dimensions.height_mm * p.max_fit_scale) })}>Auto-fit to bed</button>}
      </div>
      <p className="hint">{p.estimate_note}</p>
    </div>
  );
}
