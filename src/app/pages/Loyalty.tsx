import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { 
  Crown, 
  Gift, 
  ArrowRight, 
  CheckCircle2, 
  TrendingUp, 
  Clock, 
  Ticket, 
  LogOut, 
  User, 
  Phone, 
  Sparkles, 
  ShoppingBag,
  ShieldCheck,
  Check,
  UserPlus,
  Lock,
  MapPin,
  Package,
  Settings,
  RotateCcw,
  X
} from 'lucide-react';
import { 
  getLoyaltySettings, 
  getLoyaltyMember,
  getLoyaltyRewards,
  claimLoyaltyReward,
  registerLoyaltyMember,
  loginLoyaltyMember,
  getCustomerMe,
  getCustomerOrders,
  updateCustomerProfile,
  logoutCustomer,
  LoyaltySettings, 
  LoyaltyMember,
  LoyaltyReward,
  CustomerOrderSummary
} from '../services/api';
import { validateBurkinaPhone } from '../utils/phoneValidation';
import { formatFrenchDate, formatFrenchDateTime } from '../utils/dateFormat';
import { useCart } from '../context/CartContext';
import { useNavigate, useLocation } from 'react-router-dom';

function CupcakeIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3c.7 0 1.25.55 1.25 1.25S12.7 5.5 12 5.5s-1.25-.55-1.25-1.25S11.3 3 12 3z" />
      <path d="M6.5 13.5c-1.4 0-2.5-1.05-2.5-2.4 0-1.15.8-2.1 1.9-2.35A3.5 3.5 0 0 1 9.25 6c1.05 0 2 .45 2.75 1.18A3.75 3.75 0 0 1 14.75 6a3.5 3.5 0 0 1 3.35 2.75c1.1.25 1.9 1.2 1.9 2.35 0 1.35-1.1 2.4-2.5 2.4H6.5z" />
      <path d="M6.2 13.5 7.6 20a1.2 1.2 0 0 0 1.18.95h6.44a1.2 1.2 0 0 0 1.18-.95l1.4-6.5" />
      <path d="M9.5 13.5 10.1 20.9" />
      <path d="M14.5 13.5 13.9 20.9" />
    </svg>
  );
}

export function Loyalty() {
  const [settings, setSettings] = useState<LoyaltySettings | null>(null);
  const [member, setMember] = useState<LoyaltyMember | null>(null);
  const [rewards, setRewards] = useState<LoyaltyReward[]>([]);
  const [claimingRewardId, setClaimingRewardId] = useState<number | null>(null);
  const [claimBanner, setClaimBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Authentification / Connexion Portail 2
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formPin, setFormPin] = useState('');
  const [needsPinSetup, setNeedsPinSetup] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccessMsg, setAuthSuccessMsg] = useState('');

  // Onglets Espace Client
  const [activeTab, setActiveTab] = useState<'loyalty' | 'orders' | 'profile'>('loyalty');
  const [myOrders, setMyOrders] = useState<CustomerOrderSummary[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<CustomerOrderSummary | null>(null);

  // Édition profil
  const [profileName, setProfileName] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileError, setProfileError] = useState('');

  const { addToCart, clearCart } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const initialNavMember = (location.state as { member?: LoyaltyMember } | null)?.member || null;
  const [checkingSession, setCheckingSession] = useState(!initialNavMember);

  const loadAuthenticatedMember = (m: LoyaltyMember) => {
    setMember(m);
    setProfileName(m.name || '');
    setProfileAddress(m.default_address || '');
    getCustomerOrders().then(setMyOrders).catch(() => []);
  };

  // Chargement des paramètres, catalogue récompenses et vérification session JWT client existante
  useEffect(() => {
    getLoyaltySettings().then(setSettings).catch(() => null);
    getLoyaltyRewards().then(setRewards).catch(() => []);

    if (initialNavMember) {
      loadAuthenticatedMember(initialNavMember);
      setCheckingSession(false);
    }

    getCustomerMe()
      .then((m) => {
        if (m) {
          loadAuthenticatedMember(m);
        } else if (!initialNavMember) {
          try {
            const savedSession = localStorage.getItem('le_ci_customer_loyalty');
            if (savedSession) {
              const parsed = JSON.parse(savedSession);
              if (parsed.phone) setFormPhone(parsed.phone);
              if (parsed.name) setFormName(parsed.name);
            }
          } catch {}
        }
      })
      .catch(() => null)
      .finally(() => setCheckingSession(false));
  }, []);

  // Connexion ou Inscription (Compte Client = Fidélité)
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const phoneVal = validateBurkinaPhone(formPhone);
    if (!phoneVal.isValid) {
      setAuthError(phoneVal.error || 'Le numéro doit comporter 8 chiffres (avec ou sans +226 ou 00226).');
      return;
    }
    if (authMode === 'register' && !formName.trim()) {
      setAuthError('Veuillez renseigner votre nom complet.');
      return;
    }
    if (formPin.trim() && formPin.trim().length < 4) {
      setAuthError('Le mot de passe / code PIN doit comporter au moins 4 caractères.');
      return;
    }

    setAuthLoading(true);
    setAuthError('');
    setAuthSuccessMsg('');

    try {
      if (authMode === 'register') {
        const res = await registerLoyaltyMember({
          phone: formPhone.trim(),
          name: formName.trim(),
          pin: formPin.trim() || undefined
        });
        setAuthSuccessMsg(`🎉 Bienvenue ! Votre compte client & fidélité est créé avec vos points offerts !`);
        confetti({
          particleCount: 80,
          spread: 60,
          origin: { y: 0.6 },
          colors: ['#D4AF37', '#10B981', '#F59E0B']
        });
        loadAuthenticatedMember(res.member);
        setFormPhone('');
        setFormName('');
        setFormPin('');
        setNeedsPinSetup(false);
      } else {
        const res = await loginLoyaltyMember({
          phone: formPhone.trim(),
          pin: formPin.trim(),
          name: formName.trim() || undefined
        });
        if (res.needsPinSetup) {
          setNeedsPinSetup(true);
          setAuthError(res.message || 'Définissez un code PIN à 4 chiffres pour activer votre compte.');
          return;
        }
        if (res.member) {
          loadAuthenticatedMember(res.member);
          setFormPhone('');
          setFormName('');
          setFormPin('');
          setNeedsPinSetup(false);
        }
      }
    } catch (err: any) {
      setAuthError(err.message || 'Erreur lors de la connexion. Vérifiez vos informations.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setMember(null);
    setMyOrders([]);
    setActiveTab('loyalty');
    logoutCustomer();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileName.trim()) {
      setProfileError('Le nom complet est obligatoire.');
      return;
    }
    if (newPin && newPin.trim().length < 4) {
      setProfileError('Le mot de passe / code PIN doit comporter au moins 4 caractères.');
      return;
    }
    setProfileSaving(true);
    setProfileError('');
    setProfileMsg('');
    try {
      const res = await updateCustomerProfile({
        name: profileName.trim(),
        defaultAddress: profileAddress.trim(),
        currentPin: currentPin.trim() || undefined,
        newPin: newPin.trim() || undefined
      });
      setMember(res.member);
      setCurrentPin('');
      setNewPin('');
      setProfileMsg('Profil mis à jour avec succès.');
    } catch (err: any) {
      setProfileError(err.message || 'Erreur lors de la mise à jour.');
    } finally {
      setProfileSaving(false);
    }
  };

  const getTierDetails = (tier: string) => {
    switch (tier) {
      case 'GOLD':
        return {
          title: 'Membre Or Prestige',
          badge: 'bg-gradient-to-r from-amber-400 via-[#D4AF37] to-amber-600 text-white',
          discount: settings?.gold_discount_percent || 10,
          next: null,
          nextPoints: 0,
          progress: 100
        };
      case 'SILVER':
        const goldTarget = settings?.gold_min_points || 1500;
        const curPts = member?.points || 0;
        return {
          title: 'Membre Argent Gourmand',
          badge: 'bg-gradient-to-r from-gray-300 via-gray-400 to-gray-500 text-white',
          discount: settings?.silver_discount_percent || 5,
          next: 'Or Prestige',
          nextPoints: Math.max(0, goldTarget - curPts),
          progress: Math.min(100, Math.round((curPts / goldTarget) * 100))
        };
      default:
        const silverTarget = settings?.silver_min_points || 500;
        const curBronze = member?.points || 0;
        return {
          title: 'Membre Bronze Découverte',
          badge: 'bg-gradient-to-r from-amber-700 via-amber-800 to-amber-950 text-white',
          discount: 0,
          next: 'Argent Gourmand',
          nextPoints: Math.max(0, silverTarget - curBronze),
          progress: Math.min(100, Math.round((curBronze / silverTarget) * 100))
        };
    }
  };

  const tierInfo = member ? getTierDetails(member.tier) : null;
  const totalOrders = member?.orders_count || 0;
  const cardCount = totalOrders > 0 && totalOrders % 10 === 0 ? 10 : totalOrders % 10;
  const cycleProgress = totalOrders % 10;

  const handleReorder = (ord: CustomerOrderSummary) => {
    if (!ord.items || ord.items.length === 0) return;
    clearCart();
    ord.items.forEach((item: any, idx: number) => {
      const unitPrice = Number(item.price ?? item.numericPrice ?? 0);
      const qty = Math.max(1, Number(item.quantity || 1));
      const itemId =
        item.id && item.id !== 9999
          ? item.id
          : `reorder-${ord.id}-${idx}`;
      addToCart(
        {
          id: itemId,
          name: item.name || 'Article',
          numericPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
          price: `${(Number.isFinite(unitPrice) ? unitPrice : 0).toLocaleString('fr-FR')} FCFA`,
          image: item.image,
          category: item.category,
          description: item.description,
          portion: item.portion,
          flavor: item.flavor,
          catalogModel: item.catalogModel,
          isCake: item.isCake
        },
        qty
      );
    });
    navigate('/panier');
  };

  return (
    <div className="min-h-screen py-12 bg-[#FAF8F5]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* En-tête Page Fidélisation */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-10"
        >
          <h1 className="text-xl sm:text-3xl font-black text-gray-900 tracking-tight mb-3 whitespace-nowrap truncate">
            {member ? `Bienvenue ${member.name}` : 'Mon Compte & Fidélité'}
          </h1>
          <p className="text-gray-600 max-w-xl mx-auto text-sm">
            {member 
              ? `Retrouvez vos commandes et vos avantages fidélité.`
              : 'Connectez-vous avec votre numéro WhatsApp (et votre mot de passe si vous en avez créé un) pour accéder à vos commandes et vos avantages fidélité.'}
          </p>
        </motion.div>

        {/* ========================================================================= */}
        {/* PORTAIL 2 : FORMULAIRE DE CONNEXION / INSCRIPTION SI NON CONNECTÉ */}
        {/* ========================================================================= */}
        {!member && !checkingSession && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-md mx-auto bg-white p-8 rounded-3xl shadow-xl border border-gray-100 mb-14"
          >
            {/* Onglets Toggle : Se connecter vs S'inscrire */}
            <div className="flex bg-gray-100 p-1 rounded-2xl mb-6">
              <button
                type="button"
                onClick={() => { setAuthMode('login'); setAuthError(''); }}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition ${
                  authMode === 'login' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Se connecter
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode('register'); setAuthError(''); }}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition ${
                  authMode === 'register' ? 'bg-[#D4AF37] text-black shadow-sm' : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                S'inscrire
              </button>
            </div>

            {authError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-semibold">
                {authError}
              </div>
            )}

            {authSuccessMsg && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                {authSuccessMsg}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Votre Nom complet *
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                    <input
                      type="text"
                      required
                      placeholder="Ex: Amina Kaboré"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 text-xs border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#D4AF37]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Numéro de téléphone (WhatsApp / Mobile Money) *
                </label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                  <input
                    type="tel"
                    required
                    placeholder="Ex: 70123456"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 text-xs border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#D4AF37] font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  {authMode === 'register'
                    ? 'Mot de passe (optionnel)'
                    : 'Mot de passe / Code PIN (si déjà défini)'}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                  <input
                    type="password"
                    placeholder="••••"
                    value={formPin}
                    onChange={(e) => setFormPin(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#D4AF37]"
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10px] text-gray-400">
                    {authMode === 'register'
                      ? 'Facultatif : vous pourrez aussi créer un mot de passe plus tard dans votre espace.'
                      : 'Laissez vide si vous n\'avez pas encore défini de mot de passe.'}
                  </span>
                  {authMode === 'login' && (
                    <a
                      href={`https://wa.me/22677121289?text=${encodeURIComponent(
                        `Bonjour Les Douceurs de Lê-Ci, j'ai oublié le code de sécurité de mon compte fidélité${
                          formPhone.trim() ? ` (numéro : ${formPhone.trim()})` : ''
                        }. Pouvez-vous le réinitialiser s'il vous plaît ?`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-bold text-[#C20A0A] hover:underline underline-offset-2 shrink-0"
                    >
                      Code oublié ? (WhatsApp)
                    </a>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3.5 px-4 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] border-2 border-[#F8BE40] font-black text-xs shadow-lg transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {authLoading ? (
                  <span>Vérification...</span>
                ) : (
                  <>
                    <span>{authMode === 'login' ? 'Accéder à mon Espace' : 'Rejoindre le programme'}</span>
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>
          </motion.div>
        )}

        {/* ========================================================================= */}
        {/* ESPACE PERSONNEL DU CLIENT CONNECTÉ */}
        {/* ========================================================================= */}
        {member && tierInfo && (
          <div className="space-y-10">
            
            {!member.has_pin && (
              <div className="bg-red-50 border-2 border-[#C20A0A] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="text-[#C20A0A] shrink-0 mt-0.5" size={20} />
                  <div>
                    <p className="text-xs font-extrabold text-[#C20A0A]">
                      Protégez votre espace fidélité
                    </p>
                    <p className="text-[11px] text-[#C20A0A]/85">
                      Créez un mot de passe dans votre profil pour éviter qu'un autre appareil accède à votre espace fidélité.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('profile');
                    setTimeout(() => {
                      document.getElementById('profile-settings-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 80);
                  }}
                  className="px-4 py-2 rounded-full bg-[#C20A0A] hover:bg-red-700 text-white text-xs font-bold shrink-0 cursor-pointer transition"
                >
                  Créer un mot de passe
                </button>
              </div>
            )}
            {/* CARTE FIDÉLITÉ POINTS (NIVEAU 1) */}
            {(() => {
              const effSettings = settings || member.settings;
              const isProgramEnabled = effSettings ? Boolean(effSettings.enabled) : true;
              const pointValue = Math.max(1, Number(effSettings?.point_value_fcfa ?? 1));
              const cashValue = (member.points || 0) * pointValue;
              const earnRuleLabel =
                effSettings?.earn_mode === 'order'
                  ? `+${effSettings.points_per_order ?? 10} pts par commande validée`
                  : `+${effSettings?.points_per_unit ?? 1} pt par ${Number(effSettings?.fcfa_per_point ?? 100).toLocaleString('fr-FR')} FCFA dépensés`;

              return (
                <div className="space-y-4">
                  {!isProgramEnabled && (
                    <div className="max-w-xl mx-auto bg-amber-50 border border-amber-300 rounded-2xl p-4 text-xs text-amber-900">
                      <strong>Programme temporairement mis en pause :</strong> vos points déjà cumulés ({(member.points || 0).toLocaleString('fr-FR')} pts) et votre historique sont intégralement conservés.
                    </div>
                  )}

                  <div className="flex justify-center">
                    <div className="w-full max-w-md rounded-3xl p-6 sm:p-7 relative overflow-hidden shadow-2xl bg-gradient-to-br from-[#2B1204] via-[#1F1008] to-[#110804] text-white border border-[#F8BE40]/35 flex flex-col justify-between">
                      <div className="absolute -right-20 -top-20 w-56 h-56 bg-[#F8BE40]/20 rounded-full blur-3xl pointer-events-none" />

                      <div className="flex justify-between items-center relative z-10">
                        <div>
                          <p className="text-[11px] uppercase tracking-widest text-[#F8BE40] font-bold">
                            Carte Fidélité
                          </p>
                          <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
                            Les Douceurs de Lê-Ci
                          </h3>
                        </div>
                        <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-[#F8BE40]">
                          <Crown size={18} />
                        </div>
                      </div>

                      <div className="relative z-10 my-6 py-4 px-5 rounded-2xl bg-white/5 border border-white/10">
                        <span className="text-[11px] uppercase tracking-wider text-gray-300 font-semibold block">
                          Votre solde disponible
                        </span>
                        <div className="flex items-baseline gap-2.5 mt-1">
                          <span className="text-3xl sm:text-4xl font-black text-[#F8BE40] tabular-nums">
                            {(member.points || 0).toLocaleString('fr-FR')}
                          </span>
                          <span className="text-sm font-bold text-white">points</span>
                        </div>
                        <p className="text-xs text-emerald-300 font-semibold mt-1">
                          Valeur indicative : {cashValue.toLocaleString('fr-FR')} FCFA
                        </p>
                        <p className="text-[11px] text-gray-300 mt-2 pt-2 border-t border-white/10">
                          {earnRuleLabel}
                        </p>
                      </div>

                      <div className="relative z-10 flex justify-between items-end pt-2 border-t border-white/10">
                        <div>
                          <p className="text-sm font-bold text-white tracking-wide uppercase">{member.name}</p>
                          <p className="text-xs text-gray-400 font-mono">📱 +226 {member.phone}</p>
                        </div>
                        <span className="text-[11px] text-gray-300 font-semibold">
                          {member.orders_count || 0} commande{(member.orders_count || 0) > 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Onglets de l'Espace Client Unifié */}
            <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-gray-100 shadow-sm">
              <button
                type="button"
                onClick={() => setActiveTab('loyalty')}
                className={`flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer ${
                  activeTab === 'loyalty'
                    ? 'bg-[#2B1204] text-[#FDF8F2] shadow-sm'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Crown size={15} />
                <span>Fidélité & Avantages</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className={`flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer ${
                  activeTab === 'orders'
                    ? 'bg-[#2B1204] text-[#FDF8F2] shadow-sm'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Package size={15} />
                <span>Mes Commandes ({myOrders.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={`flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer ${
                  activeTab === 'profile'
                    ? 'bg-[#2B1204] text-[#FDF8F2] shadow-sm'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Settings size={15} />
                <span>Mon Profil</span>
              </button>
            </div>

            {activeTab === 'orders' && (
              <div className="bg-white p-6 sm:p-8 rounded-3xl shadow-sm border border-gray-100 space-y-4">
                <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
                  <Package size={20} className="text-[#F8BE40]" />
                  <span>Historique de mes commandes</span>
                </h3>
                {myOrders.length === 0 ? (
                  <div className="text-center py-10 space-y-3">
                    <p className="text-sm text-gray-500">Vous n'avez pas encore passé de commande avec ce numéro.</p>
                    <button
                      onClick={() => navigate('/catalogue')}
                      className="px-6 py-2.5 rounded-full bg-[#F8BE40] text-[#2B1204] font-bold text-xs cursor-pointer"
                    >
                      Découvrir le catalogue
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {myOrders.map((ord) => {
                      const statusLabel =
                        ord.statut === 'PAYEE' || ord.statut === 'EN_PREPARATION'
                          ? 'Payée / En préparation'
                          : ord.statut === 'PRETE'
                          ? 'Prête'
                          : ord.statut === 'LIVREE'
                          ? 'Livrée'
                          : ord.statut === 'ANNULEE'
                          ? 'Annulée'
                          : 'En attente de paiement';
                      const statusColor =
                        ord.statut === 'PAYEE' || ord.statut === 'EN_PREPARATION' || ord.statut === 'PRETE' || ord.statut === 'LIVREE'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : ord.statut === 'ANNULEE'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200';
                      return (
                        <div
                          key={ord.id}
                          className="p-4 rounded-2xl border border-gray-200 bg-[#FAF8F5] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-black text-[#2B1204]">
                                {ord.codeReference || ord.id}
                              </span>
                              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusColor}`}>
                                {statusLabel}
                              </span>
                            </div>
                            <p className="text-xs text-gray-600">
                              {formatFrenchDateTime(ord.createdAt)}{' '}
                              • {ord.items.length} article{ord.items.length > 1 ? 's' : ''}
                            </p>
                          </div>
                          <div className="flex items-center justify-between sm:justify-end gap-3">
                            <span className="font-black text-sm text-[#2B1204]">
                              {ord.totalAmount.toLocaleString('fr-FR')} FCFA
                            </span>
                            {ord.items && ord.items.length > 0 && (
                              <button
                                type="button"
                                onClick={() => handleReorder(ord)}
                                className="px-4 py-2 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-xs font-extrabold text-[#2B1204] transition cursor-pointer inline-flex items-center gap-1.5 shadow-sm"
                              >
                                <RotateCcw size={13} />
                                <span>Commander</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedOrder(ord)}
                              className="px-4 py-2 rounded-full bg-white border border-gray-200 hover:border-[#F8BE40] text-xs font-bold text-[#2B1204] transition cursor-pointer"
                            >
                              Voir détails
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'profile' && (
              <div className="space-y-6">
              <div id="profile-settings-card" className="bg-white p-6 sm:p-8 rounded-3xl shadow-sm border border-gray-100 max-w-xl">
                <h3 className="text-xl font-black text-gray-900 mb-4 flex items-center gap-2">
                  <Settings size={20} className="text-[#F8BE40]" />
                  <span>Paramètres de mon compte</span>
                </h3>
                {profileError && (
                  <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-semibold">
                    {profileError}
                  </div>
                )}
                {profileMsg && (
                  <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                    {profileMsg}
                  </div>
                )}
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">Nom complet (nom d'utilisateur)</label>
                    <input
                      type="text"
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#F8BE40]"
                    />
                  </div>
                  <div className="pt-3 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {member.has_pin && (
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">Mot de passe actuel</label>
                        <input
                          type="password"
                          placeholder="••••"
                          value={currentPin}
                          onChange={(e) => setCurrentPin(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-xs border border-gray-200 rounded-xl"
                        />
                      </div>
                    )}
                    <div className={member.has_pin ? '' : 'sm:col-span-2'}>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        {member.has_pin ? 'Nouveau mot de passe (min. 4 caractères)' : 'Sécuriser mon espace avec un mot de passe (min. 4 caractères)'}
                      </label>
                      <input
                        type="password"
                        placeholder="••••"
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-xs border border-gray-200 rounded-xl"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="px-6 py-3 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] font-black text-xs shadow-md transition cursor-pointer"
                  >
                    {profileSaving ? 'Enregistrement...' : 'Enregistrer les modifications'}
                  </button>
                </form>
              </div>
                {/* Barre nom, numéro & déconnexion */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 rounded-3xl border border-gray-100 shadow-sm">
                  <div>
                    <h2 className="text-lg font-black text-gray-900">{member.name}</h2>
                    <p className="text-xs text-gray-500 font-mono">📱 +226 {member.phone}</p>
                  </div>

                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    <button
                      onClick={() => navigate('/panier')}
                      className="flex-1 sm:flex-none px-5 py-2.5 bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] border-2 border-[#F8BE40] font-bold text-xs rounded-full shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ShoppingBag size={15} />
                      <span>Mon Panier</span>
                    </button>
                    <button
                      onClick={handleLogout}
                      className="px-4 py-2.5 rounded-full border border-gray-200 text-gray-600 hover:text-red-600 hover:bg-red-50 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <LogOut size={14} />
                      <span>Déconnexion</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'loyalty' && (() => {
              const effSettings = settings || member.settings;
              const isProgramEnabled = effSettings ? Boolean(effSettings.enabled) : true;
              const pointValue = Math.max(1, Number(effSettings?.point_value_fcfa ?? 1));
              const currentPoints = Number(member.points || 0);
              const cashAvailable = currentPoints * pointValue;
              const accessibleRewards = rewards.filter((r) => currentPoints >= Number(r.points_cost || 0));
              const lockedRewards = rewards.filter((r) => currentPoints < Number(r.points_cost || 0));

              const handleClaimReward = async (reward: LoyaltyReward) => {
                if (!isProgramEnabled) {
                  setClaimBanner({ type: 'error', text: 'Le programme de fidélité est temporairement désactivé.' });
                  return;
                }
                setClaimingRewardId(reward.id);
                setClaimBanner(null);
                try {
                  const res = await claimLoyaltyReward(reward.id);
                  confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
                  setClaimBanner({
                    type: 'success',
                    text: `Bravo ! Récompense « ${res.rewardTitle} » obtenue. Votre code : ${res.code}`
                  });
                  const refreshed = await getLoyaltyMember(member.phone);
                  if (refreshed) setMember(refreshed);
                } catch (err: any) {
                  setClaimBanner({
                    type: 'error',
                    text: err?.message || "Impossible d'échanger cette récompense pour le moment."
                  });
                } finally {
                  setClaimingRewardId(null);
                }
              };

              return (
                <div className="space-y-6">
                  {/* Bannière de retour après échange */}
                  {claimBanner && (
                    <div
                      className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 ${
                        claimBanner.type === 'success'
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                          : 'bg-rose-50 border-rose-300 text-rose-900'
                      }`}
                    >
                      <span>{claimBanner.text}</span>
                      <button
                        type="button"
                        onClick={() => setClaimBanner(null)}
                        className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}

                  {/* Résumé Solde & Valeur indicative (§8) */}
                  <div className="bg-white p-6 sm:p-7 rounded-3xl shadow-sm border border-[#F6C58E]/60">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                          <Sparkles className="text-[#D4AF37]" size={20} />
                          <span>Mes Points Fidélité</span>
                        </h3>
                        <p className="text-xs text-gray-600 mt-1">
                          {effSettings?.earn_mode === 'order'
                            ? `Vous gagnez ${effSettings.points_per_order ?? 10} points à chaque commande validée.`
                            : `Vous gagnez ${effSettings?.points_per_unit ?? 1} point par tranche de ${Number(effSettings?.fcfa_per_point ?? 100).toLocaleString('fr-FR')} FCFA dépensés.`}{' '}
                          <strong>1 point = {pointValue.toLocaleString('fr-FR')} FCFA</strong> de réduction dans votre panier ou contre une récompense ci-dessous.
                        </p>
                      </div>
                      <div className="p-4 rounded-2xl bg-[#2B1204] text-white shrink-0 text-center min-w-[175px]">
                        <span className="text-[11px] uppercase tracking-wider text-[#F8BE40] font-bold block">
                          Solde disponible
                        </span>
                        <span className="text-2xl font-black block mt-0.5 tabular-nums">
                          {currentPoints.toLocaleString('fr-FR')} pts
                        </span>
                        <span className="text-xs font-extrabold text-emerald-300 block">
                          = {cashAvailable.toLocaleString('fr-FR')} FCFA
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-5 pt-4 border-t border-gray-100 text-xs">
                      <div className="p-3 rounded-2xl bg-[#FAF8F5] border border-gray-100">
                        <span className="text-[11px] text-gray-500 font-semibold block">Total gagné</span>
                        <span className="text-sm font-black text-emerald-700 tabular-nums">
                          +{(member.total_earned || 0).toLocaleString('fr-FR')} pts
                        </span>
                      </div>
                      <div className="p-3 rounded-2xl bg-[#FAF8F5] border border-gray-100">
                        <span className="text-[11px] text-gray-500 font-semibold block">Total dépensé</span>
                        <span className="text-sm font-black text-gray-900 tabular-nums">
                          -{(member.total_spent_points || 0).toLocaleString('fr-FR')} pts
                        </span>
                      </div>
                      <div className="p-3 rounded-2xl bg-[#FAF8F5] border border-gray-100 col-span-2 sm:col-span-1">
                        <span className="text-[11px] text-gray-500 font-semibold block">Commandes validées</span>
                        <span className="text-sm font-black text-gray-900 tabular-nums">
                          {member.orders_count || 0}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Catalogue des Récompenses (§8 : accessibles vs points manquants) */}
                  <div className="bg-white p-6 sm:p-7 rounded-3xl shadow-sm border border-gray-100 space-y-5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                          <Gift className="text-[#D4AF37]" size={20} />
                          <span>Catalogue des Récompenses</span>
                        </h3>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Échangez vos points contre des réductions ou des douceurs offertes.
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#2B1204] px-3 py-1 rounded-full bg-amber-50 border border-[#F8BE40]">
                        {accessibleRewards.length} accessible{accessibleRewards.length > 1 ? 's' : ''}
                      </span>
                    </div>

                    {rewards.length === 0 ? (
                      <p className="text-xs text-gray-500 py-4 text-center">
                        Aucune récompense disponible pour le moment. Vous pouvez utiliser vos points directement dans votre panier !
                      </p>
                    ) : (
                      <div className="space-y-5">
                        {/* Récompenses accessibles dès maintenant */}
                        {accessibleRewards.length > 0 && (
                          <div className="space-y-2.5">
                            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                              Accessibles dès maintenant
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {accessibleRewards.map((r) => (
                                <div
                                  key={r.id}
                                  className="p-4 rounded-2xl bg-[#FDFBF7] border-2 border-[#F8BE40]/70 flex flex-col justify-between gap-3"
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-[#2B1204]">
                                        {r.reward_type === 'discount' ? 'Réduction' : 'Produit offert'}
                                      </span>
                                      <span className="text-xs font-black text-[#2B1204] tabular-nums">
                                        {Number(r.points_cost).toLocaleString('fr-FR')} pts
                                      </span>
                                    </div>
                                    <h4 className="font-extrabold text-sm text-gray-900 mt-2">{r.title}</h4>
                                    {r.description && (
                                      <p className="text-xs text-gray-600 mt-1">{r.description}</p>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    disabled={!isProgramEnabled || claimingRewardId === r.id}
                                    onClick={() => handleClaimReward(r)}
                                    className="w-full py-2.5 px-4 rounded-xl bg-[#F8BE40] hover:bg-[#e5ac2e] text-black font-bold text-xs transition cursor-pointer disabled:opacity-50"
                                  >
                                    {claimingRewardId === r.id
                                      ? 'Échange en cours...'
                                      : `Échanger (${Number(r.points_cost).toLocaleString('fr-FR')} pts)`}
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Récompenses pas encore accessibles + points manquants */}
                        {lockedRewards.length > 0 && (
                          <div className="space-y-2.5">
                            <p className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
                              Bientôt accessibles
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {lockedRewards.map((r) => {
                                const cost = Math.max(1, Number(r.points_cost || 1));
                                const missing = Math.max(0, cost - currentPoints);
                                const pct = Math.min(100, Math.round((currentPoints / cost) * 100));
                                return (
                                  <div
                                    key={r.id}
                                    className="p-4 rounded-2xl bg-[#FAF8F5] border border-gray-200 flex flex-col justify-between gap-3 opacity-90"
                                  >
                                    <div>
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-200 text-gray-700">
                                          {r.reward_type === 'discount' ? 'Réduction' : 'Produit offert'}
                                        </span>
                                        <span className="text-xs font-extrabold text-gray-700 tabular-nums">
                                          {cost.toLocaleString('fr-FR')} pts
                                        </span>
                                      </div>
                                      <h4 className="font-bold text-sm text-gray-900 mt-2">{r.title}</h4>
                                      {r.description && (
                                        <p className="text-xs text-gray-500 mt-1">{r.description}</p>
                                      )}
                                    </div>
                                    <div className="space-y-1.5">
                                      <div className="h-1.5 w-full rounded-full bg-gray-200 overflow-hidden">
                                        <div
                                          className="h-full bg-[#F8BE40] rounded-full transition-all"
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                      <p className="text-[11px] font-semibold text-gray-600">
                                        Il vous manque <strong>{missing.toLocaleString('fr-FR')} pts</strong>
                                      </p>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Mes codes récompenses échangés */}
                  {member.coupons && member.coupons.length > 0 && (
                    <div className="bg-white p-6 sm:p-7 rounded-3xl shadow-sm border border-gray-100 space-y-3">
                      <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                        <Ticket className="text-[#D4AF37]" size={18} />
                        <span>Mes Récompenses Obtenues ({member.coupons.length})</span>
                      </h3>
                      <div className="space-y-2">
                        {member.coupons.map((c) => (
                          <div
                            key={c.id}
                            className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-gray-100 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-gray-900 truncate">{c.reward_title}</p>
                              <p className="text-[11px] text-gray-500 mt-0.5">
                                Code à présenter : <strong className="font-mono text-[#2B1204]">{c.code}</strong> •{' '}
                                {formatFrenchDate(c.created_at)}
                              </p>
                            </div>
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${
                                c.status === 'USED'
                                  ? 'bg-gray-200 text-gray-600'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {c.status === 'USED' ? 'Utilisé' : 'Disponible'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Historique complet des points gagnés et dépensés (§8) */}
                  <div className="bg-white p-6 sm:p-7 rounded-3xl shadow-sm border border-gray-100 space-y-3">
                    <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                      <Clock className="text-[#D4AF37]" size={18} />
                      <span>Historique de mes points</span>
                    </h3>
                    {!member.history || member.history.length === 0 ? (
                      <p className="text-xs text-gray-500 py-2">
                        Aucune opération de points enregistrée pour l'instant.
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                        {member.history.map((h) => {
                          const pts = Number(h.points || 0);
                          return (
                            <div
                              key={h.id}
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-gray-100 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-gray-800">{h.description}</p>
                                <p className="text-[10px] text-gray-400">{formatFrenchDateTime(h.created_at)}</p>
                              </div>
                              <span
                                className={`font-black shrink-0 tabular-nums ${
                                  pts > 0 ? 'text-emerald-700' : pts < 0 ? 'text-[#C20A0A]' : 'text-gray-600'
                                }`}
                              >
                                {pts > 0 ? `+${pts}` : pts} pts
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

          </div>
        )}


        {/* ========================================================================= */}
        {/* FENÊTRE DÉTAILS DE COMMANDE */}
        {/* ========================================================================= */}
        <AnimatePresence>
          {selectedOrder && (() => {
            const itemsSubtotal = (selectedOrder.items || []).reduce((sum: number, item: any) => {
              const price = Number(item.price ?? item.numericPrice ?? 0);
              const qty = Math.max(1, Number(item.quantity || 1));
              return sum + (Number.isFinite(price) ? price * qty : 0);
            }, 0);
            const hasCard = /Carte de v[œo]eux\s*\(\+200F\)/i.test(selectedOrder.notes || '');
            const hasGift = /Cadeau offert/i.test(selectedOrder.notes || '');
            const hasFreeDelivery = /Livraison offerte/i.test(selectedOrder.notes || '');
            const hasHalfDelivery = !hasFreeDelivery && /Livraison -50%/i.test(selectedOrder.notes || '');
            const expectedBeforeDiscount = itemsSubtotal + (hasCard ? 200 : 0);
            const discountAmount = Math.max(0, expectedBeforeDiscount - Number(selectedOrder.totalAmount || 0));

            return (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSelectedOrder(null)}
                className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 12 }}
                  onClick={(e) => e.stopPropagation()}
                  className="bg-white rounded-3xl max-w-lg w-full max-h-[88vh] overflow-y-auto p-6 sm:p-7 shadow-2xl border-2 border-[#F8BE40] space-y-5"
                >
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-gray-100">
                    <div>
                      <span className="font-mono text-xs font-black text-[#581C87] bg-purple-100 px-2.5 py-0.5 rounded-full">
                        {selectedOrder.codeReference || selectedOrder.id}
                      </span>
                      <p className="text-xs text-gray-500 mt-1.5">
                        {formatFrenchDateTime(selectedOrder.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(null)}
                      aria-label="Fermer"
                      className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  {/* 1. Détails de la pâtisserie commandée */}
                  <div className="space-y-2.5">
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-[#581C87]">
                      1. Détails de la pâtisserie commandée
                    </h4>
                    {(selectedOrder.items || []).map((item: any, idx: number) => {
                      const unitPrice = Number(item.price ?? item.numericPrice ?? 0);
                      const qty = Math.max(1, Number(item.quantity || 1));
                      return (
                        <div key={idx} className="p-3 rounded-xl bg-[#FAF8F5] border border-gray-200 text-xs space-y-1">
                          <div className="flex justify-between items-start gap-2">
                            <span className="font-extrabold text-gray-900">{item.name || 'Article'}</span>
                            <span className="font-black text-[#2B1204] shrink-0">
                              {(unitPrice * qty).toLocaleString('fr-FR')} FCFA
                            </span>
                          </div>
                          {item.flavor && (
                            <div className="text-gray-600">
                              <span className="font-semibold text-gray-700">Saveur :</span> {item.flavor}
                            </div>
                          )}
                          {item.catalogModel && (
                            <div className="text-gray-600">
                              <span className="font-semibold text-gray-700">Modèle :</span> {item.catalogModel}
                            </div>
                          )}
                          {item.description && (
                            <div className="text-gray-600 text-[11px]">{item.description}</div>
                          )}
                          <div className="flex flex-wrap gap-4 pt-1 text-gray-800 font-bold">
                            <span>Quantité : {qty}</span>
                            {item.portion && (
                              <span className="text-[#581C87]">Parts : {item.portion}</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* 2. Récapitulatif financier */}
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
                    {discountAmount > 0 && (
                      <div className="flex justify-between py-0.5">
                        <span className="text-emerald-700 font-semibold">Réduction fidélité :</span>
                        <span className="font-extrabold text-emerald-700">
                          -{discountAmount.toLocaleString('fr-FR')} FCFA
                        </span>
                      </div>
                    )}
                    {hasGift && (
                      <div className="flex justify-between py-0.5">
                        <span className="text-amber-700 font-semibold">Avantage 2ème commande :</span>
                        <span className="font-extrabold text-amber-700">🎁 Cadeau offert</span>
                      </div>
                    )}
                    {hasFreeDelivery && (
                      <div className="flex justify-between py-0.5">
                        <span className="text-emerald-700 font-semibold">Avantage 10ème commande :</span>
                        <span className="font-extrabold text-emerald-700">🚚 Livraison offerte</span>
                      </div>
                    )}
                    {hasHalfDelivery && (
                      <div className="flex justify-between py-0.5">
                        <span className="text-amber-700 font-semibold">Avantage livraison :</span>
                        <span className="font-extrabold text-amber-700">-50% sur la livraison</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-2 border-t border-gray-200 font-black text-sm sm:text-base">
                      <span className="text-gray-900">Montant total :</span>
                      <span className="text-[#2B1204]">{Number(selectedOrder.totalAmount || 0).toLocaleString('fr-FR')} FCFA</span>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(null)}
                      className="flex-1 py-2.5 px-4 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs transition cursor-pointer"
                    >
                      Fermer
                    </button>
                    {selectedOrder.items && selectedOrder.items.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const ord = selectedOrder;
                          setSelectedOrder(null);
                          handleReorder(ord);
                        }}
                        className="flex-1 py-2.5 px-4 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] border-2 border-[#F8BE40] font-extrabold text-xs shadow-md transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw size={13} />
                        <span>Commander</span>
                      </button>
                    )}
                  </div>
                </motion.div>
              </motion.div>
            );
          })()}
        </AnimatePresence>

      </div>
    </div>
  );
}
