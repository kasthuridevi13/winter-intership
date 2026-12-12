import { motion } from 'framer-motion';
import { Boxes, Check, Cpu, PackageCheck, ScanSearch, Wrench } from 'lucide-react';

const STEPS = [
  { id: 'queued', title: 'Queued', desc: 'Waiting for a free AI worker', icon: Cpu },
  { id: 'detecting', title: 'Recognising object', desc: 'YOLO detection + background segmentation', icon: ScanSearch },
  { id: 'reconstructing', title: 'Reconstructing 3D geometry & texture', desc: 'Image → mesh with colour', icon: Boxes },
  { id: 'postprocessing', title: 'Repairing mesh & measuring', desc: 'Watertight repair · real-world scale · print analysis', icon: Wrench },
  { id: 'saving', title: 'Packaging STL / OBJ / GLB', desc: 'Writing export files', icon: PackageCheck },
];

export default function PipelineProgress({ stage, progress }) {
  const current = Math.max(0, STEPS.findIndex((s) => s.id === stage));
  return (
    <div className="stack">
      <div className="pipeline">
        {STEPS.map((s, i) => {
          const state = i < current ? 'done' : i === current ? 'active' : 'todo';
          const Icon = s.icon;
          return (
            <motion.div key={s.id} className={`pstep ${state}`} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.07 }}>
              <span className="dot">{state === 'done' ? <Check size={18} /> : <Icon size={18} />}</span>
              <span><b>{s.title}</b><small>{s.desc}</small></span>
              {state === 'active' && <span className="spinner" style={{ marginLeft: 'auto' }} />}
            </motion.div>
          );
        })}
      </div>
      <div className="progress"><motion.div animate={{ width: `${Math.max(progress || 4, 4)}%` }} transition={{ duration: 0.8 }} /></div>
    </div>
  );
}
