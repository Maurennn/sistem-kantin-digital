import { useState, useEffect, useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import api, { BACKEND_URL } from '../utils/api';

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState('employees'); // 'employees' | 'shifts' | 'reports'

  // State Karyawan
  const [employees, setEmployees] = useState([]);
  const [nik, setNik] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('');
  const [photo, setPhoto] = useState(null);
  const [qrModalEmp, setQrModalEmp] = useState(null);
  const fileInputRef = useRef(null);
  const qrWrapperRef = useRef(null);

  // State Shift
  const [shifts, setShifts] = useState([]);

  // State Laporan
  const [reports, setReports] = useState([]);
  const [filterDate, setFilterDate] = useState(new Date().toISOString().split('T')[0]);
  const [filterShift, setFilterShift] = useState('');

  // Ambil data karyawan
  const fetchEmployees = async () => {
    try {
      const res = await api.get('/employees');
      setEmployees(res.data);
    } catch (err) {
      console.error('Gagal mengambil data karyawan:', err);
    }
  };

  // Ambil data shift
  const fetchShifts = async () => {
    try {
      const res = await api.get('/shifts');
      setShifts(res.data);
    } catch (err) {
      console.error('Gagal mengambil data shift:', err);
    }
  };

  // Ambil laporan klaim makan
  const fetchReports = async () => {
    try {
      const params = { date: filterDate };
      if (filterShift) params.shift_id = filterShift;
      const res = await api.get('/claims/reports', { params });
      setReports(res.data);
    } catch (err) {
      console.error('Gagal mengambil laporan:', err);
    }
  };

  useEffect(() => {
    fetchEmployees();
    fetchShifts();
  }, []);

  useEffect(() => {
    if (activeTab === 'reports') {
      fetchReports();
    }
  }, [activeTab, filterDate, filterShift]);

  // Tambah karyawan baru + upload foto
  const handleAddEmployee = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('nik', nik);
    formData.append('name', name);
    formData.append('department', department);
    if (photo) formData.append('photo', photo);

    try {
      await api.post('/employees', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      alert('Karyawan berhasil ditambahkan!');
      setNik('');
      setName('');
      setDepartment('');
      setPhoto(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      fetchEmployees();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal menambah karyawan.');
    }
  };

  // Ubah status aktif/nonaktif karyawan
  const handleToggleStatus = async (emp) => {
    try {
      await api.put(`/employees/${emp.id}`, {
        is_active: !emp.is_active,
      });
      fetchEmployees();
    } catch (err) {
      alert('Gagal mengubah status karyawan.');
    }
  };

  // Hapus karyawan
  const handleDeleteEmployee = async (id, empName) => {
    if (!window.confirm(`Hapus data karyawan "${empName}"?`)) return;
    try {
      await api.delete(`/employees/${id}`);
      fetchEmployees();
    } catch (err) {
      alert('Gagal menghapus karyawan.');
    }
  };

  // Simpan perubahan jam shift
  const handleUpdateShift = async (shift) => {
    try {
      await api.put(`/shifts/${shift.id}`, {
        shift_name: shift.shift_name,
        start_time: shift.start_time,
        end_time: shift.end_time,
      });
      alert(`Jadwal ${shift.shift_name} berhasil disimpan!`);
      fetchShifts();
    } catch (err) {
      alert('Gagal menyimpan jadwal shift.');
    }
  };

  // Export Laporan ke CSV (Bisa langsung dibuka di Excel)
  const handleExportCSV = () => {
    if (reports.length === 0) {
      alert('Tidak ada data untuk di-export pada tanggal ini.');
      return;
    }

    const headers = ['No', 'Tanggal', 'Jam Ambil', 'NIK', 'Nama Karyawan', 'Departemen', 'Shift', 'Keterangan'];
    const rows = reports.map((r, idx) => [
      idx + 1,
      new Date(r.claim_date).toLocaleDateString('id-ID'),
      new Date(r.claimed_at).toLocaleTimeString('id-ID'),
      `"${r.nik}"`,
      `"${r.name}"`,
      `"${r.department}"`,
      `"${r.shift_name}"`,
      r.is_overtime ? 'Lembur' : 'Reguler',
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Laporan_Makan_Siang_${filterDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Download QR Code saja sebagai file gambar (.PNG) dengan bingkai putih bersih
  const handleDownloadQR = () => {
    if (!qrWrapperRef.current || !qrModalEmp) return;

    const sourceCanvas = qrWrapperRef.current.querySelector('canvas');
    if (!sourceCanvas) return;

    const padding = 20; // Quiet zone agar mudah terbaca scanner 2D
    const canvas = document.createElement('canvas');
    canvas.width = sourceCanvas.width + padding * 2;
    canvas.height = sourceCanvas.height + padding * 2;

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(sourceCanvas, padding, padding);

    const imageUrl = canvas.toDataURL('image/png');
    const downloadLink = document.createElement('a');
    const safeName = qrModalEmp.name.replace(/\s+/g, '_');
    downloadLink.href = imageUrl;
    downloadLink.download = `QR_${qrModalEmp.nik}_${safeName}.png`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };

  return (
    <div className="container">
      {/* MENU TABS */}
      <div className="tabs">
        <button
          className={`tab-btn ${activeTab === 'employees' ? 'active' : ''}`}
          onClick={() => setActiveTab('employees')}
        >
          1. Data Karyawan & QR Code
        </button>
        <button
          className={`tab-btn ${activeTab === 'shifts' ? 'active' : ''}`}
          onClick={() => setActiveTab('shifts')}
        >
          2. Pengaturan 3 Shift
        </button>
        <button
          className={`tab-btn ${activeTab === 'reports' ? 'active' : ''}`}
          onClick={() => setActiveTab('reports')}
        >
          3. Laporan & Rekap Katering
        </button>
      </div>

      {/* TAB 1: MASTER DATA KARYAWAN */}
      {activeTab === 'employees' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="card">
            <h3 style={{ marginBottom: '1rem' }}>Tambah Karyawan Baru</h3>
            <form onSubmit={handleAddEmployee}>
              <div className="form-grid">
                <div className="form-group">
                  <label>NIK Karyawan (Isi Kode QR)</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Contoh: 2026004"
                    value={nik}
                    onChange={(e) => setNik(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Nama Lengkap</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Nama sesuai ID Card"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Departemen</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Contoh: Production / QC"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Foto Wajah (Maks 2MB)</label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="form-control"
                    onChange={(e) => setPhoto(e.target.files[0])}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary">
                + Simpan Data Karyawan
              </button>
            </form>
          </div>

          <div className="card">
            <h3>Daftar Karyawan Terdaftar ({employees.length})</h3>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Foto</th>
                    <th>NIK</th>
                    <th>Nama</th>
                    <th>Departemen</th>
                    <th>Status</th>
                    <th>QR Code ID</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((emp) => (
                    <tr key={emp.id}>
                      <td>
                        {emp.photo_url ? (
                          <img
                            src={`${BACKEND_URL}${emp.photo_url}`}
                            alt={emp.name}
                            style={{ width: '42px', height: '42px', borderRadius: '50%', objectFit: 'cover' }}
                          />
                        ) : (
                          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>No Foto</span>
                        )}
                      </td>
                      <td><strong>{emp.nik}</strong></td>
                      <td>{emp.name}</td>
                      <td>{emp.department}</td>
                      <td>
                        <span className={`badge ${emp.is_active ? 'badge-green' : 'badge-red'}`}>
                          {emp.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td>
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => setQrModalEmp(emp)}
                        >
                          Lihat QR Code
                        </button>
                      </td>
                      <td style={{ display: 'flex', gap: '0.4rem' }}>
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => handleToggleStatus(emp)}
                        >
                          {emp.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteEmployee(emp.id, emp.name)}
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PENGATURAN 3 SHIFT */}
      {activeTab === 'shifts' && (
        <div className="card">
          <h3 style={{ marginBottom: '0.5rem' }}>Pengaturan Jam Operasional 3 Shift</h3>
          <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
            Sistem Kios akan mendeteksi shift secara otomatis berdasarkan jam pada komputer kantin.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {shifts.map((shift, index) => (
              <div
                key={shift.id}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '2fr 1fr 1fr auto',
                  gap: '1rem',
                  alignItems: 'end',
                  padding: '1rem',
                  background: '#f8fafc',
                  borderRadius: '8px',
                }}
              >
                <div className="form-group">
                  <label>Nama Shift</label>
                  <input
                    type="text"
                    className="form-control"
                    value={shift.shift_name}
                    onChange={(e) => {
                      const updated = [...shifts];
                      updated[index].shift_name = e.target.value;
                      setShifts(updated);
                    }}
                  />
                </div>
                <div className="form-group">
                  <label>Jam Mulai</label>
                  <input
                    type="time"
                    className="form-control"
                    value={shift.start_time}
                    onChange={(e) => {
                      const updated = [...shifts];
                      updated[index].start_time = e.target.value;
                      setShifts(updated);
                    }}
                  />
                </div>
                <div className="form-group">
                  <label>Jam Selesai</label>
                  <input
                    type="time"
                    className="form-control"
                    value={shift.end_time}
                    onChange={(e) => {
                      const updated = [...shifts];
                      updated[index].end_time = e.target.value;
                      setShifts(updated);
                    }}
                  />
                </div>
                <button
                  className="btn btn-primary"
                  onClick={() => handleUpdateShift(shift)}
                >
                  Simpan
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: LAPORAN & EXPORT KATERING */}
      {activeTab === 'reports' && (
        <div className="card">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'end',
              gap: '1rem',
              marginBottom: '1.25rem',
            }}
          >
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <div className="form-group">
                <label>Pilih Tanggal</label>
                <input
                  type="date"
                  className="form-control"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Filter Shift</label>
                <select
                  className="form-control"
                  value={filterShift}
                  onChange={(e) => setFilterShift(e.target.value)}
                >
                  <option value="">Semua Shift (1, 2, & 3)</option>
                  {shifts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shift_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div>
                <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Total Porsi: </span>
                <strong style={{ fontSize: '1.3rem', color: '#2563eb' }}>
                  {reports.length} Porsi
                </strong>
              </div>
              <button className="btn btn-success" onClick={handleExportCSV}>
                ⬇ Export Excel (CSV)
              </button>
            </div>
          </div>

          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Jam Ambil</th>
                  <th>NIK</th>
                  <th>Nama Karyawan</th>
                  <th>Departemen</th>
                  <th>Shift</th>
                  <th>Tipe</th>
                </tr>
              </thead>
              <tbody>
                {reports.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', color: '#64748b' }}>
                      Tidak ada data pengambilan makan pada tanggal/shift ini.
                    </td>
                  </tr>
                ) : (
                  reports.map((r, idx) => (
                    <tr key={r.id}>
                      <td>{idx + 1}</td>
                      <td>
                        {new Date(r.claimed_at).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>
                      <td><strong>{r.nik}</strong></td>
                      <td>{r.name}</td>
                      <td>{r.department}</td>
                      <td>{r.shift_name}</td>
                      <td>
                        <span className={`badge ${r.is_overtime ? 'badge-red' : 'badge-green'}`}>
                          {r.is_overtime ? 'Lembur' : 'Reguler'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL PREVIEW QR CODE UNTUK DIUNDUH SEBAGAI GAMBAR (.PNG) */}
      {qrModalEmp && (
        <div className="modal-overlay" onClick={() => setQrModalEmp(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: '0.25rem' }}>{qrModalEmp.name}</h3>
            <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1rem' }}>
              NIK: <strong>{qrModalEmp.nik}</strong> • {qrModalEmp.department}
            </p>

            {/* Hanya area kotak di bawah ini yang disimpan menjadi file .PNG */}
            <div
              ref={qrWrapperRef}
              style={{
                padding: '1rem',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                background: '#ffffff',
                display: 'inline-block',
              }}
            >
              <QRCodeCanvas
                value={String(qrModalEmp.nik)}
                size={180}
                level="H"
              />
            </div>

            <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.75rem' }}>
              Unduh gambar QR Code ini untuk ditempel pada desain ID Card karyawan, atau tampilkan di layar HP saat uji coba.
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', marginTop: '1.25rem' }}>
              <button className="btn btn-primary" onClick={handleDownloadQR}>
                Download QR Code (.png)
              </button>
              <button className="btn btn-outline" onClick={() => setQrModalEmp(null)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}