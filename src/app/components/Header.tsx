import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { totalItems } = useCart();

  const isHome = location.pathname === '/';

  // Navigation :
  // Gauche : Accueil, Nos douceurs, Gâteaux sur mesure
  // Droite : Mon compte, À propos, bouton Commander + icône Panier
  const leftNavItems = [
    { name: 'Accueil', path: '/' },
    { name: 'Nos douceurs', path: '/nos-douceurs' },
    { name: 'Gâteaux sur mesure', path: '/sur-commande' },
  ];

  const rightNavItems = [
    { name: 'Mon compte', path: '/fidelite' },
    { name: 'À propos', path: '/a-propos' },
  ];

  const allNavItems = [...leftNavItems, ...rightNavItems];

  const isActive = (path: string) => {
    if (
      path === '/nos-douceurs' &&
      (location.pathname === '/nos-douceurs' ||
        location.pathname === '/catalogue' ||
        location.pathname === '/nos-produits')
    ) {
      return true;
    }
    return location.pathname === path;
  };

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  return (
    <header
      className={`w-full z-40 transition-all duration-300 ${
        isHome
          ? `fixed top-0 left-0 right-0 ${
              scrolled
                ? 'bg-[#2B1204]/95 backdrop-blur-md border-b border-[#F8BE40]/25 shadow-sm'
                : 'bg-transparent'
            }`
          : 'sticky top-0 bg-[#2B1204]/95 backdrop-blur-md border-b border-[#F8BE40]/25'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 md:py-3">
        {/* ================================================================= */}
        {/* NAVBAR MOBILE (< md) : Sans pilule blanche                        */}
        {/* ================================================================= */}
        <div className="md:hidden">
          <div className="h-14 flex items-center justify-between relative">
            {/* Gauche : Texte « Menu » blanc */}
            <button
              type="button"
              className="px-2.5 py-1.5 -ml-1 rounded-lg transition cursor-pointer text-white hover:bg-white/10 text-sm sm:text-base font-bold tracking-wide"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Menu"
              aria-expanded={mobileMenuOpen}
            >
              <span>Menu</span>
            </button>

            {/* Centre : Logo */}
            <Link
              to="/"
              className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center"
              title="Les Douceurs de Lê Ci"
            >
              <img
                src="https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894778/logo.webp"
                alt="Logo Les Douceurs de Lê Ci"
                className="h-11 w-11 rounded-full object-contain drop-shadow-xs"
              />
            </Link>

            {/* Droite : Sac Panier blanc avec badge rouge gourmand */}
            <button
              type="button"
              onClick={() => navigate('/panier')}
              className="relative p-2 -mr-1 rounded-lg transition cursor-pointer text-white hover:bg-white/10"
              aria-label="Voir mon panier"
            >
              <ShoppingBag size={22} strokeWidth={1.85} />
              {totalItems > 0 && (
                <span className="absolute top-0.5 right-0 bg-[#C20A0A] text-white text-[10px] font-extrabold rounded-full h-4.5 min-w-[18px] px-1 flex items-center justify-center shadow-xs">
                  {totalItems}
                </span>
              )}
            </button>
          </div>

          {/* Menu déroulant mobile */}
          {mobileMenuOpen && (
            <div className="mt-2.5 rounded-3xl bg-white/98 backdrop-blur-md border border-gray-200/80 shadow-[0_14px_36px_rgba(43,18,4,0.18)] px-5 py-5 text-black">
              <nav className="flex flex-col gap-1.5">
                {allNavItems.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`px-3.5 py-2.5 rounded-xl text-sm font-bold transition ${
                      isActive(item.path)
                        ? 'bg-[#FDF8F2] text-[#C20A0A] border border-[#F8BE40]/50'
                        : 'text-black hover:bg-gray-100'
                    }`}
                  >
                    {item.name}
                  </Link>
                ))}

                <div className="pt-3 mt-2 border-t border-gray-200 flex flex-col gap-2">
                  <Link
                    to="/nos-douceurs"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full py-3 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] font-extrabold text-xs text-center shadow-sm transition"
                  >
                    Commander
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/panier');
                    }}
                    className="w-full py-3 rounded-full bg-gray-100 hover:bg-gray-200 text-black font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <ShoppingBag size={16} className="text-black" />
                    <span>Mon Panier ({totalItems} article{totalItems > 1 ? 's' : ''})</span>
                  </button>
                </div>
              </nav>
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* NAVBAR DESKTOP (md+) : Barre épurée sans pilule blanche           */}
        {/* ================================================================= */}
        <div className="hidden md:flex relative h-14 items-center justify-between">
          {/* Liens de Gauche */}
          <nav className="relative z-20 flex-1 flex items-center justify-start gap-5 lg:gap-7 pr-14 lg:pr-16">
            {leftNavItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`text-sm lg:text-base tracking-wide whitespace-nowrap transition-colors duration-200 relative py-1 ${
                  isActive(item.path)
                    ? 'text-white font-bold'
                    : 'text-white/95 hover:text-[#F8BE40] font-semibold'
                }`}
              >
                {item.name}
                {isActive(item.path) && (
                  <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#F8BE40] rounded-full" />
                )}
              </Link>
            ))}
          </nav>

          {/* Logo centré */}
          <Link
            to="/"
            className="group absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-14 h-14 lg:w-16 lg:h-16 flex items-center justify-center"
            title="Les Douceurs de Lê Ci - Accueil"
          >
            <img
              src="https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894778/logo.webp"
              alt="Logo Les Douceurs de Lê Ci"
              className="w-full h-full object-contain rounded-full select-none transition-transform duration-300 group-hover:scale-105"
            />
          </Link>

          {/* Liens de Droite + Bouton Commander + Icône Panier */}
          <div className="relative z-20 flex-1 flex items-center justify-end gap-4 lg:gap-6 pl-14 lg:pl-16">
            <nav className="flex items-center gap-4 lg:gap-6">
              {rightNavItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`text-sm lg:text-base tracking-wide whitespace-nowrap transition-colors duration-200 relative py-1 ${
                    isActive(item.path)
                      ? 'text-white font-bold'
                      : 'text-white/95 hover:text-[#F8BE40] font-semibold'
                  }`}
                >
                  {item.name}
                  {isActive(item.path) && (
                    <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#F8BE40] rounded-full" />
                  )}
                </Link>
              ))}
            </nav>

            <Link
              to="/nos-douceurs"
              className="px-4 lg:px-5 py-1.5 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] text-sm lg:text-base font-extrabold shadow-sm hover:shadow transition-all whitespace-nowrap"
            >
              Commander
            </Link>

            <button
              type="button"
              onClick={() => navigate('/panier')}
              className="relative p-1.5 rounded-lg transition cursor-pointer shrink-0 text-white hover:text-[#F8BE40] hover:bg-white/10"
              aria-label="Voir mon panier"
              title="Mon panier"
            >
              <ShoppingBag size={21} strokeWidth={1.85} />
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1.5 bg-[#C20A0A] text-white text-[10px] font-black rounded-full h-4.5 min-w-[18px] px-1 flex items-center justify-center shadow">
                  {totalItems}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
