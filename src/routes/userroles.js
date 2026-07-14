const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

/**
 * @openapi
 * /api/users/{userId}/roles:
 *   get:
 *     tags: [UserRoles]
 *     summary: Daftar roles milik seorang user
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: integer }
 *     responses: { 200: { description: OK } }
 */
router.get('/:userId/roles', authenticateToken, async (req, res) => {
  try {
    const [roles] = await pool.query(
      `SELECT r.* FROM roles r
       JOIN userroles ur ON ur.role_id = r.id
       JOIN users u ON u.id = ur.user_id
       WHERE ur.user_id = ? AND u.tenant_id = ?`,
      [req.params.userId, req.user.tenant_id]
    );
    res.json({ success: true, data: roles });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal mengambil roles user.' });
  }
});

/**
 * @openapi
 * /api/users/{userId}/roles:
 *   post:
 *     tags: [UserRoles]
 *     summary: Assign role ke user
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [role_id]
 *             properties:
 *               role_id: { type: integer, example: 1 }
 *     responses: { 201: { description: Created } }
 */
router.post('/:userId/roles', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { role_id } = req.body;
    if (!role_id) return res.status(400).json({ success: false, message: 'role_id wajib diisi.' });

    // Validasi user milik tenant
    const [user] = await pool.query('SELECT id FROM users WHERE id=? AND tenant_id=?', [req.params.userId, req.user.tenant_id]);
    if (!user.length) return res.status(404).json({ success: false, message: 'User tidak ditemukan.' });

    // Validasi role milik tenant
    const [role] = await pool.query('SELECT id FROM roles WHERE id=? AND tenant_id=?', [role_id, req.user.tenant_id]);
    if (!role.length) return res.status(404).json({ success: false, message: 'Role tidak ditemukan.' });

    await pool.query('INSERT IGNORE INTO userroles (user_id, role_id) VALUES (?, ?)', [req.params.userId, role_id]);
    res.status(201).json({ success: true, message: 'Role berhasil di-assign ke user.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal assign role.' });
  }
});

/**
 * @openapi
 * /api/users/{userId}/roles/{roleId}:
 *   delete:
 *     tags: [UserRoles]
 *     summary: Hapus role dari user
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: integer }
 *       - in: path
 *         name: roleId
 *         required: true
 *         schema: { type: integer }
 *     responses: { 200: { description: OK } }
 */
router.delete('/:userId/roles/:roleId', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const [result] = await pool.query(
      `DELETE ur FROM userroles ur
       JOIN users u ON u.id = ur.user_id
       WHERE ur.user_id=? AND ur.role_id=? AND u.tenant_id=?`,
      [req.params.userId, req.params.roleId, req.user.tenant_id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Relasi user-role tidak ditemukan.' });
    res.json({ success: true, message: 'Role berhasil dihapus dari user.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal hapus role dari user.' });
  }
});

module.exports = router;
