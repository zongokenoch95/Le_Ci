import { useState, useMemo } from 'react';
import { Copy, Check, PhoneCall, Smartphone, ExternalLink } from 'lucide-react';

export type MobileOperator = 'orange' | 'moov' | 'wave';
export type PaymentChannel = 'app' | 'ussd';

export const MERCHANT_PAYMENT_CONFIG = {
  orange: {
    label: 'Orange Money',
    appName: 'Max it',
    merchantNumber: '07188897',
    colorBg: 'bg-[#FF6600] hover:bg-[#e65c00]',
    colorBorder: 'border-[#FF6600]',
    colorShadow: 'shadow-orange-500/25',
    appBadge: 'Frais réduits 0,5 %',
    ussdNote: 'Frais standard : 1 %',
    androidPackage: 'com.orange.myorange.ocm',
    iosAppStoreUrl: 'https://apps.apple.com/bf/app/orange-max-it-money-shop-tv/id1116920093',
    buildUssd: (amount: number) => `*144*10*07188897*${amount}#`
  },
  moov: {
    label: 'Moov Money',
    appName: 'Moov Money',
    merchantNumber: '73921094',
    colorBg: 'bg-[#0055A5] hover:bg-[#004485]',
    colorBorder: 'border-[#0055A5]',
    colorShadow: 'shadow-blue-500/25',
    appBadge: 'Rapide via appli',
    ussdNote: 'Syntaxe *555#',
    androidPackage: 'bf.moovmoney.hwmm',
    iosAppStoreUrl: 'https://apps.apple.com/bf/app/moov-money-burkina-faso/id6751275051',
    buildUssd: (amount: number) => `*555*10*1*73921094*${amount}#`
  },
  wave: {
    label: 'Wave',
    appName: 'Wave',
    merchantNumber: '07188897',
    colorBg: 'bg-[#1DA1F2] hover:bg-[#1890d9]',
    colorBorder: 'border-[#1DA1F2]',
    colorShadow: 'shadow-sky-500/25',
    appBadge: 'Sans frais cachés',
    ussdNote: 'Syntaxe *3560#',
    androidPackage: 'com.wave.personal',
    iosAppStoreUrl: 'https://apps.apple.com/bf/app/wave-mobile-money/id1523884528',
    buildUssd: (amount: number) => `*3560*1*07188897*${amount}#`
  }
} as const;

interface MobilePaymentActionsProps {
  operator: MobileOperator;
  amount: number;
  payerPhone?: string;
}

export function MobilePaymentActions({
  operator,
  amount,
  payerPhone
}: MobilePaymentActionsProps) {
  const [channel, setChannel] = useState<PaymentChannel>('app');
  const [copiedField, setCopiedField] = useState<'ussd' | 'number' | 'amount' | null>(null);

  const cfg = MERCHANT_PAYMENT_CONFIG[operator];
  const ussdCode = cfg.buildUssd(amount);
  const ussdTelUrl = `tel:${encodeURIComponent(ussdCode)}`;

  const isAndroid = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return /Android/i.test(window.navigator.userAgent || '');
  }, []);

  const isIOS = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const ua = window.navigator.userAgent || '';
    return (
      /iPhone|iPad|iPod/i.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1)
    );
  }, []);

  const appLaunchHref = useMemo(() => {
    if (isIOS) {
      return cfg.iosAppStoreUrl;
    }
    return `https://play.google.com/store/apps/details?id=${cfg.androidPackage}`;
  }, [isIOS, cfg.androidPackage, cfg.iosAppStoreUrl]);

  const handleCopy = (value: string, field: 'ussd' | 'number' | 'amount') => {
    navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <div className="bg-[#FAF8F5] border border-gray-200 rounded-3xl p-5 sm:p-7 space-y-5">
      {/* Sélecteur à 2 choix : Application / Code USSD */}
      <div>
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#2B1204]/70 text-center mb-3">
          Choisissez comment effectuer le paiement {cfg.label}
        </div>
        <div role="radiogroup" className="flex flex-col gap-2.5">
          {([
            {
              value: 'app' as PaymentChannel,
              title: 'Application',
              subtitle: `Via ${cfg.appName}`,
              badge: cfg.appBadge,
              Icon: Smartphone
            },
            {
              value: 'ussd' as PaymentChannel,
              title: 'Code USSD',
              subtitle: 'Clavier téléphone',
              badge: cfg.ussdNote,
              Icon: PhoneCall
            }
          ]).map(({ value, title, subtitle, badge, Icon }) => {
            const checked = channel === value;
            return (
              <label
                key={value}
                className={`flex items-center gap-3 p-3 rounded-2xl border-2 bg-white transition-all cursor-pointer ${
                  checked
                    ? 'border-[#2B1204] shadow-md'
                    : 'border-gray-200 hover:border-[#F8BE40]/70'
                }`}
              >
                <input
                  type="radio"
                  name={`payment-channel-${operator}`}
                  value={value}
                  checked={checked}
                  onChange={() => setChannel(value)}
                  className="w-5 h-5 shrink-0 accent-[#2B1204] cursor-pointer"
                />
                <Icon size={18} className={`shrink-0 ${value === 'app' ? 'text-[#C20A0A]' : 'text-[#2B1204]'}`} />
                <div className="flex-1 min-w-0">
                  <span className="block text-sm font-extrabold text-[#2B1204]">{title}</span>
                  <span className="block text-[11px] font-semibold text-gray-600">{subtitle}</span>
                </div>
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                    value === 'app'
                      ? operator === 'orange'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-[#FDF6EC] text-[#2B1204]'
                      : operator === 'orange'
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {badge}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Contenu du choix 1 : Paiement via l'Application */}
      {channel === 'app' && (
        <div className="space-y-4 max-w-md mx-auto">
          <div className="space-y-1.5">
            <a
              href={appLaunchHref}
              target={isAndroid || isIOS ? undefined : '_blank'}
              rel={isAndroid || isIOS ? undefined : 'noreferrer'}
              className={`w-full py-4 px-6 ${cfg.colorBg} text-white font-bold rounded-lg shadow-xl ${cfg.colorShadow} flex items-center justify-center gap-2.5 transition transform active:scale-[0.98]`}
            >
              <Smartphone size={20} />
              <span>Ouvrir l'application {cfg.appName}</span>
              <ExternalLink size={16} className="opacity-85" />
            </a>
            <p className="text-[11px] text-gray-500 text-center">
              Appuyez sur <span className="font-bold text-[#2B1204]">« Ouvrir »</span> sur{' '}
              {isIOS ? "l'App Store" : 'le Play Store'} si l'application est déjà installée.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#F6C58E]/80 p-4 space-y-2.5 text-xs">
            <p className="font-bold text-[#2B1204] text-center">
              Infos à saisir dans {cfg.appName}
              {payerPhone ? ` (depuis le ${payerPhone})` : ''} :
            </p>

            <div className="flex items-center justify-between gap-2 bg-[#FDF8F2] px-3 py-2 rounded-xl border border-[#F6C58E]/50">
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-gray-500 font-bold">
                  Numéro destinataire
                </span>
                <span className="font-mono text-sm font-black text-[#2B1204]">
                  {cfg.merchantNumber}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(cfg.merchantNumber, 'number')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] font-extrabold text-[11px] transition cursor-pointer shrink-0"
              >
                {copiedField === 'number' ? <Check size={12} /> : <Copy size={12} />}
                <span>{copiedField === 'number' ? 'Copié' : 'Copier'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 bg-[#FDF8F2] px-3 py-2 rounded-xl border border-[#F6C58E]/50">
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-gray-500 font-bold">
                  Montant exact
                </span>
                <span className="font-mono text-sm font-black text-[#C20A0A]">
                  {amount.toLocaleString('fr-FR')} FCFA
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(String(amount), 'amount')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] font-extrabold text-[11px] transition cursor-pointer shrink-0"
              >
                {copiedField === 'amount' ? <Check size={12} /> : <Copy size={12} />}
                <span>{copiedField === 'amount' ? 'Copié' : 'Copier'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contenu du choix 2 : Paiement via Code USSD */}
      {channel === 'ussd' && (
        <div className="space-y-3.5 max-w-md mx-auto text-center">
          <a
            href={ussdTelUrl}
            className={`w-full py-4 px-6 ${cfg.colorBg} text-white font-bold rounded-lg shadow-xl ${cfg.colorShadow} flex items-center justify-center gap-3 transition transform active:scale-[0.98]`}
          >
            <PhoneCall size={20} />
            <span>Lancer le paiement USSD</span>
          </a>

          <div className="pt-1 space-y-2">
            <p className="text-xs font-semibold text-gray-600">
              Ou composez le code USSD suivant{payerPhone ? ` depuis le ${payerPhone}` : ''} :
            </p>
            <div className="text-xs text-gray-700 flex items-center justify-center gap-2 flex-wrap">
              <span className="font-mono font-bold bg-white px-3.5 py-2 rounded-xl border border-gray-200 shadow-2xs">
                {ussdCode}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(ussdCode, 'ussd')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#2B1204] font-extrabold text-xs transition cursor-pointer shadow-xs"
                title="Copier le code USSD"
              >
                {copiedField === 'ussd' ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedField === 'ussd' ? 'Copié !' : 'Copier'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
