const express = require('express');
const router = express.Router();
const db = require('../db/database');
const auth = require('../middleware/auth');

/**
 * POST /api/orders  — Public: place a quote/order
 */
router.post('/', (req, res) => {
  const { customer_name, customer_email, customer_phone, product_id, quantity, width_cm, height_cm, notes } = req.body;
  if (!customer_name || !customer_email || !product_id)
    return res.status(400).json({ error: 'customer_name, customer_email and product_id are required' });

  const product = db.prepare('SELECT * FROM products WHERE id = ? AND active = 1').get(product_id);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const qty = parseInt(quantity) || 1;
  const total = +(product.price * qty).toFixed(2);

  const result = db.prepare(`
    INSERT INTO orders (customer_name, customer_email, customer_phone, product_id, product_name, quantity, width_cm, height_cm, notes, total_price)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(customer_name, customer_email, customer_phone || '', product_id, product.name, qty, width_cm || null, height_cm || null, notes || '', total);

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ message: 'Order placed successfully', order });
});

/**
 * GET /api/orders  (admin) — list all orders
 * Query: ?status=pending|confirmed|completed|cancelled
 */
router.get('/', auth, (req, res) => {
  const { status } = req.query;
  let query = 'SELECT * FROM orders';
  const params = [];
  if (status) { query += ' WHERE status = ?'; params.push(status); }
  query += ' ORDER BY created_at DESC';
  res.json(db.prepare(query).all(...params));
});

/**
 * GET /api/orders/stats  (admin)
 */
router.get('/stats', auth, (req, res) => {
  const total    = db.prepare('SELECT COUNT(*) as c FROM orders').get().c;
  const pending  = db.prepare("SELECT COUNT(*) as c FROM orders WHERE status='pending'").get().c;
  const revenue  = db.prepare("SELECT COALESCE(SUM(total_price),0) as r FROM orders WHERE status='completed'").get().r;
  const byStatus = db.prepare('SELECT status, COUNT(*) as count FROM orders GROUP BY status').all();
  res.json({ total, pending, revenue, byStatus });
});

/**
 * GET /api/orders/:id  (admin)
 */
router.get('/:id', auth, (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  res.json(order);
});

/**
 * PUT /api/orders/:id  (admin) — update status or details
 */
router.put('/:id', auth, (req, res) => {
  const order = db.prepare('SELECT id FROM orders WHERE id = ?').get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const allowed = ['status','notes','total_price','customer_phone'];
  const updates = [];
  const values  = [];

  allowed.forEach(f => {
    if (req.body[f] !== undefined) {
      updates.push(`${f} = ?`);
      values.push(req.body[f]);
    }
  });
  if (updates.length === 0) return res.status(400).json({ error: 'No fields to update' });

  updates.push('updated_at = CURRENT_TIMESTAMP');
  values.push(req.params.id);

  db.prepare(`UPDATE orders SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  res.json(db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id));
});

/**
 * DELETE /api/orders/:id  (admin)
 */
router.delete('/:id', auth, (req, res) => {
  const order = db.prepare('SELECT id FROM orders WHERE id = ?').get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  db.prepare('DELETE FROM orders WHERE id = ?').run(req.params.id);
  res.json({ message: 'Order deleted' });
});

module.exports = router;
