import { BRAND_INFO } from '../utils/storage';
import { BrandEmblem } from './BrandEmblem';

interface FormHeaderProps {
  compact?: boolean;
}

export function FormHeader({ compact = false }: FormHeaderProps) {
  return (
    <div
      className={`flex flex-col items-center text-center border-b-2 border-[#0B3B2E] ${
        compact ? 'pb-4 mb-5' : 'pb-5 mb-6'
      }`}
    >
      <div className="flex items-center justify-center gap-3 mb-1.5">
        <BrandEmblem className={compact ? 'w-11 h-11 shrink-0' : 'w-14 h-14 shrink-0'} variant="print" />
        <h1
          className={`font-bold tracking-tight text-[#0B3B2E] leading-none ${
            compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
          }`}
        >
          {BRAND_INFO.name}
        </h1>
      </div>
      <p className="text-sm font-medium text-[#1F2F29] mt-1">{BRAND_INFO.address}</p>
      <p className="text-xs sm:text-sm text-[#3B4E47] mt-0.5 tabular-nums">
        <span>Telephone: {BRAND_INFO.telephone}</span>
        <span className="mx-2 text-[#8FA29B]" aria-hidden="true">
          |
        </span>
        <span>E-mail: {BRAND_INFO.email}</span>
      </p>
    </div>
  );
}
