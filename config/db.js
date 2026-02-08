import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  user: 'postgres',        
  host: 'localhost',
  database: 'chatbot_db', 
  password: 'root',   
  port: 5432,
});

pool.connect()
  .then(() => console.log("✅ Koneksi ke PostgreSQL berhasil"))
  .catch((err) => console.error("❌ Gagal konek ke PostgreSQL:", err));

export default pool;
