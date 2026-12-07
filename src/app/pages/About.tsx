import { motion, MotionConfig } from 'motion/react';
import { Link } from 'react-router-dom';
import { Heart, Sparkles, ShieldCheck, ArrowRight, Award, ChefHat, Leaf } from 'lucide-react';
import { STATIC_MEDIA } from '../constants/media';
import { EASE_SNAPPY, REVEAL_VIEWPORT, fadeUp, popIn, stagger } from '../utils/motion';

const CHEF_PHOTO_URL =
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1796641481/279297194_3277310522532229_5216742041444930729_n.webp';

const SIGNATURE_SHOWCASE = [
  {
    id: 'arzanier',
    badge: 'Signature Moringa',
    badgeClass: 'bg-[#5DBA68] text-white',
    title: 'La saveur Arzanier',
    subtitle: 'Gâteau anniversaire sur-mesure',
    description:
      'Notre création emblématique mêlant la fraîcheur du moringa et l’élégance d’un biscuit léger peu sucré, personnalisable selon vos envies.',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_800/v1795815511/WhatsApp_Image_2026-10-22_at_10.41.36_2.jpg',
    to: '/sur-commande?signature=arzanier',
    cta: 'Personnaliser l’Arzanier'
  },
  {
    id: 'crepes-panees',
    badge: 'Signature Salée',
    badgeClass: 'bg-[#F8BE40] text-black',
    title: 'Crêpes panées & salade fraîche',
    subtitle: '5 000 FCFA • Préparé à la commande',
    description:
      'Crêpes dorées et croustillantes accompagnées de leur poignée de salade croquante et frites maison, pensées pour vos pauses gourmandes.',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_800/v1795988268/le-ci/products/clean/dish_05_clean.jpg',
    to: '/nos-douceurs?category=Douceurs%20sal%C3%A9es',
    cta: 'Commander en boutique'
  }
];

const PILLARS = [
  {
    icon: Heart,
    accent: 'bg-[#EE7362]/15 text-[#C20A0A]',
    title: 'Santé Consciente',
    description:
      'Des douceurs pensées pour vous régaler sans culpabilité : dosage subtil du sucre, matières premières naturelles et digestes.'
  },
  {
    icon: Award,
    accent: 'bg-[#5DBA68]/15 text-[#2E7D32]',
    title: 'Fierté Locale',
    description:
      'Mise en lumière de notre terroir burkinabè : moringa, bissap, fruits frais de saison et saveurs d’ici sublimés avec art.'
  },
  {
    icon: ShieldCheck,
    accent: 'bg-[#F8BE40]/20 text-[#2B1204]',
    title: '100 % Frais & Fait Main',
    description:
      'Aucune production industrielle. Chaque douceur et chaque pièce montée est confectionnée à la commande pour une fraîcheur absolue.'
  }
];

export function About() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FDF8F2] text-[#2B1204]">
        {/* ========================================================================= */}
        {/* 1. HERO IMMERSIF                                                          */}
        {/* ========================================================================= */}
        <section className="relative overflow-hidden bg-[#2B1204] text-[#FDF8F2] py-20 sm:py-28">
          <motion.div
            initial={{ opacity: 0, scale: 1.06 }}
            animate={{ opacity: 0.34, scale: 1 }}
            transition={{ duration: 0.9, ease: EASE_SNAPPY }}
            className="absolute inset-0 pointer-events-none"
          >
            <img
              src={STATIC_MEDIA.aboutCover}
              alt=""
              aria-hidden="true"
              className="w-full h-full object-cover object-center"
            />
          </motion.div>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#2B1204]/80 via-[#2B1204]/65 to-[#2B1204]"
          />

          <motion.div
            variants={stagger(0.08, 0.05)}
            initial="hidden"
            animate="visible"
            className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center"
          >
            <motion.span
              variants={fadeUp}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-widest bg-white/10 border border-white/15 text-[#F8BE40] mb-5"
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>Notre Histoire & Vision</span>
            </motion.span>

            <motion.h1
              variants={fadeUp}
              className="font-fredoka text-3xl sm:text-5xl md:text-6xl font-extrabold text-[#FDF8F2] tracking-tight mb-4"
            >
              Les Douceurs de Lê-Ci
            </motion.h1>

            <motion.p
              variants={fadeUp}
              className="font-antigritas font-light text-2xl sm:text-3xl md:text-4xl text-[#F8BE40] max-w-2xl mx-auto leading-relaxed tracking-wide mb-8"
            >
              La croisée entre la santé consciente, le plaisir gourmand et la fierté locale.
            </motion.p>

            <motion.div
              variants={fadeUp}
              className="flex flex-wrap items-center justify-center gap-3"
            >
              <Link
                to="/nos-douceurs"
                className="min-h-[44px] px-7 py-3 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-black font-extrabold text-xs sm:text-sm shadow-lg transition-transform duration-150 active:scale-[0.97] inline-flex items-center gap-2"
              >
                <span>Découvrir nos douceurs</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link
                to="/sur-commande"
                className="min-h-[44px] px-7 py-3 rounded-full bg-white/10 hover:bg-white/15 text-[#FDF8F2] border border-white/25 font-bold text-xs sm:text-sm transition-transform duration-150 active:scale-[0.97] inline-flex items-center gap-2"
              >
                <span>Gâteaux sur mesure</span>
              </Link>
            </motion.div>
          </motion.div>
        </section>

        {/* ========================================================================= */}
        {/* 2. LE CHEF PÂTISSIER & L'ARTISANAT                                        */}
        {/* ========================================================================= */}
        <section className="py-16 sm:py-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              variants={stagger(0.1)}
              initial="hidden"
              whileInView="visible"
              viewport={REVEAL_VIEWPORT}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
            >
              {/* Photo du Chef Pâtissier */}
              <motion.div variants={popIn} className="lg:col-span-5">
                <div className="relative aspect-[4/5] rounded-3xl overflow-hidden shadow-[0_20px_50px_rgba(43,18,4,0.16)] border border-black/5 bg-[#2B1204] group">
                  <img
                    src={CHEF_PHOTO_URL}
                    alt="Le Chef Pâtissier de la maison Les Douceurs de Lê-Ci"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover object-top transition-transform duration-700 ease-snappy group-hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#2B1204]/85 via-[#2B1204]/15 to-transparent"
                  />
                  <div className="absolute bottom-5 left-5 right-5 text-[#FDF8F2]">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F8BE40] text-black text-[10px] font-extrabold uppercase tracking-wider mb-2">
                      <ChefHat size={12} aria-hidden="true" />
                      <span>Maître Pâtissier</span>
                    </div>
                    <p className="font-fredoka text-lg font-extrabold leading-snug">
                      L’exigence du goût juste et du fait main
                    </p>
                    <p className="text-xs text-[#F6C58E] mt-0.5">
                      Atelier Les Douceurs de Lê-Ci • Ouagadougou
                    </p>
                  </div>
                </div>
              </motion.div>

              {/* Récit éditorial */}
              <motion.div variants={fadeUp} className="lg:col-span-7 space-y-6">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#C20A0A] mb-2">
                    <Leaf size={13} aria-hidden="true" />
                    <span>Une pâtisserie d’art engagée</span>
                  </span>
                  <h2 className="font-fredoka text-2xl sm:text-4xl font-extrabold text-[#2B1204] tracking-tight">
                    Réinventer la gourmandise avec nos richesses locales
                  </h2>
                  <p className="font-antigritas font-light text-xl sm:text-2xl text-[#431E09] mt-2 leading-relaxed tracking-wide">
                    Chaque création naît d’une passion : unir la haute pâtisserie et les bienfaits de notre terroir.
                  </p>
                </div>

                <div className="space-y-4 text-sm sm:text-base text-[#2B1204]/80 leading-relaxed">
                  <p>
                    Chez <strong>Les Douceurs de Lê-Ci</strong>, nous croyons qu’un grand dessert ou un assortiment salé doit procurer autant d’émotion à la dégustation que de bien-être après.
                  </p>
                  <p>
                    Notre chef pâtissier travaille chaque recette avec précision : moringa, bissap, fruits frais de saison et textures aériennes, en réduisant le sucre raffiné et en bannissant les conservateurs superflus.
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-black/5 shadow-[0_6px_20px_rgba(43,18,4,0.06)] flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#5DBA68]/15 text-[#2E7D32] flex items-center justify-center shrink-0">
                    <Sparkles size={18} aria-hidden="true" />
                  </div>
                  <p className="text-xs sm:text-sm text-[#2B1204]/85 leading-relaxed">
                    <strong>Zéro production industrielle :</strong> vos gâteaux d’anniversaire, pièces montées de mariage et coffrets salés ou sucrés sont préparés à la commande, le jour même.
                  </p>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 3. LES SIGNATURES DE LA MAISON                                            */}
        {/* ========================================================================= */}
        <section className="bg-[#2B1204] text-[#FDF8F2] py-16 sm:py-24 relative overflow-hidden">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={REVEAL_VIEWPORT}
              className="text-center mb-12 sm:mb-16"
            >
              <span className="inline-block text-[11px] font-extrabold uppercase tracking-widest text-[#F8BE40] mb-2">
                Créations emblématiques
              </span>
              <h2 className="font-fredoka text-3xl sm:text-5xl font-extrabold text-[#FDF8F2] tracking-tight">
                Les Signatures de la Maison
              </h2>
              <p className="font-antigritas font-light text-xl sm:text-2xl text-[#F8BE40] max-w-2xl mx-auto mt-3 leading-relaxed tracking-wide">
                Deux créations phares qui incarnent l’âme sucrée et salée de Lê-Ci.
              </p>
            </motion.div>

            <motion.div
              variants={stagger(0.1)}
              initial="hidden"
              whileInView="visible"
              viewport={REVEAL_VIEWPORT}
              className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8"
            >
              {SIGNATURE_SHOWCASE.map((item) => (
                <motion.article
                  key={item.id}
                  variants={popIn}
                  className="group bg-[#3A1B0A]/90 border border-white/10 rounded-3xl overflow-hidden shadow-[0_14px_38px_rgba(0,0,0,0.28)] flex flex-col justify-between transition-transform duration-300 ease-snappy hover:-translate-y-1"
                >
                  <div>
                    <div className="relative aspect-[4/3] overflow-hidden">
                      <img
                        src={item.image}
                        alt={item.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-700 ease-snappy group-hover:scale-[1.06]"
                      />
                      <span
                        className={`absolute top-4 left-4 px-3 py-1 rounded-full text-[11px] font-extrabold shadow-md ${item.badgeClass}`}
                      >
                        {item.badge}
                      </span>
                    </div>

                    <div className="p-6 sm:p-7 space-y-2.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#F6C58E]">
                        {item.subtitle}
                      </p>
                      <h3 className="font-fredoka text-xl sm:text-2xl font-extrabold text-white">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#FDF8F2]/80 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 sm:px-7 pb-6 sm:pb-7">
                    <Link
                      to={item.to}
                      className="min-h-[44px] w-full py-3 px-5 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-black font-extrabold text-xs sm:text-sm shadow-md transition-transform duration-150 active:scale-[0.97] inline-flex items-center justify-center gap-2"
                    >
                      <span>{item.cta}</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </motion.article>
              ))}
            </motion.div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 4. LES 3 PILIERS & APPEL À L'ACTION                                       */}
        {/* ========================================================================= */}
        <section className="py-16 sm:py-24">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            <motion.div
              variants={stagger(0.08)}
              initial="hidden"
              whileInView="visible"
              viewport={REVEAL_VIEWPORT}
              className="grid grid-cols-1 md:grid-cols-3 gap-6"
            >
              {PILLARS.map(({ icon: Icon, accent, title, description }) => (
                <motion.div
                  key={title}
                  variants={popIn}
                  className="bg-white p-7 rounded-3xl border border-black/5 shadow-[0_8px_24px_rgba(43,18,4,0.06)] transition-transform duration-300 ease-snappy hover:-translate-y-1"
                >
                  <div className={`w-12 h-12 rounded-2xl ${accent} flex items-center justify-center mb-5`}>
                    <Icon size={22} aria-hidden="true" />
                  </div>
                  <h3 className="font-fredoka text-lg font-extrabold text-[#2B1204] mb-2">
                    {title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#2B1204]/75 leading-relaxed">
                    {description}
                  </p>
                </motion.div>
              ))}
            </motion.div>

            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={REVEAL_VIEWPORT}
              className="text-center bg-white border border-black/5 p-8 sm:p-12 rounded-3xl shadow-[0_14px_40px_rgba(43,18,4,0.08)]"
            >
              <h2 className="font-fredoka text-2xl sm:text-3xl font-extrabold text-[#2B1204] mb-2">
                Prêt à savourer l’excellence ?
              </h2>
              <p className="font-antigritas font-light text-xl sm:text-2xl text-[#431E09] max-w-xl mx-auto mb-7 leading-relaxed tracking-wide">
                Commandez vos douceurs en ligne et payez simplement par Orange Money, Moov Money ou Wave.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Link
                  to="/nos-douceurs"
                  className="min-h-[44px] px-8 py-3.5 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-black font-extrabold text-xs sm:text-sm shadow-md transition-transform duration-150 active:scale-[0.97] inline-flex items-center gap-2"
                >
                  <span>Découvrir la carte</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <Link
                  to="/sur-commande"
                  className="min-h-[44px] px-8 py-3.5 rounded-full bg-[#2B1204] hover:bg-[#431E09] text-[#FDF8F2] font-bold text-xs sm:text-sm shadow-md transition-transform duration-150 active:scale-[0.97] inline-flex items-center gap-2"
                >
                  <span>Gâteaux sur mesure</span>
                </Link>
              </div>
            </motion.div>
          </div>
        </section>
      </div>
    </MotionConfig>
  );
}
