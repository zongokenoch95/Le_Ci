import { Facebook, Instagram, Phone, Mail, MapPin, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="relative mt-20 text-[#FDF8F2]">
      {/* Vague décorative brun cacao en transition vers le footer */}
      <div className="w-full overflow-hidden leading-none bg-transparent">
        <svg
          viewBox="0 0 1440 70"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="w-full h-12 sm:h-16 block"
        >
          <path
            fill="#2B1204"
            d="M0 40C220 12 420 62 680 38C920 16 1140 52 1440 24V70H0Z"
          />
        </svg>
      </div>

      <div className="relative overflow-hidden bg-[#2B1204]">
        {/* Image d'arrière-plan du footer */}
        <img
          src="https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto,c_limit,w_1600/v1796874259/WhatsApp_Image_2026-11-17_at_21.07.21.webp"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#2B1204]/85 via-[#2B1204]/78 to-[#1B0A02]/90 pointer-events-none"
        />

        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12">
          {/* Bloc central vertical inspiré de chezzazapatisserie.com */}
          <div className="flex flex-col items-center text-center space-y-5">
            <img
              src="https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894778/logo.webp"
              alt="Les Douceurs de Lê-Ci"
              className="h-20 sm:h-24 w-auto object-contain select-none"
            />

            <div className="space-y-2 text-xs sm:text-sm text-[#F6C58E] leading-relaxed">
              <p className="font-bold text-[#FDF8F2] text-sm sm:text-base">
                Les Douceurs de Lê-Ci · Pâtisserie Fine &amp; Créations d’Exception
              </p>

              <p className="flex items-center justify-center gap-1.5">

                <a
                  href="https://maps.app.goo.gl/RewzGk5Cqdiy5Q576?g_st=aw"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#F8BE40] transition"
                >
                  01BP 6131, Ouagadougou
                </a>
              </p>

              <p className="flex items-center justify-center gap-1.5">

                <span>
                  WhatsApp :{' '}
                  <a
                    href="https://wa.me/22673921094"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#FDF8F2] hover:text-[#F8BE40] transition"
                  >
                    +226 73921094
                  </a>
                </span>
              </p>

              <p className="flex items-center justify-center gap-1.5">

                <span>
                  Appel téléphonique :{' '}
                  <a
                    href="tel:+22673921094"
                    className="font-semibold text-[#FDF8F2] hover:text-[#F8BE40] transition"
                  >
                    +226 73921094
                  </a>
                </span>
              </p>

              <p className="flex items-center justify-center gap-1.5">
                <Mail size={14} className="text-[#F8BE40] shrink-0" />
                <a
                  href="mailto:le-cientreprises@gmail.com"
                  className="hover:text-[#F8BE40] transition"
                >
                  le-cientreprises@gmail.com
                </a>
              </p>

              <p className="text-xs text-[#F6C58E]/85 pt-1">
                Paiement : Orange Money, Moov Money, Wave.
              </p>
            </div>

            {/* Réseaux sociaux */}
            <div className="flex items-center justify-center gap-4 pt-1">
              <a
                href="https://web.facebook.com/lesdouceursdeleci"
                target="_blank"
                rel="noopener noreferrer"
                title="Page Facebook"
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-[#F8BE40] text-white hover:text-[#2B1204] flex items-center justify-center transition cursor-pointer shadow-sm hover:scale-105"
              >
                <Facebook size={18} />
              </a>

              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                title="Compte Instagram"
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-[#C20A0A] text-white flex items-center justify-center transition cursor-pointer shadow-sm hover:scale-105"
              >
                <Instagram size={18} />
              </a>

              <a
                href="https://www.tiktok.com/@les_douceurs_de_leci?is_from_webapp=1&sender_device=pc"
                target="_blank"
                rel="noopener noreferrer"
                title="Compte TikTok"
                aria-label="Compte TikTok"
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-black text-white flex items-center justify-center transition cursor-pointer shadow-sm hover:scale-105"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                </svg>
              </a>
            </div>

            {/* Mentions légales & Copyright */}
            <div className="w-full border-t border-[#F6C58E]/20 pt-5 mt-2 flex flex-col items-center gap-2 text-xs text-[#F6C58E]/70">
              <Link to="/mentions-legales" className="hover:text-[#F8BE40] transition font-medium">
                Mentions légales
              </Link>
              <p className="text-[11px] text-[#F6C58E]/55">
                © 2026 Les Douceurs de Lê-Ci. Tous droits réservés.
              </p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
