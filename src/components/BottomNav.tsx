import React from 'react';
import { BarChart3, Crown, Gamepad2, History, Home, Info } from 'lucide-react';

export type TerminalTab = 'home' | 'game' | 'history' | 'stats' | 'admin' | 'about';

interface BottomNavProps {
  activeTab: TerminalTab;
  isAdmin: boolean;
  pendingRequestsCount?: number;
  onSelectTab: (tab: TerminalTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  isAdmin,
  pendingRequestsCount = 0,
  onSelectTab,
}) => {
  const navItems: Array<{
    id: TerminalTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'home', label: 'HOME', icon: Home },
    { id: 'game', label: 'GAME', icon: Gamepad2 },
    { id: 'history', label: 'HISTORY', icon: History },
    { id: 'stats', label: 'STATS', icon: BarChart3 },
    ...(isAdmin
      ? [
          {
            id: 'admin' as TerminalTab,
            label: 'ADMIN',
            icon: Crown,
            badge: pendingRequestsCount > 0 ? pendingRequestsCount : undefined,
          },
        ]
      : []),
    { id: 'about', label: 'ABOUT', icon: Info },
  ];

  return (
    <nav className="fixed bottom-2.5 left-0 right-0 z-40 px-3 pointer-events-none" id="bottomNav">
      <div className="max-w-[580px] mx-auto pointer-events-auto bg-[#030b16]/95 backdrop-blur-2xl border border-sky-300/25 rounded-3xl p-1.5 shadow-[0_18px_45px_rgba(0,0,0,0.9)]">
        <div className={`grid ${isAdmin ? 'grid-cols-6' : 'grid-cols-5'} gap-1`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const isAdminItem = item.id === 'admin';
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectTab(item.id)}
                className={`relative min-h-[48px] py-1.5 px-0.5 rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer ${
                  isActive
                    ? isAdminItem
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/55 shadow-[0_0_14px_rgba(245,158,11,0.22)]'
                      : 'bg-sky-500/20 text-cyan-200 border border-sky-400/45 shadow-[0_0_14px_rgba(56,189,248,0.18)]'
                    : isAdminItem
                      ? 'text-amber-300/80 hover:text-amber-200 border border-transparent'
                      : 'text-slate-400 hover:text-white border border-transparent'
                }`}
              >
                <Icon className="w-[18px] h-[18px] stroke-[2.2]" />
                <span className="text-[9px] sm:text-[9.5px] font-display font-bold tracking-wide mt-0.5">
                  {item.label}
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="absolute top-1 right-1.5 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white font-mono text-[8px] font-black flex items-center justify-center shadow-[0_0_8px_rgba(244,63,94,0.65)]">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
