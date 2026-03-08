const express = require('express');
const router = express.Router();
const db = require('../db/database');
const auth = require('../middleware/auth');

/**
 * GET /api/products
 * Public — list active products. Query: ?category=&featured=&search=
 */
router.get('/', (req, res) => {
  const { category, featured, search } = req.query;
  let query = 'SELECT * FROM products WHERE active = 1';
  const params = [];

  if (category) { query += ' AND category = ?'; params.push(category); }
  if (featured === '1') { query += ' AND featured = 1'; }
  if (search) { query += ' AND (name LIKE ? OR description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }

  query += ' ORDER BY featured DESC, created_at DESC';
  res.json(db.prepare(query).all(...params));
});

/**
 * GET /api/products/all  (admin — includes inactive)
 */
router.get('/all', auth, (req, res) => {
  res.json(db.prepare('SELECT * FROM products ORDER BY created_at DESC').all());
});

/**
 * GET /api/products/stats  (admin)
 */
router.get('/stats', auth, (req, res) => {
  const total    = db.prepare('SELECT COUNT(*) as c FROM products').get().c;
  const active   = db.prepare('SELECT COUNT(*) as c FROM products WHERE active=1').get().c;
  const lowStock = db.prepare('SELECT COUNT(*) as c FROM products WHERE stock <= 5 AND active=1').get().c;
  const categories = db.prepare("SELECT category, COUNT(*) as count FROM products GROUP BY category").all();
  res.json({ total, active, lowStock, categories });
});

/**
 * GET /api/products/:id
 */
router.get('/:id', (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ? AND active = 1').get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.json(product);
});

/**
 * POST /api/products  (admin)
 */
router.post('/', auth, (req, res) => {
  const { name, description, category, price, stock, image_url, featured } = req.body;
  if (!name || !category || price == null)
    return res.status(400).json({ error: 'name, category and price are required' });

  const result = db.prepare(`
    INSERT INTO products (name, description, category, price, stock, image_url, featured)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(name, description || '', category, price, stock || 0, image_url || '', featured ? 1 : 0);

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(product);
});

/**
 * PUT /api/products/:id  (admin)
 */
router.put('/:id', auth, (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const fields = ['name','description','category','price','stock','image_url','featured','active'];
  const updates = [];
  const values = [];

  fields.forEach(f => {
    if (req.body[f] !== undefined) {
      updates.push(`${f} = ?`);
      values.push(req.body[f]);
    }
  });
  if (updates.length === 0) return res.status(400).json({ error: 'No fields to update' });

  updates.push('updated_at = CURRENT_TIMESTAMP');
  values.push(req.params.id);

  db.prepare(`UPDATE products SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  res.json(db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id));
});

/**
 * DELETE /api/products/:id  (admin — soft delete)
 */
router.delete('/:id', auth, (req, res) => {
  const product = db.prepare('SELECT id FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  db.prepare('UPDATE products SET active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(req.params.id);
  res.json({ message: 'Product deleted' });
});

module.exports = router;
