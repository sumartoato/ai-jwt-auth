const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

/**
 * @openapi
 * /api/menus:
 *   get:
 *     tags: [Menus]
 *     summary: Daftar menu tenant (hierarki, parent-child)
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id: { type: integer }
 *                       name: { type: string }
 *                       path: { type: string, nullable: true }
 *                       icon: { type: string, nullable: true }
 *                       parent_id: { type: integer, nullable: true }
 *                       order_no: { type: integer }
 *                       children: { type: array, items: { type: object } }
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    const [menus] = await pool.query(
      'SELECT * FROM menus WHERE tenant_id = ? ORDER BY order_no',
      [req.user.tenant_id]
    );
    // Build tree
    const map = {};
    const tree = [];
    menus.forEach(m => { map[m.id] = { ...m, children: [] }; });
    menus.forEach(m => {
      if (m.parent_id && map[m.parent_id]) map[m.parent_id].children.push(map[m.id]);
      else tree.push(map[m.id]);
    });
    res.json({ success: true, data: tree });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal mengambil data menus.' });
  }
});

/**
 * @openapi
 * /api/menus/{id}:
 *   get:
 *     tags: [Menus]
 *     summary: Detail menu
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses: { 200: { description: OK } }
 */
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const [menus] = await pool.query(
      'SELECT * FROM menus WHERE id = ? AND tenant_id = ?',
      [req.params.id, req.user.tenant_id]
    );
    if (!menus.length) return res.status(404).json({ success: false, message: 'Menu tidak ditemukan.' });
    res.json({ success: true, data: menus[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal mengambil data menu.' });
  }
});

/**
 * @openapi
 * /api/menus:
 *   post:
 *     tags: [Menus]
 *     summary: Buat menu baru
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, slug]
 *             properties:
 *               name: { type: string, example: "Proyek" }
 *               slug: { type: string, example: "proyek" }
 *               icon: { type: string, example: "FolderKanban" }
 *               path: { type: string, example: "/proyek" }
 *               parent_id: { type: integer, nullable: true, example: null }
 *               order_no: { type: integer, example: 5 }
 *     responses: { 201: { description: Created } }
 */
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, slug, icon, path, parent_id, order_no } = req.body;
    if (!name || !slug) {
      return res.status(400).json({ success: false, message: 'Field name dan slug wajib diisi.' });
    }
    // Validasi parent_id milik tenant yang sama
    if (parent_id) {
      const [parent] = await pool.query('SELECT id FROM menus WHERE id=? AND tenant_id=?', [parent_id, req.user.tenant_id]);
      if (!parent.length) return res.status(400).json({ success: false, message: 'Parent menu tidak valid.' });
    }
    const [result] = await pool.query(
      'INSERT INTO menus (tenant_id, name, slug, icon, path, parent_id, order_no) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.user.tenant_id, name, slug, icon || null, path || null, parent_id || null, order_no || 0]
    );
    res.status(201).json({ success: true, message: 'Menu berhasil dibuat.', data: { id: result.insertId, name, slug } });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Slug menu sudah ada.' });
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal membuat menu.' });
  }
});

/**
 * @openapi
 * /api/menus/{id}:
 *   put:
 *     tags: [Menus]
 *     summary: Update menu
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               slug: { type: string }
 *               icon: { type: string }
 *               path: { type: string }
 *               parent_id: { type: integer, nullable: true }
 *               order_no: { type: integer }
 *               is_active: { type: integer }
 *     responses: { 200: { description: OK } }
 */
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, slug, icon, path, parent_id, order_no, is_active } = req.body;
    if (parent_id && parent_id == req.params.id) {
      return res.status(400).json({ success: false, message: 'Menu tidak bisa menjadi parent dirinya sendiri.' });
    }
    const [result] = await pool.query(
      `UPDATE menus SET
        name=COALESCE(?,name), slug=COALESCE(?,slug), icon=COALESCE(?,icon),
        path=COALESCE(?,path), parent_id=COALESCE(?,parent_id),
        order_no=COALESCE(?,order_no), is_active=COALESCE(?,is_active)
       WHERE id=? AND tenant_id=?`,
      [name, slug, icon, path, parent_id, order_no, is_active, req.params.id, req.user.tenant_id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Menu tidak ditemukan.' });
    res.json({ success: true, message: 'Menu berhasil diupdate.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Slug menu sudah ada.' });
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal update menu.' });
  }
});

/**
 * @openapi
 * /api/menus/{id}:
 *   delete:
 *     tags: [Menus]
 *     summary: Hapus menu (child ikut terhapus via CASCADE)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses: { 200: { description: OK } }
 */
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    // Set parent_id anak-anak jadi NULL dulu, baru hapus
    await pool.query('UPDATE menus SET parent_id=NULL WHERE parent_id=? AND tenant_id=?', [req.params.id, req.user.tenant_id]);
    const [result] = await pool.query(
      'DELETE FROM menus WHERE id=? AND tenant_id=?',
      [req.params.id, req.user.tenant_id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Menu tidak ditemukan.' });
    res.json({ success: true, message: 'Menu berhasil dihapus.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal hapus menu.' });
  }
});

module.exports = router;
