# PLAN.md — Contrat Produit & Technique « Les Douceurs de Lê-Ci »

## 1. Problème & Cible
- **Utilisateurs cibles :** Clients particuliers et événements (anniversaires, mariages, réceptions) au Burkina Faso + équipe interne de la pâtisserie (gérant & employés).
- **Proposition de valeur :** Commander en ligne des douceurs sucrées/salées et gâteaux sur-mesure (galerie de 84 modèles ou photo personnalisée), payer en 1 geste via Orange Money / Moov Money / Wave avec **validation automatique par SMS en temps réel**, et cumuler automatiquement des récompenses de fidélité.
- **Hors périmètre actuel (pour plus tard) :** Application mobile native iOS/Android, suivi GPS livreur en direct, paiement par carte bancaire internationale (Stripe).

## 2. Rôles & Permissions
| Rôle | Accès autorisés | Restrictions clés |
| :--- | :--- | :--- |
| `client` *(public + JWT fidélité)* | Catalogue, panier, commande sur-mesure, suivi de sa propre commande (`/paiement/:id`), espace fidélité (`/fidelite`) | Accès limité à ses propres commandes, points et coupons (identifiés par JWT téléphone) |
| `tiers_payeur` *(lien temporaire `/pay/:token`)* | Consultation anonyme du montant à régler + ajout d'un numéro payeur autorisé | Aucune donnée personnelle ni adresse du destinataire affichée ; lien expirant avec la commande |
| `employe` *(Admin RBAC)* | Tableau de bord commandes, préparation, validation manuelle, gestion catalogue courant | Pas d'accès aux paramètres sensibles, gestion des comptes staff ni suppression destructive |
| `gerant` *(Admin RBAC)* | Accès complet back-office : commandes, produits, fidélité, paiements orphelins, statistiques, gestion des utilisateurs staff | Contrôle de rôle 100 % vérifié côté serveur (`authenticateJwt` + `requireRole`) |

## 3. Parcours critiques du produit
1. **Découverte & Panier :** Accueil rapide (Hero vidéo Cloudinary, code-splitting) → Catalogue (Douceurs salées / sucrées / Bouquets) → Panier avec saisie obligatoire du numéro de contact/WhatsApp + option utilisation de points fidélité.
2. **Gâteau sur-commande (`/sur-commande`) :** Choix catégorie (Anniversaire / Mariage) → sélection d'un modèle dans la **fenêtre modale** (ou upload photo perso) → personnalisation (parts, saveur, message, date/créneau) → ajout au panier.
3. **Paiement Mobile Money & Validation auto (`/paiement/:orderId` & `/pay/:token`) :** Choix opérateur (Orange Money / Moov Money / Wave) → transfert USSD / app / lien proche → SMS reçu par le téléphone marchand → MacroDroid (`Le_Ci.macro`) poste sur `/api/webhooks/orange-money` → réconciliation automatique + mise à jour temps réel Socket.IO.
4. **Fidélité sans friction (`/fidelite` & post-paiement) :** Inscription en **1 seul champ** (Nom d'utilisateur) liée au numéro du panier → crédit automatique des points et du compteur de commandes (priorité `loyalty_phone` → `customer_phone` → `payer_phone`) → ajout optionnel d'un code PIN dans le profil + échange de récompenses/coupons.
5. **Pilotage Back-office (`/admin`) :** Réception temps réel des commandes, suivi des paiements orphelins (`unmatched_payments`), gestion des produits, paramètres fidélité et export CSV des ventes.

## 4. Modèle de données PostgreSQL (`server/db.js`)
- `orders` (`id`, `customer_name`, `customer_phone`, `payer_name`, `payer_phone`, `loyalty_phone`, `items`, `montant_total`, `delivery_fee`, `statut`, `code_reference`, `mode_paiement`, `transaction_ref`, `notes`, `expires_at`, `pay_token_hash`, `created_at`, `paid_at`)
- `products` (`id`, `name`, `category`, `price`, `description`, `image`, `is_available`, ...)
- `loyalty_members` (`phone` PK, `name`, `points`, `tier`, `total_spent`, `orders_count`, `pin_hash`, `default_address`, `created_at`, `updated_at`)
- `loyalty_history` (`id`, `phone`, `order_id`, `type`, `points`, `description`, `created_at`)
- `loyalty_settings` (`id = 1`, `enabled`, `fcfa_per_point`, `point_value_fcfa`, `min_points_to_redeem`, `welcome_bonus_points`, `silver_min_points`, `gold_min_points`, ...)
- `loyalty_rewards` (`id`, `title`, `description`, `points_cost`, `category`, `image`, `is_active`)
- `loyalty_coupons` (`id`, `code` UNIQUE, `reward_id`, `reward_title`, `phone`, `points_spent`, `status`, `used_at`, `validated_by`)
- `admin_users` (`id`, `name`, `email` UNIQUE, `password_hash`, `role`, `status`, `last_login_at`)
- `unmatched_payments` & `audit_logs` (suivi des SMS non rapprochés, anti-doublon transactionnel et journalisation sécurité)

## 5. Contrat d'API principal (`server/index.js`)
| Méthode & Route | Auth / Rôle | Entrée | Sortie / Effet |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | Public | — | État de santé API & horodatage |
| `GET /api/products` | Public | Filtres catégorie | Liste des produits disponibles |
| `POST /api/orders`, `PUT /api/orders/:id` | Public / Client | Panier, contact, livraison | Création/MAJ commande avec montant recalculé serveur + TTL 20 min |
| `GET /api/orders/:id`, `GET /api/orders/:id/status` | Public (ID commande) | `orderId` | Détail commande + statut temps réel |
| `GET /api/pay/:token`, `POST /api/pay/:token/payer-numbers` | Public (token haché) | Numéro payeur BF | Paiement anonyme par un proche + rattrapage SMS 30 min |
| `POST /api/webhooks/orange-money` | `x-webhook-secret` + Rate limit (30/min) | SMS brut (`message`, `sender`) | Parsing OM/Moov/Wave + réconciliation idempotente + crédit fidélité |
| `POST /api/loyalty/register`, `POST /api/loyalty/login` | Public → JWT Client | `phone`, `name`, `pin?`, `orderId?` | Création/connexion compte fidélité + session JWT |
| `GET /api/customer/me`, `PUT /api/customer/profile` | JWT Client | Profil / PIN | Profil client, points, commandes et mise à jour PIN |
| `GET/POST/PUT/DELETE /api/admin/*` | JWT Admin (`gerant`/`employe`) | Payloads back-office | Gestion commandes, produits, fidélité, staff, stats |

## 6. Jalons d'exécution
- [x] **Vague 1 — Socle :** Repo GitHub (`dev` / `main`), `.gitignore`, `.env.example`, `AGENTS.md`, `PLAN.md`, PostgreSQL, Cloudinary, Auth JWT + RBAC.
- [x] **Vague 2 — Build :** Boutique mobile-first, gâteau sur-mesure en modale, paiement Mobile Money + MacroDroid (`Le_Ci.macro`), fidélité 1-champ, optimisations performance (code-splitting).
- [ ] **Vague 3 — Vérification pré-prod :** Test end-to-end SMS réel sur téléphone marchand (OM / Moov / Wave) + audit sécurité complet via **`app-security-audit`**.
- [ ] **Vague 4 — Exploitation prod :** Rotation des secrets (`JWT_SECRET`, `WEBHOOK_SECRET`, mot de passe gérant par défaut) sur Railway, vérifications en-têtes HTTP/HTTPS, sauvegardes PostgreSQL & monitoring uptime.
