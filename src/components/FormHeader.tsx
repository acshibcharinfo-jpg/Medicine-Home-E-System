import { BRAND_INFO } from '../utils/storage';
import { BrandEmblem } from './BrandEmblem';

interface FormHeaderProps {
  compact?: boolean;
}

export function FormHeader({ compact = false }: FormHeaderProps) {
  return (
    <div
      className={`flex flex-col items-center text-center border-b-2 ${
        compact ? 'pb-4 mb-5 border-[#0B3B2E]' : 'pb-5 mb-6 border-black'
      }`}
    >
      <div className="flex items-center justify-center gap-3 mb-1.5">
        {compact ? (
          <BrandEmblem className="w-11 h-11 shrink-0" variant="print" />
        ) : (
          <img
            src="/assets/aistudio/1__1__61e499bf.png"
            alt="Medicine Home Logo"
            className="w-14 h-14 shrink-0 object-contain"
          />
        )}
        <h1
          className={`font-bold tracking-tight leading-none ${
            compact ? 'text-2xl sm:text-3xl text-[#0B3B2E]' : 'text-3xl sm:text-4xl text-black'
          }`}
        >
          {BRAND_INFO.name}
        </h1>
      </div>
      <p className={`text-sm font-medium mt-1 ${compact ? 'text-[#1F2F29]' : 'text-black'}`}>
        {BRAND_INFO.address}
      </p>
      <p className={`text-xs sm:text-sm mt-0.5 tabular-nums ${compact ? 'text-[#3B4E47]' : 'text-black'}`}>
        <span>Telephone: {BRAND_INFO.telephone}</span>
        <span className={`mx-2 ${compact ? 'text-[#8FA29B]' : 'text-black'}`} aria-hidden="true">
          |
        </span>
        <span>E-mail: {BRAND_INFO.email}</span>
      </p>
    </div>
  );
}
