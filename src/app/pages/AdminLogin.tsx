import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { motion, MotionConfig } from 'motion/react';
import {
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  Loader2,
  AlertCircle,
  Lock,
  Sparkles
} from 'lucide-react';
import { loginAdmin, getAuthToken, getStoredAdminUser } from '../services/api';
import { STATIC_MEDIA } from '../constants/media';

const PORTAL_PASTRY_IMAGE =
  'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_900/v1795894797/tarte-cover.webp';

const EASE_SNAPPY = [0.16, 1, 0.3, 1] as const;

export function AdminLogin() {
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false);

  useEffect(() => {
    const token = getAuthToken();
    const user = getStoredAdminUser();
    if (token && user) {
      navigate('/portailLECI2026', { replace: true });
    }

    if (location.state && (location.state as { expired?: boolean }).expired) {
      setSessionExpiredNotice(true);
    }
  }, [navigate, location]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMessage('Veuillez renseigner votre adresse e-mail et votre mot de passe.');
      return;
    }

    setLoading(true);
    setErrorMessage('');

    try {
      const res = await loginAdmin({ email: email.trim(), password });
      if (res.success && res.token) {
        navigate('/portailLECI2026', { replace: true });
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Identifiants invalides ou accès restreint.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F5EFE6] text-[#281911] flex items-center justify-center p-4 sm:p-6 lg:p-10 relative overflow-hidden">
        {/* Halo doux d'ambiance cacao & or */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -left-24 w-[420px] h-[420px] rounded-full bg-[#F8BE40]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -right-24 w-[460px] h-[460px] rounded-full bg-[#4A2B1D]/10 blur-3xl"
        />

        <motion.main
          initial={{ opacity: 0, scale: 0.97, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.32, ease: EASE_SNAPPY }}
          className="relative z-10 w-full max-w-[1040px] bg-white rounded-[32px] p-3 sm:p-4 lg:p-5 shadow-[0_28px_80px_-24px_rgba(40,25,17,0.18)] border border-[#281911]/[0.06] grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch"
        >
          {/* Panneau gauche éditorial — inspiré de la maquette, adapté au thème Cacao / Or / Antigritas */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, delay: 0.05, ease: EASE_SNAPPY }}
            className="lg:col-span-6 relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#3D2315] via-[#2B180E] to-[#1D1009] text-white flex flex-col justify-between p-6 sm:p-8 lg:p-10 min-h-[260px] lg:min-h-[600px]"
          >
            {/* Lueur dorée discrète */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 -right-16 w-72 h-72 rounded-full bg-[#F8BE40]/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 inset-x-0 h-44 bg-gradient-to-t from-[#160B06]/90 via-[#160B06]/35 to-transparent z-10"
            />

            {/* Texte d'accroche haut centré */}
            <div className="relative z-20 flex flex-col items-center text-center">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium tracking-wider uppercase text-[#F8D78B] mb-5">
                <Sparkles size={13} />
                <span>Espace Maison Lê-Ci</span>
              </div>

              <h1 className="font-antigritas font-light text-3xl sm:text-4xl lg:text-[42px] leading-[1.12] tracking-normal text-white max-w-md mx-auto">
                Simplifiez la gestion de{' '}
                <span className="relative inline-block text-[#F8BE40]">
                  votre atelier.
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 220 14"
                    fill="none"
                    className="w-full h-3 mt-0.5 text-[#F8BE40]"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M3 10.5C58 3.2 152 1.8 217 9.5"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h1>

              <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-[#F5E8D7]/80 max-w-sm mx-auto">
                Suivez vos commandes en temps réel, vos paiements Mobile Money validés et votre carte artisanale depuis un tableau de bord intuitif.
              </p>
            </div>

            {/* Visuel création artisanale intégré en bas du panneau */}
            <div className="relative z-20 mt-6 lg:mt-8 -mb-6 sm:-mb-8 lg:-mb-10 mx-auto w-full max-w-[330px] sm:max-w-[360px]">
              <div className="relative overflow-hidden rounded-t-[26px] border-t border-x border-[#F8BE40]/25 shadow-[0_-12px_36px_rgba(0,0,0,0.35)] bg-[#23140C]">
                <img
                  src={PORTAL_PASTRY_IMAGE}
                  alt="Création pâtissière artisanale Les Douceurs de Lê-Ci"
                  className="w-full h-[210px] sm:h-[240px] lg:h-[270px] object-cover object-center block"
                  loading="eager"
                />
                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#1A0E08] via-[#1A0E08]/50 to-transparent" />
                <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between text-xs text-[#F7EBDC]">
                  <span className="font-medium tracking-wide">Atelier Artisanal • Ouagadougou</span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#F8BE40] font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    En ligne
                  </span>
                </div>
              </div>
            </div>
          </motion.section>

          {/* Panneau droit — Formulaire épuré */}
          <section className="lg:col-span-6 flex flex-col justify-center px-4 py-6 sm:px-8 sm:py-10 lg:px-10">
            <div className="w-full max-w-md mx-auto">
              {/* Identité marque */}
              <div className="flex items-center justify-center gap-3 mb-7">
                <div className="w-11 h-11 rounded-full bg-[#281911] p-1.5 flex items-center justify-center shadow-sm ring-2 ring-[#F8BE40]/40">
                  <img
                    src={STATIC_MEDIA.logo}
                    alt="Logo Les Douceurs de Lê-Ci"
                    className="w-full h-full object-contain rounded-full"
                  />
                </div>
                <span className="font-antigritas font-light text-xl text-[#281911] tracking-wide">
                  Les Douceurs de Lê-Ci
                </span>
              </div>

              {/* Titre accueil */}
              <div className="text-center mb-7">
                <h2 className="font-antigritas font-light text-3xl sm:text-[34px] text-[#281911] leading-tight">
                  Bon retour
                </h2>
                <p className="mt-1.5 text-sm text-[#7A6356]">
                  Connectez-vous à votre espace de gestion
                </p>
              </div>

              {sessionExpiredNotice && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, ease: EASE_SNAPPY }}
                  className="mb-5 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-amber-900 text-xs leading-relaxed"
                >
                  <AlertCircle size={16} className="shrink-0 mt-0.5 text-amber-600" />
                  <span>Votre session a expiré par sécurité. Veuillez vous reconnecter.</span>
                </motion.div>
              )}

              {errorMessage && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, ease: EASE_SNAPPY }}
                  className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-800 text-xs leading-relaxed"
                >
                  <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-600" />
                  <span>{errorMessage}</span>
                </motion.div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="admin-email" className="sr-only">
                    Adresse e-mail professionnelle
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Adresse e-mail"
                    className="block w-full min-h-[52px] px-4 py-3.5 bg-[#F6F2EC] border border-[#281911]/[0.07] rounded-2xl text-[#281911] placeholder-[#8E796D] text-sm focus:outline-none focus:bg-white focus:border-[#D4AF37] focus:ring-4 focus:ring-[#F8BE40]/20 transition-all duration-150"
                  />
                </div>

                <div>
                  <label htmlFor="admin-password" className="sr-only">
                    Mot de passe
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mot de passe"
                      className="block w-full min-h-[52px] pl-4 pr-12 py-3.5 bg-[#F6F2EC] border border-[#281911]/[0.07] rounded-2xl text-[#281911] placeholder-[#8E796D] text-sm focus:outline-none focus:bg-white focus:border-[#D4AF37] focus:ring-4 focus:ring-[#F8BE40]/20 transition-all duration-150"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                      className="absolute inset-y-0 right-1 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#8E796D] hover:text-[#281911] transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end">
                  <span className="text-xs text-[#8E796D]">
                    Accès réservé Gérant &amp; Brigade
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[52px] flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl bg-[#F8BE40] hover:bg-[#ebb02e] text-black font-bold text-sm shadow-[0_10px_24px_-8px_rgba(248,190,64,0.65)] transition-all duration-150 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      <span>Connexion en cours...</span>
                    </>
                  ) : (
                    <>
                      <span>Se connecter</span>
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </form>

              {/* Séparateur & garanties de sécurité (reprend le rythme bas de la maquette) */}
              <div className="my-7 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#281911]/[0.08]" />
                <span className="text-[11px] font-medium text-[#8E796D]">
                  Portail protégé
                </span>
                <div className="h-px flex-1 bg-[#281911]/[0.08]" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="min-h-[46px] px-3.5 py-2.5 rounded-2xl border border-[#281911]/[0.09] bg-[#FCF9F4] flex items-center justify-center gap-2 text-xs font-medium text-[#4A2B1D]">
                  <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
                  <span>Session JWT</span>
                </div>
                <div className="min-h-[46px] px-3.5 py-2.5 rounded-2xl border border-[#281911]/[0.09] bg-[#FCF9F4] flex items-center justify-center gap-2 text-xs font-medium text-[#4A2B1D]">
                  <Lock size={15} className="text-[#C69214] shrink-0" />
                  <span>Accès RBAC</span>
                </div>
              </div>

              <p className="mt-7 text-center text-xs text-[#8E796D]">
                Besoin de revenir sur la vitrine ?{' '}
                <Link
                  to="/"
                  className="font-semibold text-[#4A2B1D] hover:text-[#281911] underline underline-offset-4 transition-colors"
                >
                  Retour à la boutique
                </Link>
              </p>
            </div>
          </section>
        </motion.main>
      </div>
    </MotionConfig>
  );
}
