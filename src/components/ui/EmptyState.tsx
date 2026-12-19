import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4 border border-dashed border-[#173F61] rounded-2xl bg-[#0B253B]/40">
      <div className="w-12 h-12 rounded-2xl bg-[#0F2F4A] border border-[#173F61] flex items-center justify-center text-[#20C6C3] mb-3">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-[#F5F8FC]">{title}</h3>
      <p className="text-sm text-[#A7B4C2] max-w-sm mt-1">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
