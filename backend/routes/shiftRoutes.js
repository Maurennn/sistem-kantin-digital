import express from 'express';
import pool from '../config/db.js';

const router = express.Router();

// 1. GET semua jadwal shift
router.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM shifts ORDER BY id ASC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil data shift', error: err.message });
  }
});

// 2. PUT ubah nama atau jam shift
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { shift_name, start_time, end_time } = req.body;

  try {
    const result = await pool.query(
      `UPDATE shifts
       SET shift_name = $1, start_time = $2, end_time = $3
       WHERE id = $4 RETURNING *`,
      [shift_name, start_time, end_time, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Shift tidak ditemukan' });
    }

    res.json({
      message: 'Jadwal shift berhasil diperbarui',
      data: result.rows[0],
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memperbarui shift', error: err.message });
  }
});

export default router;