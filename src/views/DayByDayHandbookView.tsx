import React, { useState, useEffect } from 'react';
import { 
  Sun, 
  MapPin, 
  Ticket, 
  ChevronRight, 
  ThermometerSnowflake, 
  Shirt, 
  Clock, 
  Plane, 
  Bed, 
  Calendar,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
  RotateCcw,
  Check,
  X,
  Sparkles,
  FileText,
  ArrowLeftRight,
  Navigation,
  Wallet,
  Coins,
  RefreshCw,
  Utensils,
  ShoppingBag,
  Train,
  Flag,
  Compass
} from 'lucide-react';
import { useTrip } from '../context/TripContext';
import { DayItinerary, DayItineraryItem, PocketExpense, PocketExpenseCategory } from '../types';
import { DayMapComponent } from '../components/DayMapComponent';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { PastelHeroBanner, HeroSceneType } from '../components/PastelHeroBanner';
import { fetchLiveWeather, LiveWeatherReport } from '../services/weatherService';

type TimelineStopCategory = 'activity' | 'travel' | 'food' | 'stay';

function classifyTimelineStop(item: DayItineraryItem, index: number, total: number): {
  category: TimelineStopCategory;
  timeLabel: string;
  badgeLabel: string;
  isTrain: boolean;
  isFlight: boolean;
} {
  const txt = item.text.toLowerCase();
  const isFlight = /\b(flight|fly|cdg|hyd|hel|zrh|rvn|finnair|etihad|lufthansa|airport|touchdown)\b/i.test(txt);
  const isTrain = /\b(train|tgv|rer|s-bahn|zentralbahn|express|vr|rail|roissybus|transfer|coach|bus)\b/i.test(txt);

  let category: TimelineStopCategory = item.category || 'activity';
  if (!item.category) {
    if (/\b(croissant|boulangerie|breakfast|lunch|dinner|gourmet|berry juice|gingerbread|chocolate.*tasting|tasting|dining|cafe|café|coffee|restaurant)\b/i.test(txt)) {
      category = 'food';
    } else if (isFlight || isTrain || /\b(station|arrival at|luggage at)\b/i.test(txt)) {
      category = 'travel';
    } else if (/\b(check-in|check in|hotel|check-out|check out|city center apartment)\b/i.test(txt) && !/\bigloo\b/i.test(txt)) {
      category = 'stay';
    } else {
      category = 'activity';
    }
  }

  let timeLabel = (item.time || '').trim();
  if (!timeLabel) {
    const timeMatch = item.text.match(/\b(\d{1,2}:\d{2}\s*(?:AM|PM)?)\b/i);
    if (timeMatch) {
      timeLabel = timeMatch[1].toUpperCase();
    } else if (/^early morning/i.test(txt)) {
      timeLabel = 'Early AM';
    } else if (/^morning/i.test(txt)) {
      timeLabel = 'Morning';
    } else if (/^afternoon/i.test(txt)) {
      timeLabel = 'Afternoon';
    } else if (/^evening|sunset|night/i.test(txt)) {
      timeLabel = 'Evening';
    } else if (index === 0) {
      timeLabel = 'Morning';
    } else if (index >= total - 1) {
      timeLabel = 'Evening';
    } else {
      timeLabel = index === 1 ? 'Midday' : 'Afternoon';
    }
  }

  const badgeLabel =
    category === 'travel'
      ? isFlight
        ? 'Flight'
        : isTrain
        ? 'Transit'
        : 'Transfer'
      : category === 'food'
      ? 'Food & Café'
      : category === 'stay'
      ? 'Stay'
      : 'Experience';

  return { category, timeLabel, badgeLabel, isTrain, isFlight };
}

interface DayByDayHandbookViewProps {
  onOpenPass: (passId: string) => void;
}

export const DayByDayHandbookView: React.FC<DayByDayHandbookViewProps> = ({ onOpenPass }) => {
  const { 
    itineraries, 
    updateItinerary, 
    toggleItineraryItemCompleted, 
    resetDayItinerary, 
    swapDays,
    moveDay,
    bookings, 
    passes,
    pocketExpenses,
    addPocketExpense,
    deletePocketExpense,
    exchangeRates
  } = useTrip();

  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(1);
  const [isEditingDay, setIsEditingDay] = useState<boolean>(false);
  const [isSwapModalOpen, setIsSwapModalOpen] = useState<boolean>(false);

  // Edit form states
  const [editTitle, setEditTitle] = useState<string>('');
  const [editLocation, setEditLocation] = useState<string>('');
  const [editDaylight, setEditDaylight] = useState<string>('');
  const [editWeather, setEditWeather] = useState<string>('');
  const [editClothing, setEditClothing] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');
  const [editTimelineItems, setEditTimelineItems] = useState<DayItineraryItem[]>([]);

  // Swap / Move Day states
  const [swapTargetDayNumber, setSwapTargetDayNumber] = useState<number>(2);
  const [swapMode, setSwapMode] = useState<'swap' | 'move'>('swap');
  const [syncBookingsWithSwap, setSyncBookingsWithSwap] = useState<boolean>(true);
  const [swapNotice, setSwapNotice] = useState<string | null>(null);

  // Live Weather states
  const [liveWeather, setLiveWeather] = useState<LiveWeatherReport | null>(null);
  const [isFetchingWeather, setIsFetchingWeather] = useState<boolean>(false);

  // Pocket Expense & Vouchers modal states
  const [isPocketModalOpen, setIsPocketModalOpen] = useState<boolean>(false);
  const [isVouchersModalOpen, setIsVouchersModalOpen] = useState<boolean>(false);
  const [pocketDesc, setPocketDesc] = useState<string>('');
  const [pocketAmount, setPocketAmount] = useState<string>('');
  const [pocketCurrency, setPocketCurrency] = useState<'EUR' | 'CHF' | 'INR'>('EUR');
  const [pocketCategory, setPocketCategory] = useState<PocketExpenseCategory>('food');
  const [pocketPaymentMode, setPocketPaymentMode] = useState<'cash' | 'forex_card' | 'credit_card'>('forex_card');

  const activeDay = itineraries.find(d => d.dayNumber === selectedDayNumber) || itineraries[0];
  const targetDay = itineraries.find(d => d.dayNumber === swapTargetDayNumber) || itineraries.find(d => d.dayNumber !== activeDay.dayNumber) || itineraries[0];

  // Fetch live weather when active day destination changes
  useEffect(() => {
    let isMounted = true;
    const fetchWeather = async () => {
      setIsFetchingWeather(true);
      try {
        const report = await fetchLiveWeather(activeDay.location);
        if (isMounted) {
          setLiveWeather(report);
        }
      } catch (err) {
        console.warn('Weather fetch error:', err);
      } finally {
        if (isMounted) {
          setIsFetchingWeather(false);
        }
      }
    };
    fetchWeather();
    return () => {
      isMounted = false;
    };
  }, [activeDay.location]);

  // Active day's timeline items with backward-compatibility fallback
  const timelineItems: DayItineraryItem[] = activeDay.timelineItems && activeDay.timelineItems.length > 0
    ? activeDay.timelineItems
    : activeDay.highlights.map((h, i) => ({
        id: `item-${activeDay.dayNumber}-${i}`,
        text: h,
        completed: false,
      }));

  // Linked bookings for this day (by day number, explicit itemIds link, or merged multi-night stay)
  const dayBookings = bookings.filter(b => 
    b.dayNumber === activeDay.dayNumber || 
    (activeDay.itemIds && activeDay.itemIds.includes(b.id)) ||
    (b.mergedDayNumbers && b.mergedDayNumbers.includes(activeDay.dayNumber))
  );

  // Linked passes
  const dayPasses = passes.filter(p => {
    return dayBookings.some(b => b.passId === p.id) || (activeDay.dayNumber === 11 && p.id === 'pass-flight-hyd-cdg');
  });

  // Filter pocket expenses for active day
  const todayPocketExpenses = pocketExpenses.filter(e => 
    e.dayNumber === activeDay.dayNumber || e.date === activeDay.date
  );

  const todayPocketTotalINR = todayPocketExpenses.reduce((sum, e) => sum + (e.amountINR || 0), 0);

  // Open the Editor for the current active day
  const handleOpenEditModal = () => {
    setEditTitle(activeDay.title);
    setEditLocation(activeDay.location);
    setEditDaylight(activeDay.daylightHours);
    setEditWeather(activeDay.weatherTip);
    setEditClothing(activeDay.clothingTip);
    setEditNotes(activeDay.notes || '');
    setEditTimelineItems(timelineItems.map(item => ({ ...item })));
    setIsEditingDay(true);
  };

  // Open the Swap / Move modal
  const handleOpenSwapModal = () => {
    const candidateTarget = selectedDayNumber === itineraries.length 
      ? selectedDayNumber - 1 
      : selectedDayNumber + 1;
    setSwapTargetDayNumber(candidateTarget > 0 ? candidateTarget : 1);
    setSwapMode('swap');
    setSyncBookingsWithSwap(true);
    setSwapNotice(null);
    setIsSwapModalOpen(true);
  };

  // Execute Swap or Move
  const handleExecuteSwapOrMove = () => {
    if (swapMode === 'swap') {
      swapDays(activeDay.dayNumber, swapTargetDayNumber, syncBookingsWithSwap);
      setSwapNotice(`Day ${activeDay.dayNumber} and Day ${swapTargetDayNumber} swapped successfully!`);
    } else {
      moveDay(activeDay.dayNumber, swapTargetDayNumber, syncBookingsWithSwap);
      setSwapNotice(`Day ${activeDay.dayNumber} moved to Day ${swapTargetDayNumber} position!`);
    }

    const nextSelected = swapTargetDayNumber;
    setTimeout(() => {
      setSelectedDayNumber(nextSelected);
      setSwapNotice(null);
      setIsSwapModalOpen(false);
    }, 700);
  };

  // Quick 1-tap swap with adjacent day
  const handleQuickSwap = (adjacentDayNum: number) => {
    if (adjacentDayNum < 1 || adjacentDayNum > itineraries.length) return;
    swapDays(activeDay.dayNumber, adjacentDayNum, true);
    setSelectedDayNumber(adjacentDayNum);
  };

  // Save changes back to TripContext
  const handleSaveDayEdit = () => {
    const updated: DayItinerary = {
      ...activeDay,
      title: editTitle.trim() || activeDay.title,
      location: editLocation.trim() || activeDay.location,
      daylightHours: editDaylight.trim() || activeDay.daylightHours,
      weatherTip: editWeather.trim() || activeDay.weatherTip,
      clothingTip: editClothing.trim() || activeDay.clothingTip,
      notes: editNotes.trim() || undefined,
      timelineItems: editTimelineItems,
      highlights: editTimelineItems.map(item => item.text),
    };

    updateItinerary(updated);
    setIsEditingDay(false);
  };

  // Add a new activity stop
  const handleAddTimelineItem = () => {
    const newItem: DayItineraryItem = {
      id: `item-${activeDay.dayNumber}-${Date.now()}`,
      text: '',
      time: '',
      completed: false,
    };
    setEditTimelineItems([...editTimelineItems, newItem]);
  };

  // Remove an activity stop
  const handleRemoveTimelineItem = (index: number) => {
    setEditTimelineItems(editTimelineItems.filter((_, idx) => idx !== index));
  };

  // Update a single stop's field
  const handleUpdateItemField = (index: number, field: 'text' | 'time' | 'category', value: string) => {
    setEditTimelineItems(editTimelineItems.map((item, idx) => {
      if (idx === index) {
        if (field === 'category') {
          return {
            ...item,
            category: value === 'auto' ? undefined : (value as TimelineStopCategory),
          };
        }
        return { ...item, [field]: value };
      }
      return item;
    }));
  };

  // Reset to default baseline itinerary
  const handleResetToDefault = () => {
    if (confirm(`Reset Day ${activeDay.dayNumber} back to the original default itinerary?`)) {
      resetDayItinerary(activeDay.dayNumber);
      setIsEditingDay(false);
    }
  };

  // Open pocket expense modal with contextual currency
  const handleOpenPocketModal = () => {
    const loc = activeDay.location.toLowerCase();
    if (loc.includes('zurich') || loc.includes('lucerne') || loc.includes('switzerland') || loc.includes('titlis') || loc.includes('engelberg')) {
      setPocketCurrency('CHF');
    } else if (loc.includes('india') || loc.includes('hyderabad')) {
      setPocketCurrency('INR');
    } else {
      setPocketCurrency('EUR');
    }
    setPocketDesc('');
    setPocketAmount('');
    setPocketCategory('food');
    setPocketPaymentMode('forex_card');
    setIsPocketModalOpen(true);
  };

  // Add new pocket expense
  const handleAddPocketExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amtNum = parseFloat(pocketAmount);
    if (!pocketDesc.trim() || isNaN(amtNum) || amtNum <= 0) return;

    let inrVal = amtNum;
    if (pocketCurrency === 'EUR') {
      inrVal = Math.round(amtNum * (exchangeRates.EUR || 106.25));
    } else if (pocketCurrency === 'CHF') {
      inrVal = Math.round(amtNum * (exchangeRates.CHF || 110.50));
    }

    const newExpense: PocketExpense = {
      id: `pocket-${Date.now()}`,
      dayNumber: activeDay.dayNumber,
      date: activeDay.date,
      description: pocketDesc.trim(),
      amount: amtNum,
      currency: pocketCurrency,
      amountINR: inrVal,
      category: pocketCategory,
      paymentMode: pocketPaymentMode,
      createdAt: new Date().toISOString(),
    };

    addPocketExpense(newExpense);
    setIsPocketModalOpen(false);
  };

  // Manual refresh of live weather
  const handleRefreshWeather = async () => {
    setIsFetchingWeather(true);
    try {
      const report = await fetchLiveWeather(activeDay.location);
      setLiveWeather(report);
    } finally {
      setIsFetchingWeather(false);
    }
  };

  const dayRegionText = `${activeDay.location} ${activeDay.title}`.toLowerCase();
  const isFinlandDay =
    dayRegionText.includes('lapland') ||
    dayRegionText.includes('rovaniemi') ||
    dayRegionText.includes('helsinki') ||
    dayRegionText.includes('apukka') ||
    dayRegionText.includes('olkkaj') ||
    dayRegionText.includes('bothnian') ||
    dayRegionText.includes('kemi') ||
    dayRegionText.includes('finland') ||
    dayRegionText.includes('arctic');
  const isSwitzerlandDay =
    !isFinlandDay &&
    (dayRegionText.includes('switzerland') ||
      dayRegionText.includes('zurich') ||
      dayRegionText.includes('lucerne') ||
      dayRegionText.includes('titlis') ||
      dayRegionText.includes('engelberg'));

  const heroScene: HeroSceneType = isFinlandDay
    ? 'lapland'
    : isSwitzerlandDay
    ? 'alps'
    : 'paris';

  const heroImageSrc = isFinlandDay
    ? '/finland-hero.jpg'
    : isSwitzerlandDay
    ? '/switzerland-hero.webp'
    : '/paris-hero.jpg';

  return (
    <div className="pb-32 px-5 sm:px-6 max-w-xl mx-auto">
      {/* Scroll-to-Vanish Destination Scenic Header */}
      <PastelHeroBanner
        scene={heroScene}
        imageSrc={heroImageSrc}
        lipClassName="bg-[#EEF8FF]"
        badgeText={`Day ${activeDay.dayNumber} of ${itineraries.length} • ${activeDay.dayName}`}
      />

      <div className="space-y-5 relative -mt-2">
        {/* Destination Headline & Quick Actions */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-500">
              <MapPin className="w-3.5 h-3.5 text-[#fa7a35] shrink-0" />
              <span className="truncate">{activeDay.location}</span>
              <span>•</span>
              <span className="shrink-0">{new Date(activeDay.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1 tracking-tight leading-snug">
              {activeDay.title}
            </h1>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0 pt-1">
            <button
              type="button"
              onClick={handleOpenSwapModal}
              className="px-2.5 py-1.5 rounded-full glass-pill text-slate-800 text-xs font-black flex items-center space-x-1 transition active:scale-95"
              title="Swap or Move this day to another date"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#fa7a35]" />
              <span>Move</span>
            </button>
            <button
              type="button"
              onClick={handleOpenEditModal}
              className="px-3 py-1.5 rounded-full glass-pill-active text-xs font-black flex items-center space-x-1 transition active:scale-95"
              title="Edit Day Title, Activities & Weather"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          </div>
        </div>

        {/* Horizontal Day Selector Ribbon */}
        <div className="space-y-2">
          <div className="flex space-x-2 overflow-x-auto pb-1 scrollbar-none">
            {itineraries.map(day => {
              const isSelected = day.dayNumber === selectedDayNumber;
              const dateObj = new Date(day.date);
              const dateDisplay = dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

              return (
                <button
                  key={day.dayNumber}
                  onClick={() => setSelectedDayNumber(day.dayNumber)}
                  className={`flex flex-col items-center justify-center min-w-[74px] py-2.5 px-2 rounded-2xl transition-all duration-200 active:scale-95 ${
                    isSelected
                      ? 'glass-pill-active font-black'
                      : 'glass-pill text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <span className="text-[10px] uppercase tracking-wider opacity-85 leading-none font-bold">
                    Day {day.dayNumber}
                  </span>
                  <span className="text-xs font-black mt-1 leading-none">
                    {dateDisplay}
                  </span>
                  <span className="text-[9px] opacity-80 mt-1 truncate max-w-[64px] font-bold">
                    {day.location.split(',')[0].replace(' → ', '→')}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between px-1 text-xs">
            <button
              type="button"
              disabled={activeDay.dayNumber <= 1}
              onClick={() => handleQuickSwap(activeDay.dayNumber - 1)}
              className={`px-2.5 py-1 rounded-full font-bold text-[11px] flex items-center space-x-1 transition active:scale-95 ${
                activeDay.dayNumber > 1
                  ? 'glass-pill text-slate-700'
                  : 'opacity-30 cursor-not-allowed text-slate-400'
              }`}
            >
              <span>← Swap Day {activeDay.dayNumber - 1}</span>
            </button>

            <button
              type="button"
              onClick={handleOpenSwapModal}
              className="text-slate-700 hover:text-slate-900 font-black text-[11px] flex items-center space-x-1 py-1 px-2.5 rounded-full glass-pill transition active:scale-95"
            >
              <ArrowLeftRight className="w-3 h-3 text-[#fa7a35]" />
              <span>Switch / Move</span>
            </button>

            <button
              type="button"
              disabled={activeDay.dayNumber >= itineraries.length}
              onClick={() => handleQuickSwap(activeDay.dayNumber + 1)}
              className={`px-2.5 py-1 rounded-full font-bold text-[11px] flex items-center space-x-1 transition active:scale-95 ${
                activeDay.dayNumber < itineraries.length
                  ? 'glass-pill text-slate-700'
                  : 'opacity-30 cursor-not-allowed text-slate-400'
              }`}
            >
              <span>Swap Day {activeDay.dayNumber + 1} →</span>
            </button>
          </div>
        </div>

        {/* Compact Weather Widget ONLY (just temp, conditions & forecast at a glance) */}
        <div className="p-3.5 sm:p-4 rounded-3xl glass-card border border-slate-200/80 flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl pastel-sky border flex items-center justify-center shrink-0">
              <ThermometerSnowflake className="w-5 h-5 text-sky-700" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5 text-[10px] font-black uppercase tracking-wider text-sky-800">
                <span>{liveWeather ? liveWeather.city : activeDay.location.split(',')[0]} Weather</span>
                {liveWeather?.sunrise && liveWeather?.sunset && (
                  <span className="text-slate-400 font-bold">• 🌅 {liveWeather.sunrise} / 🌇 {liveWeather.sunset}</span>
                )}
              </div>
              {liveWeather ? (
                <p className="text-xs font-extrabold text-slate-800 truncate mt-0.5">
                  {liveWeather.conditionText} • H: {liveWeather.maxTemp}° L: {liveWeather.minTemp}° •{' '}
                  {liveWeather.snowfallSumCm > 0
                    ? `${liveWeather.snowfallSumCm}cm snow`
                    : `${liveWeather.precipitationProbability}% rain`}
                </p>
              ) : isFetchingWeather ? (
                <p className="text-xs font-bold text-sky-700 animate-pulse mt-0.5">Loading forecast...</p>
              ) : (
                <p className="text-xs font-bold text-slate-600 truncate mt-0.5">{activeDay.weatherTip}</p>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            {liveWeather && (
              <div className="text-right">
                <span className="text-lg font-black text-slate-900 leading-none block">
                  {liveWeather.currentTemp}°C
                </span>
                <span className="text-[10px] font-bold text-slate-500 block mt-0.5">
                  Feels {liveWeather.apparentTemp}°
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={handleRefreshWeather}
              disabled={isFetchingWeather}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 flex items-center justify-center transition active:scale-95"
              title="Refresh Live Weather"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#fa7a35] ${isFetchingWeather ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* MAIN ATTRACTION: Styled Day-Wise Itinerary Timeline */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between px-1">
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center space-x-2">
                <Compass className="w-4 h-4 text-[#fa7a35]" />
                <span>Day {activeDay.dayNumber} Itinerary</span>
              </h2>
              <p className="text-[11px] font-semibold text-slate-500">
                {timelineItems.filter(i => i.completed).length} of {timelineItems.length} stops completed • Tap a card to check off
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenEditModal}
              className="px-3 py-1.5 rounded-full glass-pill text-[#fa7a35] hover:bg-orange-50 font-black text-xs flex items-center space-x-1 transition active:scale-95"
            >
              <Edit3 className="w-3 h-3" />
              <span>Customize</span>
            </button>
          </div>

          <div className="relative pl-8 space-y-4 before:absolute before:left-[11px] before:top-4 before:bottom-6 before:w-0.5 before:bg-slate-200">
            {timelineItems.map((item, index) => {
              const isDone = Boolean(item.completed);
              const meta = classifyTimelineStop(item, index, timelineItems.length);

              const StopIcon =
                meta.category === 'travel'
                  ? meta.isFlight
                    ? Plane
                    : meta.isTrain
                    ? Train
                    : Navigation
                  : meta.category === 'food'
                  ? Utensils
                  : meta.category === 'stay'
                  ? Bed
                  : Sparkles;

              return (
                <div
                  key={item.id || index}
                  className="relative group cursor-pointer select-none"
                  onClick={() => toggleItineraryItemCompleted(activeDay.dayNumber, item.id || index)}
                >
                  {/* Timeline Rail Node */}
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      toggleItineraryItemCompleted(activeDay.dayNumber, item.id || index);
                    }}
                    className="absolute -left-8 top-1 transition active:scale-90 z-10"
                    title={isDone ? 'Mark as incomplete' : 'Mark as completed'}
                  >
                    {isDone ? (
                      <div className="w-6 h-6 rounded-full bg-[#fa7a35] text-white flex items-center justify-center shadow-xs ring-4 ring-[#EEF8FF]">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </div>
                    ) : meta.category === 'activity' ? (
                      <div className="w-6 h-6 rounded-full bg-white border-2 border-[#fa7a35] flex items-center justify-center ring-4 ring-[#EEF8FF]">
                        <div className="w-2 h-2 rounded-full bg-[#fa7a35]" />
                      </div>
                    ) : meta.category === 'travel' ? (
                      <div className="w-6 h-6 rounded-full bg-[#e3f4fc] border-2 border-sky-400 flex items-center justify-center ring-4 ring-[#EEF8FF]">
                        <div className="w-2 h-2 rounded-full bg-sky-600" />
                      </div>
                    ) : meta.category === 'food' ? (
                      <div className="w-6 h-6 rounded-full bg-[#fdf2d0] border-2 border-amber-400 flex items-center justify-center ring-4 ring-[#EEF8FF]">
                        <div className="w-2 h-2 rounded-full bg-amber-600" />
                      </div>
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-[#ffe8e2] border-2 border-rose-400 flex items-center justify-center ring-4 ring-[#EEF8FF]">
                        <div className="w-2 h-2 rounded-full bg-rose-500" />
                      </div>
                    )}
                  </button>

                  {/* Timestamp Header Row Above Card */}
                  <div className="flex items-center justify-between mb-1.5 pr-1">
                    <span className={`text-[11px] font-black tracking-wide uppercase ${
                      meta.category === 'activity'
                        ? 'text-[#fa7a35]'
                        : meta.category === 'travel'
                        ? 'text-sky-700'
                        : meta.category === 'food'
                        ? 'text-amber-700'
                        : 'text-rose-700'
                    }`}>
                      {meta.timeLabel}
                    </span>
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                      Stop {index + 1}
                    </span>
                  </div>

                  {/* Distinct Styled Cards by Stop Category */}
                  {meta.category === 'activity' ? (
                    <div
                      className={`rounded-3xl overflow-hidden border transition-all shadow-xs active:scale-[0.99] ${
                        isDone
                          ? 'bg-slate-50 border-slate-200 opacity-70'
                          : 'bg-white border-emerald-200/80 hover:shadow-md'
                      }`}
                    >
                      {/* Featured Scenic Accent Banner */}
                      <div
                        className={`px-4 py-2.5 flex items-center justify-between border-b ${
                          isFinlandDay
                            ? 'bg-gradient-to-r from-[#13294B] via-[#1b3a63] to-[#1e4d4f] text-white border-slate-700'
                            : isSwitzerlandDay
                            ? 'bg-gradient-to-r from-[#e3f4fc] via-[#eef9ff] to-[#e3f5ce] text-slate-900 border-sky-200/70'
                            : 'bg-gradient-to-r from-[#fdf2d0] via-[#ffe8e2] to-[#e3f5ce] text-slate-900 border-amber-200/60'
                        }`}
                      >
                        <div className="flex items-center space-x-2">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center ${
                            isFinlandDay ? 'bg-white/15 text-emerald-300' : 'bg-white text-[#fa7a35] shadow-2xs'
                          }`}>
                            <StopIcon className="w-3.5 h-3.5" />
                          </div>
                          <span className={`text-[10px] font-black uppercase tracking-widest ${
                            isFinlandDay ? 'text-emerald-200' : 'text-slate-700'
                          }`}>
                            Featured {meta.badgeLabel}
                          </span>
                        </div>
                        <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                          isDone
                            ? 'bg-emerald-500 text-white'
                            : isFinlandDay
                            ? 'bg-white/15 text-white'
                            : 'bg-white/90 text-slate-800 border border-slate-200/70'
                        }`}>
                          {isDone ? 'Done ✓' : 'Activity'}
                        </span>
                      </div>

                      <div className="p-4 sm:p-5">
                        <p className={`text-[15px] sm:text-base font-black leading-snug ${
                          isDone ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}>
                          {item.text}
                        </p>
                      </div>
                    </div>
                  ) : meta.category === 'travel' ? (
                    <div
                      className={`p-4 sm:p-4.5 rounded-3xl border transition-all active:scale-[0.99] flex items-center space-x-3.5 ${
                        isDone
                          ? 'bg-slate-50 border-slate-200 opacity-70'
                          : 'pastel-sky border-sky-200 hover:shadow-sm'
                      }`}
                    >
                      <div className="w-11 h-11 rounded-2xl bg-white border border-sky-200 text-sky-700 flex items-center justify-center shrink-0 shadow-2xs">
                        <StopIcon className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/90 text-sky-900 inline-block mb-1">
                          {meta.badgeLabel}
                        </span>
                        <p className={`text-sm font-black leading-snug ${
                          isDone ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}>
                          {item.text}
                        </p>
                      </div>
                    </div>
                  ) : meta.category === 'food' ? (
                    <div
                      className={`p-4 sm:p-4.5 rounded-3xl border transition-all active:scale-[0.99] flex items-center space-x-3.5 ${
                        isDone
                          ? 'bg-slate-50 border-slate-200 opacity-70'
                          : 'pastel-butter border-amber-200 hover:shadow-sm'
                      }`}
                    >
                      <div className="w-11 h-11 rounded-2xl bg-white border border-amber-200 text-amber-700 flex items-center justify-center shrink-0 shadow-2xs">
                        <Utensils className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/90 text-amber-900 inline-block mb-1">
                          {meta.badgeLabel}
                        </span>
                        <p className={`text-sm font-black leading-snug ${
                          isDone ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}>
                          {item.text}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`p-4 sm:p-4.5 rounded-3xl border transition-all active:scale-[0.99] flex items-center space-x-3.5 ${
                        isDone
                          ? 'bg-slate-50 border-slate-200 opacity-70'
                          : 'pastel-peach border-rose-200 hover:shadow-sm'
                      }`}
                    >
                      <div className="w-11 h-11 rounded-2xl bg-white border border-rose-200 text-rose-700 flex items-center justify-center shrink-0 shadow-2xs">
                        <Bed className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/90 text-rose-900 inline-block mb-1">
                          {meta.badgeLabel}
                        </span>
                        <p className={`text-sm font-black leading-snug ${
                          isDone ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}>
                          {item.text}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* End of Day Marker (mirroring Tokyo reference) */}
            <div className="relative pt-1 flex items-center space-x-2 text-xs font-bold text-slate-400">
              <div className="absolute -left-8 w-6 h-6 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center ring-4 ring-[#EEF8FF]">
                <Flag className="w-3 h-3 text-slate-500" />
              </div>
              <span>End of Day {activeDay.dayNumber}</span>
            </div>
          </div>
        </div>

        {/* Personal Notes Banner (if any) */}
        {activeDay.notes && (
          <div className="p-4 rounded-3xl pastel-butter border text-xs font-medium space-y-1">
            <div className="flex items-center space-x-1.5 font-black uppercase tracking-wider text-[10px]">
              <FileText className="w-3.5 h-3.5 text-[#fa7a35]" />
              <span>Personal Day Reminders & Notes</span>
            </div>
            <p className="whitespace-pre-line text-slate-900 font-bold leading-relaxed">
              {activeDay.notes}
            </p>
          </div>
        )}

        {/* Interactive Visual Map for Today's Route & Stops */}
        <ErrorBoundary fallbackTitle="Map currently unavailable" fallbackMessage="Map view can be opened directly in Google Maps.">
          <DayMapComponent activeDay={activeDay} dayBookings={dayBookings} />
        </ErrorBoundary>

        {/* Separate Focus Info Boxes (Moved cleanly below Itinerary & Map) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {/* Daylight Window Box */}
          <div className="p-4 rounded-3xl pastel-sky border flex items-start space-x-3">
            <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shrink-0">
              <Sun className="w-4 h-4 text-[#fa7a35]" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-black uppercase tracking-wider opacity-75 block">
                Daylight Window
              </span>
              <span className="text-xs font-black text-slate-900 block mt-0.5 leading-snug">
                {activeDay.daylightHours}
              </span>
            </div>
          </div>

          {/* Linked Bookings Box */}
          <div className="p-4 rounded-3xl pastel-butter border flex items-start space-x-3">
            <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4 text-amber-700" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-black uppercase tracking-wider opacity-75 block">
                Bookings & Passes
              </span>
              <span className="text-xs font-black text-slate-900 block mt-0.5 leading-snug">
                {dayBookings.length} linked bookings • {dayPasses.length} passes
              </span>
            </div>
          </div>
        </div>

        {/* Dedicated Clothing & Attire Guide Box */}
        <div className="p-4 rounded-3xl pastel-mint border flex items-start space-x-3 text-xs">
          <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shrink-0">
            <Shirt className="w-4 h-4 text-emerald-700" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-900/75 block">
              Clothing & Attire Guide
            </span>
            <p className="text-xs font-bold text-slate-900 mt-0.5 leading-relaxed">
              {activeDay.clothingTip}
            </p>
          </div>
        </div>
      </div>

      {/* Move / Swap Day Modal */}
      {isSwapModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 sm:p-5 animate-in fade-in">
          <div className="glass-card-elevated rounded-[2.2rem] w-full max-w-md max-h-[92vh] overflow-y-auto p-6 sm:p-7 text-slate-900 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <span className="text-[10px] text-[#fa7a35] font-black uppercase tracking-wider block">
                  Itinerary Reorganizer
                </span>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  Switch or Move Day {activeDay.dayNumber}
                </h3>
              </div>
              <button 
                onClick={() => setIsSwapModalOpen(false)} 
                className="p-2 rounded-full text-slate-500 hover:text-slate-900 bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {swapNotice && (
              <div className="p-3.5 rounded-2xl pastel-mint border text-xs font-bold flex items-center space-x-2 animate-in fade-in">
                <Check className="w-4 h-4 shrink-0" />
                <span>{swapNotice}</span>
              </div>
            )}

            <div className="p-3.5 rounded-2xl pastel-sky border text-xs space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider block opacity-75">
                Current Selected Day:
              </span>
              <p className="font-black text-slate-900">
                Day {activeDay.dayNumber} ({new Date(activeDay.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}): {activeDay.title}
              </p>
              <p className="text-[11px] text-slate-700 font-semibold">
                Location: {activeDay.location}
              </p>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="text-slate-800 font-bold block text-xs">
                Action Mode:
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSwapMode('swap')}
                  className={`py-2.5 px-3 rounded-full font-black text-xs transition active:scale-95 ${
                    swapMode === 'swap'
                      ? 'glass-pill-active shadow-xs'
                      : 'glass-pill text-slate-700'
                  }`}
                >
                  ⇄ Swap Two Days
                </button>
                <button
                  type="button"
                  onClick={() => setSwapMode('move')}
                  className={`py-2.5 px-3 rounded-full font-black text-xs transition active:scale-95 ${
                    swapMode === 'move'
                      ? 'glass-pill-active shadow-xs'
                      : 'glass-pill text-slate-700'
                  }`}
                >
                  ⤵ Move & Shift Slot
                </button>
              </div>
              <p className="text-[10px] text-slate-500 font-medium px-1">
                {swapMode === 'swap' 
                  ? 'Exchanges plans between Day ' + activeDay.dayNumber + ' and target day directly.' 
                  : 'Moves Day ' + activeDay.dayNumber + ' into target slot and shifts the intermediate days.'}
              </p>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="text-slate-800 font-bold block text-xs">
                Select Target Day:
              </label>
              <select
                value={swapTargetDayNumber}
                onChange={e => setSwapTargetDayNumber(Number(e.target.value))}
                className="w-full glass-input rounded-2xl px-3.5 py-3 font-bold text-xs"
              >
                {itineraries
                  .filter(d => d.dayNumber !== activeDay.dayNumber)
                  .map(d => (
                    <option key={d.dayNumber} value={d.dayNumber}>
                      Day {d.dayNumber} ({new Date(d.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}): {d.title}
                    </option>
                  ))}
              </select>
            </div>

            <label className="flex items-center space-x-2 pt-1 text-xs text-slate-800 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={syncBookingsWithSwap}
                onChange={e => setSyncBookingsWithSwap(e.target.checked)}
                className="rounded text-[#fa7a35] focus:ring-[#fa7a35]"
              />
              <span>Also update linked hotel/flight bookings to match the new date</span>
            </label>

            <div className="p-3.5 rounded-2xl pastel-butter border text-xs space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider block opacity-75">
                Itinerary Preview After {swapMode === 'swap' ? 'Swap' : 'Move'}:
              </span>
              <div className="space-y-1.5">
                <div className="flex items-start space-x-1.5">
                  <span className="font-mono font-black text-sky-900 text-[11px] shrink-0">
                    Day {activeDay.dayNumber} ({new Date(activeDay.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}):
                  </span>
                  <span className="font-bold text-slate-900 text-xs truncate">
                    {targetDay?.title}
                  </span>
                </div>
                <div className="flex items-start space-x-1.5">
                  <span className="font-mono font-black text-[#c2410c] text-[11px] shrink-0">
                    Day {swapTargetDayNumber} ({targetDay ? new Date(targetDay.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''}):
                  </span>
                  <span className="font-bold text-slate-900 text-xs truncate">
                    {activeDay.title}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={handleExecuteSwapOrMove}
                className="flex-1 py-3 rounded-full glass-pill-active font-black text-xs active:scale-95 transition flex items-center justify-center space-x-1.5"
              >
                <ArrowLeftRight className="w-4 h-4" />
                <span>Confirm {swapMode === 'swap' ? 'Swap Days' : 'Move Day'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsSwapModalOpen(false)}
                className="px-5 py-3 rounded-full glass-pill text-slate-700 font-bold text-xs active:scale-95 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Day Plan Modal */}
      {isEditingDay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 sm:p-5 animate-in fade-in">
          <div className="glass-card-elevated rounded-[2.2rem] w-full max-w-lg max-h-[92vh] overflow-y-auto p-6 sm:p-7 text-slate-900 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <span className="text-[10px] text-[#fa7a35] font-black uppercase tracking-wider block">
                  Itinerary Customizer
                </span>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  Edit Day {activeDay.dayNumber} Plan
                </h3>
              </div>
              <button 
                onClick={() => setIsEditingDay(false)} 
                className="p-2 rounded-full text-slate-500 hover:text-slate-900 bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-800 font-bold block mb-1">Day Title / Theme</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={e => setEditTitle(e.target.value)}
                  placeholder="e.g. Paris Arrival & Evening Seine Cruise"
                  className="w-full glass-input rounded-2xl px-3.5 py-2.5 font-bold text-xs"
                />
              </div>

              <div>
                <label className="text-slate-800 font-bold block mb-1">Destination / Route</label>
                <input
                  type="text"
                  value={editLocation}
                  onChange={e => setEditLocation(e.target.value)}
                  placeholder="e.g. Paris, France"
                  className="w-full glass-input rounded-2xl px-3.5 py-2.5 font-bold text-xs"
                />
              </div>
            </div>

            <div className="space-y-3 pt-2 text-xs">
              <div className="flex items-center justify-between">
                <label className="text-slate-900 font-black uppercase tracking-wider text-[11px]">
                  Curated Stops & Activities ({editTimelineItems.length})
                </label>
                <button
                  type="button"
                  onClick={handleAddTimelineItem}
                  className="px-3 py-1 rounded-full glass-pill-active font-black text-[11px] flex items-center space-x-1 transition active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Stop</span>
                </button>
              </div>

              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {editTimelineItems.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-2xl glass-subcard space-y-2">
                    <div className="flex items-start space-x-2">
                      <div className="w-20 shrink-0">
                        <input
                          type="text"
                          value={item.time || ''}
                          onChange={e => handleUpdateItemField(idx, 'time', e.target.value)}
                          placeholder="09:30 AM"
                          className="w-full glass-input rounded-xl px-2 py-1.5 font-bold text-[10px] text-center"
                        />
                      </div>
                      <div className="flex-1">
                        <input
                          type="text"
                          value={item.text}
                          onChange={e => handleUpdateItemField(idx, 'text', e.target.value)}
                          placeholder="Activity description..."
                          className="w-full glass-input rounded-xl px-3 py-1.5 font-bold text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveTimelineItem(idx)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition"
                        title="Remove activity"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center space-x-1.5 text-[10px]">
                      <span className="text-slate-500 font-bold mr-1">Style:</span>
                      {[
                        { id: 'auto', label: 'Auto' },
                        { id: 'activity', label: 'Activity' },
                        { id: 'travel', label: 'Travel' },
                        { id: 'food', label: 'Food' },
                        { id: 'stay', label: 'Stay' },
                      ].map(opt => {
                        const isSelected = (item.category || 'auto') === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleUpdateItemField(idx, 'category', opt.id)}
                            className={`px-2 py-0.5 rounded-full font-bold transition ${
                              isSelected
                                ? 'glass-pill-active'
                                : 'bg-white text-slate-600 border border-slate-200'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-2 text-xs">
              <span className="text-[10px] text-slate-500 font-black uppercase tracking-wider block">
                Weather & Packing Guide:
              </span>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-700 font-bold block mb-1">Daylight Window</label>
                  <input
                    type="text"
                    value={editDaylight}
                    onChange={e => setEditDaylight(e.target.value)}
                    placeholder="e.g. 08:15 - 17:50 (~9.5h daylight)"
                    className="w-full glass-input rounded-xl px-3 py-2 font-bold text-xs"
                  />
                </div>
                <div>
                  <label className="text-slate-700 font-bold block mb-1">Weather Advisory</label>
                  <input
                    type="text"
                    value={editWeather}
                    onChange={e => setEditWeather(e.target.value)}
                    placeholder="e.g. 4°C to 8°C • Chilly & breezy"
                    className="w-full glass-input rounded-xl px-3 py-2 font-bold text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-700 font-bold block mb-1">Clothing Guide</label>
                <input
                  type="text"
                  value={editClothing}
                  onChange={e => setEditClothing(e.target.value)}
                  placeholder="e.g. Warm wool coat, thermal innerwear, comfortable boots"
                  className="w-full glass-input rounded-xl px-3 py-2 font-bold text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5 pt-1 text-xs">
              <label className="text-slate-800 font-bold block">
                Personal Notes & Reminders (Optional):
              </label>
              <textarea
                rows={3}
                value={editNotes}
                onChange={e => setEditNotes(e.target.value)}
                placeholder="e.g. Dinner reservation at 8 PM, Metro entrance 3..."
                className="w-full glass-input rounded-2xl p-3 font-medium text-xs"
              />
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={handleSaveDayEdit}
                  className="flex-1 py-3 rounded-full glass-pill-active font-black text-xs active:scale-95 transition flex items-center justify-center space-x-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Save Day Plan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingDay(false)}
                  className="px-5 py-3 rounded-full glass-pill text-slate-700 font-bold text-xs active:scale-95 transition"
                >
                  Cancel
                </button>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleResetToDefault}
                  className="text-[11px] text-slate-500 hover:text-rose-600 font-bold flex items-center space-x-1 py-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Day {activeDay.dayNumber} to Default Baseline</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Stacked Floating Bubbles: Digital Vouchers + Today's Pocket Expenses */}
      <div className="fixed bottom-24 right-4 sm:right-6 z-30 flex flex-col items-end space-y-3">
        {dayPasses.length > 0 && (
          <button
            type="button"
            onClick={() => setIsVouchersModalOpen(true)}
            className="relative w-14 h-14 rounded-full bg-gradient-to-br from-[#38bdf8] to-[#0284c7] text-white shadow-[0_10px_28px_-4px_rgba(2,132,199,0.5)] ring-4 ring-white/95 flex items-center justify-center hover:scale-105 active:scale-95 transition"
            title={`Digital Vouchers For Day ${activeDay.dayNumber} (${dayPasses.length})`}
            aria-label="Open Digital Vouchers For Today"
          >
            <Ticket className="w-6 h-6" />
            <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#fa7a35] text-white text-[10px] font-black flex items-center justify-center border-2 border-white shadow-xs">
              {dayPasses.length}
            </span>
          </button>
        )}

        <div className="flex items-center space-x-2">
          {todayPocketTotalINR > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-white/95 border border-emerald-200 text-emerald-800 text-[10px] font-black shadow-sm pointer-events-none">
              ₹{todayPocketTotalINR.toLocaleString('en-IN')}
            </span>
          )}
          <button
            type="button"
            onClick={handleOpenPocketModal}
            className="relative w-14 h-14 rounded-full bg-gradient-to-br from-[#34d399] to-[#059669] text-white shadow-[0_10px_28px_-4px_rgba(5,150,105,0.5)] ring-4 ring-white/95 flex items-center justify-center hover:scale-105 active:scale-95 transition"
            title={`Day ${activeDay.dayNumber} Pocket Expenses`}
            aria-label="Open Today's Pocket Expenses"
          >
            <Wallet className="w-6 h-6" />
            {todayPocketExpenses.length > 0 ? (
              <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#fa7a35] text-white text-[10px] font-black flex items-center justify-center border-2 border-white shadow-xs">
                {todayPocketExpenses.length}
              </span>
            ) : (
              <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#fa7a35] text-white flex items-center justify-center border-2 border-white shadow-xs">
                <Plus className="w-3 h-3 stroke-[3]" />
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Digital Vouchers Modal Sheet */}
      {isVouchersModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 sm:p-5 animate-in fade-in">
          <div className="glass-card-elevated rounded-[2.2rem] w-full max-w-md max-h-[88vh] overflow-y-auto p-6 sm:p-7 text-slate-900 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-full pastel-sky border">
                  <Ticket className="w-5 h-5 text-sky-700" />
                </div>
                <div>
                  <span className="text-[10px] text-sky-700 font-black uppercase tracking-wider block">
                    Day {activeDay.dayNumber} Travel Passes
                  </span>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    Digital Vouchers ({dayPasses.length})
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setIsVouchersModalOpen(false)}
                className="p-2 rounded-full text-slate-500 hover:text-slate-900 bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {dayPasses.map(pass => (
                <div
                  key={pass.id}
                  onClick={() => {
                    setIsVouchersModalOpen(false);
                    onOpenPass(pass.id);
                  }}
                  className="p-4 rounded-2xl glass-subcard hover:bg-slate-100/80 cursor-pointer transition active:scale-98 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className="w-10 h-10 rounded-full pastel-sky border flex items-center justify-center shrink-0">
                      {pass.type === 'boarding_pass' ? (
                        <Plane className="w-5 h-5 text-sky-700" />
                      ) : pass.type === 'hotel_reservation' ? (
                        <Bed className="w-5 h-5 text-sky-700" />
                      ) : (
                        <Ticket className="w-5 h-5 text-sky-700" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-black text-slate-900 truncate">{pass.title}</h4>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {pass.subtitle} • {pass.time}
                      </p>
                      <span className="text-[11px] font-mono text-[#fa7a35] font-black block mt-0.5">
                        Ref: {pass.bookingReference}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1.5 shrink-0">
                    <span className="text-[11px] font-black uppercase px-3 py-1 rounded-full glass-pill-active">
                      View
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Pocket Expense Logging & Today's Log Modal */}
      {isPocketModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 sm:p-5 animate-in fade-in">
          <div className="glass-card-elevated rounded-[2.2rem] w-full max-w-md max-h-[92vh] overflow-y-auto p-6 sm:p-7 text-slate-900 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-full pastel-mint border">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] text-emerald-700 font-black uppercase tracking-wider block">
                    Day {activeDay.dayNumber} Pocket Expenses • ₹{todayPocketTotalINR.toLocaleString('en-IN')}
                  </span>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    Log On-the-Go Expense
                  </h3>
                </div>
              </div>
              <button 
                onClick={() => setIsPocketModalOpen(false)} 
                className="p-2 rounded-full text-slate-500 hover:text-slate-900 bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {todayPocketExpenses.length > 0 && (
              <div className="space-y-2 pb-2 border-b border-slate-200">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                  Logged Today ({todayPocketExpenses.length})
                </span>
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {todayPocketExpenses.map(expense => (
                    <div key={expense.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                      <div className="flex items-center space-x-2.5 min-w-0 pr-2">
                        <div className="w-8 h-8 rounded-full pastel-mint border flex items-center justify-center shrink-0">
                          {expense.category === 'food' ? (
                            <Utensils className="w-3.5 h-3.5" />
                          ) : expense.category === 'transport' ? (
                            <Navigation className="w-3.5 h-3.5" />
                          ) : expense.category === 'shopping' ? (
                            <ShoppingBag className="w-3.5 h-3.5" />
                          ) : (
                            <Coins className="w-3.5 h-3.5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-black text-slate-900 truncate">{expense.description}</h4>
                          <span className="text-[10px] text-slate-500 capitalize font-semibold block">
                            {expense.category} • {expense.paymentMode.replace('_', ' ')}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2 shrink-0">
                        <div className="text-right">
                          <span className="text-xs font-black text-slate-900 block">
                            {expense.currency === 'EUR' ? '€' : expense.currency === 'CHF' ? 'CHF ' : '₹'}{expense.amount}
                          </span>
                          <span className="text-[10px] font-bold text-emerald-700 block">
                            ≈ ₹{expense.amountINR.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => deletePocketExpense(expense.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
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

            <form onSubmit={handleAddPocketExpense} className="space-y-4">
              <div className="space-y-1.5 text-xs">
                <label className="text-slate-800 font-bold block">Category</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'food', label: 'Food & Coffee', icon: Utensils },
                    { id: 'transport', label: 'Metro / Cab', icon: Navigation },
                    { id: 'shopping', label: 'Souvenirs', icon: ShoppingBag },
                    { id: 'activity', label: 'Activity Tip', icon: Ticket },
                    { id: 'misc', label: 'Incidentals', icon: Coins },
                  ].map(cat => {
                    const Icon = cat.icon;
                    const isSel = pocketCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setPocketCategory(cat.id as PocketExpenseCategory)}
                        className={`p-2.5 rounded-2xl flex flex-col items-center justify-center text-center space-y-1 border transition active:scale-95 ${
                          isSel
                            ? 'glass-pill-active font-black'
                            : 'glass-subcard text-slate-700 font-bold'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="text-[10px] leading-tight">{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1 text-xs">
                <label className="text-slate-800 font-bold block">Description</label>
                <input
                  type="text"
                  required
                  value={pocketDesc}
                  onChange={e => setPocketDesc(e.target.value)}
                  placeholder="e.g. Croissant & Cappuccino, Metro single ride..."
                  className="w-full glass-input rounded-2xl px-3.5 py-2.5 font-bold text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-slate-800 font-bold block mb-1">Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={pocketAmount}
                    onChange={e => setPocketAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full glass-input rounded-2xl px-3.5 py-2.5 font-black text-sm"
                  />
                </div>
                <div>
                  <label className="text-slate-800 font-bold block mb-1">Currency</label>
                  <select
                    value={pocketCurrency}
                    onChange={e => setPocketCurrency(e.target.value as 'EUR' | 'CHF' | 'INR')}
                    className="w-full glass-input rounded-2xl px-3.5 py-2.5 font-black text-xs"
                  >
                    <option value="EUR">EUR (€)</option>
                    <option value="CHF">CHF (Swiss Franc)</option>
                    <option value="INR">INR (₹)</option>
                  </select>
                </div>
              </div>

              {pocketAmount && !isNaN(parseFloat(pocketAmount)) && (
                <div className="p-3 rounded-2xl pastel-mint border text-xs flex items-center justify-between">
                  <span className="font-bold">Estimated Cost in INR:</span>
                  <span className="text-sm font-black text-slate-900">
                    ≈ ₹{
                      pocketCurrency === 'EUR'
                        ? Math.round(parseFloat(pocketAmount) * (exchangeRates.EUR || 106.25)).toLocaleString('en-IN')
                        : pocketCurrency === 'CHF'
                        ? Math.round(parseFloat(pocketAmount) * (exchangeRates.CHF || 110.50)).toLocaleString('en-IN')
                        : parseFloat(pocketAmount).toLocaleString('en-IN')
                    }
                  </span>
                </div>
              )}

              <div className="space-y-1.5 text-xs">
                <label className="text-slate-800 font-bold block">Payment Mode</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'forex_card', label: 'Forex Card' },
                    { id: 'cash', label: 'Cash' },
                    { id: 'credit_card', label: 'Credit Card' },
                  ].map(mode => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setPocketPaymentMode(mode.id as any)}
                      className={`py-2 px-2 rounded-full text-center text-xs transition active:scale-95 ${
                        pocketPaymentMode === mode.id
                          ? 'glass-pill-active font-black'
                          : 'glass-pill text-slate-700 font-bold'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center space-x-2 pt-2 border-t border-slate-200">
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-full glass-pill-active font-black text-xs active:scale-95 transition flex items-center justify-center space-x-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Save Pocket Expense</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPocketModalOpen(false)}
                  className="px-5 py-3 rounded-full glass-pill text-slate-700 font-bold text-xs active:scale-95 transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
