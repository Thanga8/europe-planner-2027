import React, { useState } from 'react';
import { 
  TrendingDown, 
  TrendingUp, 
  Plus, 
  Edit3, 
  X, 
  ReceiptIndianRupee, 
  Bed, 
  Plane, 
  Ticket, 
  Utensils, 
  FileCheck2,
  ShieldCheck,
  Calendar,
  AlertTriangle,
  Wallet,
  Trash2,
  Clock,
  Layers,
  Users,
  RefreshCw
} from 'lucide-react';
import { useTrip } from '../context/TripContext';
import { TripBookingItem, BookingCategory, BookingStatus } from '../types';
import { ManageStaysModal } from '../components/ManageStaysModal';
import { PastelHeroBanner } from '../components/PastelHeroBanner';

export const BudgetVarianceView: React.FC = () => {
  const { 
    bookings, 
    updateBooking, 
    addBooking, 
    updateHotelDetails,
    totalPlannedINR, 
    totalBookedINR, 
    totalVarianceINR, 
    pocketExpenses,
    totalPocketExpensesINR,
    deletePocketExpense,
    exchangeRates, 
    vaultSecurity,
    coupleSync,
    syncNow,
  } = useTrip();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showBookedOnly, setShowBookedOnly] = useState<boolean>(false);
  const [showAllItems, setShowAllItems] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<TripBookingItem | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [isManageStaysOpen, setIsManageStaysOpen] = useState<boolean>(false);
  const [formData, setFormData] = useState<Partial<TripBookingItem>>({});

  const categories = [
    { id: 'all', label: 'All Items', icon: ReceiptIndianRupee },
    { id: 'stay', label: 'Stays', icon: Bed },
    { id: 'travel', label: 'Travel', icon: Plane },
    { id: 'activity', label: 'Activities', icon: Ticket },
    { id: 'food', label: 'Food', icon: Utensils },
    { id: 'visa', label: 'Visa', icon: FileCheck2 },
  ];

  const isItemBooked = (item: TripBookingItem) =>
    item.bookingStatus === 'confirmed' || item.bookingStatus === 'reserved';

  const bookedItems = bookings.filter(isItemBooked);
  const bookedWithRealAmountCount = bookedItems.filter(b => b.bookedCostINR !== null).length;

  const filteredBookings = bookings.filter(item => {
    if (showBookedOnly && !isItemBooked(item)) return false;
    if (selectedCategory === 'all') return true;
    if (selectedCategory === 'travel') {
      return item.category === 'flight' || item.category === 'train';
    }
    return item.category === selectedCategory;
  });

  const displayedBookings = showAllItems ? filteredBookings : filteredBookings.slice(0, 4);

  const displayPlannedINR = showBookedOnly
    ? bookedItems.reduce((sum, item) => sum + item.plannedCostINR, 0)
    : totalPlannedINR;

  const displayBookedINR = totalBookedINR;

  const displayVarianceINR = showBookedOnly
    ? bookedItems.reduce((sum, item) => sum + ((item.bookedCostINR ?? item.plannedCostINR) - item.plannedCostINR), 0)
    : totalVarianceINR;

  const handleStartEdit = (item: TripBookingItem) => {
    setEditingItem(item);
    setFormData({ ...item });
  };

  const handleSaveEdit = () => {
    if (!editingItem) return;

    const bookedINR = formData.bookedCostINR !== undefined ? formData.bookedCostINR : null;
    const finalCurrency = (formData.bookedCurrency as 'INR' | 'EUR' | 'CHF') || 'INR';
    const rate =
      finalCurrency === 'EUR'
        ? exchangeRates.EUR || 106.25
        : finalCurrency === 'CHF'
        ? exchangeRates.CHF || 110.5
        : 1;
    const bookedOrig =
      bookedINR === null
        ? null
        : formData.bookedCostOriginal ??
          (finalCurrency === 'INR' ? bookedINR : Number((bookedINR / rate).toFixed(2)));

    const finalStatus = (formData.bookingStatus as BookingStatus) || editingItem.bookingStatus;
    const isStatusNotBooked = finalStatus === 'not_booked';

    // Default to non-refundable (false) unless explicitly marked refundable
    const isRef = isStatusNotBooked 
      ? false 
      : (formData.isRefundable ?? editingItem.isRefundable ?? false);

    const deadline = isRef 
      ? (formData.cancellationDeadline ? new Date(formData.cancellationDeadline).toISOString() : editingItem.cancellationDeadline) 
      : null;

    const policy = formData.refundPolicy || (
      isStatusNotBooked 
        ? 'Not booked yet' 
        : (isRef 
          ? (deadline ? `Free cancellation until ${new Date(deadline).toLocaleDateString('en-GB')}` : 'Free cancellation') 
          : 'Non-refundable booking')
    );

    const updated: TripBookingItem = {
      ...editingItem,
      ...formData,
      bookingStatus: finalStatus,
      bookedCostINR: bookedINR,
      bookedCostOriginal: bookedOrig,
      bookedCurrency: finalCurrency,
      isRefundable: isRef,
      cancellationDeadline: deadline,
      refundPolicy: policy,
      cancellationFeeINR: isRef ? 0 : (bookedINR ?? editingItem.plannedCostINR),
    } as TripBookingItem;

    if (editingItem.category === 'stay' && (formData.title || formData.location)) {
      updateHotelDetails(
        editingItem.id, 
        formData.title || editingItem.title, 
        formData.location || editingItem.location
      );
    }

    updateBooking(updated);
    setEditingItem(null);
  };

  const handleCreateNewBooking = () => {
    const finalStatus = (formData.bookingStatus as BookingStatus) || 'not_booked';
    const isStatusNotBooked = finalStatus === 'not_booked';
    const isRef = isStatusNotBooked ? false : (formData.isRefundable ?? false);
    const deadline = isRef && formData.cancellationDeadline ? new Date(formData.cancellationDeadline).toISOString() : null;
    const policy = formData.refundPolicy || (
      isStatusNotBooked 
        ? 'Not booked yet' 
        : (isRef ? 'Free cancellation' : 'Non-refundable booking')
    );

    const newItem: TripBookingItem = {
      id: `custom-booking-${Date.now()}`,
      date: formData.date || '2027-02-08',
      dayNumber: formData.dayNumber || 1,
      category: (formData.category as BookingCategory) || 'activity',
      title: formData.title || 'New Travel Item',
      location: formData.location || 'Europe',
      details: formData.details || '',
      plannedCostINR: Number(formData.plannedCostINR) || 0,
      bookedCostINR: Number(formData.bookedCostINR) || null,
      bookedCostOriginal: Number(formData.bookedCostOriginal) || null,
      bookedCurrency: (formData.bookedCurrency as any) || 'INR',
      bookingStatus: finalStatus,
      provider: formData.provider || '',
      confirmationNumber: formData.confirmationNumber || '',
      cancellationDeadline: deadline,
      isRefundable: isRef,
      refundPolicy: policy,
      cancellationFeeINR: isRef ? 0 : (Number(formData.cancellationFeeINR) || (Number(formData.bookedCostINR) || Number(formData.plannedCostINR) || 0)),
      emergencyContact: '',
      bookingUrl: '',
      notes: '',
    };

    addBooking(newItem);
    setIsAddModalOpen(false);
    setFormData({});
  };

  const confirmedCount = bookings.filter(b => b.bookingStatus === 'confirmed').length;
  const reservedCount = bookings.filter(b => b.bookingStatus === 'reserved').length;
  const pendingCount = bookings.filter(b => b.bookingStatus === 'not_booked').length;

  return (
    <div className="pb-32 px-5 sm:px-6 max-w-xl mx-auto">
      {/* Scroll-to-Vanish Scenic Flat-Vector Banner */}
      <PastelHeroBanner scene="village" imageSrc="/budget-hero.jpg" lipClassName="bg-[#F4FCEB]" />

      <div className="space-y-6 relative -mt-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Trip Budget & Savings</h1>
            <p className="text-xs text-slate-500 font-semibold mt-0.5">Paris • Titlis • Lapland</p>
          </div>

          {coupleSync.enabled && (
            <button
              type="button"
              onClick={() => void syncNow()}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center space-x-1.5 border transition active:scale-95 shrink-0 ${
                coupleSync.lastSyncStatus === 'error'
                  ? 'pastel-peach text-rose-800'
                  : 'pastel-mint text-emerald-900'
              }`}
              title="Tap to sync booking amounts & status with partner"
            >
              {coupleSync.lastSyncStatus === 'syncing' ? (
                <RefreshCw className="w-3 h-3 animate-spin" />
              ) : (
                <Users className="w-3 h-3" />
              )}
              <span>
                {coupleSync.lastSyncStatus === 'syncing'
                  ? 'Syncing...'
                  : coupleSync.lastSyncStatus === 'error'
                  ? 'Sync Error'
                  : 'Couple Synced'}
              </span>
            </button>
          )}
        </div>

        {/* All Trip vs Booked Only Toggle */}
        <div className="p-1.5 rounded-full bg-slate-100 border border-slate-200 grid grid-cols-2 gap-1 text-xs font-extrabold">
          <button
            type="button"
            onClick={() => {
              setShowBookedOnly(false);
              setShowAllItems(false);
            }}
            className={`py-2 px-3 rounded-full transition flex items-center justify-center space-x-1.5 ${
              !showBookedOnly
                ? 'glass-pill-active shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>All Plan</span>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
              !showBookedOnly ? 'bg-white/25 text-white' : 'bg-white text-slate-600'
            }`}>
              {bookings.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowBookedOnly(true);
              setShowAllItems(false);
            }}
            className={`py-2 px-3 rounded-full transition flex items-center justify-center space-x-1.5 ${
              showBookedOnly
                ? 'glass-pill-active shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Booked Only</span>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
              showBookedOnly ? 'bg-white/25 text-white' : 'bg-white text-emerald-700'
            }`}>
              {bookedItems.length}
            </span>
          </button>
        </div>

        {/* Top Financial Summary Pastel Tiles */}
        <div className="grid grid-cols-2 gap-3.5">
          <div className="p-5 rounded-3xl pastel-sky border space-y-1.5">
            <span className="text-[11px] font-black uppercase tracking-wider text-sky-900/75 block">
              {showBookedOnly ? 'Planned (Booked)' : 'Excel Planned'}
            </span>
            <div className="text-2xl font-black text-slate-900 tracking-tight">
              ₹{displayPlannedINR.toLocaleString('en-IN')}
            </div>
            <span className="text-[11px] text-sky-900/70 font-bold block">
              {showBookedOnly ? `For ${bookedItems.length} booked items` : 'Baseline Budget'}
            </span>
          </div>

          <div className="p-5 rounded-3xl pastel-peach border space-y-1.5">
            <span className="text-[11px] font-black uppercase tracking-wider text-rose-900/75 block">Booked Total</span>
            <div className="text-2xl font-black text-slate-900 tracking-tight">
              ₹{displayBookedINR.toLocaleString('en-IN')}
            </div>
            <span className="text-[11px] text-rose-900/70 font-bold block">
              {showBookedOnly
                ? `${bookedWithRealAmountCount} with entered amounts`
                : `${confirmedCount} confirmed • ${reservedCount} reserved`}
            </span>
          </div>
        </div>

        {/* Variance Banner Card */}
        <div className={`p-5 rounded-3xl border flex items-center justify-between gap-3 transition-all ${
          displayVarianceINR <= 0 
            ? 'pastel-mint' 
            : 'pastel-peach'
        }`}>
          <div className="flex items-center space-x-3.5">
            <div className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${displayVarianceINR <= 0 ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}`}>
              {displayVarianceINR <= 0 ? <TrendingDown className="w-5 h-5" /> : <TrendingUp className="w-5 h-5" />}
            </div>
            <div>
              <div className="text-[11px] font-black uppercase tracking-wider opacity-75">
                {showBookedOnly
                  ? (displayVarianceINR <= 0 ? 'Saved on Booked' : 'Over on Booked')
                  : (displayVarianceINR <= 0 ? 'Saved vs Plan' : 'Net Budget Overrun')}
              </div>
              <div className="text-xl font-black mt-0.5 tracking-tight text-slate-900">
                {displayVarianceINR <= 0 
                  ? `₹${Math.abs(displayVarianceINR).toLocaleString('en-IN')} Saved` 
                  : `+₹${displayVarianceINR.toLocaleString('en-IN')} Over`}
              </div>
              <span className="text-[11px] font-bold opacity-80 block">
                {showBookedOnly
                  ? `${confirmedCount} confirmed • ${reservedCount} reserved`
                  : `${pendingCount} pending items left to book`}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsManageStaysOpen(true)}
            className="px-3.5 py-2 rounded-full glass-pill-active font-black text-xs shrink-0 active:scale-95 transition flex items-center space-x-1"
            title="Combine multi-night stays or split stays"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Stays</span>
          </button>
        </div>

        {/* On-The-Go Pocket Expenses Tracker Card */}
        <div className="p-5 sm:p-6 rounded-3xl glass-card space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-full pastel-mint border flex items-center justify-center">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase text-emerald-800 tracking-wider block">
                  Incidental Spending
                </span>
                <h3 className="text-sm font-black text-slate-900">
                  Daily Pocket Expenses
                </h3>
              </div>
            </div>
            <div className="text-right">
              <span className="text-lg font-black text-slate-900 block">
                ₹{totalPocketExpensesINR.toLocaleString('en-IN')}
              </span>
              <span className="text-[10px] font-bold text-slate-500 block">
                {pocketExpenses.length} item{pocketExpenses.length === 1 ? '' : 's'} logged
              </span>
            </div>
          </div>

          {pocketExpenses.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-slate-500 px-1">
                <span>Recent On-The-Go Logs</span>
                <span className="text-emerald-700">{pocketExpenses.length} total</span>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {pocketExpenses.slice(0, 6).map(expense => (
                  <div key={expense.id} className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs">
                    <div className="min-w-0 pr-2">
                      <span className="font-bold text-slate-900 block truncate">{expense.description}</span>
                      <span className="text-[10px] text-slate-500 font-medium">
                        Day {expense.dayNumber} • {expense.category} • {expense.paymentMode.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex items-center space-x-2 shrink-0">
                      <div className="text-right">
                        <span className="font-black text-slate-900 block text-xs">
                          {expense.currency === 'EUR' ? '€' : expense.currency === 'CHF' ? 'CHF ' : '₹'}{expense.amount}
                        </span>
                        <span className="text-[10px] font-bold text-emerald-700 block">
                          ≈ ₹{expense.amountINR.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => deletePocketExpense(expense.id)}
                        className="p-1 rounded-md text-slate-400 hover:text-rose-600 transition"
                        title="Delete expense"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Category Filter Chips */}
        <div className="flex space-x-2 overflow-x-auto pb-1 text-xs scrollbar-none">
          {categories.map(cat => {
            const Icon = cat.icon;
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setShowAllItems(false);
                }}
                className={`flex items-center space-x-1.5 px-4 py-2 rounded-full whitespace-nowrap transition font-black text-xs active:scale-95 ${
                  isSelected 
                    ? 'glass-pill-active' 
                    : 'glass-pill text-slate-700 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Action Header */}
        <div className="flex items-center justify-between text-xs px-1">
          <span className="text-slate-500 font-extrabold text-xs">
            Showing {displayedBookings.length} of {filteredBookings.length} {showBookedOnly ? 'booked ' : ''}items
          </span>
          <button
            onClick={() => {
              setFormData({});
              setIsAddModalOpen(true);
            }}
            className="flex items-center space-x-1.5 px-3.5 py-2 rounded-full glass-pill-active font-bold active:scale-95 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Item</span>
          </button>
        </div>

        {/* Minimal Photo-Free Expense List */}
        <div className="space-y-3.5">
          {displayedBookings.map(item => {
            const bookedPrice = item.bookedCostINR;
            const variance = bookedPrice !== null ? (bookedPrice - item.plannedCostINR) : null;
            const isSavings = variance !== null && variance <= 0;
            const CatIcon = item.category === 'stay' ? Bed : item.category === 'flight' ? Plane : item.category === 'food' ? Utensils : Ticket;
            const iconPastel = item.category === 'stay' ? 'pastel-peach' : item.category === 'flight' ? 'pastel-sky' : item.category === 'train' ? 'pastel-mint' : 'pastel-butter';

            return (
              <div
                key={item.id}
                className="p-5 rounded-3xl glass-card hover:shadow-md transition space-y-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start space-x-3 min-w-0">
                    <div className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 ${iconPastel}`}>
                      <CatIcon className="w-4 h-4" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                        <span className="text-[11px] font-bold text-slate-500">
                          Day {item.dayNumber} • {item.date}
                        </span>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full capitalize border ${
                          item.bookingStatus === 'confirmed' 
                            ? 'pastel-mint' 
                            : item.bookingStatus === 'reserved'
                            ? 'pastel-sky'
                            : item.bookingStatus === 'cancelled'
                            ? 'bg-slate-100 text-slate-600 border-slate-200'
                            : 'pastel-butter'
                        }`}>
                          {item.bookingStatus.replace('_', ' ')}
                        </span>
                        {item.nightsCount && item.nightsCount > 1 && (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full pastel-sky border">
                            🔗 {item.nightsCount} Nights
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-black text-slate-900 tracking-tight leading-snug">{item.title}</h3>
                      <p className="text-xs text-slate-500 font-medium truncate">{item.provider} • {item.location}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => handleStartEdit(item)}
                    className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 active:scale-95 transition shrink-0"
                    title="Edit Booked Price"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>

                {/* Price & Variance Pills */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                  <div className="bg-slate-50 border border-slate-200/70 py-2 px-2 rounded-2xl">
                    <span className="text-[10px] text-slate-500 block font-bold uppercase">Plan</span>
                    <span className="text-xs sm:text-sm font-black text-slate-900 block mt-0.5">
                      ₹{item.plannedCostINR.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="pastel-sky border py-2 px-2 rounded-2xl">
                    <span className="text-[10px] opacity-75 block font-bold uppercase">Booked</span>
                    <span className="text-xs sm:text-sm font-black text-slate-900 block mt-0.5">
                      {bookedPrice !== null 
                        ? `₹${bookedPrice.toLocaleString('en-IN')}` 
                        : <span className="text-[#c2410c] font-bold">Pending</span>}
                    </span>
                  </div>

                  <div className={`py-2 px-2 rounded-2xl border ${
                    variance === null 
                      ? 'bg-slate-50 border-slate-200 text-slate-500' 
                      : isSavings 
                      ? 'pastel-mint' 
                      : 'pastel-peach'
                  }`}>
                    <span className="text-[10px] block font-bold uppercase">Variance</span>
                    <span className="text-xs sm:text-sm font-black block mt-0.5">
                      {variance === null 
                        ? '—' 
                        : isSavings 
                        ? `-₹${Math.abs(variance).toLocaleString('en-IN')}` 
                        : `+₹${variance.toLocaleString('en-IN')}`}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}

          {displayedBookings.length === 0 && (
            <div className="p-8 rounded-3xl glass-card text-center space-y-2">
              <p className="text-sm font-black text-slate-900">No booked items in this category yet</p>
              <p className="text-xs text-slate-500">
                Switch back to All Plan to see planned items or mark bookings as Confirmed / Reserved.
              </p>
            </div>
          )}
        </div>

        {/* Progressive Disclosure: Show All Toggle */}
        {filteredBookings.length > 4 && (
          <div className="text-center pt-1">
            <button
              onClick={() => setShowAllItems(!showAllItems)}
              className="px-6 py-3 rounded-full glass-pill text-slate-800 font-black text-xs transition active:scale-95"
            >
              {showAllItems ? 'Show Top 4 Items' : `View All ${filteredBookings.length} Items`}
            </button>
          </div>
        )}
      </div>

      {/* Edit Booking Item Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-5 animate-in fade-in">
          <div className="glass-card-elevated rounded-[2.2rem] w-full max-w-md max-h-[90vh] overflow-y-auto p-6 sm:p-7 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-black text-slate-900">Update Booking & Price</h3>
              <button
                onClick={() => setEditingItem(null)}
                className="p-2 rounded-full text-slate-500 hover:text-slate-900 bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="text-slate-700 block mb-1.5 font-bold">
                  {editingItem.category === 'stay' ? 'Hotel / Property Name' : 'Item Title'}
                </label>
                <input
                  type="text"
                  value={formData.title || ''}
                  onChange={e => setFormData({ ...formData, title: e.target.value })}
                  className="w-full glass-input rounded-2xl px-4 py-3 font-semibold"
                />
              </div>

              <div>
                <label className="text-slate-700 block mb-1.5 font-bold">
                  {editingItem.category === 'stay' ? 'Hotel Location / Street Address (Updates Map Pins)' : 'Location'}
                </label>
                <input
                  type="text"
                  value={formData.location || (editingItem.location || '')}
                  onChange={e => setFormData({ ...formData, location: e.target.value })}
                  placeholder="e.g. 14 Rue de la Paix, Paris"
                  className="w-full glass-input rounded-2xl px-4 py-3 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-700 block mb-1.5 font-bold">Status</label>
                  <select
                    value={formData.bookingStatus || 'not_booked'}
                    onChange={e => setFormData({ ...formData, bookingStatus: e.target.value as any })}
                    className="w-full glass-input rounded-2xl px-3 py-3 font-semibold"
                  >
                    <option value="not_booked">Not Booked</option>
                    <option value="reserved">Reserved (Pay Later)</option>
                    <option value="confirmed">Confirmed / Paid</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-700 block mb-1.5 font-bold">Amount (INR)</label>
                  <input
                    type="number"
                    value={formData.bookedCostINR ?? ''}
                    placeholder="e.g. 75000"
                    onChange={e => {
                      const val = e.target.value === '' ? null : Number(e.target.value);
                      const curr = (formData.bookedCurrency as 'INR' | 'EUR' | 'CHF') || 'INR';
                      const rate =
                        curr === 'EUR'
                          ? exchangeRates.EUR || 106.25
                          : curr === 'CHF'
                          ? exchangeRates.CHF || 110.5
                          : 1;
                      setFormData({
                        ...formData,
                        bookedCostINR: val,
                        bookedCostOriginal:
                          val === null
                            ? null
                            : curr === 'INR'
                            ? val
                            : Number((val / rate).toFixed(2)),
                      });
                    }}
                    className="w-full glass-input rounded-2xl px-4 py-3 font-black"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3 rounded-2xl glass-subcard">
                <div>
                  <label className="text-slate-600 block mb-1 font-bold text-[11px]">Currency</label>
                  <select
                    value={formData.bookedCurrency || 'INR'}
                    onChange={e => {
                      const curr = e.target.value as 'INR' | 'EUR' | 'CHF';
                      const rate =
                        curr === 'EUR'
                          ? exchangeRates.EUR || 106.25
                          : curr === 'CHF'
                          ? exchangeRates.CHF || 110.5
                          : 1;
                      const currentINR = formData.bookedCostINR ?? null;
                      const nextOrig =
                        currentINR === null
                          ? null
                          : curr === 'INR'
                          ? currentINR
                          : Number((currentINR / rate).toFixed(2));
                      setFormData({
                        ...formData,
                        bookedCurrency: curr,
                        bookedCostOriginal: nextOrig,
                      });
                    }}
                    className="w-full glass-input rounded-xl px-3 py-2 font-semibold text-xs"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="CHF">CHF (Fr.)</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-600 block mb-1 font-bold text-[11px]">
                    Original ({formData.bookedCurrency || 'INR'})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.bookedCostOriginal ?? ''}
                    placeholder="Optional"
                    onChange={e => {
                      const orig = e.target.value === '' ? null : Number(e.target.value);
                      const curr = (formData.bookedCurrency as 'INR' | 'EUR' | 'CHF') || 'INR';
                      const rate =
                        curr === 'EUR'
                          ? exchangeRates.EUR || 106.25
                          : curr === 'CHF'
                          ? exchangeRates.CHF || 110.5
                          : 1;
                      setFormData({
                        ...formData,
                        bookedCostOriginal: orig,
                        bookedCostINR:
                          orig === null
                            ? null
                            : curr === 'INR'
                            ? orig
                            : Math.round(orig * rate),
                      });
                    }}
                    className="w-full glass-input rounded-xl px-3 py-2 font-bold text-xs"
                  />
                </div>
              </div>

              {/* Cancellation Policy Toggle */}
              {((formData.bookingStatus || editingItem.bookingStatus) === 'not_booked') ? (
                <div className="p-3.5 rounded-2xl pastel-butter border space-y-1">
                  <div className="flex items-center space-x-1.5 font-bold text-xs">
                    <Clock className="w-4 h-4 text-[#fa7a35]" />
                    <span>Status: Pending Booking (To Book)</span>
                  </div>
                  <p className="text-[11px] opacity-85">
                    Refundability & cancellation terms do not apply until this item is reserved or confirmed.
                  </p>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl glass-subcard space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-slate-900 font-bold text-xs">Cancellation Policy</label>
                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                      (formData.isRefundable ?? editingItem.isRefundable ?? false)
                        ? 'pastel-mint' 
                        : 'pastel-peach'
                    }`}>
                      {(formData.isRefundable ?? editingItem.isRefundable ?? false) ? 'Free Cancellation' : 'Non-Refundable (Default)'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-slate-200/80">
                    <button
                      type="button"
                      onClick={() => {
                        setFormData({ 
                          ...formData, 
                          isRefundable: false,
                          refundPolicy: 'Non-refundable booking',
                          cancellationDeadline: undefined
                        });
                      }}
                      className={`py-2 px-2.5 rounded-full font-black text-xs transition flex items-center justify-center space-x-1 ${
                        !(formData.isRefundable ?? editingItem.isRefundable ?? false)
                          ? 'bg-white text-rose-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>🔒 Non-Refund (Default)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setFormData({ 
                          ...formData, 
                          isRefundable: true,
                          cancellationDeadline: formData.cancellationDeadline || (editingItem.date ? `${editingItem.date}T23:59` : '2027-02-03T23:59'),
                          refundPolicy: formData.refundPolicy || 'Free cancellation until specified date'
                        });
                      }}
                      className={`py-2 px-2.5 rounded-full font-black text-xs transition flex items-center justify-center space-x-1 ${
                        (formData.isRefundable ?? editingItem.isRefundable ?? false)
                          ? 'bg-white text-emerald-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Free Cancel</span>
                    </button>
                  </div>

                  {(formData.isRefundable ?? editingItem.isRefundable ?? false) ? (
                    <div className="space-y-2 pt-1">
                      <div>
                        <label className="text-slate-700 block mb-1 font-bold text-[11px] flex items-center space-x-1">
                          <Calendar className="w-3.5 h-3.5 text-[#fa7a35]" />
                          <span>Cutoff Date & Time:</span>
                        </label>
                        <input
                          type="datetime-local"
                          value={formData.cancellationDeadline ? formData.cancellationDeadline.slice(0, 16) : ''}
                          onChange={e => setFormData({ ...formData, cancellationDeadline: e.target.value })}
                          className="w-full glass-input rounded-xl px-3 py-2 font-bold text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-slate-700 block mb-1 font-bold text-[11px]">
                          Policy Terms / Notes:
                        </label>
                        <input
                          type="text"
                          value={formData.refundPolicy || ''}
                          onChange={e => setFormData({ ...formData, refundPolicy: e.target.value })}
                          placeholder="e.g. Free cancellation until 3 days before"
                          className="w-full glass-input rounded-xl px-3 py-1.5 font-medium text-xs"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-xl pastel-peach border text-[11px] font-semibold flex items-center space-x-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                      <span>Non-refundable (Default): 100% cancellation fee on cancellation.</span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center space-x-3 pt-3">
                <button
                  onClick={handleSaveEdit}
                  className="flex-1 py-3.5 rounded-full glass-pill-active font-black text-xs active:scale-95 transition"
                >
                  Save Changes
                </button>
                <button
                  onClick={() => setEditingItem(null)}
                  className="px-5 py-3.5 rounded-full glass-pill text-slate-700 font-bold text-xs"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Custom Item Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-5 animate-in fade-in">
          <div className="glass-card-elevated rounded-[2.2rem] w-full max-w-md max-h-[90vh] overflow-y-auto p-6 sm:p-7 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-black text-slate-900">Add Trip Expense Item</h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-2 rounded-full text-slate-500 hover:text-slate-900 bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="text-slate-700 block mb-1.5 font-bold">Title</label>
                <input
                  type="text"
                  placeholder="e.g. Helsinki Museum Pass"
                  value={formData.title || ''}
                  onChange={e => setFormData({ ...formData, title: e.target.value })}
                  className="w-full glass-input rounded-2xl px-4 py-3 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-700 block mb-1.5 font-bold">Date</label>
                  <input
                    type="date"
                    value={formData.date || '2027-02-15'}
                    onChange={e => setFormData({ ...formData, date: e.target.value })}
                    className="w-full glass-input rounded-2xl px-3 py-3 font-medium"
                  />
                </div>
                <div>
                  <label className="text-slate-700 block mb-1.5 font-bold">Planned INR</label>
                  <input
                    type="number"
                    placeholder="e.g. 5000"
                    value={formData.plannedCostINR || ''}
                    onChange={e => setFormData({ ...formData, plannedCostINR: Number(e.target.value) })}
                    className="w-full glass-input rounded-2xl px-4 py-3 font-bold"
                  />
                </div>
              </div>

              <div className="flex items-center space-x-3 pt-3">
                <button
                  onClick={handleCreateNewBooking}
                  className="flex-1 py-3.5 rounded-full glass-pill-active font-black text-xs active:scale-95 transition"
                >
                  Add to Budget
                </button>
                <button
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-5 py-3.5 rounded-full glass-pill text-slate-700 font-bold text-xs"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Select Combine & Split Stays Modal */}
      <ManageStaysModal
        isOpen={isManageStaysOpen}
        onClose={() => setIsManageStaysOpen(false)}
      />
    </div>
  );
};
