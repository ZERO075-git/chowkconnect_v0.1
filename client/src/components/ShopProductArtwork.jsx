import { useState } from 'react';
import { Hammer, Paintbrush, Wrench, Zap } from 'lucide-react';

const CATEGORY_ARTWORK = {
  CEMENT_STEEL: {
    image: '/images/shop/cement.jpg',
    bg: 'from-stone-50 to-amber-50/70 dark:from-neutral-900 dark:to-stone-900/60',
    accent: '#CA8A04',
    label: 'Cement & Steel',
  },
  TOOLS_RENTAL: {
    image: '/images/shop/tools.jpg',
    bg: 'from-amber-50/80 to-neutral-50 dark:from-neutral-900 dark:to-amber-950/30',
    accent: '#EAB308',
    label: 'Tools & Rental',
  },
  PAINT: {
    bg: 'from-sky-50 to-emerald-50/60 dark:from-neutral-900 dark:to-sky-950/30',
    accent: '#0284C7',
    label: 'Paints & Putty',
  },
  ELECTRICAL: {
    bg: 'from-yellow-50 to-orange-50/60 dark:from-neutral-900 dark:to-orange-950/30',
    accent: '#EA580C',
    label: 'Electricals',
  },
  PLUMBING: {
    bg: 'from-cyan-50 to-blue-50/70 dark:from-neutral-900 dark:to-cyan-950/30',
    accent: '#0891B2',
    label: 'Plumbing & Sanitary',
  },
  HARDWARE: {
    bg: 'from-emerald-50 to-lime-50/60 dark:from-neutral-900 dark:to-emerald-950/30',
    accent: '#689F38',
    label: 'Hardware & Fittings',
  },
};

const CategoryIllustration = ({ category }) => {
  if (category === 'PAINT') {
    return (
      <svg viewBox="0 0 160 160" className="h-32 w-32 drop-shadow-sm" fill="none">
        <rect x="44" y="54" width="72" height="76" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="3" />
        <rect x="40" y="44" width="80" height="14" rx="5" fill="#689F38" />
        <path d="M52 58V44C52 30 108 30 108 44V58" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
        <path d="M44 82C60 92 78 72 96 84C104 89 111 86 116 82V120C116 125.5 111.5 130 106 130H54C48.5 130 44 125.5 44 120V82Z" fill="#38BDF8" fillOpacity="0.22" />
        <rect x="96" y="24" width="38" height="16" rx="5" fill="#FFCA20" stroke="#141414" strokeWidth="2.5" />
        <path d="M115 40V58C115 62 104 62 104 68V84" stroke="#475569" strokeWidth="4" strokeLinecap="round" />
        <rect x="99" y="84" width="10" height="24" rx="4" fill="#141414" />
      </svg>
    );
  }
  if (category === 'ELECTRICAL') {
    return (
      <svg viewBox="0 0 160 160" className="h-32 w-32 drop-shadow-sm" fill="none">
        <circle cx="68" cy="86" r="42" stroke="#DC2626" strokeWidth="10" />
        <circle cx="68" cy="86" r="28" stroke="#EA580C" strokeWidth="8" />
        <circle cx="68" cy="86" r="14" fill="#FFF7ED" stroke="#9A3412" strokeWidth="3" />
        <path d="M98 112H128C134 112 138 108 138 102V94" stroke="#B45309" strokeWidth="5" strokeLinecap="round" />
        <rect x="96" y="42" width="38" height="52" rx="6" fill="#FFFFFF" stroke="#334155" strokeWidth="3" />
        <rect x="106" y="54" width="18" height="20" rx="3" fill="#0F172A" />
        <rect x="109" y="64" width="12" height="8" rx="2" fill="#22C55E" />
      </svg>
    );
  }
  if (category === 'PLUMBING') {
    return (
      <svg viewBox="0 0 160 160" className="h-32 w-32 drop-shadow-sm" fill="none">
        <rect x="26" y="88" width="108" height="18" rx="6" fill="#FDE68A" stroke="#B45309" strokeWidth="3" />
        <rect x="64" y="44" width="22" height="50" rx="5" fill="#FDE68A" stroke="#B45309" strokeWidth="3" />
        <rect x="58" y="34" width="34" height="12" rx="4" fill="#0891B2" />
        <path d="M104 42H126C132 42 136 46 136 52V74H118V58H104V42Z" fill="#CBD5E1" stroke="#334155" strokeWidth="3" />
        <rect x="94" y="36" width="14" height="28" rx="3" fill="#94A3B8" stroke="#334155" strokeWidth="2.5" />
        <circle cx="127" cy="88" r="5" fill="#06B6D4" />
      </svg>
    );
  }
  return (
    <div className="flex h-28 w-28 items-center justify-center rounded-3xl bg-white/80 shadow-inner dark:bg-neutral-800/80">
      {category === 'HARDWARE' ? (
        <Wrench className="h-12 w-12 text-[#689F38]" />
      ) : category === 'ELECTRICAL' ? (
        <Zap className="h-12 w-12 text-orange-500" />
      ) : category === 'PAINT' ? (
        <Paintbrush className="h-12 w-12 text-sky-600" />
      ) : (
        <Hammer className="h-12 w-12 text-[#CA8A04]" />
      )}
    </div>
  );
};

export const ShopProductArtwork = ({ category, imageUrl, name, className = 'h-44 w-full' }) => {
  const [imgError, setImgError] = useState(false);
  const config = CATEGORY_ARTWORK[category] || CATEGORY_ARTWORK.HARDWARE;
  const resolvedSrc = !imgError ? imageUrl || config.image : null;

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br ${config.bg} ${className}`}
    >
      {resolvedSrc ? (
        <img
          src={resolvedSrc}
          alt={name || config.label}
          onError={() => setImgError(true)}
          className="h-full w-full object-contain p-3 mix-blend-multiply transition-transform duration-500 ease-out group-hover:scale-105 dark:mix-blend-normal"
        />
      ) : (
        <div className="transition-transform duration-500 ease-out group-hover:scale-110">
          <CategoryIllustration category={category} />
        </div>
      )}
    </div>
  );
};
