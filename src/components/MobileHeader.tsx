import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Eye, 
  EyeOff, 
  Lock, 
  Download, 
  Wifi, 
  WifiOff,
  Plane,
  Smartphone,
  X,
  FileDown,
  RefreshCw
} from 'lucide-react';
import { useTrip } from '../context/TripContext';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface MobileHeaderProps {
  onOpenVaultSettings: () => void;
}

export const MobileHeader: React.FC<MobileHeaderProps> = ({ onOpenVaultSettings }) => {
  const { vaultSecurity, lockVault, toggleHideSensitive, exportEncryptedBackup } = useTrip();
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [showInstallHelp, setShowInstallHelp] = useState<boolean>(false);
  const [updateAvailable, setUpdateAvailable] = useState<boolean>(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled((window.scrollY || 0) > 175);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const handleUpdate = () => setUpdateAvailable(true);
    window.addEventListener('app-update-ready', handleUpdate);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    if (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true
    ) {
      setIsInstalled(true);
    }

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('app-update-ready', handleUpdate);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleQuickBackup = async () => {
    try {
      const backupJson = await exportEncryptedBackup();
      const blob = new Blob([backupJson], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Europe2027_Documents_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupNotice('Backup saved to Downloads!');
      setTimeout(() => setBackupNotice(null), 3000);
    } catch (e) {
      console.warn('Backup error:', e);
    }
  };

  const handleApplyUpdate = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg?.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
    } catch {
      // Fall through to reload
    }
    window.location.reload();
  };

  const handleInstallClick = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
        setInstallPrompt(null);
      }
    } else {
      setShowInstallHelp(true);
    }
  };

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-40 px-4 sm:px-5 py-2.5 pt-safe transition-all duration-200 ${
          isScrolled
            ? 'bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs'
            : 'bg-transparent pointer-events-none'
        }`}
      >
        <div className="max-w-xl mx-auto flex items-center justify-between">
          {/* Left: App Identity (Floating circular icon over hero illustration -> full brand bar on scroll) */}
          <div
            className={`flex items-center space-x-2.5 pointer-events-auto transition-all ${
              isScrolled
                ? ''
                : 'bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-full border border-slate-200/70 shadow-sm'
            }`}
          >
            <div className="w-7 h-7 rounded-full bg-[#e3f4fc] border border-sky-200 flex items-center justify-center shrink-0">
              <Plane className="w-3.5 h-3.5 text-[#fa7a35] -rotate-45" />
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="text-xs sm:text-sm font-black tracking-tight text-slate-900">Europe &apos;27</span>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#e3f4fc] text-sky-900 border border-sky-200 whitespace-nowrap">
                Feb 6–17
              </span>
            </div>
          </div>

          {/* Right: Circular White Floating Quick Actions */}
          <div className="flex items-center space-x-1.5 pointer-events-auto">
            {/* Online / Offline status badge */}
            <div 
              title={isOnline ? 'Online mode' : 'Offline mode'}
              className={`p-2 rounded-full transition shadow-sm border ${
                isOnline
                  ? 'text-emerald-700 bg-[#e3f5ce] border-emerald-200'
                  : 'text-amber-700 bg-[#fdf2d0] border-amber-200'
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            </div>

            {/* Quick Field Masking Toggle */}
            <button
              onClick={toggleHideSensitive}
              title={vaultSecurity.hideSensitive ? 'Unmask sensitive figures' : 'Mask sensitive figures'}
              className="p-2 rounded-full bg-white/95 hover:bg-white border border-slate-200/80 text-slate-700 active:scale-95 transition shadow-sm"
            >
              {vaultSecurity.hideSensitive ? (
                <EyeOff className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <Eye className="w-3.5 h-3.5 text-[#fa7a35]" />
              )}
            </button>

            {/* Quick Vault Backup Button */}
            <button
              onClick={handleQuickBackup}
              title="Download backup file of all documents and bookings"
              className="p-2 rounded-full bg-white/95 hover:bg-white border border-slate-200/80 text-slate-700 hover:text-[#fa7a35] active:scale-95 transition shadow-sm"
            >
              <FileDown className="w-3.5 h-3.5" />
            </button>

            {/* Vault Lock / Security Status Button */}
            <button
              onClick={vaultSecurity.isVaultLocked ? onOpenVaultSettings : lockVault}
              title={vaultSecurity.isVaultLocked ? 'Unlock Safe' : 'Lock Safe Now'}
              className={`flex items-center space-x-1 px-2.5 py-1.5 rounded-full font-bold text-[11px] active:scale-95 transition shadow-sm border ${
                vaultSecurity.isVaultLocked
                  ? 'bg-[#ffe8e2] text-rose-800 border-rose-200'
                  : 'bg-[#e3f5ce] text-emerald-900 border-emerald-200'
              }`}
            >
              {vaultSecurity.isVaultLocked ? (
                <>
                  <Lock className="w-3 h-3" />
                  <span>Locked</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3 h-3 text-emerald-700" />
                  <span className="hidden sm:inline">Safe</span>
                </>
              )}
            </button>

            {/* Android Install Button (if not already standalone) */}
            {!isInstalled && (
              <button
                onClick={handleInstallClick}
                className="flex items-center space-x-1 px-2.5 py-1.5 rounded-full bg-[#fa7a35] hover:bg-[#e86722] text-white font-bold text-[11px] shadow-sm active:scale-95 transition"
              >
                <Download className="w-3 h-3" />
                <span>App</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* App Update Available Banner */}
      {updateAvailable && (
        <div className="bg-[#fa7a35] text-white text-xs font-bold py-2 px-5 flex items-center justify-between fixed top-[57px] left-0 right-0 z-30 shadow-md">
          <div className="flex items-center space-x-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>New Europe &apos;27 update ready!</span>
          </div>
          <button
            onClick={handleApplyUpdate}
            className="px-3 py-1 rounded-full bg-white text-[#fa7a35] font-black text-[11px] shadow-sm active:scale-95 transition"
          >
            Update Now
          </button>
        </div>
      )}

      {/* Backup Download Toast */}
      {backupNotice && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-black shadow-lg flex items-center space-x-2 animate-in fade-in">
          <span className="text-emerald-300">✓ {backupNotice}</span>
        </div>
      )}

      {/* Android Install instructions dialog for users where automatic prompt didn't fire */}
      {showInstallHelp && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4 animate-in fade-in">
          <div className="glass-card-elevated rounded-[2rem] p-6 max-w-sm w-full space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-3 rounded-2xl pastel-sky">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Install Europe &apos;27 App</h3>
                  <p className="text-xs text-slate-500">Add to your Android Home Screen</p>
                </div>
              </div>
              <button 
                onClick={() => setShowInstallHelp(false)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-700 glass-subcard p-4 rounded-2xl">
              <div className="flex items-start space-x-2">
                <span className="w-5 h-5 rounded-full bg-[#fa7a35] text-white font-bold text-[11px] flex items-center justify-center shrink-0">1</span>
                <p>Tap the <strong>three dots menu (⋮)</strong> at the top right corner of Chrome.</p>
              </div>
              <div className="flex items-start space-x-2">
                <span className="w-5 h-5 rounded-full bg-[#fa7a35] text-white font-bold text-[11px] flex items-center justify-center shrink-0">2</span>
                <p>Select <strong>&quot;Install app&quot;</strong> or <strong>&quot;Add to Home screen&quot;</strong>.</p>
              </div>
              <div className="flex items-start space-x-2">
                <span className="w-5 h-5 rounded-full bg-[#fa7a35] text-white font-bold text-[11px] flex items-center justify-center shrink-0">3</span>
                <p>Tap <strong>Install</strong> to add Europe &apos;27 to your app drawer with 100% offline access.</p>
              </div>
            </div>

            <button
              onClick={() => setShowInstallHelp(false)}
              className="w-full py-3 rounded-full glass-pill-active font-bold text-xs active:scale-95 transition"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
