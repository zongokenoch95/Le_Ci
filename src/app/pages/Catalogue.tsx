import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useSearchParams, useNavigate, useNavigationType } from 'react-router-dom';
import { motion } from 'motion/react';
import { Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { ImageWithFallback } from '../components/figma/ImageWithFallback';
import { useCart } from '../context/CartContext';
import { getProducts, getProductCategories, Product } from '../services/api';

// Les 4 catégories officielles vendues par la maison Lê Ci
const defaultCategories = [
  'Douceurs salées',
  'Douceurs sucrées',
  'Gâteau anniversaire',
  'Gâteau de mariage'
];

const isCakeCategory = (cat?: string) => Boolean(cat && /g[aâ]teau/i.test(cat.trim()));
const isHiddenCatalogueCategory = (cat?: string) =>
  Boolean(
    cat &&
      (/^tous$/i.test(cat.trim()) || /signature/i.test(cat.trim()) || /paquet/i.test(cat.trim()))
  );

const matchesCategory = (product: any, category: string): boolean => {
  if (isCakeCategory(product.category)) return false;
  if (/sal[eé]/i.test(category)) {
    return /sal[eé]/i.test(product.category || '');
  }
  if (/sucr[eé]/i.test(category)) {
    return /sucr[eé]/i.test(product.category || '');
  }
  return product.category === category;
};

// 23 produits réels (7 douceurs salées + 16 douceurs sucrées) hébergés sur Cloudinary
const fallbackProducts = [
  // 1. Douceurs salées
  {
    id: 1,
    name: 'Assortiment salés 35 pièces',
    category: 'Douceurs salées',
    price: '15 000 FCFA',
    numericPrice: 15000,
    description: '(Mini pizza, pastel, mini quiche)',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988216/le-ci/products/clean/dish_01_clean.jpg'
  },
  {
    id: 2,
    name: 'Crêpes salées sucrées',
    category: 'Douceurs salées',
    price: '6 500 FCFA',
    numericPrice: 6500,
    description: 'Crêpes salées sucrées',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988252/le-ci/products/clean/dish_02_clean.jpg'
  },
  {
    id: 3,
    name: 'Poulets panés et frites',
    category: 'Douceurs salées',
    price: '8 500 FCFA',
    numericPrice: 8500,
    description: 'Poulets panés et frites',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988258/le-ci/products/clean/dish_03_clean.jpg'
  },
  {
    id: 4,
    name: 'Mini burger avec cupcake salés',
    category: 'Douceurs salées',
    price: '16 500 FCFA',
    numericPrice: 16500,
    description: 'Mini burger avec cupcake salés',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988262/le-ci/products/clean/dish_04_clean.jpg'
  },
  {
    id: 5,
    name: 'Crêpes panés avec poignée de salade et frites',
    category: 'Douceurs salées',
    price: '5 000 FCFA',
    numericPrice: 5000,
    description: 'Crêpes panés avec poignée de salade et frites',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988268/le-ci/products/clean/dish_05_clean.jpg'
  },
  {
    id: 6,
    name: 'Assortiment 50 pièces salées',
    category: 'Douceurs salées',
    price: '19 000 FCFA',
    numericPrice: 19000,
    description: '10 mini burger 10 mini pizza , nem, pastel',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988272/le-ci/products/clean/dish_06_clean.jpg'
  },
  {
    id: 7,
    name: 'Assortiment salés 35 pizza',
    category: 'Douceurs salées',
    price: '10 000 FCFA',
    numericPrice: 10000,
    description: 'mini pizza, pastel, nem',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988277/le-ci/products/clean/dish_07_clean.jpg'
  },

  // 2. Douceurs sucrées
  {
    id: 8,
    name: 'Paquet de 50 Choux à la crème vanille / chocolat',
    category: 'Douceurs sucrées',
    price: '10 000 FCFA',
    numericPrice: 10000,
    description: 'Paquet de 50 Choux à la crème vanille / chocolat',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988280/le-ci/products/clean/dish_08_clean.jpg'
  },
  {
    id: 9,
    name: 'Paquet de 8 crêpes sucrées + 1 tiramisu',
    category: 'Douceurs sucrées',
    price: '4 000 FCFA',
    numericPrice: 4000,
    description: 'Paquet de 8 crêpes sucrées + 1 tiramisu',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988287/le-ci/products/clean/dish_09_clean.jpg'
  },
  {
    id: 10,
    name: 'Paquet de 24 Choux à la crème vanille / chocolat',
    category: 'Douceurs sucrées',
    price: '5 500 FCFA',
    numericPrice: 5500,
    description: 'Paquet de 24 Choux à la crème vanille / chocolat',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988280/le-ci/products/clean/dish_08_clean.jpg'
  },
  {
    id: 11,
    name: 'Cake fruit rouge (Grande taille)',
    category: 'Douceurs sucrées',
    price: '4 000 FCFA',
    numericPrice: 4000,
    description: 'Cake fruit rouge (Grande taille)',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988293/le-ci/products/clean/dish_10_clean.jpg'
  },
  {
    id: 12,
    name: 'Cake chocolat (Grande taille)',
    category: 'Douceurs sucrées',
    price: '4 000 FCFA',
    numericPrice: 4000,
    description: 'Cake chocolat (Grande taille)',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988293/le-ci/products/clean/dish_10_clean.jpg'
  },
  {
    id: 13,
    name: 'Paquet petit déjeuner',
    category: 'Douceurs sucrées',
    price: '10 000 FCFA',
    numericPrice: 10000,
    description: 'Paquet petit déjeuner',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988296/le-ci/products/clean/dish_11_clean.jpg'
  },
  {
    id: 14,
    name: 'Cupcake vanille / fraise',
    category: 'Douceurs sucrées',
    price: '6 500 FCFA',
    numericPrice: 6500,
    description: '10 cupcake',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988301/le-ci/products/clean/dish_12_clean.jpg'
  },
  {
    id: 15,
    name: 'Assortiment de 38 mignardises',
    category: 'Douceurs sucrées',
    price: '11 000 FCFA',
    numericPrice: 11000,
    description: 'Assortiment de 38 mignardises',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988306/le-ci/products/clean/dish_13_clean.jpg'
  },
  {
    id: 16,
    name: 'Assortiment de 10 cupcakes chocolat et vanille',
    category: 'Douceurs sucrées',
    price: '6 500 FCFA',
    numericPrice: 6500,
    description: 'Assortiment de 10 cupcakes chocolat et vanille',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810725/le-ci/products/sucrees/1LB-SUX-sjmUF6pkiKDq-jys87afDbTvi.jpg'
  },
  {
    id: 17,
    name: 'Assortiment de mignardises 33 pièces',
    category: 'Douceurs sucrées',
    price: '10 000 FCFA',
    numericPrice: 10000,
    description: 'Assortiment de mignardises 33 pièces',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988311/le-ci/products/clean/dish_15_clean.jpg'
  },
  {
    id: 18,
    name: 'Paquet de 12 crêpes sucrées sans tiramisu',
    category: 'Douceurs sucrées',
    price: '4 000 FCFA',
    numericPrice: 4000,
    description: 'Paquet de 12 crêpes sucrées sans tiramisu',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988287/le-ci/products/clean/dish_09_clean.jpg'
  },
  {
    id: 19,
    name: 'Paquet 25 crêpes (nature chocolat et fruits rouges)',
    category: 'Douceurs sucrées',
    price: '7 500 FCFA',
    numericPrice: 7500,
    description: 'Paquet 25 crêpes (nature chocolat et fruits rouges)',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810726/le-ci/products/sucrees/1u3Q7R_hoszGV503aj3k-pbOvwBjVBJ2S.jpg'
  },
  {
    id: 20,
    name: 'Paquet de 12 Choux à la crème vanille / chocolat',
    category: 'Douceurs sucrées',
    price: '3 500 FCFA',
    numericPrice: 3500,
    description: 'Paquet de 12 Choux à la crème vanille / chocolat',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988280/le-ci/products/clean/dish_08_clean.jpg'
  },
  {
    id: 21,
    name: 'Assortiment de 50 mignardises',
    category: 'Douceurs sucrées',
    price: '15 000 FCFA',
    numericPrice: 15000,
    description: 'Assortiment de 50 mignardises',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810728/le-ci/products/sucrees/1c8lPlmsZpISTFBPeFugBVQWXmZZ0Vl2f.jpg'
  },
  {
    id: 22,
    name: 'Cake fruit rouge (Petite taille)',
    category: 'Douceurs sucrées',
    price: '2 500 FCFA',
    numericPrice: 2500,
    description: 'Cake fruit rouge (Petite taille)',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795988293/le-ci/products/clean/dish_10_clean.jpg'
  },
  {
    id: 23,
    name: 'Assortiment de 14 mignardises avec mousse',
    category: 'Douceurs sucrées',
    price: '5 500 FCFA',
    numericPrice: 5500,
    description: 'Assortiment de 14 mignardises avec mousse',
    image:
      'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795810729/le-ci/products/sucrees/1I4cht2dCr5VE2q_a1MwiYYd1IP5uKtyr.jpg'
  }
];

export function Catalogue() {
  const [productsList, setProductsList] = useState<any[]>(fallbackProducts);
  const [categories, setCategories] = useState<string[]>(defaultCategories);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState(defaultCategories[0]);
  const [activeImageByProduct, setActiveImageByProduct] = useState<Record<string | number, number>>({});
  const [selectedCakePortions] = useState<{ [id: number]: { label: string; price: number } }>({});
  const [selectedPaquetPieces] = useState<{ [id: number]: number }>({});
  const [searchParams] = useSearchParams();
  const categoryParam = searchParams.get('category');

  const navigate = useNavigate();
  const navigationType = useNavigationType();

  const categoryBarRef = useRef<HTMLDivElement | null>(null);
  const categoryBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const isProgrammaticScrollRef = useRef(false);
  const programmaticScrollTimerRef = useRef<number | null>(null);
  const hasHandledInitialParamRef = useRef(false);

  const { items: cartItems, addToCart } = useCart();

  useEffect(() => {
    async function loadCatalogue() {
      try {
        const [data, dbCats] = await Promise.all([
          getProducts({ available: true }),
          getProductCategories().catch(() => [])
        ]);
        if (Array.isArray(dbCats) && dbCats.length > 0) {
          const merged = [...defaultCategories];
          for (const c of dbCats) {
            if (
              c.name &&
              !isCakeCategory(c.name) &&
              !isHiddenCatalogueCategory(c.name) &&
              !merged.includes(c.name) &&
              !(/sal[eé]/i.test(c.name) && merged.some((m) => /sal[eé]/i.test(m))) &&
              !(/sucr[eé]/i.test(c.name) && merged.some((m) => /sucr[eé]/i.test(m)))
            ) {
              merged.push(c.name);
            }
          }
          setCategories(merged);
        }
        if (Array.isArray(data) && data.length > 0) {
          const formatted = data
            .filter((p: Product) => !isCakeCategory(p.category))
            .map((p: Product) => {
              let portions: any[] = [];
              if (p.portions && Array.isArray(p.portions)) {
                portions = p.portions;
              } else if (p.portions_json) {
                try { portions = JSON.parse(p.portions_json); } catch (e) { }
              }
              let composition: { name: string; count: number }[] = [];
              if (p.composition && Array.isArray(p.composition)) {
                composition = p.composition;
              } else if (p.composition_json) {
                try { composition = JSON.parse(p.composition_json); } catch (e) { }
              }
              const isPaquetCat = Boolean(p.category && /paquet/i.test(p.category));
              const minPieces = p.min_pieces && p.min_pieces > 0 ? p.min_pieces : (isPaquetCat ? 20 : 0);
              const parsedImages =
                Array.isArray(p.images) && p.images.length > 0
                  ? p.images
                  : p.image
                    ? [p.image]
                    : ['https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894778/logo.webp'];
              return {
                id: p.id,
                name: p.name,
                category: p.category || 'Douceurs sucrées',
                price: `${p.price.toLocaleString('fr-FR')} FCFA`,
                numericPrice: p.price,
                image: parsedImages[0],
                images: parsedImages,
                description: p.description || "",
                min_pieces: minPieces,
                composition,
                portions
              };
            });
          setProductsList(formatted);
        }
      } catch (err) {
        console.warn('Utilisation du catalogue local', err);
      } finally {
        setLoading(false);
      }
    }
    loadCatalogue();
  }, []);

  // Regrouper tous les produits par catégorie dans l'ordre d'affichage continu
  const sectionGroups = useMemo(() => {
    const orderedCategories = categories.filter(
      (c) => !isHiddenCatalogueCategory(c) && !isCakeCategory(c)
    );
    for (const product of productsList) {
      if (!product.category || isCakeCategory(product.category) || isHiddenCatalogueCategory(product.category)) continue;
      const normalized =
        /sal[eé]/i.test(product.category) ? 'Douceurs salées' : product.category;
      if (!orderedCategories.includes(normalized)) {
        orderedCategories.push(normalized);
      }
    }
    return orderedCategories
      .map((category) => ({
        category,
        products: productsList
          .filter((product) => matchesCategory(product, category))
          .slice()
          .sort((a, b) => a.numericPrice - b.numericPrice || a.name.localeCompare(b.name, 'fr'))
      }))
      .filter((group) => group.products.length > 0);
  }, [categories, productsList]);

  const scrollToCategory = useCallback(
    (category: string, smooth = true) => {
      if (isCakeCategory(category)) {
        if (/mariage/i.test(category)) {
          navigate('/sur-commande?category=Mariage');
        } else if (/anniv/i.test(category)) {
          navigate('/sur-commande?category=Anniversaire');
        } else {
          navigate('/sur-commande');
        }
        return;
      }

      setSelectedCategory(category);
      isProgrammaticScrollRef.current = true;
      if (programmaticScrollTimerRef.current) {
        window.clearTimeout(programmaticScrollTimerRef.current);
      }
      programmaticScrollTimerRef.current = window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 750);

      const sectionEl = sectionRefs.current[category];
      if (sectionEl) {
        const headerAndBarOffset = window.innerWidth >= 640 ? 172 : 152;
        const targetTop =
          sectionEl.getBoundingClientRect().top + window.scrollY - headerAndBarOffset;
        window.scrollTo({
          top: Math.max(0, targetTop),
          behavior: smooth ? 'smooth' : 'auto'
        });
      }
    },
    [navigate]
  );

  // Gestion du paramètre ?category=... à l'arrivée sur la page
  useEffect(() => {
    hasHandledInitialParamRef.current = false;
  }, [categoryParam]);

  useEffect(() => {
    if (!categoryParam) return;
    if (navigationType !== 'POP' && (categoryParam.includes('Gât') || categoryParam.includes('Gateau') || /mariage|anniversaire/i.test(categoryParam))) {
      if (/mariage/i.test(categoryParam)) {
        navigate('/sur-commande?category=Mariage', { replace: true });
      } else if (/anniv/i.test(categoryParam)) {
        navigate('/sur-commande?category=Anniversaire', { replace: true });
      } else {
        navigate('/sur-commande', { replace: true });
      }
      return;
    }
    if (loading || hasHandledInitialParamRef.current || sectionGroups.length === 0) return;

    let targetCategory = '';
    if (/sal[eé]/i.test(categoryParam)) {
      targetCategory = 'Douceurs salées';
    } else if (/sucr[eé]/i.test(categoryParam)) {
      targetCategory = 'Douceurs sucrées';
    }

    hasHandledInitialParamRef.current = true;
    if (navigationType === 'POP') {
      if (targetCategory) {
        setSelectedCategory(targetCategory);
      }
      return;
    }
    if (targetCategory) {
      requestAnimationFrame(() => scrollToCategory(targetCategory, true));
    }
  }, [categoryParam, loading, navigate, navigationType, sectionGroups.length, scrollToCategory]);

  // Synchroniser automatiquement la barre de catégories lorsque le client fait défiler les produits
  useEffect(() => {
    if (loading || sectionGroups.length === 0) return;

    let rafId = 0;
    const updateActiveFromScroll = () => {
      if (isProgrammaticScrollRef.current) return;

      const scrollBottom = window.innerHeight + window.scrollY;
      const docHeight = document.documentElement.scrollHeight;
      if (scrollBottom >= docHeight - 24) {
        setSelectedCategory(sectionGroups[sectionGroups.length - 1].category);
        return;
      }

      if (window.scrollY < 70) {
        setSelectedCategory(sectionGroups[0].category);
        return;
      }

      const triggerY = window.innerWidth >= 640 ? 195 : 175;
      let currentActive = sectionGroups[0].category;
      for (const group of sectionGroups) {
        const el = sectionRefs.current[group.category];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= triggerY) {
          currentActive = group.category;
        } else {
          break;
        }
      }
      setSelectedCategory(currentActive);
    };

    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        updateActiveFromScroll();
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [loading, sectionGroups]);

  // Défilement horizontal automatique de la barre de catégories pour centrer la catégorie active
  useEffect(() => {
    const bar = categoryBarRef.current;
    const btn = categoryBtnRefs.current[selectedCategory];
    if (!bar || !btn) return;
    if (bar.scrollWidth <= bar.clientWidth) return;

    const targetLeft = btn.offsetLeft - bar.clientWidth / 2 + btn.offsetWidth / 2;
    const maxScrollLeft = bar.scrollWidth - bar.clientWidth;
    bar.scrollTo({
      left: Math.max(0, Math.min(targetLeft, maxScrollLeft)),
      behavior: 'smooth'
    });
  }, [selectedCategory]);

  useEffect(() => {
    return () => {
      if (programmaticScrollTimerRef.current) {
        window.clearTimeout(programmaticScrollTimerRef.current);
      }
    };
  }, []);

  const handleAddToCart = (product: any, goImmediate = false) => {
    const isCakeProduct = product.category === 'Gâteaux' || product.category?.includes('Gât');
    const isPaquetProduct = Boolean(product.category && /paquet/i.test(product.category));
    const minPieces = product.min_pieces && product.min_pieces > 0 ? product.min_pieces : 20;
    const chosenPieces = isPaquetProduct ? Math.max(minPieces, selectedPaquetPieces[product.id] || minPieces) : 0;

    const chosenPortion = selectedCakePortions[product.id];
    const defaultPortionLabel = product.portions?.[0]?.label || '6 parts';
    const portionLabel = isCakeProduct ? (chosenPortion?.label || defaultPortionLabel) : undefined;

    let finalName = product.name;
    let finalNumericPrice = product.numericPrice;

    if (isPaquetProduct) {
      finalName = `${product.name} (${chosenPieces} pièces)`;
      finalNumericPrice = Math.round((product.numericPrice / minPieces) * chosenPieces);
    } else if (chosenPortion) {
      finalName = `${product.name} (${chosenPortion.label})`;
      finalNumericPrice = chosenPortion.price;
    }

    const finalPrice = `${finalNumericPrice.toLocaleString('fr-FR')} FCFA`;

    addToCart({
      id: isPaquetProduct ? `${product.id}-pcs-${chosenPieces}` : product.id,
      name: finalName,
      price: finalPrice,
      numericPrice: finalNumericPrice,
      image: product.image,
      category: product.category,
      portion: portionLabel,
      catalogModel: product.name,
      isCake: isCakeProduct,
      description: product.description,
      composition: product.composition
    }, 1);
    if (goImmediate) {
      navigate('/panier');
    }
  };

  return (
    <div className="min-h-screen py-12 bg-gradient-to-b from-[#FDF8F2] via-[#F7E8D4] to-[#FDF8F2] text-[#2B1204]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10">
        {/* En-tête */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-10"
        >
          <h1 className="text-4xl sm:text-5xl font-black text-[#2B1204] mt-2 mb-4">Nos Douceurs</h1>
          <p className="font-barcelony text-2xl sm:text-3xl text-[#C20A0A] max-w-2xl mx-auto mb-2">
            La croisée entre la santé consciente, le plaisir gourmand et la fierté locale.
          </p>
        </motion.div>

        {/* Barre de Catégories sticky — se synchronise et défile automatiquement selon les produits visibles */}
        <div className="sticky top-20 sm:top-24 z-30 -mx-4 sm:-mx-6 lg:-mx-10 px-4 sm:px-6 lg:px-10 py-3 mb-10 bg-[#FDF8F2]/80 backdrop-blur-md border-b border-[#F6C58E]/35">
          <div
            ref={categoryBarRef}
            className="flex flex-nowrap items-center justify-start md:justify-center gap-2.5 sm:gap-3 overflow-x-auto py-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {categories.map((category) => (
              <button
                key={category}
                ref={(el) => {
                  categoryBtnRefs.current[category] = el;
                }}
                onClick={() => scrollToCategory(category, true)}
                className={`shrink-0 whitespace-nowrap px-5 sm:px-6 py-2.5 rounded-none text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${selectedCategory === category
                    ? 'bg-[#2B1204] text-[#F8BE40] border border-[#2B1204] shadow-[0_6px_18px_rgba(43,18,4,0.22)]'
                    : 'bg-white/45 hover:bg-white/70 backdrop-blur-md border border-white/70 text-[#2B1204] shadow-[0_3px_12px_rgba(43,18,4,0.08)] hover:shadow-[0_6px_16px_rgba(43,18,4,0.14)]'
                  }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {/* Sections continues par catégorie : chaque catégorie s'enchaîne automatiquement au défilement */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-[#2B1204]/60 gap-3">
            <Loader2 className="animate-spin text-[#2B1204]" size={36} />
            <span className="text-sm font-medium">Chargement de nos douceurs artisanales...</span>
          </div>
        ) : (
          <div className="space-y-14">
            {sectionGroups.map((group) => (
              <section
                key={group.category}
                ref={(el) => {
                  sectionRefs.current[group.category] = el;
                }}
                className="scroll-mt-40 sm:scroll-mt-44"
              >
                <div className="flex items-center gap-4 mb-6">
                  <h2 className="font-fredoka text-xl sm:text-2xl font-extrabold text-[#2B1204] shrink-0">
                    {group.category}
                  </h2>
                  <div className="h-0.5 flex-1 bg-gradient-to-r from-[#F8BE40]/70 to-transparent rounded-full" />
                  <span className="text-xs font-bold text-[#2B1204]/60 shrink-0">
                    {group.products.length} {group.products.length > 1 ? 'douceurs' : 'douceur'}
                  </span>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-7">
                  {group.products.map((product) => {
                    const isPaquetProduct = Boolean(product.category && /paquet/i.test(product.category));
                    const minPcs = product.min_pieces && product.min_pieces > 0 ? product.min_pieces : 20;
                    const currentPcs = Math.max(minPcs, selectedPaquetPieces[product.id] || minPcs);
                    const cartItemId = isPaquetProduct ? `${product.id}-pcs-${currentPcs}` : product.id;
                    const existingCartItem = cartItems.find((ci) => String(ci.id) === String(cartItemId));
                    const cartQty = existingCartItem ? existingCartItem.quantity : 0;

                    const unitComputedPrice = isPaquetProduct
                      ? Math.round((product.numericPrice / minPcs) * currentPcs)
                      : product.numericPrice;
                    const displayPrice =
                      cartQty > 1 ? unitComputedPrice * cartQty : unitComputedPrice;

                    return (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          if (cartQty > 0) {
                            navigate('/panier');
                          } else {
                            handleAddToCart(product, true);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            if (cartQty > 0) {
                              navigate('/panier');
                            } else {
                              handleAddToCart(product, true);
                            }
                          }
                        }}
                        key={`${group.category}-${product.id}`}
                        className="bg-white/30 hover:bg-white/45 backdrop-blur-md border border-white/60 text-[#2B1204] rounded-none overflow-hidden shadow-[0_8px_24px_rgba(43,18,4,0.08)] hover:shadow-[0_12px_28px_rgba(43,18,4,0.14)] transition-all duration-300 flex flex-col justify-between group hover:-translate-y-1 cursor-pointer"
                      >
                        <div>
                          {/* 1. Image(s) du produit borderless à coins rectangulaires */}
                          {(() => {
                            const imgList: string[] =
                              Array.isArray((product as any).images) && (product as any).images.length > 0
                                ? (product as any).images
                                : [product.image];
                            const currentIdx = activeImageByProduct[product.id] || 0;
                            const activeImg = imgList[currentIdx % imgList.length] || product.image;
                            return (
                              <div className="relative aspect-[4/5] rounded-none overflow-hidden">
                                <ImageWithFallback
                                  src={activeImg}
                                  alt={product.name}
                                  className="w-full h-full object-cover rounded-none group-hover:scale-105 transition-transform duration-700"
                                />
                                {imgList.length > 1 && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveImageByProduct((prev) => ({
                                          ...prev,
                                          [product.id]: (currentIdx - 1 + imgList.length) % imgList.length
                                        }));
                                      }}
                                      aria-label="Image précédente"
                                      className="absolute left-1.5 top-1/2 -translate-y-1/2 w-7 h-7 bg-black/55 hover:bg-black/75 text-white flex items-center justify-center rounded-none cursor-pointer transition"
                                    >
                                      <ChevronLeft size={15} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveImageByProduct((prev) => ({
                                          ...prev,
                                          [product.id]: (currentIdx + 1) % imgList.length
                                        }));
                                      }}
                                      aria-label="Image suivante"
                                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 bg-black/55 hover:bg-black/75 text-white flex items-center justify-center rounded-none cursor-pointer transition"
                                    >
                                      <ChevronRight size={15} />
                                    </button>
                                    <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-black/50 px-2 py-1">
                                      {imgList.map((_, i) => (
                                        <span
                                          key={i}
                                          className={`w-1.5 h-1.5 ${
                                            i === currentIdx % imgList.length ? 'bg-[#F8BE40]' : 'bg-white/50'
                                          }`}
                                        />
                                      ))}
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })()}

                          {/* 2. Nom */}
                          <h3 className="font-fredoka text-center text-xs sm:text-base font-extrabold text-[#2B1204] mt-3 mb-1.5 px-2 line-clamp-2 min-h-[2.2rem] sm:min-h-[2.6rem] flex items-center justify-center">
                            {product.name}
                          </h3>

                          {/* 3. Prix */}
                          <div className="font-adapt text-center text-sm sm:text-base font-black text-[#C20A0A] pb-3.5">
                            {displayPrice.toLocaleString('fr-FR')} FCFA
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}

        {sectionGroups.length === 0 && !loading && (
          <div className="text-center py-16 bg-white/35 backdrop-blur-md rounded-none border border-white/60 p-8 shadow-[0_8px_24px_rgba(43,18,4,0.08)]">
            <p className="text-[#2B1204]/70 font-medium mb-4">Aucune douceur disponible pour le moment.</p>
            <button
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="px-7 py-3 bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] border-2 border-[#F8BE40] rounded-full text-xs font-extrabold transition cursor-pointer shadow-md"
            >
              Revenir en haut
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
