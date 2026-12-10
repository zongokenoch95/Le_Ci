import 'dotenv/config';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import pg from 'pg';

const { Pool, types } = pg;

// Retourner COUNT(*) / BIGINT sous forme de nombre JS et TIMESTAMPTZ en ISO-8601 string
types.setTypeParser(20, (val) => (val === null ? null : parseInt(val, 10)));
types.setTypeParser(1184, (val) => (val === null ? null : new Date(val).toISOString()));
types.setTypeParser(1114, (val) => (val === null ? null : new Date(`${val}Z`).toISOString()));

export function normalizeBurkinaPhone(raw) {
  if (!raw) return null;
  let cleaned = String(raw).trim().replace(/[\s.\-()]/g, '');
  if (cleaned.startsWith('+226')) cleaned = cleaned.slice(4);
  else if (cleaned.startsWith('00226')) cleaned = cleaned.slice(5);
  else if (cleaned.length === 11 && cleaned.startsWith('226')) cleaned = cleaned.slice(3);
  if (/^\d{8}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

export function hashValue(val) {
  if (!val) return null;
  return crypto.createHash('sha256').update(String(val)).digest('hex');
}

export function generatePayToken() {
  const payToken = crypto.randomBytes(32).toString('base64url');
  const payTokenHash = hashValue(payToken);
  return { payToken, payTokenHash };
}

const connectionString =
  process.env.DATABASE_URL || 'postgresql://postgres@127.0.0.1:5432/le_ci';

const pool = new Pool({
  connectionString,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
  max: 15,
  idleTimeoutMillis: 30000
});

pool.on('error', (err) => {
  console.error('❌ [PostgreSQL] Erreur pool inattendue :', err.message);
});

// ==========================================
// SEUIL MONTANT ÉLEVÉ (configurable via env)
// Au-delà de ce seuil, le paiement nécessite
// une vérification manuelle du caissier
// ==========================================
const HIGH_VALUE_THRESHOLD = parseInt(process.env.HIGH_VALUE_THRESHOLD || '25000', 10);

function toPgSql(sql) {
  let idx = 0;
  let inSingleQuote = false;
  let out = '';
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "''";
        i++;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === '?' && !inSingleQuote) {
      idx += 1;
      out += `$${idx}`;
    } else {
      out += ch;
    }
  }
  return out;
}

export const run = async (sql, params = []) => {
  const result = await pool.query(toPgSql(sql), params);
  return {
    lastID: result.rows?.[0]?.id ?? null,
    changes: result.rowCount ?? 0,
    rows: result.rows || []
  };
};

export const get = async (sql, params = []) => {
  const result = await pool.query(toPgSql(sql), params);
  return result.rows[0] || undefined;
};

export const all = async (sql, params = []) => {
  const result = await pool.query(toPgSql(sql), params);
  return result.rows || [];
};

export async function initDb() {
  await run(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      customer_phone TEXT,
      customer_email TEXT,
      items TEXT NOT NULL,
      montant_total INTEGER NOT NULL,
      statut TEXT NOT NULL,
      code_reference TEXT UNIQUE,
      transaction_ref TEXT,
      mode_paiement TEXT DEFAULT 'orange_money',
      notes TEXT,
      payer_name TEXT DEFAULT '',
      payer_phone TEXT DEFAULT '',
      loyalty_phone TEXT DEFAULT '',
      delivery_fee INTEGER DEFAULT 0,
      pay_token_hash TEXT,
      pay_token_expires_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      paid_at TIMESTAMPTZ
    )
  `);

  // ==========================================
  // TABLE JOURNAL D'AUDIT PAIEMENTS
  // Traçabilité complète de chaque tentative
  // ==========================================
  await run(`
    CREATE TABLE IF NOT EXISTS payment_audit_logs (
      id SERIAL PRIMARY KEY,
      event_type TEXT NOT NULL,
      order_id TEXT,
      ip_address TEXT,
      raw_payload TEXT,
      parsed_amount INTEGER,
      parsed_phone TEXT,
      parsed_code_ref TEXT,
      parsed_tx_ref TEXT,
      matched_by TEXT,
      result TEXT,
      details TEXT,
      created_at TIMESTAMPTZ NOT NULL
    )
  `);

  // ==========================================
  // TABLES PROGRAMME DE FIDÉLISATION
  // Entièrement paramétrable par le gérant
  // ==========================================
  await run(`
    CREATE TABLE IF NOT EXISTS loyalty_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      enabled INTEGER DEFAULT 1,
      fcfa_per_point INTEGER DEFAULT 100,
      point_value_fcfa INTEGER DEFAULT 1,
      min_points_to_redeem INTEGER DEFAULT 1,
      welcome_bonus_points INTEGER DEFAULT 50,
      silver_min_points INTEGER DEFAULT 500,
      silver_discount_percent INTEGER DEFAULT 5,
      gold_min_points INTEGER DEFAULT 1500,
      gold_discount_percent INTEGER DEFAULT 10,
      updated_at TIMESTAMPTZ
    )
  `);

  await run(`
    INSERT INTO loyalty_settings (id, enabled, fcfa_per_point, point_value_fcfa, min_points_to_redeem, welcome_bonus_points, silver_min_points, silver_discount_percent, gold_min_points, gold_discount_percent, updated_at)
    VALUES (1, 1, 100, 1, 1, 50, 500, 5, 1500, 10, ?)
    ON CONFLICT (id) DO NOTHING
  `, [new Date().toISOString()]);

  // Autoriser l'utilisation des points dès 1 point (= 1 FCFA) sur les bases déjà initialisées
  await run(`UPDATE loyalty_settings SET min_points_to_redeem = 1 WHERE id = 1 AND min_points_to_redeem = 50`);

  // Colonnes Niveau 1 (Mode A montant dépensé / Mode B par commande + valeur du point)
  await run(`ALTER TABLE loyalty_settings ADD COLUMN IF NOT EXISTS earn_mode TEXT DEFAULT 'amount'`);
  await run(`ALTER TABLE loyalty_settings ADD COLUMN IF NOT EXISTS points_per_unit INTEGER DEFAULT 1`);
  await run(`ALTER TABLE loyalty_settings ADD COLUMN IF NOT EXISTS points_per_order INTEGER DEFAULT 10`);

  // Membres du programme de fidélité
  await run(`
    CREATE TABLE IF NOT EXISTS loyalty_members (
      phone TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      points INTEGER DEFAULT 0,
      tier TEXT DEFAULT 'BRONZE',
      total_spent INTEGER DEFAULT 0,
      orders_count INTEGER DEFAULT 0,
      pin_hash TEXT,
      default_address TEXT,
      created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL
    )
  `);

  await run('ALTER TABLE loyalty_members ADD COLUMN IF NOT EXISTS pin_hash TEXT');
  await run('ALTER TABLE loyalty_members ADD COLUMN IF NOT EXISTS default_address TEXT');

  // Historique des points (gains, déductions, bonus)
  await run(`
    CREATE TABLE IF NOT EXISTS loyalty_history (
      id SERIAL PRIMARY KEY,
      phone TEXT NOT NULL,
      order_id TEXT,
      type TEXT NOT NULL,
      points INTEGER NOT NULL,
      description TEXT,
      created_at TIMESTAMPTZ NOT NULL
    )
  `);

  // ==========================================
  // TABLE UTILISATEURS ADMINISTRATIFS & SÉCURITÉ RBAC
  // ==========================================
  await run(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'employe',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL,
      last_login_at TIMESTAMPTZ
    )
  `);

  // Initialisation du Gérant et d'un Employé par défaut (en dev local ou via DEFAULT_ADMIN_PASSWORD)
  const existingAdminCount = await get('SELECT COUNT(*) as count FROM admin_users');
  if (existingAdminCount && existingAdminCount.count === 0) {
    const isProd = process.env.NODE_ENV === 'production';
    const initialGerantPassword = (process.env.DEFAULT_ADMIN_PASSWORD || '').trim();
    const initialStaffPassword = (process.env.DEFAULT_STAFF_PASSWORD || '').trim();

    if (isProd && !initialGerantPassword) {
      console.warn('⚠️ [RBAC] Aucun compte admin initial : définissez DEFAULT_ADMIN_PASSWORD dans Railway pour créer le premier gérant.');
    } else {
      const salt = bcrypt.genSaltSync(10);
      const gerantHash = bcrypt.hashSync(initialGerantPassword || 'Admin@Leci2026!', salt);
      const now = new Date().toISOString();

      await run(`
        INSERT INTO admin_users (name, email, password_hash, role, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (email) DO NOTHING
      `, ['Gérant Principal', 'gerant@lesdouceursdeleci.com', gerantHash, 'gerant', 'active', now, now]);

      if (!isProd || initialStaffPassword) {
        const staffHash = bcrypt.hashSync(initialStaffPassword || 'Staff@Leci2026!', salt);
        await run(`
          INSERT INTO admin_users (name, email, password_hash, role, status, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (email) DO NOTHING
        `, ['Équipe Cuisine (KDS)', 'cuisine@lesdouceursdeleci.com', staffHash, 'employe', 'active', now, now]);
      }

      console.log('👑 [RBAC] Compte(s) Admin initialisés.');
    }
  }

  // ==========================================
  // TABLE EMPLOYÉS & AUTHENTIFICATION PIN
  // ==========================================
  await run(`
    CREATE TABLE IF NOT EXISTS employees (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      pin TEXT UNIQUE NOT NULL,
      role TEXT NOT NULL DEFAULT 'employee',
      created_at TIMESTAMPTZ NOT NULL
    )
  `);

  const adminExists = await get("SELECT id FROM employees WHERE role = 'admin' LIMIT 1");
  if (!adminExists) {
    const now = new Date().toISOString();
    await run(`
      INSERT INTO employees (name, pin, role, created_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT (pin) DO NOTHING
    `, ['Gérant Principal', '1234', 'admin', now]);
    console.log('🔐 [Auth] Compte Administrateur initialisé (Code PIN par défaut: 1234)');
  }

  // ==========================================
  // TABLES RÉCOMPENSES & COUPONS DE FIDÉLITÉ (fidelity.md)
  // ==========================================
  await run(`
    CREATE TABLE IF NOT EXISTS loyalty_rewards (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      points_cost INTEGER NOT NULL,
      reward_type TEXT DEFAULT 'product',
      discount_fcfa INTEGER DEFAULT 0,
      category TEXT DEFAULT 'Pâtisserie',
      image TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL
    )
  `);
  await run(`ALTER TABLE loyalty_rewards ADD COLUMN IF NOT EXISTS reward_type TEXT DEFAULT 'product'`);
  await run(`ALTER TABLE loyalty_rewards ADD COLUMN IF NOT EXISTS discount_fcfa INTEGER DEFAULT 0`);

  await run(`
    CREATE TABLE IF NOT EXISTS loyalty_coupons (
      id SERIAL PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      reward_id INTEGER NOT NULL,
      reward_title TEXT NOT NULL,
      phone TEXT NOT NULL,
      points_spent INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      validated_by TEXT
    )
  `);

  const rewardsCount = await get('SELECT COUNT(*) as count FROM loyalty_rewards');
  if (rewardsCount && rewardsCount.count === 0) {
    const now = new Date().toISOString();
    await run(`
      INSERT INTO loyalty_rewards (title, description, points_cost, category, image, created_at) VALUES
      ('Croissant Beurre Pur Offert', 'Un délicieux croissant croustillant artisanal au pur beurre', 25, 'Viennoiserie', 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=400', ?),
      ('Boisson Fraîche ou Café Espresso', 'Un rafraîchissement au choix ou un café de spécialité', 20, 'Boisson', 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=400', ?),
      ('Boîte Découverte 4 Macarons', 'Assortiment de 4 macarons parisiens faits maison', 50, 'Macarons', 'https://images.unsplash.com/photo-1728566842903-59fbc50b951b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=400', ?),
      ('Tartelette aux Fruits Frais', 'Pâte sablée dorée garnie de crème vanillée et fruits de saison', 75, 'Gâteaux', 'https://images.unsplash.com/photo-1582180834946-f3d376b18376?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=400', ?)
    `, [now, now, now, now]);
  }

  // ==========================================
  // TABLE PRODUITS / PLATS DU MENU
  // ==========================================
  await run(`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Gâteaux',
      price INTEGER NOT NULL,
      description TEXT,
      image TEXT,
      images_json TEXT DEFAULT '[]',
      is_available INTEGER DEFAULT 1,
      portions_json TEXT DEFAULT '[]',
      stock_quantity INTEGER DEFAULT 10,
      subcategory TEXT DEFAULT '',
      min_pieces INTEGER DEFAULT 0,
      composition_json TEXT DEFAULT '[]',
      created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS product_categories (
      id SERIAL PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const catCount = await get('SELECT COUNT(*) as count FROM product_categories');
  if (!catCount || catCount.count === 0) {
    const defaultCategories = [
      'Douceurs salées',
      'Douceurs sucrées',
      'Gâteau anniversaire',
      'Gâteau de mariage',
      'Accessoires'
    ];
    for (const catName of defaultCategories) {
      await run(`INSERT INTO product_categories (name) VALUES (?) ON CONFLICT (name) DO NOTHING`, [catName]);
    }
  } else {
    // S'assurer que la catégorie Accessoires existe sur les bases déjà initialisées
    await run(`INSERT INTO product_categories (name) VALUES ('Accessoires') ON CONFLICT (name) DO NOTHING`);
  }

  // Seed idempotent des produits Accessoires (bouquets de fleurs + carte de vœux) s'ils n'existent pas encore
  const accessoriesCount = await get("SELECT COUNT(*) as count FROM products WHERE LOWER(category) = 'accessoires'");
  if (!accessoriesCount || Number(accessoriesCount.count) === 0) {
    const nowAcc = new Date().toISOString();
    const defaultAccessories = [
      [
        'Bouquet 1',
        'Accessoires',
        15000,
        'Bouquet de fleurs artisanal',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795879246/Bouquet1.png'
      ],
      [
        'Bouquet 2',
        'Accessoires',
        15000,
        'Bouquet de fleurs artisanal',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795879251/bouquet2.png'
      ],
      [
        'Bouquet 3',
        'Accessoires',
        10000,
        'Bouquet de fleurs artisanal',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795879249/bouquet3.png'
      ],
      [
        'Bouquet 4',
        'Accessoires',
        25000,
        'Bouquet de fleurs artisanal',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795879250/Bouquet4.png'
      ],
      [
        'Bouquet 5',
        'Accessoires',
        25000,
        'Bouquet de fleurs artisanal',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795879314/Bouquet5.png'
      ],
      [
        'Carte de vœux manuscrite',
        'Accessoires',
        200,
        'Carte de vœux personnalisée avec votre mot manuscrit',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795879246/Bouquet1.png'
      ]
    ];
    for (const [name, category, price, description, image] of defaultAccessories) {
      await run(
        `INSERT INTO products (name, category, price, description, image, images_json, is_available, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [name, category, price, description, image, JSON.stringify([image]), nowAcc, nowAcc]
      );
    }
  }

  await run(`
    CREATE TABLE IF NOT EXISTS product_subcategories (
      id SERIAL PRIMARY KEY,
      category_name TEXT NOT NULL,
      name TEXT NOT NULL,
      theme TEXT DEFAULT '',
      image TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(category_name, name)
    )
  `);

  await run(`ALTER TABLE product_subcategories ADD COLUMN IF NOT EXISTS theme TEXT DEFAULT ''`);
  await run(`ALTER TABLE product_subcategories ADD COLUMN IF NOT EXISTS image TEXT DEFAULT ''`);

  const defaultCakeSubcategories = [
    [
      'Gâteaux',
      'Anniversaire',
      'Thème Anniversaire Festif & Personnalisé',
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810732/le-ci/cakes/anniversaire/1xJ986C79TXeQfqpDnDDRof8Gb5AJIM9V.jpg'
    ],
    [
      'Gâteaux',
      'Mariage',
      'Thème Mariage Prestige & Pièce Montée',
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810768/le-ci/cakes/mariage/1zScymqF9IIgdV8Zgc43o3oyzO6SDDXi8.jpg'
    ]
  ];
  for (const [catName, subName, themeVal, imageVal] of defaultCakeSubcategories) {
    await run(
      `INSERT INTO product_subcategories (category_name, name, theme, image) VALUES (?, ?, ?, ?) ON CONFLICT (category_name, name) DO NOTHING`,
      [catName, subName, themeVal, imageVal]
    );
    await run(
      `UPDATE product_subcategories SET theme = COALESCE(NULLIF(theme, ''), ?), image = CASE WHEN image IS NULL OR image = '' OR image LIKE '/products/%' THEN ? ELSE image END WHERE category_name = ? AND name = ?`,
      [themeVal, imageVal, catName, subName]
    );
  }

  // Configuration livraison
  await run(`
    CREATE TABLE IF NOT EXISTS delivery_settings (
      id INTEGER PRIMARY KEY,
      price_per_km DOUBLE PRECISION NOT NULL DEFAULT 250,
      min_fee DOUBLE PRECISION NOT NULL DEFAULT 1000,
      free_threshold DOUBLE PRECISION NOT NULL DEFAULT 50000,
      origin_lat DOUBLE PRECISION NOT NULL DEFAULT 12.3714,
      origin_lng DOUBLE PRECISION NOT NULL DEFAULT -1.5197,
      origin_address TEXT NOT NULL DEFAULT 'Atelier Les Douceurs de Lê Ci, Ouagadougou',
      is_active INTEGER NOT NULL DEFAULT 1,
      neighborhoods TEXT,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    INSERT INTO delivery_settings (id, price_per_km, min_fee, free_threshold, origin_lat, origin_lng, origin_address, is_active)
    VALUES (1, 250, 1000, 50000, 12.3714, -1.5197, 'Atelier Les Douceurs de Lê Ci, Ouagadougou', 1)
    ON CONFLICT (id) DO NOTHING
  `);

  await run(`ALTER TABLE delivery_settings ADD COLUMN IF NOT EXISTS neighborhoods TEXT`);

  await run(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payer_name TEXT DEFAULT ''`);
  await run(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payer_phone TEXT DEFAULT ''`);
  await run(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS loyalty_phone TEXT DEFAULT ''`);
  await run(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_fee INTEGER DEFAULT 0`);
  await run(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS pay_token_hash TEXT`);
  await run(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS pay_token_expires_at TIMESTAMPTZ`);
  await run(`CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_pay_token_hash ON orders(pay_token_hash)`);

  await run(`
    CREATE TABLE IF NOT EXISTS order_payer_numbers (
      id            SERIAL PRIMARY KEY,
      order_id      TEXT    NOT NULL REFERENCES orders(id),
      phone         TEXT    NOT NULL,
      added_by      TEXT    NOT NULL DEFAULT 'client',
      added_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      ip_hash       TEXT,
      UNIQUE (order_id, phone)
    )
  `);
  await run(`CREATE INDEX IF NOT EXISTS idx_opn_phone ON order_payer_numbers(phone)`);
  await run(`CREATE INDEX IF NOT EXISTS idx_opn_order ON order_payer_numbers(order_id)`);

  await run(`
    CREATE TABLE IF NOT EXISTS unmatched_payments (
      id                SERIAL PRIMARY KEY,
      restaurant_id     TEXT    NOT NULL DEFAULT 'le-ci',
      amount            INTEGER NOT NULL,
      sender_phone      TEXT,
      sender_name       TEXT,
      transaction_ref   TEXT UNIQUE,
      raw_message       TEXT,
      received_at       TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      resolved_order_id TEXT REFERENCES orders(id),
      resolved_at       TIMESTAMPTZ
    )
  `);
  await run(`CREATE INDEX IF NOT EXISTS idx_unmatched_phone_amount ON unmatched_payments(sender_phone, amount)`);

  await run(`
    CREATE TABLE IF NOT EXISTS announcement_banner (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      message TEXT NOT NULL,
      is_permanent INTEGER DEFAULT 1,
      start_date TEXT,
      end_date TEXT,
      text_color TEXT DEFAULT '#FFFFFF',
      bg_color TEXT DEFAULT '#3B0764',
      is_active INTEGER DEFAULT 1,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    INSERT INTO announcement_banner (id, message, is_permanent, start_date, end_date, text_color, bg_color, is_active)
    VALUES (1, '✦ OFFRE SPÉCIALE : -10% sur votre commande avec le code « DOUCEUR10 » ✦ Inscription fidélité offerte dès aujourd''hui ✦ Livraison soignée à domicile ✦', 1, '', '', '#FFFFFF', '#3B0764', 1)
    ON CONFLICT (id) DO NOTHING
  `);

  await run(`ALTER TABLE products ADD COLUMN IF NOT EXISTS portions_json TEXT DEFAULT '[]'`);
  await run(`ALTER TABLE products ADD COLUMN IF NOT EXISTS stock_quantity INTEGER DEFAULT 10`);
  await run(`ALTER TABLE products ADD COLUMN IF NOT EXISTS subcategory TEXT DEFAULT ''`);
  await run(`ALTER TABLE products ADD COLUMN IF NOT EXISTS min_pieces INTEGER DEFAULT 0`);
  await run(`ALTER TABLE products ADD COLUMN IF NOT EXISTS composition_json TEXT DEFAULT '[]'`);
  await run(`ALTER TABLE products ADD COLUMN IF NOT EXISTS images_json TEXT DEFAULT '[]'`);
  await run(`ALTER TABLE products ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP`);
  await run(`ALTER TABLE products ALTER COLUMN updated_at SET DEFAULT CURRENT_TIMESTAMP`);
  await run(`ALTER TABLE orders ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP`);
  await run(`ALTER TABLE loyalty_members ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP`);
  await run(`ALTER TABLE loyalty_members ALTER COLUMN updated_at SET DEFAULT CURRENT_TIMESTAMP`);
  await run(`ALTER TABLE loyalty_history ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP`);
  await run(`ALTER TABLE loyalty_rewards ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP`);
  await run(`ALTER TABLE loyalty_coupons ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP`);

  const prodCount = await get('SELECT COUNT(*) as count FROM products');
  if (prodCount && prodCount.count === 0) {
    const now = new Date().toISOString();
    const initialProducts = [
      // 1. Douceurs salées (7 produits réels)
      [
        'Assortiment salés 35 pièces',
        'Douceurs salées',
        15000,
        '(Mini pizza, pastel, mini quiche)',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988216/le-ci/products/clean/dish_01_clean.jpg'
      ],
      [
        'Crêpes salées sucrées',
        'Douceurs salées',
        6500,
        'Crêpes salées sucrées',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988252/le-ci/products/clean/dish_02_clean.jpg'
      ],
      [
        'Poulets panés et frites',
        'Douceurs salées',
        8500,
        'Poulets panés et frites',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988258/le-ci/products/clean/dish_03_clean.jpg'
      ],
      [
        'Mini burger avec cupcake salés',
        'Douceurs salées',
        16500,
        'Mini burger avec cupcake salés',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988262/le-ci/products/clean/dish_04_clean.jpg'
      ],
      [
        'Crêpes panés avec poignée de salade et frites',
        'Douceurs salées',
        5000,
        'Crêpes panés avec poignée de salade et frites',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988268/le-ci/products/clean/dish_05_clean.jpg'
      ],
      [
        'Assortiment 50 pièces salées',
        'Douceurs salées',
        19000,
        '10 mini burger 10 mini pizza , nem, pastel',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988272/le-ci/products/clean/dish_06_clean.jpg'
      ],
      [
        'Assortiment salés 35 pizza',
        'Douceurs salées',
        10000,
        'mini pizza, pastel, nem',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988277/le-ci/products/clean/dish_07_clean.jpg'
      ],
      // 2. Douceurs sucrées (16 produits réels)
      [
        'Paquet de 50 Choux à la crème vanille / chocolat',
        'Douceurs sucrées',
        10000,
        'Paquet de 50 Choux à la crème vanille / chocolat',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988280/le-ci/products/clean/dish_08_clean.jpg'
      ],
      [
        'Paquet de 8 crêpes sucrées + 1 tiramisu',
        'Douceurs sucrées',
        4000,
        'Paquet de 8 crêpes sucrées + 1 tiramisu',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988287/le-ci/products/clean/dish_09_clean.jpg'
      ],
      [
        'Paquet de 24 Choux à la crème vanille / chocolat',
        'Douceurs sucrées',
        5500,
        'Paquet de 24 Choux à la crème vanille / chocolat',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988280/le-ci/products/clean/dish_08_clean.jpg'
      ],
      [
        'Cake fruit rouge (Grande taille)',
        'Douceurs sucrées',
        4000,
        'Cake fruit rouge (Grande taille)',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988293/le-ci/products/clean/dish_10_clean.jpg'
      ],
      [
        'Cake chocolat (Grande taille)',
        'Douceurs sucrées',
        4000,
        'Cake chocolat (Grande taille)',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988293/le-ci/products/clean/dish_10_clean.jpg'
      ],
      [
        'Paquet petit déjeuner',
        'Douceurs sucrées',
        10000,
        'Paquet petit déjeuner',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988296/le-ci/products/clean/dish_11_clean.jpg'
      ],
      [
        'Cupcake vanille / fraise',
        'Douceurs sucrées',
        6500,
        '10 cupcake',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988301/le-ci/products/clean/dish_12_clean.jpg'
      ],
      [
        'Assortiment de 38 mignardises',
        'Douceurs sucrées',
        11000,
        'Assortiment de 38 mignardises',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988306/le-ci/products/clean/dish_13_clean.jpg'
      ],
      [
        'Assortiment de 10 cupcakes chocolat et vanille',
        'Douceurs sucrées',
        6500,
        'Assortiment de 10 cupcakes chocolat et vanille',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810725/le-ci/products/sucrees/1LB-SUX-sjmUF6pkiKDq-jys87afDbTvi.jpg'
      ],
      [
        'Assortiment de mignardises 33 pièces',
        'Douceurs sucrées',
        10000,
        'Assortiment de mignardises 33 pièces',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988311/le-ci/products/clean/dish_15_clean.jpg'
      ],
      [
        'Paquet de 12 crêpes sucrées sans tiramisu',
        'Douceurs sucrées',
        4000,
        'Paquet de 12 crêpes sucrées sans tiramisu',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988287/le-ci/products/clean/dish_09_clean.jpg'
      ],
      [
        'Paquet 25 crêpes (nature chocolat et fruits rouges)',
        'Douceurs sucrées',
        7500,
        'Paquet 25 crêpes (nature chocolat et fruits rouges)',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810726/le-ci/products/sucrees/1u3Q7R_hoszGV503aj3k-pbOvwBjVBJ2S.jpg'
      ],
      [
        'Paquet de 12 Choux à la crème vanille / chocolat',
        'Douceurs sucrées',
        3500,
        'Paquet de 12 Choux à la crème vanille / chocolat',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988280/le-ci/products/clean/dish_08_clean.jpg'
      ],
      [
        'Assortiment de 50 mignardises',
        'Douceurs sucrées',
        15000,
        'Assortiment de 50 mignardises',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810728/le-ci/products/sucrees/1c8lPlmsZpISTFBPeFugBVQWXmZZ0Vl2f.jpg'
      ],
      [
        'Cake fruit rouge (Petite taille)',
        'Douceurs sucrées',
        2500,
        'Cake fruit rouge (Petite taille)',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988293/le-ci/products/clean/dish_10_clean.jpg'
      ],
      [
        'Assortiment de 14 mignardises avec mousse',
        'Douceurs sucrées',
        5500,
        'Assortiment de 14 mignardises avec mousse',
        'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810729/le-ci/products/sucrees/1I4cht2dCr5VE2q_a1MwiYYd1IP5uKtyr.jpg'
      ]
    ];

    for (const p of initialProducts) {
      await run(`
        INSERT INTO products (name, category, price, description, image, images_json, is_available, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
      `, [p[0], p[1], p[2], p[3], p[4], JSON.stringify([p[4]]), now, now]);
    }
    console.log('🥐 [Catalogue] 23 produits réels initialisés dans PostgreSQL.');
  }

  console.log('✅ [PostgreSQL] Base de données connectée — orders, audit_logs, fidélisation, récompenses, employés et plats prêts.');
}

// ==========================================
// JOURNAL D'AUDIT — Fonctions
// ==========================================

/**
 * Enregistre un événement dans le journal d'audit
 */
export async function logAuditEvent({
  eventType,
  orderId = null,
  ipAddress = null,
  rawPayload = null,
  parsedAmount = null,
  parsedPhone = null,
  parsedCodeRef = null,
  parsedTxRef = null,
  matchedBy = null,
  result = null,
  details = null
}) {
  try {
    await run(`
      INSERT INTO payment_audit_logs (event_type, order_id, ip_address, raw_payload, parsed_amount, parsed_phone, parsed_code_ref, parsed_tx_ref, matched_by, result, details, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      eventType,
      orderId,
      ipAddress,
      typeof rawPayload === 'string' ? rawPayload.slice(0, 2000) : JSON.stringify(rawPayload)?.slice(0, 2000) || null,
      parsedAmount,
      parsedPhone,
      parsedCodeRef,
      parsedTxRef,
      matchedBy,
      result,
      details,
      new Date().toISOString()
    ]);
  } catch (err) {
    // Ne jamais bloquer le flux principal à cause d'un échec de log
    console.error("⚠️ [Audit] Erreur d'écriture du log :", err.message);
  }
}

/**
 * Récupère les logs d'audit avec filtres optionnels
 */
export async function getAuditLogs({ eventType, result, orderId, limit = 100, offset = 0 } = {}) {
  let query = 'SELECT * FROM payment_audit_logs WHERE 1=1';
  const params = [];

  if (eventType) {
    query += ' AND event_type = ?';
    params.push(eventType);
  }
  if (result) {
    query += ' AND result = ?';
    params.push(result);
  }
  if (orderId) {
    query += ' AND order_id = ?';
    params.push(orderId);
  }

  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  return await all(query, params);
}

/**
 * Statistiques d'audit résumées (pour le dashboard admin)
 */
export async function getAuditStats() {
  const total = await get('SELECT COUNT(*) as count FROM payment_audit_logs');
  const byType = await all('SELECT event_type, COUNT(*) as count FROM payment_audit_logs GROUP BY event_type ORDER BY count DESC');
  const byResult = await all('SELECT result, COUNT(*) as count FROM payment_audit_logs GROUP BY result ORDER BY count DESC');
  const last24h = await get(
    "SELECT COUNT(*) as count FROM payment_audit_logs WHERE created_at >= NOW() - INTERVAL '24 hours'"
  );
  const rejectedLast1h = await get(
    "SELECT COUNT(*) as count FROM payment_audit_logs WHERE result = 'REJECTED' AND created_at >= NOW() - INTERVAL '1 hour'"
  );

  return {
    total: total?.count || 0,
    last24h: last24h?.count || 0,
    rejectedLastHour: rejectedLast1h?.count || 0,
    byType,
    byResult
  };
}

// ==========================================
// FONCTIONS COMMANDES (existantes)
// ==========================================

function generateCodeReference() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let result = '';
  for (let i = 0; i < 4; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function formatOrder(row) {
  if (!row) return null;
  let items = [];
  try {
    items = typeof row.items === 'string' ? JSON.parse(row.items) : row.items;
  } catch (e) {
    items = [];
  }

  const notesStr = row.notes || '';
  let payerName = row.payer_name || '';
  let payerPhone = row.payer_phone || '';
  if (!payerName) {
    const mName = notesStr.match(/Payeur:\s*([^|(]+?)\s*\(/i);
    if (mName && mName[1] && mName[1].trim() !== 'Non précisé') {
      payerName = mName[1].trim();
    }
  }
  if (!payerPhone) {
    const mPhone = notesStr.match(/Payeur:[^)]*\(([^)]+)\)/i);
    if (mPhone && mPhone[1]) {
      payerPhone = mPhone[1].trim();
    }
  }

  let deliveryFee = row.delivery_fee !== undefined && row.delivery_fee !== null ? Number(row.delivery_fee) : 0;
  if (!deliveryFee && notesStr.includes('Livraison')) {
    const mFee = notesStr.match(/Livraison\s*\([^)]*?(\d+)\s*FCFA\)/i);
    if (mFee && mFee[1]) {
      deliveryFee = Number(mFee[1]);
    }
  }

  return {
    id: row.id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerEmail: row.customer_email,
    payerName,
    payerPhone,
    loyaltyPhone: row.loyalty_phone || '',
    deliveryFee,
    items,
    montantTotal: row.montant_total,
    statut: row.statut,
    codeReference: row.code_reference,
    transactionRef: row.transaction_ref,
    modePaiement: row.mode_paiement,
    notes: row.notes,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    paidAt: row.paid_at
  };
}

export async function checkAndExpireOrders() {
  const now = new Date().toISOString();
  const rows = await all(
    `SELECT id FROM orders WHERE statut = 'EN_ATTENTE_DE_PAIEMENT' AND expires_at <= ?`,
    [now]
  );
  if (rows && rows.length > 0) {
    for (const r of rows) {
      await run(`UPDATE orders SET statut = 'ANNULEE' WHERE id = ?`, [r.id]);
      await refundOrderPoints(r.id);
    }
  }
  return rows ? rows.map(r => r.id) : [];
}

function computeOrderPricing(data = {}) {
  const rawItems = Array.isArray(data.items)
    ? data.items
    : (typeof data.items === 'string'
        ? (() => { try { const parsed = JSON.parse(data.items); return Array.isArray(parsed) ? parsed : []; } catch { return []; } })()
        : []);
  const items = rawItems.map((it) => ({
    ...(it || {}),
    price: Number.isFinite(Number(it?.price)) ? Number(it.price) : 0,
    quantity: Math.max(1, Number.isFinite(Number(it?.quantity)) ? Math.round(Number(it.quantity)) : 1),
  }));
  const itemsJson = JSON.stringify(items);

  // Les frais de livraison sont supprimés de la facture (discutés directement entre le client et le livreur)
  const itemsTotal = items.reduce((acc, it) => acc + it.price * it.quantity, 0);
  const serverDeliveryFee = 0;

  const cardSupplement = data.hasGreetingCard ? 200 : 0;
  const rawDiscount = Number(data.discountAmount);
  const discountAmount = Math.max(0, Number.isFinite(rawDiscount) ? Math.round(rawDiscount) : 0);

  const rawSubmitted = Number(data.montantTotal ?? data.amount ?? 0);
  let finalAmount = Number.isFinite(rawSubmitted) ? Math.max(0, Math.round(rawSubmitted)) : 0;
  if (itemsTotal > 0) {
    finalAmount = Math.max(0, Math.round(itemsTotal + cardSupplement - discountAmount));
  }

  return {
    itemsJson,
    finalAmount,
    serverDeliveryFee,
    cleanLoyaltyPhone: normalizeBurkinaPhone(data.loyaltyPhone) || ''
  };
}

export async function createOrder(data = {}) {
  const suffix = Math.floor(100 + Math.random() * 900);
  const id = `CMD-${Date.now()}-${suffix}`;
  let codeReference = generateCodeReference();
  let existing = await get('SELECT id FROM orders WHERE code_reference = ?', [codeReference]);
  while (existing) {
    codeReference = generateCodeReference();
    existing = await get('SELECT id FROM orders WHERE code_reference = ?', [codeReference]);
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 60 * 1000); // TTL 30 minutes (aligné sur le rattrapage SMS)
  const { itemsJson, finalAmount, serverDeliveryFee, cleanLoyaltyPhone } = computeOrderPricing(data);
  const { payToken, payTokenHash } = generatePayToken();

  await run(`
    INSERT INTO orders (id, customer_name, customer_phone, customer_email, loyalty_phone, items, montant_total, delivery_fee, statut, code_reference, mode_paiement, notes, created_at, expires_at, pay_token_hash, pay_token_expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    id,
    data.customerName || 'Client Les Douceurs de Lê Ci',
    data.customerPhone || '',
    data.customerEmail || '',
    cleanLoyaltyPhone,
    itemsJson,
    finalAmount,
    serverDeliveryFee,
    'EN_ATTENTE_DE_PAIEMENT',
    codeReference,
    data.modePaiement || 'orange_money',
    data.notes || '',
    now.toISOString(),
    expiresAt.toISOString(),
    payTokenHash,
    expiresAt.toISOString()
  ]);

  const row = await get('SELECT * FROM orders WHERE id = ?', [id]);
  const formatted = formatOrder(row);
  return {
    ...formatted,
    payToken
  };
}

export async function updatePendingOrder(id, data = {}) {
  await checkAndExpireOrders();
  const row = await get('SELECT * FROM orders WHERE id = ?', [id]);
  if (!row) {
    const err = new Error('Commande non trouvée');
    err.statusCode = 404;
    throw err;
  }
  if (row.statut !== 'EN_ATTENTE_DE_PAIEMENT') {
    const err = new Error("Cette commande n'est plus en attente de paiement et ne peut plus être modifiée.");
    err.statusCode = 409;
    throw err;
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);
  const { itemsJson, finalAmount, serverDeliveryFee, cleanLoyaltyPhone } = computeOrderPricing(data);

  const existingMobileMatch = String(row.notes || '').match(/\s*\[Paiement Mobile:[^\]]+\]/);
  const preservedMobileSuffix = existingMobileMatch ? existingMobileMatch[0] : '';
  const cleanNewNotes = String(data.notes ?? '').replace(/\s*\[Paiement Mobile:[^\]]+\]/g, '');
  const updatedNotes = cleanNewNotes + preservedMobileSuffix;

  await run(
    `UPDATE orders
     SET customer_name = ?,
         customer_phone = ?,
         customer_email = ?,
         loyalty_phone = ?,
         items = ?,
         montant_total = ?,
         delivery_fee = ?,
         notes = ?,
         expires_at = ?,
         pay_token_expires_at = ?
     WHERE id = ?`,
    [
      data.customerName || row.customer_name || 'Client Les Douceurs de Lê Ci',
      data.customerPhone ?? row.customer_phone ?? '',
      data.customerEmail ?? row.customer_email ?? '',
      cleanLoyaltyPhone || row.loyalty_phone || '',
      itemsJson,
      finalAmount,
      serverDeliveryFee,
      updatedNotes,
      expiresAt.toISOString(),
      expiresAt.toISOString(),
      id
    ]
  );

  return getOrderById(id);
}

export async function getOrderById(id) {
  const row = await get('SELECT * FROM orders WHERE id = ?', [id]);
  return formatOrder(row);
}

export async function getAllOrders() {
  await checkAndExpireOrders();
  const rows = await all('SELECT * FROM orders ORDER BY created_at DESC');
  return rows.map(formatOrder);
}

export async function cancelOrder(id) {
  await run(`UPDATE orders SET statut = 'ANNULEE' WHERE id = ?`, [id]);
  await refundOrderPoints(id);
  return getOrderById(id);
}

export async function validateOrder(id) {
  const now = new Date().toISOString();
  await run(`UPDATE orders SET statut = 'EN_PREPARATION', paid_at = ? WHERE id = ?`, [now, id]);
  return getOrderById(id);
}

export async function finishOrder(id) {
  await run(`UPDATE orders SET statut = 'PRETE' WHERE id = ?`, [id]);
  return getOrderById(id);
}

export async function deliverOrder(id) {
  await run(`UPDATE orders SET statut = 'LIVREE' WHERE id = ?`, [id]);
  return getOrderById(id);
}

/**
 * Approuve un paiement de montant élevé marqué EN_VERIFICATION_MANUELLE
 * Le caissier valide manuellement → passage en EN_PREPARATION
 */
export async function approveHighValue(id) {
  const order = await get('SELECT * FROM orders WHERE id = ?', [id]);
  if (!order) throw new Error('Commande non trouvée');
  if (order.statut !== 'EN_VERIFICATION_MANUELLE') {
    throw new Error(`Commande ${id} n'est pas en vérification manuelle (statut actuel : ${order.statut})`);
  }

  const now = new Date().toISOString();
  await run(
    `UPDATE orders SET statut = 'EN_PREPARATION', paid_at = ? WHERE id = ?`,
    [now, id]
  );

  await logAuditEvent({
    eventType: 'HIGH_VALUE_APPROVED',
    orderId: id,
    parsedAmount: order.montant_total,
    result: 'SUCCESS',
    details: `Montant élevé ${order.montant_total} FCFA approuvé manuellement par le caissier`
  });

  return getOrderById(id);
}

/**
 * Rejette un paiement de montant élevé marqué EN_VERIFICATION_MANUELLE
 */
export async function rejectHighValue(id) {
  const order = await get('SELECT * FROM orders WHERE id = ?', [id]);
  if (!order) throw new Error('Commande non trouvée');
  if (order.statut !== 'EN_VERIFICATION_MANUELLE') {
    throw new Error(`Commande ${id} n'est pas en vérification manuelle (statut actuel : ${order.statut})`);
  }

  await run(`UPDATE orders SET statut = 'ANNULEE' WHERE id = ?`, [id]);

  await logAuditEvent({
    eventType: 'HIGH_VALUE_REJECTED',
    orderId: id,
    parsedAmount: order.montant_total,
    result: 'REJECTED',
    details: `Montant élevé ${order.montant_total} FCFA rejeté par le caissier`
  });

  return getOrderById(id);
}

// ==========================================
// RÉCONCILIATION WEBHOOK PAIEMENT
// (avec seuil montant élevé et audit)
// ==========================================

export async function recordUnmatchedPayment({
  restaurantId = 'le-ci',
  amount,
  senderPhone = null,
  senderName = null,
  transactionRef = null,
  rawMessage = ''
}) {
  if (!amount || Number(amount) <= 0) return null;
  const cleanPhone = normalizeBurkinaPhone(senderPhone) || (senderPhone ? String(senderPhone).replace(/\D/g, '').slice(-8) : null);
  const now = new Date().toISOString();
  try {
    const res = await run(
      `INSERT INTO unmatched_payments (restaurant_id, amount, sender_phone, sender_name, transaction_ref, raw_message, received_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (transaction_ref) DO NOTHING
       RETURNING id`,
      [restaurantId, Number(amount), cleanPhone, senderName || null, transactionRef || null, rawMessage || '', now]
    );
    return res.lastID;
  } catch (e) {
    return null;
  }
}

export async function reconcilePaymentWebhook({
  rawMessage = '',
  senderPhone = null,
  senderName = null,
  amount = null,
  transactionRef = null,
  codeReference = null,
  ipAddress = null
}) {
  await checkAndExpireOrders();

  const cleanSenderPhone = normalizeBurkinaPhone(senderPhone) || (senderPhone ? String(senderPhone).replace(/\D/g, '').slice(-8) : null);

  // Données de base pour l'audit
  const auditBase = {
    ipAddress,
    rawPayload: rawMessage,
    parsedAmount: amount,
    parsedPhone: cleanSenderPhone || senderPhone,
    parsedCodeRef: codeReference,
    parsedTxRef: transactionRef
  };

  // 1. Contrôle Idempotence (dans orders ET unmatched_payments)
  if (transactionRef) {
    const existing = await get('SELECT * FROM orders WHERE transaction_ref = ?', [transactionRef]);
    if (existing) {
      await logAuditEvent({
        ...auditBase,
        eventType: 'DUPLICATE_REJECTED',
        orderId: existing.id,
        matchedBy: 'transaction_ref',
        result: 'REJECTED',
        details: `Transaction ${transactionRef} déjà enregistrée pour la commande ${existing.id}`
      });

      return {
        success: true,
        duplicate: true,
        matched: true,
        order: formatOrder(existing),
        message: `Transaction ${transactionRef} déjà enregistrée pour la commande ${existing.id}`
      };
    }

    const existingUnmatched = await get('SELECT * FROM unmatched_payments WHERE transaction_ref = ?', [transactionRef]);
    if (existingUnmatched && existingUnmatched.resolved_order_id) {
      const resolvedOrd = await get('SELECT * FROM orders WHERE id = ?', [existingUnmatched.resolved_order_id]);
      return {
        success: true,
        duplicate: true,
        matched: true,
        order: formatOrder(resolvedOrd),
        message: `Transaction ${transactionRef} déjà associée à la commande ${existingUnmatched.resolved_order_id}`
      };
    }
  }

  // 2. Vérification que le SMS contient bien un montant valide (évite les faux positifs si MacroDroid envoie "[sms_body]" littéralement)
  if (!amount || Number(amount) <= 0) {
    await logAuditEvent({
      ...auditBase,
      eventType: 'PARSE_FAILED',
      result: 'REJECTED',
      details: `Aucun montant détecté dans le message reçu (${JSON.stringify(rawMessage).slice(0, 120)}). Vérifiez que MacroDroid utilise [sms_message] et non [sms_body].`
    });

    return {
      success: false,
      duplicate: false,
      matched: false,
      order: null,
      message: `Aucun montant détecté dans le SMS reçu ("${String(rawMessage).slice(0, 60)}"). Vérifiez que MacroDroid utilise [sms_message] (Texte du SMS entrant) et non [sms_body].`
    };
  }

  // 3. Recherche des commandes en attente pour ce montant exact
  const pendingOrders = await all(
    `SELECT * FROM orders WHERE statut = 'EN_ATTENTE_DE_PAIEMENT' AND montant_total = ? ORDER BY created_at ASC`,
    [Number(amount)]
  );

  if (!pendingOrders || pendingOrders.length === 0) {
    await recordUnmatchedPayment({
      amount,
      senderPhone: cleanSenderPhone,
      senderName,
      transactionRef,
      rawMessage
    });

    await logAuditEvent({
      ...auditBase,
      eventType: 'MATCH_FAILED',
      result: 'REJECTED',
      details: `Aucune commande en attente pour le montant ${amount || 'non spécifié'} FCFA — paiement enregistré dans unmatched_payments`
    });

    return {
      success: true,
      duplicate: false,
      matched: false,
      unmatchedPaymentCreated: true,
      order: null,
      message: `Aucune commande en attente ne correspond au montant ${amount || 'non spécifié'} FCFA (enregistré dans les paiements en attente d'attribution)`
    };
  }

  let chosenOrder = null;
  let matchedBy = 'phone_and_amount';

  // NIVEAU 1 : Code référence marchand explicite (ex: "K9X2")
  if (codeReference) {
    const cleanRef = String(codeReference).trim().toUpperCase();
    chosenOrder = pendingOrders.find(o => o.code_reference && o.code_reference.toUpperCase() === cleanRef);
    if (chosenOrder) matchedBy = 'code_reference';
  }

  // NIVEAU 2 (§10.5) : Numéro expéditeur ∈ numéros autorisés (order_payer_numbers / payer_phone) ET montant égal
  if (!chosenOrder && cleanSenderPhone && amount && Number(amount) > 0) {
    const orderIds = pendingOrders.map(o => o.id);
    const placeholders = orderIds.map(() => '?').join(',');
    const payerRows = await all(
      `SELECT DISTINCT order_id FROM order_payer_numbers WHERE phone = ? AND order_id IN (${placeholders})`,
      [cleanSenderPhone, ...orderIds]
    );
    const matchedOrderIds = new Set(payerRows.map(r => r.order_id));

    for (const o of pendingOrders) {
      const pPhone = normalizeBurkinaPhone(o.payer_phone) || String(o.payer_phone || '').replace(/\D/g, '').slice(-8);
      if (pPhone && pPhone === cleanSenderPhone) {
        matchedOrderIds.add(o.id);
      }
    }

    const level2Matches = pendingOrders.filter(
      o => matchedOrderIds.has(o.id) && Number(o.montant_total) === Number(amount)
    );

    if (level2Matches.length === 1) {
      chosenOrder = level2Matches[0];
      matchedBy = 'phone_and_amount';
    } else if (level2Matches.length > 1) {
      // Ambiguïté (§10.5) : plusieurs commandes en attente avec le même montant et le même numéro autorisé
      await recordUnmatchedPayment({
        amount: amount || level2Matches[0].montant_total,
        senderPhone: cleanSenderPhone,
        senderName,
        transactionRef,
        rawMessage
      });

      await logAuditEvent({
        ...auditBase,
        eventType: 'MATCH_AMBIGUOUS',
        result: 'FLAGGED',
        details: `Ambiguïté : ${level2Matches.length} commandes en attente pour ${cleanSenderPhone} et ${amount} FCFA — mis en file unmatched_payments`
      });

      return {
        success: true,
        duplicate: false,
        matched: false,
        ambiguous: true,
        unmatchedPaymentCreated: true,
        order: null,
        message: `Ambiguïté détectée (${level2Matches.length} commandes identiques). Paiement placé dans unmatched_payments pour vérification.`
      };
    }
  }

  // Niveau 3 (amount_unique) supprimé :
  // Si ni le Niveau 1 (code_reference) ni le Niveau 2 (numéro payeur autorisé + montant exact) ne correspond,
  // le paiement n'est PAS validé automatiquement et est enregistré dans unmatched_payments.
  if (!chosenOrder) {
    await recordUnmatchedPayment({
      amount: amount || (pendingOrders[0] ? pendingOrders[0].montant_total : 0),
      senderPhone: cleanSenderPhone,
      senderName,
      transactionRef,
      rawMessage
    });

    await logAuditEvent({
      ...auditBase,
      eventType: 'MATCH_FAILED_PHONE_MISMATCH',
      result: 'REJECTED',
      details: `Le numéro expéditeur (${cleanSenderPhone || 'inconnu'}) ne correspond à aucun numéro de transfert déclaré pour une commande de ${amount} FCFA — paiement mis en attente dans unmatched_payments`
    });

    return {
      success: true,
      duplicate: false,
      matched: false,
      unmatchedPaymentCreated: true,
      order: null,
      message: `Le numéro expéditeur (${cleanSenderPhone || 'inconnu'}) ne correspond pas au numéro de transfert déclaré pour la commande de ${amount} FCFA. Paiement mis en attente d'attribution.`
    };
  }

  // ==========================================
  // SEUIL MONTANT ÉLEVÉ
  // ==========================================
  const finalAmount = Number(chosenOrder.montant_total);
  const isHighValue = finalAmount > HIGH_VALUE_THRESHOLD;
  const newStatut = isHighValue ? 'EN_VERIFICATION_MANUELLE' : 'EN_PREPARATION';

  const now = new Date().toISOString();
  let updatedNotes = chosenOrder.notes || '';
  if (cleanSenderPhone && chosenOrder.payer_phone && normalizeBurkinaPhone(chosenOrder.payer_phone) !== cleanSenderPhone) {
    updatedNotes += ` [Expéditeur SMS réel: ${cleanSenderPhone}${senderName ? ' - ' + senderName : ''}]`;
  }
  const finalPayerPhone = chosenOrder.payer_phone || cleanSenderPhone || '';
  const finalPayerName = chosenOrder.payer_name || senderName || '';

  await run(
    `UPDATE orders SET statut = ?, paid_at = ?, transaction_ref = ?, payer_phone = ?, payer_name = ?, notes = ? WHERE id = ?`,
    [newStatut, now, transactionRef || null, finalPayerPhone, finalPayerName, updatedNotes, chosenOrder.id]
  );

  // Si ce paiement figurait déjà dans unmatched_payments, le marquer comme résolu
  if (transactionRef) {
    try {
      await run(
        `UPDATE unmatched_payments SET resolved_order_id = ?, resolved_at = ? WHERE transaction_ref = ?`,
        [chosenOrder.id, now, transactionRef]
      );
    } catch (e) {}
  }

  // Log d'audit — succès ou flaggé
  await logAuditEvent({
    ...auditBase,
    eventType: isHighValue ? 'HIGH_VALUE_FLAGGED' : 'MATCH_SUCCESS',
    orderId: chosenOrder.id,
    matchedBy,
    result: isHighValue ? 'FLAGGED' : 'SUCCESS',
    details: isHighValue
      ? `⚠️ Montant élevé ${finalAmount} FCFA (seuil : ${HIGH_VALUE_THRESHOLD}) — En attente de vérification manuelle`
      : `Commande ${chosenOrder.id} validée automatiquement (${matchedBy})`
  });

  const updatedOrder = await getOrderById(chosenOrder.id);
  return {
    success: true,
    duplicate: false,
    matched: true,
    matchedBy,
    highValue: isHighValue,
    order: updatedOrder,
    message: isHighValue
      ? `⚠️ Commande ${chosenOrder.id} — Montant élevé (${finalAmount} FCFA). En attente de vérification manuelle du caissier.`
      : `Commande ${chosenOrder.id} validée automatiquement avec succès (${matchedBy})`
  };
}


// ==========================================
// PROGRAMME DE FIDÉLISATION — Gestion & Paramétrage
// ==========================================

export async function getLoyaltySettings() {
  const settings = await get('SELECT * FROM loyalty_settings WHERE id = 1');
  if (!settings) {
    return {
      id: 1,
      enabled: 1,
      earn_mode: 'amount',
      points_per_unit: 1,
      fcfa_per_point: 100,
      points_per_order: 10,
      point_value_fcfa: 1,
      min_points_to_redeem: 1,
      welcome_bonus_points: 50,
      silver_min_points: 500,
      silver_discount_percent: 5,
      gold_min_points: 1500,
      gold_discount_percent: 10
    };
  }
  return {
    ...settings,
    earn_mode: settings.earn_mode === 'order' ? 'order' : 'amount',
    points_per_unit: Math.max(1, Number(settings.points_per_unit) || 1),
    fcfa_per_point: Math.max(1, Number(settings.fcfa_per_point) || 100),
    points_per_order: Math.max(1, Number(settings.points_per_order) || 10),
    point_value_fcfa: Math.max(1, Number(settings.point_value_fcfa) || 1),
    min_points_to_redeem: Math.max(1, Number(settings.min_points_to_redeem) || 1),
    welcome_bonus_points: Math.max(0, Number(settings.welcome_bonus_points ?? 50))
  };
}

export async function updateLoyaltySettings(data) {
  const now = new Date().toISOString();
  const current = await getLoyaltySettings();
  const nextEarnMode = data.earn_mode === 'order' ? 'order' : (data.earn_mode === 'amount' ? 'amount' : current.earn_mode);
  await run(`
    UPDATE loyalty_settings SET
      enabled = ?,
      earn_mode = ?,
      points_per_unit = ?,
      fcfa_per_point = ?,
      points_per_order = ?,
      point_value_fcfa = ?,
      min_points_to_redeem = ?,
      welcome_bonus_points = ?,
      silver_min_points = ?,
      silver_discount_percent = ?,
      gold_min_points = ?,
      gold_discount_percent = ?,
      updated_at = ?
    WHERE id = 1
  `, [
    data.enabled !== undefined ? (data.enabled ? 1 : 0) : current.enabled,
    nextEarnMode,
    Math.max(1, Number(data.points_per_unit ?? current.points_per_unit) || 1),
    Math.max(1, Number(data.fcfa_per_point ?? current.fcfa_per_point) || 100),
    Math.max(1, Number(data.points_per_order ?? current.points_per_order) || 10),
    Math.max(1, Number(data.point_value_fcfa ?? current.point_value_fcfa) || 1),
    Math.max(1, Number(data.min_points_to_redeem ?? current.min_points_to_redeem) || 1),
    Math.max(0, Number(data.welcome_bonus_points ?? current.welcome_bonus_points ?? 0)),
    Number(data.silver_min_points ?? current.silver_min_points) || 500,
    Number(data.silver_discount_percent ?? current.silver_discount_percent) || 5,
    Number(data.gold_min_points ?? current.gold_min_points) || 1500,
    Number(data.gold_discount_percent ?? current.gold_discount_percent) || 10,
    now
  ]);

  return getLoyaltySettings();
}

function calculateTier(points, settings) {
  if (points >= (settings.gold_min_points || 1500)) return 'GOLD';
  if (points >= (settings.silver_min_points || 500)) return 'SILVER';
  return 'BRONZE';
}

export async function getLoyaltyMember(rawPhone) {
  if (!rawPhone) return null;
  const cleanPhone = String(rawPhone).replace(/\D/g, '').slice(-8);
  if (!cleanPhone) return null;

  const member = await get('SELECT * FROM loyalty_members WHERE phone = ?', [cleanPhone]);
  if (!member) return null;

  const history = await all(
    'SELECT * FROM loyalty_history WHERE phone = ? ORDER BY created_at DESC LIMIT 50',
    [cleanPhone]
  );

  const statsRow = await get(
    `SELECT
       COALESCE(SUM(CASE WHEN points > 0 THEN points ELSE 0 END), 0) AS total_earned,
       COALESCE(SUM(CASE WHEN points < 0 THEN ABS(points) ELSE 0 END), 0) AS total_spent_points
     FROM loyalty_history
     WHERE phone = ?`,
    [cleanPhone]
  );

  const coupons = await all(
    'SELECT * FROM loyalty_coupons WHERE phone = ? ORDER BY created_at DESC LIMIT 30',
    [cleanPhone]
  );

  const settings = await getLoyaltySettings();
  const { pin_hash, ...safeMember } = member;

  return {
    ...safeMember,
    has_pin: Boolean(pin_hash),
    total_earned: Number(statsRow?.total_earned || 0),
    total_spent_points: Number(statsRow?.total_spent_points || 0),
    rewards_used_count: (coupons || []).length,
    coupons: coupons || [],
    history: history || [],
    settings
  };
}


export async function registerLoyaltyMember({ phone, name, pin, defaultAddress, orderId }) {
  if (!phone || !name) throw new Error('Nom et numéro de téléphone obligatoires');
  const cleanPhone = normalizeBurkinaPhone(phone);
  if (!cleanPhone) throw new Error('Numéro de téléphone invalide : doit comporter 8 chiffres (avec ou sans +226 ou 00226)');

  const cleanPin = pin !== undefined && pin !== null ? String(pin).trim() : '';
  let pinHash = null;
  if (cleanPin !== '') {
    if (cleanPin.length < 4) {
      throw new Error('Le mot de passe / code PIN doit comporter au moins 4 caractères.');
    }
    pinHash = bcrypt.hashSync(cleanPin, bcrypt.genSaltSync(10));
  }

  const settings = await getLoyaltySettings();
  let existing = await get('SELECT * FROM loyalty_members WHERE phone = ?', [cleanPhone]);
  const now = new Date().toISOString();

  if (existing) {
    if (existing.pin_hash) {
      throw new Error('Un compte existe déjà avec ce numéro. Veuillez vous connecter.');
    }
    await run(
      'UPDATE loyalty_members SET name = ?, pin_hash = COALESCE(?, pin_hash), default_address = COALESCE(?, default_address), updated_at = ? WHERE phone = ?',
      [name.trim(), pinHash, defaultAddress ? defaultAddress.trim() : null, now, cleanPhone]
    );
    if (orderId) {
      await run('UPDATE orders SET loyalty_phone = ? WHERE id = ?', [cleanPhone, orderId]);
      const ord = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
      if (ord && ['PAYEE', 'EN_PREPARATION', 'PRETE', 'LIVREE'].includes(ord.statut)) {
        await creditOrderPoints({ ...ord, loyaltyPhone: cleanPhone });
      }
    }
    return getLoyaltyMember(cleanPhone);
  }

  const welcomePts = settings.welcome_bonus_points || 50;
  await run(`
    INSERT INTO loyalty_members (phone, name, points, tier, total_spent, orders_count, pin_hash, default_address, created_at, updated_at)
    VALUES (?, ?, ?, 'BRONZE', 0, 0, ?, ?, ?, ?)
  `, [cleanPhone, name.trim(), welcomePts, pinHash, defaultAddress ? defaultAddress.trim() : null, now, now]);

  if (welcomePts > 0) {
    await run(`
      INSERT INTO loyalty_history (phone, order_id, type, points, description, created_at)
      VALUES (?, NULL, 'BONUS', ?, 'Bonus de bienvenue Club Fidélisation', ?)
    `, [cleanPhone, welcomePts, now]);
  }

  if (orderId) {
    await run('UPDATE orders SET loyalty_phone = ? WHERE id = ?', [cleanPhone, orderId]);
    const ord = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (ord && ['PAYEE', 'EN_PREPARATION', 'PRETE', 'LIVREE'].includes(ord.statut)) {
      await creditOrderPoints({ ...ord, loyaltyPhone: cleanPhone });
    }
  }

  return getLoyaltyMember(cleanPhone);
}

export async function loginLoyaltyMember({ phone, pin, name }) {
  if (!phone) throw new Error('Numéro de téléphone requis');
  const cleanPhone = normalizeBurkinaPhone(phone);
  if (!cleanPhone) throw new Error('Numéro de téléphone invalide : doit comporter 8 chiffres (avec ou sans +226 ou 00226)');

  const raw = await get('SELECT * FROM loyalty_members WHERE phone = ?', [cleanPhone]);
  if (!raw) {
    return null;
  }

  const cleanPin = pin !== undefined && pin !== null ? String(pin).trim() : '';
  if (raw.pin_hash) {
    if (!cleanPin) {
      throw new Error('Ce compte est sécurisé : veuillez saisir votre mot de passe / code PIN.');
    }
    if (!bcrypt.compareSync(cleanPin, raw.pin_hash)) {
      throw new Error('Mot de passe / code PIN incorrect.');
    }
  }

  if (name && name.trim() && name.trim() !== raw.name) {
    const now = new Date().toISOString();
    await run('UPDATE loyalty_members SET name = ?, updated_at = ? WHERE phone = ?', [name.trim(), now, cleanPhone]);
  }

  const member = await getLoyaltyMember(cleanPhone);
  return { needsPinSetup: false, member };
}

export async function updateLoyaltyProfile(rawPhone, { name, defaultAddress, currentPin, newPin }) {
  const cleanPhone = normalizeBurkinaPhone(rawPhone);
  if (!cleanPhone) throw new Error('Numéro de téléphone invalide');

  const raw = await get('SELECT * FROM loyalty_members WHERE phone = ?', [cleanPhone]);
  if (!raw) throw new Error('Compte introuvable');

  const now = new Date().toISOString();
  const nextName = name && name.trim() ? name.trim() : raw.name;
  const nextAddress = defaultAddress !== undefined ? String(defaultAddress).trim() : raw.default_address;
  let nextPinHash = raw.pin_hash;

  if (newPin !== undefined && String(newPin).trim() !== '') {
    const cleanNewPin = String(newPin).trim();
    if (cleanNewPin.length < 4) {
      throw new Error('Le mot de passe / code PIN doit comporter au moins 4 caractères.');
    }
    if (raw.pin_hash) {
      if (!currentPin || !bcrypt.compareSync(String(currentPin).trim(), raw.pin_hash)) {
        throw new Error('Mot de passe / code PIN actuel incorrect.');
      }
    }
    nextPinHash = bcrypt.hashSync(cleanNewPin, bcrypt.genSaltSync(10));
  }

  await run(
    'UPDATE loyalty_members SET name = ?, default_address = ?, pin_hash = ?, updated_at = ? WHERE phone = ?',
    [nextName, nextAddress || null, nextPinHash, now, cleanPhone]
  );

  return getLoyaltyMember(cleanPhone);
}

export async function resetLoyaltyMemberPin(rawPhone) {
  const cleanPhone = normalizeBurkinaPhone(rawPhone);
  if (!cleanPhone) throw new Error('Numéro de téléphone invalide');

  const raw = await get('SELECT phone, name FROM loyalty_members WHERE phone = ?', [cleanPhone]);
  if (!raw) throw new Error('Membre fidélité introuvable');

  const now = new Date().toISOString();
  await run(
    'UPDATE loyalty_members SET pin_hash = NULL, updated_at = ? WHERE phone = ?',
    [now, cleanPhone]
  );

  return getLoyaltyMember(cleanPhone);
}

export async function getCustomerOrders(rawPhone) {
  const cleanPhone = normalizeBurkinaPhone(rawPhone);
  if (!cleanPhone) return [];

  const rows = await all(
    `SELECT id, customer_name, customer_phone, payer_phone, loyalty_phone, items, montant_total, statut, code_reference, mode_paiement, notes, created_at, paid_at
     FROM orders
     ORDER BY created_at DESC
     LIMIT 300`
  );

  const matched = (rows || []).filter((row) => {
    const candidates = [row.loyalty_phone, row.payer_phone, row.customer_phone];
    return candidates.some((val) => {
      if (!val) return false;
      const norm = normalizeBurkinaPhone(val) || String(val).replace(/\D/g, '').slice(-8);
      return norm === cleanPhone;
    });
  }).slice(0, 30);

  return matched.map((row) => {
    let parsedItems = [];
    try {
      parsedItems = JSON.parse(row.items || '[]');
    } catch (_) {}
    return {
      id: row.id,
      customerName: row.customer_name,
      customerPhone: row.customer_phone,
      items: parsedItems,
      totalAmount: row.montant_total,
      statut: row.statut,
      codeReference: row.code_reference,
      paymentMethod: row.mode_paiement,
      notes: row.notes,
      createdAt: row.created_at,
      paidAt: row.paid_at
    };
  });
}

export async function getAllLoyaltyMembers() {
  const members = await all(`
    SELECT
      m.phone,
      m.name,
      m.points,
      m.tier,
      m.total_spent,
      m.orders_count,
      m.default_address,
      m.created_at,
      m.updated_at,
      COALESCE((SELECT SUM(h.points) FROM loyalty_history h WHERE h.phone = m.phone AND h.points > 0), 0) AS total_earned,
      COALESCE((SELECT SUM(ABS(h.points)) FROM loyalty_history h WHERE h.phone = m.phone AND h.points < 0), 0) AS total_spent_points,
      COALESCE((SELECT COUNT(*) FROM loyalty_coupons c WHERE c.phone = m.phone), 0) AS rewards_used_count
    FROM loyalty_members m
    ORDER BY m.points DESC, m.orders_count DESC, m.total_spent DESC
  `);
  return (members || []).map((m) => ({
    ...m,
    total_earned: Number(m.total_earned || 0),
    total_spent_points: Number(m.total_spent_points || 0),
    rewards_used_count: Number(m.rewards_used_count || 0)
  }));
}

function computeEarnedPoints(amountFcfa, settings) {
  if (!settings || !settings.enabled) return 0;
  if (settings.earn_mode === 'order') {
    return Math.max(0, Number(settings.points_per_order) || 10);
  }
  const unitAmount = Math.max(1, Number(settings.fcfa_per_point) || 100);
  const ptsPerUnit = Math.max(1, Number(settings.points_per_unit) || 1);
  return Math.floor(Math.max(0, Number(amountFcfa) || 0) / unitAmount) * ptsPerUnit;
}

export async function creditLoyaltyOrderStamp({ phone, amountFcfa = 0, reason = 'Commande directe (WhatsApp / Boutique)' }) {
  const cleanPhone = normalizeBurkinaPhone(phone) || String(phone || '').replace(/\D/g, '').slice(-8);
  if (!cleanPhone || cleanPhone.length < 8) {
    throw new Error('Numéro de téléphone client invalide.');
  }
  const existing = await get('SELECT * FROM loyalty_members WHERE phone = ?', [cleanPhone]);
  if (!existing) {
    throw new Error('Membre fidélité introuvable.');
  }
  const settings = await getLoyaltySettings();
  if (!settings.enabled) {
    throw new Error('Le programme de fidélité est actuellement désactivé.');
  }
  const now = new Date().toISOString();
  const safeAmount = Math.max(0, Math.round(Number(amountFcfa) || 0));
  const pointsEarned = computeEarnedPoints(safeAmount, settings);
  const newPoints = (existing.points || 0) + pointsEarned;
  const newTier = calculateTier(newPoints, settings);
  await run(
    `UPDATE loyalty_members
     SET orders_count = orders_count + 1,
         total_spent = total_spent + ?,
         points = ?,
         tier = ?,
         updated_at = ?
     WHERE phone = ?`,
    [safeAmount, newPoints, newTier, now, cleanPhone]
  );
  await run(
    `INSERT INTO loyalty_history (phone, order_id, type, points, description, created_at)
     VALUES (?, NULL, 'STAMP', ?, ?, ?)`,
    [
      cleanPhone,
      pointsEarned,
      `Ajout manuel +1 commande : ${reason}${safeAmount > 0 ? ` (${safeAmount} FCFA → +${pointsEarned} pts)` : ''}`,
      now
    ]
  );
  return getLoyaltyMember(cleanPhone);
}

export async function creditOrderPoints(order) {
  if (!order) return null;

  const settings = await getLoyaltySettings();
  if (!settings.enabled) return null;

  // Priorité : compte fidélité connecté > numéro contact/WhatsApp du panier > numéro payeur Mobile Money
  const rawCandidates = [
    order.loyaltyPhone || order.loyalty_phone,
    order.customerPhone || order.customer_phone,
    order.payerPhone || order.payer_phone
  ];
  const candidatePhones = [];
  for (const raw of rawCandidates) {
    if (!raw) continue;
    const clean = normalizeBurkinaPhone(raw) || String(raw).replace(/\D/g, '').slice(-8);
    if (clean && clean.length >= 8 && !candidatePhones.includes(clean)) {
      candidatePhones.push(clean);
    }
  }
  if (candidatePhones.length === 0) return null;

  // Éviter le double crédit pour une même commande
  if (order.id) {
    const alreadyCredited = await get(
      "SELECT phone FROM loyalty_history WHERE order_id = ? AND type = 'EARN' LIMIT 1",
      [order.id]
    );
    if (alreadyCredited) {
      return getLoyaltyMember(alreadyCredited.phone || candidatePhones[0]);
    }
  }

  // Ne pas créer automatiquement de compte fidélité : le client doit s'inscrire volontairement
  let member = null;
  let cleanPhone = null;
  for (const phone of candidatePhones) {
    const found = await get('SELECT * FROM loyalty_members WHERE phone = ?', [phone]);
    if (found) {
      member = found;
      cleanPhone = phone;
      break;
    }
  }
  if (!member || !cleanPhone) return null;

  const now = new Date().toISOString();
  const amount = Number(order.montantTotal || order.montant_total) || 0;
  const pointsEarned = computeEarnedPoints(amount, settings);

  const newPoints = member.points + pointsEarned;
  const newTotalSpent = member.total_spent + amount;
  const newOrdersCount = member.orders_count + 1;
  const newTier = calculateTier(newPoints, settings);

  await run(`
    UPDATE loyalty_members SET
      name = COALESCE(NULLIF(TRIM(name), ''), ?),
      points = ?,
      tier = ?,
      total_spent = ?,
      orders_count = ?,
      updated_at = ?
    WHERE phone = ?
  `, [
    order.customerName || order.customer_name,
    newPoints,
    newTier,
    newTotalSpent,
    newOrdersCount,
    now,
    cleanPhone
  ]);

  // Historique gain commande
  if (pointsEarned > 0) {
    await run(`
      INSERT INTO loyalty_history (phone, order_id, type, points, description, created_at)
      VALUES (?, ?, 'EARN', ?, ?, ?)
    `, [cleanPhone, order.id, pointsEarned, `Points gagnés sur commande ${order.id} (${amount} FCFA)`, now]);
  }

  return getLoyaltyMember(cleanPhone);
}

export async function redeemPoints({ phone, pointsToRedeem, orderId }) {
  const cleanPhone = String(phone).replace(/\D/g, '').slice(-8);
  const member = await get('SELECT * FROM loyalty_members WHERE phone = ?', [cleanPhone]);
  if (!member) throw new Error('Membre non trouvé');

  const settings = await getLoyaltySettings();
  if (!settings.enabled) {
    throw new Error('Le programme de fidélité est temporairement désactivé.');
  }
  const minToRedeem = Math.max(1, Number(settings.min_points_to_redeem || 1));
  if (pointsToRedeem < minToRedeem) {
    throw new Error(`Seuil minimal d'utilisation : ${minToRedeem} point(s)`);
  }
  if (member.points < pointsToRedeem) {
    throw new Error(`Solde de points insuffisant (${member.points} points disponibles)`);
  }

  const discountAmount = pointsToRedeem * (settings.point_value_fcfa || 1);
  const newPoints = member.points - pointsToRedeem;
  const now = new Date().toISOString();
  // Conserver le palier VIP acquis (ne pas déclasser le client lorsqu'il dépense ses points)
  const preservedTier = member.tier || 'BRONZE';

  await run(`
    UPDATE loyalty_members SET points = ?, tier = ?, updated_at = ? WHERE phone = ?
  `, [newPoints, preservedTier, now, cleanPhone]);

  await run(`
    INSERT INTO loyalty_history (phone, order_id, type, points, description, created_at)
    VALUES (?, ?, 'REDEEM', ?, ?, ?)
  `, [cleanPhone, orderId || null, -pointsToRedeem, `Utilisation de ${pointsToRedeem} points pour une réduction de ${discountAmount} FCFA`, now]);

  return {
    success: true,
    discountAmount,
    remainingPoints: newPoints,
    tier: preservedTier
  };
}

export async function refundOrderPoints(orderId) {
  if (!orderId) return null;
  const redeemRow = await get(
    "SELECT * FROM loyalty_history WHERE order_id = ? AND type = 'REDEEM' LIMIT 1",
    [orderId]
  );
  if (!redeemRow || redeemRow.points >= 0) return null;

  const alreadyRefunded = await get(
    "SELECT id FROM loyalty_history WHERE order_id = ? AND type = 'REFUND' LIMIT 1",
    [orderId]
  );
  if (alreadyRefunded) return null;

  const pointsToRestore = Math.abs(Number(redeemRow.points) || 0);
  if (pointsToRestore <= 0) return null;

  const member = await get('SELECT * FROM loyalty_members WHERE phone = ?', [redeemRow.phone]);
  if (!member) return null;

  const now = new Date().toISOString();
  const newPoints = member.points + pointsToRestore;
  await run('UPDATE loyalty_members SET points = ?, updated_at = ? WHERE phone = ?', [
    newPoints,
    now,
    redeemRow.phone
  ]);
  await run(
    `INSERT INTO loyalty_history (phone, order_id, type, points, description, created_at)
     VALUES (?, ?, 'REFUND', ?, ?, ?)`,
    [redeemRow.phone, orderId, pointsToRestore, `Remboursement des points suite à l'annulation de ${orderId}`, now]
  );

  return getLoyaltyMember(redeemRow.phone);
}

export async function adjustMemberPoints({ phone, name, pointsDelta, reason }) {
  const cleanPhone = String(phone).replace(/\D/g, '').slice(-8);
  const now = new Date().toISOString();
  const settings = await getLoyaltySettings();

  let member = await get('SELECT * FROM loyalty_members WHERE phone = ?', [cleanPhone]);
  if (!member) {
    const pts = Math.max(0, pointsDelta);
    await run(`
      INSERT INTO loyalty_members (phone, name, points, tier, total_spent, orders_count, created_at, updated_at)
      VALUES (?, ?, ?, ?, 0, 0, ?, ?)
    `, [cleanPhone, name || 'Membre Lê Ci', pts, calculateTier(pts, settings), now, now]);
  } else {
    const newPoints = Math.max(0, member.points + pointsDelta);
    await run(`
      UPDATE loyalty_members SET
        points = ?,
        tier = ?,
        name = COALESCE(?, name),
        updated_at = ?
      WHERE phone = ?
    `, [newPoints, calculateTier(newPoints, settings), name, now, cleanPhone]);
  }

  await run(`
    INSERT INTO loyalty_history (phone, order_id, type, points, description, created_at)
    VALUES (?, NULL, 'MANUAL_ADJUST', ?, ?, ?)
  `, [cleanPhone, pointsDelta, reason || 'Ajustement gérant', now]);

  return getLoyaltyMember(cleanPhone);
}


// ==========================================
// GESTION DES EMPLOYÉS & AUTHENTIFICATION PIN
// ==========================================

export async function verifyStaffPin(pin) {
  if (!pin) return null;
  const employee = await get('SELECT id, name, role, created_at FROM employees WHERE pin = ?', [String(pin).trim()]);
  return employee || null;
}

export async function getAllEmployees() {
  const employees = await all('SELECT id, name, role, created_at FROM employees ORDER BY id ASC');
  return employees || [];
}

export async function addEmployee({ name, pin, role }) {
  if (!name || !pin) throw new Error('Nom et code PIN obligatoires');
  const cleanPin = String(pin).trim();
  if (cleanPin.length < 4) throw new Error('Le code PIN doit comporter au moins 4 chiffres');

  const existing = await get('SELECT id FROM employees WHERE pin = ?', [cleanPin]);
  if (existing) throw new Error('Ce code PIN est déjà attribué à un autre employé');

  const now = new Date().toISOString();
  const validRole = ['admin', 'caissier', 'patissier', 'employee'].includes(role) ? role : 'employee';

  const res = await run(
    'INSERT INTO employees (name, pin, role, created_at) VALUES (?, ?, ?, ?) RETURNING id',
    [name.trim(), cleanPin, validRole, now]
  );

  return { id: res.lastID, name: name.trim(), role: validRole, created_at: now };
}

export async function deleteEmployee(id) {
  const employee = await get('SELECT * FROM employees WHERE id = ?', [id]);
  if (!employee) throw new Error('Employé non trouvé');

  if (employee.role === 'admin') {
    const adminCount = await get("SELECT COUNT(*) as count FROM employees WHERE role = 'admin'");
    if (adminCount && adminCount.count <= 1) {
      throw new Error('Impossible de supprimer le dernier compte administrateur');
    }
  }

  await run('DELETE FROM employees WHERE id = ?', [id]);
  return { success: true, message: 'Employé supprimé avec succès' };
}

// ==========================================
// RÉCOMPENSES & COUPONS DE FIDÉLITÉ (fidelity.md)
// ==========================================

export async function getLoyaltyRewards({ includeInactive = false } = {}) {
  if (includeInactive) {
    return await all('SELECT * FROM loyalty_rewards ORDER BY is_active DESC, points_cost ASC, id DESC');
  }
  return await all('SELECT * FROM loyalty_rewards WHERE is_active = 1 ORDER BY points_cost ASC, id DESC');
}

export async function createLoyaltyReward({ title, description, points_cost, reward_type, discount_fcfa, category, image, is_active = 1 }) {
  if (!title || !points_cost) throw new Error('Nom et nombre de points obligatoires');
  const cleanType = reward_type === 'discount' ? 'discount' : 'product';
  const cleanCost = Math.max(1, Math.round(Number(points_cost) || 0));
  const cleanDiscount = cleanType === 'discount' ? Math.max(0, Math.round(Number(discount_fcfa) || 0)) : 0;
  const now = new Date().toISOString();
  const res = await run(`
    INSERT INTO loyalty_rewards (title, description, points_cost, reward_type, discount_fcfa, category, image, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    RETURNING id
  `, [
    String(title).trim(),
    String(description || '').trim(),
    cleanCost,
    cleanType,
    cleanDiscount,
    category || (cleanType === 'discount' ? 'Réduction' : 'Produit'),
    image || '',
    is_active ? 1 : 0,
    now
  ]);

  return get('SELECT * FROM loyalty_rewards WHERE id = ?', [res.lastID]);
}

export async function updateLoyaltyReward(id, data) {
  const existing = await get('SELECT * FROM loyalty_rewards WHERE id = ?', [id]);
  if (!existing) throw new Error('Récompense introuvable');

  const nextTitle = data.title !== undefined ? String(data.title).trim() : existing.title;
  const nextDesc = data.description !== undefined ? String(data.description).trim() : (existing.description || '');
  const nextCost = data.points_cost !== undefined ? Math.max(1, Math.round(Number(data.points_cost) || 1)) : existing.points_cost;
  const nextType = data.reward_type !== undefined ? (data.reward_type === 'discount' ? 'discount' : 'product') : (existing.reward_type || 'product');
  const nextDiscount = nextType === 'discount'
    ? Math.max(0, Math.round(Number(data.discount_fcfa ?? existing.discount_fcfa) || 0))
    : 0;
  const nextActive = data.is_active !== undefined ? (data.is_active ? 1 : 0) : existing.is_active;

  await run(`
    UPDATE loyalty_rewards
    SET title = ?, description = ?, points_cost = ?, reward_type = ?, discount_fcfa = ?, is_active = ?
    WHERE id = ?
  `, [nextTitle, nextDesc, nextCost, nextType, nextDiscount, nextActive, id]);

  return get('SELECT * FROM loyalty_rewards WHERE id = ?', [id]);
}

export async function deleteLoyaltyReward(id) {
  await run('DELETE FROM loyalty_rewards WHERE id = ?', [id]);
  return { success: true };
}

export async function claimRewardCoupon({ phone, rewardId }) {
  const settings = await getLoyaltySettings();
  if (!settings.enabled) {
    throw new Error('Le programme de fidélité est temporairement désactivé.');
  }

  const cleanPhone = String(phone).replace(/\D/g, '').slice(-8);
  const member = await get('SELECT * FROM loyalty_members WHERE phone = ?', [cleanPhone]);
  if (!member) throw new Error('Membre introuvable. Veuillez vous inscrire au programme.');

  const reward = await get('SELECT * FROM loyalty_rewards WHERE id = ? AND is_active = 1', [rewardId]);
  if (!reward) throw new Error('Récompense introuvable ou désactivée');

  if (member.points < reward.points_cost) {
    throw new Error(`Solde de points insuffisant (${member.points} pts disponibles pour ${reward.points_cost} pts requis)`);
  }

  // Déduire les points
  const newPoints = member.points - reward.points_cost;
  const now = new Date().toISOString();
  await run('UPDATE loyalty_members SET points = ?, updated_at = ? WHERE phone = ?', [newPoints, now, cleanPhone]);

  // Générer un code coupon unique (ex: CPN-74892)
  const code = 'CPN-' + Math.floor(10000 + Math.random() * 90000);

  await run(`
    INSERT INTO loyalty_coupons (code, reward_id, reward_title, phone, points_spent, status, created_at)
    VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?)
  `, [code, reward.id, reward.title, cleanPhone, reward.points_cost, now]);

  // Tracer dans l'historique
  await run(`
    INSERT INTO loyalty_history (phone, order_id, type, points, description, created_at)
    VALUES (?, NULL, 'REDEEM', ?, ?, ?)
  `, [cleanPhone, -reward.points_cost, `Récompense échangée : ${reward.title} (Code: ${code})`, now]);

  return {
    success: true,
    code,
    rewardTitle: reward.title,
    rewardType: reward.reward_type || 'product',
    discountFcfa: Number(reward.discount_fcfa || 0),
    pointsSpent: reward.points_cost,
    remainingPoints: newPoints
  };
}

export async function getAllLoyaltyCoupons() {
  return await all(`
    SELECT c.*, m.name AS member_name
    FROM loyalty_coupons c
    LEFT JOIN loyalty_members m ON m.phone = c.phone
    ORDER BY c.created_at DESC
    LIMIT 100
  `);
}

export async function getMemberCoupons(phone) {
  const cleanPhone = String(phone).replace(/\D/g, '').slice(-8);
  return await all('SELECT * FROM loyalty_coupons WHERE phone = ? ORDER BY created_at DESC', [cleanPhone]);
}

export async function validateCouponCode({ code, staffName }) {
  if (!code) throw new Error('Code coupon manquant');
  const cleanCode = String(code).trim().toUpperCase();

  const coupon = await get('SELECT * FROM loyalty_coupons WHERE UPPER(code) = ?', [cleanCode]);
  if (!coupon) throw new Error('Coupon inexistant');
  if (coupon.status === 'USED') {
    throw new Error(`Coupon déjà utilisé le ${new Date(coupon.used_at).toLocaleString('fr-FR')} (validé par ${coupon.validated_by || 'le personnel'})`);
  }
  if (coupon.status !== 'ACTIVE') {
    throw new Error(`Coupon non valide (Statut : ${coupon.status})`);
  }

  const now = new Date().toISOString();
  await run(`
    UPDATE loyalty_coupons SET status = 'USED', used_at = ?, validated_by = ? WHERE id = ?
  `, [now, staffName || 'Personnel', coupon.id]);

  return {
    success: true,
    message: `Récompense validée avec succès : ${coupon.reward_title} !`,
    coupon: {
      ...coupon,
      status: 'USED',
      used_at: now,
      validated_by: staffName || 'Personnel'
    }
  };
}

export async function recordClientVisit({ phone, name, staffName }) {
  const cleanPhone = String(phone).replace(/\D/g, '').slice(-8);
  if (!cleanPhone || cleanPhone.length < 8) throw new Error('Numéro de téléphone invalide');

  const settings = await getLoyaltySettings();
  const now = new Date().toISOString();
  const pointsToAdd = 5; // Points par visite selon fidelity.md

  let member = await get('SELECT * FROM loyalty_members WHERE phone = ?', [cleanPhone]);
  if (!member) {
    const welcomePts = settings.welcome_bonus_points || 50;
    const totalPts = welcomePts + pointsToAdd;
    await run(`
      INSERT INTO loyalty_members (phone, name, points, tier, total_spent, orders_count, created_at, updated_at)
      VALUES (?, ?, ?, 'BRONZE', 0, 1, ?, ?)
    `, [cleanPhone, name || 'Client Lê Ci', totalPts, now, now]);

    await run(`
      INSERT INTO loyalty_history (phone, order_id, type, points, description, created_at)
      VALUES (?, NULL, 'BONUS', ?, 'Bonus de bienvenue Club Privilège', ?)
    `, [cleanPhone, welcomePts, now]);
  } else {
    await run(`
      UPDATE loyalty_members SET
        points = points + ?,
        orders_count = orders_count + 1,
        updated_at = ?
      WHERE phone = ?
    `, [pointsToAdd, now, cleanPhone]);
  }

  await run(`
    INSERT INTO loyalty_history (phone, order_id, type, points, description, created_at)
    VALUES (?, NULL, 'EARN', ?, ?, ?)
  `, [cleanPhone, pointsToAdd, `Visite enregistrée par ${staffName || 'la caisse'}`, now]);

  return getLoyaltyMember(cleanPhone);
}


// ==========================================
// GESTION DES PRODUITS / PLATS (CRUD GÉRANT)
// ==========================================

function normalizeImageUrl(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  // Convertir les liens de partage Google Drive (/file/d/ID/view) en URL d'image directe
  const driveMatch = clean.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([a-zA-Z0-9_-]+)/i);
  if (driveMatch && driveMatch[1]) {
    return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w1200`;
  }
  return clean;
}

function normalizeProductImages({ image, images, images_json } = {}, fallbackImages = []) {
  let list = [];
  if (Array.isArray(images)) {
    list = images;
  } else if (typeof images_json === 'string' && images_json.trim()) {
    try {
      const parsed = JSON.parse(images_json);
      if (Array.isArray(parsed)) list = parsed;
    } catch {}
  }

  const combined = [...list];
  if (image && String(image).trim()) {
    const main = normalizeImageUrl(image);
    if (main && !combined.map(normalizeImageUrl).includes(main)) {
      combined.unshift(main);
    }
  }

  const cleaned = Array.from(
    new Set(combined.map((item) => normalizeImageUrl(item)).filter(Boolean))
  );

  if (cleaned.length > 0) {
    return cleaned;
  }
  return fallbackImages.length > 0
    ? fallbackImages.map(normalizeImageUrl).filter(Boolean)
    : ['https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=1080'];
}

function formatProduct(row) {
  if (!row) return row;
  const images = normalizeProductImages(row);
  return {
    ...row,
    image: row.image || images[0],
    images,
    images_json: JSON.stringify(images)
  };
}

export async function getAllProducts({ onlyAvailable = false } = {}) {
  let query = 'SELECT * FROM products';
  if (onlyAvailable) {
    query += ' WHERE is_available = 1';
  }
  query += ' ORDER BY id ASC';
  const rows = await all(query);
  return (rows || []).map(formatProduct);
}

export async function getProductById(id) {
  const row = await get('SELECT * FROM products WHERE id = ?', [id]);
  return row ? formatProduct(row) : row;
}

export async function getProductCategories() {
  const rows = await all('SELECT id, name, created_at FROM product_categories ORDER BY id ASC');
  return rows || [];
}

export async function addProductCategory(name) {
  const cleanName = (name || '').trim();
  if (!cleanName) throw new Error('Le nom de la catégorie est obligatoire');
  await run('INSERT INTO product_categories (name) VALUES (?) ON CONFLICT (name) DO NOTHING', [cleanName]);
  return getProductCategories();
}

export async function updateProductCategory(id, name) {
  const cleanName = (name || '').trim();
  if (!cleanName) throw new Error('Le nom de la catégorie est obligatoire');
  const existing = await get('SELECT * FROM product_categories WHERE id = ?', [id]);
  if (!existing) throw new Error('Catégorie introuvable');
  await run('UPDATE product_categories SET name = ? WHERE id = ?', [cleanName, id]);
  if (existing.name !== cleanName) {
    await run('UPDATE products SET category = ? WHERE category = ?', [cleanName, existing.name]);
    await run('UPDATE product_subcategories SET category_name = ? WHERE category_name = ?', [cleanName, existing.name]);
  }
  return getProductCategories();
}

export async function deleteProductCategory(id) {
  await run('DELETE FROM product_categories WHERE id = ?', [id]);
  return getProductCategories();
}

export async function getProductSubcategories(categoryName = null) {
  if (categoryName) {
    const rows = await all(
      "SELECT id, category_name, name, COALESCE(theme, '') as theme, COALESCE(image, '') as image, created_at FROM product_subcategories WHERE category_name = ? ORDER BY id ASC",
      [categoryName.trim()]
    );
    return rows || [];
  }
  const rows = await all("SELECT id, category_name, name, COALESCE(theme, '') as theme, COALESCE(image, '') as image, created_at FROM product_subcategories ORDER BY id ASC");
  return rows || [];
}

export async function addProductSubcategory(categoryName, name, theme = '', image = '') {
  const cleanCat = (categoryName || '').trim();
  const cleanName = (name || '').trim();
  const cleanTheme = (theme || '').trim();
  const cleanImage = (image || '').trim();
  if (!cleanCat || !cleanName) {
    throw new Error('La catégorie parente et le nom de la sous-catégorie sont obligatoires');
  }
  await run(
    'INSERT INTO product_subcategories (category_name, name, theme, image) VALUES (?, ?, ?, ?) ON CONFLICT (category_name, name) DO NOTHING',
    [cleanCat, cleanName, cleanTheme, cleanImage]
  );
  if (cleanTheme || cleanImage) {
    await run(
      "UPDATE product_subcategories SET theme = CASE WHEN ? != '' THEN ? ELSE theme END, image = CASE WHEN ? != '' THEN ? ELSE image END WHERE category_name = ? AND name = ?",
      [cleanTheme, cleanTheme, cleanImage, cleanImage, cleanCat, cleanName]
    );
  }
  return getProductSubcategories();
}

export async function updateProductSubcategory(id, { category_name, name, theme, image } = {}) {
  const existing = await get('SELECT * FROM product_subcategories WHERE id = ?', [id]);
  if (!existing) throw new Error('Sous-catégorie introuvable');
  const nextCat = category_name !== undefined ? String(category_name).trim() : existing.category_name;
  const nextName = name !== undefined ? String(name).trim() : existing.name;
  const nextTheme = theme !== undefined ? String(theme).trim() : (existing.theme || '');
  const nextImage = image !== undefined ? String(image).trim() : (existing.image || '');
  if (!nextCat || !nextName) {
    throw new Error('La catégorie parente et le nom de la sous-catégorie sont obligatoires');
  }
  await run(
    'UPDATE product_subcategories SET category_name = ?, name = ?, theme = ?, image = ? WHERE id = ?',
    [nextCat, nextName, nextTheme, nextImage, id]
  );
  if (existing.name !== nextName || existing.category_name !== nextCat) {
    await run(
      'UPDATE products SET category = ?, subcategory = ? WHERE category = ? AND subcategory = ?',
      [nextCat, nextName, existing.category_name, existing.name]
    );
  }
  return getProductSubcategories();
}

export async function deleteProductSubcategory(id) {
  await run('DELETE FROM product_subcategories WHERE id = ?', [id]);
  return getProductSubcategories();
}

export async function createProduct({ name, category, subcategory = '', price, description, image, images, images_json, is_available = 1, portions_json, stock_quantity = 10, min_pieces = 0, composition_json = '[]' }) {
  if (!name || price === undefined || price === null || Number(price) <= 0) throw new Error('Le nom et un prix positif du plat sont obligatoires');
  const now = new Date().toISOString();
  const numPrice = Math.max(1, Math.round(Number(price)));
  const numStock = Math.max(0, parseInt(stock_quantity, 10) || 10);
  const numMinPieces = Math.max(0, parseInt(min_pieces, 10) || 0);
  const portionsStr = typeof portions_json === 'string' ? portions_json : JSON.stringify(portions_json || []);
  const compositionStr = typeof composition_json === 'string' ? composition_json : JSON.stringify(composition_json || []);
  const cleanCategory = category ? category.trim() : 'Gâteaux';
  const cleanSubcategory = subcategory ? subcategory.trim() : '';
  const finalImages = normalizeProductImages({ image, images, images_json });
  const primaryImage = finalImages[0];
  const imagesStr = JSON.stringify(finalImages);

  try {
    await run('INSERT INTO product_categories (name) VALUES (?) ON CONFLICT (name) DO NOTHING', [cleanCategory]);
    if (cleanSubcategory) {
      await run('INSERT INTO product_subcategories (category_name, name) VALUES (?, ?) ON CONFLICT (category_name, name) DO NOTHING', [cleanCategory, cleanSubcategory]);
    }
  } catch (e) {}

  const res = await run(`
    INSERT INTO products (name, category, subcategory, price, description, image, images_json, is_available, portions_json, stock_quantity, min_pieces, composition_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    RETURNING id
  `, [
    name.trim(),
    cleanCategory,
    cleanSubcategory,
    numPrice,
    description ? description.trim() : '',
    primaryImage,
    imagesStr,
    is_available ? 1 : 0,
    portionsStr,
    numStock,
    numMinPieces,
    compositionStr,
    now,
    now
  ]);

  return getProductById(res.lastID);
}

export async function updateProduct(id, { name, category, subcategory, price, description, image, images, images_json, is_available, portions_json, stock_quantity, min_pieces, composition_json }) {
  const prod = await getProductById(id);
  if (!prod) throw new Error('Plat introuvable');

  const now = new Date().toISOString();
  const numPrice = price !== undefined ? Math.max(1, Math.round(Number(price))) : prod.price;
  const numStock = stock_quantity !== undefined ? Math.max(0, parseInt(stock_quantity, 10) || 10) : (prod.stock_quantity ?? 10);
  const numMinPieces = min_pieces !== undefined ? Math.max(0, parseInt(min_pieces, 10) || 0) : (prod.min_pieces ?? 0);
  const portionsStr = portions_json !== undefined ? (typeof portions_json === 'string' ? portions_json : JSON.stringify(portions_json)) : (prod.portions_json || '[]');
  const compositionStr = composition_json !== undefined ? (typeof composition_json === 'string' ? composition_json : JSON.stringify(composition_json)) : (prod.composition_json || '[]');
  const nextCat = category ? category.trim() : prod.category;
  const nextSub = subcategory !== undefined ? subcategory.trim() : (prod.subcategory || '');
  const hasImagePayload = image !== undefined || images !== undefined || images_json !== undefined;
  const finalImages = hasImagePayload
    ? normalizeProductImages({ image, images, images_json }, prod.images || [])
    : (prod.images || normalizeProductImages(prod));
  const primaryImage = finalImages[0] || prod.image;
  const imagesStr = JSON.stringify(finalImages);

  try {
    if (nextCat && nextSub) {
      await run('INSERT INTO product_subcategories (category_name, name) VALUES (?, ?) ON CONFLICT (category_name, name) DO NOTHING', [nextCat, nextSub]);
    }
  } catch (e) {}

  await run(`
    UPDATE products SET
      name = COALESCE(?, name),
      category = COALESCE(?, category),
      subcategory = ?,
      price = ?,
      description = COALESCE(?, description),
      image = ?,
      images_json = ?,
      is_available = COALESCE(?, is_available),
      portions_json = ?,
      stock_quantity = ?,
      min_pieces = ?,
      composition_json = ?,
      updated_at = ?
    WHERE id = ?
  `, [
    name ? name.trim() : prod.name,
    nextCat,
    nextSub,
    numPrice,
    description !== undefined ? description.trim() : prod.description,
    primaryImage,
    imagesStr,
    is_available !== undefined ? (is_available ? 1 : 0) : prod.is_available,
    portionsStr,
    numStock,
    numMinPieces,
    compositionStr,
    now,
    id
  ]);

  return getProductById(id);
}

export async function deleteProduct(id) {
  const prod = await getProductById(id);
  if (!prod) throw new Error('Plat introuvable');

  await run('DELETE FROM products WHERE id = ?', [id]);
  return { success: true, message: `Plat "${prod.name}" supprimé avec succès` };
}

// ==========================================
// STATISTIQUES DÉTAILLÉES & RAPPORTS GÉRANCE
// ==========================================

export async function getAdminDetailedStats() {
  const orders = await all('SELECT * FROM orders ORDER BY created_at DESC');
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);

  // 7 jours en arrière
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  let totalRevenue = 0;
  let todayRevenue = 0;
  let weekRevenue = 0;
  let paidOrdersCount = 0;
  let pendingOrdersCount = 0;
  let preparingOrdersCount = 0;
  let readyOrdersCount = 0;
  let cancelledOrdersCount = 0;

  // Ventes par jour sur les 7 derniers jours
  const dailySalesMap = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const dateKey = d.toISOString().slice(0, 10);
    dailySalesMap[dateKey] = { date: dateKey, revenue: 0, orders: 0 };
  }

  // Top plats vendus
  const productSalesMap = {};

  for (const o of orders) {
    const amount = Number(o.montant_total) || 0;
    const isPaid = ['EN_PREPARATION', 'PRETE', 'LIVREE', 'PAYEE'].includes(o.statut);
    const orderDateStr = (o.created_at || '').slice(0, 10);
    const orderDate = new Date(o.created_at);

    if (o.statut === 'EN_ATTENTE_DE_PAIEMENT') pendingOrdersCount++;
    else if (o.statut === 'EN_PREPARATION') preparingOrdersCount++;
    else if (o.statut === 'PRETE') readyOrdersCount++;
    else if (o.statut === 'ANNULEE') cancelledOrdersCount++;

    if (isPaid) {
      paidOrdersCount++;
      totalRevenue += amount;

      if (orderDateStr === todayStr) {
        todayRevenue += amount;
      }

      if (orderDate >= sevenDaysAgo) {
        weekRevenue += amount;
      }

      if (dailySalesMap[orderDateStr]) {
        dailySalesMap[orderDateStr].revenue += amount;
        dailySalesMap[orderDateStr].orders += 1;
      }

      // Analyser les articles pour le top des ventes
      try {
        const items = JSON.parse(o.items || '[]');
        if (Array.isArray(items)) {
          for (const item of items) {
            const name = item.name || 'Plat inconnu';
            const qty = Number(item.quantity) || 1;
            const price = Number(item.price) || 0;

            if (!productSalesMap[name]) {
              productSalesMap[name] = {
                name,
                image: item.image || '',
                quantitySold: 0,
                totalRevenue: 0
              };
            }
            productSalesMap[name].quantitySold += qty;
            productSalesMap[name].totalRevenue += (price * qty);
          }
        }
      } catch (e) {}
    }
  }

  const averageOrderValue = paidOrdersCount > 0 ? Math.round(totalRevenue / paidOrdersCount) : 0;

  // Trier les top plats par quantité vendue
  const topProducts = Object.values(productSalesMap)
    .sort((a, b) => b.quantitySold - a.quantitySold)
    .slice(0, 5);

  // Statistiques de fidélité
  const members = await all('SELECT * FROM loyalty_members');
  const totalPoints = members.reduce((sum, m) => sum + (m.points || 0), 0);
  const goldCount = members.filter(m => m.tier === 'GOLD').length;
  const silverCount = members.filter(m => m.tier === 'SILVER').length;
  const bronzeCount = members.filter(m => m.tier === 'BRONZE').length;

  const coupons = await all('SELECT * FROM loyalty_coupons');
  const activeCoupons = coupons.filter(c => c.status === 'ACTIVE').length;
  const usedCoupons = coupons.filter(c => c.status === 'USED').length;

  return {
    kpis: {
      totalRevenue,
      todayRevenue,
      weekRevenue,
      paidOrdersCount,
      pendingOrdersCount,
      preparingOrdersCount,
      readyOrdersCount,
      cancelledOrdersCount,
      totalOrdersCount: orders.length,
      averageOrderValue
    },
    dailySales: Object.values(dailySalesMap),
    topProducts,
    loyaltyStats: {
      totalMembers: members.length,
      totalPoints,
      goldCount,
      silverCount,
      bronzeCount,
      activeCoupons,
      usedCoupons
    }
  };
}



export default {
  getAdminUserByEmail,
  getAdminUserById,
  getAllAdminUsers,
  createAdminUser,
  updateAdminUser,
  updateAdminUserStatus,
  deleteAdminUser,
  updateAdminUserLastLogin,
  updateAdminUserCredentials,
  initDb,
  createOrder,
  updatePendingOrder,
  getOrderById,
  getAllOrders,
  cancelOrder,
  validateOrder,
  finishOrder,
  deliverOrder,
  checkAndExpireOrders,
  reconcilePaymentWebhook,
  logAuditEvent,
  getAuditLogs,
  getAuditStats,
  approveHighValue,
  rejectHighValue,
  getLoyaltySettings,
  updateLoyaltySettings,
  getLoyaltyMember,
  creditLoyaltyOrderStamp,
  registerLoyaltyMember,
  loginLoyaltyMember,
  updateLoyaltyProfile,
  resetLoyaltyMemberPin,
  getCustomerOrders,
  getAllLoyaltyMembers,
  creditOrderPoints,
  redeemPoints,
  adjustMemberPoints,
  verifyStaffPin,
  getAllEmployees,
  addEmployee,
  deleteEmployee,
  getLoyaltyRewards,
  createLoyaltyReward,
  updateLoyaltyReward,
  deleteLoyaltyReward,
  claimRewardCoupon,
  getMemberCoupons,
  getAllLoyaltyCoupons,
  validateCouponCode,
  recordClientVisit,
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getProductCategories,
  addProductCategory,
  updateProductCategory,
  deleteProductCategory,
  getProductSubcategories,
  addProductSubcategory,
  updateProductSubcategory,
  deleteProductSubcategory,
  getAdminDetailedStats,
  getAnnouncementBanner,
  updateAnnouncementBanner,
  getDeliverySettings,
  updateDeliverySettings,
  calculateDeliveryFee,
  updateOrderPaymentInfo,
  normalizeBurkinaPhone,
  hashValue,
  generatePayToken,
  recordUnmatchedPayment,
  checkAndResolveRetroactivePayment,
  ensureOrderPayToken,
  getOrderByPayToken,
  addOrderPayerNumberByToken,
  getOrderPayerNumbers,
  getUnmatchedPayments,
  resolveUnmatchedPayment
};

// ==========================================
// GESTION DES ACCÈS & PERSONNEL (RBAC)
// ==========================================

export async function getAdminUserByEmail(email) {
  if (!email) return null;
  const user = await get('SELECT * FROM admin_users WHERE LOWER(email) = LOWER(?)', [email.trim().toLowerCase()]);
  return user || null;
}

export async function getAdminUserById(id) {
  if (!id) return null;
  const user = await get('SELECT id, name, email, role, status, created_at, updated_at, last_login_at FROM admin_users WHERE id = ?', [id]);
  return user || null;
}

export async function getAllAdminUsers() {
  const users = await all('SELECT id, name, email, role, status, created_at, updated_at, last_login_at FROM admin_users ORDER BY id ASC');
  return users || [];
}

export async function createAdminUser({ name, email, password, role = 'employe' }) {
  if (!name || !email || !password) {
    throw new Error('Nom, adresse email et mot de passe sont obligatoires');
  }
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = name.trim();
  const validRole = ['gerant', 'employe'].includes(role) ? role : 'employe';

  if (password.length < 8) {
    throw new Error('Le mot de passe doit comporter au moins 8 caractères');
  }

  const existing = await get('SELECT id FROM admin_users WHERE LOWER(email) = LOWER(?)', [cleanEmail]);
  if (existing) {
    throw new Error('Un compte utilisateur existe déjà avec cette adresse email');
  }

  const salt = bcrypt.genSaltSync(10);
  const hash = bcrypt.hashSync(password, salt);
  const now = new Date().toISOString();

  const res = await run(
    'INSERT INTO admin_users (name, email, password_hash, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id',
    [cleanName, cleanEmail, hash, validRole, 'active', now, now]
  );

  return {
    id: res.lastID,
    name: cleanName,
    email: cleanEmail,
    role: validRole,
    status: 'active',
    created_at: now
  };
}

export async function updateAdminUserStatus(id, status) {
  if (!['active', 'blocked'].includes(status)) {
    throw new Error('Statut invalide (doit être "active" ou "blocked")');
  }
  const user = await get('SELECT * FROM admin_users WHERE id = ?', [id]);
  if (!user) throw new Error('Utilisateur introuvable');

  // Si on tente de bloquer un gérant, vérifier qu'il reste au moins 1 gérant actif
  if (user.role === 'gerant' && status === 'blocked') {
    const activeGerants = await get("SELECT COUNT(*) as count FROM admin_users WHERE role = 'gerant' AND status = 'active' AND id != ?", [id]);
    if (!activeGerants || activeGerants.count === 0) {
      throw new Error('Impossible de bloquer le dernier compte Gérant actif');
    }
  }

  const now = new Date().toISOString();
  await run('UPDATE admin_users SET status = ?, updated_at = ? WHERE id = ?', [status, now, id]);
  return getAdminUserById(id);
}

export async function deleteAdminUser(id) {
  const user = await get('SELECT * FROM admin_users WHERE id = ?', [id]);
  if (!user) throw new Error('Utilisateur introuvable');

  // Empêcher de supprimer le dernier compte Gérant
  if (user.role === 'gerant') {
    const gerantCount = await get("SELECT COUNT(*) as count FROM admin_users WHERE role = 'gerant'");
    if (gerantCount && gerantCount.count <= 1) {
      throw new Error('Impossible de supprimer le dernier compte Gérant du système');
    }
  }

  await run('DELETE FROM admin_users WHERE id = ?', [id]);
  return { success: true };
}

export async function updateAdminUser(id, { name, email, role, password }) {
  const user = await get('SELECT * FROM admin_users WHERE id = ?', [id]);
  if (!user) throw new Error('Utilisateur introuvable');

  const nextName = name && String(name).trim() ? String(name).trim() : user.name;
  const nextEmail = email && String(email).trim() ? String(email).trim().toLowerCase() : user.email;
  const nextRole = role ? String(role).trim().toLowerCase() : user.role;

  if (!['gerant', 'employe'].includes(nextRole)) {
    throw new Error('Rôle invalide (doit être "gerant" ou "employe")');
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
    throw new Error('Adresse email invalide');
  }

  // Empêcher de rétrograder le dernier compte Gérant actif
  if (user.role === 'gerant' && nextRole !== 'gerant') {
    const activeGerants = await get(
      "SELECT COUNT(*) as count FROM admin_users WHERE role = 'gerant' AND status = 'active' AND id != ?",
      [id]
    );
    if (!activeGerants || Number(activeGerants.count) === 0) {
      throw new Error('Impossible de changer le rôle du dernier compte Gérant actif');
    }
  }

  if (nextEmail !== String(user.email || '').toLowerCase()) {
    const taken = await get('SELECT id FROM admin_users WHERE LOWER(email) = ? AND id != ?', [nextEmail, id]);
    if (taken) {
      throw new Error('Cette adresse email est déjà utilisée par un autre compte');
    }
  }

  let nextHash = user.password_hash;
  if (password !== undefined && String(password).trim() !== '') {
    const cleanPwd = String(password).trim();
    if (cleanPwd.length < 8) {
      throw new Error('Le mot de passe doit contenir au moins 8 caractères');
    }
    nextHash = bcrypt.hashSync(cleanPwd, bcrypt.genSaltSync(10));
  }

  const now = new Date().toISOString();
  await run(
    'UPDATE admin_users SET name = ?, email = ?, role = ?, password_hash = ?, updated_at = ? WHERE id = ?',
    [nextName, nextEmail, nextRole, nextHash, now, id]
  );

  return getAdminUserById(id);
}

export async function updateAdminUserLastLogin(id) {
  const now = new Date().toISOString();
  await run('UPDATE admin_users SET last_login_at = ? WHERE id = ?', [now, id]);
}

export async function updateAdminUserCredentials(id, { currentPassword, name, email, newPassword }) {
  const user = await get('SELECT * FROM admin_users WHERE id = ?', [id]);
  if (!user) throw new Error('Compte administrateur introuvable');

  if (!currentPassword || !bcrypt.compareSync(String(currentPassword), user.password_hash)) {
    throw new Error('Mot de passe actuel incorrect');
  }

  const nextName = name && String(name).trim() ? String(name).trim() : user.name;
  const nextEmail = email && String(email).trim() ? String(email).trim().toLowerCase() : user.email;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
    throw new Error('Adresse email invalide');
  }

  if (nextEmail !== user.email.toLowerCase()) {
    const taken = await get('SELECT id FROM admin_users WHERE LOWER(email) = ? AND id != ?', [nextEmail, id]);
    if (taken) {
      throw new Error('Cette adresse email est déjà utilisée par un autre compte');
    }
  }

  let nextHash = user.password_hash;
  if (newPassword !== undefined && String(newPassword).trim() !== '') {
    const cleanPwd = String(newPassword).trim();
    if (cleanPwd.length < 8) {
      throw new Error('Le nouveau mot de passe doit comporter au moins 8 caractères');
    }
    nextHash = bcrypt.hashSync(cleanPwd, bcrypt.genSaltSync(10));
  }

  const now = new Date().toISOString();
  await run(
    'UPDATE admin_users SET name = ?, email = ?, password_hash = ?, updated_at = ? WHERE id = ?',
    [nextName, nextEmail, nextHash, now, id]
  );

  return getAdminUserById(id);
}

// ==========================================
// BANDEAU DÉFILANT D'ANNONCE & PROMOTIONS
// ==========================================
export async function getAnnouncementBanner() {
  let banner = await get('SELECT * FROM announcement_banner WHERE id = 1');
  if (!banner) {
    await run(`INSERT INTO announcement_banner (id, message, is_permanent, start_date, end_date, text_color, bg_color, is_active)
      VALUES (1, '✦ OFFRE SPÉCIALE : -10% sur votre commande avec le code « DOUCEUR10 » ✦ Inscription fidélité offerte dès aujourd''hui ✦ Livraison soignée à domicile ✦', 1, '', '', '#FFFFFF', '#3B0764', 1)
      ON CONFLICT (id) DO NOTHING`);
    banner = await get('SELECT * FROM announcement_banner WHERE id = 1');
  }
  return banner;
}

export async function updateAnnouncementBanner({ message, is_permanent, start_date, end_date, text_color, bg_color, is_active }) {
  await getAnnouncementBanner(); // assure l'existence
  await run(`
    UPDATE announcement_banner SET
      message = ?,
      is_permanent = ?,
      start_date = ?,
      end_date = ?,
      text_color = ?,
      bg_color = ?,
      is_active = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = 1
  `, [
    message,
    is_permanent ? 1 : 0,
    start_date || '',
    end_date || '',
    text_color || '#FFFFFF',
    bg_color || '#3B0764',
    is_active !== undefined ? (is_active ? 1 : 0) : 1
  ]);
  return getAnnouncementBanner();
}

// ==========================================
// CONFIGURATION DE LA LIVRAISON AU KILOMÈTRE & QUARTIERS
// ==========================================
const DEFAULT_NEIGHBORHOODS = [
  { name: 'Koulouba', fee: 1000 },
  { name: 'Zone du Bois', fee: 1000 },
  { name: 'Dassasgho', fee: 1000 },
  { name: 'Gounghin', fee: 1000 },
  { name: 'Patte d\'Oie', fee: 1200 },
  { name: 'Ouaga 2000', fee: 1500 },
  { name: 'Somgandé', fee: 1500 },
  { name: 'Pissy', fee: 1800 },
  { name: 'Karpala', fee: 2000 },
  { name: 'Tampouy', fee: 2000 },
  { name: 'Kossodo', fee: 2000 },
  { name: 'Saaba', fee: 2500 }
];

export async function getDeliverySettings() {
  let settings = await get('SELECT * FROM delivery_settings WHERE id = 1');
  if (!settings) {
    await run(`INSERT INTO delivery_settings (id, price_per_km, min_fee, free_threshold, origin_lat, origin_lng, origin_address, is_active, neighborhoods)
      VALUES (1, 250, 1000, 50000, 12.3714, -1.5197, 'Atelier Les Douceurs de Lê Ci, Ouagadougou', 1, ?)
      ON CONFLICT (id) DO NOTHING`, [JSON.stringify(DEFAULT_NEIGHBORHOODS)]);
    settings = await get('SELECT * FROM delivery_settings WHERE id = 1');
  }
  let neighborhoods = DEFAULT_NEIGHBORHOODS;
  if (settings?.neighborhoods) {
    try {
      const parsed = JSON.parse(settings.neighborhoods);
      if (Array.isArray(parsed) && parsed.length > 0) {
        neighborhoods = parsed;
      }
    } catch (e) {}
  }
  return {
    id: 1,
    price_per_km: Number(settings?.price_per_km) || 250,
    min_fee: Number(settings?.min_fee) || 1000,
    free_threshold: Number(settings?.free_threshold) || 50000,
    origin_lat: Number(settings?.origin_lat) || 12.3714,
    origin_lng: Number(settings?.origin_lng) || -1.5197,
    origin_address: settings?.origin_address || 'Atelier Les Douceurs de Lê Ci, Ouagadougou',
    is_active: settings?.is_active === 1 || settings?.is_active === true,
    neighborhoods
  };
}

export async function updateDeliverySettings({ price_per_km, min_fee, free_threshold, origin_lat, origin_lng, origin_address, is_active, neighborhoods }) {
  const current = await getDeliverySettings(); // assure l'existence
  const finalNeighborhoods = Array.isArray(neighborhoods) ? neighborhoods : current.neighborhoods;
  await run(`
    UPDATE delivery_settings SET
      price_per_km = ?,
      min_fee = ?,
      free_threshold = ?,
      origin_lat = ?,
      origin_lng = ?,
      origin_address = ?,
      is_active = ?,
      neighborhoods = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = 1
  `, [
    price_per_km !== undefined ? Number(price_per_km) : current.price_per_km,
    min_fee !== undefined ? Number(min_fee) : current.min_fee,
    free_threshold !== undefined ? Number(free_threshold) : current.free_threshold,
    origin_lat !== undefined ? Number(origin_lat) : current.origin_lat,
    origin_lng !== undefined ? Number(origin_lng) : current.origin_lng,
    origin_address || current.origin_address,
    is_active !== undefined ? (is_active ? 1 : 0) : (current.is_active ? 1 : 0),
    JSON.stringify(finalNeighborhoods)
  ]);
  return getDeliverySettings();
}

export async function calculateDeliveryFee({ customerLat, customerLng, totalCartAmount = 0, manualDistanceKm = null }) {
  const settings = await getDeliverySettings();
  let distanceKm = 0;

  if (manualDistanceKm !== null && manualDistanceKm !== undefined && !isNaN(manualDistanceKm) && manualDistanceKm > 0) {
    distanceKm = Math.round(Number(manualDistanceKm) * 10) / 10;
  } else if (customerLat && customerLng) {
    const toRad = (x) => (x * Math.PI) / 180;
    const R = 6371; // Rayon moyen Terre en km
    const dLat = toRad(Number(customerLat) - settings.origin_lat);
    const dLng = toRad(Number(customerLng) - settings.origin_lng);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(settings.origin_lat)) * Math.cos(toRad(Number(customerLat))) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    // Majoration de 1.35x pour tenir compte du trajet réel routier à Ouagadougou
    distanceKm = Math.max(0.5, Math.round((R * c * 1.35) * 10) / 10);
  }

  // Spécification Notion officielle (28/10/26) :
  // De 0 à 3,5 km : 1000 F.
  // Au-delà : proportionnel à la distance (si 3,5 km = 1000 F, alors 7 km = 2000 F).
  // Résultat arrondi à la centaine de francs.
  let calculatedFee = 1000;
  if (distanceKm <= 3.5) {
    calculatedFee = 1000;
  } else {
    calculatedFee = Math.round(((distanceKm / 3.5) * 1000) / 100) * 100;
  }

  // Vérification de gratuité éventuelle si seuil atteint
  const isFree = settings.free_threshold > 0 && totalCartAmount >= settings.free_threshold;
  if (isFree) {
    calculatedFee = 0;
  }

  return {
    success: true,
    distanceKm,
    pricePerKm: Math.round(1000 / 3.5),
    minFee: 1000,
    freeThreshold: settings.free_threshold,
    isFree,
    deliveryFee: calculatedFee,
    originLat: settings.origin_lat,
    originLng: settings.origin_lng,
    originAddress: settings.origin_address
  };
}

// ==========================================
// RATTRAPAGE RÉTROACTIF (FENÊTRE 30 MINUTES)
// Si un paiement non résolu existe déjà dans unmatched_payments
// avec le même numéro expéditeur ET le même montant reçu dans les 30 dernières minutes
// ==========================================
export async function checkAndResolveRetroactivePayment(orderRow, cleanPhone) {
  if (!orderRow || !cleanPhone || orderRow.statut !== 'EN_ATTENTE_DE_PAIEMENT') {
    return { autoValidated: false };
  }

  const thirtyMinAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const unmatched = await get(
    `SELECT * FROM unmatched_payments
     WHERE resolved_order_id IS NULL
       AND amount = ?
       AND sender_phone = ?
       AND received_at >= ?
     ORDER BY received_at DESC
     LIMIT 1`,
    [Number(orderRow.montant_total), cleanPhone, thirtyMinAgo]
  );

  if (!unmatched) {
    return { autoValidated: false };
  }

  const now = new Date().toISOString();
  const finalAmount = Number(orderRow.montant_total);
  const isHighValue = finalAmount > HIGH_VALUE_THRESHOLD;
  const newStatut = isHighValue ? 'EN_VERIFICATION_MANUELLE' : 'EN_PREPARATION';

  await run(
    `UPDATE unmatched_payments SET resolved_order_id = ?, resolved_at = ? WHERE id = ?`,
    [orderRow.id, now, unmatched.id]
  );

  const finalPayerPhone = orderRow.payer_phone || cleanPhone;
  const finalPayerName = orderRow.payer_name || unmatched.sender_name || '';

  await run(
    `UPDATE orders SET statut = ?, paid_at = ?, transaction_ref = ?, payer_phone = ?, payer_name = ? WHERE id = ?`,
    [newStatut, now, unmatched.transaction_ref || null, finalPayerPhone, finalPayerName, orderRow.id]
  );

  await logAuditEvent({
    eventType: isHighValue ? 'HIGH_VALUE_FLAGGED' : 'RETROACTIVE_MATCH_SUCCESS',
    orderId: orderRow.id,
    parsedAmount: finalAmount,
    parsedPhone: cleanPhone,
    parsedTxRef: unmatched.transaction_ref,
    matchedBy: 'retroactive_30min_phone_and_amount',
    result: isHighValue ? 'FLAGGED' : 'SUCCESS',
    details: `Commande ${orderRow.id} validée rétroactivement (paiement de ${finalAmount} FCFA reçu depuis ${cleanPhone} dans les 30 dernières minutes)`
  });

  const updatedOrder = await getOrderById(orderRow.id);
  return {
    autoValidated: true,
    highValue: isHighValue,
    order: updatedOrder,
    matchedPayment: unmatched
  };
}

export async function updateOrderPaymentInfo(id, { payerName, payerPhone, paymentMethod, ipAddress = null }) {
  const row = await get('SELECT * FROM orders WHERE id = ?', [id]);
  if (!row) throw new Error('Commande non trouvée');
  if (row.statut !== 'EN_ATTENTE_DE_PAIEMENT') {
    throw new Error("Cette commande n'est plus en attente de paiement et ne peut plus être modifiée.");
  }

  const cleanPhone = normalizeBurkinaPhone(payerPhone) || (payerPhone ? String(payerPhone).replace(/\D/g, '').slice(-8) : '');
  const cleanNotes = (row.notes || '').replace(/\s*\[Paiement Mobile:[^\]]+\]/g, '');
  const notesSuffix = ` [Paiement Mobile: ${paymentMethod || 'Non spécifié'} | Payeur: ${payerName || 'Non précisé'} (${cleanPhone || payerPhone || ''})]`;
  const updatedNotes = cleanNotes + notesSuffix;

  await run(
    `UPDATE orders SET mode_paiement = ?, payer_name = ?, payer_phone = ?, notes = ? WHERE id = ?`,
    [paymentMethod || row.mode_paiement, payerName || '', cleanPhone || payerPhone || '', updatedNotes, id]
  );

  if (cleanPhone && cleanPhone.length === 8) {
    try {
      await run(
        `INSERT INTO order_payer_numbers (order_id, phone, added_by, added_at, ip_hash) VALUES (?, ?, 'client', ?, ?) ON CONFLICT (order_id, phone) DO NOTHING`,
        [id, cleanPhone, new Date().toISOString(), hashValue(ipAddress)]
      );
    } catch (e) {}

    // Vérification rétroactive sur les 30 dernières minutes
    const refreshedRow = await get('SELECT * FROM orders WHERE id = ?', [id]);
    const retro = await checkAndResolveRetroactivePayment(refreshedRow, cleanPhone);
    if (retro.autoValidated && retro.order) {
      return { ...retro.order, autoValidated: true, highValue: retro.highValue };
    }
  }

  return getOrderById(id);
}

// ==========================================
// POINT 10 (validAuto.md) : PAIEMENT AVEC UN AUTRE NUMÉRO (OtherPaymentView)
// ==========================================

export async function ensureOrderPayToken(orderId) {
  await checkAndExpireOrders();
  const row = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
  if (!row) throw new Error('Commande introuvable');
  if (row.statut !== 'EN_ATTENTE_DE_PAIEMENT') {
    throw new Error('Cette commande n\'est plus en attente de paiement');
  }

  const { payToken, payTokenHash } = generatePayToken();
  const expiresAt = row.expires_at || new Date(Date.now() + 30 * 60 * 1000).toISOString();

  await run(
    `UPDATE orders SET pay_token_hash = ?, pay_token_expires_at = ? WHERE id = ?`,
    [payTokenHash, expiresAt, orderId]
  );

  return {
    payToken,
    expiresAt,
    orderId: row.id
  };
}

export async function getOrderByPayToken(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return null;
  await checkAndExpireOrders();

  const tokenHash = hashValue(rawToken.trim());
  const row = await get('SELECT * FROM orders WHERE pay_token_hash = ?', [tokenHash]);
  if (!row) return null;

  const expiresIso = row.pay_token_expires_at || row.expires_at;
  const remainingSeconds = expiresIso
    ? Math.max(0, Math.floor((new Date(expiresIso).getTime() - Date.now()) / 1000))
    : 0;
  const isExpired = remainingSeconds <= 0 && row.statut === 'EN_ATTENTE_DE_PAIEMENT';

  const countRow = await get(
    'SELECT COUNT(*) as count FROM order_payer_numbers WHERE order_id = ?',
    [row.id]
  );

  // §10.4.2 : Strictement le minimum nécessaire pour payer (Zéro PII : pas de nom, pas de téléphone, pas d'adresse, pas de panier détaillé)
  return {
    reference: row.id,
    codeReference: row.code_reference,
    amount: row.montant_total,
    status: isExpired ? 'EXPIREE' : row.statut,
    expiresAt: expiresIso,
    remainingSeconds,
    shopName: 'Les Douceurs de Lê Ci',
    paymentMethods: ['orange_money'],
    payerNumbersCount: countRow?.count || 0,
    maxPayerNumbers: 4
  };
}

export async function addOrderPayerNumberByToken(rawToken, { phone, ipAddress = null }) {
  if (!rawToken || typeof rawToken !== 'string') {
    throw new Error('Lien invalide ou expiré');
  }

  await checkAndExpireOrders();

  const tokenHash = hashValue(rawToken.trim());
  const row = await get('SELECT * FROM orders WHERE pay_token_hash = ?', [tokenHash]);
  if (!row) {
    throw new Error('Lien invalide ou expiré');
  }

  const expiresIso = row.pay_token_expires_at || row.expires_at;
  const isExpired = expiresIso && new Date(expiresIso).getTime() <= Date.now();
  if (row.statut !== 'EN_ATTENTE_DE_PAIEMENT' || isExpired) {
    throw new Error('Lien invalide ou expiré');
  }

  const cleanPhone = normalizeBurkinaPhone(phone);
  if (!cleanPhone) {
    throw new Error('Numéro invalide : le numéro doit comporter 8 chiffres (avec ou sans +226 ou 00226).');
  }

  const existingPhone = await get(
    'SELECT * FROM order_payer_numbers WHERE order_id = ? AND phone = ?',
    [row.id, cleanPhone]
  );

  let updatedExpiresAt = expiresIso;
  const now = new Date();
  const ipHash = hashValue(ipAddress);

  if (!existingPhone) {
    const countRow = await get(
      'SELECT COUNT(*) as count FROM order_payer_numbers WHERE order_id = ?',
      [row.id]
    );
    const currentCount = countRow?.count || 0;
    if (currentCount >= 4) {
      throw new Error('Plafond atteint : maximum 4 numéros autorisés par commande.');
    }

    await run(
      `INSERT INTO order_payer_numbers (order_id, phone, added_by, added_at, ip_hash)
       VALUES (?, ?, 'other', ?, ?)`,
      [row.id, cleanPhone, now.toISOString(), ipHash]
    );

    if (!row.payer_phone || !String(row.payer_phone).trim()) {
      await run(
        `UPDATE orders SET payer_phone = ?, payer_name = COALESCE(NULLIF(payer_name, ''), 'Autre numéro payeur') WHERE id = ?`,
        [cleanPhone, row.id]
      );
    } else if (normalizeBurkinaPhone(row.payer_phone) !== cleanPhone) {
      const updatedNotes = `${row.notes || ''} [Autre n° payeur: ${cleanPhone}]`;
      await run(`UPDATE orders SET notes = ? WHERE id = ?`, [updatedNotes, row.id]);
    }

    // Prolongation courte unique si moins de 5 minutes restantes (§10.4.1)
    const remainingMs = new Date(expiresIso).getTime() - now.getTime();
    if (remainingMs < 5 * 60 * 1000) {
      updatedExpiresAt = new Date(now.getTime() + 5 * 60 * 1000).toISOString();
      await run(
        `UPDATE orders SET expires_at = ?, pay_token_expires_at = ? WHERE id = ?`,
        [updatedExpiresAt, updatedExpiresAt, row.id]
      );
    }

    await logAuditEvent({
      eventType: 'PAYER_NUMBER_ADDED',
      orderId: row.id,
      ipAddress: ipHash,
      parsedPhone: cleanPhone,
      parsedAmount: row.montant_total,
      result: 'SUCCESS',
      details: `Nouveau numéro payeur autorisé (${cleanPhone}) ajouté via OtherPaymentView (ip_hash: ${ipHash?.slice(0, 12)})`
    });
  }

  // Vérification rétroactive dans unmatched_payments sur les 30 dernières minutes !
  const retro = await checkAndResolveRetroactivePayment(row, cleanPhone);

  const countAfter = await get(
    'SELECT COUNT(*) as count FROM order_payer_numbers WHERE order_id = ?',
    [row.id]
  );

  return {
    success: true,
    phone: cleanPhone,
    reference: row.id,
    codeReference: row.code_reference,
    amount: row.montant_total,
    status: retro.autoValidated && retro.order ? retro.order.statut : row.statut,
    expiresAt: updatedExpiresAt,
    payerNumbersCount: countAfter?.count || 1,
    maxPayerNumbers: 4,
    autoValidated: retro.autoValidated || false,
    highValue: retro.highValue || false,
    order: retro.order || await getOrderById(row.id)
  };
}

export async function getOrderPayerNumbers(orderId) {
  const rows = await all(
    'SELECT id, order_id, phone, added_by, added_at FROM order_payer_numbers WHERE order_id = ? ORDER BY added_at ASC',
    [orderId]
  );
  return rows || [];
}

export async function getUnmatchedPayments() {
  const rows = await all(
    'SELECT * FROM unmatched_payments ORDER BY received_at DESC LIMIT 100'
  );
  return rows || [];
}

export async function resolveUnmatchedPayment(paymentId, orderId) {
  const payment = await get('SELECT * FROM unmatched_payments WHERE id = ?', [paymentId]);
  if (!payment) throw new Error('Paiement orphelin introuvable');
  if (payment.resolved_order_id) {
    throw new Error(`Ce paiement est déjà associé à la commande ${payment.resolved_order_id}`);
  }

  const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
  if (!order) throw new Error('Commande introuvable');

  const now = new Date().toISOString();
  await run(
    'UPDATE unmatched_payments SET resolved_order_id = ?, resolved_at = ? WHERE id = ?',
    [orderId, now, paymentId]
  );

  const finalPayerPhone = order.payer_phone || payment.sender_phone || '';
  const finalPayerName = order.payer_name || payment.sender_name || '';
  let updatedNotes = order.notes || '';
  if (payment.sender_phone) {
    updatedNotes += ` [Associé manuellement au paiement SMS de ${payment.sender_phone}]`;
  }

  await run(
    `UPDATE orders SET statut = 'EN_PREPARATION', paid_at = ?, transaction_ref = ?, payer_phone = ?, payer_name = ?, notes = ? WHERE id = ?`,
    [now, payment.transaction_ref || order.transaction_ref || null, finalPayerPhone, finalPayerName, updatedNotes, orderId]
  );

  await logAuditEvent({
    eventType: 'UNMATCHED_PAYMENT_RESOLVED',
    orderId,
    parsedAmount: payment.amount,
    parsedPhone: payment.sender_phone,
    parsedTxRef: payment.transaction_ref,
    matchedBy: 'manual_cashier_resolution',
    result: 'SUCCESS',
    details: `Paiement orphelin #${paymentId} (${payment.amount} FCFA de ${payment.sender_phone}) associé manuellement à la commande ${orderId}`
  });

  return getOrderById(orderId);
}
