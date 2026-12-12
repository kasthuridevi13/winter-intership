import { Suspense, lazy } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Route, Routes, useLocation } from 'react-router-dom';
import AnimatedBackground from './components/ui/AnimatedBackground.jsx';
import Navbar from './components/layout/Navbar.jsx';
import PageTransition from './components/layout/PageTransition.jsx';
import ProtectedRoute from './components/layout/ProtectedRoute.jsx';
import Landing from './pages/Landing.jsx';
import { Login, Register } from './pages/Auth.jsx';
import NotFound from './pages/NotFound.jsx';

const Studio = lazy(() => import('./pages/Studio.jsx'));
const ModelDetail = lazy(() => import('./pages/ModelDetail.jsx'));
const Gallery = lazy(() => import('./pages/Gallery.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const SharedModel = lazy(() => import('./pages/SharedModel.jsx'));

const Loading = () => <div style={{ minHeight: '70vh', display: 'grid', placeItems: 'center' }}><span className="spinner lg" /></div>;
const wrap = (el, protect = false) => {
  const page = <PageTransition>{el}</PageTransition>;
  return protect ? <ProtectedRoute>{page}</ProtectedRoute> : page;
};

export default function App() {
  const location = useLocation();
  const bare = ['/login', '/register'].includes(location.pathname);
  return (
    <>
      <AnimatedBackground />
      {!bare && <Navbar />}
      <Suspense fallback={<Loading />}>
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname.split('/')[1] || 'home'}>
            <Route path="/" element={wrap(<Landing />)} />
            <Route path="/login" element={wrap(<Login />)} />
            <Route path="/register" element={wrap(<Register />)} />
            <Route path="/s/:token" element={wrap(<SharedModel />)} />
            <Route path="/studio" element={wrap(<Studio />, true)} />
            <Route path="/gallery" element={wrap(<Gallery />, true)} />
            <Route path="/models/:id" element={wrap(<ModelDetail />, true)} />
            <Route path="/settings" element={wrap(<Settings />, true)} />
            <Route path="*" element={wrap(<NotFound />)} />
          </Routes>
        </AnimatePresence>
      </Suspense>
    </>
  );
}
