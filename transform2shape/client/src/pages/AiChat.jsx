import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, Sparkles, Box, Download } from 'lucide-react';
import { modelApi } from '../api/endpoints.js';
import ModelViewer from '../components/viewer/ModelViewer.jsx';

export default function AiChat() {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const [activeModel, setActiveModel] = useState(null);
  const [glbBuffer, setGlbBuffer] = useState(null);
  const [scale, setScale] = useState(1);
  const [rot, setRot] = useState([0, 0, 0]);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Describe any object (e.g., "a sports car", "a wooden chair", "a coffee mug") and I will generate its 3D model on the left.',
    },
  ]);

  useEffect(() => {
    if (!activeId) return;
    let alive = true;
    const poll = async () => {
      try {
        const m = await modelApi.get(activeId);
        if (!alive) return;
        setActiveModel(m);
        if (m.status === 'ready') {
          const buf = await modelApi.fileBuffer(m._id, 'glb');
          if (alive) setGlbBuffer(buf);
          return;
        }
        if (m.status === 'failed') return;
        setTimeout(poll, 2500);
      } catch {
        if (alive) setTimeout(poll, 3000);
      }
    };
    poll();
    return () => { alive = false; };
  }, [activeId]);

  const handleSend = async (e) => {
    e.preventDefault();
    const text = prompt.trim();
    if (!text || loading) return;

    setMessages((m) => [...m, { id: Date.now(), role: 'user', text }]);
    setPrompt('');
    setLoading(true);

    try {
      const model = await modelApi.createText({ prompt: text, quality: 'medium' });
      setActiveId(model._id);
      setActiveModel(model);
      setGlbBuffer(null);
      setMessages((m) => [
        ...m,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: `Generating 3D model for "${text}"... Watch the preview on the left.`,
          modelId: model._id,
        },
      ]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: err?.response?.data?.message || 'Could not start generation. Please try again.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '56px 20px 20px', display: 'grid', gridTemplateColumns: '1fr 420px', gap: 16, height: 'calc(100vh - 20px)', boxSizing: 'border-box', position: 'relative', zIndex: 5, color: '#fff' }}>
      {/* Left: Live 3D Model Preview */}
      <div style={{ borderRadius: 14, background: 'rgba(20, 8, 14, 0.65)', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
          <span>{activeModel?.title || '3D Preview'} {activeModel?.status ? `· ${activeModel.status}` : ''}</span>
          {activeModel?.status === 'ready' && (
            <div style={{ display: 'flex', gap: 8 }}>
              <a href={modelApi.downloadUrl(activeModel._id, 'glb')} download className="btn btn-ghost" style={{ padding: '4px 10px', fontSize: 12 }}>
                <Download size={13} /> GLB
              </a>
              <Link to={`/models/${activeModel._id}`} className="btn btn-primary" style={{ padding: '4px 10px', fontSize: 12 }}>
                <Box size={13} /> Details
              </Link>
            </div>
          )}
        </div>
        <div style={{ flex: 1, minHeight: 0, display: 'grid', placeItems: 'center' }}>
          {glbBuffer ? (
            <ModelViewer buffer={glbBuffer} scale={scale} rotX={rot[0]} rotY={rot[1]} rotZ={rot[2]} />
          ) : (
            <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14, textAlign: 'center' }}>
              {activeModel
                ? `${activeModel.stage || 'Generating'} ${activeModel.progress ? `(${activeModel.progress}%)` : '...'}`
                : 'Your 3D model will appear here'}
            </div>
          )}
        </div>
        {glbBuffer && (
          <div style={{ padding: '10px 14px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: 12 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              Scale ({scale.toFixed(1)}x)
              <input type="range" min={0.5} max={2} step={0.1} value={scale} onChange={(e) => setScale(Number(e.target.value))} />
            </label>
            <button type="button" className="btn btn-ghost" style={{ padding: '4px 8px', fontSize: 12 }} onClick={() => setRot(([x, y, z]) => [x + Math.PI / 2, y, z])}>Rotate X +90°</button>
            <button type="button" className="btn btn-ghost" style={{ padding: '4px 8px', fontSize: 12 }} onClick={() => setRot(([x, y, z]) => [x, y + Math.PI / 2, z])}>Rotate Y +90°</button>
            <button type="button" className="btn btn-ghost" style={{ padding: '4px 8px', fontSize: 12 }} onClick={() => { setScale(1); setRot([0, 0, 0]); }}>Reset</button>
          </div>
        )}
      </div>

      {/* Right: AI Chat */}
      <div style={{ display: 'flex', flexDirection: 'column', borderRadius: 14, background: 'rgba(20, 8, 14, 0.65)', border: '1px solid rgba(255,255,255,0.08)', padding: 14, minHeight: 0 }}>
        <div style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 11, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#d6b370', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={13} /> AI Chat to 3D
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 4 }}>
          {messages.map((m) => (
            <div
              key={m.id}
              style={{
                alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '88%',
                padding: '10px 12px',
                borderRadius: 12,
                background: m.role === 'user' ? 'rgba(214, 179, 112, 0.16)' : 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.08)',
                fontSize: 13,
                lineHeight: 1.45,
              }}
            >
              {m.text}
            </div>
          ))}
        </div>

        <form onSubmit={handleSend} style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder='Describe any object (e.g. "a sports car")...'
            style={{ flex: 1, padding: '10px 12px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(12, 5, 9, 0.85)', color: '#fff', fontSize: 13 }}
          />
          <button type="submit" className="btn btn-primary" disabled={!prompt.trim() || loading} style={{ padding: '10px 14px' }}>
            <Send size={15} />
          </button>
        </form>
      </div>
    </div>
  );
}
