import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Cake,
  ArrowRight,
  Check,
  Upload,
  Sparkles,
  AlertCircle,
  ShoppingBag,
  Plus,
  Minus,
  Info,
  PhoneCall,
  MessageCircle,
  Loader2,
  X
} from 'lucide-react';
import { ImageWithFallback } from '../components/figma/ImageWithFallback';
import { useCart } from '../context/CartContext';
import { getProducts, getProductSubcategories, uploadImageAsset, Product, PortionOption } from '../services/api';
import { BIRTHDAY_CAKE_MODELS, WEDDING_CAKE_MODELS } from '../data/cakeModels';

const ASSISTANCE_PHONE = '+22677121289';
const ASSISTANCE_WHATSAPP = '22677121289';
const SIGNATURE_ARZANIER_IMAGE =
  'https://res.cloudinary.com/v3tcser6/image/upload/v1795815511/WhatsApp_Image_2026-10-22_at_10.41.36_2.jpg';

interface CakeCatalogItem {
  id: number | string;
  name: string;
  image: string;
  subcategory: string;
  description?: string;
  price?: number;
  portions?: PortionOption[];
  flavorKey?: string;
}

// Les 2 catégories officielles de gâteaux : Anniversaire et Mariage
const defaultCakeSubcategories = ['Anniversaire', 'Mariage'];

// ============================================================================
// GRILLES TARIFAIRES OFFICIELLES DES GÂTEAUX D'ANNIVERSAIRE (PAR SAVEUR / TYPE)
// ============================================================================
export interface BirthdayCakeFamily {
  key: string;
  label: string;
  prices: {
    '6': number;
    '8': number;
    '10': number;
    '12': number;
    '15': number;
    '20': number;
  };
}

const ARZANIER_ORSIA_PRICES = {
  '6': 10500,
  '8': 13500,
  '10': 17500,
  '12': 20500,
  '15': 25000,
  '20': 33000
};

const FORET_PRICES = {
  '6': 10500,
  '8': 13500,
  '10': 16500,
  '12': 20000,
  '15': 25500,
  '20': 32000
};

export const BIRTHDAY_CAKE_FAMILIES: BirthdayCakeFamily[] = [
  {
    key: 'arzanier',
    label: 'Arzanier (Gâteau au moringa et bissap)',
    prices: ARZANIER_ORSIA_PRICES
  },
  {
    key: 'orsia',
    label: 'Orsia (Gâteau au riz et teedo)',
    prices: ARZANIER_ORSIA_PRICES
  },
  {
    key: 'moka_vanille_chocolat',
    label: 'Les mokas Vanille chocolat',
    prices: {
      '6': 8500,
      '8': 10500,
      '10': 13500,
      '12': 15500,
      '15': 21000,
      '20': 26000
    }
  },
  {
    key: 'moka_vanille_fraise',
    label: 'Les mokas Vanille fraise ou vanille fruits rouges',
    prices: {
      '6': 9000,
      '8': 11000,
      '10': 14500,
      '12': 16500,
      '15': 22000,
      '20': 27000
    }
  },
  {
    key: 'foret_noire',
    label: 'Forêt noire',
    prices: FORET_PRICES
  },
  {
    key: 'foret_blanche',
    label: 'Forêt blanche',
    prices: FORET_PRICES
  },
  {
    key: 'infini_chocolat_fraisier',
    label: 'Infini chocolat ou fraisiers',
    prices: {
      '6': 10500,
      '8': 13500,
      '10': 18500,
      '12': 21000,
      '15': 25000,
      '20': 36000
    }
  },
  {
    key: 'gateau_glace',
    label: 'Gâteau glacé',
    prices: {
      '6': 11000,
      '8': 14000,
      '10': 17000,
      '12': 20500,
      '15': 25500,
      '20': 34000
    }
  }
];

// ============================================================================
// TARIFS OFFICIELS DES GÂTEAUX DE MARIAGE (PIÈCES MONTÉES 2 À 5 ÉTAGES)
// ============================================================================
export interface WeddingTieredOption {
  id: string;
  tiers: number;
  tierLabel: string;
  optionLabel: string;
  price: number;
  defaultParts: number;
}

export const WEDDING_TIERED_OPTIONS: WeddingTieredOption[] = [
  { id: '2-etages-opt1', tiers: 2, tierLabel: '2 étages', optionLabel: 'Option 1', price: 30000, defaultParts: 15 },
  { id: '2-etages-opt2', tiers: 2, tierLabel: '2 étages', optionLabel: 'Option 2', price: 50000, defaultParts: 20 },
  { id: '3-etages-opt1', tiers: 3, tierLabel: '3 étages', optionLabel: 'Option 1', price: 60000, defaultParts: 25 },
  { id: '3-etages-opt2', tiers: 3, tierLabel: '3 étages', optionLabel: 'Option 2', price: 80000, defaultParts: 30 },
  { id: '3-etages-opt3', tiers: 3, tierLabel: '3 étages', optionLabel: 'Option 3', price: 100000, defaultParts: 35 },
  { id: '4-etages-opt1', tiers: 4, tierLabel: '4 étages', optionLabel: 'Option 1', price: 100000, defaultParts: 40 },
  { id: '4-etages-opt2', tiers: 4, tierLabel: '4 étages', optionLabel: 'Option 2', price: 125000, defaultParts: 50 },
  { id: '4-etages-opt3', tiers: 4, tierLabel: '4 étages', optionLabel: 'Option 3', price: 150000, defaultParts: 60 },
  { id: '5-etages-opt1', tiers: 5, tierLabel: '5 étages', optionLabel: 'Option 1', price: 150000, defaultParts: 70 },
  { id: '5-etages-opt2', tiers: 5, tierLabel: '5 étages', optionLabel: 'Option 2', price: 200000, defaultParts: 90 }
];

// ============================================================================
// SUPPLÉMENTS OFFICIELS
// ============================================================================
const SUPPLEMENT_PRICES = {
  edibleImage: 5000,       // Images comestibles : 5 000 F
  nonEdibleImage: 1500,    // Images non comestibles : 1 500 F
  alcohol: 1000,           // Alcool : 1 000 F
  sugarPastePerPart: 2500  // Pâte à sucre : 2 500 F / part
};

function buildPortionsFromFamily(family: BirthdayCakeFamily): {
  id: string;
  label: string;
  partsCount: number;
  price: number;
}[] {
  return [
    { id: '6', label: '6 parts', partsCount: 6, price: family.prices['6'] },
    { id: '8', label: '8 parts', partsCount: 8, price: family.prices['8'] },
    { id: '10', label: '10 parts', partsCount: 10, price: family.prices['10'] },
    { id: '12', label: '12 parts', partsCount: 12, price: family.prices['12'] },
    { id: '15', label: '15 parts', partsCount: 15, price: family.prices['15'] },
    { id: '20', label: '20 parts', partsCount: 20, price: family.prices['20'] },
    { id: 'plus-20', label: '+ de 20 parts', partsCount: 25, price: family.prices['20'] }
  ];
}

// Catalogue par défaut de la maison Lê Ci (galerie Cloudinary issue de Google Drive)
const fallbackCatalogCakes: CakeCatalogItem[] = [
  ...BIRTHDAY_CAKE_MODELS.map((m) => ({
    id: m.id,
    name: m.name,
    image: m.image,
    subcategory: 'Anniversaire'
  })),
  ...WEDDING_CAKE_MODELS.map((m) => ({
    id: m.id,
    name: m.name,
    image: m.image,
    subcategory: 'Mariage'
  }))
];

function inferCakeSubcategory(name: string, sub?: string, category?: string): string {
  if (sub && sub.trim()) {
    const clean = sub.trim();
    if (/mariage/i.test(clean)) return 'Mariage';
    return 'Anniversaire';
  }
  if (category && /mariage/i.test(category)) {
    return 'Mariage';
  }
  const lower = (name || '').toLowerCase();
  if (lower.includes('mariage') || lower.includes('pièce montée') || lower.includes('piece montee')) {
    return 'Mariage';
  }
  return 'Anniversaire';
}

function inferFlavorKeyFromName(name: string): string | undefined {
  const lower = (name || '').toLowerCase();
  if (lower.includes('orsia') || lower.includes('teedo') || lower.includes('riz')) {
    return 'orsia';
  }
  if (lower.includes('arzanier') || lower.includes('moringa') || lower.includes('bissap')) {
    return 'arzanier';
  }
  if (lower.includes('moka') && (lower.includes('fraise') || lower.includes('fruits rouges'))) {
    return 'moka_vanille_fraise';
  }
  if (lower.includes('moka')) {
    return 'moka_vanille_chocolat';
  }
  if ((lower.includes('forêt') || lower.includes('foret')) && lower.includes('blanche')) {
    return 'foret_blanche';
  }
  if (lower.includes('forêt') || lower.includes('foret')) {
    return 'foret_noire';
  }
  if (lower.includes('infini') || lower.includes('fraisier')) {
    return 'infini_chocolat_fraisier';
  }
  if (lower.includes('glacé') || lower.includes('glace')) {
    return 'gateau_glace';
  }
  return undefined;
}

function resolveCakeCategoryFromParam(param: string | null): string | null {
  if (!param) return null;
  if (/mariage/i.test(param)) return 'Mariage';
  if (/anniv/i.test(param)) return 'Anniversaire';
  return null;
}

export function CustomOrder() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const categoryParam = searchParams.get('category');
  const signatureParam = searchParams.get('signature');
  const isSignatureArzanier = signatureParam?.toLowerCase() === 'arzanier';
  const { addToCart } = useCart();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Catégorie déterminée automatiquement selon le choix cliqué (Anniversaire ou Mariage)
  const [cakeCategories, setCakeCategories] = useState<string[]>(defaultCakeSubcategories);
  const [selectedCakeCategory, setSelectedCakeCategory] = useState<string>(
    () => (isSignatureArzanier ? 'Anniversaire' : resolveCakeCategoryFromParam(categoryParam) || 'Anniversaire')
  );

  // Point 3 : Catalogue de gâteaux en fonction de la catégorie (fenêtre modale à la demande)
  const [allCakes, setAllCakes] = useState<CakeCatalogItem[]>(fallbackCatalogCakes);
  const [modelType, setModelType] = useState<'catalog' | 'upload'>('catalog');
  const [selectedCatalogCake, setSelectedCatalogCake] = useState<string>('');
  const [hasConfirmedCatalogModel, setHasConfirmedCatalogModel] = useState<boolean>(false);
  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState<boolean>(false);
  const [draftCatalogCake, setDraftCatalogCake] = useState<string>('');
  const [uploadedImagePreview, setUploadedImagePreview] = useState<string | null>(null);
  const [uploadingModelImage, setUploadingModelImage] = useState(false);

  useEffect(() => {
    if (!isCatalogModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCatalogModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isCatalogModalOpen]);

  // Point 3 : Taille & Saveur (aucune option cochée par défaut, sauf mode Signature Arzanier)
  const [selectedFlavorKey, setSelectedFlavorKey] = useState<string>(
    () => (isSignatureArzanier ? 'arzanier' : '')
  );
  const [customFlavorText, setCustomFlavorText] = useState('');
  const [selectedPortionId, setSelectedPortionId] = useState<string>('');

  // Configuration spécifique Mariage (Pièce montée vs Gâteaux séparés)
  const [weddingFormat, setWeddingFormat] = useState<'piece_montee' | 'gateaux_separes'>('piece_montee');
  const [selectedWeddingTierOptionId, setSelectedWeddingTierOptionId] = useState<string>('');
  const [separateCakesCount, setSeparateCakesCount] = useState<number>(3); // Minimum 3 gâteaux
  const [separateCakePortionId, setSeparateCakePortionId] = useState<string>(''); // À partir de 8 parts par gâteau
  const [weddingTieredPartsForSugarPaste, setWeddingTieredPartsForSugarPaste] = useState<number>(15);

  // Point 4 : Supplément (optionnel)
  const [suppEdibleImage, setSuppEdibleImage] = useState<boolean>(false);
  const [suppNonEdibleImage, setSuppNonEdibleImage] = useState<boolean>(false);
  const [printImagePreview, setPrintImagePreview] = useState<string | null>(null);
  const [uploadingPrintImage, setUploadingPrintImage] = useState(false);
  const [printImageNotes, setPrintImageNotes] = useState<string>('');
  const [suppAlcohol, setSuppAlcohol] = useState<boolean>(false);
  const [suppSugarPaste, setSuppSugarPaste] = useState<boolean>(false);

  // Point 5 : Message à écrire sur le gâteau
  const [cakeInscriptionMessage, setCakeInscriptionMessage] = useState('');

  // Erreurs de validation
  const [fieldErrors, setFieldErrors] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    async function loadCakeData() {
      try {
        const [productsData, subcatsData] = await Promise.all([
          getProducts({ available: true }).catch(() => []),
          getProductSubcategories('Gâteaux').catch(() => [])
        ]);

        const mergedSubcats: string[] = [...defaultCakeSubcategories];
        const filteredSubcatsData = Array.isArray(subcatsData)
          ? subcatsData.filter((s) => s.name && !/autre/i.test(s.name))
          : [];

        const combinedCakes: CakeCatalogItem[] = [...fallbackCatalogCakes];
        if (Array.isArray(productsData) && productsData.length > 0) {
          const dbCakes = productsData
            .filter((p: Product) => p.category && /g[aâ]teau/i.test(p.category.trim()))
            .map((p: Product) => {
              let portions: PortionOption[] = [];
              if (p.portions && Array.isArray(p.portions)) {
                portions = p.portions;
              } else if (p.portions_json) {
                try {
                  portions = JSON.parse(p.portions_json);
                } catch (e) { }
              }
              const sub = inferCakeSubcategory(p.name, p.subcategory, p.category);
              return {
                id: p.id,
                name: p.name,
                image: p.image || fallbackCatalogCakes[0].image,
                subcategory: sub,
                description: p.description || '',
                price: p.price,
                portions,
                flavorKey: inferFlavorKeyFromName(p.name)
              };
            });

          for (const dbCake of dbCakes) {
            const existsIdx = combinedCakes.findIndex(
              (c) =>
                c.name.toLowerCase() === dbCake.name.toLowerCase() ||
                (c.flavorKey && c.flavorKey === dbCake.flavorKey && c.subcategory === dbCake.subcategory)
            );
            if (existsIdx >= 0) {
              combinedCakes[existsIdx] = {
                ...combinedCakes[existsIdx],
                image: dbCake.image || combinedCakes[existsIdx].image,
                portions:
                  dbCake.portions && dbCake.portions.length > 0
                    ? dbCake.portions
                    : combinedCakes[existsIdx].portions
              };
            } else {
              combinedCakes.push(dbCake);
            }
          }
        }

        for (const s of filteredSubcatsData) {
          if (s.image && s.name) {
            const mappedSub = /mariage/i.test(s.name) ? 'Mariage' : 'Anniversaire';
            const modelName = s.theme ? `${mappedSub} — ${s.theme}` : `Modèle ${mappedSub}`;
            const alreadyInCatalog = combinedCakes.some(
              (c) => c.subcategory.toLowerCase() === mappedSub.toLowerCase() && c.image === s.image
            );
            if (!alreadyInCatalog) {
              combinedCakes.push({
                id: `subcat-model-${s.id}`,
                name: modelName,
                image: s.image,
                subcategory: mappedSub,
                description: s.theme || ''
              });
            }
          }
        }

        setAllCakes(combinedCakes);
        setCakeCategories(mergedSubcats);
        const requestedFromUrl = resolveCakeCategoryFromParam(categoryParam);
        const targetCat = requestedFromUrl || selectedCakeCategory;
        const matchedCat = mergedSubcats.find((c) => c.toLowerCase() === targetCat.toLowerCase());
        if (matchedCat) {
          setSelectedCakeCategory(matchedCat);
        } else {
          setSelectedCakeCategory(mergedSubcats[0]);
        }
      } catch (err) {
        console.warn('Utilisation des gâteaux par défaut:', err);
      }
    }
    loadCakeData();
  }, []);

  useEffect(() => {
    if (isSignatureArzanier) {
      setSelectedCakeCategory('Anniversaire');
      setSelectedFlavorKey('arzanier');
      return;
    }
    const requested = resolveCakeCategoryFromParam(categoryParam);
    if (!requested) return;
    const matched = cakeCategories.find((c) => c.toLowerCase() === requested.toLowerCase()) || requested;
    setSelectedCakeCategory(matched);
  }, [categoryParam, cakeCategories, isSignatureArzanier]);

  const isWeddingCategory = !isSignatureArzanier && /mariage/i.test(selectedCakeCategory);

  // Gâteaux filtrés selon la catégorie sélectionnée
  const cakesForSelectedCategory = allCakes.filter(
    (c) => c.subcategory.toLowerCase() === selectedCakeCategory.toLowerCase()
  );

  useEffect(() => {
    if (selectedCatalogCake && cakesForSelectedCategory.length > 0) {
      const stillExists = cakesForSelectedCategory.some((c) => c.name === selectedCatalogCake);
      if (!stillExists) {
        setSelectedCatalogCake('');
        setHasConfirmedCatalogModel(false);
      }
    }
  }, [selectedCakeCategory, allCakes, isSignatureArzanier]);

  const setSingleError = (key: string, msg: string, elementId: string) => {
    setFieldErrors({ [key]: msg });
    setTimeout(() => {
      const el = document.getElementById(elementId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
      }
    }, 60);
  };

  const clearFieldError = (key: string) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  };

  // Famille de saveur sélectionnée
  const activeFamily =
    BIRTHDAY_CAKE_FAMILIES.find((f) => f.key === selectedFlavorKey) || BIRTHDAY_CAKE_FAMILIES[0];

  const selectedCakeObj = allCakes.find((c) => c.name === selectedCatalogCake);

  // Options de parts pour Anniversaire / Autres (6, 8, 10, 12, 15, 20 et + de 20 parts)
  const birthdayPortionsOptions = buildPortionsFromFamily(activeFamily);
  const currentBirthdayPortion = selectedPortionId
    ? birthdayPortionsOptions.find((p) => p.id === selectedPortionId)
    : undefined;

  // Options de parts pour Gâteaux séparés de Mariage (à partir de 8 parts par gâteau, min 3 gâteaux)
  const separateWeddingPortionOptions = birthdayPortionsOptions.filter((p) => p.partsCount >= 8);
  const currentSeparateWeddingPortion = separateCakePortionId
    ? separateWeddingPortionOptions.find((p) => p.id === separateCakePortionId)
    : undefined;

  // Option sélectionnée pour Pièce montée de Mariage (2 à 5 étages)
  const currentWeddingTierOption = selectedWeddingTierOptionId
    ? WEDDING_TIERED_OPTIONS.find((o) => o.id === selectedWeddingTierOptionId)
    : undefined;

  useEffect(() => {
    if (currentWeddingTierOption) {
      setWeddingTieredPartsForSugarPaste(currentWeddingTierOption.defaultParts);
    }
  }, [selectedWeddingTierOptionId]);

  // Est-ce que l'option "+ de 20 parts" est sélectionnée ?
  const isPlus20Selected = !isWeddingCategory
    ? selectedPortionId === 'plus-20'
    : weddingFormat === 'gateaux_separes' && separateCakePortionId === 'plus-20';

  // Résumé de la commande jusqu'à la taille du gâteau (> 20 parts) pour l'assistance WhatsApp
  const eventLabelForSummary = selectedCakeCategory;

  const modelDisplayForSummary = isSignatureArzanier
    ? 'La saveur Arzanier'
    : modelType === 'catalog'
      ? selectedCatalogCake
      : uploadedImagePreview
        ? 'Photo personnalisée fournie'
        : 'Modèle personnalisé';

  const flavorDisplayForSummary =
    selectedFlavorKey === 'custom'
      ? customFlavorText.trim() || 'Saveur personnalisée'
      : activeFamily.label;

  const assistanceMessage = [
    'Bonjour Les Douceurs de Lê Ci ! Je souhaite commander un gâteau au-delà de 20 parts :',
    `• Catégorie : ${eventLabelForSummary}`,
    `• Modèle : ${modelDisplayForSummary}`,
    `• Saveur : ${flavorDisplayForSummary}`,
    isWeddingCategory && weddingFormat === 'gateaux_separes'
      ? `• Taille du gâteau : ${separateCakesCount} gâteaux séparés de + de 20 parts chacun`
      : '• Taille du gâteau : Au-delà de 20 parts (+ de 20 parts)'
  ].join('\n');

  const whatsappAssistanceUrl = `https://wa.me/${ASSISTANCE_WHATSAPP}?text=${encodeURIComponent(assistanceMessage)}`;
  const phoneAssistanceUrl = `tel:${ASSISTANCE_PHONE}`;

  // ============================================================================
  // CALCUL DU PRIX DU GÂTEAU + SUPPLÉMENTS
  // ============================================================================
  const baseCakePrice = isWeddingCategory
    ? weddingFormat === 'piece_montee'
      ? (currentWeddingTierOption?.price || 0)
      : (currentSeparateWeddingPortion?.price || 0) * Math.max(3, separateCakesCount)
    : (currentBirthdayPortion?.price || 0);

  const effectivePartsCount = isWeddingCategory
    ? weddingFormat === 'piece_montee'
      ? Math.max(6, weddingTieredPartsForSugarPaste)
      : (currentSeparateWeddingPortion?.partsCount || 8) * Math.max(3, separateCakesCount)
    : (currentBirthdayPortion?.partsCount || 6);

  const edibleImageCost = suppEdibleImage ? SUPPLEMENT_PRICES.edibleImage : 0;
  const nonEdibleImageCost = suppNonEdibleImage ? SUPPLEMENT_PRICES.nonEdibleImage : 0;
  const alcoholCost = suppAlcohol ? SUPPLEMENT_PRICES.alcohol : 0;
  const sugarPasteCost = suppSugarPaste ? SUPPLEMENT_PRICES.sugarPastePerPart * effectivePartsCount : 0;

  const cakeSupplementsTotal = edibleImageCost + nonEdibleImageCost + alcoholCost + sugarPasteCost;
  const cakeItemPriceForCart = baseCakePrice + cakeSupplementsTotal;

  // Upload direct Cloudinary (avec repli automatique sur compression locale)
  const processClientImageUpload = async (
    file: File,
    onLoaded: (url: string) => void,
    setBusy: (busy: boolean) => void
  ) => {
    if (file.size > 10 * 1024 * 1024) {
      alert("L'image est trop lourde (maximum 10 Mo)");
      return;
    }
    setBusy(true);
    try {
      const res = await uploadImageAsset(file, 'client');
      if (res?.url) {
        onLoaded(res.url);
      }
    } catch {
      alert("Impossible d'importer l'image pour le moment. Veuillez réessayer.");
    } finally {
      setBusy(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      clearFieldError('modelSelection');
      processClientImageUpload(file, setUploadedImagePreview, setUploadingModelImage);
    }
  };

  const handlePrintImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      processClientImageUpload(file, setPrintImagePreview, setUploadingPrintImage);
    }
  };

  // Validation & Ajout au panier avec redirection vers /panier
  const handleAddToCartAndProceed = () => {
    if (isWeddingCategory) {
      if (weddingFormat === 'piece_montee' && !currentWeddingTierOption) {
        setSingleError(
          'portionSelection',
          'Veuillez choisir le nombre d’étages et la taille de votre pièce montée.',
          'field-customPortionSection'
        );
        return;
      }
      if (weddingFormat === 'gateaux_separes' && !currentSeparateWeddingPortion) {
        setSingleError(
          'portionSelection',
          'Veuillez choisir le nombre de parts par gâteau.',
          'field-customPortionSection'
        );
        return;
      }
    } else if (!currentBirthdayPortion) {
      setSingleError(
        'portionSelection',
        'Veuillez sélectionner la taille (nombre de parts) de votre gâteau.',
        'field-customPortionSection'
      );
      return;
    }

    if (!isSignatureArzanier) {
      if (!selectedFlavorKey) {
        setSingleError(
          'flavorSelection',
          'Veuillez sélectionner la saveur de votre gâteau.',
          'field-customFlavorSection'
        );
        return;
      }

      if (selectedFlavorKey === 'custom' && !customFlavorText.trim()) {
        setSingleError(
          'customFlavorText',
          'Veuillez préciser la saveur personnalisée souhaitée.',
          'field-customFlavorText'
        );
        return;
      }

      if (modelType === 'catalog' && (!hasConfirmedCatalogModel || !selectedCatalogCake)) {
        setSingleError(
          'modelSelection',
          'Veuillez choisir un modèle dans la galerie ou charger votre propre photo.',
          'field-customModelSection'
        );
        return;
      }

      if (modelType === 'upload' && !uploadedImagePreview) {
        setSingleError(
          'modelSelection',
          'Veuillez charger la photo de votre modèle ou en choisir un dans la galerie.',
          'field-customModelSection'
        );
        return;
      }
    }

    setFieldErrors({});
    setIsSubmitting(true);

    const portionLabel = isWeddingCategory
      ? weddingFormat === 'piece_montee'
        ? `Pièce montée ${currentWeddingTierOption?.tierLabel} (${currentWeddingTierOption?.optionLabel})`
        : `${Math.max(3, separateCakesCount)} gâteaux séparés × ${currentSeparateWeddingPortion?.label}`
      : (currentBirthdayPortion?.label || '');

    const chosenSupplementsList = [
      suppEdibleImage ? `Image comestible (+${SUPPLEMENT_PRICES.edibleImage.toLocaleString('fr-FR')} F)` : '',
      suppNonEdibleImage ? `Image non comestible (+${SUPPLEMENT_PRICES.nonEdibleImage.toLocaleString('fr-FR')} F)` : '',
      (suppEdibleImage || suppNonEdibleImage) && printImagePreview
        ? /^https?:\/\//i.test(printImagePreview)
          ? `Image à imprimer fournie (${printImagePreview})`
          : 'Image à imprimer fournie'
        : '',
      (suppEdibleImage || suppNonEdibleImage) && printImageNotes.trim()
        ? `Info image à imprimer: « ${printImageNotes.trim()} »`
        : '',
      suppAlcohol ? `Alcool (+${SUPPLEMENT_PRICES.alcohol.toLocaleString('fr-FR')} F)` : '',
      suppSugarPaste
        ? `Pâte à sucre 2500F × ${effectivePartsCount} parts (+${sugarPasteCost.toLocaleString('fr-FR')} F)`
        : ''
    ].filter(Boolean);

    const chosenCakeImage = isSignatureArzanier
      ? SIGNATURE_ARZANIER_IMAGE
      : modelType === 'catalog'
        ? selectedCakeObj?.image || 'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894778/logo.webp'
        : uploadedImagePreview || 'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894778/logo.webp';

    const catalogModelLabel = isSignatureArzanier
      ? 'La saveur Arzanier'
      : modelType === 'catalog'
        ? selectedCatalogCake
        : uploadedImagePreview
          ? 'Photo personnalisée importée'
          : 'Modèle sur-mesure';

    const customDetailsList = [
      isSignatureArzanier ? 'Création signature: La saveur Arzanier' : `Catégorie: ${eventLabelForSummary}`,
      !isSignatureArzanier ? `Modèle: ${modelDisplayForSummary}` : '',
      `Format/Taille: ${portionLabel} (${baseCakePrice.toLocaleString('fr-FR')} F)`,
      `Saveur: ${flavorDisplayForSummary}`,
      chosenSupplementsList.length > 0 ? `Suppléments: ${chosenSupplementsList.join(', ')}` : 'Sans supplément',
      cakeInscriptionMessage.trim() ? `Message sur gâteau: « ${cakeInscriptionMessage.trim()} »` : ''
    ]
      .filter(Boolean)
      .join(' | ');

    addToCart(
      {
        id: `custom-cake-${Date.now()}`,
        name: isSignatureArzanier ? 'La saveur Arzanier' : `Gâteau ${selectedCakeCategory} — ${catalogModelLabel}`,
        price: `${cakeItemPriceForCart.toLocaleString('fr-FR')} FCFA`,
        numericPrice: cakeItemPriceForCart,
        image: chosenCakeImage,
        category: 'Gâteaux',
        description: customDetailsList,
        portion: portionLabel,
        flavor: flavorDisplayForSummary,
        catalogModel: catalogModelLabel,
        isCake: true
      },
      1
    );

    navigate('/panier');
  };

  return (
    <div className="min-h-screen py-12 sm:py-16 bg-[#FAF8F5]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Titre & Bannière d'en-tête */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-10"
        >
          <h1 className="text-3xl sm:text-5xl font-extrabold text-gray-900 tracking-tight">
            {isSignatureArzanier
              ? 'La saveur Arzanier'
              : isWeddingCategory
                ? 'Gâteau de Mariage Sur-Mesure'
                : "Gâteau d'Anniversaire Sur-Mesure"}
          </h1>
          <p className="text-sm sm:text-base text-gray-600 max-w-xl mx-auto font-light mt-2 leading-relaxed">
            Configurez votre gâteau étape par étape
          </p>
        </motion.div>

        <div className="space-y-8">
          {/* ========================================================================= */}
          {/* POINT 1 : TAILLE DU GÂTEAU                                                */}
          {/* ========================================================================= */}
          <div
            id="field-customPortionSection"
            className="bg-white rounded-3xl p-6 sm:p-8 border border-purple-100 shadow-sm space-y-4"
          >
            <h3 className="text-base sm:text-lg font-extrabold text-gray-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-purple-100 text-[#581C87] text-xs font-black flex items-center justify-center">
                1
              </span>
              {isWeddingCategory ? 'Taille / Format du Gâteau de Mariage' : 'Taille du gâteau'}
            </h3>

            {fieldErrors.portionSelection && (
              <p className="text-xs text-red-600 font-bold mb-3 flex items-center gap-1.5">
                <AlertCircle size={13} className="shrink-0" />
                <span>{fieldErrors.portionSelection}</span>
              </p>
            )}
            {isWeddingCategory ? (
              <div className="space-y-6">
                <div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                    <label
                      onClick={() => setWeddingFormat('piece_montee')}
                      className={`p-4 rounded-xl border transition cursor-pointer flex items-center gap-3 ${weddingFormat === 'piece_montee'
                        ? 'border-[#581C87] bg-purple-50/70 shadow-xs'
                        : 'border-gray-200 bg-white hover:border-purple-200'
                        }`}
                    >
                      <input
                        type="radio"
                        name="weddingFormatRadio"
                        checked={weddingFormat === 'piece_montee'}
                        onChange={() => setWeddingFormat('piece_montee')}
                        className="w-4 h-4 accent-[#581C87] cursor-pointer shrink-0"
                      />
                      <div>
                        <div className="font-extrabold text-sm text-gray-900">Pièces montées (2 à 5 étages)</div>
                        <div className="text-[11px] text-gray-500">De 30 000 FCFA à 200 000 FCFA</div>
                      </div>
                    </label>

                    <label
                      onClick={() => setWeddingFormat('gateaux_separes')}
                      className={`p-4 rounded-xl border transition cursor-pointer flex items-center gap-3 ${weddingFormat === 'gateaux_separes'
                        ? 'border-[#581C87] bg-purple-50/70 shadow-xs'
                        : 'border-gray-200 bg-white hover:border-purple-200'
                        }`}
                    >
                      <input
                        type="radio"
                        name="weddingFormatRadio"
                        checked={weddingFormat === 'gateaux_separes'}
                        onChange={() => setWeddingFormat('gateaux_separes')}
                        className="w-4 h-4 accent-[#581C87] cursor-pointer shrink-0"
                      />
                      <div>
                        <div className="font-extrabold text-sm text-gray-900">Gâteaux séparés</div>
                        <div className="text-[11px] text-gray-500">À partir de 8 parts par gâteau et 3 gâteaux</div>
                      </div>
                    </label>
                  </div>

                  {weddingFormat === 'piece_montee' ? (
                    <div className="space-y-4">
                      {[2, 3, 4, 5].map((tierNum) => {
                        const tierOptions = WEDDING_TIERED_OPTIONS.filter((o) => o.tiers === tierNum);
                        return (
                          <div key={tierNum} className="p-4 rounded-2xl bg-purple-50/40 border border-purple-100 space-y-2.5">
                            <div className="text-xs font-black uppercase tracking-wider text-[#581C87]">
                              Pièce montée — {tierNum} étages
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              {tierOptions.map((opt) => {
                                const isSelected = selectedWeddingTierOptionId === opt.id;
                                return (
                                  <label
                                    key={opt.id}
                                    onClick={() => {
                                      setSelectedWeddingTierOptionId(opt.id);
                                      clearFieldError('portionSelection');
                                    }}
                                    className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${isSelected
                                      ? 'border-[#581C87] bg-white shadow-sm ring-2 ring-[#581C87]/20'
                                      : 'border-gray-200 hover:border-purple-200 bg-white/80'
                                      }`}
                                  >
                                    <div className="flex items-center gap-2">
                                      <input
                                        type="radio"
                                        name="weddingTierOption"
                                        checked={isSelected}
                                        onChange={() => setSelectedWeddingTierOptionId(opt.id)}
                                        className="w-4 h-4 accent-[#581C87] cursor-pointer"
                                      />
                                      <span className="font-bold text-xs text-gray-900">{opt.optionLabel}</span>
                                    </div>
                                    <span className="font-black text-xs text-[#C20A0A]">
                                      {opt.price.toLocaleString('fr-FR')} F
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-5 rounded-2xl bg-purple-50/40 border border-purple-100 space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-purple-100">
                        <div>
                          <span className="block text-xs sm:text-sm font-extrabold text-gray-900">
                            Nombre de gâteaux séparés (minimum 3 gâteaux)
                          </span>
                          <span className="text-[11px] text-gray-500">
                            Nous prenons à partir de 8 parts pour chaque gâteau et 3 gâteaux minimum.
                          </span>
                        </div>
                        <div className="flex items-center gap-2 bg-white border border-[#F8BE40] rounded-full px-3 py-1 self-start sm:self-center">
                          <button
                            type="button"
                            onClick={() => setSeparateCakesCount((c) => Math.max(3, c - 1))}
                            disabled={separateCakesCount <= 3}
                            className="p-1 text-[#581C87] disabled:opacity-30 cursor-pointer"
                          >
                            <Minus size={15} />
                          </button>
                          <span className="px-3 font-black text-sm text-[#581C87]">
                            {separateCakesCount} gâteaux
                          </span>
                          <button
                            type="button"
                            onClick={() => setSeparateCakesCount((c) => c + 1)}
                            className="p-1 text-[#581C87] cursor-pointer"
                          >
                            <Plus size={15} />
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-extrabold text-gray-800 mb-2.5">
                          Nombre de parts par gâteau (à partir de 8 parts) :
                        </label>
                        <div className="space-y-2">
                          {separateWeddingPortionOptions.map((opt) => {
                            const isSelected = currentSeparateWeddingPortion?.id === opt.id;
                            const isOptPlus20 = opt.id === 'plus-20';
                            const totalForAllCakes = opt.price * Math.max(3, separateCakesCount);
                            return (
                              <label
                                key={opt.id}
                                onClick={() => {
                                  setSeparateCakePortionId(opt.id);
                                  clearFieldError('portionSelection');
                                }}
                                className={`p-3.5 px-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${isSelected
                                  ? 'border-[#581C87] bg-white shadow-xs ring-2 ring-[#581C87]/15'
                                  : 'border-gray-200 hover:border-purple-200 bg-white/80'
                                  }`}
                              >
                                <div className="flex items-center gap-3">
                                  <input
                                    type="radio"
                                    name="separateWeddingPortion"
                                    checked={isSelected}
                                    onChange={() => setSeparateCakePortionId(opt.id)}
                                    className="w-4 h-4 accent-[#581C87] cursor-pointer"
                                  />
                                  <div>
                                    <span className="font-extrabold text-xs sm:text-sm text-gray-900">
                                      {opt.label} / gâteau
                                    </span>
                                    {!isOptPlus20 && (
                                      <span className="text-xs text-gray-500 ml-2">
                                        ({opt.price.toLocaleString('fr-FR')} F × {separateCakesCount} gâteaux)
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {!isOptPlus20 && (
                                  <span className="font-black text-[#C20A0A] text-sm shrink-0">
                                    {totalForAllCakes.toLocaleString('fr-FR')} FCFA
                                  </span>
                                )}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Note officielle NB pour les gâteaux de mariage */}
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
                  <Info size={16} className="text-amber-600 shrink-0 mt-0.5" />
                  <span className="font-semibold">
                    NB : Ces prix peuvent changer en fonction du décor et d'autres paramètres.
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {birthdayPortionsOptions.map((opt) => {
                  const isSelected = currentBirthdayPortion?.id === opt.id;
                  const isOptPlus20 = opt.id === 'plus-20';
                  return (
                    <label
                      key={opt.id}
                      onClick={() => {
                        setSelectedPortionId(opt.id);
                        clearFieldError('portionSelection');
                      }}
                      className={`p-3.5 px-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${isSelected
                        ? 'border-[#581C87] bg-purple-50/60 shadow-xs'
                        : 'border-gray-200 hover:border-purple-200 bg-white'
                        }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="cakePortion"
                          checked={isSelected}
                          onChange={() => setSelectedPortionId(opt.id)}
                          className="w-4 h-4 accent-[#581C87] cursor-pointer"
                        />
                        <span className="font-extrabold text-sm text-gray-900">{opt.label}</span>
                      </div>
                      {!isOptPlus20 && (
                        <span className="font-black text-[#C20A0A] text-sm shrink-0">
                          {opt.price.toLocaleString('fr-FR')} FCFA
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}

            {/* Encadré d'assistance directe (WhatsApp & Appel téléphonique) lorsque "+ de 20 parts" est choisi */}
            {isPlus20Selected && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-5 rounded-2xl bg-purple-50/80 border-2 border-[#581C87]/30 space-y-4"
              >
                <div>
                  <h5 className="text-xs sm:text-sm font-extrabold text-[#581C87]">
                    Commande de gâteau au-delà de 20 parts
                  </h5>
                  <p className="text-xs text-gray-600 mt-1">
                    Contactez directement notre assistance par WhatsApp ou par appel téléphonique.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <a
                    href={whatsappAssistanceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="py-3.5 px-5 rounded-lg bg-[#25D366] hover:bg-[#1ebe57] text-white font-extrabold text-xs sm:text-sm shadow-md transition flex items-center justify-center gap-2"
                  >
                    <span>WhatsApp</span>
                  </a>

                  <a
                    href={phoneAssistanceUrl}
                    className="py-3.5 px-5 rounded-lg bg-[#581C87] hover:bg-[#6B21A8] text-white font-extrabold text-xs sm:text-sm shadow-md transition flex items-center justify-center gap-2"
                  >
                    <span>Appel téléphonique</span>
                  </a>
                </div>
              </motion.div>
            )}
          </div>

          {/* ========================================================================= */}
          {/* POINT 2 : SAVEUR DU GÂTEAU (MASQUÉ EN MODE SIGNATURE ARZANIER)            */}
          {/* ========================================================================= */}
          {!isSignatureArzanier && (
            <div
              id="field-customFlavorSection"
              className="bg-white rounded-3xl p-6 sm:p-8 border border-purple-100 shadow-sm space-y-4"
            >
              <h3 className="text-base sm:text-lg font-extrabold text-gray-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-purple-100 text-[#581C87] text-xs font-black flex items-center justify-center">
                  2
                </span>
                Saveur du gâteau
              </h3>

              {fieldErrors.flavorSelection && (
                <p className="text-xs text-red-600 font-bold mb-2.5 flex items-center gap-1.5">
                  <AlertCircle size={13} className="shrink-0" />
                  <span>{fieldErrors.flavorSelection}</span>
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {BIRTHDAY_CAKE_FAMILIES.map((fam) => {
                  const isSelected = selectedFlavorKey === fam.key;
                  return (
                    <label
                      key={fam.key}
                      onClick={() => {
                        setSelectedFlavorKey(fam.key);
                        clearFieldError('flavorSelection');
                        clearFieldError('customFlavorText');
                      }}
                      className={`p-3.5 px-4 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${isSelected
                        ? 'border-[#581C87] bg-purple-50/60 shadow-xs'
                        : 'border-gray-200 hover:border-purple-200 bg-white'
                        }`}
                    >
                      <input
                        type="radio"
                        name="cakeFlavorOption"
                        checked={isSelected}
                        onChange={() => {
                          setSelectedFlavorKey(fam.key);
                          clearFieldError('customFlavorText');
                        }}
                        className="w-4 h-4 accent-[#581C87] cursor-pointer shrink-0"
                      />
                      <span className="text-xs sm:text-sm font-bold text-gray-900 leading-snug">
                        {fam.label}
                      </span>
                    </label>
                  );
                })}

                <label
                  onClick={() => setSelectedFlavorKey('custom')}
                  className={`p-3.5 px-4 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${selectedFlavorKey === 'custom'
                    ? 'border-[#581C87] bg-purple-50/60 shadow-xs'
                    : 'border-gray-200 hover:border-purple-200 bg-white'
                    }`}
                >
                  <input
                    type="radio"
                    name="cakeFlavorOption"
                    checked={selectedFlavorKey === 'custom'}
                    onChange={() => setSelectedFlavorKey('custom')}
                    className="w-4 h-4 accent-[#581C87] cursor-pointer shrink-0"
                  />
                  <span className="text-xs sm:text-sm font-bold text-gray-900">
                    Autre saveur personnalisée
                  </span>
                </label>
              </div>

              {selectedFlavorKey === 'custom' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="mt-4 pt-4 border-t border-purple-100"
                >
                  <label className="block text-xs font-bold text-gray-700 mb-2">
                    Précisez votre saveur sur-mesure *
                  </label>
                  <input
                    id="field-customFlavorText"
                    type="text"
                    value={customFlavorText}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomFlavorText(val);
                      if (!val.trim()) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          customFlavorText: 'Veuillez préciser la saveur personnalisée souhaitée.'
                        }));
                      } else {
                        clearFieldError('customFlavorText');
                      }
                    }}
                    onBlur={() => {
                      if (!customFlavorText.trim()) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          customFlavorText: 'Veuillez préciser la saveur personnalisée souhaitée.'
                        }));
                      }
                    }}
                    placeholder="Ex: Chocolat blanc & fruits de la passion, Noisette gianduja..."
                    className={`w-full px-4 py-3 rounded-2xl outline-none text-sm transition ${fieldErrors.customFlavorText
                      ? 'border-2 border-[#C20A0A] bg-red-50/20 ring-2 ring-red-200'
                      : customFlavorText.trim()
                        ? 'border-2 border-[#5DBA68] bg-emerald-50/20'
                        : 'border border-gray-200 focus:border-[#F8BE40]'
                      }`}
                  />
                  {fieldErrors.customFlavorText && (
                    <p className="text-xs text-red-600 font-bold flex items-center gap-1.5 mt-2 animate-pulse">
                      <AlertCircle size={14} className="text-red-500 shrink-0" />
                      <span>{fieldErrors.customFlavorText}</span>
                    </p>
                  )}
                </motion.div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* POINT 3 : CHOIX DU CATALOGUE (MASQUÉ EN MODE SIGNATURE ARZANIER)          */}
          {/* ========================================================================= */}
          {!isSignatureArzanier && (
            <div
              id="field-customModelSection"
              tabIndex={-1}
              className={`bg-white rounded-3xl p-6 sm:p-8 border shadow-sm transition-colors ${
                fieldErrors.modelSelection ? 'border-red-400 ring-2 ring-red-100' : 'border-purple-100'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                <h3 className="text-base sm:text-lg font-extrabold text-gray-900 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-purple-100 text-[#581C87] text-xs font-black flex items-center justify-center">
                    3
                  </span>
                  Catalogue de gâteaux — {selectedCakeCategory} *
                </h3>
                <span className="text-xs font-bold text-[#581C87] bg-purple-50 px-3 py-1 rounded-full">
                  {cakesForSelectedCategory.length} modèle{cakesForSelectedCategory.length > 1 ? 's' : ''} disponible{cakesForSelectedCategory.length > 1 ? 's' : ''}
                </span>
              </div>
              <p className="text-xs text-gray-500 mb-4 font-light">
                Sélectionnez un modèle de gâteau ou chargez une photo du gâteau que vous aimeriez avoir.
              </p>

              {fieldErrors.modelSelection && (
                <p className="text-xs text-red-600 font-bold mb-4 flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{fieldErrors.modelSelection}</span>
                </p>
              )}

              <input
                id="cake-photo-upload"
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setDraftCatalogCake(hasConfirmedCatalogModel ? selectedCatalogCake : '');
                    setIsCatalogModalOpen(true);
                  }}
                  className={`py-3 px-4 rounded-xl border-2 text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-2 ${modelType === 'catalog' && hasConfirmedCatalogModel
                    ? 'bg-[#581C87] border-[#581C87] text-white shadow-md'
                    : 'bg-purple-50/70 border-purple-200 text-gray-700 hover:bg-purple-100/60'
                    }`}
                >
                  <Sparkles size={15} />
                  <span>Choisir dans la galerie de modèles</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModelType('upload');
                    if (!uploadedImagePreview) {
                      document.getElementById('cake-photo-upload')?.click();
                    }
                  }}
                  className={`py-3 px-4 rounded-xl border-2 text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-2 ${modelType === 'upload'
                    ? 'bg-[#581C87] border-[#581C87] text-white shadow-md'
                    : 'bg-purple-50/70 border-purple-200 text-gray-700 hover:bg-purple-100/60'
                    }`}
                >
                  <Upload size={15} />
                  <span>Charger votre propre modèle</span>
                </button>
              </div>

              {modelType === 'catalog' && hasConfirmedCatalogModel && selectedCakeObj && (
                <div className="mt-5 p-3.5 sm:p-4 rounded-2xl bg-purple-50/50 border border-purple-200 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border-2 border-[#C20A0A] shrink-0 bg-white">
                      <ImageWithFallback
                        src={selectedCakeObj.image}
                        alt={selectedCakeObj.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#5DBA68] uppercase tracking-wide">
                        <Check size={12} strokeWidth={3} /> Modèle confirmé
                      </span>
                      <p className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                        {selectedCakeObj.name}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftCatalogCake(selectedCatalogCake);
                      setIsCatalogModalOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-white border border-purple-200 hover:border-[#581C87] text-[#581C87] text-xs font-bold transition cursor-pointer shrink-0"
                  >
                    Changer
                  </button>
                </div>
              )}

              {modelType === 'upload' && (
                <div className="mt-5 border-2 border-dashed border-purple-200 rounded-3xl p-8 text-center hover:bg-purple-50/30 transition">
                  {uploadedImagePreview ? (
                    <div className="flex flex-col items-center">
                      <img
                        src={uploadedImagePreview}
                        alt="Aperçu photo gâteau"
                        className="w-48 h-48 object-cover rounded-2xl shadow-md border-2 border-[#581C87] mb-4"
                      />
                      <label
                        htmlFor="cake-photo-upload"
                        className="px-4 py-2 rounded-lg bg-purple-100 text-[#581C87] hover:bg-purple-200 text-xs font-bold cursor-pointer transition"
                      >
                        Changer de photo
                      </label>
                    </div>
                  ) : (
                    <label htmlFor="cake-photo-upload" className={`cursor-pointer block ${uploadingModelImage ? 'pointer-events-none opacity-70' : ''}`}>
                      <div className="w-16 h-16 rounded-full bg-purple-100 text-[#581C87] flex items-center justify-center mx-auto mb-3">
                        {uploadingModelImage ? <Loader2 size={24} className="animate-spin" /> : <Upload size={24} />}
                      </div>
                      <span className="block font-bold text-sm text-gray-900">
                        {uploadingModelImage ? 'Envoi de votre photo en cours...' : 'Cliquez pour choisir votre modèle dans votre galerie'}
                      </span>
                      <span className="block text-xs text-gray-500 font-light mt-1">
                        Formats acceptés : JPG, PNG, WEBP (Max 10 Mo)
                      </span>
                    </label>
                  )}
                </div>
              )}

              {/* Fenêtre modale de sélection dans la galerie de modèles */}
              {isCatalogModalOpen && (
                <div
                  className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
                  onClick={() => setIsCatalogModalOpen(false)}
                >
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={`Galerie de modèles — ${selectedCakeCategory}`}
                    onClick={(e) => e.stopPropagation()}
                    className="bg-white rounded-3xl w-full max-w-4xl max-h-[88vh] flex flex-col shadow-2xl border border-purple-100 overflow-hidden"
                  >
                    {/* En-tête de la fenêtre */}
                    <div className="px-5 sm:px-7 py-4 border-b border-purple-100 flex items-center justify-between gap-3 shrink-0 bg-white">
                      <div>
                        <h4 className="text-base sm:text-lg font-extrabold text-gray-900">
                          Galerie de modèles — {selectedCakeCategory}
                        </h4>
                        <p className="text-xs text-gray-500">
                          {cakesForSelectedCategory.length} modèle{cakesForSelectedCategory.length > 1 ? 's' : ''} disponible{cakesForSelectedCategory.length > 1 ? 's' : ''} · Sélectionnez un modèle puis cliquez sur Confirmer
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsCatalogModalOpen(false)}
                        aria-label="Fermer la galerie"
                        className="w-9 h-9 rounded-full bg-purple-50 hover:bg-purple-100 text-gray-700 flex items-center justify-center transition cursor-pointer shrink-0"
                      >
                        <X size={18} />
                      </button>
                    </div>

                    {/* Grille défilable */}
                    <div className="flex-1 overflow-y-auto p-4 sm:p-6 [scrollbar-gutter:stable] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-purple-50 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-thumb]:bg-purple-300 hover:[&::-webkit-scrollbar-thumb]:bg-[#581C87] [&::-webkit-scrollbar-thumb]:rounded-full">
                      {cakesForSelectedCategory.length > 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                          {cakesForSelectedCategory.map((cake) => {
                            const isSelected = draftCatalogCake === cake.name;
                            return (
                              <div
                                key={cake.id}
                                onClick={() => setDraftCatalogCake(cake.name)}
                                className={`group relative rounded-none overflow-hidden border-2 cursor-pointer transition-all bg-white ${isSelected
                                  ? 'border-[#C20A0A] shadow-lg ring-2 ring-[#C20A0A]/25 scale-[1.01]'
                                  : 'border-gray-200 hover:border-purple-300'
                                  }`}
                              >
                                <div className="relative aspect-square w-full overflow-hidden bg-gray-100">
                                  <ImageWithFallback
                                    src={cake.image}
                                    alt={cake.name}
                                    loading="lazy"
                                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                  {isSelected && (
                                    <div className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-[#C20A0A] text-white flex items-center justify-center shadow-md">
                                      <Check size={15} strokeWidth={3} />
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-center py-10 bg-purple-50/40 rounded-2xl border border-purple-100 p-6">
                          <p className="text-xs text-gray-600 font-medium mb-3">
                            Aucun modèle pré-enregistré dans la sous-catégorie « {selectedCakeCategory} » pour le moment.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setIsCatalogModalOpen(false);
                              setModelType('upload');
                              document.getElementById('cake-photo-upload')?.click();
                            }}
                            className="px-5 py-2.5 rounded-lg bg-[#581C87] text-white text-xs font-bold hover:bg-[#6B21A8] transition cursor-pointer"
                          >
                            Charger votre propre modèle
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Pied de la fenêtre : Annuler / Confirmer */}
                    <div className="px-5 sm:px-7 py-4 border-t border-purple-100 bg-white flex items-center justify-between gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsCatalogModalOpen(false)}
                        className="px-5 py-2.5 rounded-full border border-gray-300 hover:bg-gray-100 text-gray-700 text-xs sm:text-sm font-bold transition cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="button"
                        disabled={!draftCatalogCake}
                        onClick={() => {
                          if (!draftCatalogCake) return;
                          setModelType('catalog');
                          setSelectedCatalogCake(draftCatalogCake);
                          setHasConfirmedCatalogModel(true);
                          clearFieldError('modelSelection');
                          const chosen = cakesForSelectedCategory.find((c) => c.name === draftCatalogCake);
                          if (chosen?.flavorKey && !selectedFlavorKey) {
                            setSelectedFlavorKey(chosen.flavorKey);
                          }
                          setIsCatalogModalOpen(false);
                        }}
                        className="px-7 py-2.5 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] text-xs sm:text-sm font-extrabold shadow-md transition cursor-pointer disabled:opacity-40 flex items-center gap-2"
                      >
                        <Check size={16} strokeWidth={2.5} />
                        <span>Confirmer</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* POINT 4 (OU 2 EN MODE ARZANIER) : SUPPLÉMENT (OPTIONNEL)                 */}
          {/* ========================================================================= */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-purple-100 shadow-sm space-y-4">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-gray-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-purple-100 text-[#581C87] text-xs font-black flex items-center justify-center">
                  {isSignatureArzanier ? 2 : 4}
                </span>
                Supplément <span className="font-light text-gray-500 text-xs sm:text-sm">non obligatoire</span>
              </h3>

            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* 1. Pâte à sucre : 2 500 F / part */}
              <label
                className={`p-3.5 px-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${suppSugarPaste
                  ? 'border-[#581C87] bg-purple-50/70 shadow-xs'
                  : 'border-gray-200 hover:border-purple-200 bg-white'
                  }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={suppSugarPaste}
                    onChange={(e) => setSuppSugarPaste(e.target.checked)}
                    className="w-4 h-4 accent-[#581C87] rounded cursor-pointer"
                  />
                  <div>
                    <span className="block text-xs sm:text-sm font-bold text-gray-900">
                      Pâte à sucre
                    </span>
                    <span className="block text-[11px] text-gray-500">
                      2 500 F × {effectivePartsCount} parts
                    </span>
                  </div>
                </div>
                <span className="text-xs font-black text-[#C20A0A] shrink-0">
                  +{(SUPPLEMENT_PRICES.sugarPastePerPart * effectivePartsCount).toLocaleString('fr-FR')} FCFA
                </span>
              </label>

              {/* 2. Alcool : 1 000 F */}
              <label
                className={`p-3.5 px-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${suppAlcohol
                  ? 'border-[#581C87] bg-purple-50/70 shadow-xs'
                  : 'border-gray-200 hover:border-purple-200 bg-white'
                  }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={suppAlcohol}
                    onChange={(e) => setSuppAlcohol(e.target.checked)}
                    className="w-4 h-4 accent-[#581C87] rounded cursor-pointer"
                  />
                  <span className="text-xs sm:text-sm font-bold text-gray-900">Alcool</span>
                </div>
                <span className="text-xs font-black text-[#C20A0A] shrink-0">+1 000 FCFA</span>
              </label>

              {/* 3. Images comestibles : 5 000 F (exclusif avec Images non comestibles) */}
              <label
                className={`p-3.5 px-4 rounded-xl border transition-all flex items-center justify-between gap-3 ${suppNonEdibleImage
                  ? 'border-gray-200 bg-gray-100/70 opacity-50 cursor-not-allowed'
                  : suppEdibleImage
                    ? 'border-[#C20A0A] bg-red-50/40 shadow-xs cursor-pointer'
                    : 'border-gray-200 hover:border-purple-200 bg-white cursor-pointer'
                  }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={suppEdibleImage}
                    disabled={suppNonEdibleImage}
                    onChange={(e) => {
                      if (suppNonEdibleImage) return;
                      const checked = e.target.checked;
                      setSuppEdibleImage(checked);
                      if (checked) setSuppNonEdibleImage(false);
                    }}
                    className="w-4 h-4 accent-[#C20A0A] rounded cursor-pointer disabled:cursor-not-allowed"
                  />
                  <div>
                    <span className="block text-xs sm:text-sm font-bold text-gray-900">
                      Images comestibles
                    </span>
                    {suppNonEdibleImage && (
                      <span className="block text-[10px] text-gray-500">
                        Désactivez « Images non comestibles » pour choisir
                      </span>
                    )}
                  </div>
                </div>
                <span className="text-xs font-black text-[#C20A0A] shrink-0">+5 000 FCFA</span>
              </label>

              {/* 4. Images non comestibles : 1 500 F (exclusif avec Images comestibles) */}
              <label
                className={`p-3.5 px-4 rounded-xl border transition-all flex items-center justify-between gap-3 ${suppEdibleImage
                  ? 'border-gray-200 bg-gray-100/70 opacity-50 cursor-not-allowed'
                  : suppNonEdibleImage
                    ? 'border-[#C20A0A] bg-red-50/40 shadow-xs cursor-pointer'
                    : 'border-gray-200 hover:border-purple-200 bg-white cursor-pointer'
                  }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={suppNonEdibleImage}
                    disabled={suppEdibleImage}
                    onChange={(e) => {
                      if (suppEdibleImage) return;
                      const checked = e.target.checked;
                      setSuppNonEdibleImage(checked);
                      if (checked) setSuppEdibleImage(false);
                    }}
                    className="w-4 h-4 accent-[#C20A0A] rounded cursor-pointer disabled:cursor-not-allowed"
                  />
                  <div>
                    <span className="block text-xs sm:text-sm font-bold text-gray-900">
                      Images non comestibles
                    </span>
                    {suppEdibleImage && (
                      <span className="block text-[10px] text-gray-500">
                        Désactivez « Images comestibles » pour choisir
                      </span>
                    )}
                  </div>
                </div>
                <span className="text-xs font-black text-[#C20A0A] shrink-0">+1 500 FCFA</span>
              </label>
            </div>

            {(suppEdibleImage || suppNonEdibleImage) && (
              <div className="mt-4 p-4 sm:p-5 rounded-2xl bg-[#FDF8F2] border border-[#F8BE40]/70 space-y-4">
                <div>
                  <p className="text-xs sm:text-sm font-extrabold text-[#2B1204]">
                    Image à imprimer ({suppEdibleImage ? 'Image comestible' : 'Image non comestible'})
                  </p>
                  <p className="text-[11px] text-[#2B1204]/70 mt-0.5">
                    Chargez votre visuel et/ou précisez les informations de l’image à imprimer sur le gâteau.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                  <div>
                    <label className="block text-xs font-bold text-[#2B1204] mb-1.5">
                      Charger l’image à imprimer
                    </label>
                    {printImagePreview ? (
                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-[#5DBA68]">
                        <img
                          src={printImagePreview}
                          alt="Aperçu image à imprimer"
                          className="w-16 h-16 rounded-lg object-cover shrink-0 border border-gray-100"
                        />
                        <div className="flex flex-col gap-1.5 min-w-0">
                          <label
                            htmlFor="cake-print-image-upload"
                            className="text-xs font-bold text-[#581C87] hover:underline cursor-pointer"
                          >
                            Changer l’image
                          </label>
                          <button
                            type="button"
                            onClick={() => setPrintImagePreview(null)}
                            className="text-left text-[11px] font-bold text-[#C20A0A] hover:underline cursor-pointer"
                          >
                            Supprimer
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label
                        htmlFor="cake-print-image-upload"
                        className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 border-dashed border-[#F8BE40] bg-white hover:bg-[#FDF6EC] transition cursor-pointer text-center ${uploadingPrintImage ? 'pointer-events-none opacity-70' : ''}`}
                      >
                        {uploadingPrintImage ? (
                          <Loader2 size={18} className="text-[#2B1204] mb-1 animate-spin" />
                        ) : (
                          <Upload size={18} className="text-[#2B1204] mb-1" />
                        )}
                        <span className="text-xs font-bold text-[#2B1204]">
                          {uploadingPrintImage ? 'Envoi en cours...' : 'Importer une image'}
                        </span>
                        <span className="text-[10px] text-[#2B1204]/60 mt-0.5">
                          PNG, JPG jusqu’à 10 Mo
                        </span>
                      </label>
                    )}
                    <input
                      id="cake-print-image-upload"
                      type="file"
                      accept="image/*"
                      onChange={handlePrintImageUpload}
                      className="hidden"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cake-print-image-notes"
                      className="block text-xs font-bold text-[#2B1204] mb-1.5"
                    >
                      Informations sur l’image à imprimer
                    </label>
                    <textarea
                      id="cake-print-image-notes"
                      rows={3}
                      value={printImageNotes}
                      onChange={(e) => setPrintImageNotes(e.target.value)}
                      placeholder="Ex : Logo d’entreprise, personnage Spider-Man, photo centrée avec contour doré..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:border-[#F8BE40] bg-white text-xs text-[#2B1204] outline-none resize-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ========================================================================= */}
          {/* POINT 5 (OU 3 EN MODE ARZANIER) : MESSAGE À ÉCRIRE SUR LE GÂTEAU          */}
          {/* ========================================================================= */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-purple-100 shadow-sm">
            <h3 className="text-base sm:text-lg font-extrabold text-gray-900 mb-2 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-purple-100 text-[#581C87] text-xs font-black flex items-center justify-center">
                {isSignatureArzanier ? 3 : 5}
              </span>
              Message à écrire sur le gâteau
            </h3>


            <input
              id="field-cakeInscriptionMessage"
              type="text"
              value={cakeInscriptionMessage}
              onChange={(e) => setCakeInscriptionMessage(e.target.value)}
              placeholder="Ex : « Joyeux Anniversaire Sarah », « Vive les Mariés », « Félicitations »..."
              className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 focus:border-[#581C87] focus:ring-2 focus:ring-purple-200 outline-none text-sm bg-white"
            />
          </div>

          {/* ========================================================================= */}
          {/* RÉCAPITULATIF DU MONTANT TOTAL & AJOUT AU PANIER                          */}
          {/* ========================================================================= */}
          {!isPlus20Selected && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-[#C20A0A]/25 shadow-lg space-y-4">
              <div className="space-y-2 text-xs sm:text-sm text-gray-700">
                <div className="flex justify-between">
                  <span>Prix du gâteau :</span>
                  <span className="font-bold text-[#C20A0A]">{baseCakePrice.toLocaleString('fr-FR')} FCFA</span>
                </div>

                {suppEdibleImage && (
                  <div className="flex justify-between text-gray-800">
                    <span>Images comestibles :</span>
                    <span className="font-bold text-[#C20A0A]">+{edibleImageCost.toLocaleString('fr-FR')} FCFA</span>
                  </div>
                )}

                {suppNonEdibleImage && (
                  <div className="flex justify-between text-gray-800">
                    <span>Images non comestibles :</span>
                    <span className="font-bold text-[#C20A0A]">+{nonEdibleImageCost.toLocaleString('fr-FR')} FCFA</span>
                  </div>
                )}

                {suppAlcohol && (
                  <div className="flex justify-between text-gray-800">
                    <span>Alcool :</span>
                    <span className="font-bold text-[#C20A0A]">+{alcoholCost.toLocaleString('fr-FR')} FCFA</span>
                  </div>
                )}

                {suppSugarPaste && (
                  <div className="flex justify-between text-gray-800">
                    <span>Pâte à sucre (2 500 F × {effectivePartsCount} parts) :</span>
                    <span className="font-bold text-[#C20A0A]">+{sugarPasteCost.toLocaleString('fr-FR')} FCFA</span>
                  </div>
                )}

                <div className="pt-3 border-t border-gray-200 flex items-baseline justify-between">
                  <span className="text-sm sm:text-base font-extrabold text-gray-900">
                    Montant Total :
                  </span>
                  <span className="text-xl sm:text-2xl font-black text-[#C20A0A]">
                    {cakeItemPriceForCart.toLocaleString('fr-FR')} FCFA
                  </span>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleAddToCartAndProceed}
                  disabled={isSubmitting}
                  className="w-full md:w-auto px-8 py-4 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] border-2 border-[#F8BE40] font-black text-sm shadow-xl transition cursor-pointer flex items-center justify-center gap-3 transform hover:scale-[1.01] active:scale-95 shrink-0 disabled:opacity-50"
                >
                  <ShoppingBag size={18} />
                  <span>Passer panier </span>
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
