import { Download } from 'lucide-react';

const FORMATS = [
  { id: 'stl', title: 'STL', desc: 'For slicers & 3D printers (print-oriented)' },
  { id: 'glb', title: 'GLB', desc: 'Textured, for web / AR / Blender' },
  { id: 'obj', title: 'OBJ', desc: 'Universal mesh with vertex colours' },
];
const size = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export default function DownloadPanel({ files, urlFor }) {
  return (
    <div className="stack" style={{ gap: 10 }}>
      {FORMATS.filter((f) => files?.[f.id]).map((f) => (
        <a key={f.id} className="dl" href={urlFor(f.id)} download style={{ color: 'inherit' }}>
          <span className="ext">{f.title}</span>
          <span className="grow"><b>{f.title} file</b><div className="muted" style={{ fontSize: 13 }}>{f.desc}</div></span>
          <span className="faint" style={{ fontSize: 12.5 }}>{size(files[f.id].bytes)}</span>
          <Download size={18} color="#d6b370" />
        </a>
      ))}
    </div>
  );
}
