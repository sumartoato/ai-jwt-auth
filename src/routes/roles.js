const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     Role:
 *       type: object
 *       properties:
 *         id: { type: integer }
 *         tenant_id: { type: integer }
 *         name: { type: string }
 *         slug: { type: string }
 *         description: { type: string, nullable: true }
 *         is_active: { type: integer }
 *         created_at: { type: string, format: date-time }
 *         updated_at: { type: string, format: date-time }
 *     RoleInput:
 *       type: object
 *       required: [name, slug]
 *       properties:
 *         name: { type: string, example: "Editor" }
 *         slug: { type: string, example: "editor" }
 *         description: { type: string, example: "Editor konten" }
 */

/**
 * @openapi
 * /api/roles:
 *   get:
 *     tags: [Roles]
 *     summary: Daftar roles (scoped per tenant)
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
 *                 data: { type: array, items: { $ref: '#/components/schemas/Role' } }
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    const [roles] = await pool.query(
      'SELECT * FROM roles WHERE tenant_id = ? ORDER BY id',
      [req.user.tenant_id]
    );
    res.json({ success: true, data: roles });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal mengambil data roles.' });
  }
});

/**
 * @openapi
 * /api/roles/{id}:
 *   get:
 *     tags: [Roles]
 *     summary: Detail role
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
    const [roles] = await pool.query(
      'SELECT * FROM roles WHERE id = ? AND tenant_id = ?',
      [req.params.id, req.user.tenant_id]
    );
    if (!roles.length) return res.status(404).json({ success: false, message: 'Role tidak ditemukan.' });
    res.json({ success: true, data: roles[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal mengambil data role.' });
  }
});

/**
 * @openapi
 * /api/roles:
 *   post:
 *     tags: [Roles]
 *     summary: Buat role baru
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/RoleInput' }
 *     responses: { 201: { description: Created } }
 */
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, slug, description } = req.body;
    if (!name || !slug) {
      return res.status(400).json({ success: false, message: 'Field name dan slug wajib diisi.' });
    }
    const [result] = await pool.query(
      'INSERT INTO roles (tenant_id, name, slug, description) VALUES (?, ?, ?, ?)',
      [req.user.tenant_id, name, slug, description || null]
    );
    res.status(201).json({ success: true, message: 'Role berhasil dibuat.', data: { id: result.insertId, name, slug } });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Slug role sudah ada di tenant ini.' });
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal membuat role.' });
  }
});

/**
 * @openapi
 * /api/roles/{id}:
 *   put:
 *     tags: [Roles]
 *     summary: Update role
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/RoleInput' }
 *     responses: { 200: { description: OK } }
 */
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, slug, description, is_active } = req.body;
    const [result] = await pool.query(
      'UPDATE roles SET name=COALESCE(?,name), slug=COALESCE(?,slug), description=COALESCE(?,description), is_active=COALESCE(?,is_active) WHERE id=? AND tenant_id=?',
      [name, slug, description, is_active, req.params.id, req.user.tenant_id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Role tidak ditemukan.' });
    res.json({ success: true, message: 'Role berhasil diupdate.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Slug role sudah ada.' });
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal update role.' });
  }
});

/**
 * @openapi
 * /api/roles/{id}:
 *   delete:
 *     tags: [Roles]
 *     summary: Hapus role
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
    const [result] = await pool.query(
      'DELETE FROM roles WHERE id=? AND tenant_id=?',
      [req.params.id, req.user.tenant_id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Role tidak ditemukan.' });
    res.json({ success: true, message: 'Role berhasil dihapus.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal hapus role.' });
  }
});

module.exports = router;
