import { useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  Heart,
  Sparkles,
  Cake,
  UtensilsCrossed,
  Crown,
  Leaf,
  Tag,
  ShoppingBag,
  Flower2
} from 'lucide-react';
import { ImageWithFallback } from '../components/figma/ImageWithFallback';
import { useCart } from '../context/CartContext';
import { STATIC_MEDIA } from '../constants/media';
import {
  REVEAL_VIEWPORT,
  fadeUp,
  popIn,
  scrollToId,
  stagger
} from '../utils/motion';
import { usePageRevealed } from '../utils/pageReveal';

// Créations phares : Section Signature de la Maison (affichées en 2 colonnes)
const signatureCreations: Array<{
  id: number;
  name: string;
  category: string;
  tag: string;
  tagBg: string;
  price: string;
  numericPrice: number;
  hidePrice?: boolean;
  targetPath?: string;
  image: string;
  description: string;
  isCake: boolean;
}> = [
  {
    id: 0,
    name: 'La saveur Arzanier',
    category: 'Gâteau anniversaire',
    tag: 'Signature Moringa',
    tagBg: 'bg-[#5DBA68] text-white',
    price: '',
    numericPrice: 0,
    hidePrice: true,
    targetPath: '/sur-commande?signature=arzanier',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_800/v1795815511/WhatsApp_Image_2026-10-22_at_10.41.36_2.jpg',
    description: 'Création signature à personnaliser (taille, suppléments et message).',
    isCake: true
  },
  {
    id: 5,
    name: 'Crêpes panés avec poignée de salade et frites',
    category: 'Douceurs salées',
    tag: 'Signature Salée',
    tagBg: 'bg-[#F8BE40] text-[#2B1204]',
    price: '5 000 FCFA',
    numericPrice: 5000,
    hidePrice: false,
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_800/v1795988268/le-ci/products/clean/dish_05_clean.jpg',
    description: 'Crêpes panés avec poignée de salade et frites.',
    isCake: false
  }
];

// 4 Catégories officielles vendues par la maison Lê-Ci (affichées en 2 colonnes)
const productCategories = [
  {
    id: 'salees',
    title: 'Douceurs salées',
    categoryQuery: 'Douceurs salées',
    tag: 'Apéritif & Réceptions',
    accentColor: '#F8BE40',
    description:
      'Assortiments de mini pizzas, mini burgers, nems, pastels, quiches et crêpes salées pour vos événements.',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_800/v1795988272/le-ci/products/clean/dish_06_clean.jpg',
    badge: 'Assortiments salés',
    icon: UtensilsCrossed
  },
  {
    id: 'sucrees',
    title: 'Douceurs sucrées',
    categoryQuery: 'Douceurs sucrées',
    tag: 'Pâtisserie Fine',
    accentColor: '#EE7362',
    description:
      'Mignardises, choux à la crème, cupcakes, crêpes sucrées, tiramisu et cakes gourmands faits maison.',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_800/v1795988306/le-ci/products/clean/dish_13_clean.jpg',
    badge: 'Créations sucrées',
    icon: Sparkles
  },
  {
    id: 'mariage',
    title: 'Gâteau de mariage',
    categoryQuery: 'Mariage',
    tag: 'Pièces Montées & Prestige',
    accentColor: '#C20A0A',
    description:
      'Pièces montées de 2 à 5 étages et gâteaux de réception confectionnés sur-mesure pour sublimer votre mariage.',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_800/v1795811233/le-ci/cakes/mariage/1zLQIA_aCzjcfe2oqnAm3irc1FWkeqTEf.jpg',
    badge: 'Sur commande',
    icon: Crown
  },
  {
    id: 'anniversaire',
    title: 'Gâteau anniversaire',
    categoryQuery: 'Anniversaire',
    tag: 'Créations Personnalisées',
    accentColor: '#5DBA68',
    description:
      'Arzanier au moringa & bissap, Orsia au riz & teedo, Mokas, Forêt noire et créations glacées sur-mesure.',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_800/v1795815511/WhatsApp_Image_2026-10-22_at_10.41.36_2.jpg',
    badge: 'Sur commande',
    icon: Cake
  },
  {
    id: 'accessoires',
    title: 'Accessoires',
    categoryQuery: 'Accessoires',
    tag: 'Bouquets & Cartes',
    accentColor: '#EE7362',
    description:
      'Bouquets de fleurs artisanaux et cartes de vœux manuscrites pour sublimer vos cadeaux et célébrations.',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_800/v1795879246/Bouquet1.png',
    badge: 'Fleurs & Vœux',
    icon: Flower2
  }
];

// -----------------------------------------------------------------------------
// Classes d'interaction partagées (transform / opacity uniquement, GPU-friendly)
// Survol : entrée 400-900ms, sortie 300-500ms ; enfoncement tactile 100ms.
// -----------------------------------------------------------------------------
const focusRing =
  'outline-none focus-visible:ring-2 focus-visible:ring-[#F8BE40] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent';

const pressable =
  'transition-[transform,background-color] duration-300 ease-snappy hover:duration-400 active:scale-[0.97] active:duration-100';

const liftCard =
  'group relative h-full cursor-pointer transition-transform duration-300 ease-snappy hover:-translate-y-1.5 hover:duration-500 active:scale-[0.97] active:duration-100';

const hoverShadowLayer =
  'pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 ease-snappy group-hover:opacity-100 group-hover:duration-500';

const imageZoom =
  'w-full h-full object-cover rounded-none transition-transform duration-500 ease-snappy group-hover:scale-[1.07] group-hover:duration-[900ms]';

export function Home() {
  const pageRevealed = usePageRevealed();
  const [, setAddedProductId] = useState<number | null>(null);

  const { items: cartItems, addToCart } = useCart();
  const navigate = useNavigate();

  const getSignatureCartQuantity = (productId: number) => {
    const found = cartItems.find(
      (c) => String(c.id) === String(productId) || String(c.id) === `prod-${productId}`
    );
    return found ? found.quantity : 0;
  };

  const handleAddSignatureToCart = (item: (typeof signatureCreations)[0], immediate = false) => {
    if (item.targetPath) {
      navigate(item.targetPath);
      return;
    }
    const currentQty = getSignatureCartQuantity(item.id);
    if (!immediate || currentQty === 0) {
      addToCart(
        {
          id: item.id,
          name: item.name,
          price: item.price,
          numericPrice: item.numericPrice,
          image: item.image,
          category: item.category,
          description: item.description,
          catalogModel: item.name,
          isCake: item.isCake
        },
        1
      );
      setAddedProductId(item.id);
      setTimeout(() => setAddedProductId(null), 1500);
    }
    if (immediate) {
      navigate('/panier');
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FDF8F2] text-[#2B1204]">
        {/* ========================================================================= */}
        {/* 1. HERO SECTION                                                           */}
        {/* ========================================================================= */}
        <motion.section
          initial="hidden"
          animate={pageRevealed ? 'visible' : 'hidden'}
          className="relative min-h-[92svh] sm:min-h-screen pt-32 sm:pt-40 pb-20 flex items-center justify-center overflow-hidden"
        >
          {/* Vidéo de couverture Hero (GPU-accélérée, sans transform animé pour une lecture fluide 60fps) */}
          <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
            <video
              src={STATIC_MEDIA.heroVideo}
              poster={STATIC_MEDIA.heroVideoPoster}
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              disablePictureInPicture
              disableRemotePlayback
              aria-hidden="true"
              className="w-full h-full object-cover object-center [transform:translateZ(0)]"
            />
            {/* Très léger voile sombre pour la lisibilité des écritures sans assombrir la vidéo */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/20 to-black/30"
            />
          </div>

          <motion.div
            variants={stagger(0.08, 0.05)}
            className="relative z-10 text-center max-w-4xl px-4 sm:px-6"
          >
            {/* Titre Hero : Bienvenue chez + logo Lê-Ci */}
            <h1 className="flex flex-col items-center justify-center gap-4 sm:gap-6 mb-5">
              <motion.span
                variants={fadeUp}
                className="font-antigritas font-light text-2xl sm:text-3xl md:text-4xl text-[#FDF8F2] tracking-wide leading-tight"
              >
                Bienvenue chez
              </motion.span>

              <motion.img
                variants={popIn}
                src={STATIC_MEDIA.heroLogo}
                alt=""
                aria-hidden="true"
                className="h-40 sm:h-30 md:h-50 w-auto object-contain drop-shadow-[0_4px_22px_rgba(253,248,242,0.65)] select-none"
              />
              <span className="sr-only">Lê-Ci</span>
            </h1>

            {/* Slogan */}
            <motion.p
              variants={fadeUp}
              className="font-antigritas font-light text-lg sm:text-xl md:text-2xl text-[#FDF8F2] mb-8 max-w-2xl mx-auto leading-relaxed tracking-wide"
            >
              La croisée entre la santé consciente, le plaisir gourmand et la fierté locale.
            </motion.p>

            <motion.div variants={fadeUp} className="flex justify-center items-center">
              {/* Bordure dorée circulante (conic-gradient beam GPU-only) + reflet doré */}
              <div className="relative inline-flex p-[2px] rounded-full overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.25),0_10px_28px_rgba(0,0,0,0.35)] ring-1 ring-[#F8BE40]/35 hover:-translate-y-0.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97]">
                <motion.span
                  aria-hidden="true"
                  animate={{ rotate: 360 }}
                  transition={{
                    duration: 2.2,
                    ease: 'linear',
                    repeat: Infinity
                  }}
                  style={{
                    background:
                      'conic-gradient(from 0deg, transparent 0deg, transparent 220deg, #F8BE40 300deg, #FFF5CC 335deg, #F8BE40 360deg)'
                  }}
                  className="pointer-events-none absolute -inset-[120%] rounded-full"
                />
                <button
                  type="button"
                  onClick={() => scrollToId('nos-produits')}
                  className={`group relative z-10 overflow-hidden min-h-[48px] px-10 py-3.5 bg-[#241106]/85 hover:bg-[#2B1204]/75 text-white font-extrabold rounded-full inline-flex items-center justify-center gap-2.5 text-sm cursor-pointer backdrop-blur-md transition-colors duration-200 ${focusRing}`}
                >
                  {/* Reflet doré glissant GPU-only */}
                  <motion.span
                    aria-hidden="true"
                    initial={{ x: '-160%', skewX: -24 }}
                    animate={{ x: '260%', skewX: -24 }}
                    transition={{
                      duration: 0.65,
                      ease: [0.16, 1, 0.3, 1],
                      repeat: Infinity,
                      repeatDelay: 0.2
                    }}
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#F8BE40]/45 to-transparent"
                  />
                  <span className="relative z-10">Commander</span>
                  <ArrowRight
                    size={16}
                    aria-hidden="true"
                    className="relative z-10 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1"
                  />
                </button>
              </div>
            </motion.div>

            {/* Garanties en bas du Hero */}
            <motion.ul
              variants={stagger(0.06)}
              className="mt-14 pt-8 border-t border-white/15 grid grid-cols-3 gap-4 text-white/90 max-w-xl mx-auto"
            >
              {[
                { icon: ShieldCheck, label: 'Produits locaux' },
                { icon: Heart, label: 'Healthy' },
                { icon: Leaf, label: 'Gourmandises' }
              ].map(({ icon: Icon, label }) => (
                <motion.li
                  key={label}
                  variants={fadeUp}
                  className="flex flex-col items-center gap-1.5"
                >
                  <Icon size={22} className="text-[#F8BE40]" aria-hidden="true" />
                  <span className="text-[11px] font-bold tracking-wide">{label}</span>
                </motion.li>
              ))}
            </motion.ul>
          </motion.div>
        </motion.section>

        {/* ========================================================================= */}
        {/* 2. SECTION NOS DOUCEURS (grille : Image + Titre)                          */}
        {/* ========================================================================= */}
        <section id="nos-produits" className="relative overflow-hidden py-20 sm:py-24 scroll-mt-16">
          {/* Image de fond (h1.webp) */}
          <div className="absolute inset-0 z-0 pointer-events-none">
            <img
              src={STATIC_MEDIA.nosDouceursBg}
              alt=""
              aria-hidden="true"
              loading="lazy"
              className="w-full h-full object-cover object-center"
            />
          </div>

          <div className="relative z-10 max-w-7xl lg:max-w-5xl xl:max-w-6xl mx-auto px-4 sm:px-6 lg:px-14 xl:px-20">
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={REVEAL_VIEWPORT}
              className="text-center mb-16"
            >
              <h2 className="font-fredoka text-3xl sm:text-5xl font-extrabold text-[#2B1204] tracking-tight">
                Nos Douceurs
              </h2>
              <p className="font-antigritas font-light text-xl sm:text-2xl text-[#000000] max-w-2xl mx-auto mt-3 leading-relaxed tracking-wide">
                Explorez  toutes  nos  créations  confectionnées  avec  des  ingrédients  frais,  locaux  et
                gourmands  qui  respectent  votre  santé.
              </p>
            </motion.div>

            {/* Grille des 4 Catégories */}
            <motion.ul
              variants={stagger(0.06)}
              initial="hidden"
              whileInView="visible"
              viewport={REVEAL_VIEWPORT}
              className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-7"
            >
              {productCategories.map((cat) => {
                const targetUrl =
                  cat.id === 'mariage'
                    ? '/sur-commande?category=Mariage'
                    : cat.id === 'anniversaire'
                      ? '/sur-commande?category=Anniversaire'
                      : `/catalogue?category=${encodeURIComponent(cat.categoryQuery)}`;
                return (
                  <motion.li key={cat.id} variants={popIn} className="h-full">
                    <div className={liftCard}>
                      {/* Ombre de survol animée en opacité (pas de box-shadow animé) */}
                      <span
                        aria-hidden="true"
                        className={`${hoverShadowLayer} shadow-[0_4px_8px_rgba(43,18,4,0.08),0_18px_36px_-10px_rgba(43,18,4,0.28)]`}
                      />
                      <Link
                        to={targetUrl}
                        className={`relative bg-[#FDF8F2]/90 border border-white/60 rounded-none overflow-hidden shadow-[0_1px_2px_rgba(43,18,4,0.06),0_8px_24px_rgba(43,18,4,0.08)] flex flex-col justify-between h-full ${focusRing}`}
                      >
                        <div className="relative aspect-[4/5] rounded-none overflow-hidden">
                          <ImageWithFallback
                            src={cat.image}
                            alt={cat.title}
                            loading="lazy"
                            decoding="async"
                            className={imageZoom}
                          />
                        </div>

                        <div className="relative min-h-[44px] py-3.5 px-2 text-center flex items-center justify-center">
                          <span
                            aria-hidden="true"
                            className={`${hoverShadowLayer} bg-white/15`}
                          />
                          <h3 className="relative font-fredoka text-xs sm:text-sm font-bold uppercase tracking-[0.1em] text-black group-hover:text-black/80 transition-colors duration-300">
                            {cat.title}
                          </h3>
                        </div>
                      </Link>
                    </div>
                  </motion.li>
                );
              })}
            </motion.ul>

            {/* Lien direct vers les offres promotionnelles sous Nos Douceurs */}
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={REVEAL_VIEWPORT}
              className="mt-10 text-center"
            >
              <a
                href="#promotions-evenements"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToId('promotions-evenements');
                }}
                className={`group inline-flex min-h-[44px] items-center gap-2 px-6 py-2.5 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] border border-[#F8BE40] text-[#2B1204] text-xs sm:text-sm font-extrabold shadow-[0_2px_10px_rgba(43,18,4,0.16)] cursor-pointer ${pressable} ${focusRing}`}
              >
               
                <span>Offres gourmandes.</span>
                <ArrowRight
                  size={14}
                  aria-hidden="true"
                  className="transition-transform duration-300 ease-snappy group-hover:translate-x-1 group-hover:duration-400"
                />
              </a>
            </motion.div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 2.BIS SECTION SIGNATURE DE LA MAISON                                      */}
        {/* ========================================================================= */}
        <section
          id="signature-maison"
          className="bg-[#2B1204] py-16 sm:py-24 text-[#FDF8F2] relative overflow-hidden"
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 relative z-10">
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={REVEAL_VIEWPORT}
              className="text-center mb-12 sm:mb-16"
            >
              <h2 className="font-fredoka text-3xl sm:text-5xl font-extrabold text-[#FDF8F2] tracking-tight">
                Signature de la maison
              </h2>
              <p className="font-antigritas font-light text-xl sm:text-2xl text-[#F8BE40] max-w-2xl mx-auto mt-3 leading-relaxed tracking-wide">
                L’excellence artisanale de nos créations emblématiques, pensées pour éveiller vos sens.
              </p>
            </motion.div>

            {/* Grille des 2 produits phares */}
            <motion.ul
              variants={stagger(0.07)}
              initial="hidden"
              whileInView="visible"
              viewport={REVEAL_VIEWPORT}
              className="grid grid-cols-2 gap-4 sm:gap-7 max-w-2xl mx-auto"
            >
              {signatureCreations.slice(0, 2).map((item) => (
                <motion.li key={item.id} variants={popIn} className="h-full">
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label={
                      item.hidePrice || item.numericPrice <= 0
                        ? `Commander ${item.name}`
                        : `Commander ${item.name} — ${item.numericPrice.toLocaleString('fr-FR')} FCFA`
                    }
                    onClick={() => handleAddSignatureToCart(item, true)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleAddSignatureToCart(item, true);
                      }
                    }}
                    className={`${liftCard} ${focusRing} focus-visible:ring-offset-[#2B1204]`}
                  >
                    <span
                      aria-hidden="true"
                      className={`${hoverShadowLayer} shadow-[0_4px_8px_rgba(0,0,0,0.2),0_20px_40px_-12px_rgba(0,0,0,0.55)]`}
                    />
                    <div className="relative h-full bg-[#3A1B0A]/90 border border-white/[0.14] text-[#FDF8F2] rounded-none overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.2),0_8px_24px_rgba(0,0,0,0.25)] flex flex-col justify-between">
                      <span aria-hidden="true" className={`${hoverShadowLayer} bg-white/5`} />

                      <div>
                        {/* 1. Photo */}
                        <div className="relative aspect-[4/5] rounded-none overflow-hidden">
                          <ImageWithFallback
                            src={item.image}
                            alt={item.name}
                            loading="lazy"
                            decoding="async"
                            className={imageZoom}
                          />
                        </div>

                        {/* 2. Nom */}
                        <h3 className="relative font-fredoka text-center text-xs sm:text-base font-extrabold text-[#FDF8F2] mt-3 mb-1.5 px-2 line-clamp-2 min-h-[2.2rem] sm:min-h-[2.6rem] flex items-center justify-center">
                          {item.name}
                        </h3>

                        {/* 3. Prix (affiché uniquement si défini) */}
                        {!item.hidePrice && item.numericPrice > 0 && (
                          <div className="relative font-adapt text-center text-sm sm:text-base font-black text-[#F8BE40] pb-3 tabular-nums">
                            {item.numericPrice.toLocaleString('fr-FR')} FCFA
                          </div>
                        )}
                      </div>

                      {/* 4. Bouton d'action Commander */}
                      <div className="relative px-3 pt-1 pb-3.5 mt-auto">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAddSignatureToCart(item, true);
                          }}
                          className={`w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] font-extrabold text-xs sm:text-sm shadow-sm cursor-pointer ${pressable} ${focusRing} focus-visible:ring-offset-[#2B1204]`}
                        >
                          <ShoppingBag size={14} aria-hidden="true" />
                          <span>Commander</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.li>
              ))}
            </motion.ul>

            {/* Lien vers le catalogue complet */}
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={REVEAL_VIEWPORT}
              className="mt-12 text-center"
            >
            
            </motion.div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 3. SECTION PROMOTIONS ET ÉVÈNEMENTS                                       */}
        {/* ========================================================================= */}
        <section
          id="promotions-evenements"
          className="bg-gradient-to-b from-[#FDF8F2] via-[#FDF6EC] to-[#FDF8F2] py-16 sm:py-24"
        >
          <motion.div
            variants={stagger(0.08)}
            initial="hidden"
            whileInView="visible"
            viewport={REVEAL_VIEWPORT}
            className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10"
          >
            <motion.div variants={fadeUp} className="text-center mb-12 sm:mb-16">
              <h2 className="font-fredoka text-3xl sm:text-5xl font-extrabold text-[#2B1204] tracking-tight">
                Promotions et Événements
              </h2>
              <p className="font-antigritas font-light text-xl sm:text-2xl text-[#000000] max-w-2xl mx-auto mt-3 leading-relaxed tracking-wide">
                Soyez au courant de nos dernières offres gourmandes.
              </p>
            </motion.div>

            {/* État vide : aucune promotion en cours pour le moment */}
            <motion.div
              variants={popIn}
              className="max-w-xl mx-auto bg-white/85 text-[#2B1204] rounded-none border border-black/[0.06] shadow-[0_1px_2px_rgba(43,18,4,0.05),0_8px_24px_rgba(43,18,4,0.08)] p-8 sm:p-10 text-center"
            >
              <div className="w-12 h-12 rounded-full bg-[#FDF6EC] border border-[#F8BE40]/60 text-[#C20A0A] flex items-center justify-center mx-auto mb-4">
                <Tag size={20} aria-hidden="true" />
              </div>
              <h3 className="font-fredoka text-lg sm:text-xl font-extrabold text-[#2B1204] mb-2">
                Aucune promotion en cours pour le moment
              </h3>
              <p className="font-fredoka text-xs sm:text-sm text-[#2B1204]/75 leading-relaxed mb-6">
                Nos prochaines offres spéciales et événements gourmands seront bientôt annoncés ici.
              </p>
              <Link
                to="/catalogue"
              >
                <span>Découvrir nos douceurs</span>
                <ArrowRight
                  size={14}
                  aria-hidden="true"
                  className="transition-transform duration-300 ease-snappy group-hover:translate-x-1 group-hover:duration-400"
                />
              </Link>
            </motion.div>
          </motion.div>
        </section>
      </div>
    </MotionConfig>
  );
}
