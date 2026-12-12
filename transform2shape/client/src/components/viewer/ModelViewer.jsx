import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { Bounds, ContactShadows, GizmoHelper, GizmoViewport, Grid, Html, Line, OrbitControls } from '@react-three/drei';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Camera, Eye, Grid3x3, Maximize2, Minimize2, Palette, RotateCw, Ruler, Trash2, Box as BoxIcon, Waypoints } from 'lucide-react';

function useGlb(buffer) {
  const [scene, setScene] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!buffer) return undefined;
    let alive = true;
    new GLTFLoader().parse(buffer.slice(0), '', (g) => alive && setScene(g.scene), (e) => alive && setError(e));
    return () => { alive = false; };
  }, [buffer]);
  return { scene, error };
}

function makeMaterial(mode, hasColors) {
  switch (mode) {
    case 'clay': return new THREE.MeshStandardMaterial({ color: '#cdb9b3', roughness: 0.92, metalness: 0 });
    case 'wire': return new THREE.MeshBasicMaterial({ color: '#d6b370', wireframe: true });
    case 'normal': return new THREE.MeshNormalMaterial();
    default: return new THREE.MeshStandardMaterial({ vertexColors: hasColors, color: hasColors ? '#ffffff' : '#d8cfd2', roughness: 0.48, metalness: 0.06, side: THREE.DoubleSide });
  }
}

function Model({ scene, mode, measuring, onPoint, onSize }) {
  const { offset, size } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const c = box.getCenter(new THREE.Vector3());
    const s = box.getSize(new THREE.Vector3());
    return { offset: [-c.x, -box.min.y, -c.z], size: s };
  }, [scene]);

  useEffect(() => { onSize?.(size); }, [size, onSize]);

  useEffect(() => {
    scene.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
      if (o.userData.hasColors === undefined) {
        const col = o.geometry.attributes.color;
        let nonBlack = false;
        if (col && col.count > 0) {
          const step = Math.max(1, Math.floor(col.count / 100));
          for (let i = 0; i < col.count; i += step) {
            if (col.getX(i) + col.getY(i) + col.getZ(i) > 0.05) { nonBlack = true; break; }
          }
        }
        o.userData.hasColors = nonBlack;
      }
      o.material?.dispose?.();
      o.material = makeMaterial(mode, o.userData.hasColors);
    });
  }, [scene, mode]);

  return (
    <group position={offset}>
      <primitive object={scene} onPointerDown={(e) => { if (measuring) { e.stopPropagation(); onPoint(e.point.clone()); } }} />
    </group>
  );
}

function Measure({ points, maxDim }) {
  if (!points.length) return null;
  const r = Math.max(maxDim * 0.012, 0.3);
  const [a, b] = points;
  const dist = a && b ? a.distanceTo(b) : null;
  const mid = a && b ? a.clone().add(b).multiplyScalar(0.5) : null;
  return (
    <>
      {points.map((p, i) => (
        <mesh key={i} position={p}><sphereGeometry args={[r, 16, 16]} /><meshBasicMaterial color="#f0dcae" depthTest={false} /></mesh>
      ))}
      {a && b && (
        <>
          <Line points={[a, b]} color="#f0dcae" lineWidth={2.5} depthTest={false} />
          <Html position={mid} center zIndexRange={[10, 0]}><div className="measure-label">{dist.toFixed(1)} mm ({(dist / 10).toFixed(2)} cm)</div></Html>
        </>
      )}
    </>
  );
}

function GlBridge({ bridge }) {
  const { gl } = useThree();
  useEffect(() => { bridge.current = gl; }, [gl, bridge]);
  return null;
}

const MODES = [
  { id: 'color', label: 'Textured', icon: <Palette size={14} /> },
  { id: 'clay', label: 'Clay', icon: <BoxIcon size={14} /> },
  { id: 'wire', label: 'Wireframe', icon: <Waypoints size={14} /> },
  { id: 'normal', label: 'Normals', icon: <Eye size={14} /> },
];

export default function ModelViewer({ buffer, name = 'model', scale = 1, rotX = 0, rotY = 0, rotZ = 0 }) {
  const { scene, error } = useGlb(buffer);
  const [mode, setMode] = useState('color');
  const [rotate, setRotate] = useState(true);
  const [grid, setGrid] = useState(true);
  const [measuring, setMeasuring] = useState(false);
  const [points, setPoints] = useState([]);
  const [size, setSize] = useState(new THREE.Vector3(100, 100, 100));
  const [full, setFull] = useState(false);
  const wrap = useRef(null);
  const gl = useRef(null);
  const maxDim = Math.max(size.x, size.y, size.z) || 100;

  useEffect(() => {
    const on = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  const addPoint = (p) => setPoints((l) => (l.length >= 2 ? [p] : [...l, p]));
  const shot = () => {
    if (!gl.current) return;
    const a = document.createElement('a');
    a.href = gl.current.domElement.toDataURL('image/png');
    a.download = `${name}-preview.png`;
    a.click();
  };
  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : wrap.current?.requestFullscreen?.());

  return (
    <div className="viewer-card" ref={wrap}>
      {!scene && !error && <div className="viewer-loading"><div className="stack center"><span className="spinner lg" style={{ margin: '0 auto' }} /><span>Loading 3D model…</span></div></div>}
      {error && <div className="viewer-loading"><span>Could not load the 3D preview.</span></div>}

      <div className="viewer-top">
        <span className="badge"><RotateCw size={12} /> Drag to orbit · scroll to zoom · right-drag to pan</span>
        <span className="badge">{size.x.toFixed(0)} × {size.z.toFixed(0)} × {size.y.toFixed(0)} mm</span>
      </div>

      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 0, 300], fov: 38, near: 0.1, far: 20000 }} gl={{ preserveDrawingBuffer: true, antialias: true }}>
        <GlBridge bridge={gl} />
        <ambientLight intensity={0.75} />
        <hemisphereLight args={['#fff1ee', '#2a0a12', 0.85]} />
        <directionalLight position={[maxDim, maxDim * 1.6, maxDim * 1.2]} intensity={2.4} />
        <directionalLight position={[-maxDim, maxDim * 0.5, -maxDim]} intensity={0.9} color="#ff9bb0" />
        <Suspense fallback={null}>
          {scene && (
            <Bounds fit clip margin={1.5}>
              <group scale={scale} rotation={[rotX, rotY, rotZ]}>
                <Model scene={scene} mode={mode} measuring={measuring} onPoint={addPoint} onSize={setSize} />
              </group>
              <Measure points={points} maxDim={maxDim} />
            </Bounds>
          )}
        </Suspense>
        <ContactShadows position={[0, 0.01, 0]} scale={maxDim * 3} blur={2.6} far={maxDim} opacity={0.55} color="#000" />
        {grid && <Grid position={[0, 0, 0]} args={[10, 10]} cellSize={maxDim / 10} sectionSize={maxDim / 2} cellColor="#4a1a28" sectionColor="#8a3350" fadeDistance={maxDim * 6} infiniteGrid />}
        <OrbitControls makeDefault enableDamping enableRotate enableZoom enablePan autoRotate={rotate && !measuring} autoRotateSpeed={1.4} />
        <GizmoHelper alignment="top-right" margin={[64, 64]}><GizmoViewport axisColors={['#d8687f', '#d6b370', '#7cb7ff']} labelColor="white" /></GizmoHelper>
      </Canvas>

      <div className="viewer-bar">
        <div className="grp">
          {MODES.map((m) => <button key={m.id} className={`vbtn ${mode === m.id ? 'on' : ''}`} onClick={() => setMode(m.id)}>{m.icon}{m.label}</button>)}
        </div>
        <div className="grp">
          <button className={`vbtn ${rotate ? 'on' : ''}`} onClick={() => setRotate((v) => !v)} title="Turntable"><RotateCw size={14} /></button>
          <button className={`vbtn ${grid ? 'on' : ''}`} onClick={() => setGrid((v) => !v)} title="Grid"><Grid3x3 size={14} /></button>
          <button className={`vbtn ${measuring ? 'on' : ''}`} onClick={() => { setMeasuring((v) => !v); setPoints([]); }} title="Measure distance"><Ruler size={14} /> Measure</button>
          {points.length > 0 && <button className="vbtn" onClick={() => setPoints([])} title="Clear"><Trash2 size={14} /></button>}
          <button className="vbtn" onClick={shot} title="Save screenshot"><Camera size={14} /></button>
          <button className="vbtn" onClick={toggleFull} title="Fullscreen">{full ? <Minimize2 size={14} /> : <Maximize2 size={14} />}</button>
        </div>
      </div>
    </div>
  );
}
