import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import pool from '../config/db.js';

const router = express.Router();

// Pastikan folder 'uploads' tersedia otomatis
const uploadDir = 'uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Konfigurasi penyimpanan foto dengan Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'emp-' + uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // Maksimal ukuran foto 2MB
});

// 1. GET semua karyawan
router.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM employees ORDER BY id DESC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil data karyawan', error: err.message });
  }
});

// 2. POST tambah karyawan baru (+ upload foto opsional)
router.post('/', upload.single('photo'), async (req, res) => {
  const { nik, name, department } = req.body;
  const photoUrl = req.file ? `/uploads/${req.file.filename}` : null;

  if (!nik || !name || !department) {
    return res.status(400).json({ message: 'NIK, Nama, dan Departemen wajib diisi!' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO employees (nik, name, department, photo_url)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [nik.trim(), name.trim(), department.trim(), photoUrl]
    );
    res.status(201).json({
      message: 'Karyawan berhasil ditambahkan',
      data: result.rows[0],
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: `NIK ${nik} sudah terdaftar!` });
    }
    res.status(500).json({ message: 'Gagal menambah karyawan', error: err.message });
  }
});

// 3. PUT update data karyawan / status aktif / ganti foto
router.put('/:id', upload.single('photo'), async (req, res) => {
  const { id } = req.params;
  const { nik, name, department, is_active } = req.body;

  try {
    const existing = await pool.query('SELECT * FROM employees WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ message: 'Karyawan tidak ditemukan' });
    }

    const current = existing.rows[0];
    const photoUrl = req.file ? `/uploads/${req.file.filename}` : current.photo_url;
    const activeStatus = is_active !== undefined ? is_active === 'true' || is_active === true : current.is_active;

    const result = await pool.query(
      `UPDATE employees
       SET nik = $1, name = $2, department = $3, photo_url = $4, is_active = $5
       WHERE id = $6 RETURNING *`,
      [
        nik ? nik.trim() : current.nik,
        name ? name.trim() : current.name,
        department ? department.trim() : current.department,
        photoUrl,
        activeStatus,
        id,
      ]
    );

    res.json({
      message: 'Data karyawan berhasil diperbarui',
      data: result.rows[0],
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memperbarui karyawan', error: err.message });
  }
});

// 4. DELETE hapus karyawan
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('DELETE FROM employees WHERE id = $1 RETURNING *', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Karyawan tidak ditemukan' });
    }
    res.json({ message: 'Karyawan berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ message: 'Gagal menghapus karyawan', error: err.message });
  }
});

export default router;