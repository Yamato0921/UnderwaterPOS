import { CupSoda, IceCreamCone, Coffee, Sparkles } from 'lucide-react';

interface ProductArtworkProps {
  imageUrl?: string | null;
  name: string;
  className?: string;
}

export function ProductArtwork({ imageUrl, name, className = 'w-full h-44' }: ProductArtworkProps) {
  if (imageUrl) {
    return (
      <div className={`${className} relative overflow-hidden bg-[#071B2B]`}>
        <img
          src={imageUrl}
          alt={name}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
    );
  }

  const lower = name.toLowerCase();
  const isMalteada = lower.includes('malteada') || lower.includes('helado');
  const isCafe = lower.includes('café') || lower.includes('cafe') || lower.includes('capuccino');
  const isGranizado = lower.includes('granizado') || lower.includes('frappe');

  const Icon = isMalteada ? IceCreamCone : isCafe ? Coffee : isGranizado ? Sparkles : CupSoda;

  // Color sutil según sabor mencionado en el nombre
  const accent = lower.includes('fresa') || lower.includes('cereza') || lower.includes('frutos')
    ? 'from-rose-500/20 via-[#0F2F4A] to-[#071B2B] text-rose-300'
    : lower.includes('mango') || lower.includes('maracuyá') || lower.includes('naranja')
      ? 'from-amber-500/20 via-[#0F2F4A] to-[#071B2B] text-amber-300'
      : lower.includes('limón') || lower.includes('limon') || lower.includes('menta') || lower.includes('hierbabuena')
        ? 'from-emerald-500/20 via-[#0F2F4A] to-[#071B2B] text-emerald-300'
        : 'from-[#20C6C3]/20 via-[#0F2F4A] to-[#071B2B] text-[#20C6C3]';

  return (
    <div className={`${className} relative overflow-hidden bg-gradient-to-br ${accent} flex flex-col items-center justify-center gap-2 border-b border-[#173F61]/60`}>
      <div className="w-14 h-14 rounded-2xl bg-[#071B2B]/70 border border-white/10 flex items-center justify-center shadow-inner">
        <Icon className="w-7 h-7" />
      </div>
      <span className="text-[10px] uppercase tracking-widest text-[#A7B4C2]/80 font-medium">UNDERWATER</span>
    </div>
  );
}
