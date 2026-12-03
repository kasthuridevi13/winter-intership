

import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './App.css';

import Home from './pages/Home';
import Marks from './pages/Marks';
import Attendance from './pages/Attendance';
import Login from './pages/Login';

import Admin from './components/Admin'
import ProtectedRoute from './components/ProtectedRoute'
import CallApi from './CallApi';
import DashboardLayout from './components/DashboardLayout';

function App() {
  return (
    <>
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={DashboardLayout />}
          />



          {/* Home */}
          <Route
            path="/home"
            element={<Home />}
          />

          {/* Marks */}
          <Route
            path="/marks"
            element={<Marks />}
          />

          {/* Attendance */}
          <Route
            path="/attendance"
            element={<Attendance />}
          />
          <Route
            path="/callapi"
            element={<CallApi />}
          />
          <Route
            path="/login"
            element={<Login />}
          />
          <Route
            path="/admin"
            element={<ProtectedRoute><Admin /></ProtectedRoute>}
          />
        </Routes>
      </BrowserRouter>
    </>
  );
}

export default App;
