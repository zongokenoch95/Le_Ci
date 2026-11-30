import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Tag, ArrowRight } from 'lucide-react';

export function Promotions() {
  return (
    <div className="min-h-screen py-16 bg-[#FDF8F2] text-[#2B1204]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-10"
        >
          <h1 className="font-fredoka text-3xl sm:text-5xl font-extrabold text-[#2B1204] mb-3">
            Promotions et Événements
          </h1>
          <p className="text-sm sm:text-base text-[#2B1204]/70">
            Soyez au courant de nos dernières offres gourmandes.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-3xl border border-[#F6C58E]/60 shadow-sm p-8 sm:p-12 text-center"
        >
          <div className="w-14 h-14 rounded-full bg-[#FDF6EC] border border-[#F8BE40]/60 text-[#C20A0A] flex items-center justify-center mx-auto mb-5">
            <Tag size={24} />
          </div>
          <h2 className="font-fredoka text-xl sm:text-2xl font-extrabold text-[#2B1204] mb-2">
            Aucune promotion en cours pour le moment
          </h2>
          <p className="text-xs sm:text-sm text-[#2B1204]/70 max-w-md mx-auto leading-relaxed mb-7">
            Nos prochaines offres spéciales et événements gourmands seront bientôt annoncés ici.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/catalogue"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] text-xs font-extrabold shadow-sm transition"
            >
              <span>Découvrir nos douceurs</span>
              <ArrowRight size={14} />
            </Link>
            <Link
              to="/sur-commande"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white hover:bg-[#FDF6EC] text-[#2B1204] border border-[#F6C58E] text-xs font-extrabold transition"
            >
              <span>Créer un gâteau sur-mesure</span>
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
