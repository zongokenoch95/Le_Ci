import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Header } from './components/Header';
import { ScrollToTop } from './components/ScrollToTop';
import { Footer } from './components/Footer';
import { PageLoader } from './components/PageLoader';
import { FloatingCartButton } from './components/FloatingCartButton';
import { CartProvider } from './context/CartContext';
import { Home } from './pages/Home';
import { Catalogue } from './pages/Catalogue';
import { CustomOrder } from './pages/CustomOrder';
import { Promotions } from './pages/Promotions';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminLogin } from './pages/AdminLogin';
import { Payment } from './pages/Payment';
import { OtherPayment } from './pages/OtherPayment';
import { Loyalty } from './pages/Loyalty';
import { About } from './pages/About';
import { LegalMentions } from './pages/LegalMentions';
import { Cart } from './pages/Cart';
import { BackButton } from '../components/BackButton.jsx';
import '../styles/index.css';

function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAdminRoute = location.pathname.startsWith('/admin');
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
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/catalogue" element={<Catalogue />} />
          <Route path="/nos-douceurs" element={<Catalogue />} />
          <Route path="/nos-produits" element={<Catalogue />} />
          <Route path="/sur-commande" element={<CustomOrder />} />
          <Route path="/promotions" element={<Promotions />} />
          <Route path="/panier" element={<Cart />} />
          
          {/* Espace Administration Isolé (Authentification Forte & RBAC) */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<AdminDashboard />} />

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
      </main>
      {!isAdminRoute && <Footer />}
      <FloatingCartButton />
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <CartProvider>
        <PageLoader />
        <ScrollToTop />
        <AppShell />
      </CartProvider>
    </Router>
  );
}
