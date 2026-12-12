import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Sparkles } from '@react-three/drei';

function Knot() {
  const g = useRef();
  const inner = useRef();
  useFrame((s, d) => {
    g.current.rotation.y += d * 0.35;
    g.current.rotation.x = Math.sin(s.clock.elapsedTime * 0.4) * 0.25;
    inner.current.rotation.y -= d * 0.6;
  });
  return (
    <Float speed={1.6} rotationIntensity={0.2} floatIntensity={0.9}>
      <group ref={g}>
        <mesh><torusKnotGeometry args={[1.15, 0.36, 220, 28, 2, 3]} /><meshStandardMaterial color="#8d2342" metalness={0.55} roughness={0.28} /></mesh>
        <mesh scale={1.02}><torusKnotGeometry args={[1.15, 0.36, 90, 14, 2, 3]} /><meshBasicMaterial color="#d6b370" wireframe transparent opacity={0.35} /></mesh>
      </group>
      <mesh ref={inner} position={[0, 0, 0]}><icosahedronGeometry args={[0.42, 1]} /><meshStandardMaterial color="#f0dcae" metalness={0.8} roughness={0.2} flatShading /></mesh>
    </Float>
  );
}

export default function HeroScene() {
  return (
    <Canvas camera={{ position: [0, 0, 5.2], fov: 42 }} dpr={[1, 1.8]}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[4, 5, 3]} intensity={2.6} color="#ffe9d6" />
      <pointLight position={[-4, -2, 2]} intensity={30} color="#d8687f" />
      <Knot />
      <Sparkles count={50} scale={[7, 5, 4]} size={3} speed={0.4} color="#f0dcae" opacity={0.7} />
    </Canvas>
  );
}
