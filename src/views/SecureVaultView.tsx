import React, { useState } from 'react';
import { 
  ShieldCheck, 
  ShieldAlert, 
  Lock, 
  Unlock, 
  KeyRound, 
  FileLock2, 
  Download, 
  Upload, 
  Printer, 
  RefreshCw, 
  Eye, 
  EyeOff, 
  Paperclip, 
  Trash2, 
  DollarSign,
  Info,
  Users,
  Check,
  Copy,
  Link2Off
} from 'lucide-react';
import { useTrip } from '../context/TripContext';
import { PastelHeroBanner } from '../components/PastelHeroBanner';
import { generateCoupleRoomCode } from '../services/coupleSync';

interface SecureVaultViewProps {
  onOpenPinModal: () => void;
}

export const SecureVaultView: React.FC<SecureVaultViewProps> = ({ onOpenPinModal }) => {
  const { 
    vaultSecurity, 
    lockVault, 
    toggleHideSensitive, 
    exchangeRates, 
    setExchangeRates,
    exportEncryptedBackup,
    importBackup,
    resetToDefaults,
    coupleSync,
    enableCoupleSync,
    disableCoupleSync,
    syncNow,
  } = useTrip();

  const [eurRate, setEurRate] = useState<number>(exchangeRates.EUR);
  const [chfRate, setChfRate] = useState<number>(exchangeRates.CHF);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Couple Live Sync form state
  const [syncRoomInput, setSyncRoomInput] = useState<string>(() => coupleSync.roomCode || '');
  const [syncPassInput, setSyncPassInput] = useState<string>(() => coupleSync.passphrase || '');
  const [showSyncPass, setShowSyncPass] = useState<boolean>(false);
  const [syncFeedback, setSyncFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // Vault document upload
  const [vaultDocs, setVaultDocs] = useState<{ id: string; name: string; size: string; date: string }[]>([
    { id: 'doc-pass-1', name: 'Passport_Front_Back_Scans.pdf', size: '1.4 MB', date: 'Oct 28, 2026' },
    { id: 'doc-ins-1', name: 'Schengen_Travel_Insurance_EUR30k.pdf', size: '480 KB', date: 'Nov 01, 2026' },
    { id: 'doc-dl-1', name: 'International_Driving_Permit_DL.pdf', size: '820 KB', date: 'Nov 01, 2026' },
  ]);

  const handleUpdateRates = () => {
    setExchangeRates({ EUR: Number(eurRate), CHF: Number(chfRate) });
    alert('Exchange rates updated successfully!');
  };

  const handleConnectCoupleSync = async (e: React.FormEvent) => {
    e.preventDefault();
    setSyncFeedback(null);
    const room = syncRoomInput.trim().toUpperCase();
    const pass = syncPassInput.trim();
    if (room.length < 4) {
      setSyncFeedback({ ok: false, message: 'Enter or generate a Room Code (min 4 characters).' });
      return;
    }
    if (pass.length < 6) {
      setSyncFeedback({ ok: false, message: 'Secret passphrase must be at least 6 characters.' });
      return;
    }

    const res = await enableCoupleSync(room, pass);
    if (res.ok) {
      setSyncFeedback({
        ok: true,
        message:
          res.importedCount && res.importedCount > 0
            ? `Connected! Pulled ${res.importedCount} updated booking amount(s) from partner.`
            : 'Connected! Your booking amounts & status are now encrypted & synced.',
      });
    } else {
      setSyncFeedback({ ok: false, message: res.error || 'Could not connect couple sync.' });
    }
  };

  const handleManualSyncNow = async () => {
    setSyncFeedback(null);
    const res = await syncNow();
    if (res.ok) {
      setSyncFeedback({
        ok: true,
        message:
          res.importedCount && res.importedCount > 0
            ? `Synced! Updated ${res.importedCount} booking(s) from partner.`
            : 'Up to date with partner!',
      });
    } else {
      setSyncFeedback({ ok: false, message: res.error || 'Sync failed.' });
    }
  };

  const handleCopyRoomCode = async () => {
    const code = coupleSync.roomCode || syncRoomInput;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {}
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const backupJson = await exportEncryptedBackup();
      const blob = new Blob([backupJson], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Europe2027_Encrypted_Backup_${new Date().toISOString().slice(0, 10)}.tripvault`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      alert('Error exporting backup');
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      const success = await importBackup(content);
      if (success) {
        setImportStatus('Backup restored successfully!');
      } else {
        setImportStatus('Failed to import backup. Check file integrity or PIN.');
      }
      setTimeout(() => setImportStatus(null), 3000);
    };
    reader.readAsText(file);
  };

  const handleUploadVaultDoc = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setVaultDocs(prev => [
        ...prev,
        {
          id: `doc-${Date.now()}`,
          name: file.name,
          size: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
          date: 'Just now',
        }
      ]);
    }
  };

  return (
    <div className="pb-36 px-5 sm:px-6 max-w-xl mx-auto">
      <PastelHeroBanner scene="nordic" lipClassName="bg-[#F3F0FF]" />

      <div className="space-y-5 relative -mt-2">
        {/* Security Status Hero Card */}
        <div className="p-6 sm:p-7 rounded-[2rem] glass-card-elevated space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3.5">
              <div className={`p-3.5 rounded-2xl ${
                vaultSecurity.hasPinSet 
                  ? 'pastel-mint text-emerald-700' 
                  : 'pastel-butter text-amber-700'
              }`}>
                {vaultSecurity.hasPinSet ? <ShieldCheck className="w-6 h-6" /> : <ShieldAlert className="w-6 h-6" />}
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900 flex items-center space-x-2">
                  <span>Zero-Knowledge Vault</span>
                  <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full bg-sky-100 border border-sky-200 text-sky-800 font-extrabold">
                    AES-256
                  </span>
                </h2>
                <p className="text-xs text-slate-500 font-semibold mt-1">
                  {vaultSecurity.hasPinSet 
                    ? (vaultSecurity.isVaultLocked ? '🔒 Safe is currently LOCKED' : '🔓 Safe is UNLOCKED & active') 
                    : 'Master PIN not configured yet'}
                </p>
              </div>
            </div>

            <button
              onClick={onOpenPinModal}
              className="p-3 rounded-2xl pastel-butter hover:opacity-90 text-amber-700 active:scale-95 transition"
              title="PIN Settings"
            >
              <KeyRound className="w-5 h-5" />
            </button>
          </div>

          {/* Security Controls Bar */}
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-xs">
            <button
              onClick={toggleHideSensitive}
              className={`p-3.5 rounded-2xl flex items-center justify-between transition ${
                vaultSecurity.hideSensitive ? 'pastel-butter text-amber-900' : 'glass-subcard hover:bg-slate-50 text-slate-800'
              }`}
            >
              <div className="flex items-center space-x-2.5">
                {vaultSecurity.hideSensitive ? <EyeOff className="w-4 h-4 text-amber-700" /> : <Eye className="w-4 h-4 text-emerald-600" />}
                <span className="text-xs font-bold">
                  {vaultSecurity.hideSensitive ? 'Masking: ON' : 'Masking: OFF'}
                </span>
              </div>
            </button>

            <button
              onClick={vaultSecurity.isVaultLocked ? onOpenPinModal : lockVault}
              className={`p-3.5 rounded-2xl flex items-center justify-between transition ${
                vaultSecurity.isVaultLocked
                  ? 'pastel-peach text-rose-800 font-bold'
                  : 'pastel-mint text-emerald-900 font-bold'
              }`}
            >
              <div className="flex items-center space-x-2.5">
                {vaultSecurity.isVaultLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                <span className="text-xs font-bold">
                  {vaultSecurity.isVaultLocked ? 'Tap to Unlock' : 'Lock Safe Now'}
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* End-to-End Encrypted Couple Live Sync (Amounts & Status Only) */}
        <div className="p-6 sm:p-7 rounded-[2rem] glass-card space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center space-x-2.5">
              <div className={`p-2.5 rounded-xl shrink-0 ${coupleSync.enabled ? 'pastel-mint text-emerald-700' : 'pastel-sky text-sky-700'}`}>
                <Users className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                    Couple Live Sync
                  </h3>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full pastel-sky text-sky-900">
                    Names, Dates & Amounts
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
                  AES-256 E2E encrypted • PDFs, QR passes & PNRs never uploaded
                </p>
              </div>
            </div>
          </div>

          {syncFeedback && (
            <div className={`p-3 rounded-2xl text-xs font-bold flex items-center space-x-2 ${
              syncFeedback.ok ? 'pastel-mint text-emerald-900' : 'pastel-peach text-rose-900'
            }`}>
              <Info className="w-4 h-4 shrink-0" />
              <span>{syncFeedback.message}</span>
            </div>
          )}

          {coupleSync.lastSyncStatus === 'error' && coupleSync.lastSyncError && !syncFeedback && (
            <div className="p-3 rounded-2xl pastel-peach text-rose-900 text-xs font-bold">
              {coupleSync.lastSyncError}
            </div>
          )}

          {coupleSync.enabled ? (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl pastel-mint/60 bg-[#e3f5ce]/55 border border-emerald-200 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] uppercase font-black tracking-wider text-emerald-800 block">
                    Active Couple Room
                  </span>
                  <span className="font-mono text-sm font-black text-slate-900">
                    {coupleSync.roomCode}
                  </span>
                  <span className="text-[11px] text-slate-600 font-semibold block mt-0.5">
                    {coupleSync.lastSyncStatus === 'syncing'
                      ? 'Encrypting & syncing amounts...'
                      : coupleSync.lastSyncedAt
                      ? `Last synced ${new Date(coupleSync.lastSyncedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`
                      : 'Ready to sync'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCopyRoomCode}
                  className="px-3 py-1.5 rounded-full bg-white border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center space-x-1 active:scale-95 transition shrink-0"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>

              <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                On your wife's phone, open <strong>Vault → Couple Live Sync</strong> and enter the same Room Code + Secret Passphrase. Every activity name, date, amount, or status edit auto-syncs within seconds (PDFs & QR codes stay private on each device).
              </p>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <button
                  type="button"
                  onClick={handleManualSyncNow}
                  disabled={coupleSync.lastSyncStatus === 'syncing'}
                  className="py-3 rounded-full glass-pill-active font-extrabold flex items-center justify-center space-x-1.5 active:scale-95 transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${coupleSync.lastSyncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                  <span>{coupleSync.lastSyncStatus === 'syncing' ? 'Syncing...' : 'Sync Now'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (confirm('Disconnect Couple Live Sync on this device? Local bookings stay intact.')) {
                      disableCoupleSync();
                      setSyncFeedback(null);
                    }
                  }}
                  className="py-3 rounded-full pastel-peach text-rose-800 font-bold flex items-center justify-center space-x-1.5 active:scale-95 transition"
                >
                  <Link2Off className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleConnectCoupleSync} className="space-y-3 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-600 font-bold">Shared Room Code</label>
                  <button
                    type="button"
                    onClick={() => setSyncRoomInput(generateCoupleRoomCode())}
                    className="text-[11px] font-extrabold text-[#fa7a35] hover:underline"
                  >
                    + Generate New Code
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Tap 'Generate New Code' or paste partner's code"
                  value={syncRoomInput}
                  onChange={e => setSyncRoomInput(e.target.value.toUpperCase())}
                  className="w-full glass-input rounded-2xl px-4 py-3 font-mono font-bold text-xs uppercase"
                />
              </div>

              <div>
                <label className="text-slate-600 block mb-1 font-bold">
                  Secret Encryption Passphrase
                </label>
                <div className="relative">
                  <input
                    type={showSyncPass ? 'text' : 'password'}
                    placeholder="Shared secret (min 6 chars) — never sent to server"
                    value={syncPassInput}
                    onChange={e => setSyncPassInput(e.target.value)}
                    className="w-full glass-input rounded-2xl pl-4 pr-11 py-3 font-semibold text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSyncPass(!showSyncPass)}
                    className="absolute right-3 top-2.5 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showSyncPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={coupleSync.lastSyncStatus === 'syncing'}
                className="w-full py-3.5 rounded-full glass-pill-active font-extrabold text-xs flex items-center justify-center space-x-2 active:scale-95 transition"
              >
                <Users className="w-4 h-4" />
                <span>{coupleSync.lastSyncStatus === 'syncing' ? 'Encrypting & Connecting...' : 'Connect & Sync Amounts'}</span>
              </button>
            </form>
          )}
        </div>

        {/* Travel Documents Safe */}
        <div className="p-6 sm:p-7 rounded-[2rem] glass-card space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 rounded-xl pastel-sky text-sky-700">
                <FileLock2 className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                Encrypted Document Safe
              </h3>
            </div>
            <label className="cursor-pointer flex items-center space-x-1.5 px-3.5 py-2 rounded-full glass-pill-active text-xs font-bold transition active:scale-95">
              <Paperclip className="w-4 h-4" />
              <span>Add File</span>
              <input type="file" onChange={handleUploadVaultDoc} className="hidden" />
            </label>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed font-medium">
            Store digital scans of your Passport, Schengen Visa approval, Travel Insurance, and Driving License.
          </p>

          <div className="space-y-2.5">
            {vaultDocs.map(doc => (
              <div key={doc.id} className="p-4 rounded-2xl glass-subcard flex items-center justify-between text-xs">
                <div className="flex items-center space-x-3.5 min-w-0">
                  <div className="p-2.5 rounded-xl pastel-sky text-sky-700 shrink-0">
                    <FileLock2 className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <span className="font-bold text-slate-900 block truncate">{doc.name}</span>
                    <span className="text-[11px] text-slate-500">{doc.size} • Added {doc.date}</span>
                  </div>
                </div>

                <div className="flex items-center space-x-2.5 shrink-0">
                  <button
                    onClick={() => alert(`Opening secure preview for ${doc.name}`)}
                    className="px-3.5 py-1.5 rounded-full glass-pill text-xs font-bold"
                  >
                    View
                  </button>
                  <button
                    onClick={() => setVaultDocs(prev => prev.filter(d => d.id !== doc.id))}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Currency Converter & Exchange Rates Settings */}
        <div className="p-6 sm:p-7 rounded-[2rem] glass-card space-y-4">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl pastel-butter text-amber-700">
              <DollarSign className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
              Trip Forex Exchange Rates
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <label className="text-slate-600 block mb-1.5 font-bold">1 EUR (€) in INR</label>
              <input
                type="number"
                step="0.1"
                value={eurRate}
                onChange={e => setEurRate(Number(e.target.value))}
                className="w-full glass-input rounded-2xl px-4 py-3 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#fa7a35]/30"
              />
            </div>
            <div>
              <label className="text-slate-600 block mb-1.5 font-bold">1 CHF (Fr.) in INR</label>
              <input
                type="number"
                step="0.1"
                value={chfRate}
                onChange={e => setChfRate(Number(e.target.value))}
                className="w-full glass-input rounded-2xl px-4 py-3 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#fa7a35]/30"
              />
            </div>
          </div>
          <button
            onClick={handleUpdateRates}
            className="w-full py-3.5 rounded-full glass-pill-active text-xs font-extrabold transition active:scale-95"
          >
            Save Exchange Rates
          </button>
        </div>

        {/* Emergency Printable Pocket Handbook */}
        <div className="p-6 sm:p-7 rounded-[2rem] glass-card space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 rounded-xl pastel-sky text-sky-700">
                <Printer className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                Printable Travel Cheat-Sheet
              </h3>
            </div>
            <button
              onClick={() => window.print()}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-full pastel-sky text-sky-900 font-bold text-xs hover:opacity-90 transition active:scale-95"
            >
              <Printer className="w-4 h-4" />
              <span>Print / PDF</span>
            </button>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed font-medium">
            Generate an emergency 2-page printout with all flight PNRs, hotel voucher references, cancellation dates, and emergency contacts for your backpack.
          </p>
        </div>

        {/* Encrypted Backup & Restore */}
        <div className="p-6 sm:p-7 rounded-[2rem] glass-card space-y-4">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
            Data Sovereignty & Encrypted Backup
          </h3>
          <p className="text-xs text-slate-500 leading-relaxed font-medium">
            Export an encrypted `.tripvault` file. Your data stays 100% on your device with zero third-party cloud leakage.
          </p>

          {importStatus && (
            <div className="p-3.5 rounded-2xl pastel-mint text-xs text-emerald-900 flex items-center space-x-2 font-bold">
              <Info className="w-4 h-4 text-emerald-700" />
              <span>{importStatus}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <button
              onClick={handleExport}
              disabled={isExporting}
              className="py-3.5 rounded-2xl pastel-sky hover:opacity-90 text-sky-900 font-bold flex items-center justify-center space-x-2 transition active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>Export Backup</span>
            </button>

            <label className="py-3.5 rounded-2xl pastel-mint hover:opacity-90 text-emerald-900 font-bold flex items-center justify-center space-x-2 transition active:scale-95 cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>Import Backup</span>
              <input type="file" accept=".tripvault,.json" onChange={handleImportFile} className="hidden" />
            </label>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <button
              onClick={() => {
                if (confirm('Reset all bookings and itinerary back to the original Excel plan?')) {
                  resetToDefaults();
                  alert('Reset complete');
                }
              }}
              className="text-xs text-rose-600 hover:text-rose-700 flex items-center space-x-1.5 font-bold"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reset to Original Excel Seed Data</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
