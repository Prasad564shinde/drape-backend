require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');

const app = express();

// ── Middleware ──────────────────────────────────────────────
app.use(cors({ origin: '*', methods: ['GET','POST','PUT','DELETE','OPTIONS'] }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend static files
app.use(express.static(path.join(__dirname, '../public')));

// ── Routes ──────────────────────────────────────────────────
app.use('/api/auth',     require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/orders',   require('./routes/orders'));
app.use('/api/bookings', require('./routes/bookings'));

// ── Dashboard summary (admin) ────────────────────────────────
const auth = require('./middleware/auth');
const db   = require('./db/database');

app.get('/api/dashboard', auth, (req, res) => {
  const products  = db.prepare('SELECT COUNT(*) as c FROM products WHERE active=1').get().c;
  const orders    = db.prepare('SELECT COUNT(*) as c FROM orders').get().c;
  const pending   = db.prepare("SELECT COUNT(*) as c FROM orders WHERE status='pending'").get().c;
  const bookings  = db.prepare("SELECT COUNT(*) as c FROM bookings WHERE status='new'").get().c;
  const revenue   = db.prepare("SELECT COALESCE(SUM(total_price),0) as r FROM orders WHERE status='completed'").get().r;
  const recentOrders   = db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 5').all();
  const recentBookings = db.prepare('SELECT * FROM bookings ORDER BY created_at DESC LIMIT 5').all();
  const lowStock  = db.prepare('SELECT * FROM products WHERE stock <= 5 AND active=1').all();

  res.json({ products, orders, pending, bookings, revenue, recentOrders, recentBookings, lowStock });
});

// ── Health check ────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString(), app: 'Drape & Co. API' });
});

// ── 404 fallback ────────────────────────────────────────────
app.use('/api/*', (_req, res) => res.status(404).json({ error: 'Endpoint not found' }));

// ── Start ───────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🎪 Drape & Co. Backend running on http://localhost:${PORT}`);
  console.log(`📋 API docs:  http://localhost:${PORT}/api/health`);
  console.log(`🔑 Admin:     ${process.env.ADMIN_EMAIL} / ${process.env.ADMIN_PASSWORD}\n`);
});

module.exports = app;
