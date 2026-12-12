import { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Box, Camera, Download, Eye, FileType, Layers, Printer, Ruler, ScanSearch, Share2, ShieldCheck, Sparkles, Type, Wand2, Wrench, Zap } from 'lucide-react';
import Reveal from '../components/ui/Reveal.jsx';
import { Logo } from '../components/layout/Navbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const HeroScene = lazy(() => import('../components/ui/HeroScene.jsx'));

const CORE = [
  { icon: Camera, title: 'Image upload', text: 'Drag & drop PNG / JPG with magic-byte validation and size limits.' },
  { icon: ScanSearch, title: 'Object recognition', text: 'YOLOv8 detects and labels your object, GrabCut isolates it from the background.' },
  { icon: Layers, title: 'AI 3D reconstruction', text: 'TripoSR single-image reconstruction with textures, plus a built-in fallback engine.' },
  { icon: Eye, title: 'Interactive viewer', text: 'Orbit, zoom, wireframe, clay and normal modes. Real-time WebGL.' },
  { icon: FileType, title: 'STL · OBJ · GLB export', text: 'One click downloads, print-oriented STL ready for any slicer.' },
];
const BONUS = [
  { icon: Camera, title: 'Multi-view fusion', text: 'Upload up to 4 photos - extra views improve depth and mesh quality.', tag: 'Bonus' },
  { icon: Type, title: 'Text-to-3D', text: 'Describe an object and get a model. Diffusion + TripoSR, or instant procedural shapes.', tag: 'Bonus' },
  { icon: Wrench, title: 'Automatic mesh repair', text: 'Hole filling, normal fixing, fragment removal, smoothing & decimation.', tag: 'Bonus' },
  { icon: Ruler, title: 'Real-world dimensions', text: 'Class-prior estimation or your own reference measurement, down to the millimetre.', tag: 'Bonus' },
  { icon: Printer, title: '3D-printer integration', text: 'Send straight to OctoPrint or Klipper/Moonraker, with optional PrusaSlicer slicing.', tag: 'Bonus' },
  { icon: Box, title: 'Printable STL', text: 'Watertight, grounded, millimetre-scaled meshes.', tag: 'Bonus' },
];
const INNOVATION = [
  { icon: Zap, title: 'Print-readiness score', text: 'Overhang, watertightness, bed-fit and thickness analysis rolled into a 0-100 score with fix suggestions.' },
  { icon: Wand2, title: 'Auto print-orientation', text: 'Tests all six orientations and exports the STL in the one that needs the fewest supports.' },
  { icon: Printer, title: 'Time · filament · cost', text: 'Live estimate for PLA / PETG / ABS / TPU, infill and layer height, in grams and rupees.' },
  { icon: Ruler, title: 'In-viewer measuring', text: 'Click two points on the model and read the true distance in millimetres.' },
  { icon: Share2, title: 'Private share links', text: 'Publish a revocable public viewer link with one switch. Rotate it any time.' },
  { icon: ShieldCheck, title: 'Security-first', text: 'httpOnly cookies, refresh rotation with reuse detection, lockout, CSRF guard, SSRF-safe printers.' },
];
const STEPS = [
  ['Upload', 'Drop in 1-4 photos, or type a prompt.'],
  ['Detect', 'AI recognises and isolates the object.'],
  ['Reconstruct', 'Geometry and colour are generated.'],
  ['Refine', 'Mesh repaired, scaled to real size, print-checked.'],
  ['Export', 'Preview in 3D, then download STL / OBJ / GLB or send to your printer.'],
];
const STACK = ['React 18', 'Vite', 'Three.js / R3F', 'Framer Motion', 'Node.js', 'Express', 'MongoDB', 'JWT + bcrypt', 'Python', 'FastAPI', 'PyTorch', 'TripoSR', 'YOLOv8', 'OpenCV', 'Trimesh'];

function Grid({ items }) {
  return (
    <div className="feature-grid">
      {items.map((f, i) => (
        <Reveal key={f.title} delay={(i % 3) * 0.08}>
          <div className="feature" onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`); }}>
            {f.tag && <span className="badge tag">{f.tag}</span>}
            <div className="ico"><f.icon size={21} /></div>
            <h3>{f.title}</h3>
            <p>{f.text}</p>
          </div>
        </Reveal>
      ))}
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <motion.div className="eyebrow" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><Sparkles size={14} /> AI-powered image to 3D</motion.div>
            <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>
              Photograph it.<br /><span className="grad-text">Print it.</span>
            </motion.h1>
            <motion.p className="lead" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.8 }}>
              Transform2Shape turns a single photo - or a sentence - into a textured, real-sized, print-ready 3D model. No CAD skills. No waiting on a modeller.
            </motion.p>
            <motion.div className="hero-cta" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.8 }}>
              <Link to={user ? '/studio' : '/register'} className="btn btn-primary btn-lg">{user ? 'Open Studio' : 'Start creating'} <ArrowRight size={18} /></Link>
              <a href="#how" className="btn btn-ghost btn-lg">See how it works</a>
            </motion.div>
            <motion.div className="hero-stats" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>
              <div><b>3</b><span>Export formats</span></div>
              <div><b>6</b><span>Orientations tested</span></div>
              <div><b>±1 mm</b><span>Real-world scaling</span></div>
            </motion.div>
          </div>
          <div className="hero-canvas">
            <Suspense fallback={null}><HeroScene /></Suspense>
            <div className="hero-chip" style={{ top: '10%', right: '2%' }}><ScanSearch size={14} /> Detected: vase · 94%</div>
            <div className="hero-chip" style={{ bottom: '14%', left: '0%' }}><Download size={14} /> STL · OBJ · GLB</div>
          </div>
        </div>
      </section>

      <section className="section" id="features">
        <div className="container">
          <Reveal className="section-head"><div className="eyebrow">Core pipeline</div><h2>Everything the brief asks for.<br /><span className="grad-text">Done properly.</span></h2><p className="muted">From pixel to printable in a single flow.</p></Reveal>
          <Grid items={CORE} />
          <Reveal className="section-head" style={{ marginTop: 90 }}><div className="eyebrow">Bonus features</div><h2>Then we kept going.</h2></Reveal>
          <Grid items={BONUS} />
          <Reveal className="section-head" style={{ marginTop: 90 }}><div className="eyebrow">Our innovations</div><h2>Built for makers, <span className="grad-text">not just demos.</span></h2></Reveal>
          <Grid items={INNOVATION} />
        </div>
      </section>

      <section className="section" id="how">
        <div className="container">
          <Reveal className="section-head"><div className="eyebrow">How it works</div><h2>Five steps. One click.</h2></Reveal>
          <div className="steps">
            {STEPS.map(([t, d], i) => (
              <Reveal key={t} delay={i * 0.08}><div className="step"><div className="num">0{i + 1}</div><h3>{t}</h3><p>{d}</p></div></Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="stack">
        <div className="container">
          <Reveal className="section-head"><div className="eyebrow">Tech stack</div><h2>MERN meets Python AI</h2><p className="muted">A React + Express + MongoDB product shell around a FastAPI computer-vision engine.</p></Reveal>
          <Reveal><div className="stack-row">{STACK.map((s) => <span key={s} className="badge" style={{ fontSize: 13, padding: '8px 16px' }}>{s}</span>)}</div></Reveal>
          <Reveal style={{ marginTop: 80 }}>
            <div className="cta-band">
              <h2 style={{ fontSize: 'clamp(28px,4vw,44px)', marginBottom: 12, position: 'relative' }}>Your next print starts with a photo.</h2>
              <p style={{ opacity: 0.85, marginBottom: 26, position: 'relative' }}>Create a free account and generate your first model in under a minute.</p>
              <Link to={user ? '/studio' : '/register'} className="btn btn-gold btn-lg" style={{ position: 'relative' }}>Launch Transform2Shape <ArrowRight size={18} /></Link>
            </div>
          </Reveal>
        </div>
      </section>

      <footer className="footer"><div className="container row spread wrap"><Logo /><span>© {new Date().getFullYear()} Transform2Shape · Built for the hackathon.</span></div></footer>
    </>
  );
}
