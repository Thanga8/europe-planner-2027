import React, { useState } from 'react';
import { 
  CheckSquare, 
  Square, 
  RotateCcw, 
  Plus, 
  X, 
  Trash2, 
  Sparkles, 
  FileText, 
  CreditCard, 
  ThermometerSnowflake, 
  Cpu, 
  HeartPulse, 
  Home, 
  SunMedium, 
  Compass, 
  Moon, 
  Search,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { useTrip } from '../context/TripContext';
import { ChecklistItem, ChecklistType, PreTravelCategory, DailyCategory } from '../types';

export const TravelChecklistView: React.FC = () => {
  const { 
    checklistItems, 
    toggleChecklistItem, 
    addChecklistItem, 
    deleteChecklistItem, 
    resetDailyChecklist,
    preTravelProgress,
    dailyProgress
  } = useTrip();

  const [activeType, setActiveType] = useState<ChecklistType>('pre_travel');
  const [filterState, setFilterState] = useState<'all' | 'pending' | 'completed'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);

  // New Custom Item Form State
  const [newTitle, setNewTitle] = useState<string>('');
  const [newSubtitle, setNewSubtitle] = useState<string>('');
  const [newCategory, setNewCategory] = useState<string>('documents');

  // Active items based on current tab
  const currentItems = checklistItems.filter(item => item.type === activeType);
  const currentProgress = activeType === 'pre_travel' ? preTravelProgress : dailyProgress;

  // Filter items by status and search query
  const filteredItems = currentItems.filter(item => {
    if (filterState === 'pending' && item.isCompleted) return false;
    if (filterState === 'completed' && !item.isCompleted) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = item.title.toLowerCase().includes(q);
      const matchSub = item.subtitle ? item.subtitle.toLowerCase().includes(q) : false;
      if (!matchTitle && !matchSub) return false;
    }
    return true;
  });

  // Pre-Travel Category definitions with iconography and titles
  const preTravelCategories: { id: PreTravelCategory; name: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'documents', name: 'Documents & Visa', icon: FileText },
    { id: 'money_forex', name: 'Money & Forex', icon: CreditCard },
    { id: 'winter_clothing', name: 'Sub-Zero & Arctic Gear', icon: ThermometerSnowflake },
    { id: 'electronics_gear', name: 'Tech & Electronics', icon: Cpu },
    { id: 'health_safety', name: 'Health & First Aid', icon: HeartPulse },
    { id: 'home_departure', name: 'Home Departure Routine', icon: Home },
  ];

  // Daily Category definitions
  const dailyCategories: { id: DailyCategory; name: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'morning_departure', name: 'Morning Hotel Exit (Pockets & Bag)', icon: SunMedium },
    { id: 'pocket_essentials', name: 'Day Activity & Cold Protection', icon: Compass },
    { id: 'evening_return', name: 'Evening Return & Recharge', icon: Moon },
  ];

  const activeCategories = activeType === 'pre_travel' ? preTravelCategories : dailyCategories;

  const handleCreateCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const newItem: ChecklistItem = {
      id: `custom-chk-${Date.now()}`,
      type: activeType,
      category: newCategory,
      title: newTitle.trim(),
      subtitle: newSubtitle.trim() || undefined,
      isCompleted: false,
      isCustom: true,
    };

    addChecklistItem(newItem);
    setNewTitle('');
    setNewSubtitle('');
    setIsAddModalOpen(false);
  };

  const handleConfirmResetDaily = () => {
    resetDailyChecklist();
    setShowResetConfirm(false);
  };

  return (
    <div className="space-y-6 pb-36 px-4 sm:px-6 pt-5 max-w-xl mx-auto">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-sky-300 block">
            Trip Preparation & Habits
          </span>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center space-x-2">
            <span>Travel Checklists</span>
            <Sparkles className="w-5 h-5 text-amber-300 inline" />
          </h1>
        </div>

        <button
          onClick={() => {
            setNewCategory(activeType === 'pre_travel' ? 'documents' : 'morning_departure');
            setIsAddModalOpen(true);
          }}
          className="px-3.5 py-2 rounded-2xl glass-pill-active font-black text-xs active:scale-95 transition flex items-center space-x-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Add Item</span>
        </button>
      </div>

      {/* Main Tab Segmented Control */}
      <div className="p-1.5 rounded-2xl bg-slate-950/55 border border-white/15 grid grid-cols-2 gap-1.5 text-xs font-black">
        <button
          type="button"
          onClick={() => {
            setActiveType('pre_travel');
            setFilterState('all');
          }}
          className={`py-3 px-3 rounded-xl transition flex items-center justify-center space-x-1.5 ${
            activeType === 'pre_travel'
              ? 'glass-pill-active shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <span>✈️ Pre-Travel Packing</span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
            activeType === 'pre_travel' ? 'bg-white/20 text-white' : 'bg-white/10 text-slate-300'
          }`}>
            {preTravelProgress.percent}%
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveType('daily');
            setFilterState('all');
          }}
          className={`py-3 px-3 rounded-xl transition flex items-center justify-center space-x-1.5 ${
            activeType === 'daily'
              ? 'glass-pill-active shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <span>☀️ Daily On-Trip</span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
            activeType === 'daily' ? 'bg-white/20 text-white' : 'bg-white/10 text-slate-300'
          }`}>
            {dailyProgress.completed}/{dailyProgress.total}
          </span>
        </button>
      </div>

      {/* Progress & Readiness Hero Card */}
      <div className="p-6 rounded-[2.2rem] glass-card space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-300 block">
              {activeType === 'pre_travel' ? 'Packing & Formalities Readiness' : 'Today\'s Routine Progress'}
            </span>
            <div className="flex items-baseline space-x-2 mt-0.5">
              <span className="text-2xl font-black text-white">
                {currentProgress.completed} of {currentProgress.total}
              </span>
              <span className="text-xs font-bold text-slate-300">items completed</span>
            </div>
          </div>

          <div className="text-right">
            <span className={`text-2xl font-black ${
              currentProgress.percent === 100 
                ? 'text-emerald-300' 
                : currentProgress.percent >= 50 
                ? 'text-sky-300' 
                : 'text-amber-300'
            }`}>
              {currentProgress.percent}%
            </span>
          </div>
        </div>

        {/* Progress Bar with Gradient */}
        <div className="w-full bg-slate-950/60 border border-white/15 rounded-full h-3.5 p-0.5 overflow-hidden">
          <div 
            className="h-full rounded-full bg-gradient-to-r from-sky-400 via-indigo-400 to-emerald-400 transition-all duration-500 shadow-[0_0_12px_rgba(56,189,248,0.45)]"
            style={{ width: `${Math.max(currentProgress.percent, 4)}%` }}
          />
        </div>

        {/* Bottom Banner Status / Actions */}
        <div className="flex items-center justify-between pt-1 text-xs">
          {activeType === 'pre_travel' ? (
            <div className="flex items-center space-x-1.5 text-slate-200 font-semibold text-[11px]">
              {currentProgress.percent === 100 ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span className="text-emerald-300 font-bold">100% Packed! You are fully departure ready.</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>{currentProgress.total - currentProgress.completed} items pending before takeoff.</span>
                </>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between w-full">
              <span className="text-[11px] text-slate-300 font-semibold">
                Reusable routine for each day of your 11-day trip.
              </span>
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="px-3 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 font-black text-[11px] flex items-center space-x-1 border border-indigo-300/35 transition active:scale-95"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Start New Day</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Banner for Daily Reset */}
      {showResetConfirm && (
        <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-300/35 text-amber-100 space-y-2 animate-in fade-in">
          <p className="text-xs font-bold">
            ☀️ Start a fresh morning? This will uncheck only the Daily items so you can run through today's pockets & pack routine.
          </p>
          <div className="flex items-center space-x-2 pt-1">
            <button
              onClick={handleConfirmResetDaily}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500/80 hover:bg-amber-500 text-white font-black text-xs active:scale-95 transition"
            >
              Yes, Reset for Today
            </button>
            <button
              onClick={() => setShowResetConfirm(false)}
              className="px-3.5 py-1.5 rounded-xl glass-subcard text-slate-200 font-bold text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="space-y-2.5">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder={`Search ${activeType === 'pre_travel' ? 'packing & documents' : 'daily routine'}...`}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full glass-input rounded-2xl pl-10 pr-4 py-2.5 text-xs font-semibold"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-3 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex space-x-2 text-xs">
          {[
            { id: 'all', label: `All (${currentItems.length})` },
            { id: 'pending', label: `⏳ Pending (${currentItems.filter(i => !i.isCompleted).length})` },
            { id: 'completed', label: `✅ Done (${currentItems.filter(i => i.isCompleted).length})` },
          ].map(f => (
            <button
              key={f.id}
              onClick={() => setFilterState(f.id as any)}
              className={`px-3.5 py-1.5 rounded-xl font-black text-xs transition active:scale-95 ${
                filterState === f.id
                  ? 'glass-pill-active shadow-xs'
                  : 'glass-pill text-slate-200 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Category-Grouped Checklist Cards */}
      <div className="space-y-5">
        {activeCategories.map(cat => {
          const catItems = filteredItems.filter(item => item.category === cat.id);
          if (catItems.length === 0) return null;

          const IconComponent = cat.icon;
          const completedInCat = catItems.filter(i => i.isCompleted).length;
          const totalInCat = catItems.length;

          return (
            <div 
              key={cat.id} 
              className="rounded-[2.2rem] glass-card overflow-hidden"
            >
              {/* Category Header */}
              <div className="p-4 sm:p-5 border-b border-white/15 bg-white/5 flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-xl bg-sky-400/20 border border-sky-300/30 text-sky-300 flex items-center justify-center shrink-0">
                    <IconComponent className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white tracking-tight">
                      {cat.name}
                    </h3>
                  </div>
                </div>

                <span className={`text-[10px] font-black px-2.5 py-1 rounded-full ${
                  completedInCat === totalInCat 
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-300/35' 
                    : 'bg-white/10 text-slate-200 border border-white/20'
                }`}>
                  {completedInCat}/{totalInCat}
                </span>
              </div>

              {/* Items in Category */}
              <div className="divide-y divide-white/10">
                {catItems.map(item => (
                  <div
                    key={item.id}
                    onClick={() => toggleChecklistItem(item.id)}
                    className={`p-4 sm:p-5 flex items-start space-x-3.5 transition cursor-pointer select-none active:bg-sky-500/15 ${
                      item.isCompleted ? 'bg-white/[0.03]' : 'hover:bg-white/[0.06]'
                    }`}
                  >
                    {/* Checkbox Icon */}
                    <div className="pt-0.5 shrink-0">
                      {item.isCompleted ? (
                        <div className="w-5 h-5 rounded-lg bg-emerald-500 text-white flex items-center justify-center shadow-[0_0_12px_rgba(16,185,129,0.4)]">
                          <CheckSquare className="w-4 h-4" />
                        </div>
                      ) : (
                        <div className="w-5 h-5 rounded-lg border-2 border-white/35 hover:border-sky-400 bg-slate-950/50 flex items-center justify-center transition">
                          <Square className="w-3.5 h-3.5 text-transparent" />
                        </div>
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs sm:text-sm font-bold leading-snug transition ${
                        item.isCompleted 
                          ? 'line-through text-slate-400' 
                          : 'text-white'
                      }`}>
                        {item.title}
                      </p>
                      {item.subtitle && (
                        <p className={`text-[11px] mt-0.5 leading-relaxed font-medium ${
                          item.isCompleted ? 'text-slate-500' : 'text-slate-300'
                        }`}>
                          {item.subtitle}
                        </p>
                      )}
                    </div>

                    {/* Custom Item Badge / Delete Action */}
                    {item.isCustom && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteChecklistItem(item.id);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 transition shrink-0"
                        title="Delete custom item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {/* Empty State */}
        {filteredItems.length === 0 && (
          <div className="p-8 rounded-[2rem] glass-card text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-slate-400 mx-auto" />
            <h4 className="text-sm font-black text-slate-100">No items match your filter</h4>
            <p className="text-xs text-slate-300">
              {searchQuery ? `No items found matching "${searchQuery}".` : 'All items in this filter are completed or empty.'}
            </p>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="mt-2 px-4 py-2 rounded-xl glass-pill-active text-xs font-bold"
              >
                Clear Search
              </button>
            )}
          </div>
        )}
      </div>

      {/* Add Custom Item Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-5 animate-in fade-in">
          <div className="glass-card-elevated rounded-[2.5rem] w-full max-w-md p-6 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-[10px] font-black uppercase text-sky-300 block">Custom Reminder</span>
                <h3 className="text-base font-black text-white">Add to Checklist</h3>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-2 rounded-full text-slate-300 hover:text-white bg-white/10 border border-white/20"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomItem} className="space-y-4 text-xs">
              <div>
                <label className="text-slate-200 block mb-1.5 font-bold">Item Name / Action</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Extra ski socks or Swiss chocolate gifts"
                  value={newTitle}
                  onChange={e => setNewTitle(e.target.value)}
                  className="w-full glass-input rounded-2xl px-4 py-3 font-semibold"
                />
              </div>

              <div>
                <label className="text-slate-200 block mb-1.5 font-bold">Notes / Subtitle (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Buy before boarding train at Lucerne station"
                  value={newSubtitle}
                  onChange={e => setNewSubtitle(e.target.value)}
                  className="w-full glass-input rounded-2xl px-4 py-3 font-medium"
                />
              </div>

              <div>
                <label className="text-slate-200 block mb-1.5 font-bold">Category</label>
                <select
                  value={newCategory}
                  onChange={e => setNewCategory(e.target.value)}
                  className="w-full glass-input rounded-2xl px-3 py-3 font-semibold"
                >
                  {activeCategories.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center space-x-3 pt-3">
                <button
                  type="submit"
                  className="flex-1 py-3.5 rounded-2xl glass-pill-active font-black text-xs active:scale-95 transition"
                >
                  Save to Checklist
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-5 py-3.5 rounded-2xl glass-subcard text-slate-200 font-bold text-xs"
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

