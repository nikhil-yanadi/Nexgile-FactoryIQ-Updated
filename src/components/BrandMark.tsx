import {Factory} from 'lucide-react';
import {Link} from 'react-router-dom';

interface BrandMarkProps {
  tone?: 'light' | 'dark';
  to?: string;
}

export function BrandMark({tone = 'light', to = '/'}: BrandMarkProps) {
  const textClass = tone === 'light' ? 'text-slate-100' : 'text-ink-primary';

  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
    >
      <span className="w-8 h-8 rounded-md bg-brand-600 text-white flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-[1.03]">
        <Factory className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
      </span>
      <span
        className={`font-display text-[17px] font-bold tracking-tight ${textClass}`}
      >
        FactoryIQ
      </span>
    </Link>
  );
}
