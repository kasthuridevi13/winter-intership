import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Images, Image as ImageIcon, Sparkles, Type, Wand2 } from 'lucide-react';
import Dropzone from '../components/upload/Dropzone.jsx';
import Segmented from '../components/ui/Segmented.jsx';
import Switch from '../components/ui/Switch.jsx';
import { modelApi } from '../api/endpoints.js';
import { errMsg } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';

const MODES = [
  { value: 'image', label: 'Single image', icon: <ImageIcon size={15} /> },
  { value: 'multi', label: 'Multi-view', icon: <Images size={15} /> },
  { value: 'text', label: 'Text → 3D', icon: <Type size={15} /> },
];
const EXAMPLES = ['a red vase', 'gold coffee mug', 'blue rocket', 'wooden chair', 'small house', 'pine tree', 'burgundy bottle', 'donut'];

export default function Studio() {
  const nav = useNavigate();
  const toast = useToast();
  const [mode, setMode] = useState('image');
  const [files, setFiles] = useState([]);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [o, setO] = useState({ name: '', hint: '', quality: 'medium', repair: true, smooth: false, autoOrient: true, realSizeCm: '', realSizeAxis: 'height', material: 'PLA', infillPercent: 20 });
  const set = (k, v) => setO((s) => ({ ...s, [k]: v }));

  const changeMode = (m) => { setMode(m); if (m === 'image') setFiles((f) => f.slice(0, 1)); };
  const canSubmit = mode === 'text' ? prompt.trim().length >= 3 : files.length >= 1 && (mode === 'image' || files.length >= 1);

  const submit = async () => {
    setBusy(true);
    try {
      let model;
      if (mode === 'text') {
        model = await modelApi.createText({ ...o, prompt: prompt.trim(), realSizeCm: o.realSizeCm || undefined, name: o.name || undefined });
      } else {
        const fd = new FormData();
        files.forEach((f) => fd.append('images', f));
        Object.entries(o).forEach(([k, v]) => { if (v !== '' && v !== undefined) fd.append(k, String(v)); });
        model = await modelApi.createImages(fd);
      }
      nav(`/models/${model.id}`);
    } catch (e) { toast.error(errMsg(e)); setBusy(false); }
  };

  return (
    <div className="page"><div className="container">
      <div className="page-head">
        <div className="eyebrow"><Sparkles size={14} /> Studio</div>
        <h1>Create a <span className="grad-text">3D model</span></h1>
        <p className="muted">Upload a photo of an object (or several views), or just describe what you want.</p>
      </div>

      <div className="studio-grid">
        <div className="card stack" style={{ gap: 20 }}>
          <Segmented options={MODES} value={mode} onChange={changeMode} />
          {mode === 'text' ? (
            <div className="stack">
              <div className="field"><label>Describe your object</label>
                <textarea className="textarea" maxLength={300} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="e.g. a burgundy ceramic vase with a narrow neck" /></div>
              <div className="prompt-chips">{EXAMPLES.map((x) => <button key={x} type="button" className="chip" onClick={() => setPrompt(x)}>{x}</button>)}</div>
              <p className="hint">Without a GPU the instant procedural generator handles common shapes (vase, mug, chair, rocket, house…). With diffusers installed the engine runs text → image → 3D for anything.</p>
            </div>
          ) : (
            <>
              <Dropzone files={files} setFiles={setFiles} max={mode === 'multi' ? 4 : 1} onError={toast.error} />
              {mode === 'multi' && <p className="hint">Order matters: #1 is the main (front) view. A #2 side view sets the object's true depth; extra views are used by TripoSR to pick the cleanest reconstruction.</p>}
            </>
          )}
        </div>

        <div className="card stack" style={{ gap: 18 }}>
          <div className="card-title"><Wand2 size={14} /> Options</div>
          <div className="field"><label>Model name (optional)</label><input className="input" maxLength={80} value={o.name} onChange={(e) => set('name', e.target.value)} placeholder="Auto-named from detection" /></div>
          {mode !== 'text' && <div className="field"><label>What is it? (optional hint)</label><input className="input" maxLength={60} value={o.hint} onChange={(e) => set('hint', e.target.value)} placeholder="e.g. bottle, mug, chair" /><span className="hint">Improves size estimation when auto-detection is unsure.</span></div>}
          <div className="field"><label>Quality</label><Segmented value={o.quality} onChange={(v) => set('quality', v)} options={[{ value: 'low', label: 'Fast' }, { value: 'medium', label: 'Balanced' }, { value: 'high', label: 'Detailed' }]} /></div>
          <div className="field"><label>Known real size (optional)</label>
            <div className="row">
              <input className="input" type="number" min="0.1" step="0.1" placeholder="cm" value={o.realSizeCm} onChange={(e) => set('realSizeCm', e.target.value)} />
              <select className="select" style={{ width: 130 }} value={o.realSizeAxis} onChange={(e) => set('realSizeAxis', e.target.value)}><option value="height">Height</option><option value="width">Width</option></select>
            </div><span className="hint">Leave blank to estimate from the object type.</span></div>
          <div className="opt-grid">
            <div className="field"><label>Material</label><select className="select" value={o.material} onChange={(e) => set('material', e.target.value)}>{['PLA', 'PETG', 'ABS', 'TPU'].map((m) => <option key={m}>{m}</option>)}</select></div>
            <div className="field"><label>Infill {o.infillPercent}%</label><input type="range" min="5" max="100" step="5" value={o.infillPercent} onChange={(e) => set('infillPercent', e.target.value)} /></div>
          </div>
          <Switch checked={o.repair} onChange={(v) => set('repair', v)} label="Automatic mesh repair" />
          <Switch checked={o.smooth} onChange={(v) => set('smooth', v)} label="Smooth surface (Taubin)" />
          <Switch checked={o.autoOrient} onChange={(v) => set('autoOrient', v)} label="Auto print-orientation" />
          <button className="btn btn-primary btn-lg btn-block" disabled={!canSubmit || busy} onClick={submit}>{busy ? <span className="spinner" /> : <Sparkles size={18} />} Generate 3D model</button>
        </div>
      </div>
    </div></div>
  );
}
