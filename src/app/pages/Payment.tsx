import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Clock,
  Copy,
  PhoneCall,
  QrCode,
  ShieldCheck,
  Smartphone,
  AlertTriangle,
  ArrowLeft,
  XCircle,
  Sparkles,
  ExternalLink,
  Crown,
  Gift,
  UserCheck,
  ArrowRight,
  CreditCard,
  Loader2,
  RefreshCw,
  Share2
} from 'lucide-react';
import {
  getOrder,
  getOrderStatus,
  cancelOrder,
  registerLoyaltyMember,
  getLoyaltyMember,
  getLoyaltySettings,
  updateOrderPaymentInfo,
  generateOrderPayToken,
  getCustomerMe,
  Order,
  LoyaltyMember,
  LoyaltySettings
} from '../services/api';
import { getSocket, joinOrder, leaveOrder } from '../services/socket';
import { useCart } from '../context/CartContext';
import { validateBurkinaPhone } from '../utils/phoneValidation';
import { formatOrderSlotFromNotes } from '../utils/dateFormat';
import {
  MobilePaymentActions,
  MERCHANT_PAYMENT_CONFIG,
  MobileOperator
} from '../components/MobilePaymentActions';

export function Payment() {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { clearCart } = useCart();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [selectedOperator, setSelectedOperator] = useState<MobileOperator>(() => {
    try {
      const savedOp = localStorage.getItem(`le_ci_operator_${orderId}`);
      if (savedOp === 'orange' || savedOp === 'moov' || savedOp === 'wave') {
        return savedOp;
      }
    } catch {}
    return 'orange';
  });

  // État de confirmation du paiement piloté par l'URL (?etape=validation) pour que Retour ramène à l'étape 1
  const [payerName, setPayerName] = useState(() => {
    try {
      return localStorage.getItem(`le_ci_payer_name_${orderId}`) || '';
    } catch {
      return '';
    }
  });

  const [payerPhone, setPayerPhone] = useState(() => {
    try {
      return localStorage.getItem(`le_ci_payer_phone_${orderId}`) || '';
    } catch {
      return '';
    }
  });

  const isPaymentConfirmed = searchParams.get('etape') === 'validation';

  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  // État Portail 1 Fidélité
  const [loyaltyMember, setLoyaltyMember] = useState<LoyaltyMember | null>(null);
  const [loyaltySettings, setLoyaltySettings] = useState<LoyaltySettings | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [enrolledSuccess, setEnrolledSuccess] = useState(false);
  const [enrollName, setEnrollName] = useState('');
  const [enrollPhone, setEnrollPhone] = useState('');
  const [editingEnrollPhone, setEditingEnrollPhone] = useState(false);

  // Pré-remplir le nom et le numéro de transfert si le client est déjà reconnu dans le navigateur
  useEffect(() => {
    getCustomerMe()
      .then((m) => {
        if (!m) return;
        setPayerName((prev) => prev || m.name || '');
        setPayerPhone((prev) => prev || m.phone || '');
      })
      .catch(() => null);
  }, []);

  // Vérifier statut fidélité dès que la commande est payée (priorité au numéro de contact saisi au panier)
  useEffect(() => {
    const primaryPhone = order?.loyaltyPhone || order?.customerPhone || order?.payerPhone || '';
    if (order && (order.statut === 'EN_PREPARATION' || order.statut === 'PAYEE' || order.statut === 'PRETE')) {
      const cleanCustomerName =
        order.customerName && !order.customerName.startsWith('Client (')
          ? order.customerName
          : '';
      setEnrollName(cleanCustomerName || order.payerName || '');
      setEnrollPhone(primaryPhone);
      setEditingEnrollPhone(!primaryPhone);

      getLoyaltySettings().then(setLoyaltySettings).catch(() => null);
      if (primaryPhone) {
        getLoyaltyMember(primaryPhone)
          .then(async (m) => {
            if (m) {
              setLoyaltyMember(m);
            } else if (order.payerPhone && order.payerPhone !== primaryPhone) {
              const fallbackMember = await getLoyaltyMember(order.payerPhone).catch(() => null);
              setLoyaltyMember(fallbackMember);
            } else {
              setLoyaltyMember(null);
            }
          })
          .catch(() => setLoyaltyMember(null));
      }
    }
  }, [order?.statut, order?.loyaltyPhone, order?.customerPhone, order?.payerPhone]);

  const handleEnrollLoyalty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollName.trim() || !enrollPhone.trim()) return;
    setEnrolling(true);
    try {
      const res = await registerLoyaltyMember({
        name: enrollName.trim(),
        phone: enrollPhone.trim(),
        orderId: order?.id
      });
      setLoyaltyMember(res.member);
      setEnrolledSuccess(true);
      try {
        localStorage.setItem(
          'le_ci_customer_loyalty',
          JSON.stringify({ phone: res.member.phone, name: res.member.name })
        );
      } catch {}
    } catch (err: any) {
      alert(err.message || 'Erreur lors de l\'inscription');
    } finally {
      setEnrolling(false);
    }
  };

  // Détection navigateurs in-app (TikTok, Instagram, Facebook, etc.)
  const userAgent = typeof window !== 'undefined' ? (window.navigator.userAgent || '') : '';
  const isInAppBrowser = useMemo(() => {
    return /FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|Bytedance|Snapchat|Twitter|Line/i.test(userAgent);
  }, [userAgent]);

  const isAndroid = useMemo(() => /Android/i.test(userAgent), [userAgent]);

  const chromeIntentUrl = useMemo(() => {
    if (typeof window === 'undefined') return '#';
    const urlWithoutProtocol = window.location.href.replace(/^https?:\/\//, '');
    return `intent://${urlWithoutProtocol}#Intent;scheme=https;package=com.android.chrome;end`;
  }, []);

  const codeRef = order?.codeReference || '';
  const amount = order?.montantTotal || 0;

  // Calcul du détail transparent de la commande (Notion 28/10/26 : Pâtisseries, Livraison, Total)
  const itemsSubtotal = useMemo(() => {
    if (!order?.items) return 0;
    return order.items.reduce((acc, it) => acc + (Number(it.price) || 0) * (Number(it.quantity) || 1), 0);
  }, [order]);

  const hasCard = Boolean(order?.notes && order.notes.includes('Carte de vœux'));
  const isDelivery = Boolean(order?.deliveryFee || (order?.notes && (order.notes.includes('Livraison') || order.notes.includes('km'))));
  const cardFee = hasCard ? 200 : 0;
  const calculatedDeliveryFee = order?.deliveryFee !== undefined && order.deliveryFee > 0
    ? order.deliveryFee
    : (isDelivery ? Math.max(0, amount - itemsSubtotal - cardFee) : 0);

  // Extraction structurée des coordonnées de réception depuis order.notes
  const recipientDetails = useMemo(() => {
    const notesStr = order?.notes || '';
    const backupMatch = notesStr.match(/Tél secours:\s*([^|]+)/i);
    const addrMatch = notesStr.match(/Adresse:\s*([^|]+(?:\|\s*Repère:[^|]+)?)/i);
    const dateMatch = notesStr.match(/Date souhaitée:\s*([^|]+)/i);
    return {
      phone: order?.customerPhone || 'Non renseigné',
      backupPhone: backupMatch ? backupMatch[1].trim() : '',
      address: addrMatch ? addrMatch[1].trim() : (isDelivery ? 'Livraison à domicile' : 'Retrait à l\'atelier'),
      dateSlot: dateMatch ? formatOrderSlotFromNotes(dateMatch[1]) : ''
    };
  }, [order, isDelivery]);

  // Extraction structurée des informations produit (Section 1 : Désignation, Saveur, Modèle catalogue, Quantité, Parts si gâteau)
  const parseItemInvoiceInfo = (item: any) => {
    const desc = item.description || item.name || '';
    const isCake = Boolean(
      item.isCake ||
      item.category === 'Gâteaux' ||
      /gâteau|gateau|fraisier|layer|forêt noire|red velvet|number cake|pièce montée|entremet/i.test(item.name || '') ||
      /Format:|parts/i.test(desc)
    );

    const flavorMatch = desc.match(/Saveur:\s*([^|\]]+)/i);
    const modelMatch = desc.match(/Modèle(?:\s*catalogue)?:\s*([^|\]]+)/i);
    const portionMatch = desc.match(/Format:\s*([^|\]]+)/i) || (item.name || '').match(/\(([^)]*parts[^)]*)\)/i);

    const cleanDesignation = (item.name || '').replace(/\s*\[.*\]$/, '');
    const flavor = item.flavor || (flavorMatch ? flavorMatch[1].trim() : (isCake ? 'Recette Signature Lê Ci' : 'Classique artisanale'));
    const catalogModel = item.catalogModel || (modelMatch ? modelMatch[1].replace(/^Modèle catalogue\s*:\s*/i, '').trim() : cleanDesignation);
    const portion = isCake ? (item.portion || (portionMatch ? portionMatch[1].trim() : '6 à 8 parts')) : null;

    const isBouquet = item.category === 'Bouquet de fleurs' || /bouquet/i.test(item.name || '');

    return {
      designation: cleanDesignation,
      flavor,
      catalogModel,
      quantity: item.quantity || 1,
      isCake,
      isBouquet,
      portion,
      image: item.image
    };
  };

  // Syntaxes USSD centralisées
  const activeUssdCode = MERCHANT_PAYMENT_CONFIG[selectedOperator].buildUssd(amount);

  // Chargement initial de la commande
  useEffect(() => {
    if (!orderId) return;

    let isMounted = true;
    getOrder(orderId)
      .then((data) => {
        if (!isMounted) return;
        setOrder(data);
        if (data.modePaiement === 'moov' || data.modePaiement === 'wave' || data.modePaiement === 'orange') {
          setSelectedOperator(data.modePaiement);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error('Erreur chargement commande:', err);
        setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [orderId]);

  // Validation du formulaire de paiement (Étape 1 -> Étape 2) avec validation stricte numéro BF
  const handleConfirmPaymentDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payerPhone.trim()) {
      setPaymentError('Veuillez saisir votre numéro Mobile Money utilisé pour le transfert.');
      return;
    }

    // Validation du numéro de téléphone émetteur (Burkina Faso : 8 chiffres)
    const phoneVal = validateBurkinaPhone(payerPhone);
    if (!phoneVal.isValid) {
      setPaymentError(phoneVal.error || 'Veuillez saisir un numéro de téléphone valide du Burkina Faso (8 chiffres).');
      return;
    }

    const effectivePayerName = payerName.trim() || order?.customerName || 'Client';

    setConfirmingPayment(true);
    setPaymentError('');

    try {
      if (orderId) {
        localStorage.setItem(`le_ci_payer_name_${orderId}`, effectivePayerName);
        localStorage.setItem(`le_ci_payer_phone_${orderId}`, payerPhone.trim());
        localStorage.setItem(`le_ci_operator_${orderId}`, selectedOperator);
        localStorage.setItem(`le_ci_payment_confirmed_${orderId}`, 'true');

        try {
          const res = await updateOrderPaymentInfo(orderId, {
            payerName: effectivePayerName,
            payerPhone: payerPhone.trim(),
            paymentMethod: selectedOperator
          });
          if (res?.order) {
            setOrder(res.order);
          }
        } catch (apiErr) {
          console.warn('API updateOrderPaymentInfo warning (fallback local actif):', apiErr);
        }
        navigate(`/paiement/${orderId}?etape=validation`);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setPaymentError(err.message || 'Erreur lors de la confirmation des coordonnées.');
    } finally {
      setConfirmingPayment(false);
    }
  };

  // Navigation vers OtherPaymentView (/pay/:token) - Point 10 validAuto.md
  const [openingOtherPay, setOpeningOtherPay] = useState(false);
  const handleOpenOtherPayment = async () => {
    if (!orderId) return;
    setOpeningOtherPay(true);
    try {
      const cachedToken = localStorage.getItem(`le_ci_pay_token_${orderId}`);
      if (cachedToken) {
        navigate(`/pay/${cachedToken}`);
        return;
      }
      const res = await generateOrderPayToken(orderId);
      if (res.payToken) {
        navigate(`/pay/${res.payToken}`);
      }
    } catch (err: any) {
      alert(err.message || 'Impossible d\'ouvrir la page de paiement avec un autre numéro');
    } finally {
      setOpeningOtherPay(false);
    }
  };

  // Génération du QR Code Desktop
  useEffect(() => {
    if (!order || !activeUssdCode) return;
    QRCode.toDataURL(activeUssdCode, { width: 220, margin: 2, color: { dark: '#111827', light: '#ffffff' } })
      .then(setQrCodeDataUrl)
      .catch(console.error);
  }, [order, activeUssdCode]);

  // Écoute WebSockets temps réel + Polling 3s
  useEffect(() => {
    if (!orderId) return;

    joinOrder(orderId);
    const socket = getSocket();

    const handleStatusChanged = (data: { orderId: string; statut: any; order: Order }) => {
      if (data.orderId === orderId && data.order) {
        setOrder(data.order);
      }
    };

    socket.on('order:status_changed', handleStatusChanged);

    // Polling de secours toutes les 3s
    const pollInterval = setInterval(() => {
      if (order && order.statut === 'EN_ATTENTE_DE_PAIEMENT') {
        getOrderStatus(orderId)
          .then((res) => {
            if (res.statut !== order.statut) {
              setOrder(res.order);
            }
          })
          .catch(() => { });
      }
    }, 3000);

    return () => {
      leaveOrder(orderId);
      socket.off('order:status_changed', handleStatusChanged);
      clearInterval(pollInterval);
    };
  }, [orderId, order]);

  const handleCancel = async () => {
    if (!orderId || !window.confirm('Voulez-vous vraiment annuler cette commande ?')) return;
    setCancelling(true);
    try {
      const res = await cancelOrder(orderId);
      setOrder(res.order);
    } catch (e: any) {
      alert(e.message || 'Erreur lors de l\'annulation');
    } finally {
      setCancelling(false);
    }
  };

  const isPaid = Boolean(
    order && (order.statut === 'EN_PREPARATION' || order.statut === 'PAYEE' || order.statut === 'PRETE')
  );
  const isCancelled = Boolean(order && order.statut === 'ANNULEE');

  const clearedCartForOrderRef = useRef<string | null>(null);

  // Vider le panier une seule fois lorsque le paiement est confirmé ; libérer le brouillon si annulée/expirée
  useEffect(() => {
    if (!order?.id) return;
    if (isPaid) {
      if (clearedCartForOrderRef.current === order.id) return;
      clearedCartForOrderRef.current = order.id;
      try {
        const pendingId = localStorage.getItem('le_ci_pending_order_id');
        if (!pendingId || pendingId === order.id) {
          clearCart();
          localStorage.removeItem('le_ci_checkout_pref');
          localStorage.removeItem('le_ci_pending_order_id');
          localStorage.removeItem(`le_ci_pending_order_redeemed_${order.id}`);
        }
      } catch {}
    } else if (isCancelled) {
      try {
        const pendingId = localStorage.getItem('le_ci_pending_order_id');
        if (pendingId === order.id) {
          localStorage.removeItem('le_ci_pending_order_id');
          localStorage.removeItem(`le_ci_pending_order_redeemed_${order.id}`);
        }
      } catch {}
    }
  }, [order?.id, isPaid, isCancelled, clearCart]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-[#581C87] border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-600 font-medium">Chargement des détails de paiement...</p>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#FAF8F5]">
        <div className="bg-white p-8 rounded-3xl shadow-xl max-w-md text-center border border-purple-100">
          <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">Commande introuvable</h2>
          <p className="text-gray-600 mb-6 text-sm font-light">Cette commande n'existe pas ou a expiré.</p>
          <button
            onClick={() => navigate('/catalogue')}
            className="w-full py-3.5 bg-[#581C87] hover:bg-[#6B21A8] text-white font-bold rounded-full transition shadow-md"
          >
            Retour au Catalogue
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-[#FDFBF7] to-[#F5F0E6] text-gray-900">
      <div className="max-w-3xl mx-auto">

        <AnimatePresence mode="wait">

          {/* ========================================================================= */}
          {/* ÉCRAN SUCCÈS : COMMANDE PAYÉE & VALIDÉE */}
          {/* ========================================================================= */}
          {isPaid && (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="bg-white rounded-3xl p-8 sm:p-10 shadow-[0_14px_44px_rgba(43,18,4,0.12)] border border-black/5 text-center relative overflow-hidden"
            >

              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', damping: 12, delay: 0.1 }}
                className="w-20 h-20 bg-[#5DBA68]/15 text-[#5DBA68] rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-[#5DBA68]/15"
              >
                <CheckCircle2 size={48} />
              </motion.div>



              <h1 className="text-3xl font-extrabold text-[#5DBA68] mb-2">Paiement réussi avec succès !</h1>
              <p className="text-gray-600 max-w-lg mx-auto mb-8 text-sm font-light">
                Votre commande est confirmée et en cours de préparation . Un livreur vous contactera sous peu..
              </p>

              {/* Programme de Fidélité */}
              <div className="max-w-lg mx-auto mb-8">
                {loyaltyMember ? (
                  <div className="bg-gradient-to-br from-[#111827] to-[#1F2937] text-white p-6 rounded-3xl border border-white/10 shadow-[0_12px_32px_rgba(17,24,39,0.28)] text-left relative overflow-hidden">
                    <h3 className="text-lg font-black text-white mb-1 flex items-center gap-2">
                      <Crown size={18} className="text-[#F8BE40] shrink-0" />
                      <span>{enrolledSuccess ? '🎉 Inscription Réussie !' : 'Commande enregistrée sur votre carte !'}</span>
                    </h3>
                    <p className="text-xs text-gray-300 mb-4">
                      Progression actuelle :{' '}
                      <strong className="text-[#F8BE40] text-sm">
                        {loyaltyMember.orders_count > 0 && loyaltyMember.orders_count % 10 === 0
                          ? 10
                          : loyaltyMember.orders_count % 10}{' '}
                        / 10
                      </strong>{' '}
                      commandes.
                    </p>

                    <button
                      type="button"
                      onClick={() => {
                        try {
                          localStorage.setItem('le_ci_customer_loyalty', JSON.stringify({
                            phone: loyaltyMember.phone,
                            name: loyaltyMember.name
                          }));
                        } catch {}
                        navigate('/fidelite', { state: { member: loyaltyMember } });
                      }}
                      className="w-full py-2.5 px-4 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] font-extrabold text-xs shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Gift size={16} />
                      <span>Accéder à mon Espace Fidélité</span>
                      <ArrowRight size={15} />
                    </button>
                  </div>
                ) : (
                  <div className="bg-white p-6 rounded-3xl border border-black/5 shadow-[0_10px_30px_rgba(43,18,4,0.1)] text-left relative overflow-hidden">


                    <h3 className="text-lg font-black text-gray-900 mb-1">
                      Rejoignez notre Club de Fidélité !
                    </h3>
                    <p className="text-xs text-gray-600 mb-4">
                      Cumulez vos commandes : <strong className="text-[#581C87]">un cadeau offert à la 2ème commande</strong>, <strong className="text-[#581C87]">-5% sur la 5ème</strong>, <strong className="text-[#581C87]">livraison offerte à la 10ème</strong>, et <strong className="text-[#581C87]">100 points (= 100 FCFA)</strong> offerts par 10 000 FCFA dépensés.
                    </p>

                    <form onSubmit={handleEnrollLoyalty} className="space-y-3">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                          Nom d'utilisateur
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Ex: Aminata Ouédraogo"
                          value={enrollName}
                          onChange={(e) => setEnrollName(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5DBA68]"
                        />
                      </div>

                      {!editingEnrollPhone && enrollPhone ? (
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-black/5 text-[11px] text-gray-600">
                          <span>
                            Compte lié au numéro :{' '}
                            <strong className="text-[#2B1204] font-bold">{enrollPhone}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditingEnrollPhone(true)}
                            className="text-[11px] font-bold text-[#581C87] hover:underline cursor-pointer shrink-0"
                          >
                            Modifier
                          </button>
                        </div>
                      ) : (
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                            Numéro de téléphone (identifiant)
                          </label>
                          <input
                            type="tel"
                            required
                            placeholder="Ex: 76 00 00 00"
                            value={enrollPhone}
                            onChange={(e) => setEnrollPhone(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5DBA68]"
                          />
                        </div>
                      )}

                      <p className="text-[11px] text-gray-500">
                        Vous pourrez ajouter un mot de passe plus tard dans votre espace fidélité pour le sécuriser.
                      </p>

                      <button
                        type="submit"
                        disabled={enrolling}
                        className="w-full py-3 px-4 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] font-extrabold text-xs shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <UserCheck size={16} />
                        <span>{enrolling ? 'Inscription en cours...' : `M'inscrire`}</span>
                      </button>
                    </form>
                  </div>
                )}
              </div>

              {/* Récapitulatif ticket (Reçu officiel en 3 sections) */}
              <div className="bg-[#FAF8F5] rounded-2xl p-6 border border-black/5 shadow-[0_8px_24px_rgba(43,18,4,0.08)] text-left max-w-lg mx-auto mb-8 space-y-5">
                <div className="flex justify-between items-center text-xs pb-3 border-b border-gray-200">
                  <span className="font-mono font-bold text-gray-700">Commande {order.id}</span>
                  <span className="font-mono font-bold text-[#581C87] bg-purple-100 px-2.5 py-0.5 rounded-full">Réf : {order.codeReference}</span>
                </div>

                {/* SECTION 1 : Désignation, Saveur, Modèle catalogue, Quantité, Parts (si gâteau) */}
                <div className="space-y-2.5">
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-[#581C87]">
                    1. Détails de la pâtisserie commandée
                  </h4>
                  {order.items && order.items.map((item, idx) => {
                    const info = parseItemInvoiceInfo(item);
                    return (
                      <div key={idx} className="p-3 rounded-xl bg-white border border-purple-100 text-xs space-y-1">
                        <div className="font-extrabold text-gray-900">{info.designation}</div>
                        {!info.isBouquet && (
                          <div className="text-gray-600"><span className="font-semibold text-gray-700">Saveur :</span> {info.flavor}</div>
                        )}
                        <div className="text-gray-600"><span className="font-semibold text-gray-700">Modèle du catalogue :</span> {info.catalogModel}</div>
                        <div className="flex flex-wrap gap-4 pt-1 text-gray-800 font-bold">
                          <span>Quantité : {info.quantity}</span>
                          {info.isCake && info.portion && (
                            <span className="text-[#581C87]">Nombre de parts : {info.portion}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* SECTION 2 : Prix des pâtisseries, Carte de vœux, Montant total */}
                <div className="pt-3 border-t border-gray-200 space-y-1.5 text-xs sm:text-sm">
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-[#581C87] mb-2">
                    2. Récapitulatif financier
                  </h4>
                  <div className="flex justify-between py-0.5">
                    <span className="text-gray-600">Prix des pâtisseries :</span>
                    <span className="font-bold text-gray-900">{itemsSubtotal.toLocaleString('fr-FR')} FCFA</span>
                  </div>
                  {hasCard && (
                    <div className="flex justify-between py-0.5">
                      <span className="text-gray-600">Carte de vœux :</span>
                      <span className="font-bold text-[#581C87]">+200 FCFA</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-gray-200 font-black text-sm sm:text-base">
                    <span className="text-gray-900">Montant total :</span>
                    <span className="text-emerald-700">{amount.toLocaleString('fr-FR')} FCFA</span>
                  </div>
                </div>

                {/* SECTION 3 : Coordonnées de la personne qui commande */}
                <div className="pt-3 border-t border-gray-200 space-y-1 text-xs">
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-[#581C87] mb-1.5">
                    3. Coordonnées de la personne qui commande
                  </h4>
                  <div className="text-gray-700">
                    <span className="font-semibold">Téléphone / WhatsApp :</span> {recipientDetails.phone}
                  </div>
                  {recipientDetails.backupPhone && (
                    <div className="text-gray-700">
                      <span className="font-semibold">Second numéro de secours :</span> {recipientDetails.backupPhone}
                    </div>
                  )}
                  <div className="text-gray-700">
                    <span className="font-semibold">Lieu / Réception :</span> {recipientDetails.address}
                  </div>
                  {recipientDetails.dateSlot && (
                    <div className="text-gray-700">
                      <span className="font-semibold">Date & Heure :</span> {recipientDetails.dateSlot}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => navigate('/catalogue')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] text-xs font-extrabold shadow-md transition cursor-pointer"
                >
                  <ArrowLeft size={16} />
                  <span>Retourner à mes achats</span>
                </button>
              </div>
            </motion.div>
          )}

          {/* ========================================================================= */}
          {/* ÉCRAN ANNULATION / EXPIRATION */}
          {/* ========================================================================= */}
          {isCancelled && (
            <motion.div
              key="cancelled"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-3xl p-8 sm:p-10 shadow-2xl border-2 border-[#F8BE40] text-center font-fredoka"
            >
              <div className="w-20 h-20 bg-red-100 text-[#C20A0A] rounded-full flex items-center justify-center mx-auto mb-6">
                <XCircle size={48} />
              </div>
              <h1 className="font-adapt text-2xl font-bold text-[#2B1204] mb-2">Commande Annulée</h1>
              <p className="text-[#2B1204]/75 mb-6 max-w-md mx-auto text-sm font-light">
                Cette commande a été annulée. Aucun montant n'a été débité de votre compte.
              </p>
              <button
                onClick={() => navigate('/catalogue')}
                className="px-8 py-3.5 bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] border-2 border-[#F8BE40] font-extrabold rounded-full transition cursor-pointer"
              >
                Passer une nouvelle commande
              </button>
            </motion.div>
          )}

          {/* ========================================================================= */}
          {/* ÉTAPE 1 : PAGE DE PAIEMENT - CHOIX DIRECT DU MOYEN DE PAIEMENT MOBILE      */}
          {/* ========================================================================= */}
          {!isPaid && !isCancelled && !isPaymentConfirmed && (
            <motion.div
              key="payment_form"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="bg-white rounded-3xl shadow-2xl border-2 border-[#F8BE40] overflow-hidden font-fredoka"
            >
              {/* Corps du formulaire de paiement (références commande + choix du moyen de paiement mobile) */}
              <div className="p-6 sm:p-8 space-y-6">
                {/* Petite section Références de la commande avant le choix de paiement */}
                <div className="bg-[#FDF8F2] rounded-2xl p-4 border border-[#F6C58E] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-[#2B1204]/70 uppercase">Commande :</span>
                    <span className="font-mono font-bold text-[#2B1204]">{order.id}</span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {order.codeReference && (
                      <span className="font-mono font-black text-[#581C87] bg-purple-100 px-3 py-1 rounded-full">
                        RÉF : {order.codeReference}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate('/panier')}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[#F8BE40] bg-white hover:bg-[#FAF8F5] text-[#2B1204] font-bold transition cursor-pointer"
                    >
                      <ArrowLeft size={12} />
                      <span>Modifier le panier</span>
                    </button>
                  </div>
                </div>

                <form onSubmit={handleConfirmPaymentDetails} className="space-y-8">
                  {/* 1. Choix du moyen de paiement mobile */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <label className="font-adapt text-xs font-extrabold uppercase tracking-wider text-[#2B1204] flex items-center gap-2">
                        Choix du moyen de paiement mobile
                      </label>
                      <span className="font-adapt text-sm sm:text-base font-black text-[#C20A0A] bg-[#FDF8F2] px-3 py-1 rounded-full border border-[#F8BE40]">
                        {amount.toLocaleString('fr-FR')} FCFA
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-3 sm:gap-4">
                      {/* Orange Money */}
                      <button
                        type="button"
                        onClick={() => setSelectedOperator('orange')}
                        aria-label="Orange Money"
                        className={`h-24 sm:h-28 p-3 rounded-lg border-2 bg-white transition-all cursor-pointer flex items-center justify-center ${selectedOperator === 'orange'
                          ? 'border-[#FF6600] shadow-md ring-2 ring-orange-400/30 scale-[1.02]'
                          : 'border-gray-200 hover:border-orange-200'
                          }`}
                      >
                        <img
                          src="https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894779/Orange.webp"
                          alt="Orange Money"
                          className="max-h-14 sm:max-h-16 w-auto max-w-full object-contain"
                        />
                      </button>

                      {/* Moov Money */}
                      <button
                        type="button"
                        onClick={() => setSelectedOperator('moov')}
                        aria-label="Moov Money"
                        className={`h-24 sm:h-28 p-3 rounded-lg border-2 bg-white transition-all cursor-pointer flex items-center justify-center ${selectedOperator === 'moov'
                          ? 'border-[#0055A5] shadow-md ring-2 ring-blue-400/30 scale-[1.02]'
                          : 'border-gray-200 hover:border-blue-200'
                          }`}
                      >
                        <img
                          src="https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894778/moov.webp"
                          alt="Moov Money"
                          className="max-h-14 sm:max-h-16 w-auto max-w-full object-contain"
                        />
                      </button>

                      {/* Wave */}
                      <button
                        type="button"
                        onClick={() => setSelectedOperator('wave')}
                        aria-label="Wave"
                        className={`h-24 sm:h-28 p-3 rounded-lg border-2 bg-white transition-all cursor-pointer flex items-center justify-center ${selectedOperator === 'wave'
                          ? 'border-[#1DA1F2] shadow-md ring-2 ring-sky-400/30 scale-[1.02]'
                          : 'border-gray-200 hover:border-sky-200'
                          }`}
                      >
                        <img
                          src="https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894810/wave_1.webp"
                          alt="Wave"
                          className="max-h-14 sm:max-h-16 w-auto max-w-full object-contain"
                        />
                      </button>
                    </div>
                  </div>

                  {/* 2. Saisie du numéro de transfert (validation en temps réel vert / rouge) */}
                  <div className="bg-[#FDF8F2] p-6 rounded-2xl border border-[#F6C58E] space-y-3">
                    <label className="font-adapt block text-xs font-extrabold uppercase tracking-wider text-[#2B1204] flex items-center gap-2">

                      Votre Numéro de transfert
                    </label>
                    <input
                      type="tel"
                      required
                      value={payerPhone}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPayerPhone(val);
                        if (!val.trim()) {
                          setPaymentError('');
                        } else {
                          const res = validateBurkinaPhone(val);
                          setPaymentError(
                            res.isValid ? '' : res.error || 'Numéro Mobile Money invalide .'
                          );
                        }
                      }}
                      onBlur={() => {
                        if (payerPhone.trim()) {
                          const res = validateBurkinaPhone(payerPhone);
                          if (!res.isValid) {
                            setPaymentError(
                              res.error || 'Numéro Mobile Money invalide (8 chiffres du Burkina Faso requis).'
                            );
                          }
                        }
                      }}
                      placeholder="Ex: 70 00 00 00"
                      className={`w-full px-4 py-3.5 rounded-2xl bg-white outline-none text-sm font-semibold transition ${paymentError
                        ? 'border-2 border-[#C20A0A] bg-red-50/20 ring-2 ring-red-200'
                        : payerPhone.trim() && validateBurkinaPhone(payerPhone).isValid
                          ? 'border-2 border-[#5DBA68] bg-emerald-50/20'
                          : 'border border-[#F6C58E] focus:border-[#F8BE40]'
                        }`}
                    />
                  </div>

                  {paymentError && (
                    <div className="p-4 rounded-2xl bg-rose-50 border border-[#C20A0A]/40 text-[#C20A0A] text-xs font-bold flex items-center gap-2">
                      <AlertTriangle size={16} className="text-[#C20A0A] shrink-0" />
                      <span>{paymentError}</span>
                    </div>
                  )}

                  {/* Boutons conformes charte : Confirmer doré & Payer avec un autre numéro blanc bordé doré */}
                  <div className="pt-2 space-y-3">
                    <button
                      type="submit"
                      disabled={confirmingPayment}
                      className="w-full py-4 px-8 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] border-2 border-[#F8BE40] font-black text-sm sm:text-base shadow-xl shadow-[#F8BE40]/25 transition-all flex items-center justify-center gap-2.5 cursor-pointer transform hover:-translate-y-0.5 disabled:opacity-50"
                    >
                      {confirmingPayment ? (
                        <>
                          <Loader2 size={18} className="animate-spin text-[#2B1204]" />
                          <span>Validation en cours...</span>
                        </>
                      ) : (
                        <>
                          <span>Confirmer </span>
                          <ArrowRight size={18} />
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenOtherPayment}
                      disabled={openingOtherPay}
                      className="w-full py-3.5 px-6 rounded-full border-2 border-[#F8BE40] bg-white hover:bg-[#FDF8F2] text-[#2B1204] font-extrabold text-xs sm:text-sm transition-all flex items-center justify-center cursor-pointer disabled:opacity-50"
                    >
                      <span>
                        {openingOtherPay
                          ? 'Ouverture du lien sécurisé...'
                          : 'Payer avec un autre numéro'}
                      </span>
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}

          {/* ========================================================================= */}
          {/* ÉTAPE 2 : PAGE D'ATTENTE DE VALIDATION (SANS TITRE, SANS MINUTEUR, SANS RÉF) */}
          {/* ========================================================================= */}
          {!isPaid && !isCancelled && isPaymentConfirmed && (
            <motion.div
              key="waiting_screen"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="bg-white rounded-3xl shadow-2xl border-2 border-[#F8BE40] overflow-hidden font-fredoka"
            >
              {/* En-tête Charte Brun Cacao & Or avec références de la commande */}
              <div className="bg-[#2B1204] text-[#FDF8F2] p-6 sm:p-8 border-b-2 border-[#F8BE40] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-fredoka text-2xl font-black text-[#F8BE40]">
                    {amount.toLocaleString('fr-FR')} FCFA
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                  <span className="font-mono text-[#FDF8F2]/80">{order.id}</span>
                  {order.codeReference && (
                    <span className="font-mono font-black text-[#2B1204] bg-[#F8BE40] px-3 py-0.5 rounded-full">
                      RÉF : {order.codeReference}
                    </span>
                  )}
                </div>
              </div>

              {/* Corps de la page d'attente */}
              <div className="p-6 sm:p-8 space-y-8">
                {/* Rappel des coordonnées de transfert saisies + Bouton Payer avec un autre numéro (sans bouton Modifier) */}
                <div className="bg-[#FDF8F2] p-4 rounded-2xl border border-[#F6C58E] flex flex-col gap-3 text-xs sm:text-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 p-1 rounded-lg bg-white border border-[#F6C58E] flex items-center justify-center shadow-xs shrink-0 overflow-hidden">
                      {selectedOperator === 'orange' && (
                        <img src="https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894779/Orange.webp" alt="Orange Money" className="w-full h-full object-contain" />
                      )}
                      {selectedOperator === 'moov' && (
                        <img src="https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894778/moov.webp" alt="Moov Money" className="w-full h-full object-contain" />
                      )}
                      {selectedOperator === 'wave' && (
                        <img src="https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894810/wave_1.webp" alt="Wave" className="w-full h-full object-contain" />
                      )}
                    </div>
                    <div>
                      <span className="text-gray-500 block text-xs">Paiement attendu depuis :</span>
                      <span className="font-extrabold text-gray-900">
                        {payerPhone} • via{' '}
                        {selectedOperator === 'orange'
                          ? 'Orange Money'
                          : selectedOperator === 'moov'
                            ? 'Moov Money'
                            : 'Wave'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Alerte WebView Réseaux Sociaux si applicable */}
                {isInAppBrowser && (
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex gap-3 items-start">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-xs text-amber-800 space-y-1">
                      <p className="font-bold">Vous êtes dans un navigateur de réseau social</p>
                      <p>
                        Les appels USSD directs peuvent être restreints. Copiez le code ci-dessous et collez-le dans votre téléphone.
                      </p>
                      {isAndroid && (
                        <a
                          href={chromeIntentUrl}
                          className="inline-flex items-center gap-1 font-semibold text-amber-900 underline mt-1"
                        >
                          Ouvrir dans Google Chrome <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Bloc d'action paiement à 2 choix : Application ou Code USSD */}
                <MobilePaymentActions
                  operator={selectedOperator}
                  amount={amount}
                  payerPhone={payerPhone}
                />

                {/* État de synchronisation en direct */}
                <div className="flex items-center justify-center gap-2 text-xs font-medium text-gray-500 bg-gray-50 py-3 rounded-2xl border border-gray-200/50">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                  <span>En attente de confirmation de votre paiement...</span>
                </div>

                {/* Changer de réseau / numéro ou payer avec un autre numéro */}
                <div className="bg-[#FDF8F2] p-4 rounded-2xl border border-[#F6C58E] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs text-[#2B1204]/75">
                    Mauvais numéro, solde insuffisant ou paiement par un proche ?
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (window.history.length > 1) {
                          navigate(-1);
                        } else {
                          navigate(`/paiement/${orderId}`, { replace: true });
                        }
                      }}
                      className="px-4 py-2 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
                    >
                      <ArrowLeft size={13} />
                      <span>Changer de réseau / numéro</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenOtherPayment}
                      disabled={openingOtherPay}
                      className="px-4 py-2 rounded-full bg-white hover:bg-[#FDF8F2] text-[#2B1204] border-2 border-[#F8BE40] font-bold text-xs inline-flex items-center justify-center shadow-sm transition cursor-pointer disabled:opacity-50"
                    >
                      <span>{openingOtherPay ? 'Ouverture...' : 'Payer avec un autre numéro'}</span>
                    </button>
                  </div>
                </div>

                {/* Bouton Annulation en rectangle avec coins légèrement arrondis */}
                <div className="pt-6 pb-2 text-center border-t border-purple-100/60 mt-4">
                  <button
                    type="button"
                    onClick={handleCancel}
                    disabled={cancelling}
                    className="px-8 py-3.5 rounded-lg border-2 border-red-200 bg-red-50 hover:bg-red-100 text-red-700 hover:text-red-800 font-extrabold text-xs shadow-sm hover:shadow-md transition-all inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transform hover:-translate-y-0.5"
                  >
                    <XCircle size={17} className="text-red-500" />
                    <span>{cancelling ? 'Annulation en cours...' : 'Annuler cette commande'}</span>
                  </button>
                  <p className="text-[11px] text-gray-400 mt-2 font-light">
                    Vous pouvez annuler sans frais à tout moment avant la confirmation du paiement.
                  </p>
                </div>
              </div>
            </motion.div>
          )}

        </AnimatePresence>

      </div>
    </div>
  );
}
