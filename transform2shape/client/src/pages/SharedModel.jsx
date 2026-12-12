import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Box, XCircle } from 'lucide-react';
import ModelViewer from '../components/viewer/ModelViewer.jsx';
import DownloadPanel from '../components/model/DownloadPanel.jsx';
import { shareApi } from '../api/endpoints.js';
import { useBuffer } from '../hooks/useModel.js';

export default function SharedModel() {
  const { token } = useParams();
  const [m, setM] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => { shareApi.get(token).then(setM).catch((e) => setErr(e.response?.data?.message || 'Not found')); }, [token]);
  const { buffer } = useBuffer(() => (m ? shareApi.fileBuffer(token, 'glb') : Promise.resolve(null)), m ? 'y' : 'x');

  if (err) return <div className="page"><div className="container empty"><div className="ico"><XCircle /></div><h2>{err}</h2><Link className="btn btn-primary" style={{ marginTop: 18 }} to="/">Go to Transform2Shape</Link></div></div>;
  if (!m) return <div className="page"><div className="container"><div className="skeleton" style={{ height: 520 }} /></div></div>;
  return (
    <div className="page"><div className="container">
      <div className="page-head"><div className="eyebrow"><Box size={14} /> Shared model</div><h1>{m.name}</h1><p className="muted">By {m.author} · {m.label} · {m.dimensions.width_mm} × {m.dimensions.depth_mm} × {m.dimensions.height_mm} mm</p></div>
      <div className="shared-wrap">
        <ModelViewer buffer={buffer} name={m.name} />
        <div className="stack">
          <div className="card"><div className="card-title">Print summary</div>
            <dl className="kv"><dt>Print score</dt><dd>{m.printability?.score}/100 ({m.printability?.grade})</dd><dt>Material</dt><dd>{m.printability?.material}</dd><dt>Filament</dt><dd>{m.printability?.filament_g} g</dd><dt>Time</dt><dd>{m.printability?.print_time_label}</dd></dl></div>
          <div className="card"><div className="card-title">Download</div><DownloadPanel files={m.files} urlFor={(f) => shareApi.downloadUrl(token, f)} /></div>
          <Link to="/register" className="btn btn-primary">Make your own with Transform2Shape</Link>
        </div>
      </div>
    </div></div>
  );
}
