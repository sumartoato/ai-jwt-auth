const express = require('express');
const cors = require('cors');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const roleRoutes = require('./routes/roles');
const menuRoutes = require('./routes/menus');
const userroleRoutes = require('./routes/userroles');
const rolemenuRoutes = require('./routes/rolemenus');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Swagger ───────────────────────────────────────────────
const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AI JWT Auth API',
      version: '1.0.0',
      description: 'Multi-tenant JWT Authentication dengan Role & Menu Management',
    },
    servers: [{ url: `http://localhost:${PORT}`, description: 'Local' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
  apis: ['./src/routes/*.js'],
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { explorer: true }));
app.get('/api-docs.json', (req, res) => res.json(swaggerSpec));

// ─── Middleware ─────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Routes ─────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/menus', menuRoutes);
app.use('/api/roles', rolemenuRoutes);   // /api/roles/:roleId/menus
app.use('/api/users', userroleRoutes);    // /api/users/:userId/roles

// Health
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'AI JWT Auth API is running 🚀',
    version: '1.0.0',
    docs: `http://localhost:${PORT}/api-docs`,
  });
});

// 404
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Endpoint tidak ditemukan.' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Terjadi kesalahan server internal.' });
});

app.listen(PORT, () => {
  console.log(`✅ Server berjalan di http://localhost:${PORT}`);
  console.log(`📘 Swagger docs di http://localhost:${PORT}/api-docs`);
});
