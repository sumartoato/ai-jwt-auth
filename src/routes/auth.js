const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
require('dotenv').config();

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

// ─── REGISTER (per tenant) ──────────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { tenant, name, email, password } = req.body;

    if (!tenant || !name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Field wajib: tenant, name, email, password.',
      });
    }
    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password minimal 6 karakter.',
      });
    }

    // Cari tenant by slug
    const [tenants] = await pool.query(
      'SELECT id, name, is_active FROM tenants WHERE slug = ?',
      [tenant]
    );
    if (tenants.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Tenant tidak ditemukan.',
      });
    }
    if (!tenants[0].is_active) {
      return res.status(403).json({
        success: false,
        message: 'Tenant sedang non-aktif.',
      });
    }
    const tenantData = tenants[0];

    // Cek email sudah terdaftar di tenant ini
    const [existing] = await pool.query(
      'SELECT id FROM users WHERE tenant_id = ? AND email = ?',
      [tenantData.id, email]
    );
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Email sudah terdaftar di tenant ini.',
      });
    }

    // Hash password & simpan
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const [result] = await pool.query(
      'INSERT INTO users (tenant_id, name, email, password) VALUES (?, ?, ?, ?)',
      [tenantData.id, name, email, hashedPassword]
    );

    // Token dengan info tenant
    const token = jwt.sign(
      {
        id: result.insertId,
        name,
        email,
        tenant_id: tenantData.id,
        tenant_slug: tenant,
        tenant_name: tenantData.name,
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    res.status(201).json({
      success: true,
      message: 'Registrasi berhasil.',
      data: { id: result.insertId, name, email, tenant: tenantData.name },
      token,
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
});

// ─── LOGIN (per tenant) ─────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { tenant, email, password } = req.body;

    if (!tenant || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Field wajib: tenant, email, password.',
      });
    }

    // Cari tenant
    const [tenants] = await pool.query(
      'SELECT id, name, is_active FROM tenants WHERE slug = ?',
      [tenant]
    );
    if (tenants.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Tenant tidak ditemukan.',
      });
    }
    if (!tenants[0].is_active) {
      return res.status(403).json({
        success: false,
        message: 'Tenant sedang non-aktif.',
      });
    }
    const tenantData = tenants[0];

    // Cari user di tenant ini
    const [users] = await pool.query(
      'SELECT id, name, email, password, role, is_active FROM users WHERE tenant_id = ? AND email = ?',
      [tenantData.id, email]
    );
    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Email atau password salah.',
      });
    }

    const user = users[0];

    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        message: 'Akun user sedang non-aktif.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Email atau password salah.',
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        tenant_id: tenantData.id,
        tenant_slug: tenant,
        tenant_name: tenantData.name,
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    res.json({
      success: true,
      message: 'Login berhasil.',
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        tenant: { id: tenantData.id, name: tenantData.name, slug: tenant },
      },
      token,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
});

module.exports = router;
