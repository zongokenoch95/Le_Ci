import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Award,
  Gift,
  Users,
  Settings,
  Plus,
  Trash2,
  Edit3,
  Search,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Ticket,
  KeyRound,
  History,
  X,
  Power
} from 'lucide-react';
import {
  LoyaltySettings,
  LoyaltyReward,
  LoyaltyMember,
  LoyaltyCoupon,
  getLoyaltySettings,
  updateLoyaltySettings,
  getAdminLoyaltyRewards,
  createLoyaltyReward,
  updateLoyaltyReward,
  deleteLoyaltyReward,
  getAllLoyaltyMembers,
  getLoyaltyMember,
  addLoyaltyOrderStamp,
  resetLoyaltyMemberPin,
  getAdminLoyaltyCoupons,
  validateAdminLoyaltyCoupon
} from '../services/api';

interface AdminLoyaltyLevel1Props {
  isGerant: boolean;
  onFeedback: (text: string, type?: 'success' | 'error') => void;
}

export function AdminLoyaltyLevel1({ isGerant, onFeedback }: AdminLoyaltyLevel1Props) {
  const [subTab, setSubTab] = useState<'config' | 'rewards' | 'clients'>(isGerant ? 'config' : 'clients');
  const [loading, setLoading] = useState(true);

  // Configuration Niveau 1
  const [settings, setSettings] = useState<LoyaltySettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Catalogue Récompenses & Coupons
  const [rewards, setRewards] = useState<LoyaltyReward[]>([]);
  const [coupons, setCoupons] = useState<LoyaltyCoupon[]>([]);
  const [editingRewardId, setEditingRewardId] = useState<number | null>(null);
  const [rewardForm, setRewardForm] = useState({
    title: '',
    description: '',
    points_cost: '150',
    reward_type: 'discount' as 'discount' | 'product',
    discount_fcfa: '500',
    is_active: true
  });
  const [savingReward, setSavingReward] = useState(false);
  const [couponCodeInput, setCouponCodeInput] = useState('');
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  // Clients fidélisés
  const [members, setMembers] = useState<LoyaltyMember[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedMemberDetail, setSelectedMemberDetail] = useState<LoyaltyMember | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Ajout commande manuelle
  const [stampMember, setStampMember] = useState<LoyaltyMember | null>(null);
  const [stampAmount, setStampAmount] = useState('');
  const [stampReason, setStampReason] = useState('Commande directe (WhatsApp / Boutique)');
  const [stamping, setStamping] = useState(false);

  const onFeedbackRef = useRef(onFeedback);
  useEffect(() => {
    onFeedbackRef.current = onFeedback;
  }, [onFeedback]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [s, r, m, c] = await Promise.all([
        getLoyaltySettings(),
        getAdminLoyaltyRewards(),
        getAllLoyaltyMembers(),
        getAdminLoyaltyCoupons()
      ]);
      setSettings(s);
      setRewards(r || []);
      setMembers(m || []);
      setCoupons(c || []);
    } catch (err: any) {
      onFeedbackRef.current(err?.message || 'Erreur chargement module Fidélité', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!settings || !isGerant) return;
    setSavingSettings(true);
    try {
      const res = await updateLoyaltySettings({
        enabled: Boolean(settings.enabled),
        earn_mode: settings.earn_mode === 'order' ? 'order' : 'amount',
        points_per_unit: Math.max(1, Number(settings.points_per_unit) || 1),
        fcfa_per_point: Math.max(1, Number(settings.fcfa_per_point) || 100),
        points_per_order: Math.max(1, Number(settings.points_per_order) || 10),
        point_value_fcfa: Math.max(1, Number(settings.point_value_fcfa) || 1),
        min_points_to_redeem: Math.max(1, Number(settings.min_points_to_redeem) || 1),
        welcome_bonus_points: Math.max(0, Number(settings.welcome_bonus_points ?? 0))
      });
      setSettings(res.settings);
      onFeedback('Configuration fidélité (Niveau 1) enregistrée.');
    } catch (err: any) {
      onFeedback(err?.message || 'Impossible de sauvegarder la configuration', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleToggleProgram = async () => {
    if (!settings || !isGerant) return;
    const nextEnabled = !Boolean(settings.enabled);
    setSavingSettings(true);
    try {
      const res = await updateLoyaltySettings({ ...settings, enabled: nextEnabled });
      setSettings(res.settings);
      onFeedback(
        nextEnabled
          ? 'Programme de fidélité activé.'
          : 'Programme mis en pause (soldes et historiques conservés).'
      );
    } catch (err: any) {
      onFeedback(err?.message || 'Erreur lors du changement de statut', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const resetRewardForm = () => {
    setEditingRewardId(null);
    setRewardForm({
      title: '',
      description: '',
      points_cost: '150',
      reward_type: 'discount',
      discount_fcfa: '500',
      is_active: true
    });
  };

  const handleSaveReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isGerant) return;
    if (!rewardForm.title.trim()) {
      onFeedback('Veuillez renseigner le nom de la récompense.', 'error');
      return;
    }
    setSavingReward(true);
    try {
      const payload = {
        title: rewardForm.title.trim(),
        description: rewardForm.description.trim(),
        points_cost: Math.max(1, Number(rewardForm.points_cost) || 1),
        reward_type: rewardForm.reward_type,
        discount_fcfa: rewardForm.reward_type === 'discount' ? Math.max(0, Number(rewardForm.discount_fcfa) || 0) : 0,
        is_active: rewardForm.is_active
      };
      if (editingRewardId) {
        await updateLoyaltyReward(editingRewardId, payload);
        onFeedback('Récompense mise à jour.');
      } else {
        await createLoyaltyReward(payload);
        onFeedback('Nouvelle récompense ajoutée au catalogue.');
      }
      resetRewardForm();
      const updated = await getAdminLoyaltyRewards();
      setRewards(updated);
    } catch (err: any) {
      onFeedback(err?.message || 'Erreur lors de la sauvegarde de la récompense', 'error');
    } finally {
      setSavingReward(false);
    }
  };

  const handleToggleRewardActive = async (reward: LoyaltyReward) => {
    if (!isGerant) return;
    try {
      await updateLoyaltyReward(reward.id, { is_active: !Boolean(reward.is_active) });
      setRewards((prev) =>
        prev.map((r) => (r.id === reward.id ? { ...r, is_active: reward.is_active ? 0 : 1 } : r))
      );
      onFeedback(reward.is_active ? 'Récompense désactivée.' : 'Récompense activée.');
    } catch (err: any) {
      onFeedback(err?.message || 'Erreur mise à jour statut', 'error');
    }
  };

  const handleDeleteReward = async (reward: LoyaltyReward) => {
    if (!isGerant) return;
    if (!window.confirm(`Supprimer définitivement la récompense « ${reward.title} » ?`)) return;
    try {
      await deleteLoyaltyReward(reward.id);
      setRewards((prev) => prev.filter((r) => r.id !== reward.id));
      onFeedback('Récompense supprimée.');
    } catch (err: any) {
      onFeedback(err?.message || 'Erreur suppression récompense', 'error');
    }
  };

  const handleValidateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCodeInput.trim()) return;
    setValidatingCoupon(true);
    try {
      const res = await validateAdminLoyaltyCoupon(couponCodeInput.trim());
      onFeedback(res.message || 'Récompense validée !');
      setCouponCodeInput('');
      const updatedCoupons = await getAdminLoyaltyCoupons();
      setCoupons(updatedCoupons);
    } catch (err: any) {
      onFeedback(err?.message || 'Code récompense invalide', 'error');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleOpenMemberHistory = async (member: LoyaltyMember) => {
    setLoadingDetail(true);
    setSelectedMemberDetail(member);
    try {
      const full = await getLoyaltyMember(member.phone);
      if (full) setSelectedMemberDetail(full);
    } catch {
      // Conserver les données résumées si erreur réseau
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleConfirmStamp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stampMember) return;
    setStamping(true);
    try {
      await addLoyaltyOrderStamp({
        phone: stampMember.phone,
        amountFcfa: Number(stampAmount) || 0,
        reason: stampReason.trim() || 'Commande directe (WhatsApp / Boutique)'
      });
      onFeedback(`Commande enregistrée sur le compte de ${stampMember.name}.`);
      setStampMember(null);
      setStampAmount('');
      const updatedMembers = await getAllLoyaltyMembers();
      setMembers(updatedMembers);
    } catch (err: any) {
      onFeedback(err?.message || "Erreur lors de l'ajout de la commande", 'error');
    } finally {
      setStamping(false);
    }
  };

  const handleResetPin = async (member: LoyaltyMember) => {
    if (!window.confirm(`Réinitialiser le code PIN de ${member.name} (${member.phone}) ?`)) return;
    try {
      await resetLoyaltyMemberPin(member.phone);
      onFeedback(`Code PIN réinitialisé pour ${member.name}.`);
    } catch (err: any) {
      onFeedback(err?.message || 'Erreur réinitialisation PIN', 'error');
    }
  };

  // Calcul du taux de récompense effectif (Mode A)
  const effectiveRatePercent =
    settings && settings.earn_mode !== 'order'
      ? (((Number(settings.points_per_unit) || 1) * (Number(settings.point_value_fcfa) || 1)) /
          Math.max(1, Number(settings.fcfa_per_point) || 100)) *
        100
      : null;

  const filteredMembers = members.filter((m) => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return m.name.toLowerCase().includes(q) || m.phone.toLowerCase().includes(q);
  });

  const totalPointsCirculation = members.reduce((sum, m) => sum + (Number(m.points) || 0), 0);
  const totalRewardsUsed = coupons.length;
  const programEnabled = Boolean(settings?.enabled);
  const pointValueFcfa = Math.max(1, Number(settings?.point_value_fcfa) || 1);

  if (loading && !settings) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-sm text-gray-400">
        <Loader2 size={18} className="animate-spin" />
        <span>Chargement du module Fidélité...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-2xl font-bold tracking-tight text-white">Fidélité</h2>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                programEnabled
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-zinc-500/10 border-zinc-500/30 text-gray-400'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${programEnabled ? 'bg-emerald-500' : 'bg-gray-400'}`} />
              {programEnabled ? 'Programme actif' : 'Programme désactivé'}
            </span>
          </div>
          <p className="text-sm text-gray-400 mt-0.5">
            Configuration simple (Niveau 1) : accumulation de points, valeur en FCFA, catalogue de récompenses et suivi clients.
          </p>
        </div>

        {isGerant && settings && (
          <button
            type="button"
            disabled={savingSettings}
            onClick={handleToggleProgram}
            className={`px-3.5 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition shrink-0 ${
              programEnabled
                ? 'border-rose-500/35 bg-[#111827] hover:bg-rose-500/10 text-rose-400'
                : 'bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white'
            }`}
          >
            <Power size={14} />
            <span>{programEnabled ? 'Désactiver temporairement' : 'Activer le programme'}</span>
          </button>
        )}
      </div>

      {/* Résumé rapide KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="axiom-dark-card p-4 rounded-xl border space-y-1">
          <div className="flex items-center justify-between text-xs axiom-dark-muted font-medium">
            <span>Clients fidélisés</span>
            <Users size={15} className="text-[#F8BE40]" />
          </div>
          <div className="text-2xl font-bold axiom-dark-title tabular-nums">{members.length}</div>
          <p className="text-[11px] axiom-dark-muted">Comptes actifs sur la boutique</p>
        </div>

        <div className="p-4 rounded-xl bg-[#111827] border border-white/10 space-y-1">
          <div className="flex items-center justify-between text-xs text-gray-400 font-medium">
            <span>Points en circulation</span>
            <Award size={15} />
          </div>
          <div className="text-2xl font-bold text-white tabular-nums">
            {totalPointsCirculation.toLocaleString('fr-FR')} pts
          </div>
          <p className="text-[11px] text-gray-400">
            Valeur indicative : {(totalPointsCirculation * pointValueFcfa).toLocaleString('fr-FR')} FCFA
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#111827] border border-white/10 space-y-1">
          <div className="flex items-center justify-between text-xs text-gray-400 font-medium">
            <span>Récompenses échangées</span>
            <Gift size={15} />
          </div>
          <div className="text-2xl font-bold text-white tabular-nums">{totalRewardsUsed}</div>
          <p className="text-[11px] text-gray-400">
            {rewards.filter((r) => Boolean(r.is_active)).length} récompense(s) active(s) au catalogue
          </p>
        </div>
      </div>

      {/* Sous-navigation */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-2 overflow-x-auto">
        {isGerant && (
          <button
            type="button"
            onClick={() => setSubTab('config')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition whitespace-nowrap ${
              subTab === 'config'
                ? 'bg-zinc-900 text-white'
                : 'text-gray-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Settings size={14} />
            <span>Configuration</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setSubTab('rewards')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition whitespace-nowrap ${
            subTab === 'rewards'
              ? 'bg-zinc-900 text-white'
              : 'text-gray-400 hover:bg-white/5 hover:text-white'
          }`}
        >
          <Gift size={14} />
          <span>Catalogue &amp; Codes ({rewards.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('clients')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition whitespace-nowrap ${
            subTab === 'clients'
              ? 'bg-zinc-900 text-white'
              : 'text-gray-400 hover:bg-white/5 hover:text-white'
          }`}
        >
          <Users size={14} />
          <span>Clients fidélisés ({members.length})</span>
        </button>
      </div>

      {/* ============================================================ */}
      {/* SOUS-ONGLET 1 : CONFIGURATION NIVEAU 1 (GÉRANT)              */}
      {/* ============================================================ */}
      {subTab === 'config' && isGerant && settings && (
        <form onSubmit={handleSaveSettings} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-5">
            {/* Mode d'accumulation */}
            <div className="p-5 rounded-xl bg-[#111827] border border-white/10 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-white">1. Mode d'accumulation des points</h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Choisissez comment vos clients gagnent des points sur chaque commande validée.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, earn_mode: 'amount' })}
                  className={`p-4 rounded-xl border text-left transition cursor-pointer space-y-1.5 ${
                    settings.earn_mode !== 'order'
                      ? 'border-zinc-900 bg-white/10 ring-1 ring-zinc-900/20'
                      : 'border-white/10 hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">Mode A — Selon le montant dépensé</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400">
                      Recommandé
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-300 leading-relaxed">
                    Plus le client dépense, plus il gagne de points. Adapté quand les paniers varient beaucoup (d'une douceur à un gâteau d'événement).
                  </p>
                  <p className="text-[11px] text-gray-400 italic">
                    Ex. : 1 point pour chaque tranche de 100 FCFA dépensés.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, earn_mode: 'order' })}
                  className={`p-4 rounded-xl border text-left transition cursor-pointer space-y-1.5 ${
                    settings.earn_mode === 'order'
                      ? 'border-zinc-900 bg-white/10 ring-1 ring-zinc-900/20'
                      : 'border-white/10 hover:bg-white/5'
                  }`}
                >
                  <div className="text-xs font-bold text-white">Mode B — Par commande validée</div>
                  <p className="text-[11px] text-gray-300 leading-relaxed">
                    Le client reçoit un nombre fixe de points à chaque commande payée, peu importe le montant. Idéal pour récompenser la fréquence des visites.
                  </p>
                  <p className="text-[11px] text-gray-400 italic">
                    Ex. : 10 points offerts à chaque commande validée.
                  </p>
                </button>
              </div>

              {settings.earn_mode !== 'order' ? (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                        Points accordés
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={settings.points_per_unit ?? 1}
                        onChange={(e) =>
                          setSettings({ ...settings, points_per_unit: Math.max(1, Number(e.target.value) || 1) })
                        }
                        className="w-full px-3 py-2 rounded-lg border text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                        Pour chaque tranche dépensée (FCFA)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={settings.fcfa_per_point}
                        onChange={(e) =>
                          setSettings({ ...settings, fcfa_per_point: Math.max(1, Number(e.target.value) || 100) })
                        }
                        className="w-full px-3 py-2 rounded-lg border text-sm"
                      />
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-white/5 border border-white/10 text-xs text-gray-300">
                    <strong className="text-white">Exemple concret :</strong> pour une commande de{' '}
                    <strong className="text-white">10 000 FCFA</strong>, le client gagne{' '}
                    <strong className="text-emerald-400">
                      {(
                        Math.floor(10000 / Math.max(1, Number(settings.fcfa_per_point) || 100)) *
                        Math.max(1, Number(settings.points_per_unit) || 1)
                      ).toLocaleString('fr-FR')}{' '}
                      points
                    </strong>{' '}
                    (soit{' '}
                    <strong className="text-white">
                      {(
                        Math.floor(10000 / Math.max(1, Number(settings.fcfa_per_point) || 100)) *
                        Math.max(1, Number(settings.points_per_unit) || 1) *
                        pointValueFcfa
                      ).toLocaleString('fr-FR')}{' '}
                      FCFA
                    </strong>{' '}
                    de réduction).
                  </div>
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  <div className="max-w-xs">
                    <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                      Points fixes attribués par commande validée
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={settings.points_per_order ?? 10}
                      onChange={(e) =>
                        setSettings({ ...settings, points_per_order: Math.max(1, Number(e.target.value) || 10) })
                      }
                      className="w-full px-3 py-2 rounded-lg border text-sm"
                    />
                  </div>
                  <div className="p-3 rounded-lg bg-white/5 border border-white/10 text-xs text-gray-300">
                    <strong className="text-white">Exemple concret :</strong> chaque commande validée (qu'elle soit de 5 000 FCFA ou 30 000 FCFA) rapporte exactement{' '}
                    <strong className="text-emerald-400">
                      {Math.max(1, Number(settings.points_per_order) || 10).toLocaleString('fr-FR')} points
                    </strong>{' '}
                    (soit{' '}
                    <strong className="text-white">
                      {(Math.max(1, Number(settings.points_per_order) || 10) * pointValueFcfa).toLocaleString('fr-FR')} FCFA
                    </strong>{' '}
                    de réduction).
                  </div>
                </div>
              )}
            </div>

            {/* Valeur des points & Bonus de bienvenue */}
            <div className="p-5 rounded-xl bg-[#111827] border border-white/10 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-white">2. Valeur d'un point &amp; bienvenue</h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Définissez combien vaut 1 point lorsqu'un client l'utilise en réduction dans le panier.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Valeur d'1 point (FCFA)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={settings.point_value_fcfa}
                    onChange={(e) =>
                      setSettings({ ...settings, point_value_fcfa: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Seuil min. d'utilisation (pts)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={settings.min_points_to_redeem}
                    onChange={(e) =>
                      setSettings({ ...settings, min_points_to_redeem: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Bonus de bienvenue (pts)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settings.welcome_bonus_points}
                    onChange={(e) =>
                      setSettings({ ...settings, welcome_bonus_points: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-5 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {savingSettings && <Loader2 size={14} className="animate-spin" />}
                  <span>Enregistrer la configuration</span>
                </button>
              </div>
            </div>
          </div>

          {/* Résumé en direct du fonctionnement */}
          <div className="lg:col-span-4 space-y-4">
            <div className="p-5 rounded-xl bg-[#111827] border border-white/10 space-y-3">
              <h3 className="text-sm font-bold text-white">Résumé du barème</h3>

              <div className="space-y-2 text-xs text-gray-300">
                <div className="flex justify-between gap-2">
                  <span className="text-gray-400">Statut :</span>
                  <strong className="text-white">{programEnabled ? 'Actif' : 'En pause'}</strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-gray-400">Gain :</span>
                  <strong className="text-white text-right">
                    {settings.earn_mode === 'order'
                      ? `${settings.points_per_order ?? 10} pts / commande`
                      : `${settings.points_per_unit ?? 1} pt / ${Number(settings.fcfa_per_point).toLocaleString('fr-FR')} F`}
                  </strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-gray-400">Valeur :</span>
                  <strong className="text-white">
                    100 pts = {(100 * pointValueFcfa).toLocaleString('fr-FR')} FCFA
                  </strong>
                </div>
                {effectiveRatePercent !== null && (
                  <div className="flex justify-between gap-2 pt-2 border-t border-white/10">
                    <span className="text-gray-400">Taux effectif :</span>
                    <strong className="text-emerald-400 text-sm tabular-nums">
                      {effectiveRatePercent.toFixed(1)} %
                    </strong>
                  </div>
                )}
              </div>

              {effectiveRatePercent !== null && effectiveRatePercent > 5 && (
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-300 flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <span>Un taux supérieur à 5 % peut réduire vos marges. Un barème entre 2 % et 3 % est recommandé.</span>
                </div>
              )}

              <p className="text-[11px] text-gray-400 leading-relaxed pt-1">
                Si vous désactivez le programme, les clients ne gagnent plus de nouveaux points mais conservent l'intégralité de leur solde et historique.
              </p>
            </div>
          </div>
        </form>
      )}

      {/* ============================================================ */}
      {/* SOUS-ONGLET 2 : CATALOGUE DE RÉCOMPENSES & VALIDATION CODES  */}
      {/* ============================================================ */}
      {subTab === 'rewards' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Colonne gauche : Création / Édition récompense (Gérant) + Validation code (Gérant & Employé) */}
          <div className="lg:col-span-5 space-y-5">
            {/* Validation code récompense présenté par le client */}
            <form
              onSubmit={handleValidateCoupon}
              className="p-5 rounded-xl bg-[#111827] border border-white/10 space-y-3"
            >
              <div className="flex items-center gap-2">
                <Ticket size={16} className="text-amber-500" />
                <h3 className="text-sm font-bold text-white">Valider un code récompense</h3>
              </div>
              <p className="text-xs text-gray-400">
                Saisissez le code (ex. <span className="font-mono">CPN-12345</span>) présenté par le client pour marquer sa récompense comme utilisée.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponCodeInput}
                  onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                  placeholder="CPN-XXXXX"
                  className="flex-1 px-3 py-2 rounded-lg border text-sm font-mono uppercase"
                />
                <button
                  type="submit"
                  disabled={validatingCoupon || !couponCodeInput.trim()}
                  className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {validatingCoupon ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                  <span>Valider</span>
                </button>
              </div>
            </form>

            {/* Formulaire création / modification récompense (Gérant uniquement) */}
            {isGerant && (
              <form
                onSubmit={handleSaveReward}
                className="p-5 rounded-xl bg-[#111827] border border-white/10 space-y-3.5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    {editingRewardId ? 'Modifier la récompense' : 'Nouvelle récompense'}
                  </h3>
                  {editingRewardId && (
                    <button
                      type="button"
                      onClick={resetRewardForm}
                      className="text-xs text-gray-400 hover:text-white cursor-pointer"
                    >
                      Annuler
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">Nom de la récompense</label>
                  <input
                    type="text"
                    required
                    value={rewardForm.title}
                    onChange={(e) => setRewardForm({ ...rewardForm, title: e.target.value })}
                    placeholder="Ex: Réduction 1 000 FCFA ou Crêpe offerte"
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={rewardForm.description}
                    onChange={(e) => setRewardForm({ ...rewardForm, description: e.target.value })}
                    placeholder="Conditions ou précision courte..."
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">Type</label>
                    <select
                      value={rewardForm.reward_type}
                      onChange={(e) =>
                        setRewardForm({
                          ...rewardForm,
                          reward_type: e.target.value === 'discount' ? 'discount' : 'product'
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border text-sm"
                    >
                      <option value="discount">Réduction (FCFA)</option>
                      <option value="product">Produit offert</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">Coût (points)</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={rewardForm.points_cost}
                      onChange={(e) => setRewardForm({ ...rewardForm, points_cost: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border text-sm"
                    />
                  </div>
                </div>

                {rewardForm.reward_type === 'discount' && (
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Montant de la réduction (FCFA)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={rewardForm.discount_fcfa}
                      onChange={(e) => setRewardForm({ ...rewardForm, discount_fcfa: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border text-sm"
                    />
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={rewardForm.is_active}
                    onChange={(e) => setRewardForm({ ...rewardForm, is_active: e.target.checked })}
                  />
                  <span>Récompense active (visible par les clients)</span>
                </label>

                <button
                  type="submit"
                  disabled={savingReward}
                  className="w-full py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {savingReward ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                  <span>{editingRewardId ? 'Mettre à jour' : 'Ajouter au catalogue'}</span>
                </button>
              </form>
            )}
          </div>

          {/* Colonne droite : Liste du catalogue + derniers codes échangés */}
          <div className="lg:col-span-7 space-y-5">
            <div className="p-5 rounded-xl bg-[#111827] border border-white/10 space-y-3">
              <h3 className="text-sm font-bold text-white">Catalogue des récompenses ({rewards.length})</h3>
              {rewards.length === 0 ? (
                <p className="text-xs text-gray-400 py-4">Aucune récompense configurée pour le moment.</p>
              ) : (
                <div className="space-y-2.5">
                  {rewards.map((r) => (
                    <div
                      key={r.id}
                      className="p-3.5 rounded-lg border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-white">{r.title}</span>
                          <span className="text-[11px] font-semibold text-gray-400">
                            • {r.reward_type === 'discount' ? 'Réduction' : 'Produit offert'}
                          </span>
                          {!r.is_active && (
                            <span className="text-[10px] font-semibold text-rose-400 uppercase">Désactivée</span>
                          )}
                        </div>
                        {r.description && <p className="text-xs text-gray-400">{r.description}</p>}
                        <div className="text-xs font-bold text-white tabular-nums pt-0.5">
                          {Number(r.points_cost).toLocaleString('fr-FR')} points
                          {r.reward_type === 'discount' && Number(r.discount_fcfa) > 0 && (
                            <span className="text-gray-400 font-normal">
                              {' '}
                              (valeur {Number(r.discount_fcfa).toLocaleString('fr-FR')} FCFA)
                            </span>
                          )}
                        </div>
                      </div>

                      {isGerant && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleRewardActive(r)}
                            className="px-2.5 py-1.5 rounded-lg border border-white/15 text-[11px] font-semibold text-white hover:bg-white/10 cursor-pointer"
                          >
                            {r.is_active ? 'Désactiver' : 'Activer'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRewardId(r.id);
                              setRewardForm({
                                title: r.title,
                                description: r.description || '',
                                points_cost: String(r.points_cost),
                                reward_type: r.reward_type === 'discount' ? 'discount' : 'product',
                                discount_fcfa: String(r.discount_fcfa || 0),
                                is_active: Boolean(r.is_active)
                              });
                            }}
                            title="Modifier"
                            className="p-1.5 rounded-lg border border-white/15 text-gray-300 hover:bg-white/10 cursor-pointer"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteReward(r)}
                            title="Supprimer"
                            className="p-1.5 rounded-lg border border-white/15 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Historique des récompenses échangées */}
            <div className="p-5 rounded-xl bg-[#111827] border border-white/10 space-y-3">
              <h3 className="text-sm font-bold text-white">Dernières récompenses échangées ({coupons.length})</h3>
              {coupons.length === 0 ? (
                <p className="text-xs text-gray-400 py-2">Aucun échange enregistré pour l'instant.</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {coupons.slice(0, 15).map((c) => (
                    <div key={c.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">
                          {c.reward_title}{' '}
                          <span className="font-mono text-gray-400">({c.code})</span>
                        </div>
                        <div className="text-[11px] text-gray-400">
                          {c.member_name || 'Client'} ({c.phone}) • -{c.points_spent} pts
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          c.status === 'USED' ? 'text-gray-400' : 'text-emerald-400'
                        }`}
                      >
                        {c.status === 'USED' ? 'Utilisé' : 'Actif'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* SOUS-ONGLET 3 : GESTION DES CLIENTS FIDÉLISÉS (§7)           */}
      {/* ============================================================ */}
      {subTab === 'clients' && (
        <div className="p-5 rounded-xl bg-[#111827] border border-white/10 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-white">Comptes fidélité clients ({filteredMembers.length})</h3>
            <div className="relative w-full sm:w-72">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Rechercher nom ou téléphone..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border text-xs"
              />
            </div>
          </div>

          {filteredMembers.length === 0 ? (
            <p className="text-xs text-gray-400 py-6 text-center">Aucun client fidélité trouvé.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] text-gray-400 uppercase">
                    <th className="py-2.5 pr-3 font-semibold">Client</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Solde</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Gagnés</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Dépensés</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Récompenses</th>
                    <th className="py-2.5 pl-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredMembers.map((m) => (
                    <tr key={m.phone} className="hover:bg-white/5 transition-colors">
                      <td className="py-3 pr-3">
                        <div className="font-bold text-white">{m.name}</div>
                        <div className="font-mono text-[11px] text-gray-400">{m.phone}</div>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        <div className="font-bold text-white">{Number(m.points).toLocaleString('fr-FR')} pts</div>
                        <div className="text-[11px] text-gray-400">
                          {(Number(m.points) * pointValueFcfa).toLocaleString('fr-FR')} F
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-emerald-400 tabular-nums">
                        +{Number(m.total_earned || 0).toLocaleString('fr-FR')}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-gray-300 tabular-nums">
                        -{Number(m.total_spent_points || 0).toLocaleString('fr-FR')}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-white tabular-nums">
                        {Number(m.rewards_used_count || 0)}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenMemberHistory(m)}
                            title="Voir l'historique"
                            className="px-2.5 py-1.5 rounded-lg border border-white/15 text-[11px] font-semibold text-white hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <History size={12} />
                            <span>Historique</span>
                          </button>
                          {isGerant && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setStampMember(m);
                                  setStampAmount('');
                                  setStampReason('Commande directe (WhatsApp / Boutique)');
                                }}
                                title="Ajouter une commande directe"
                                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                + Points
                              </button>
                              <button
                                type="button"
                                onClick={() => handleResetPin(m)}
                                title="Réinitialiser le PIN"
                                className="p-1.5 rounded-lg border border-white/15 text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
                              >
                                <KeyRound size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MODALE HISTORIQUE CLIENT */}
      {selectedMemberDetail && (
        <div
          onClick={() => setSelectedMemberDetail(null)}
          className="fixed inset-0 z-[85] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl bg-[#111827] border border-white/15 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-white">{selectedMemberDetail.name}</h4>
                <p className="text-xs font-mono text-gray-400">{selectedMemberDetail.phone}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMemberDetail(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 max-h-[65vh] overflow-y-auto space-y-4">
              <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                <div className="p-2.5 rounded-lg border border-white/10">
                  <div className="text-gray-400 text-[11px]">Solde</div>
                  <div className="font-bold text-white text-sm tabular-nums">{selectedMemberDetail.points} pts</div>
                </div>
                <div className="p-2.5 rounded-lg border border-white/10">
                  <div className="text-gray-400 text-[11px]">Total gagné</div>
                  <div className="font-bold text-emerald-400 text-sm tabular-nums">
                    +{selectedMemberDetail.total_earned || 0}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg border border-white/10">
                  <div className="text-gray-400 text-[11px]">Total dépensé</div>
                  <div className="font-bold text-gray-300 text-sm tabular-nums">
                    -{selectedMemberDetail.total_spent_points || 0}
                  </div>
                </div>
              </div>

              {loadingDetail ? (
                <div className="py-6 flex justify-center text-xs text-gray-400 gap-2">
                  <Loader2 size={15} className="animate-spin" /> Chargement de l'historique...
                </div>
              ) : (selectedMemberDetail.history || []).length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-4">Aucune opération enregistrée.</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {(selectedMemberDetail.history || []).map((h) => (
                    <div key={h.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="text-white">{h.description}</p>
                        <p className="text-[11px] text-gray-400">
                          {new Date(h.created_at).toLocaleString('fr-FR')}
                        </p>
                      </div>
                      <span
                        className={`font-bold tabular-nums shrink-0 ${
                          h.points >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {h.points >= 0 ? `+${h.points}` : h.points} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODALE AJOUT COMMANDE / POINTS MANUELS */}
      {stampMember && (
        <div
          onClick={() => setStampMember(null)}
          className="fixed inset-0 z-[85] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmStamp}
            className="w-full max-w-md rounded-xl bg-[#111827] border border-white/15 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">Créditer une commande directe</h4>
              <button
                type="button"
                onClick={() => setStampMember(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-gray-400">
              Client : <strong className="text-white">{stampMember.name}</strong> ({stampMember.phone})
            </p>
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">Montant de la commande (FCFA)</label>
              <input
                type="number"
                min={0}
                required
                value={stampAmount}
                onChange={(e) => setStampAmount(e.target.value)}
                placeholder="Ex: 15000"
                className="w-full px-3 py-2 rounded-lg border text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">Motif</label>
              <input
                type="text"
                value={stampReason}
                onChange={(e) => setStampReason(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStampMember(null)}
                className="px-3.5 py-2 rounded-lg border border-white/15 text-xs font-semibold text-gray-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={stamping}
                className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {stamping && <Loader2 size={14} className="animate-spin" />}
                <span>Créditer les points</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
