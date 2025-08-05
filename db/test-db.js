// test-db.js
const pool = require('./connection'); // o './database' si así lo llamaste

async function testConnection() {
  try {
    const result = await pool.query('SELECT NOW()');
    console.log("✅ Conectado a Supabase. Hora actual del servidor:", result.rows[0].now);
  } catch (error) {
    console.error("❌ Error al conectar con Supabase:", error.message);
  } finally {
    pool.end();
  }
}

testConnection();
