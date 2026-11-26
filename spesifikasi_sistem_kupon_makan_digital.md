# Blueprint Sistem Pengambilan Makan Siang Digital (Digital Canteen Kiosk)

## 1. Latar Belakang & Analisis Masalah
Perusahaan saat ini masih menggunakan kupon kertas untuk pembagian jatah makan karyawan. Metode manual ini memiliki risiko kehilangan kupon, pemalsuan, antrean panjang, serta kesulitan dalam merekap tagihan vendor katering.

### Batasan Operasional (Constraints)
1. **Larangan Membawa HP:** Beberapa departemen produksi tidak diperbolehkan membawa ponsel ke area kerja/kantin, sehingga sistem berbasis aplikasi *mobile* atau QR di HP karyawan tidak dapat diterapkan.
2. **ID Card Konvensional:** Kartu identitas karyawan tidak memiliki chip RFID/NFC (hanya kartu cetak biasa berisi foto, nama, dan NIK).
3. **Menu Seragam:** Seluruh jenis jatah makanan sama (tidak ada pemilihan variasi menu saat transaksi).
4. **Sistem 3 Shift:** Operasional pabrik berjalan dalam 3 pembagian waktu kerja (Shift 1, Shift 2, dan Shift 3).
5. **Pencegahan Kecurangan (Titip Makan):** Sistem harus mencegah penyalahgunaan seperti memasukkan NIK teman secara manual atau mengklaim jatah makan lebih dari sekali dalam sehari.

---

## 2. Solusi Arsitektur Sistem
Sistem dirancang menggunakan pendekatan **Self-Service Barcode Kiosk + Visual Verification** berbasis web (*Client-Server Architecture*):
* **Identifikasi via Barcode/QR:** Setiap ID Card karyawan ditambahkan cetakan *barcode* atau *QR Code* yang merepresentasikan NIK. Karyawan melakukan pemindaian (*self-scan*) secara mandiri di area kantin.
* **Verifikasi Visual oleh Petugas:** Setelah barcode dipindai, layar kios menampilkan **Foto Karyawan ukuran besar, Nama, NIK, dan Departemen**. Petugas kantin mencocokkan wajah karyawan di antrean dengan foto di layar sebelum menyerahkan kotak makan.

### Tech Stack
* **Database:** PostgreSQL (v12+)
* **Backend:** Node.js + Express.js (ES Modules), `pg` (Pool Connection), `multer` (upload foto), `cors`, `dotenv`
* **Frontend:** React + Vite, Tailwind CSS, `axios`, `react-router-dom`, `qrcode.react`, `react-barcode`

---

## 3. Alur Kerja Operasional (SOP)

### A. Alur Pengambilan Makan di Kantin (`/kiosk`)
1. Karyawan mengantre dan memindai *barcode* ID Card pada *USB Barcode Scanner* di meja kantin.
2. Sistem mengirim data NIK ke server Node.js secara otomatis (tanpa perlu menekan tombol mouse, input fokus otomatis).
3. Backend melakukan validasi:
   * **Validasi Keaktifan:** Apakah NIK terdaftar dan status karyawan masih aktif?
   * **Validasi Jam Shift:** Sistem mendeteksi shift aktif berdasarkan `LOCALTIME` PostgreSQL atau input manual untuk pengujian.
   * **Validasi Duplikasi:** Apakah karyawan tersebut sudah mengambil jatah makan pada hari ini (berdasarkan `claim_date` & `is_overtime`)?
4. **Respon Layar & Audio:**
   * **VALID (Hijau):** Muncul foto karyawan, nama, departemen, pesan sukses, serta suara nada tinggi 2x.
   * **DITOLAK (Merah):** Muncul peringatan merah (Double Claim / Inactive), pesan error, serta suara nada rendah panjang.
5. Layar otomatis kembali ke mode siap pindai (*standby*) setelah 4,5 detik.

### B. Mode Lembur (Overtime)
Tersedia opsi checkbox "Kuota Lembur" di layar kios. Jika dicentang, sistem mengizinkan klaim makan kedua pada hari yang sama dengan penanda `is_overtime = true`.

---

## 4. Desain Database (PostgreSQL)

Nama Database: **`canteen_system`**

### Entity Relationship & Struktur Tabel

#### 1. `employees` (Master Data Karyawan)
- `id`: `SERIAL PRIMARY KEY`
- `nik`: `VARCHAR(20) UNIQUE NOT NULL`
- `name`: `VARCHAR(100) NOT NULL`
- `department`: `VARCHAR(50) NOT NULL`
- `photo_url`: `TEXT` (Disimpan di `/backend/uploads/`)
- `is_active`: `BOOLEAN DEFAULT TRUE`
- `created_at`: `TIMESTAMP DEFAULT CURRENT_TIMESTAMP`

#### 2. `shifts` (Master Jadwal 3 Shift)
- `id`: `SERIAL PRIMARY KEY`
- `shift_name`: `VARCHAR(50) NOT NULL` (Shift 1, 2, 3)
- `start_time`: `TIME NOT NULL`
- `end_time`: `TIME NOT NULL`

#### 3. `meal_claims` (Log Transaksi)
- `id`: `SERIAL PRIMARY KEY`
- `employee_id`: `INT REFERENCES employees(id)`
- `shift_id`: `INT REFERENCES shifts(id)`
- `claim_date`: `DATE DEFAULT CURRENT_DATE`
- `claimed_at`: `TIMESTAMP DEFAULT CURRENT_TIMESTAMP`
- `is_overtime`: `BOOLEAN DEFAULT FALSE`

> **Aturan Integritas Data:** Diterapkan `UNIQUE (employee_id, claim_date, is_overtime)` untuk menjamin 1 porsi per kategori (Reguler/Lembur) per hari.

---

## 5. Struktur Folder & Endpoint API

### Struktur Folder
```text
Projek Kecil/
├── backend/
│   ├── config/db.js        # Pool connection
│   ├── routes/             # employeeRoutes, shiftRoutes, claimRoutes
│   ├── uploads/            # Foto karyawan (static)
│   ├── index.js            # Entry point
│   └── .env
└── frontend/
    ├── src/
    │   ├── pages/          # KioskPage, AdminPage
    │   ├── utils/          # api.js, sound.js
    │   └── App.jsx         # Routing (React Router)
    └── .env
```

### Daftar Endpoint Utama
- `POST /api/claims/scan`: Proses utama pengambilan makan.
- `GET /api/claims/today`: Data porsi & riwayat untuk dashboard kios.
- `GET /api/claims/reports`: Laporan harian/shift untuk admin (Export CSV).
- `GET/POST/PUT/DELETE /api/employees`: Manajemen data karyawan & upload foto.
- `GET/PUT /api/shifts`: Pengaturan jam operasional.

---

## 6. Fitur Unggulan
* **Audio Feedback:** Memudahkan petugas mengetahui status scan tanpa terus menatap layar.
* **Auto-Focus Logic:** Input scanner selalu siap tanpa intervensi mouse.
* **CSV Export:** Laporan siap pakai untuk penagihan vendor katering.
* **Live Counter:** Menampilkan total porsi per shift secara real-time.
