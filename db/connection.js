const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

// Test de conexión
pool.connect()
  .then(client => {
    console.log("✅ Conectado a Supabase desde Glitch");
    client.release();
  })
  .catch(err => {
    console.error("❌ Error de conexión a Supabase:", err.message);
  });

module.exports = pool;