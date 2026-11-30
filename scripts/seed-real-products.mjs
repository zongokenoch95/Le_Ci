import 'dotenv/config';
import { initDb, run, all } from '../server/db.js';

const OFFICIAL_CATEGORIES = [
  'Douceurs salées',
  'Douceurs sucrées',
  'Gâteau anniversaire',
  'Gâteau de mariage'
];

const REAL_PRODUCTS = [
  // 1. Douceurs salées (7 produits)
  {
    name: 'Assortiment salés 35 pièces',
    category: 'Douceurs salées',
    price: 15000,
    description: '(Mini pizza, pastel, mini quiche)',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988216/le-ci/products/clean/dish_01_clean.jpg'
  },
  {
    name: 'Crêpes salées sucrées',
    category: 'Douceurs salées',
    price: 6500,
    description: 'Crêpes salées sucrées',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988252/le-ci/products/clean/dish_02_clean.jpg'
  },
  {
    name: 'Poulets panés et frites',
    category: 'Douceurs salées',
    price: 8500,
    description: 'Poulets panés et frites',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988258/le-ci/products/clean/dish_03_clean.jpg'
  },
  {
    name: 'Mini burger avec cupcake salés',
    category: 'Douceurs salées',
    price: 16500,
    description: 'Mini burger avec cupcake salés',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988262/le-ci/products/clean/dish_04_clean.jpg'
  },
  {
    name: 'Crêpes panés avec poignée de salade et frites',
    category: 'Douceurs salées',
    price: 5000,
    description: 'Crêpes panés avec poignée de salade et frites',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988268/le-ci/products/clean/dish_05_clean.jpg'
  },
  {
    name: 'Assortiment 50 pièces salées',
    category: 'Douceurs salées',
    price: 19000,
    description: '10 mini burger 10 mini pizza , nem, pastel',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988272/le-ci/products/clean/dish_06_clean.jpg'
  },
  {
    name: 'Assortiment salés 35 pizza',
    category: 'Douceurs salées',
    price: 10000,
    description: 'mini pizza, pastel, nem',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988277/le-ci/products/clean/dish_07_clean.jpg'
  },

  // 2. Douceurs sucrées (16 produits)
  {
    name: 'Paquet de 50 Choux à la crème vanille / chocolat',
    category: 'Douceurs sucrées',
    price: 10000,
    description: 'Paquet de 50 Choux à la crème vanille / chocolat',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988280/le-ci/products/clean/dish_08_clean.jpg'
  },
  {
    name: 'Paquet de 8 crêpes sucrées + 1 tiramisu',
    category: 'Douceurs sucrées',
    price: 4000,
    description: 'Paquet de 8 crêpes sucrées + 1 tiramisu',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988287/le-ci/products/clean/dish_09_clean.jpg'
  },
  {
    name: 'Paquet de 24 Choux à la crème vanille / chocolat',
    category: 'Douceurs sucrées',
    price: 5500,
    description: 'Paquet de 24 Choux à la crème vanille / chocolat',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988280/le-ci/products/clean/dish_08_clean.jpg'
  },
  {
    name: 'Cake fruit rouge (Grande taille)',
    category: 'Douceurs sucrées',
    price: 4000,
    description: 'Cake fruit rouge (Grande taille)',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988293/le-ci/products/clean/dish_10_clean.jpg'
  },
  {
    name: 'Cake chocolat (Grande taille)',
    category: 'Douceurs sucrées',
    price: 4000,
    description: 'Cake chocolat (Grande taille)',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988293/le-ci/products/clean/dish_10_clean.jpg'
  },
  {
    name: 'Paquet petit déjeuner',
    category: 'Douceurs sucrées',
    price: 10000,
    description: 'Paquet petit déjeuner',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988296/le-ci/products/clean/dish_11_clean.jpg'
  },
  {
    name: 'Cupcake vanille / fraise',
    category: 'Douceurs sucrées',
    price: 6500,
    description: '10 cupcake',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988301/le-ci/products/clean/dish_12_clean.jpg'
  },
  {
    name: 'Assortiment de 38 mignardises',
    category: 'Douceurs sucrées',
    price: 11000,
    description: 'Assortiment de 38 mignardises',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988306/le-ci/products/clean/dish_13_clean.jpg'
  },
  {
    name: 'Assortiment de 10 cupcakes chocolat et vanille',
    category: 'Douceurs sucrées',
    price: 6500,
    description: 'Assortiment de 10 cupcakes chocolat et vanille',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810725/le-ci/products/sucrees/1LB-SUX-sjmUF6pkiKDq-jys87afDbTvi.jpg'
  },
  {
    name: 'Assortiment de mignardises 33 pièces',
    category: 'Douceurs sucrées',
    price: 10000,
    description: 'Assortiment de mignardises 33 pièces',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988311/le-ci/products/clean/dish_15_clean.jpg'
  },
  {
    name: 'Paquet de 12 crêpes sucrées sans tiramisu',
    category: 'Douceurs sucrées',
    price: 4000,
    description: 'Paquet de 12 crêpes sucrées sans tiramisu',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988287/le-ci/products/clean/dish_09_clean.jpg'
  },
  {
    name: 'Paquet 25 crêpes (nature chocolat et fruits rouges)',
    category: 'Douceurs sucrées',
    price: 7500,
    description: 'Paquet 25 crêpes (nature chocolat et fruits rouges)',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810726/le-ci/products/sucrees/1u3Q7R_hoszGV503aj3k-pbOvwBjVBJ2S.jpg'
  },
  {
    name: 'Paquet de 12 Choux à la crème vanille / chocolat',
    category: 'Douceurs sucrées',
    price: 3500,
    description: 'Paquet de 12 Choux à la crème vanille / chocolat',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988280/le-ci/products/clean/dish_08_clean.jpg'
  },
  {
    name: 'Assortiment de 50 mignardises',
    category: 'Douceurs sucrées',
    price: 15000,
    description: 'Assortiment de 50 mignardises',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810728/le-ci/products/sucrees/1c8lPlmsZpISTFBPeFugBVQWXmZZ0Vl2f.jpg'
  },
  {
    name: 'Cake fruit rouge (Petite taille)',
    category: 'Douceurs sucrées',
    price: 2500,
    description: 'Cake fruit rouge (Petite taille)',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988293/le-ci/products/clean/dish_10_clean.jpg'
  },
  {
    name: 'Assortiment de 14 mignardises avec mousse',
    category: 'Douceurs sucrées',
    price: 5500,
    description: 'Assortiment de 14 mignardises avec mousse',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810729/le-ci/products/sucrees/1I4cht2dCr5VE2q_a1MwiYYd1IP5uKtyr.jpg'
  }
];

async function main() {
  await initDb();

  // 1. Remplacer la table product_categories par les 4 catégories officielles uniquement
  await run('TRUNCATE TABLE product_categories RESTART IDENTITY CASCADE');
  for (const catName of OFFICIAL_CATEGORIES) {
    await run('INSERT INTO product_categories (name) VALUES (?) ON CONFLICT (name) DO NOTHING', [catName]);
  }

  // 2. Nettoyer d'éventuelles anciennes sous-catégories "Autres" ou images locales cassées
  await run("DELETE FROM product_subcategories WHERE category_name = 'Gâteaux' AND LOWER(name) LIKE '%autre%'");

  // 3. Supprimer tous les produits de test et insérer les 23 produits réels
  await run('TRUNCATE TABLE products RESTART IDENTITY CASCADE');
  const now = new Date().toISOString();
  for (const product of REAL_PRODUCTS) {
    await run(
      `INSERT INTO products (name, category, price, description, image, images_json, is_available, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [
        product.name,
        product.category,
        product.price,
        product.description,
        product.image,
        JSON.stringify([product.image]),
        now,
        now
      ]
    );
  }

  const cats = await all('SELECT id, name FROM product_categories ORDER BY id ASC');
  const counts = await all('SELECT category, COUNT(*) as total FROM products GROUP BY category ORDER BY category ASC');

  console.log('\n✅ Catégories en base :', cats.map((c) => `${c.id}:${c.name}`).join(' | '));
  console.log('✅ Produits réels en base :', counts.map((c) => `${c.category}=${c.total}`).join(' | '));
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Échec seed:real :', err.message || err);
  process.exit(1);
});
