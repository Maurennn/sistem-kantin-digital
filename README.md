# 🍱 Digital Canteen Kiosk

Sistem **Self-Service Barcode Kiosk** untuk pengambilan jatah makan siang karyawan.
Menggantikan kupon kertas dengan alur scan barcode + verifikasi visual foto oleh petugas kantin.

## 📖 About

Karyawan mengantre di kantin → memindai barcode/ID Card → sistem otomatis memvalidasi (status aktif, jam shift, kuota harian) → layar kiosk menampilkan foto untuk diverifikasi petugas → jika valid, diproses dan tercatat.

## ✨ Features

- **Barcode Scanning** via USB Barcode Scanner (HID keyboard — auto-types NIK + Enter)
- **Visual Verification** — foto karyawan ukuran besar untuk dicocokkan petugas
- **Auto Shift Detection** — shift aktif berdasarkan jam sistem (atau manual override)
- **Overtime Support** — flag `is_overtime` untuk kuota lembur
- **Double-Claim Prevention** — unique constraint harian per karyawan
- **Audio Feedback** — suara success / error (Web Audio API)
- **Live Counter** — total porsi & riwayat scan real-time
- **Admin Dashboard** — CRUD karyawan, upload foto, generate QR code, export laporan CSV

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, Tailwind CSS 4, React Router 7, Axios, qrcode.react, react-barcode |
| Backend | Node.js (ES Modules), Express 5, pg (PostgreSQL), multer, cors, dotenv |
| Database | PostgreSQL |

## 📁 Project Structure

```
├── backend/
│   ├── index.js            # Express entry point
│   ├── config/db.js        # pg Pool connection
│   ├── routes/             # employee, shift, claim routes
│   └── uploads/            # Employee photo storage
└── frontend/
    ├── src/
    │   ├── pages/          # KioskPage, AdminPage
    │   ├── utils/          # api.js (Axios), sound.js
    │   └── App.jsx         # Routing
    └── .env
```

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL running locally
- Backend & frontend dependencies installed separately (no monorepo root install)

### Installation

```bash
# Backend
cd backend
npm install
npm run dev

# Frontend (in another terminal)
cd frontend
npm install
npm run dev
```

### Environment Variables

**backend/.env**
```
PORT=5000
DB_USER=postgres
DB_PASSWORD=your_password
DB_NAME=canteen_system
DB_HOST=localhost
DB_PORT=5432
```

**frontend/.env**
```
VITE_API_URL=http://localhost:5000/api
VITE_BACKEND_URL=http://localhost:5000
```

## 🗄 Database

Database `canteen_system` with tables:
- `employees` — NIK, name, department, photo_url, is_active
- `shifts` — shift_name, start_time, end_time
- `meal_claims` — employee_id, shift_id, claim_date, claimed_at, is_overtime

Constraint: `UNIQUE (employee_id, claim_date, is_overtime)`

## 🔌 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/claims/scan` | Process barcode scan validation |
| GET | `/api/claims/today` | Daily meal count & recent scans |
| GET | `/api/claims/reports` | Reports with date/shift filters |
| GET | `/api/employees` | List employees |
| POST | `/api/employees` | Add employee (multipart/form-data, photo optional) |
| PUT | `/api/employees/:id` | Update employee / toggle status / replace photo |
| DELETE | `/api/employees/:id` | Delete employee |
| GET | `/api/shifts` | Get shifts |
| PUT | `/api/shifts/:id` | Update shift times |

## 🧪 Testing

- Use Kiosk page input to type NIK + Enter to simulate scanner input.

## 📌 Notes

- Backend runs on **Port 5000** by default.
- Uploaded employee photos are served from `backend/uploads`.
- Shift detection uses PostgreSQL `LOCALTIME` — ensure DB timezone is configured correctly.

## 📄 License

All rights reserved.
