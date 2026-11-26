import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import employeeRoutes from './routes/employeeRoutes.js';
import shiftRoutes from './routes/shiftRoutes.js';
import claimRoutes from './routes/claimRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Konfigurasi __dirname untuk ES Module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
app.use(cors());
app.use(express.json());

// Akses publik untuk menampilkan file foto karyawan yang di-upload
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Endpoint Status Server
app.get('/api/status', (req, res) => {
  res.json({
    status: 'OK',
    message: 'Server Kantin Digital berjalan lancar!',
  });
});

// Daftarkan semua modul route
app.use('/api/employees', employeeRoutes);
app.use('/api/shifts', shiftRoutes);
app.use('/api/claims', claimRoutes);

app.listen(PORT, () => {
  console.log(`🚀 Server backend berjalan di http://localhost:${PORT}`);
});