interface BrandEmblemProps {
  className?: string;
  variant?: 'default' | 'light' | 'print';
}

export function BrandEmblem({ className = 'w-11 h-11' }: BrandEmblemProps) {
  return (
    <img
      src="/assets/aistudio/1__1__61e499bf.png"
      alt="Medicine Home Logo"
      className={`${className} object-contain`}
    />
  );
}
