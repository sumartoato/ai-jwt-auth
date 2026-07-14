-- Seed: user contoh (password: rahasia123 — sudah di-hash bcrypt)
USE ai_jwt_auth;

INSERT INTO users (tenant_id, name, email, password, role) VALUES
  (1, 'Andi Pratama',   'andi@majujaya.com',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'admin'),
  (1, 'Budi Santoso',   'budi@majujaya.com',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'user'),
  (2, 'Citra Dewi',     'citra@suksesmakmur.com','$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'admin'),
  (2, 'Doni Kurniawan', 'doni@suksesmakmur.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'user')
ON DUPLICATE KEY UPDATE name = VALUES(name);
