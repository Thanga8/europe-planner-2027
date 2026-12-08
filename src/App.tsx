import React, { useState } from 'react';
import { TripProvider, useTrip } from './context/TripContext';
import { MobileHeader } from './components/MobileHeader';
import { MobileBottomNav, TabType } from './components/MobileBottomNav';
import { VaultLockModal } from './components/VaultLockModal';
import { CancellationRadarView } from './views/CancellationRadarView';
import { BudgetVarianceView } from './views/BudgetVarianceView';
import { DayByDayHandbookView } from './views/DayByDayHandbookView';
import { TravelChecklistView } from './views/TravelChecklistView';
import { GoogleWalletPassView } from './views/GoogleWalletPassView';
import { SecureVaultView } from './views/SecureVaultView';
import { PrintableSummary } from './components/PrintableSummary';
import { ErrorBoundary } from './components/ErrorBoundary';

const MainApp: React.FC = () => {
  const { vaultSecurity } = useTrip();
  const [activeTab, setActiveTab] = useState<TabType>('radar');
  const [isPinModalOpen, setIsPinModalOpen] = useState<boolean>(false);
  const [selectedPassIdForWallet, setSelectedPassIdForWallet] = useState<string | null>(null);

  const handleOpenPassFromHandbook = (passId: string) => {
    setSelectedPassIdForWallet(passId);
    setActiveTab('wallet');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#050b18] via-[#071126] to-[#0b1833] text-slate-100 flex flex-col font-sans antialiased relative selection:bg-sky-500 selection:text-white">
      {/* Dynamic Liquid Glass Aurora Ambient Orbs for luminous depth behind translucent cards */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        {/* Top-Right Electric Sky & Cyan Aurora glow */}
        <div className="absolute -top-28 -right-24 w-[480px] h-[480px] rounded-full bg-gradient-to-br from-sky-500/35 via-cyan-400/25 to-blue-600/20 blur-[110px]" />
        
        {/* Mid-Left Royal Indigo & Violet Aurora glow */}
        <div className="absolute top-[22%] -left-32 w-[520px] h-[520px] rounded-full bg-gradient-to-tr from-indigo-500/35 via-violet-500/25 to-purple-500/15 blur-[115px]" />
        
        {/* Center Lapland Teal & Emerald Aurora glow */}
        <div className="absolute top-[55%] -right-28 w-[500px] h-[500px] rounded-full bg-gradient-to-bl from-teal-400/25 via-emerald-400/20 to-cyan-500/15 blur-[115px]" />
        
        {/* Bottom-Left Warm Alpine Sunset Amber & Rose glow */}
        <div className="absolute -bottom-28 left-4 w-[460px] h-[460px] rounded-full bg-gradient-to-tr from-amber-500/20 via-rose-500/20 to-indigo-500/20 blur-[110px]" />
      </div>

      {/* On-Screen Mobile UI */}
      <div className="print:hidden flex flex-col min-h-screen relative z-10">
        {/* Mobile Top Frosted Glass Header */}
        <MobileHeader 
          onOpenVaultSettings={() => setIsPinModalOpen(true)} 
        />

        {/* Main Dynamic View Screen with Natural Native Scrolling */}
        <main className="flex-1">
          <ErrorBoundary>
            {activeTab === 'radar' && (
              <CancellationRadarView onOpenPass={handleOpenPassFromHandbook} />
            )}
            {activeTab === 'expenses' && <BudgetVarianceView />}
            {activeTab === 'handbook' && (
              <DayByDayHandbookView onOpenPass={handleOpenPassFromHandbook} />
            )}
            {activeTab === 'checklist' && <TravelChecklistView />}
            {activeTab === 'wallet' && (
              <GoogleWalletPassView
                initialOpenPassId={selectedPassIdForWallet}
                onClearInitialPassId={() => setSelectedPassIdForWallet(null)}
              />
            )}
            {activeTab === 'vault' && (
              <SecureVaultView onOpenPinModal={() => setIsPinModalOpen(true)} />
            )}
          </ErrorBoundary>
        </main>

        {/* Mobile Floating Frosted Glass Bottom Navigation */}
        <MobileBottomNav 
          activeTab={activeTab} 
          onSelectTab={setActiveTab} 
        />

        {/* Master PIN / Lock Screen Modal */}
        <VaultLockModal
          isOpen={isPinModalOpen || vaultSecurity.isVaultLocked}
          onClose={() => setIsPinModalOpen(false)}
          requiredAction={vaultSecurity.isVaultLocked ? 'unlock' : 'settings'}
        />
      </div>

      {/* Printable Emergency Travel Handbook */}
      <PrintableSummary />
    </div>
  );
};

export default function App() {
  return (
    <TripProvider>
      <MainApp />
    </TripProvider>
  );
}
