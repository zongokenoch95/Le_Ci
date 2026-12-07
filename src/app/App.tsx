import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Header } from './components/Header';
import { ScrollToTop } from './components/ScrollToTop';
import { Footer } from './components/Footer';
import { PageLoader } from './components/PageLoader';
import { FloatingCartButton } from './components/FloatingCartButton';
import { CartProvider } from './context/CartContext';
import { Home } from './pages/Home';
import { BackButton } from '../components/BackButton.jsx';
import '../styles/index.css';

// Recharge automatiquement 1 fois si un chunk JS a changé après un déploiement Railway
function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      return await factory();
    } catch (err) {
      const key = 'le_ci_chunk_reload';
      const alreadyReloaded = sessionStorage.getItem(key);
      if (!alreadyReloaded) {
        sessionStorage.setItem(key, '1');
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
      sessionStorage.removeItem(key);
      throw err;
    }
  });
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Erreur affichage application:', error);
    const msg = error instanceof Error ? error.message : String(error);
    if (/Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk/i.test(msg)) {
      const key = 'le_ci_chunk_reload';
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1');
        window.location.reload();
      }
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#FDF8F2] text-[#2B1204] px-6 text-center gap-4">
          <h1 className="text-xl font-extrabold">Une mise à jour du site est disponible</h1>
          <p className="text-sm text-[#2B1204]/75 max-w-md">
            Actualisez la page pour charger la dernière version de Les Douceurs de Lê-Ci.
          </p>
          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem('le_ci_chunk_reload');
              window.location.reload();
            }}
            className="px-6 py-3 rounded-full bg-[#F8BE40] text-black font-extrabold text-sm shadow-md cursor-pointer"
          >
            Actualiser la page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Code-splitting des routes secondaires pour garder l'accueil ultra-léger au chargement initial
const Catalogue = lazyWithRetry(() => import('./pages/Catalogue').then((m) => ({ default: m.Catalogue })));
const CustomOrder = lazyWithRetry(() => import('./pages/CustomOrder').then((m) => ({ default: m.CustomOrder })));
const Promotions = lazyWithRetry(() => import('./pages/Promotions').then((m) => ({ default: m.Promotions })));
const AdminDashboard = lazyWithRetry(() => import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const AdminLogin = lazyWithRetry(() => import('./pages/AdminLogin').then((m) => ({ default: m.AdminLogin })));
const Payment = lazyWithRetry(() => import('./pages/Payment').then((m) => ({ default: m.Payment })));
const OtherPayment = lazyWithRetry(() => import('./pages/OtherPayment').then((m) => ({ default: m.OtherPayment })));
const Loyalty = lazyWithRetry(() => import('./pages/Loyalty').then((m) => ({ default: m.Loyalty })));
const About = lazyWithRetry(() => import('./pages/About').then((m) => ({ default: m.About })));
const LegalMentions = lazyWithRetry(() => import('./pages/LegalMentions').then((m) => ({ default: m.LegalMentions })));
const Cart = lazyWithRetry(() => import('./pages/Cart').then((m) => ({ default: m.Cart })));

function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAdminRoute = location.pathname.startsWith('/portailLECI2026');
  const showSecondaryNav = !isAdminRoute && location.pathname !== '/';

  return (
    <div className="flex flex-col min-h-screen">
      {!isAdminRoute && <Header />}
      <main className="flex-1">
        {showSecondaryNav && (
          <div className="bg-[#FDF8F2]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-1 flex items-center gap-2">
              <BackButton />
              <button
                type="button"
                onClick={() => navigate(1)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-700 border border-gray-200/80 text-[11px] font-medium transition cursor-pointer shrink-0"
                title="Page suivante"
              >
                <span>Suivant</span>
                <ArrowRight size={12} strokeWidth={2} />
              </button>
            </div>
          </div>
        )}
        <Suspense
          fallback={
            <div className="min-h-[60vh] flex items-center justify-center bg-[#FDF8F2]">
              <div className="w-8 h-8 rounded-full border-2 border-[#F8BE40] border-t-transparent animate-spin" />
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/catalogue" element={<Catalogue />} />
            <Route path="/nos-douceurs" element={<Catalogue />} />
            <Route path="/nos-produits" element={<Catalogue />} />
            <Route path="/sur-commande" element={<CustomOrder />} />
            <Route path="/promotions" element={<Promotions />} />
            <Route path="/panier" element={<Cart />} />
            
            {/* Espace Administration Isolé (Authentification Forte & RBAC) */}
            <Route path="/portailLECI2026/login" element={<AdminLogin />} />
            <Route path="/portailLECI2026" element={<AdminDashboard />} />

            {/* Fidélité & Paiement */}
            <Route path="/fidelite" element={<Loyalty />} />
            <Route path="/fidelisation" element={<Loyalty />} />
            <Route path="/paiement/:orderId" element={<Payment />} />
            <Route path="/pay/:token" element={<OtherPayment />} />

            {/* Redirections et pages légales */}
            <Route path="/a-propos" element={<About />} />
            <Route path="/mentions-legales" element={<LegalMentions />} />
            <Route path="/contact" element={<Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      {!isAdminRoute && <Footer />}
      <FloatingCartButton />
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <Router>
        <CartProvider>
          <PageLoader />
          <ScrollToTop />
          <AppShell />
        </CartProvider>
      </Router>
    </AppErrorBoundary>
  );
}
