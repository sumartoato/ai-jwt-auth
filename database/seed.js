#!/usr/bin/env node
/**
 * Seed: insert test tenants, users, roles, menus, role_menus, userroles.
 * Run:   node database/seed.js
 */
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
require('dotenv').config();

async function seed() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'ai_jwt_auth',
    port: process.env.DB_PORT || 3306,
  });

  const hash = await bcrypt.hash('rahasia123', 10);

  // ── Tenants ──
  await pool.query(`INSERT IGNORE INTO tenants (id, name, slug) VALUES
    (1, 'PT Maju Jaya',    'majujaya'),
    (2, 'CV Sukses Makmur','suksesmakmur')`);

  // ── Users ──
  await pool.query(`INSERT IGNORE INTO users (id, tenant_id, name, email, password) VALUES
    (1, 1, 'Andi Pratama',   'andi@majujaya.com',     ?),
    (2, 1, 'Budi Santoso',   'budi@majujaya.com',     ?),
    (3, 2, 'Citra Dewi',     'citra@suksesmakmur.com', ?),
    (4, 2, 'Doni Kurniawan', 'doni@suksesmakmur.com',  ?)`,
    [hash, hash, hash, hash]
  );

  // ── Roles ──
  await pool.query(`INSERT IGNORE INTO roles (id, tenant_id, name, slug, description) VALUES
    (1, 1, 'Admin',   'admin',   'Akses penuh ke semua fitur'),
    (2, 1, 'Manager', 'manager', 'Akses operasional & laporan'),
    (3, 1, 'User',    'user',    'Akses terbatas'),
    (4, 2, 'Admin',   'admin',   'Akses penuh ke semua fitur'),
    (5, 2, 'Manager', 'manager', 'Akses operasional & laporan'),
    (6, 2, 'User',    'user',    'Akses terbatas')`);

  // ── Menus tenant 1 ──
  await pool.query(`INSERT IGNORE INTO menus (id, tenant_id, name, slug, icon, path, parent_id, order_no) VALUES
    (1, 1, 'Dashboard',  'dashboard',  'LayoutDashboard', '/dashboard', NULL, 1),
    (2, 1, 'Master',     'master',     'Database',         NULL,        NULL, 2),
    (3, 1, 'Users',      'users',      'Users',            '/master/users', 2, 1),
    (4, 1, 'Roles',      'roles',      'Shield',           '/master/roles', 2, 2),
    (5, 1, 'Menus',      'menus',      'Menu',             '/master/menus', 2, 3),
    (6, 1, 'Laporan',    'laporan',    'FileText',         '/laporan', NULL, 3),
    (7, 1, 'Pengaturan', 'settings',   'Settings',         '/settings', NULL, 4)`);

  // ── Menus tenant 2 ──
  await pool.query(`INSERT IGNORE INTO menus (id, tenant_id, name, slug, icon, path, parent_id, order_no) VALUES
    (100, 2, 'Dashboard',  'dashboard',  'LayoutDashboard', '/dashboard', NULL, 1),
    (101, 2, 'Master',     'master',     'Database',         NULL,        NULL, 2),
    (102, 2, 'Users',      'users',      'Users',            '/master/users', 101, 1),
    (103, 2, 'Roles',      'roles',      'Shield',           '/master/roles', 101, 2),
    (104, 2, 'Menus',      'menus',      'Menu',             '/master/menus', 101, 3),
    (105, 2, 'Laporan',    'laporan',    'FileText',         '/laporan', NULL, 3),
    (106, 2, 'Pengaturan', 'settings',   'Settings',         '/settings', NULL, 4)`);

  // ── Role → Menu access ──
  // Admin: semua menu
  await pool.query(`INSERT IGNORE INTO role_menus (role_id, menu_id)
    SELECT r.id, m.id FROM roles r, menus m WHERE r.tenant_id = m.tenant_id AND r.slug = 'admin'`);
  // Manager: dashboard, master, users, roles, laporan
  await pool.query(`INSERT IGNORE INTO role_menus (role_id, menu_id)
    SELECT r.id, m.id FROM roles r, menus m
    WHERE r.tenant_id = m.tenant_id AND r.slug = 'manager'
      AND m.slug IN ('dashboard','master','users','roles','laporan')`);
  // User: dashboard saja
  await pool.query(`INSERT IGNORE INTO role_menus (role_id, menu_id)
    SELECT r.id, m.id FROM roles r, menus m
    WHERE r.tenant_id = m.tenant_id AND r.slug = 'user' AND m.slug IN ('dashboard')`);

  // ── User → Role assignment ──
  // Andi → Admin, Budi → User, Citra → Admin, Doni → User
  await pool.query(`INSERT IGNORE INTO userroles (user_id, role_id) VALUES
    (1, 1), (2, 3), (3, 4), (4, 6)`);

  console.log('✅ Seed berhasil!');
  console.log('   Tenant: majujaya');
  console.log('     andi@majujaya.com → Admin (semua menu)');
  console.log('     budi@majujaya.com → User (dashboard saja)');
  console.log('   Tenant: suksesmakmur');
  console.log('     citra@suksesmakmur.com → Admin (semua menu)');
  console.log('     doni@suksesmakmur.com → User (dashboard saja)');
  console.log('   Password semua user: rahasia123');

  await pool.end();
}

seed().catch(err => { console.error('Seed error:', err); process.exit(1); });
