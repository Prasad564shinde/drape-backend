const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');
require('dotenv').config();

const DB_PATH = process.env.DB_PATH || './drape.db';
const db = new Database(path.resolve(DB_PATH));

// Enable WAL for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function initDB() {
  db.exec(`
    -- Users / admins
    CREATE TABLE IF NOT EXISTS users (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      name      TEXT    NOT NULL,
      email     TEXT    UNIQUE NOT NULL,
      password  TEXT    NOT NULL,
      role      TEXT    NOT NULL DEFAULT 'admin',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Products / inventory
    CREATE TABLE IF NOT EXISTS products (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT    NOT NULL,
      description TEXT,
      category    TEXT    NOT NULL,
      price       REAL    NOT NULL,
      stock       INTEGER NOT NULL DEFAULT 0,
      image_url   TEXT,
      featured    INTEGER DEFAULT 0,
      active      INTEGER DEFAULT 1,
      created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Orders / quotes
    CREATE TABLE IF NOT EXISTS orders (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT    NOT NULL,
      customer_email TEXT   NOT NULL,
      customer_phone TEXT,
      product_id    INTEGER REFERENCES products(id),
      product_name  TEXT    NOT NULL,
      quantity      INTEGER NOT NULL DEFAULT 1,
      width_cm      REAL,
      height_cm     REAL,
      notes         TEXT,
      status        TEXT    NOT NULL DEFAULT 'pending',
      total_price   REAL,
      created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Contact / booking requests
    CREATE TABLE IF NOT EXISTS bookings (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      name         TEXT    NOT NULL,
      email        TEXT    NOT NULL,
      phone        TEXT,
      message      TEXT,
      address      TEXT,
      preferred_date TEXT,
      status       TEXT    NOT NULL DEFAULT 'new',
      created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Seed admin user
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(process.env.ADMIN_EMAIL);
  if (!existing) {
    const hash = bcrypt.hashSync(process.env.ADMIN_PASSWORD, 10);
    db.prepare('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)')
      .run('Admin', process.env.ADMIN_EMAIL, hash, 'admin');
    console.log('✅ Admin user seeded:', process.env.ADMIN_EMAIL);
  }

  // Seed sample products
  const count = db.prepare('SELECT COUNT(*) as c FROM products').get().c;
  if (count === 0) {
    const insert = db.prepare(`
      INSERT INTO products (name, description, category, price, stock, featured)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const products = [
      ['Classic Linen Drape',   'Natural, breathable linen in earth tones. Timeless for living rooms.',      'linen',    120, 45, 1],
      ['Sheer Voile Panel',     'Airy sheers that let light in softly. Perfect for bedrooms and sunrooms.',   'sheer',     75, 60, 1],
      ['Velvet Luxe Panel',     'Opulent velvet with a rich fall. Dramatic impact for formal spaces.',        'velvet',   210, 20, 1],
      ['Blackout Thermal',      'Complete darkness & superior insulation. Ideal for bedrooms and nurseries.', 'blackout',  95, 38, 0],
      ['Roman Blind',           'Clean structured folds for a contemporary tailored window look.',            'blind',    140, 25, 1],
      ['Eyelet Tab Top',        'Modern eyelet heading in rich cotton blends. Easy and elegant.',             'eyelet',    88, 50, 0],
      ['Pencil Pleat Curtain',  'Classic pencil pleat heading in a wide range of luxury fabrics.',           'linen',    135, 30, 0],
      ['Silk Effect Panel',     'Lustrous silk-effect fabric that catches the light beautifully.',            'velvet',   175, 15, 0],
    ];
    products.forEach(p => insert.run(...p));
    console.log('✅ Sample products seeded');
  }
}

initDB();
module.exports = db;
