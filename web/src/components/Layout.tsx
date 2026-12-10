import React, { useState } from 'react';
import {
  BarChart3,
  Users,
  Package,
  MapPin,
  Truck,
  Star,
  ShieldCheck,
  Lightbulb,
  LayoutDashboard,
  Menu,
  X,
  Calendar,
} from 'lucide-react';
import type { PageId } from '../types/dashboard';

interface LayoutProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  timeframe: string;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'executive', label: 'Executive Overview', icon: LayoutDashboard },
  { id: 'sales', label: 'Sales Analytics', icon: BarChart3 },
  { id: 'customers', label: 'Customer Insights', icon: Users },
  { id: 'products', label: 'Product Analytics', icon: Package },
  { id: 'regional', label: 'Regional Analytics', icon: MapPin },
  { id: 'delivery', label: 'Delivery Performance', icon: Truck },
  { id: 'satisfaction', label: 'Customer Satisfaction', icon: Star },
  { id: 'quality', label: 'Data Quality', icon: ShieldCheck },
  { id: 'recommendations', label: 'Business Recommendations', icon: Lightbulb },
];

export const Layout: React.FC<LayoutProps> = ({
  activePage,
  onSelectPage,
  timeframe,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="border-b border-slate-800 px-5 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 font-bold text-white">
            BI
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-white">
              Sales &amp; Customer Insights
            </div>
            <div className="text-[11px] text-slate-400">Olist Decision Support</div>
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectPage(item.id);
                setMobileOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 px-4 py-3 text-[11px] text-slate-400">
        <div className="font-medium text-slate-300">Historical Dataset Scope</div>
        <div className="mt-0.5 flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-blue-400" />
          <span>{timeframe}</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-950/50"
            onClick={() => setMobileOpen(false)}
          />
          <button
            onClick={() => setMobileOpen(false)}
            className="absolute right-4 top-4 rounded-lg bg-slate-900 p-2 text-white"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-semibold text-slate-900 sm:text-lg">
                {NAV_ITEMS.find((n) => n.id === activePage)?.label}
              </h1>
              <p className="text-xs text-slate-500">
                Brazilian E-Commerce Public Dataset (Olist) &middot; Power BI Companion
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 sm:flex">
            <Calendar className="h-3.5 w-3.5" />
            <span>Historical Window: 2016–2018 (BRL R$)</span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
};
