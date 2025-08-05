console.log("auth.js cargado ✅");
const express = require('express');
const router = express.Router();
const pool = require('../db/connection');
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
const multer = require('multer');
const fs = require('fs');
require('dotenv').config();

// Configurar transporter para enviar correos
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

function generarCodigo() {
  return crypto.randomInt(100000, 999999).toString();
}

function enviarCorreo(correo, codigo) {
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: correo,
    subject: 'Código de verificación',
    text: `Tu código de verificación es: ${codigo}`
  };

  return transporter.sendMail(mailOptions);
}

// 📸 Configurar Multer para subir la foto de perfil
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const dir = 'public/uploads';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: function (req, file, cb) {
    const ext = file.originalname.split('.').pop();
    cb(null, `foto_${req.params.id}.${ext}`);
  }
});
const upload = multer({ storage });

// 📩 Ruta para subir foto de perfil
router.post('/subir-foto/:id', upload.single('foto'), async (req, res) => {
  const { id } = req.params;
  const filename = req.file.filename;

  try {
    await pool.query('UPDATE usuarios SET foto_perfil = $1 WHERE id = $2', [filename, id]);
    res.json({ success: true, message: 'Foto actualizada', filename });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error al subir la foto' });
  }
});

// ✅ Registro de usuario
router.post('/register', async (req, res) => {
  const { nombre, apellido, cumple, correo, usuario, contrasena } = req.body;
  const codigo = generarCodigo();

  try {
    const hashedPassword = await bcrypt.hash(contrasena, 10);
    await pool.query(
      `INSERT INTO usuarios (nombre, apellido, cumple, correo, usuario, contrasena, verification_code, is_verified)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [nombre, apellido, cumple, correo, usuario, hashedPassword, codigo, false]
    );
    await enviarCorreo(correo, codigo);
    res.json({ success: true, message: 'Usuario registrado y código enviado' });
  } catch (error) {
    console.error('Error en /register:', error);
    res.status(500).json({ success: false, message: 'Error al registrar usuario' });
  }
});

// ✅ Login de usuario
router.post('/login', async (req, res) => {
  const { usuario, contrasena } = req.body;

  try {
    const result = await pool.query('SELECT * FROM usuarios WHERE usuario = $1', [usuario]);

    if (result.rows.length > 0) {
      const user = result.rows[0];
      const validPassword = await bcrypt.compare(contrasena, user.contrasena);

      if (validPassword) {
        res.json({
          success: true,
          message: 'Acceso permitido',
          rol: user.rol,
          usuario: user.usuario,
          id: user.id,
          nombre: user.nombre,
          apellido: user.apellido,
          correo: user.correo,
          foto: user.foto_perfil || null
        });
      } else {
        res.json({ success: false, message: 'Contraseña incorrecta' });
      }
    } else {
      res.json({ success: false, message: 'Usuario no encontrado' });
    }
  } catch (error) {
  console.error("🧨 Error en /login:", error.message);
  res.status(500).json({ success: false, message: 'Error al iniciar sesión', error: error.message });
}

});

// 📤 Reenviar código
router.post('/enviar-codigo', async (req, res) => {
  const { correo } = req.body;
  if (!correo) return res.status(400).json({ error: 'Correo es requerido' });

  const codigo = generarCodigo();
  try {
    const result = await pool.query('SELECT * FROM usuarios WHERE correo = $1', [correo]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Correo no encontrado' });
    }

    await pool.query('UPDATE usuarios SET verification_code = $1 WHERE correo = $2', [codigo, correo]);
    await enviarCorreo(correo, codigo);

    res.json({ mensaje: 'Código reenviado correctamente' });
  } catch (error) {
    console.error('Error en /enviar-codigo:', error);
    res.status(500).json({ error: 'Error al enviar el correo' });
  }
});

// ✅ Validar código
router.post('/validar-codigo', async (req, res) => {
  const { correo, codigo } = req.body;
  try {
    const result = await pool.query(
      'SELECT * FROM usuarios WHERE correo = $1 AND verification_code = $2',
      [correo, codigo]
    );

    if (result.rows.length > 0) {
      await pool.query(
        'UPDATE usuarios SET is_verified = TRUE, verification_code = NULL WHERE correo = $1',
        [correo]
      );
      res.json({ success: true, message: 'Correo verificado correctamente' });
    } else {
      res.json({ success: false, message: 'Código incorrecto o correo no encontrado' });
    }
  } catch (error) {
    console.error('Error en /validar-codigo:', error);
    res.status(500).json({ success: false, message: 'Error en el servidor' });
  }
});

// 📄 Obtener perfil
router.get('/perfil/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(`
      SELECT nombre, apellido, usuario, correo, cumple, rol, foto_perfil 
      FROM usuarios 
      WHERE id = $1
    `, [id]);

    if (result.rows.length > 0) {
      res.json({ success: true, user: result.rows[0] });
    } else {
      res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    }
  } catch (err) {
    console.error('Error al obtener perfil:', err);
    res.status(500).json({ success: false, message: 'Error al obtener perfil' });
  }
});

// ✏️ Actualizar perfil admin
router.put('/admin-update', async (req, res) => {
  const { id, nombre, apellido, correo, usuario, cumple } = req.body;

  try {
    await pool.query(`
      UPDATE usuarios 
      SET nombre = $1, apellido = $2, correo = $3, usuario = $4, cumple = $5 
      WHERE id = $6
    `, [nombre, apellido, correo, usuario, cumple, id]);

    res.json({ success: true, message: 'Perfil actualizado correctamente' });
  } catch (error) {
    console.error('Error al actualizar perfil:', error);
    res.status(500).json({ success: false, message: 'Error al actualizar perfil' });
  }
});
// Obtener usuarios reales (excepto admin)
router.get('/usuarios', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, nombre, apellido, usuario
      FROM usuarios
      WHERE usuario != 'admin'
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener usuarios:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});
// ✏️ Actualizar perfil usuario
router.put('/usuario-update', async (req, res) => {
  const { id, nombre, apellido, correo, usuario, cumple } = req.body;

  try {
    await pool.query(`
      UPDATE usuarios 
      SET nombre = $1, apellido = $2, correo = $3, usuario = $4, cumple = $5 
      WHERE id = $6
    `, [nombre, apellido, correo, usuario, cumple, id]);

    res.json({ success: true, message: 'Perfil de usuario actualizado correctamente' });
  } catch (error) {
    console.error('Error al actualizar perfil de usuario:', error);
    res.status(500).json({ success: false, message: 'Error al actualizar el perfil' });
  }
});
router.post('/enviar-ayuda', async (req, res) => {
  const { nombre, correo, mensaje } = req.body;

  if (!nombre || !correo || !mensaje) {
    return res.status(400).json({ success: false, message: 'Faltan campos requeridos.' });
  }

  try {
    await transporter.sendMail({
      from: `"Centro de Ayuda GafIA" <${correo}>`,  // <--- el usuario como remitente
      to: 'ricardosigua1234@gmail.com',
      subject: 'Nuevo mensaje desde el Centro de Ayuda',
      html: `
        <h3>Nuevo mensaje de ayuda</h3>
        <p><strong>Nombre:</strong> ${nombre}</p>
        <p><strong>Correo:</strong> ${correo}</p>
        <p><strong>Mensaje:</strong></p>
        <p>${mensaje}</p>
      `
    });

    res.json({ success: true, message: '¡Mensaje enviado exitosamente!' });
  } catch (error) {
    console.error('Error al enviar correo:', error);
    res.status(500).json({ success: false, message: 'Error al enviar el mensaje.' });
  }
});


module.exports = router;