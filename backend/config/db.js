import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

// Menggunakan Pool agar koneksi database efisien dan tidak mudah putus saat antrean scan padat
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: Number(process.env.DB_PORT) || 5432,
});

// Cek koneksi saat server pertama kali menyala
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌ Gagal terhubung ke PostgreSQL:', err.message);
  } else {
    console.log('✅ Berhasil terhubung ke database PostgreSQL:', process.env.DB_NAME);
    release();
  }
});

export default pool;