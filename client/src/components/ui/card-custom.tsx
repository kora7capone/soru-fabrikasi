import { cn } from "@/lib/utils";
import { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
  title?: string;
  description?: string;
}

export function CardCustom({ children, className, title, description }: CardProps) {
  return (
    <div className={cn(
      "bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/50 overflow-hidden",
      "transition-all duration-300 hover:shadow-2xl hover:shadow-primary/5 hover:-translate-y-1",
      className
    )}>
      {(title || description) && (
        <div className="px-6 py-5 border-b border-slate-50 bg-slate-50/50">
          {title && <h3 className="text-xl font-bold text-slate-900">{title}</h3>}
          {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
        </div>
      )}
      <div className="p-6">
        {children}
      </div>
    </div>
  );
}
