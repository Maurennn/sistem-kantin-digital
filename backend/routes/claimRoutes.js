import express from 'express';
import pool from '../config/db.js';

const router = express.Router();

// 1. POST Scan Barcode ID Card di Kios Kantin
router.post('/scan', async (req, res) => {
  const { nik, shift_id, is_overtime = false } = req.body;

  if (!nik) {
    return res.status(400).json({
      status: 'INVALID',
      message: 'Barcode NIK kosong atau tidak terbaca.',
    });
  }

  try {
    // A. Cek apakah NIK karyawan terdaftar & aktif
    const empResult = await pool.query('SELECT * FROM employees WHERE nik = $1', [nik.trim()]);

    if (empResult.rows.length === 0) {
      return res.status(404).json({
        status: 'NOT_FOUND',
        message: `NIK "${nik}" tidak terdaftar di sistem!`,
      });
    }

    const employee = empResult.rows[0];

    if (!employee.is_active) {
      return res.status(403).json({
        status: 'INACTIVE',
        message: 'Status karyawan NONAKTIF. Tidak berhak mengambil makan.',
        employee,
      });
    }

    // B. Tentukan Shift aktif (otomatis berdasar jam sekarang, atau dari parameter shift_id saat testing/manual)
    let activeShift = null;

    if (shift_id) {
      const manualShift = await pool.query('SELECT * FROM shifts WHERE id = $1', [shift_id]);
      activeShift = manualShift.rows[0] || null;
    } else {
      const autoShift = await pool.query(`
        SELECT * FROM shifts
        WHERE (start_time <= end_time AND LOCALTIME BETWEEN start_time AND end_time)
           OR (start_time > end_time AND (LOCALTIME >= start_time OR LOCALTIME <= end_time))
        LIMIT 1
      `);
      activeShift = autoShift.rows[0] || null;
    }

    if (!activeShift) {
      return res.status(400).json({
        status: 'OUT_OF_SHIFT',
        message: 'Di luar jam operasional shift makan siang.',
        employee,
      });
    }

    // C. Cek apakah karyawan sudah mengambil makan hari ini (kecuali mode lembur / is_overtime = true)
    const existingClaim = await pool.query(
      `SELECT mc.*, s.shift_name
       FROM meal_claims mc
       JOIN shifts s ON mc.shift_id = s.id
       WHERE mc.employee_id = $1 AND mc.claim_date = CURRENT_DATE AND mc.is_overtime = $2`,
      [employee.id, is_overtime]
    );

    if (existingClaim.rows.length > 0) {
      const prev = existingClaim.rows[0];
      const jamAmbil = new Date(prev.claimed_at).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });

      return res.status(409).json({
        status: 'ALREADY_CLAIMED',
        message: `DITOLAK! Sudah mengambil makan hari ini pada ${prev.shift_name} pukul ${jamAmbil}.`,
        employee,
        previous_claim: prev,
      });
    }

    // D. Catat pengambilan makan siang ke database
    const insertClaim = await pool.query(
      `INSERT INTO meal_claims (employee_id, shift_id, is_overtime)
       VALUES ($1, $2, $3) RETURNING *`,
      [employee.id, activeShift.id, is_overtime]
    );

    res.status(201).json({
      status: 'APPROVED',
      message: 'SILAKAN AMBIL MAKAN SIANG',
      employee,
      shift: activeShift,
      claim: insertClaim.rows[0],
    });
  } catch (err) {
    res.status(500).json({
      status: 'ERROR',
      message: 'Terjadi kesalahan pada server saat memproses scan.',
      error: err.message,
    });
  }
});

// 2. GET Ringkasan & Riwayat Scan Hari Ini (untuk Live Counter di Layar Kios)
router.get('/today', async (req, res) => {
  try {
    const summary = await pool.query(`
      SELECT s.id AS shift_id, s.shift_name, COUNT(mc.id)::INT AS total_claimed
      FROM shifts s
      LEFT JOIN meal_claims mc ON s.id = mc.shift_id AND mc.claim_date = CURRENT_DATE
      GROUP BY s.id, s.shift_name
      ORDER BY s.id ASC
    `);

    const recent = await pool.query(`
      SELECT mc.id, mc.claimed_at, mc.is_overtime, e.nik, e.name, e.department, e.photo_url, s.shift_name
      FROM meal_claims mc
      JOIN employees e ON mc.employee_id = e.id
      JOIN shifts s ON mc.shift_id = s.id
      WHERE mc.claim_date = CURRENT_DATE
      ORDER BY mc.claimed_at DESC
      LIMIT 10
    `);

    const totalToday = summary.rows.reduce((acc, row) => acc + row.total_claimed, 0);

    res.json({
      total_today: totalToday,
      per_shift: summary.rows,
      recent_scans: recent.rows,
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat ringkasan hari ini', error: err.message });
  }
});

// 3. GET Laporan Rekapitulasi (Filter Tanggal & Shift untuk Admin HR / Katering)
router.get('/reports', async (req, res) => {
  const { date, shift_id } = req.query;

  try {
    let query = `
      SELECT mc.id, mc.claim_date, mc.claimed_at, mc.is_overtime,
             e.nik, e.name, e.department,
             s.shift_name
      FROM meal_claims mc
      JOIN employees e ON mc.employee_id = e.id
      JOIN shifts s ON mc.shift_id = s.id
      WHERE mc.claim_date = COALESCE($1::DATE, CURRENT_DATE)
    `;
    const params = [date || null];

    if (shift_id) {
      query += ` AND mc.shift_id = $2`;
      params.push(shift_id);
    }

    query += ` ORDER BY mc.claimed_at DESC`;

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil laporan', error: err.message });
  }
});

export default router;