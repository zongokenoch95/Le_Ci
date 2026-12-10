import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  ArrowLeft,
  Truck,
  Store,
  Calendar,
  Clock,
  Phone,
  MapPin,
  AlertCircle,
  Crown,
  Gift,
  Flower2,
  Check,
  Sparkles,
  CreditCard,
  Loader2,
  ZoomIn,
  X
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import {
  createOrder,
  updatePendingOrder,
  getLoyaltyMember,
  getCustomerMe,
  getProducts,
  redeemLoyaltyPoints,
  LoyaltyMember
} from '../services/api';
import { validateBurkinaPhone } from '../utils/phoneValidation';
import { formatFrenchDate } from '../utils/dateFormat';

interface FlowerBouquet {
  id: string;
  name: string;
  price: number;
  image: string;
  description: string;
}

const DEFAULT_BOUQUET_CATALOG: FlowerBouquet[] = [
  {
    id: 'bouquet-1',
    name: 'Bouquet 1',
    price: 15000,
    image: 'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795879246/Bouquet1.png',
    description: 'Bouquet de fleurs artisanal'
  },
  {
    id: 'bouquet-2',
    name: 'Bouquet 2',
    price: 15000,
    image: 'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795879251/bouquet2.png',
    description: 'Bouquet de fleurs artisanal'
  },
  {
    id: 'bouquet-3',
    name: 'Bouquet 3',
    price: 10000,
    image: 'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795879249/bouquet3.png',
    description: 'Bouquet de fleurs artisanal'
  },
  {
    id: 'bouquet-4',
    name: 'Bouquet 4',
    price: 25000,
    image: 'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795879250/Bouquet4.png',
    description: 'Bouquet de fleurs artisanal'
  },
  {
    id: 'bouquet-5',
    name: 'Bouquet 5',
    price: 25000,
    image: 'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1200/v1795879314/Bouquet5.png',
    description: 'Bouquet de fleurs artisanal'
  }
];

export const Cart: React.FC = () => {
  const { items, removeFromCart, updateQuantity, clearCart, totalItems, totalAmount } = useCart();
  const orderedItems = useMemo(
    () =>
      items
        .map((item, idx) => ({ item, order: item.addedAt ?? idx + 1, idx }))
        .sort((a, b) => a.order - b.order || a.idx - b.idx)
        .map((entry) => entry.item),
    [items]
  );
  const navigate = useNavigate();

  // Chargement des préférences de commande pré-remplies
  const savedPref = useMemo(() => {
    try {
      const p = localStorage.getItem('le_ci_checkout_pref');
      return p ? JSON.parse(p) : null;
    } catch {
      return null;
    }
  }, []);

  // 1. Mode de réception
  const [deliveryType, setDeliveryType] = useState<'livraison' | 'sur_place'>(
    savedPref?.deliveryType || 'livraison'
  );

  // 2. Date et heure — Cadrage des heures de livraison :
  // - Lundi au Samedi : 09h00 à 18h00
  // - Dimanche        : 10h30 à 12h00
  const formatLocalDate = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const formatMinutesToTime = (totalMins: number) =>
    `${String(Math.floor(totalMins / 60)).padStart(2, '0')}:${String(totalMins % 60).padStart(2, '0')}`;

  const getShopDeliveryWindowForDate = (dateStr: string) => {
    const parts = (dateStr || '').split('-').map(Number);
    const d =
      parts.length === 3 && !parts.some(isNaN)
        ? new Date(parts[0], parts[1] - 1, parts[2])
        : new Date();
    const dayOfWeek = d.getDay(); // 0 = Dimanche, 1..6 = Lundi..Samedi
    if (dayOfWeek === 0) {
      return {
        isSunday: true,
        dayLabel: 'Dimanche',
        openTimeDisplay: '10h30',
        closeTimeDisplay: '12h00',
        minDeliveryMinutes: 10 * 60 + 30, // 10h30
        maxDeliveryMinutes: 12 * 60, // 12h00
        minDeliveryTime: '10:30',
        maxDeliveryTime: '12:00'
      };
    }
    return {
      isSunday: false,
      dayLabel: 'Lundi au Samedi',
      openTimeDisplay: '09h00',
      closeTimeDisplay: '18h00',
      minDeliveryMinutes: 9 * 60, // 09h00
      maxDeliveryMinutes: 18 * 60, // 18h00
      minDeliveryTime: '09:00',
      maxDeliveryTime: '18:00'
    };
  };

  const { minDate, defaultTimeForMinDate, todayDateStr } = useMemo(() => {
    const now = new Date();
    const todayStr = formatLocalDate(now);
    const earliest = new Date(now.getTime() + 90 * 60 * 1000); // +1h30 (90 minutes)
    const earliestDateStr = formatLocalDate(earliest);
    // Arrondir aux 5 minutes supérieures pour éviter que l'heure pré-remplie n'expire pendant que le client remplit le formulaire
    const rawEarliestMinutes = earliest.getHours() * 60 + earliest.getMinutes() + (earliest.getSeconds() > 0 ? 1 : 0);
    const earliestMinutes = Math.ceil(rawEarliestMinutes / 5) * 5;
    const todayWindow = getShopDeliveryWindowForDate(todayStr);

    // Si aujourd'hui + 1h30 reste dans la journée et ne dépasse pas (fermeture + 1h30)
    if (earliestDateStr === todayStr && earliestMinutes <= todayWindow.maxDeliveryMinutes) {
      const effectiveMinMins = Math.max(todayWindow.minDeliveryMinutes, earliestMinutes);
      return {
        todayDateStr: todayStr,
        minDate: todayStr,
        defaultTimeForMinDate: formatMinutesToTime(effectiveMinMins)
      };
    }

    // Sinon (commande passée trop tard en soirée / après fermeture), basculer au lendemain dès (ouverture + 1h30)
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const tomorrowStr = formatLocalDate(tomorrow);
    const tomorrowWindow = getShopDeliveryWindowForDate(tomorrowStr);
    return {
      todayDateStr: todayStr,
      minDate: tomorrowStr,
      defaultTimeForMinDate: tomorrowWindow.minDeliveryTime
    };
  }, []);

  const [deliveryDate, setDeliveryDate] = useState<string>(() => {
    if (savedPref?.deliveryDate && savedPref.deliveryDate >= minDate) {
      return savedPref.deliveryDate;
    }
    return minDate;
  });

  const selectedDateWindow = useMemo(
    () => getShopDeliveryWindowForDate(deliveryDate || minDate),
    [deliveryDate, minDate]
  );

  // Liste des créneaux horaires par pas de 30 minutes selon le jour (Lun-Sam: 09h00..18h00, Dimanche: 10h30..12h00)
  const baseTimeOptionsForSelectedDate = useMemo(() => {
    const startMins = selectedDateWindow.isSunday ? 10 * 60 + 30 : 9 * 60;
    const endMins = selectedDateWindow.isSunday ? 12 * 60 : 18 * 60;
    const slots: { value: string; label: string }[] = [];
    for (let m = startMins; m <= endMins; m += 30) {
      const hh = String(Math.floor(m / 60)).padStart(2, '0');
      const mm = String(m % 60).padStart(2, '0');
      slots.push({
        value: `${hh}:${mm}`,
        label: `${hh}:${mm}`
      });
    }
    return slots;
  }, [selectedDateWindow.isSunday]);

  // Heure minimale et maximale autorisées pour la date actuellement sélectionnée
  const { minAllowedTimeForSelectedDate, maxAllowedTimeForSelectedDate } = useMemo(() => {
    const maxTime = selectedDateWindow.maxDeliveryTime;
    if (deliveryDate === todayDateStr) {
      const now = new Date();
      const earliest = new Date(now.getTime() + 90 * 60 * 1000);
      if (formatLocalDate(earliest) === todayDateStr) {
        const earliestMins = earliest.getHours() * 60 + earliest.getMinutes();
        const effectiveMin = Math.min(
          selectedDateWindow.maxDeliveryMinutes,
          Math.max(selectedDateWindow.minDeliveryMinutes, earliestMins)
        );
        return {
          minAllowedTimeForSelectedDate: formatMinutesToTime(effectiveMin),
          maxAllowedTimeForSelectedDate: maxTime
        };
      }
    }
    return {
      minAllowedTimeForSelectedDate: selectedDateWindow.minDeliveryTime,
      maxAllowedTimeForSelectedDate: maxTime
    };
  }, [deliveryDate, todayDateStr, selectedDateWindow]);

  const availableTimeOptions = useMemo(() => {
    if (deliveryDate !== todayDateStr) return baseTimeOptionsForSelectedDate;
    const [minH, minM] = minAllowedTimeForSelectedDate.split(':').map(Number);
    const minMins = minH * 60 + minM;
    const filtered = baseTimeOptionsForSelectedDate.filter((opt) => {
      const [h, m] = opt.value.split(':').map(Number);
      return h * 60 + m >= minMins;
    });
    return filtered.length > 0 ? filtered : baseTimeOptionsForSelectedDate;
  }, [deliveryDate, todayDateStr, baseTimeOptionsForSelectedDate, minAllowedTimeForSelectedDate]);

  const [deliveryTimeSlot, setDeliveryTimeSlot] = useState<string>(() => {
    if (savedPref?.deliveryTimeSlot && /^\d{2}:\d{2}$/.test(savedPref.deliveryTimeSlot)) {
      const [h, m] = savedPref.deliveryTimeSlot.split(':').map(Number);
      const savedMins = h * 60 + m;
      const initWin = getShopDeliveryWindowForDate(
        savedPref?.deliveryDate && savedPref.deliveryDate >= minDate ? savedPref.deliveryDate : minDate
      );
      if (savedMins >= initWin.minDeliveryMinutes && savedMins <= initWin.maxDeliveryMinutes) {
        return savedPref.deliveryTimeSlot;
      }
    }
    return defaultTimeForMinDate;
  });

  // Ajuster automatiquement l'heure sur un créneau valide de la liste déroulante
  useEffect(() => {
    const isValidOption = availableTimeOptions.some((opt) => opt.value === deliveryTimeSlot);
    if (!isValidOption && availableTimeOptions.length > 0) {
      setDeliveryTimeSlot(availableTimeOptions[0].value);
    }
  }, [deliveryDate, availableTimeOptions, deliveryTimeSlot]);

  // 3. Coordonnées de la personne qui reçoit le colis
  const [recipientPhone, setRecipientPhone] = useState<string>(savedPref?.customerPhone || '');
  const [recipientName, setRecipientName] = useState<string>(savedPref?.customerName || '');
  const [backupPhone, setBackupPhone] = useState<string>(savedPref?.backupPhone || '');

  // 4. Lieu de livraison (Quartier uniquement, champ géolocalisation supprimé)
  const [deliveryQuarter, setDeliveryQuarter] = useState<string>(savedPref?.deliveryQuarter || '');

  const [connectedCustomer, setConnectedCustomer] = useState<LoyaltyMember | null>(null);

  // Pré-remplissage automatique depuis le compte client connecté (Compte = Fidélité)
  useEffect(() => {
    getCustomerMe()
      .then((m) => {
        if (!m) return;
        setConnectedCustomer(m);
        setRecipientPhone((prev) => prev || m.phone || '');
        setRecipientName((prev) => prev || m.name || '');
        if (m.default_address) {
          setDeliveryQuarter((prev) => prev || m.default_address || '');
        }
      })
      .catch(() => null);
  }, []);

  // Touche personnelle : Accessoires (Carte de vœux & Bouquets de fleurs issus de la catégorie Accessoires)
  const [hasGreetingCard, setHasGreetingCard] = useState<boolean>(Boolean(savedPref?.hasGreetingCard));
  const [cardMessage, setCardMessage] = useState<string>(savedPref?.cardMessage || '');
  const [greetingCardPrice, setGreetingCardPrice] = useState<number>(200);
  const [greetingCardAvailable, setGreetingCardAvailable] = useState<boolean>(true);
  const [bouquetCatalog, setBouquetCatalog] = useState<FlowerBouquet[]>(DEFAULT_BOUQUET_CATALOG);
  const [hasBouquet, setHasBouquet] = useState<boolean>(Boolean(savedPref?.hasBouquet));
  const [selectedAccessories, setSelectedAccessories] = useState<Record<string, number>>(() => {
    if (savedPref?.selectedAccessories && typeof savedPref.selectedAccessories === 'object') {
      return savedPref.selectedAccessories;
    }
    if (savedPref?.selectedBouquetId) {
      return { [savedPref.selectedBouquetId]: Math.max(1, Number(savedPref?.bouquetQuantity) || 1) };
    }
    return {};
  });

  const updateAccessoryQuantity = (accessoryId: string, delta: number) => {
    setSelectedAccessories((prev) => {
      const current = Math.max(0, Number(prev[accessoryId]) || 0);
      const next = Math.max(0, Math.min(20, current + delta));
      const updated = { ...prev };
      if (next <= 0) {
        delete updated[accessoryId];
      } else {
        updated[accessoryId] = next;
      }
      return updated;
    });
    if (delta > 0) {
      clearFieldError('bouquetSelection');
    }
  };

  useEffect(() => {
    getProducts({ available: true })
      .then((products) => {
        if (!Array.isArray(products)) return;
        const accessoryProducts = products.filter(
          (p) => p.category && /accessoire|bouquet|fleur/i.test(p.category)
        );
        const cardProduct = accessoryProducts.find((p) => /carte\s+de\s+v/i.test(p.name || ''));
        if (cardProduct) {
          setGreetingCardPrice(Math.max(0, Number(cardProduct.price) || 200));
          setGreetingCardAvailable(true);
        }
        const dbAccessories = accessoryProducts
          .filter((p) => !/carte\s+de\s+v/i.test(p.name || ''))
          .map((p) => ({
            id: `db-bouquet-${p.id}`,
            name: p.name,
            price: Number(p.price) || 10000,
            image: p.image || DEFAULT_BOUQUET_CATALOG[0].image,
            description: p.description || ''
          }));
        if (dbAccessories.length > 0) {
          setBouquetCatalog(dbAccessories);
        }
      })
      .catch(() => null);
  }, []);

  // Fidélité
  const [memberInfo, setMemberInfo] = useState<LoyaltyMember | null>(null);
  const [useLoyaltyPoints, setUseLoyaltyPoints] = useState(false);
  const [pointsToUse, setPointsToUse] = useState(0);

  // Notes additionnelles
  const [orderNotes] = useState<string>(savedPref?.notes || '');
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(() => {
    try {
      return localStorage.getItem('le_ci_pending_order_id');
    } catch {
      return null;
    }
  });
  const [activeThumbnails, setActiveThumbnails] = useState<Record<string, string>>({});

  // Sauvegarder en continu les préférences du panier pour permettre un retour arrière sans perte
  useEffect(() => {
    try {
      localStorage.setItem(
        'le_ci_checkout_pref',
        JSON.stringify({
          deliveryType,
          deliveryDate,
          deliveryTimeSlot,
          customerPhone: recipientPhone,
          customerName: recipientName,
          backupPhone,
          deliveryQuarter,
          hasGreetingCard,
          cardMessage,
          hasBouquet,
          selectedAccessories,
          notes: orderNotes
        })
      );
    } catch {}
  }, [
    deliveryType,
    deliveryDate,
    deliveryTimeSlot,
    recipientPhone,
    recipientName,
    backupPhone,
    deliveryQuarter,
    hasGreetingCard,
    cardMessage,
    hasBouquet,
    selectedAccessories,
    orderNotes
  ]);
  const [zoomedImage, setZoomedImage] = useState<{ src: string; alt: string } | null>(null);

  const extractComponentsList = (item: any): string[] => {
    if (Array.isArray(item.composition) && item.composition.length > 0) {
      return item.composition
        .filter((c: any) => c && c.name)
        .map((c: any) => `${c.count ? `${c.count} ` : ''}${c.name}`.trim());
    }
    const rawDesc = String(item.description || '').trim();
    const cleaned = rawDesc
      .replace(/^(Paquet constitué de|Composé de|Assortiment de|Contient)\s*:?\s*/i, '')
      .replace(/\.$/, '');
    const parts = cleaned
      ? cleaned
          .split(/\s*(?:\||\n|,|;|\set\s)\s*/i)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    if (item.flavor && !parts.some((p) => p.toLowerCase().includes(String(item.flavor).toLowerCase()))) {
      parts.push(`Saveur : ${item.flavor}`);
    }
    if (item.portion && !parts.some((p) => p.toLowerCase().includes(String(item.portion).toLowerCase()))) {
      parts.push(`Format : ${item.portion}`);
    }
    return parts;
  };

  // États de soumission et erreurs de validation
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ [key: string]: string }>({});
  const [errorMsg, setErrorMsg] = useState('');

  const setSingleError = (key: string, msg: string, elementId: string) => {
    setFieldErrors({ [key]: msg });
    setErrorMsg(msg);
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
      setErrorMsg('');
    }
  };

  // Recherche automatique membre fidélité (compte connecté ou numéro saisi en livraison)
  const activeLoyaltyPhone =
    deliveryType === 'livraison'
      ? (recipientPhone.trim() || connectedCustomer?.phone || '')
      : (connectedCustomer?.phone || '');

  useEffect(() => {
    const cleanPhone = activeLoyaltyPhone.replace(/\D/g, '').slice(-8);
    if (cleanPhone.length === 8) {
      getLoyaltyMember(cleanPhone)
        .then((m) => {
          setMemberInfo(m);
          if (m && m.name && !recipientName) {
            setRecipientName(m.name);
          }
          const minPts = Math.max(1, Number(m?.settings?.min_points_to_redeem ?? 1));
          const pVal = Math.max(1, Number(m?.settings?.point_value_fcfa ?? 1));
          if (m && m.points >= minPts) {
            const maxPointsByTotal = Math.floor(totalAmount / pVal);
            const availablePoints = Math.min(m.points, maxPointsByTotal);
            setPointsToUse(availablePoints);
          } else {
            setUseLoyaltyPoints(false);
            setPointsToUse(0);
          }
        })
        .catch(() => setMemberInfo(null));
    } else {
      setMemberInfo(null);
      setUseLoyaltyPoints(false);
      setPointsToUse(0);
    }
  }, [activeLoyaltyPhone, totalAmount]);

  // Fidélité Niveau 1 (Option A : points cash configurables ; paliers par nombre de commandes réservés au Niveau 2)
  const loyaltyProgramEnabled = memberInfo?.settings ? Boolean(memberInfo.settings.enabled) : true;
  const isSecondOrder = false;
  const isFifthOrder = false;
  const isTenthOrder = false;
  const effectiveDiscountPercent = 0;
  const safeTotalAmount = Number.isFinite(Number(totalAmount)) ? Number(totalAmount) : 0;
  const tierDiscountAmount = 0;
  const cardDisplayCount = 0;
  const effectiveGreetingCard = hasGreetingCard && greetingCardAvailable;
  const cardSupplement = effectiveGreetingCard ? greetingCardPrice : 0;
  const selectedAccessoryEntries = useMemo(
    () =>
      hasBouquet
        ? bouquetCatalog
            .map((item) => ({ item, quantity: Math.max(0, Number(selectedAccessories[item.id]) || 0) }))
            .filter((entry) => entry.quantity > 0)
        : [],
    [hasBouquet, bouquetCatalog, selectedAccessories]
  );
  const bouquetSupplement = useMemo(
    () => selectedAccessoryEntries.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0),
    [selectedAccessoryEntries]
  );

  const pointValue = Math.max(1, Number(memberInfo?.settings?.point_value_fcfa ?? 1));
  const minPointsToRedeem = Math.max(1, Number(memberInfo?.settings?.min_points_to_redeem ?? 1));
  const amountBeforePoints = Math.max(
    0,
    safeTotalAmount + cardSupplement + bouquetSupplement - tierDiscountAmount
  );
  const maxUsablePoints =
    loyaltyProgramEnabled && memberInfo && memberInfo.points >= minPointsToRedeem
      ? Math.min(memberInfo.points, Math.floor(amountBeforePoints / pointValue))
      : 0;
  const effectivePointsToUse =
    useLoyaltyPoints && maxUsablePoints > 0
      ? Math.min(pointsToUse > 0 ? pointsToUse : maxUsablePoints, maxUsablePoints)
      : 0;
  const loyaltyDiscount = effectivePointsToUse * pointValue;

  // Montant à payer
  const finalAmountToPay = Math.max(0, amountBeforePoints - loyaltyDiscount);

  // Validation du formulaire de panier
  const validateCartCheckout = () => {
    if (!deliveryDate) {
      setSingleError(
        'deliveryDate',
        'Veuillez sélectionner la date souhaitée pour votre commande.',
        'field-cart-date'
      );
      return false;
    }
    if (!deliveryTimeSlot.trim()) {
      setSingleError(
        'deliveryTimeSlot',
        "Veuillez indiquer l'heure souhaitée pour la réception.",
        'field-cart-time'
      );
      return false;
    }

    const now = new Date();
    const currentTodayStr = formatLocalDate(now);
    if (deliveryDate < currentTodayStr) {
      setSingleError(
        'deliveryDate',
        'La date choisie ne peut pas être dans le passé.',
        'field-cart-date'
      );
      return false;
    }

    const timeMatch = deliveryTimeSlot.trim().match(/^(\d{1,2})\s*[:hH]\s*(\d{1,2})?$/);
    if (!timeMatch) {
      setSingleError(
        'deliveryTimeSlot',
        'Veuillez sélectionner une heure valide (ex: 14:30).',
        'field-cart-time'
      );
      return false;
    }
    const chosenHours = parseInt(timeMatch[1], 10);
    const chosenMinutes = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const chosenTotalMinutes = chosenHours * 60 + chosenMinutes;
    const [year, month, day] = deliveryDate.split('-').map(Number);
    const chosenDateTime = new Date(year, month - 1, day, chosenHours, chosenMinutes, 0, 0);
    const dayWindow = getShopDeliveryWindowForDate(deliveryDate);

    // Règle 2 : Pas d'heure de livraison en dessous de l'heure d'ouverture
    if (chosenTotalMinutes < dayWindow.minDeliveryMinutes) {
      setSingleError(
        'deliveryTimeSlot',
        `Livraison ${dayWindow.dayLabel} possible de ${dayWindow.openTimeDisplay} à ${dayWindow.closeTimeDisplay}. L'heure choisie ne peut pas être avant ${dayWindow.openTimeDisplay}.`,
        'field-cart-time'
      );
      return false;
    }

    // Règle 1 : Pas d'heure de livraison au-delà de l'heure de fermeture
    if (chosenTotalMinutes > dayWindow.maxDeliveryMinutes) {
      setSingleError(
        'deliveryTimeSlot',
        `Livraison ${dayWindow.dayLabel} possible de ${dayWindow.openTimeDisplay} à ${dayWindow.closeTimeDisplay}. L'heure choisie ne peut pas dépasser ${dayWindow.closeTimeDisplay}.`,
        'field-cart-time'
      );
      return false;
    }

    // Règle temps réel : Délai minimum de préparation de 1h30 à partir de l'instant présent
    // Appliqué uniquement si la commande est pour aujourd'hui et que (maintenant + 1h30) est avant la fermeture + 1h30
    if (deliveryDate === currentTodayStr) {
      const displayMinDateTime = new Date(now.getTime() + 90 * 60 * 1000);
      const displayMinDateStr = formatLocalDate(displayMinDateTime);
      const displayMinTotalMinutes =
        displayMinDateTime.getHours() * 60 + displayMinDateTime.getMinutes();

      // Si aujourd'hui est déjà trop tard (après 18h00 lun-sam ou 12h00 dim), basculer automatiquement au lendemain
      if (displayMinDateStr !== currentTodayStr || displayMinTotalMinutes > dayWindow.maxDeliveryMinutes) {
        const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        const tomorrowStr = formatLocalDate(tomorrow);
        const tomorrowWin = getShopDeliveryWindowForDate(tomorrowStr);
        setDeliveryDate(tomorrowStr);
        setDeliveryTimeSlot(tomorrowWin.minDeliveryTime);
      } else {
        const minAllowedDateTime = new Date(now.getTime() + 85 * 60 * 1000);
        const nowFormatted = `${String(now.getHours()).padStart(2, '0')}h${String(now.getMinutes()).padStart(2, '0')}`;
        const minFormatted = `${String(displayMinDateTime.getHours()).padStart(2, '0')}h${String(displayMinDateTime.getMinutes()).padStart(2, '0')}`;
        const minFormattedInput = `${String(displayMinDateTime.getHours()).padStart(2, '0')}:${String(displayMinDateTime.getMinutes()).padStart(2, '0')}`;

        if (chosenDateTime.getTime() < minAllowedDateTime.getTime()) {
          const diffMinutes = (displayMinDateTime.getTime() - chosenDateTime.getTime()) / (60 * 1000);
          if (diffMinutes <= 30) {
            setDeliveryTimeSlot(minFormattedInput);
          } else {
            setSingleError(
              'deliveryTimeSlot',
              `La préparation d'une commande prend 1h à 1h30. En commandant à ${nowFormatted}, veuillez choisir une heure à partir de ${minFormatted} (+1h30).`,
              'field-cart-time'
            );
            return false;
          }
        }
      }
    }

    if (deliveryType === 'livraison') {
      const phoneVal = validateBurkinaPhone(recipientPhone);
      if (!phoneVal.isValid) {
        setSingleError(
          'recipientPhone',
          phoneVal.error || 'Veuillez saisir un numéro valide du Burkina Faso (8 chiffres).',
          'field-cart-phone'
        );
        return false;
      }

      if (backupPhone.trim()) {
        const backupVal = validateBurkinaPhone(backupPhone, true);
        if (!backupVal.isValid) {
          setSingleError(
            'backupPhone',
            backupVal.error || 'Numéro de secours invalide (8 chiffres requis).',
            'field-cart-backupPhone'
          );
          return false;
        }
      }
    }

    if (effectiveGreetingCard && !cardMessage.trim()) {
      setSingleError(
        'cardMessage',
        'Veuillez rédiger le mot à inscrire sur la carte de vœux.',
        'field-cart-cardMessage'
      );
      return false;
    }

    if (hasBouquet && selectedAccessoryEntries.length === 0) {
      setSingleError(
        'bouquetSelection',
        'Veuillez sélectionner au moins un accessoire dans le catalogue.',
        'field-cart-bouquetCatalog'
      );
      return false;
    }
    setFieldErrors({});
    setErrorMsg('');
    return true;
  };

  // Soumission et redirection vers le paiement
  const handleProceedToPayment = async () => {
    if (items.length === 0) {
      setErrorMsg('Votre panier est vide.');
      return;
    }
    if (!validateCartCheckout()) {
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const fullDeliveryAddress = deliveryQuarter.trim()
        ? `Quartier: ${deliveryQuarter.trim()}`
        : 'Livraison à domicile (à convenir avec le livreur)';

      const finalNotes = [
        `Mode: ${deliveryType === 'livraison' ? 'Livraison à domicile' : 'Sans livraison (Retrait boutique)'}`,
        `Date souhaitée: ${deliveryDate} (${deliveryTimeSlot})`,
        deliveryType === 'livraison' && recipientPhone.trim()
          ? `Commanditaire: ${recipientPhone.trim()}`
          : '',
        deliveryType === 'livraison' && backupPhone.trim()
          ? `Tél secours: ${backupPhone.trim()}`
          : '',
        deliveryType === 'livraison' ? `Adresse: ${fullDeliveryAddress}` : 'Retrait boutique',
        effectiveGreetingCard ? `Carte de vœux (+${greetingCardPrice}F): « ${cardMessage.trim()} »` : 'Sans carte',
        selectedAccessoryEntries.length > 0
          ? selectedAccessoryEntries
              .map(
                ({ item, quantity }) =>
                  `Bouquet de fleurs (×${quantity}, +${(item.price * quantity).toLocaleString('fr-FR')}F): ${item.name}`
              )
              .join(' | ')
          : '',
        isSecondOrder ? 'Cadeau offert (2ème commande fidélité)' : '',
        isFifthOrder && tierDiscountAmount > 0 ? `Remise 5ème commande (-5%): -${tierDiscountAmount} FCFA` : '',
        isTenthOrder && deliveryType === 'livraison' ? 'Livraison offerte (10ème commande fidélité)' : '',
        useLoyaltyPoints && loyaltyDiscount > 0 ? `Cash fidélité utilisé: -${loyaltyDiscount} FCFA (${effectivePointsToUse} pts)` : '',
        orderNotes.trim() ? `Notes spéciales: ${orderNotes.trim()}` : ''
      ]
        .filter(Boolean)
        .join(' | ');

      const orderItems = orderedItems.map((item) => {
        const isCakeItem = Boolean(
          item.isCake ||
          item.category === 'Gâteaux' ||
          /g[aâ]teau|layer|fraisier/i.test(item.name || '')
        );
        const isCustomCakeItem = String(item.id).startsWith('custom-cake') || !!item.description;
        const safePrice = Number.isFinite(Number(item.numericPrice)) ? Number(item.numericPrice) : 0;
        const safeQty = Math.max(1, Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : 1);
        return {
          id: typeof item.id === 'number' ? item.id : 9999,
          name: item.name,
          price: safePrice,
          quantity: safeQty,
          image: item.image || 'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894778/logo.webp',
          category: item.category || (isCakeItem ? 'Gâteaux' : 'Pâtisserie'),
          portion: item.portion,
          flavor: item.flavor,
          catalogModel: item.catalogModel || (!isCustomCakeItem ? item.name : undefined),
          isCake: isCakeItem,
          description: item.description
        };
      });

      selectedAccessoryEntries.forEach(({ item, quantity }, idx) => {
        orderItems.push({
          id: 9998 - idx,
          name: `Bouquet de fleurs — ${item.name}`,
          price: item.price,
          quantity,
          image: item.image,
          category: 'Accessoires',
          portion: undefined,
          flavor: undefined,
          catalogModel: item.name,
          isCake: false,
          description: item.description
        });
      });

      const orderPayload = {
        customerName:
          deliveryType === 'livraison'
            ? memberInfo?.name || `Client (${recipientPhone.trim()})`
            : memberInfo?.name || 'Client (Retrait boutique)',
        customerPhone: deliveryType === 'livraison' ? recipientPhone.trim() : '',
        items: orderItems,
        montantTotal: Math.max(0, Math.round(finalAmountToPay)),
        modePaiement: 'orange_money',
        notes: finalNotes,
        deliveryType,
        deliveryFee: 0,
        loyaltyPhone: memberInfo?.phone || connectedCustomer?.phone || '',
        hasGreetingCard: effectiveGreetingCard,
        discountAmount: loyaltyDiscount + tierDiscountAmount
      };

      let order;
      const existingPendingId = pendingOrderId || localStorage.getItem('le_ci_pending_order_id');
      if (existingPendingId) {
        try {
          order = await updatePendingOrder(existingPendingId, orderPayload);
        } catch (updateErr: any) {
          if (updateErr?.status === 404 || updateErr?.status === 409) {
            localStorage.removeItem('le_ci_pending_order_id');
            localStorage.removeItem(`le_ci_pending_order_redeemed_${existingPendingId}`);
            setPendingOrderId(null);
            order = await createOrder(orderPayload);
          } else {
            throw updateErr;
          }
        }
      } else {
        order = await createOrder(orderPayload);
      }

      try {
        localStorage.setItem('le_ci_pending_order_id', order.id);
      } catch {}
      setPendingOrderId(order.id);

      const alreadyRedeemed = localStorage.getItem(`le_ci_pending_order_redeemed_${order.id}`) === 'true';
      if (useLoyaltyPoints && effectivePointsToUse > 0 && (memberInfo?.phone || activeLoyaltyPhone) && !alreadyRedeemed) {
        try {
          await redeemLoyaltyPoints({
            phone: memberInfo?.phone || activeLoyaltyPhone,
            pointsToRedeem: effectivePointsToUse,
            orderId: order.id
          });
          localStorage.setItem(`le_ci_pending_order_redeemed_${order.id}`, 'true');
        } catch (e) {
          console.warn('Erreur déduction points (non bloquante):', e);
        }
      }

      // Ne pas vider le panier ici : il sera vidé une fois le paiement réellement validé (ou annulé manuellement)
      navigate(`/paiement/${order.id}`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Erreur lors de la validation de la commande');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen py-10 sm:py-16 bg-[#FAF8F5]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Titre */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>

              <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
                Votre Panier
              </h1>
            </div>

            {items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearCart();
                  localStorage.removeItem('le_ci_checkout_pref');
                  localStorage.removeItem('le_ci_pending_order_id');
                  setPendingOrderId(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-400 hover:text-red-600 transition cursor-pointer self-start sm:self-center"
              >
                <Trash2 size={14} />
                <span>Vider le panier</span>
              </button>
            )}
          </div>
        </div>

        {/* Message d'erreur global si applicable */}
        {errorMsg && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-semibold flex items-center gap-3 shadow-sm"
          >
            <AlertCircle size={20} className="shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </motion.div>
        )}

        {/* État panier vide */}
        {items.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 sm:p-16 text-center border border-purple-100 shadow-sm max-w-xl mx-auto">
            <div className="w-20 h-20 rounded-full bg-purple-50 text-purple-400 flex items-center justify-center mx-auto mb-5">
              <ShoppingBag size={36} />
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900 mb-2">
              Votre panier est vide
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 font-light mb-8 max-w-sm mx-auto leading-relaxed">
              Laissez-vous tenter par nos douceurs artisanales fraîches ou concevez un gâteau d'exception sur-mesure.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to="/catalogue"
                className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] border-2 border-[#F8BE40] text-xs font-extrabold shadow-md transition text-center"
              >
                Explorer nos douceurs
              </Link>
              <Link
                to="/sur-commande"
                className="w-full sm:w-auto px-6 py-3 rounded-full border-2 border-[#F8BE40] text-[#2B1204] hover:bg-[#F8BE40]/15 text-xs font-bold transition text-center"
              >
                Créer un gâteau sur-mesure
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* COLONNE GAUCHE (7 cols) : Image du produit en premier + Formulaire de commande */}
            <div className="lg:col-span-7 space-y-8">
              {/* EN PREMIER DANS LE PANIER : LA CARTE DU PRODUIT SÉLECTIONNÉ */}
              <div className="space-y-4">
                <div className="space-y-5">
                  {orderedItems.map((item) => {
                    const safePrice = Number.isFinite(Number(item.numericPrice)) ? Number(item.numericPrice) : 0;
                    const safeQty = Math.max(1, Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : 1);
                    const mainFallback = item.image || 'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894778/logo.webp';
                    const gallery =
                      Array.isArray(item.images) && item.images.length > 1
                        ? item.images
                        : [mainFallback];
                    const currentMainImage = activeThumbnails[String(item.id)] || gallery[0];
                    const componentsList = extractComponentsList(item);

                    return (
                      <div
                        key={`top-preview-${item.id}`}
                        className="bg-white rounded-3xl border border-[#F6C58E]/70 shadow-sm overflow-hidden"
                      >
                        {/* 1. Photo principale sans gouttières (coins supérieurs = carte, coins inférieurs = rectangulaires) */}
                        <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] max-h-72 overflow-hidden bg-[#FDF8F2] rounded-none">
                          <img
                            src={currentMainImage}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setZoomedImage({ src: currentMainImage, alt: item.name })}
                            className="absolute bottom-3 right-3 px-3.5 py-1.5 rounded-full bg-white/95 hover:bg-white text-[#2B1204] text-xs font-extrabold shadow-md inline-flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <ZoomIn size={13} className="text-[#C20A0A]" />
                            <span>Agrandir</span>
                          </button>
                        </div>

                        <div className="p-4 sm:p-6 space-y-4">
                          {/* 2. Photos secondaires sans titres */}
                          {gallery.length > 1 && (
                            <div className="grid grid-cols-3 gap-2.5">
                              {gallery.slice(0, 3).map((thumbUrl, idx) => {
                                const isSelected = currentMainImage === thumbUrl;
                                return (
                                  <button
                                    key={`${item.id}-thumb-${idx}`}
                                    type="button"
                                    onClick={() =>
                                      setActiveThumbnails((prev) => ({
                                        ...prev,
                                        [String(item.id)]: thumbUrl
                                      }))
                                    }
                                    className={`aspect-[4/3] rounded-xl overflow-hidden bg-[#FDF8F2] transition cursor-pointer ${
                                      isSelected
                                        ? 'border-2 border-[#C20A0A] shadow-sm'
                                        : 'border border-[#F6C58E]/60 hover:border-[#F8BE40]'
                                    }`}
                                  >
                                    <img
                                      src={thumbUrl}
                                      alt=""
                                      className="w-full h-full object-cover"
                                    />
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* 3. Titre & liste simple des composants du produit */}
                          <div className="space-y-2">
                            <h3 className="text-base sm:text-lg font-black text-[#2B1204] leading-snug">
                              {item.name}
                            </h3>

                            {componentsList.length > 0 && (
                              <ul className="space-y-1 text-xs sm:text-sm text-[#2B1204]/85 list-disc pl-5">
                                {componentsList.map((comp, idx) => (
                                  <li key={idx}>{comp}</li>
                                ))}
                              </ul>
                            )}
                          </div>

                          {/* 4. Compteur de quantité + nouveau prix juste à côté + supprimer */}
                          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#F6C58E]/35">
                            <div className="flex items-center gap-3 flex-wrap">
                              <div className="py-1.5 px-3 rounded-full border border-[#F8BE40] bg-[#FDF8F2] flex items-center gap-3 shadow-xs">
                                <button
                                  type="button"
                                  onClick={() => updateQuantity(item.id, -1)}
                                  disabled={safeQty <= 1}
                                  className="w-6 h-6 rounded-full text-[#2B1204] hover:text-[#5DBA68] disabled:opacity-35 disabled:cursor-not-allowed font-bold flex items-center justify-center transition cursor-pointer"
                                  title="Diminuer la quantité"
                                >
                                  <Minus size={13} strokeWidth={2.5} />
                                </button>
                                <span className="font-adapt text-sm font-black text-[#2B1204] min-w-[18px] text-center">
                                  {safeQty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateQuantity(item.id, 1)}
                                  className="w-6 h-6 rounded-full text-[#2B1204] hover:text-[#5DBA68] font-bold flex items-center justify-center transition cursor-pointer"
                                  title="Augmenter la quantité"
                                >
                                  <Plus size={13} strokeWidth={2.5} />
                                </button>
                              </div>

                              <div className="text-[#C20A0A] text-base sm:text-lg font-black">
                                {(safePrice * safeQty).toLocaleString('fr-FR')} FCFA
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeFromCart(item.id)}
                              className="w-10 h-10 rounded-full bg-[#FDF8F2] hover:bg-[#C20A0A] text-[#2B1204] hover:text-white flex items-center justify-center border border-[#F6C58E]/60 transition cursor-pointer shrink-0"
                              title="Retirer cet article"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Lien Ajouter d'autres douceurs déplacé en bas et centré */}
                <div className="flex justify-center pt-1">
                  <Link
                    to="/catalogue"
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#C20A0A] hover:underline"
                  >
                    + Ajouter d'autres douceurs
                  </Link>
                </div>
              </div>

              {/* TOUCHE PERSONNELLE : Une carte ou un bouquet de fleurs */}
              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-purple-100 shadow-sm space-y-4">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-gray-900 flex items-center gap-2">
                    <Sparkles size={18} className="text-[#C20A0A]" />
                    <span>Touche personnelle</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-gray-500 mt-1">
                    Et si vous lui offrez en plus
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Option 1 : Une carte (+200 FCFA) */}
                  <label
                    className={`p-3.5 px-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${hasGreetingCard
                      ? 'border-[#5DBA68] bg-[#5DBA68]/10 shadow-xs'
                      : 'border-gray-200 hover:border-[#F8BE40] bg-white'
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={hasGreetingCard}
                        onChange={(e) => {
                          setHasGreetingCard(e.target.checked);
                          if (!e.target.checked) clearFieldError('cardMessage');
                        }}
                        className="w-4 h-4 accent-[#5DBA68] rounded cursor-pointer"
                      />
                      <span className="text-xs sm:text-sm font-bold text-gray-900">
                        Une carte
                      </span>
                    </div>
                    <span className="text-xs font-extrabold text-[#C20A0A] shrink-0">+{greetingCardPrice.toLocaleString('fr-FR')} FCFA</span>
                  </label>

                  {/* Option 2 : Un bouquet de fleurs */}
                  <label
                    className={`p-3.5 px-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${hasBouquet
                      ? 'border-[#5DBA68] bg-[#5DBA68]/10 shadow-xs'
                      : 'border-gray-200 hover:border-[#F8BE40] bg-white'
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={hasBouquet}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setHasBouquet(checked);
                          if (!checked) {
                            clearFieldError('bouquetSelection');
                          }
                        }}
                        className="w-4 h-4 accent-[#5DBA68] rounded cursor-pointer"
                      />
                      <span className="text-xs sm:text-sm font-bold text-gray-900">
                        Un bouquet de fleurs
                      </span>
                    </div>
                    <span className="text-xs font-extrabold text-[#C20A0A] shrink-0">
                      {bouquetSupplement > 0
                        ? `+${bouquetSupplement.toLocaleString('fr-FR')} F`
                        : 'Catalogue'}
                    </span>
                  </label>
                </div>

                {hasGreetingCard && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="pt-3 border-t border-purple-100"
                  >
                    <label className="block text-xs font-bold text-gray-700 mb-2">
                      Texte à inscrire sur la carte :
                    </label>
                    <textarea
                      id="field-cart-cardMessage"
                      rows={2}
                      value={cardMessage}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCardMessage(val);
                        if (!val.trim()) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            cardMessage: 'Veuillez rédiger le mot à inscrire sur la carte de vœux.'
                          }));
                        } else {
                          clearFieldError('cardMessage');
                        }
                      }}
                      onBlur={() => {
                        if (!cardMessage.trim()) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            cardMessage: 'Veuillez rédiger le mot à inscrire sur la carte de vœux.'
                          }));
                        }
                      }}
                      placeholder="Ex: Joyeux anniversaire ! De la part de toute la famille..."
                      className={`w-full p-3.5 rounded-2xl outline-none text-sm transition ${fieldErrors.cardMessage
                        ? 'border-2 border-[#C20A0A] bg-red-50/20 ring-2 ring-red-200'
                        : cardMessage.trim()
                          ? 'border-2 border-[#5DBA68] bg-emerald-50/20 focus:ring-2 focus:ring-[#5DBA68]/25'
                          : 'border border-gray-200 focus:border-[#F8BE40] focus:ring-2 focus:ring-[#F8BE40]/25'
                        }`}
                    />
                    {fieldErrors.cardMessage && (
                      <p className="text-xs text-red-600 font-bold flex items-center gap-1.5 mt-1.5 animate-pulse">
                        <AlertCircle size={13} className="text-red-500 shrink-0" />
                        <span>{fieldErrors.cardMessage}</span>
                      </p>
                    )}
                  </motion.div>
                )}

                {hasBouquet && (
                  <motion.div
                    id="field-cart-bouquetCatalog"
                    tabIndex={-1}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className={`pt-4 border-t border-purple-100 outline-none ${fieldErrors.bouquetSelection ? 'rounded-2xl p-3 border-2 border-[#C20A0A] bg-red-50/20' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-extrabold text-gray-800">
                        Catalogue de bouquets disponibles *
                      </span>
                      <span className="text-[11px] font-bold text-gray-500">
                        {bouquetCatalog.length} bouquets
                      </span>
                    </div>

                    {fieldErrors.bouquetSelection && (
                      <p className="text-xs text-red-600 font-bold flex items-center gap-1.5 mb-3 animate-pulse">
                        <AlertCircle size={13} className="text-red-500 shrink-0" />
                        <span>{fieldErrors.bouquetSelection}</span>
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-3.5">
                      {bouquetCatalog.map((bouquet) => {
                        const qty = Math.max(0, Number(selectedAccessories[bouquet.id]) || 0);
                        const isSelected = qty > 0;
                        return (
                          <div
                            key={bouquet.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              if (qty === 0) {
                                updateAccessoryQuantity(bouquet.id, 1);
                              }
                            }}
                            onKeyDown={(e) => {
                              if ((e.key === 'Enter' || e.key === ' ') && qty === 0) {
                                e.preventDefault();
                                updateAccessoryQuantity(bouquet.id, 1);
                              }
                            }}
                            className={`group rounded-2xl overflow-hidden border-2 transition-all cursor-pointer bg-white flex flex-col justify-between ${isSelected
                              ? 'border-[#C20A0A] shadow-md ring-2 ring-[#C20A0A]/20'
                              : 'border-gray-200 hover:border-[#F8BE40]'
                              }`}
                          >
                            <div className="relative aspect-square w-full overflow-hidden bg-[#FDF8F2]">
                              <img
                                src={bouquet.image}
                                alt={bouquet.name}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              />
                              {isSelected && (
                                <div className="absolute top-2 right-2 min-w-6 h-6 px-1.5 rounded-full bg-[#C20A0A] text-white text-[11px] font-black flex items-center justify-center shadow tabular-nums">
                                  ×{qty}
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setZoomedImage({ src: bouquet.image, alt: bouquet.name });
                                }}
                                className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-white/90 hover:bg-white text-[#2B1204] shadow flex items-center justify-center cursor-pointer"
                                title="Agrandir"
                              >
                                <ZoomIn size={13} />
                              </button>
                            </div>
                            <div className="p-2.5 sm:p-3 text-center space-y-2">
                              <div>
                                <div className="text-xs sm:text-sm font-extrabold text-[#2B1204] line-clamp-1">
                                  {bouquet.name}
                                </div>
                                <div className="text-xs sm:text-sm font-black text-[#C20A0A] mt-0.5">
                                  {bouquet.price.toLocaleString('fr-FR')} FCFA
                                </div>
                              </div>
                              <div
                                className="inline-flex items-center justify-center gap-1.5 bg-[#FDF8F2] border border-gray-200 rounded-xl p-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => updateAccessoryQuantity(bouquet.id, -1)}
                                  disabled={qty <= 0}
                                  aria-label={`Diminuer ${bouquet.name}`}
                                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white flex items-center justify-center text-[#2B1204] hover:bg-gray-100 disabled:opacity-35 transition cursor-pointer"
                                >
                                  <Minus size={13} />
                                </button>
                                <span className="min-w-[22px] text-center text-xs sm:text-sm font-black text-[#2B1204] tabular-nums">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateAccessoryQuantity(bouquet.id, 1)}
                                  aria-label={`Augmenter ${bouquet.name}`}
                                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white flex items-center justify-center text-[#2B1204] hover:bg-gray-100 transition cursor-pointer"
                                >
                                  <Plus size={13} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </div>

              {/* POINT 1 : MODE DE RÉCEPTION */}
              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-purple-100 shadow-sm">
                <h2 className="text-base sm:text-lg font-extrabold text-gray-900 mb-2 flex items-center gap-2">
                  Mode de réception
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setDeliveryType('livraison')}
                    className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-3 ${deliveryType === 'livraison'
                      ? 'border-[#581C87] bg-purple-50/70 shadow-sm ring-2 ring-[#581C87]/20 text-[#581C87]'
                      : 'border-gray-200 hover:border-purple-200 text-gray-700 bg-white'
                      }`}
                  >
                    <Truck size={22} className="shrink-0 text-[#581C87]" />
                    <div>
                      <div className="font-extrabold text-xs sm:text-sm">Avec livraison</div>

                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryType('sur_place')}
                    className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-3 ${deliveryType === 'sur_place'
                      ? 'border-[#581C87] bg-purple-50/70 shadow-sm ring-2 ring-[#581C87]/20 text-[#581C87]'
                      : 'border-gray-200 hover:border-purple-200 text-gray-700 bg-white'
                      }`}
                  >
                    <Store size={22} className="shrink-0 text-[#581C87]" />
                    <div>
                      <div className="font-extrabold text-xs sm:text-sm">Retrait à la boutique</div>

                    </div>
                  </button>
                </div>
              </div>

              {/* POINT 2 : DATE & HEURE */}
              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-purple-100 shadow-sm">
                <h2 className="text-base sm:text-lg font-extrabold text-gray-900 mb-2 flex items-center gap-2">

                  Date & Heure
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="relative">
                      <button
                        type="button"
                        id="field-cart-date"
                        onClick={() => {
                          const picker = document.getElementById(
                            'cart-reception-date-input'
                          ) as HTMLInputElement | null;
                          if (picker) {
                            if ('showPicker' in HTMLInputElement.prototype) {
                              picker.showPicker();
                            } else {
                              picker.click();
                            }
                          }
                        }}
                        className={`w-full py-3.5 px-4 rounded-2xl flex items-center justify-between text-xs sm:text-sm font-bold transition cursor-pointer shadow-sm ${fieldErrors.deliveryDate
                          ? 'border-2 border-[#C20A0A] bg-red-50/20 text-[#C20A0A] ring-2 ring-red-200'
                          : deliveryDate && deliveryDate >= minDate
                            ? 'border-2 border-[#5DBA68] bg-emerald-50/20 text-[#2B1204]'
                            : 'border border-gray-200 bg-white text-gray-700 hover:border-[#F8BE40]'
                          }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <Calendar
                            size={18}
                            className={deliveryDate ? 'text-[#581C87]' : 'text-gray-400'}
                          />
                          <span className="truncate">
                            {deliveryDate
                              ? `Date : ${formatFrenchDate(deliveryDate)}`
                              : 'Sélectionner votre date de réception'}
                          </span>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-[#581C87] text-white text-[11px] font-extrabold shrink-0">
                          {deliveryDate ? 'Modifier' : 'Choisir'}
                        </span>
                      </button>

                      <input
                        id="cart-reception-date-input"
                        type="date"
                        min={minDate}
                        value={deliveryDate}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDeliveryDate(val);
                          if (!val || val < minDate) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              deliveryDate: 'Veuillez choisir une date valide à partir d’aujourd’hui.'
                            }));
                          } else {
                            clearFieldError('deliveryDate');
                          }
                        }}
                        className="absolute bottom-0 left-0 w-0 h-0 opacity-0 pointer-events-none"
                      />
                    </div>

                    {fieldErrors.deliveryDate && (
                      <p className="text-xs text-red-600 font-bold flex items-center gap-1.5 mt-1.5 animate-pulse">
                        <AlertCircle size={13} className="text-red-500 shrink-0" />
                        <span>{fieldErrors.deliveryDate}</span>
                      </p>
                    )}
                    <span className="block text-[11px] text-gray-500 mt-1">


                    </span>
                  </div>

                  <div>
                    <label
                      htmlFor="field-cart-time"
                      className="block text-xs font-bold text-gray-700 mb-2 flex items-center gap-1.5"
                    >
                      <Clock size={14} className="text-[#581C87]" />
                      Heure souhaitée ({selectedDateWindow.openTimeDisplay} à{' '}
                      {selectedDateWindow.closeTimeDisplay}) *
                    </label>
                    <select
                      id="field-cart-time"
                      value={deliveryTimeSlot}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDeliveryTimeSlot(val);
                        if (!val) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            deliveryTimeSlot: 'Veuillez sélectionner une heure.'
                          }));
                        } else {
                          clearFieldError('deliveryTimeSlot');
                        }
                      }}
                      className={`w-full px-4 py-3.5 rounded-2xl outline-none text-sm font-bold bg-white transition cursor-pointer ${fieldErrors.deliveryTimeSlot
                        ? 'border-2 border-[#C20A0A] bg-red-50/20 ring-2 ring-red-200 text-[#C20A0A]'
                        : deliveryTimeSlot
                          ? 'border-2 border-[#5DBA68] bg-emerald-50/20 text-[#2B1204]'
                          : 'border border-gray-200 focus:border-[#F8BE40] text-gray-900'
                        }`}
                    >
                      {availableTimeOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.deliveryTimeSlot && (
                      <p className="text-xs text-red-600 font-bold flex items-center gap-1.5 mt-1.5 animate-pulse">
                        <AlertCircle size={13} className="text-red-500 shrink-0" />
                        <span>{fieldErrors.deliveryTimeSlot}</span>
                      </p>
                    )}
                    <span className="block text-[11px] text-gray-500 mt-1">
                      ⏱️ Du lundi au samedi : <strong className="text-gray-700">09h à 18h</strong> · Le dimanche : <strong className="text-gray-700">10h30, 11h, 12h</strong>.
                    </span>
                  </div>
                </div>
              </div>

              {/* LIEU DE LIVRAISON (à la suite de Date & Heure, uniquement si Avec livraison) */}
              {deliveryType === 'livraison' && (
                <div
                  className="bg-white rounded-3xl p-6 sm:p-8 border border-purple-100 shadow-sm"
                  id="field-cart-address"
                >
                  <h2 className="text-base sm:text-lg font-extrabold text-gray-900 mb-3">
                    Lieu de livraison
                  </h2>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-2 flex items-center gap-1.5">
                      <MapPin size={14} className="text-[#581C87]" />
                      <span>
                        Quartier <span className="text-[11px] font-light text-gray-400">non obligatoire</span>
                      </span>
                    </label>
                    <input
                      type="text"
                      value={deliveryQuarter}
                      onChange={(e) => setDeliveryQuarter(e.target.value)}
                      placeholder="Ex : Ouaga 2000, Karpala, Patte d'Oie..."
                      className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 focus:border-[#581C87] focus:ring-2 focus:ring-purple-200 outline-none text-sm bg-white transition"
                    />
                  </div>
                </div>
              )}

              {/* COORDONNÉES DE LA PERSONNE QUI COMMANDE (Uniquement si Avec livraison) */}
              {deliveryType === 'livraison' && (
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-purple-100 shadow-sm">
                  <h2 className="text-base sm:text-lg font-extrabold text-gray-900 mb-4">
                    Coordonnées de la personne qui commande
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-2 flex items-center gap-1.5">
                        <Phone size={14} className="text-[#581C87]" />
                        Numéro WhatsApp ou téléphone *
                      </label>
                      <input
                        id="field-cart-phone"
                        type="tel"
                        value={recipientPhone}
                        onChange={(e) => {
                          const val = e.target.value;
                          setRecipientPhone(val);
                          const res = validateBurkinaPhone(val);
                          if (!val.trim()) {
                            clearFieldError('recipientPhone');
                          } else if (!res.isValid) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              recipientPhone: res.error || 'Numéro invalide (8 chiffres du Burkina Faso requis).'
                            }));
                          } else {
                            clearFieldError('recipientPhone');
                          }
                        }}
                        onBlur={() => {
                          const res = validateBurkinaPhone(recipientPhone);
                          if (!res.isValid) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              recipientPhone: res.error || 'Veuillez saisir un numéro valide du Burkina Faso (8 chiffres).'
                            }));
                          }
                        }}
                        placeholder="Ex: 70 00 00 00 ou +226 70 12 34 56"
                        className={`w-full px-4 py-3.5 rounded-2xl outline-none text-sm transition ${fieldErrors.recipientPhone
                          ? 'border-2 border-[#C20A0A] bg-red-50/20 ring-2 ring-red-200'
                          : recipientPhone.trim() && validateBurkinaPhone(recipientPhone).isValid
                            ? 'border-2 border-[#5DBA68] bg-emerald-50/20'
                            : 'border border-gray-200 focus:border-[#F8BE40]'
                          }`}
                      />
                      {fieldErrors.recipientPhone && (
                        <p className="text-xs text-red-600 font-bold flex items-center gap-1.5 mt-1.5 animate-pulse">
                          <AlertCircle size={13} className="text-red-500 shrink-0" />
                          <span>{fieldErrors.recipientPhone}</span>
                        </p>
                      )}

                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-2 flex items-center gap-1.5">
                        <Phone size={14} className="text-[#581C87]" />
                        Second numéro de secours{' '}
                        <span className="text-[11px] font-light text-gray-400">non obligatoire</span>
                      </label>
                      <input
                        id="field-cart-backupPhone"
                        type="tel"
                        value={backupPhone}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBackupPhone(val);
                          if (!val.trim()) {
                            clearFieldError('backupPhone');
                          } else {
                            const res = validateBurkinaPhone(val, true);
                            if (!res.isValid) {
                              setFieldErrors((prev) => ({
                                ...prev,
                                backupPhone: res.error || 'Numéro de secours invalide (8 chiffres requis).'
                              }));
                            } else {
                              clearFieldError('backupPhone');
                            }
                          }
                        }}
                        placeholder="Ex: 70 00 00 00 ou +226 70 12 34 56"
                        className={`w-full px-4 py-3.5 rounded-2xl outline-none text-sm bg-white transition ${fieldErrors.backupPhone
                          ? 'border-2 border-[#C20A0A] bg-red-50/20 ring-2 ring-red-200'
                          : backupPhone.trim() && validateBurkinaPhone(backupPhone, true).isValid
                            ? 'border-2 border-[#5DBA68] bg-emerald-50/20'
                            : 'border border-gray-200 focus:border-[#F8BE40]'
                          }`}
                      />
                      {fieldErrors.backupPhone && (
                        <p className="text-xs text-red-600 font-bold flex items-center gap-1.5 mt-1.5 animate-pulse">
                          <AlertCircle size={13} className="text-red-500 shrink-0" />
                          <span>{fieldErrors.backupPhone}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

            </div>

            {/* COLONNE DROITE (5 cols) : Récapitulatif (Plats choisis avec prix, Carte de vœux si besoin, Montant à payer) */}
            <div className="lg:col-span-5 sticky top-24 space-y-6">
              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-purple-100 shadow-xl">
                <h3 className="text-lg font-extrabold text-gray-900 mb-4 pb-4 border-b border-gray-100 flex items-center justify-between">
                  <span>Récapitulatif</span>
                  <span className="text-xs font-bold text-purple-900 bg-purple-50 px-2.5 py-1 rounded-full">
                    {totalItems} article{totalItems > 1 ? 's' : ''}
                  </span>
                </h3>

                {/* Liste simplifiée du Récapitulatif : plat choisi + prix en rouge + carte de vœux si besoin */}
                <div className="space-y-3 pb-5 border-b border-gray-100">
                  {orderedItems.map((item) => {
                    const safePrice = Number.isFinite(Number(item.numericPrice)) ? Number(item.numericPrice) : 0;
                    const safeQty = Math.max(1, Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : 1);
                    return (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-2xl bg-[#FDF8F2] border border-[#F6C58E]/60 flex items-center justify-between gap-3 text-xs sm:text-sm"
                      >
                        <div className="min-w-0 flex-1 text-[#2B1204] font-extrabold leading-snug">
                          {item.name}
                          {safeQty > 1 && (
                            <span className="text-[#C20A0A] font-black ml-1.5">× {safeQty}</span>
                          )}
                        </div>

                        <div className="font-black text-sm sm:text-base text-[#C20A0A] shrink-0">
                          {(safePrice * safeQty).toLocaleString('fr-FR')} F
                        </div>
                      </div>
                    );
                  })}

                  {effectiveGreetingCard && (
                    <div className="p-3.5 rounded-2xl bg-[#FDF8F2] border border-[#F6C58E]/60 flex items-center justify-between gap-3 text-xs sm:text-sm">
                      <div className="min-w-0 flex-1 text-[#2B1204] font-extrabold">
                        <span>Carte de vœux manuscrite</span>
                      </div>
                      <div className="font-black text-sm sm:text-base text-[#C20A0A] shrink-0">
                        +{greetingCardPrice.toLocaleString('fr-FR')} F
                      </div>
                    </div>
                  )}

                  {selectedAccessoryEntries.map(({ item, quantity }) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-2xl bg-[#FDF8F2] border border-[#F6C58E]/60 flex items-center justify-between gap-3 text-xs sm:text-sm"
                    >
                      <div className="min-w-0 flex-1 text-[#2B1204] font-extrabold truncate">
                        {item.name}
                        {quantity > 1 && (
                          <span className="text-[#C20A0A] font-black ml-1.5">× {quantity}</span>
                        )}
                      </div>
                      <div className="font-black text-sm sm:text-base text-[#C20A0A] shrink-0">
                        +{(item.price * quantity).toLocaleString('fr-FR')} F
                      </div>
                    </div>
                  ))}
                </div>

                {/* Espace Fidélité si reconnu */}
                {memberInfo && (
                  <div className="py-4 border-b border-gray-100 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-purple-900 flex items-center gap-1">
                        <Crown size={14} className="text-amber-500" /> Carte Fidélité ({cardDisplayCount}/10)
                      </span>
                      <span className="font-bold text-[#2B1204] bg-[#FDF8F2] border border-[#F6C58E] px-2 py-0.5 rounded-full">
                        {memberInfo.points || 0} pts ({((memberInfo.points || 0) * pointValue).toLocaleString('fr-FR')} F)
                      </span>
                    </div>

                    {isSecondOrder && (
                      <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-[#F8BE40] text-[#2B1204] text-xs font-bold">
                        🎁 2ème commande : un cadeau surprise offert avec votre commande !
                      </div>
                    )}
                    {isFifthOrder && tierDiscountAmount > 0 && (
                      <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                        🎉 5ème commande : -5% appliqués (-{tierDiscountAmount.toLocaleString('fr-FR')} FCFA)
                      </div>
                    )}
                    {isTenthOrder && deliveryType === 'livraison' && (
                      <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                        🚚 10ème commande : Livraison offerte !
                      </div>
                    )}

                    {maxUsablePoints > 0 && (
                      <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FDF8F2] border border-[#F8BE40]/70 cursor-pointer hover:bg-[#FDF3E3] transition">
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={useLoyaltyPoints}
                            onChange={(e) => {
                              setUseLoyaltyPoints(e.target.checked);
                              if (e.target.checked) {
                                setPointsToUse(maxUsablePoints);
                              }
                            }}
                            className="rounded text-[#581C87] focus:ring-[#F8BE40]"
                          />
                          <div className="text-xs leading-tight">
                            <span className="font-extrabold text-[#2B1204] block">
                              Utiliser mes {maxUsablePoints} points cash
                            </span>
                            <span className="text-[11px] text-gray-600">
                              Réduction immédiate dans l’application
                            </span>
                          </div>
                        </div>
                        <span className="font-black text-xs text-emerald-700 shrink-0">
                          -{(maxUsablePoints * pointValue).toLocaleString('fr-FR')} F
                        </span>
                      </label>
                    )}

                    {useLoyaltyPoints && loyaltyDiscount > 0 && (
                      <div className="flex items-center justify-between text-xs font-bold text-emerald-700 px-1">
                        <span>Cash points appliqué ({effectivePointsToUse} pts)</span>
                        <span>-{loyaltyDiscount.toLocaleString('fr-FR')} FCFA</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Montant à payer en rouge */}
                <div className="py-5 flex items-baseline justify-between">
                  <div>
                    <span className="text-xs text-gray-500 uppercase tracking-wider block font-bold">
                      Montant à payer
                    </span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-[#C20A0A]">
                    {finalAmountToPay.toLocaleString('fr-FR')} FCFA
                  </div>
                </div>

                {/* Message d'alerte directement visible au-dessus du bouton Passer au paiement */}
                {errorMsg && (
                  <div className="mb-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-start gap-2.5 animate-pulse">
                    <AlertCircle size={16} className="shrink-0 text-red-600 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Bouton doré Passer au paiement avec bordure dorée (forme pilule) */}
                <button
                  type="button"
                  onClick={handleProceedToPayment}
                  disabled={isSubmitting}
                  className="w-full py-4 px-6 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] border-2 border-[#F8BE40] font-extrabold text-sm shadow-xl shadow-[#F8BE40]/25 transition-all flex items-center justify-center gap-2.5 cursor-pointer transform hover:-translate-y-0.5 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={18} className="animate-spin text-[#2B1204]" />
                      <span>Génération de votre commande...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard size={18} />
                      <span>Passer au paiement</span>
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>

                {/* Badges de réassurance */}
                <div className="mt-6 pt-6 border-t border-gray-100 grid grid-cols-3 gap-2 text-center text-[10px] text-gray-500 font-medium">

                </div>
              </div>

              {/* Bouton continuer mes achats */}
              <div className="text-center">
                <Link
                  to="/catalogue"
                  className="inline-flex items-center gap-2 text-xs font-bold text-[#581C87] hover:underline"
                >
                  <ArrowLeft size={14} />
                  <span>Continuer mes achats (ajouter d'autres douceurs)</span>
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal Zoom Image (Agrandir) */}
      {zoomedImage && (
        <div
          onClick={() => setZoomedImage(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl border-2 border-[#F8BE40]"
          >
            <button
              type="button"
              onClick={() => setZoomedImage(null)}
              aria-label="Fermer l'image"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/95 hover:bg-white text-[#2B1204] shadow-md flex items-center justify-center cursor-pointer"
            >
              <X size={18} />
            </button>
            <img
              src={zoomedImage.src}
              alt={zoomedImage.alt}
              className="w-full max-h-[80vh] object-contain bg-[#FDF8F2]"
            />
          </div>
        </div>
      )}
    </div>
  );
};
