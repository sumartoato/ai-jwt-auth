const jwt = require('jsonwebtoken');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret';

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Akses ditolak. Token tidak ditemukan.',
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    if (!decoded.tenant_id || !decoded.tenant_slug) {
      return res.status(403).json({
        success: false,
        message: 'Token tidak valid — informasi tenant tidak ditemukan.',
      });
    }

    req.user = decoded;
    next();
  } catch (err) {
    const msg = err.name === 'TokenExpiredError'
      ? 'Token sudah kedaluwarsa, silakan login ulang.'
      : 'Token tidak valid.';
    return res.status(403).json({ success: false, message: msg });
  }
}

/** Middleware: akses khusus role admin */
function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Akses ditolak. Hanya admin yang bisa mengakses endpoint ini.',
    });
  }
  next();
}

module.exports = { authenticateToken, requireAdmin };
