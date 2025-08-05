const express = require('express');
const app = express();
const path = require('path');
require('dotenv').config();
const authRoutes = require('./routes/auth');

// 📦 Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 🗂️ Servir archivos estáticos de la carpeta public
app.use(express.static(path.join(__dirname, 'public')));

// 🖼️ Acceso público a las fotos de perfil
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// 🔐 Rutas
app.use('/auth', authRoutes);

app.use((req, res, next) => {
  console.log(`[${req.method}] ${req.url}`);
  next();
});

// 🚀 Arrancar servidor
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Servidor corriendo en el puerto ${PORT}`));