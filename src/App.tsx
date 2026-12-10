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
    window.scrollTo({ top: 0 });
  };

  const handleSelectTab = (tab: TabType) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0 });
  };

  const pageBackdropClass =
    activeTab === 'radar'
      ? 'bg-gradient-to-b from-[#FFF7F2] via-[#FFFBF7] to-[#F3F8FF]'
      : activeTab === 'expenses'
      ? 'bg-gradient-to-b from-[#F4FCEB] via-[#FAFDF5] to-[#FFFDF2]'
      : activeTab === 'handbook'
      ? 'bg-gradient-to-b from-[#EEF8FF] via-[#F5FBFF] to-[#F2FCF6]'
      : activeTab === 'checklist'
      ? 'bg-gradient-to-b from-[#ECF9FF] via-[#F5FBF9] to-[#FFFDF4]'
      : activeTab === 'wallet'
      ? 'bg-gradient-to-b from-[#EDF6FF] via-[#F5F9FF] to-[#F4F2FF]'
      : 'bg-gradient-to-b from-[#F3F0FF] via-[#F7F8FF] to-[#EFF9FF]';

  return (
    <div className={`min-h-screen ${pageBackdropClass} text-slate-900 flex flex-col font-sans antialiased relative transition-colors duration-300 selection:bg-[#fa7a35] selection:text-white`}>
      {/* On-Screen Mobile UI */}
      <div className="print:hidden flex flex-col min-h-screen relative z-10">
        {/* Floating/Sticky Bright Top Controls Header */}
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

        {/* Crisp White Bottom Navigation Dock */}
        <MobileBottomNav 
          activeTab={activeTab} 
          onSelectTab={handleSelectTab} 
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
