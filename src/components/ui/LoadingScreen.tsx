import { Waves } from 'lucide-react';

export function LoadingScreen({ message = 'Cargando UNDERWATER...' }: { message?: string }) {
  return (
    <div className="min-h-screen bg-[#071B2B] flex flex-col items-center justify-center gap-4 p-4">
      <div className="relative flex items-center justify-center w-14 h-14 rounded-2xl bg-[#0B253B] border border-[#20C6C3]/40 text-[#20C6C3]">
        <Waves className="w-7 h-7 animate-pulse" />
      </div>
      <p className="text-sm font-medium text-[#A7B4C2]">{message}</p>
    </div>
  );
}
