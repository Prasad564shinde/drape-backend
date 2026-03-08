const express = require('express');
const router = express.Router();
const db = require('../db/database');
const auth = require('../middleware/auth');

/**
 * POST /api/bookings  — Public: submit a consultation request
 */
router.post('/', (req, res) => {
  const { name, email, phone, message, address, preferred_date } = req.body;
  if (!name || !email)
    return res.status(400).json({ error: 'name and email are required' });

  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRe.test(email))
    return res.status(400).json({ error: 'Invalid email address' });

  const result = db.prepare(`
    INSERT INTO bookings (name, email, phone, message, address, preferred_date)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(name, email, phone || '', message || '', address || '', preferred_date || '');

  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ message: 'Booking request received! We will be in touch shortly.', booking });
});

/**
 * GET /api/bookings  (admin)
 * Query: ?status=new|contacted|confirmed|completed
 */
router.get('/', auth, (req, res) => {
  const { status } = req.query;
  let query = 'SELECT * FROM bookings';
  const params = [];
  if (status) { query += ' WHERE status = ?'; params.push(status); }
  query += ' ORDER BY created_at DESC';
  res.json(db.prepare(query).all(...params));
});

/**
 * GET /api/bookings/stats  (admin)
 */
router.get('/stats', auth, (req, res) => {
  const total  = db.prepare('SELECT COUNT(*) as c FROM bookings').get().c;
  const newReq = db.prepare("SELECT COUNT(*) as c FROM bookings WHERE status='new'").get().c;
  const today  = db.prepare("SELECT COUNT(*) as c FROM bookings WHERE date(created_at)=date('now')").get().c;
  res.json({ total, new: newReq, today });
});

/**
 * GET /api/bookings/:id  (admin)
 */
router.get('/:id', auth, (req, res) => {
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  res.json(booking);
});

/**
 * PUT /api/bookings/:id  (admin) — update status
 */
router.put('/:id', auth, (req, res) => {
  const booking = db.prepare('SELECT id FROM bookings WHERE id = ?').get(req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  const { status } = req.body;
  const valid = ['new','contacted','confirmed','completed','cancelled'];
  if (!status || !valid.includes(status))
    return res.status(400).json({ error: `status must be one of: ${valid.join(', ')}` });

  db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, req.params.id);
  res.json(db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id));
});

/**
 * DELETE /api/bookings/:id  (admin)
 */
router.delete('/:id', auth, (req, res) => {
  const booking = db.prepare('SELECT id FROM bookings WHERE id = ?').get(req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  db.prepare('DELETE FROM bookings WHERE id = ?').run(req.params.id);
  res.json({ message: 'Booking deleted' });
});

module.exports = router;
