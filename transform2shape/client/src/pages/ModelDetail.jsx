import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Cpu, Download, Info, Printer, Share2, Star, Trash2, Wrench, XCircle } from 'lucide-react';
import ModelViewer from '../components/viewer/ModelViewer.jsx';
import PipelineProgress from '../components/model/PipelineProgress.jsx';
import PrintabilityPanel from '../components/model/PrintabilityPanel.jsx';
import DownloadPanel from '../components/model/DownloadPanel.jsx';
import SharePanel from '../components/model/SharePanel.jsx';
import PrinterPanel from '../components/model/PrinterPanel.jsx';
import { modelApi } from '../api/endpoints.js';
import { errMsg } from '../api/client.js';
import { useBuffer, useModel } from '../hooks/useModel.js';
import { useToast } from '../context/ToastContext.jsx';

const TABS = [
  { id: 'overview', label: 'Overview', icon: Info },
  { id: 'print', label: 'Print studio', icon: Wrench },
  { id: 'export', label: 'Export', icon: Download },
  { id: 'printer', label: 'Printer', icon: Printer },
  { id: 'share', label: 'Share', icon: Share2 },
];

function Overview({ m }) {
  const d = m.detection || {};
  return (
    <div className="stack" style={{ gap: 18 }}>
      <dl className="kv">
        <dt>Detected object</dt><dd>{d.label || '-'} {d.confidence ? <span className="badge ok" style={{ marginLeft: 6 }}>{Math.round(d.confidence * 100)}%</span> : null}</dd>
        <dt>Recognition</dt><dd>{d.method === 'yolov8' ? 'YOLOv8' : d.label_source === 'user' ? 'Your hint' : d.method || '-'}</dd>
        <dt>AI backend</dt><dd>{m.backend}</dd>
        <dt>Real size</dt><dd>{m.dimensions.width_mm} × {m.dimensions.depth_mm} × {m.dimensions.height_mm} mm</dd>
        <dt>Size source</dt><dd>{m.dimensions.method} <span className={`badge ${m.dimensions.confidence === 'high' ? 'ok' : m.dimensions.confidence === 'medium' ? 'warn' : 'err'}`} style={{ marginLeft: 6 }}>{m.dimensions.confidence}</span></dd>
        <dt>Vertices / faces</dt><dd>{m.mesh.vertices.toLocaleString()} / {m.mesh.faces.toLocaleString()}</dd>
        <dt>Watertight</dt><dd>{m.mesh.watertight ? <span className="badge ok">Yes</span> : <span className="badge err">No</span>}</dd>
        <dt>Volume</dt><dd>{m.printability.volume_cm3} cm³</dd>
      </dl>
      <p className="hint">{m.dimensions.note}</p>
      {m.repair?.steps?.length > 0 && (
        <div><div className="card-title" style={{ marginBottom: 8 }}><Wrench size={13} /> Mesh repair report</div>
          <div className="stack" style={{ gap: 6 }}>{m.repair.steps.map((s) => <div key={s} className="issue ok" style={{ padding: '8px 12px' }}><span>✓ {s}</span></div>)}</div></div>
      )}
      {m.notes?.length > 0 && <div className="stack" style={{ gap: 4 }}>{m.notes.map((n) => <p key={n} className="hint">• {n}</p>)}</div>}
    </div>
  );
}

export default function ModelDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { model, setModel, error } = useModel(id);
  const [tab, setTab] = useState('overview');
  const [name, setName] = useState('');
  const done = model?.status === 'completed';
  const { buffer } = useBuffer(() => (done ? modelApi.fileBuffer(id, 'glb') : Promise.resolve(null)), done ? model.updatedAt : 'x');

  useEffect(() => { if (model) setName(model.name); }, [model?.name]); // eslint-disable-line

  if (error) return <div className="page"><div className="container empty"><div className="ico"><XCircle /></div><h2>Model not found</h2><Link to="/gallery" className="btn btn-ghost" style={{ marginTop: 18 }}>Back to my models</Link></div></div>;
  if (!model) return <div className="page"><div className="container"><div className="skeleton" style={{ height: 520 }} /></div></div>;

  const rename = async () => {
    const v = name.trim();
    if (!v || v === model.name) return setName(model.name);
    try { setModel(await modelApi.patch(id, { name: v })); } catch (e) { toast.error(errMsg(e)); }
  };
  const fav = async () => { try { setModel(await modelApi.patch(id, { favorite: !model.favorite })); } catch (e) { toast.error(errMsg(e)); } };
  const del = async () => {
    if (!window.confirm('Delete this model and all its files?')) return;
    try { await modelApi.remove(id); nav('/gallery'); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="page"><div className="container">
      <Link to="/gallery" className="muted row" style={{ marginBottom: 16, width: 'fit-content' }}><ArrowLeft size={16} /> My models</Link>
      <div className="row spread wrap" style={{ marginBottom: 24 }}>
        <div className="grow" style={{ minWidth: 260 }}>
          <input className="title-input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onBlur={rename} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} aria-label="Model name" />
          <div className="row wrap" style={{ marginTop: 6 }}>
            <span className="badge">{model.mode === 'text' ? 'Text → 3D' : model.mode === 'multi' ? `Multi-view · ${model.sourceCount}` : 'Single image'}</span>
            {done && <span className="badge ok">Ready</span>}
            {model.status === 'processing' && <span className="badge warn">Processing</span>}
            {model.status === 'failed' && <span className="badge err">Failed</span>}
          </div>
        </div>
        <div className="row">
          <button className={`btn btn-ghost btn-icon`} onClick={fav} aria-label="Favourite"><Star size={18} fill={model.favorite ? '#d6b370' : 'none'} color={model.favorite ? '#d6b370' : 'currentColor'} /></button>
          <button className="btn btn-danger btn-icon" onClick={del} aria-label="Delete"><Trash2 size={18} /></button>
        </div>
      </div>

      {model.status === 'processing' && (
        <div className="studio-grid">
          <div className="card"><div className="card-title"><Cpu size={14} /> AI pipeline running</div><PipelineProgress stage={model.stage} progress={model.progress} /></div>
          <div className="card">
            <div className="card-title">{model.mode === 'text' ? 'Your prompt' : 'Source photo'}</div>
            {model.mode === 'text' ? <p style={{ fontFamily: 'var(--font-display)', fontSize: 24 }}>“{model.prompt}”</p> : (
              <div className="scan"><img src={modelApi.sourceUrl(id, 0)} alt="source" />
                {model.detection?.bbox && model.detection.image_size && (
                  <motion.div className="bbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{
                    left: `${model.detection.bbox_norm[0] * 100}%`, top: `${model.detection.bbox_norm[1] * 100}%`,
                    width: `${(model.detection.bbox_norm[2] - model.detection.bbox_norm[0]) * 100}%`, height: `${(model.detection.bbox_norm[3] - model.detection.bbox_norm[1]) * 100}%` }}>
                    <span>{model.detection.label}</span></motion.div>)}
              </div>)}
          </div>
        </div>
      )}

      {model.status === 'failed' && (
        <div className="card center" style={{ padding: 48 }}>
          <XCircle size={44} color="#ff6b7d" style={{ margin: '0 auto 14px' }} /><h2>Generation failed</h2>
          <p className="muted" style={{ margin: '10px auto 22px', maxWidth: 520 }}>{model.error}</p>
          <Link to="/studio" className="btn btn-primary">Try again</Link>
        </div>
      )}

      {done && (
        <div className="detail-grid">
          <div>
            <ModelViewer buffer={buffer} name={model.name} />
            {model.sourceCount > 0 && <div className="source-strip">{Array.from({ length: model.sourceCount }).map((_, i) => <img key={i} src={modelApi.sourceUrl(id, i)} alt={`source ${i + 1}`} />)}</div>}
          </div>
          <div className="card">
            <div className="tabs">{TABS.map((t) => <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}><t.icon size={14} />{t.label}</button>)}</div>
            <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              {tab === 'overview' && <Overview m={model} />}
              {tab === 'print' && <PrintabilityPanel model={model} onUpdated={setModel} />}
              {tab === 'export' && <DownloadPanel files={model.files} urlFor={(f) => modelApi.downloadUrl(id, f)} />}
              {tab === 'printer' && <PrinterPanel model={model} />}
              {tab === 'share' && <SharePanel model={model} onUpdated={setModel} />}
            </motion.div>
          </div>
        </div>
      )}
    </div></div>
  );
}
