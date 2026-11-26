import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import KioskPage from './pages/KioskPage';
import AdminPage from './pages/AdminPage';

function App() {
  return (
    <BrowserRouter>
      <nav className="navbar">
        <div className="navbar-brand">
          <span>🍱 Sistem Kantin Digital</span>
        </div>
        <div className="nav-links">
          <NavLink
            to="/kiosk"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            Layar Kios Kantin
          </NavLink>
          <NavLink
            to="/admin"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            Admin HR & Laporan
          </NavLink>
        </div>
      </nav>

      <Routes>
        <Route path="/" element={<Navigate to="/kiosk" replace />} />
        <Route path="/kiosk" element={<KioskPage />} />
        <Route path="/admin" element={<AdminPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;