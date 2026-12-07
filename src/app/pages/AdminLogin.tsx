import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { motion, MotionConfig } from 'motion/react';
import {
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { loginAdmin, getAuthToken, getStoredAdminUser } from '../services/api';
import { STATIC_MEDIA } from '../constants/media';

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
          className="relative z-10 w-full max-w-[460px] bg-white rounded-[32px] p-6 sm:p-10 shadow-[0_28px_80px_-24px_rgba(40,25,17,0.18)] border border-[#281911]/[0.06]"
        >
          {/* Formulaire centré */}
          <section className="flex flex-col justify-center">
            <div className="w-full max-w-md mx-auto">
              {/* Identité marque */}
              <div className="flex items-center justify-center gap-3 mb-7">
                <div className="w-24 h-24 rounded-full bg-[#281911] p-1.5 flex items-center justify-center shadow-sm ring-2 ring-[#F8BE40]/40">
                  <img
                    src={STATIC_MEDIA.logo}
                    alt="Logo Les Douceurs de Lê-Ci"
                    className="w-15 h-15 object-contain rounded-full"
                  />
                </div>

              </div>

              {/* Titre accueil */}
              <div className="text-center mb-7">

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

                <div className="pt-2">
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
                </div>
              </form>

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
