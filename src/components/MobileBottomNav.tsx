import React from 'react';
import { 
  ShieldAlert, 
  Wallet, 
  CalendarDays, 
  ReceiptIndianRupee, 
  LockKeyhole,
  ListChecks 
} from 'lucide-react';
import { useTrip } from '../context/TripContext';

export type TabType = 'radar' | 'expenses' | 'handbook' | 'checklist' | 'wallet' | 'vault';

interface MobileBottomNavProps {
  activeTab: TabType;
  onSelectTab: (tab: TabType) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ activeTab, onSelectTab }) => {
  const { bookings, vaultSecurity } = useTrip();

  // Urgent count (only active, booked reservations)
  const urgentCount = bookings.filter(b => {
    if (!b.cancellationDeadline || b.bookingStatus === 'cancelled' || b.bookingStatus === 'not_booked') return false;
    const deadline = new Date(b.cancellationDeadline).getTime();
    const now = new Date().getTime();
    const daysLeft = (deadline - now) / (1000 * 3600 * 24);
    return daysLeft >= 0 && daysLeft <= 14;
  }).length;

  const tabs = [
    {
      id: 'radar' as TabType,
      label: 'Radar',
      icon: ShieldAlert,
      badge: urgentCount > 0 ? urgentCount : undefined,
      badgeColor: 'bg-rose-500 text-white',
    },
    {
      id: 'expenses' as TabType,
      label: 'Budget',
      icon: ReceiptIndianRupee,
    },
    {
      id: 'handbook' as TabType,
      label: 'Handbook',
      icon: CalendarDays,
    },
    {
      id: 'checklist' as TabType,
      label: 'Checklist',
      icon: ListChecks,
    },
    {
      id: 'wallet' as TabType,
      label: 'Wallet',
      icon: Wallet,
    },
    {
      id: 'vault' as TabType,
      label: 'Vault',
      icon: LockKeyhole,
      badge: vaultSecurity.isVaultLocked ? '🔒' : undefined,
      badgeColor: 'bg-indigo-600 text-white text-[9px]',
    },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 px-3 pb-3 pb-safe pointer-events-none">
      <nav className="max-w-xl mx-auto glass-nav rounded-[2rem] pointer-events-auto">
        <div className="grid grid-cols-6 px-1.5 py-1.5 sm:px-2.5 sm:py-2 gap-0.5">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => onSelectTab(tab.id)}
                className={`flex flex-col items-center justify-center py-1.5 px-0.5 relative rounded-[1.45rem] transition-all duration-200 active:scale-95 ${
                  isActive 
                    ? 'text-sky-300 font-extrabold bg-white/15 border border-white/30 shadow-[0_0_20px_rgba(56,189,248,0.28),inset_0_1px_1px_rgba(255,255,255,0.35)]' 
                    : 'text-slate-300/75 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <div className="relative">
                  <Icon className={`w-5 h-5 transition-transform duration-200 ${isActive ? 'scale-105 text-sky-300' : ''}`} />
                  {tab.badge !== undefined && (
                    <span className={`absolute -top-1.5 -right-2 px-1 min-w-[14px] h-3.5 rounded-full flex items-center justify-center font-bold text-[9px] ${tab.badgeColor} shadow-xs ring-1 ring-slate-950/60`}>
                      {tab.badge}
                    </span>
                  )}
                </div>

                <span className="text-[10px] tracking-tight mt-1 leading-none font-bold">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
