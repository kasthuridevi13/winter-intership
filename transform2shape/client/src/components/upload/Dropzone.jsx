import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ImagePlus, UploadCloud, X } from 'lucide-react';

const MAX = 10 * 1024 * 1024;
const OK = ['image/png', 'image/jpeg'];
const LABELS = ['Front', 'Side', 'Back', 'Top'];

export default function Dropzone({ files, setFiles, max = 1, onError }) {
  const input = useRef(null);
  const [drag, setDrag] = useState(false);
  const [previews, setPreviews] = useState([]);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  const add = useCallback((list) => {
    const next = [...files];
    for (const f of Array.from(list)) {
      if (!OK.includes(f.type)) { onError?.(`${f.name}: only PNG or JPG allowed`); continue; }
      if (f.size > MAX) { onError?.(`${f.name}: larger than 10 MB`); continue; }
      if (next.length >= max) { onError?.(`Maximum ${max} image${max > 1 ? 's' : ''}`); break; }
      next.push(f);
    }
    setFiles(max === 1 ? next.slice(-1) : next);
  }, [files, max, setFiles, onError]);

  return (
    <div>
      <div className={`dropzone ${drag ? 'drag' : ''}`} role="button" tabIndex={0}
        onClick={() => input.current?.click()} onKeyDown={(e) => e.key === 'Enter' && input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}>
        <motion.div className="ico" animate={{ y: drag ? -6 : 0 }}>{drag ? <ImagePlus size={30} color="#f0dcae" /> : <UploadCloud size={30} color="#f0dcae" />}</motion.div>
        <h3 style={{ fontFamily: 'var(--font-body)', fontSize: 18 }}>{drag ? 'Drop to upload' : max > 1 ? 'Drop up to 4 photos of the same object' : 'Drop a photo here, or click to browse'}</h3>
        <p className="muted" style={{ marginTop: 6, fontSize: 13.5 }}>PNG or JPG · up to 10 MB · plain backgrounds work best</p>
        <input ref={input} type="file" accept="image/png,image/jpeg" multiple={max > 1} hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </div>
      <div className="thumbs">
        <AnimatePresence>
          {previews.map((u, i) => (
            <motion.div key={u} className="thumb" layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}>
              <img src={u} alt={`upload ${i + 1}`} />
              {max > 1 && <span className="lbl">{LABELS[i] || `View ${i + 1}`}</span>}
              <button className="x" type="button" aria-label="Remove" onClick={() => setFiles(files.filter((_, k) => k !== i))}><X size={14} /></button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
