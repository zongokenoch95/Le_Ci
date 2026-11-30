import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

/**
 * Bouton Retour discret revenant à la page précédente de l'historique.
 * Automatiquement masqué sur la page d'accueil ('/').
 */
export function BackButton({ className = '' }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  if (pathname === '/') {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => navigate(-1)}
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-700 border border-gray-200/80 text-[11px] font-medium transition cursor-pointer shrink-0 ${className}`}
      title="Page précédente"
    >
      <ArrowLeft size={12} strokeWidth={2} />
      <span>Retour</span>
    </button>
  );
}

export default BackButton;
