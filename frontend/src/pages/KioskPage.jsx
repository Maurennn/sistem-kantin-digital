import { useState, useEffect, useRef } from 'react';
import api, { BACKEND_URL } from '../utils/api';
import { playSuccessSound, playErrorSound } from '../utils/sound';

export default function KioskPage() {
  const [nikInput, setNikInput] = useState('');
  const [shifts, setShifts] = useState([]);
  const [selectedShift, setSelectedShift] = useState(''); // '' = Otomatis sesuai jam
  const [isOvertime, setIsOvertime] = useState(false);

  const [scanResult, setScanResult] = useState(null); // { approved: bool, message, employee, shift }
  const [summary, setSummary] = useState({ total_today: 0, per_shift: [], recent_scans: [] });
  const [isFocused, setIsFocused] = useState(true);
  const [clock, setClock] = useState(new Date());

  const inputRef = useRef(null);
  const resetTimerRef = useRef(null);

  // Memuat daftar shift & ringkasan hari ini
  const fetchInitialData = async () => {
    try {
      const [shiftRes, todayRes] = await Promise.all([
        api.get('/shifts'),
        api.get('/claims/today'),
      ]);
      setShifts(shiftRes.data);
      setSummary(todayRes.data);
    } catch (err) {
      console.error('Gagal memuat data awal kios:', err);
    }
  };

  useEffect(() => {
    fetchInitialData();
    inputRef.current?.focus();

    const clockInterval = setInterval(() => setClock(new Date()), 1000);
    return () => {
      clearInterval(clockInterval);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  // Fungsi memproses scan barcode saat tombol Enter ditekan oleh scanner/keyboard
  const handleScan = async (e) => {
    e.preventDefault();
    const scannedNik = nikInput.trim();
    if (!scannedNik) return;

    // Langsung kosongkan input agar siap menerima scan berikutnya
    setNikInput('');

    // Hapus timer reset sebelumnya jika ada karyawan berikutnya langsung scan
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);

    try {
      const payload = {
        nik: scannedNik,
        is_overtime: isOvertime,
      };
      if (selectedShift) {
        payload.shift_id = Number(selectedShift);
      }

      const res = await api.post('/claims/scan', payload);

      playSuccessSound();
      setScanResult({
        approved: true,
        message: res.data.message,
        employee: res.data.employee,
        shift: res.data.shift,
      });

      // Reset mode lembur ke false setelah dipakai 1x agar tidak lupa dimatikan
      if (isOvertime) setIsOvertime(false);

      // Perbarui penghitung porsi hari ini
      fetchInitialData();
    } catch (err) {
      playErrorSound();
      const errData = err.response?.data || {};
      setScanResult({
        approved: false,
        message: errData.message || 'Gagal memproses scan barcode.',
        employee: errData.employee || null,
      });
    }

    // Kembalikan layar ke posisi siaga setelah 4.5 detik
    resetTimerRef.current = setTimeout(() => {
      setScanResult(null);
    }, 4500);

    inputRef.current?.focus();
  };

  const getInitials = (name = '') =>
    name
      .split(' ')
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();

  return (
    <div className="container">
      <div className="kiosk-grid">
        {/* PANEL KIRI: AREA SCANNER & VERIFIKASI FOTO PETUGAS */}
        <div className="card">
          <div className="scanner-bar">
            <div>
              <h2 style={{ fontSize: '1.35rem' }}>Kios Pengambilan Makan Siang</h2>
              <span
                className={`badge ${isFocused ? 'badge-green' : 'badge-red'}`}
                style={{ cursor: 'pointer', display: 'inline-block', marginTop: '0.25rem' }}
                onClick={() => inputRef.current?.focus()}
              >
                {isFocused
                  ? '● Scanner Aktif — Silakan Scan ID Card'
                  : '⚠ Klik di sini untuk mengaktifkan Scanner'}
              </span>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '1.4rem', fontWeight: '800' }}>
                {clock.toLocaleTimeString('id-ID')}
              </div>
              <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
                {clock.toLocaleDateString('id-ID', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </div>
            </div>
          </div>

          {/* Kontrol Shift (Otomatis / Manual Testing) & Opsi Lembur */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '1rem',
              alignItems: 'center',
              marginBottom: '1rem',
              background: '#f8fafc',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: '700' }}>Mode Shift:</label>
              <select
                className="form-control"
                value={selectedShift}
                onChange={(e) => {
                  setSelectedShift(e.target.value);
                  inputRef.current?.focus();
                }}
              >
                <option value="">Otomatis (Sesuai Jam Sekarang)</option>
                {shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shift_name} ({s.start_time.slice(0, 5)} - {s.end_time.slice(0, 5)})
                  </option>
                ))}
              </select>
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.9rem',
                fontWeight: '700',
                color: isOvertime ? '#b45309' : '#334155',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={isOvertime}
                onChange={(e) => {
                  setIsOvertime(e.target.checked);
                  inputRef.current?.focus();
                }}
              />
              Kuota Lembur (Overtime)
            </label>
          </div>

          {/* Input Barcode (Terhubung langsung ke Scanner USB / Ketik Manual saat Testing) */}
          <form onSubmit={handleScan} className="scan-input-form">
            <input
              ref={inputRef}
              type="text"
              className="scan-input"
              placeholder="Arahkan Barcode ID Card ke Scanner (atau ketik NIK + Enter)..."
              value={nikInput}
              onChange={(e) => setNikInput(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              autoFocus
            />
            <button type="submit" className="btn btn-primary">
              Cek NIK
            </button>
          </form>

          {/* LAYAR HASIL VERIFIKASI (HIJAU / MERAH) */}
          {!scanResult ? (
            <div
              className="result-box result-idle"
              onClick={() => inputRef.current?.focus()}
            >
              <div style={{ fontSize: '3.5rem', marginBottom: '0.5rem' }}>🪪</div>
              <h3>Menunggu Scan Barcode Karyawan...</h3>
              <p style={{ maxWidth: '420px', marginTop: '0.5rem' }}>
                Tempelkan barcode pada ID Card ke alat scanner. Foto dan nama karyawan akan muncul di layar ini untuk diverifikasi petugas kantin.
              </p>
            </div>
          ) : (
            <div
              className={`result-box ${
                scanResult.approved ? 'result-approved' : 'result-rejected'
              }`}
              onClick={() => inputRef.current?.focus()}
            >
              {/* Foto Wajah Karyawan untuk Dicocokkan Petugas */}
              {scanResult.employee && (
                <>
                  {scanResult.employee.photo_url ? (
                    <img
                      src={`${BACKEND_URL}${scanResult.employee.photo_url}`}
                      alt={scanResult.employee.name}
                      className="emp-photo-large"
                    />
                  ) : (
                    <div className="emp-avatar-fallback">
                      {getInitials(scanResult.employee.name)}
                    </div>
                  )}
                </>
              )}

              <div className="status-banner">
                {scanResult.approved ? '✅ ' : '⛔ '}
                {scanResult.message}
              </div>

              {scanResult.employee && (
                <>
                  <div className="emp-name-large">{scanResult.employee.name}</div>
                  <div className="emp-meta-large">
                    NIK: {scanResult.employee.nik} • {scanResult.employee.department}
                  </div>
                  {scanResult.shift && (
                    <div style={{ marginTop: '0.5rem', fontWeight: '700' }}>
                      Sesi: {scanResult.shift.shift_name}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* PANEL KANAN: PENGHITUNG PORSI REAL-TIME & RIWAYAT SCAN TERAKHIR */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="card">
            <h3 style={{ marginBottom: '0.75rem' }}>Total Porsi Keluar Hari Ini</h3>
            <div style={{ fontSize: '3rem', fontWeight: '800', color: '#2563eb' }}>
              {summary.total_today}{' '}
              <span style={{ fontSize: '1rem', color: '#64748b', fontWeight: '600' }}>
                Porsi
              </span>
            </div>

            <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {summary.per_shift.map((item) => (
                <div
                  key={item.shift_id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '0.5rem 0.75rem',
                    background: '#f8fafc',
                    borderRadius: '8px',
                    fontSize: '0.9rem',
                  }}
                >
                  <span>{item.shift_name}</span>
                  <strong>{item.total_claimed} porsi</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h3 style={{ marginBottom: '0.75rem' }}>5 Scan Terakhir</h3>
            {summary.recent_scans.length === 0 ? (
              <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
                Belum ada pengambilan makan hari ini.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {summary.recent_scans.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderBottom: '1px solid #e2e8f0',
                      paddingBottom: '0.5rem',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: '700', fontSize: '0.95rem' }}>{item.name}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                        {item.nik} • {item.department}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span className="badge badge-blue">
                        {new Date(item.claimed_at).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}