import React, { useState } from 'react';
import {
  TrendingDown,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  Clock,
  Sparkles,
  History,
  Tag,
  Calendar,
  Edit3
} from 'lucide-react';
import { TripBookingItem } from '../types';
import {
  evaluateOntoPriceDropAndRefund,
  generateHotelDeepLinks,
  recordPriceCheckOnItem,
  getMockLiveMarketRates,
  OntoEvaluationResult
} from '../services/ontoPricingService';

interface OntoPriceRadarCardProps {
  item: TripBookingItem;
  onUpdateItem: (updatedItem: TripBookingItem) => void;
  onEditItem?: () => void;
}

export const OntoPriceRadarCard: React.FC<OntoPriceRadarCardProps> = ({
  item,
  onUpdateItem,
  onEditItem,
}) => {
  const [isUpdating, setIsUpdating] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [customPriceInput, setCustomPriceInput] = useState('');
  const [customSourceInput, setCustomSourceInput] = useState('Agoda');
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);

  const evaluation: OntoEvaluationResult = evaluateOntoPriceDropAndRefund(item);
  const deepLinks = generateHotelDeepLinks(item);

  const checkIn = item.date || '2027-02-06';
  let checkOut = item.checkOutDate;
  if (!checkOut) {
    const d = new Date(checkIn);
    d.setDate(d.getDate() + (item.nightsCount || 1));
    checkOut = d.toISOString().split('T')[0];
  }
  const nights = item.nightsCount || 1;

  // Quick simulate live market scan (mimics Onto background rate crawler)
  const handleSimulateLiveScan = () => {
    setIsUpdating(true);
    setTimeout(() => {
      const mock = getMockLiveMarketRates(item);
      const topRate = mock.suggestedRates[0];
      const updated = recordPriceCheckOnItem(item, topRate.rateINR, topRate.source);
      onUpdateItem(updated);
      setIsUpdating(false);
    }, 600);
  };

  const handleApplyCustomPrice = (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = parseInt(customPriceInput.replace(/[^0-9]/g, ''), 10);
    if (isNaN(priceNum) || priceNum <= 0) return;

    const updated = recordPriceCheckOnItem(item, priceNum, customSourceInput || 'Manual Check');
    onUpdateItem(updated);
    setCustomPriceInput('');
    setIsCustomModalOpen(false);
  };

  return (
    <div className="mt-4 rounded-3xl overflow-hidden glass-subcard border border-white/20 transition">
      {/* Top Header Banner */}
      <div className={`p-4 flex items-center justify-between border-b ${evaluation.status === 'REBOOK_AND_REFUND'
          ? 'bg-emerald-500/15 border-emerald-300/25 text-emerald-100'
          : evaluation.status === 'NON_REFUNDABLE_PRICE_DROP'
            ? 'bg-amber-500/15 border-amber-300/25 text-amber-100'
            : evaluation.status === 'BEST_RATE_LOCKED'
              ? 'bg-sky-500/15 border-sky-300/25 text-sky-100'
              : 'bg-white/5 border-white/15 text-slate-100'
        }`}>
        <div className="flex items-center space-x-2.5">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border border-white/25 shadow-sm ${evaluation.status === 'REBOOK_AND_REFUND'
              ? 'bg-emerald-500/80 text-white'
              : evaluation.status === 'NON_REFUNDABLE_PRICE_DROP'
                ? 'bg-amber-500/80 text-white'
                : evaluation.status === 'BEST_RATE_LOCKED'
                  ? 'bg-sky-500/80 text-white'
                  : 'bg-slate-700/80 text-white'
            }`}>
            {evaluation.status === 'REBOOK_AND_REFUND' ? (
              <TrendingDown className="w-4 h-4" />
            ) : evaluation.status === 'NON_REFUNDABLE_PRICE_DROP' ? (
              <AlertTriangle className="w-4 h-4" />
            ) : evaluation.status === 'BEST_RATE_LOCKED' ? (
              <ShieldCheck className="w-4 h-4" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
          </div>

          <div>
            <div className="flex items-center space-x-2">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/15 border border-white/25 text-white">
                Onto Fare Radar
              </span>
              {evaluation.lastCheckedAt && (
                <span className="text-[10px] font-bold text-slate-300 flex items-center space-x-1">
                  <Clock className="w-3 h-3" />
                  <span>
                    Checked {new Date(evaluation.lastCheckedAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
                  </span>
                </span>
              )}
            </div>
            <h4 className="text-sm font-black tracking-tight text-white mt-0.5">
              {evaluation.actionTitle}
            </h4>
            <div className="flex items-center space-x-1 mt-0.5 text-[10px] font-semibold text-slate-300">
              <Calendar className="w-3 h-3 text-sky-300 shrink-0" />
              <span>
                Exact Dates: <strong className="text-white">{new Date(checkIn).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })} – {new Date(checkOut).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}</strong> ({nights} {nights === 1 ? 'Night' : 'Nights'} • 2 Adults)
              </span>
            </div>
          </div>
        </div>

        {/* Scan / Refresh Button */}
        <button
          onClick={handleSimulateLiveScan}
          disabled={isUpdating}
          className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-slate-100 text-xs font-black flex items-center space-x-1.5 active:scale-95 transition"
          title="Check live market rates across Booking, Agoda & Google Hotels"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-sky-300 ${isUpdating ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Check Fares</span>
        </button>
      </div>

      {/* Main Stats Comparison Body */}
      <div className="p-4 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {/* 1. Booked Tariff */}
          <div className="p-3 rounded-2xl bg-white/8 border border-white/15">
            <span className="text-[10px] font-bold text-slate-300/80 uppercase tracking-wider block">
              Booked Tariff
            </span>
            <span className="text-base font-black text-white block mt-0.5">
              ₹{evaluation.bookedCostINR.toLocaleString('en-IN')}
            </span>
            <span className="text-[10px] font-bold text-slate-300 block truncate">
              {item.provider || 'Locked Rate'}
            </span>
          </div>

          {/* 2. Live Market Rate */}
          <div className={`p-3 rounded-2xl border ${evaluation.status === 'REBOOK_AND_REFUND'
              ? 'bg-emerald-500/15 border-emerald-300/30'
              : evaluation.status === 'NON_REFUNDABLE_PRICE_DROP'
                ? 'bg-amber-500/15 border-amber-300/30'
                : 'bg-white/8 border-white/15'
            }`}>
            <span className="text-[10px] font-bold text-slate-300/80 uppercase tracking-wider block">
              Live Tariff
            </span>
            <span className={`text-base font-black block mt-0.5 ${evaluation.priceDiffINR > 0 ? 'text-emerald-300' : 'text-white'
              }`}>
              ₹{evaluation.currentRateINR.toLocaleString('en-IN')}
            </span>
            <span className="text-[10px] font-bold text-slate-300 block truncate">
              via {evaluation.source}
            </span>
          </div>

          {/* 3. Onto Price Drop */}
          <div className="p-3 rounded-2xl bg-white/8 border border-white/15">
            <span className="text-[10px] font-bold text-slate-300/80 uppercase tracking-wider block">
              Price Variance
            </span>
            <span className={`text-base font-black block mt-0.5 ${evaluation.priceDiffINR > 0 ? 'text-emerald-300' : 'text-slate-200'
              }`}>
              {evaluation.priceDiffINR > 0
                ? `-₹${evaluation.priceDiffINR.toLocaleString('en-IN')}`
                : evaluation.currentRateINR > evaluation.bookedCostINR
                  ? `+₹${(evaluation.currentRateINR - evaluation.bookedCostINR).toLocaleString('en-IN')}`
                  : '₹0'}
            </span>
            <span className="text-[10px] font-bold text-slate-300 block">
              {evaluation.percentageDrop > 0 ? `${evaluation.percentageDrop}% cheaper` : 'Optimal price'}
            </span>
          </div>

          {/* 4. Refund Eligibility */}
          <div className={`p-3 rounded-2xl border ${evaluation.canCancelFree ? 'bg-sky-500/15 border-sky-300/30' : 'bg-rose-500/15 border-rose-300/30'
            }`}>
            <span className="text-[10px] font-bold text-slate-300/80 uppercase tracking-wider block">
              Refundable Amount
            </span>
            <span className={`text-base font-black block mt-0.5 ${evaluation.canCancelFree ? 'text-sky-300' : 'text-rose-300'
              }`}>
              ₹{evaluation.refundAmountINR.toLocaleString('en-IN')}
            </span>
            <span className={`text-[10px] font-bold block truncate ${evaluation.canCancelFree ? 'text-sky-200' : 'text-rose-200'
              }`}>
              {evaluation.canCancelFree ? '100% Refundable' : 'Penalty ₹' + evaluation.cancellationPenaltyINR.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Action Strategy Alert */}
        <div className={`p-3.5 rounded-2xl text-xs leading-relaxed font-semibold border ${evaluation.status === 'REBOOK_AND_REFUND'
            ? 'bg-emerald-500/15 border-emerald-300/30 text-emerald-100'
            : evaluation.status === 'NON_REFUNDABLE_PRICE_DROP'
              ? 'bg-amber-500/15 border-amber-300/30 text-amber-100'
              : evaluation.status === 'BEST_RATE_LOCKED'
                ? 'bg-sky-500/15 border-sky-300/30 text-sky-100'
                : 'bg-white/8 border-white/15 text-slate-200'
          }`}>
          <p>{evaluation.actionAdvice}</p>
        </div>

        {/* 1-Click Comparison Deep Links & Manual Price Input */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/15">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider mr-1">
              Verify On:
            </span>
            <a
              href={deepLinks.googleHotelsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100 font-bold text-[11px] inline-flex items-center space-x-1 transition"
            >
              <span>Google Hotels</span>
              <ExternalLink className="w-2.5 h-2.5 text-slate-300" />
            </a>
            <a
              href={deepLinks.agodaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100 font-bold text-[11px] inline-flex items-center space-x-1 transition"
            >
              <span>Agoda</span>
              <ExternalLink className="w-2.5 h-2.5 text-slate-300" />
            </a>
            <a
              href={deepLinks.bookingComUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100 font-bold text-[11px] inline-flex items-center space-x-1 transition"
            >
              <span>Booking.com</span>
              <ExternalLink className="w-2.5 h-2.5 text-slate-300" />
            </a>
          </div>

          <div className="flex items-center space-x-2">
            {onEditItem && (
              <button
                type="button"
                onClick={onEditItem}
                className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100 font-bold text-[11px] inline-flex items-center space-x-1 transition"
                title="Edit Hotel Name & Dates"
              >
                <Edit3 className="w-3 h-3 text-slate-300" />
                <span>Edit Hotel</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsCustomModalOpen(true)}
              className="px-2.5 py-1 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 font-bold text-[11px] inline-flex items-center space-x-1 border border-indigo-300/30 transition"
            >
              <Tag className="w-3 h-3" />
              <span>Log Rate</span>
            </button>

            {item.priceDropHistory && item.priceDropHistory.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHistory(!showHistory)}
                className="text-[11px] font-bold text-slate-300 hover:text-white flex items-center space-x-1 px-2 py-1 rounded-xl hover:bg-white/10 transition"
              >
                <History className="w-3 h-3" />
                <span>History ({item.priceDropHistory.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Expandable Price History Log */}
        {showHistory && item.priceDropHistory && item.priceDropHistory.length > 0 && (
          <div className="mt-3 p-3 rounded-2xl bg-slate-950/45 border border-white/15 text-xs space-y-2">
            <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">
              Onto Price Log History
            </span>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {item.priceDropHistory.map((rec, i) => (
                <div key={i} className="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-white/8 border border-white/10">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-slate-100">{rec.source}</span>
                    {rec.isBooked && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-sky-500/25 text-sky-200 border border-sky-300/30 uppercase">
                        Booked
                      </span>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-white block">
                      ₹{rec.amountINR.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(rec.checkedAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Manual Price Log Modal */}
      {isCustomModalOpen && (
        <div className="p-4 bg-indigo-500/15 border-t border-indigo-300/25 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-indigo-100 font-bold">
            Saw a new tariff online? Enter it to update the Onto Radar:
          </div>
          <form onSubmit={handleApplyCustomPrice} className="flex items-center space-x-2 w-full sm:w-auto">
            <select
              value={customSourceInput}
              onChange={e => setCustomSourceInput(e.target.value)}
              className="px-2 py-1.5 rounded-xl glass-input text-xs font-bold"
            >
              <option value="Agoda">Agoda</option>
              <option value="Booking.com">Booking.com</option>
              <option value="Google Hotels">Google Hotels</option>
              <option value="Official Hotel">Official Hotel</option>
            </select>
            <input
              type="text"
              placeholder="e.g. 10400"
              value={customPriceInput}
              onChange={e => setCustomPriceInput(e.target.value)}
              className="w-24 px-3 py-1.5 rounded-xl glass-input text-xs font-mono font-bold focus:outline-hidden focus:ring-2 focus:ring-sky-400"
              autoFocus
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-xl glass-pill-active font-black text-xs shadow-xs transition"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setIsCustomModalOpen(false)}
              className="px-2 py-1.5 rounded-xl text-slate-300 hover:text-white text-xs font-bold"
            >
              Cancel
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
