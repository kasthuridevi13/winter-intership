import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Box, LayoutGrid, LogOut, Menu, Settings, Sparkles, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

export function Logo() {
  return (
    <Link to="/" className="logo">
      <span className="logo-mark"><Box size={19} color="#f0dcae" /></span>
      <span>Transform<span className="grad-text">2</span>Shape</span>
    </Link>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  const close = () => { setOpen(false); setMenu(false); };

  return (
    <header className={`nav ${scrolled ? 'scrolled' : ''}`}>
      <div className="container nav-inner">
        <Logo />
        <nav className={`nav-links ${open ? 'open' : ''}`} onClick={close}>
          {user ? (
            <>
              <NavLink to="/studio"><Sparkles size={14} style={{ verticalAlign: -2 }} /> Studio</NavLink>
              <NavLink to="/gallery"><LayoutGrid size={14} style={{ verticalAlign: -2 }} /> My Models</NavLink>
            </>
          ) : (
            <>
              <a href="/#features">Features</a>
              <a href="/#how">How it works</a>
              <a href="/#stack">Tech</a>
            </>
          )}
        </nav>
        <div className="nav-right">
          {user ? (
            <div style={{ position: 'relative' }}>
              <button className="avatar" onClick={() => setMenu((m) => !m)} aria-label="Account menu">{user.name?.[0]?.toUpperCase()}</button>
              <AnimatePresence>
                {menu && (
                  <motion.div className="menu" initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}>
                    <div className="who"><b>{user.name}</b><div className="faint" style={{ fontSize: 12.5 }}>{user.email}</div></div>
                    <Link to="/settings" onClick={close}><Settings size={16} /> Settings & printers</Link>
                    <button onClick={async () => { close(); await logout(); nav('/'); }}><LogOut size={16} /> Sign out</button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">Sign in</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Get started</Link>
            </>
          )}
          <button className="btn btn-ghost btn-icon burger" onClick={() => setOpen((o) => !o)} aria-label="Menu">{open ? <X size={18} /> : <Menu size={18} />}</button>
        </div>
      </div>
    </header>
  );
}
