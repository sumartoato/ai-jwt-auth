const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

/**
 * @openapi
 * /api/roles/{roleId}/menus:
 *   get:
 *     tags: [RoleMenus]
 *     summary: Daftar menu yang bisa diakses oleh suatu role
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: roleId
 *         required: true
 *         schema: { type: integer }
 *     responses: { 200: { description: OK } }
 */
router.get('/:roleId/menus', authenticateToken, async (req, res) => {
  try {
    const [menus] = await pool.query(
      `SELECT m.* FROM menus m
       JOIN role_menus rm ON rm.menu_id = m.id
       JOIN roles r ON r.id = rm.role_id
       WHERE rm.role_id = ? AND r.tenant_id = ?
       ORDER BY m.order_no`,
      [req.params.roleId, req.user.tenant_id]
    );
    res.json({ success: true, data: menus });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal mengambil menu role.' });
  }
});

/**
 * @openapi
 * /api/roles/{roleId}/menus:
 *   post:
 *     tags: [RoleMenus]
 *     summary: Assign menu ke role
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: roleId
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [menu_id]
 *             properties:
 *               menu_id: { type: integer, example: 1 }
 *     responses: { 201: { description: Created } }
 */
router.post('/:roleId/menus', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { menu_id } = req.body;
    if (!menu_id) return res.status(400).json({ success: false, message: 'menu_id wajib diisi.' });

    // Validasi role milik tenant
    const [role] = await pool.query('SELECT id FROM roles WHERE id=? AND tenant_id=?', [req.params.roleId, req.user.tenant_id]);
    if (!role.length) return res.status(404).json({ success: false, message: 'Role tidak ditemukan.' });

    // Validasi menu milik tenant
    const [menu] = await pool.query('SELECT id FROM menus WHERE id=? AND tenant_id=?', [menu_id, req.user.tenant_id]);
    if (!menu.length) return res.status(404).json({ success: false, message: 'Menu tidak ditemukan.' });

    await pool.query('INSERT IGNORE INTO role_menus (role_id, menu_id) VALUES (?, ?)', [req.params.roleId, menu_id]);
    res.status(201).json({ success: true, message: 'Menu berhasil di-assign ke role.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal assign menu ke role.' });
  }
});

/**
 * @openapi
 * /api/roles/{roleId}/menus/{menuId}:
 *   delete:
 *     tags: [RoleMenus]
 *     summary: Hapus menu dari role
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: roleId
 *         required: true
 *         schema: { type: integer }
 *       - in: path
 *         name: menuId
 *         required: true
 *         schema: { type: integer }
 *     responses: { 200: { description: OK } }
 */
router.delete('/:roleId/menus/:menuId', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const [result] = await pool.query(
      `DELETE rm FROM role_menus rm
       JOIN roles r ON r.id = rm.role_id
       WHERE rm.role_id=? AND rm.menu_id=? AND r.tenant_id=?`,
      [req.params.roleId, req.params.menuId, req.user.tenant_id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Relasi role-menu tidak ditemukan.' });
    res.json({ success: true, message: 'Menu berhasil dihapus dari role.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal hapus menu dari role.' });
  }
});

module.exports = router;
