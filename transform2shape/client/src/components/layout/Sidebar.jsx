import { NavLink } from 'react-router-dom';
import { LayoutDashboard, MessageSquare, Sparkles, Grid, Settings } from 'lucide-react';

const LINKS = [
  { to: '/studio', label: 'Dashboard', icon: <LayoutDashboard size={17} /> },
  { to: '/ai-chat', label: 'AI Chat', icon: <MessageSquare size={17} /> },
  { to: '/gallery', label: 'My Models', icon: <Grid size={17} /> },
  { to: '/settings', label: 'Settings', icon: <Settings size={17} /> },
];

export default function Sidebar() {
  return (
    <aside
      style={{
        width: 210,
        flexShrink: 0,
        borderRight: '1px solid rgba(255,255,255,0.08)',
        background: 'rgba(18, 7, 12, 0.72)',
        backdropFilter: 'blur(12px)',
        padding: '20px 12px',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        position: 'relative',
        zIndex: 5,
      }}
    >
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'rgba(255,255,255,0.45)', padding: '0 10px 8px' }}>
        Workspace
      </div>
      {LINKS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          style={({ isActive }) => ({
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 12px',
            borderRadius: 10,
            textDecoration: 'none',
            fontSize: 14,
            fontWeight: isActive ? 600 : 400,
            color: isActive ? '#f4d08a' : 'rgba(255,255,255,0.75)',
            background: isActive ? 'rgba(214, 179, 112, 0.14)' : 'transparent',
            border: isActive ? '1px solid rgba(214, 179, 112, 0.3)' : '1px solid transparent',
          })}
        >
          {item.icon}
          <span>{item.label}</span>
        </NavLink>
      ))}
      <div style={{ marginTop: 'auto', padding: '10px 12px', fontSize: 12, color: 'rgba(255,255,255,0.5)', display: 'flex', alignItems: 'center', gap: 6 }}>
        <Sparkles size={14} color="#d6b370" />
        <span>Hunyuan3D-2 Ready</span>
      </div>
    </aside>
  );
}
