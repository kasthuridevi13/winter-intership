import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Printer, Send } from 'lucide-react';
import { modelApi, printerApi } from '../../api/endpoints.js';
import { errMsg } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import Switch from '../ui/Switch.jsx';

export default function PrinterPanel({ model }) {
  const toast = useToast();
  const [printers, setPrinters] = useState(null);
  const [id, setId] = useState('');
  const [slice, setSlice] = useState(false);
  const [start, setStart] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { printerApi.list().then((l) => { setPrinters(l); if (l[0]) setId(l[0].id); }).catch(() => setPrinters([])); }, []);
  const sel = printers?.find((p) => p.id === id);

  const send = async () => {
    setBusy(true);
    try { const r = await modelApi.print(model.id, { printerId: id, slice: slice || sel?.type === 'moonraker', start }); toast.success(r.message); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  if (!printers) return <span className="spinner" />;
  if (!printers.length) return (
    <div className="stack"><p className="muted">Connect an OctoPrint or Klipper (Moonraker) printer to send models directly.</p>
      <Link className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} to="/settings"><Printer size={14} /> Add a printer</Link></div>
  );
  return (
    <div className="stack">
      <div className="field"><label>Printer</label><select className="select" value={id} onChange={(e) => setId(e.target.value)}>{printers.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.type})</option>)}</select></div>
      <Switch checked={slice || sel?.type === 'moonraker'} onChange={setSlice} label="Slice to G-code first (needs PrusaSlicer on the AI service)" />
      <Switch checked={start} onChange={setStart} label="Start printing immediately (G-code only)" />
      <button className="btn btn-primary" disabled={busy} onClick={send}>{busy ? <span className="spinner" /> : <Send size={16} />} Send to printer</button>
      {model.printHistory?.length > 0 && <p className="hint">Last sent: {model.printHistory.at(-1).filename} → {model.printHistory.at(-1).printer}</p>}
    </div>
  );
}
