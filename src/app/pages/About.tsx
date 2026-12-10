import { useEffect, useRef, useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import { Link } from 'react-router-dom';
import { Heart, Sparkles, ShieldCheck, ArrowRight, Award, Leaf } from 'lucide-react';
import ScrollStack, { ScrollStackItem } from '../components/ScrollStack';
import { REVEAL_VIEWPORT, fadeUp, popIn, stagger } from '../utils/motion';

const CHEF_PHOTO_URL =
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1796871093/484928785_1148958397022142_7635278877671107331_n.webp';

const RAW_EMBLEMATIC_CREATIONS = [
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810804/le-ci/cakes/mariage/190PnKelVBxLjzVE72vwIWdtfqPghwRVr.jpg',
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810798/le-ci/cakes/mariage/1FJPWUTja9Vw3gL0OpYIOfuofoSL1hTo1.jpg',
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795894928/h1.webp',
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795894797/tarte-cover.webp',
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795815511/WhatsApp_Image_2026-10-22_at_10.41.36_2.jpg',
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1796874285/WhatsApp_Image_2026-12-10_at_03.39.50_2.webp',
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1796874286/WhatsApp_Image_2026-12-10_at_03.39.50.webp',
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1796874285/WhatsApp_Image_2026-12-10_at_03.39.49.webp',
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1796874277/WhatsApp_Image_2026-12-10_at_03.39.49_2.webp',
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1796874272/WhatsApp_Image_2026-12-10_at_03.39.45.webp',
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1796874260/IMG_6037.JPG.webp',
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1796874259/WhatsApp_Image_2026-11-17_at_21.07.21.webp',
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1796874260/WhatsApp_Image_2026-11-17_at_21.46.54.jpg',
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1796874248/789680566_1582399300344714_5314139972345834516_n.webp',
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1796874246/736834966_1531198955464749_6319371346031520591_n.webp'
];

// Recadrage portrait 3:4 côté Cloudinary (~45 Ko par image) + miniature floutée instantanée (<1 Ko)
const EMBLEMATIC_CREATIONS = RAW_EMBLEMATIC_CREATIONS.map((url) => ({
  src: url.replace('f_auto,q_auto,c_limit,w_1200', 'f_auto,q_auto:good,c_fill,ar_3:4,g_auto,w_720'),
  lqip: url.replace('f_auto,q_auto,c_limit,w_1200', 'f_auto,q_auto:low,c_fill,ar_3:4,g_auto,w_40,e_blur:600')
}));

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
      'Chaque douceur et chaque pièce montée est confectionnée à la commande pour une fraîcheur absolue.'
  }
];

export function About() {
  const stackSectionRef = useRef<HTMLElement | null>(null);
  const preloadedRef = useRef(false);
  const [loadedMap, setLoadedMap] = useState<Record<number, boolean>>({});

  // Précharger en arrière-plan les 15 créations dès qu'on approche de la section
  useEffect(() => {
    const el = stackSectionRef.current;
    if (!el || preloadedRef.current) return;

    const triggerPreload = () => {
      if (preloadedRef.current) return;
      preloadedRef.current = true;
      EMBLEMATIC_CREATIONS.forEach(({ src }, idx) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          setLoadedMap((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }));
        };
        img.src = src;
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          triggerPreload();
          observer.disconnect();
        }
      },
      { rootMargin: '900px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FDF8F2] text-[#2B1204]">
        {/* ========================================================================= */}
        {/* 1. EN-TÊTE SANS ARRIÈRE-PLAN                                              */}
        {/* ========================================================================= */}
        <section className="py-16 sm:py-24">
          <motion.div
            variants={stagger(0.08, 0.05)}
            initial="hidden"
            animate="visible"
            className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center"
          >
            <motion.span
              variants={fadeUp}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-widest bg-[#2B1204]/5 border border-[#2B1204]/10 text-[#C20A0A] mb-5"
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>Notre Histoire & Vision</span>
            </motion.span>

            <motion.h1
              variants={fadeUp}
              className="font-fredoka text-3xl sm:text-5xl md:text-6xl font-extrabold text-[#2B1204] tracking-tight mb-4"
            >
              Les Douceurs de Lê-Ci
            </motion.h1>

            <motion.p
              variants={fadeUp}
              className="font-antigritas font-light text-2xl sm:text-3xl md:text-4xl text-[#C20A0A] max-w-2xl mx-auto leading-relaxed tracking-wide mb-8"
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
                className="min-h-[44px] px-7 py-3 rounded-full bg-[#2B1204] hover:bg-[#431E09] text-[#FDF8F2] font-bold text-xs sm:text-sm shadow-md transition-transform duration-150 active:scale-[0.97] inline-flex items-center gap-2"
              >
                <span>Gâteaux sur mesure</span>
              </Link>
            </motion.div>
          </motion.div>
        </section>

        {/* ========================================================================= */}
        {/* 2. LE CHEF PÂTISSIER & LES 3 PILIERS                                      */}
        {/* ========================================================================= */}
        <section className="pb-16 sm:pb-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14 sm:space-y-20">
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
                    <p className="font-antigritas font-light text-3xl sm:text-4xl text-[#F8BE40] leading-none mb-2">
                      Chef Pâtissier
                    </p>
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
              </motion.div>
            </motion.div>

            {/* Santé Consciente, Fierté Locale & 100 % Frais à la suite de la section du Chef Pâtissier */}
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
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 3. SIGNATURE DE LA MAISON — CRÉATIONS EMBLÉMATIQUES (SCROLL STACK)        */}
        {/* ========================================================================= */}
        <section
          ref={stackSectionRef}
          className="bg-[#2B1204] text-[#FDF8F2] py-16 sm:py-24 relative overflow-x-clip"
        >
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={REVEAL_VIEWPORT}
              className="text-center mb-12 sm:mb-16"
            >
              <span className="inline-block text-[11px] font-extrabold uppercase tracking-widest text-[#F6C58E] mb-3">
                Signatures de la maison
              </span>
              <h2 className="font-antigritas font-light text-4xl sm:text-6xl text-[#F8BE40] tracking-wide leading-tight">
                Créations emblématiques
              </h2>
            </motion.div>

            {/* Scroll Stack React Bits des 15 créations — scroll natif GPU + LQIP instantané */}
            <div className="max-w-md mx-auto">
              <ScrollStack
                useWindowScroll
                itemDistance={64}
                itemStackDistance={10}
                stackPosition="12%"
                itemScale={0.025}
                baseScale={0.82}
                dimAmount={0.14}
                tiltAmount={0}
                rotationAmount={1.5}
                holdDistance={140}
                smoothScroll={false}
              >
                {EMBLEMATIC_CREATIONS.map(({ src, lqip }, idx) => {
                  const isLoaded = Boolean(loadedMap[idx]);
                  return (
                    <ScrollStackItem
                      key={src}
                      itemClassName="bg-[#1D0C03] p-0 rounded-none aspect-[3/4] max-h-[72vh] mx-auto"
                      style={{
                        backgroundImage: `url(${lqip})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center'
                      }}
                    >
                      <img
                        src={src}
                        alt={`Création emblématique Les Douceurs de Lê-Ci ${idx + 1}`}
                        loading={idx < 4 ? 'eager' : 'lazy'}
                        decoding="async"
                        fetchPriority={idx < 2 ? 'high' : 'auto'}
                        onLoad={() =>
                          setLoadedMap((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }))
                        }
                        className={`w-full h-full object-cover object-center block transition-opacity duration-300 ${
                          isLoaded ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                      <div className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-black/60 backdrop-blur-sm text-[11px] font-bold text-[#F8BE40] tabular-nums z-10">
                        {String(idx + 1).padStart(2, '0')} / {EMBLEMATIC_CREATIONS.length}
                      </div>
                    </ScrollStackItem>
                  );
                })}
              </ScrollStack>
            </div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 4. APPEL À L'ACTION                                                       */}
        {/* ========================================================================= */}
        <section className="py-16 sm:py-24">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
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
