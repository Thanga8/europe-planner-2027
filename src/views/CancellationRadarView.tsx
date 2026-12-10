import React, { useState } from 'react';
import { 
  AlertTriangle, 
  Clock, 
  ExternalLink, 
  Phone, 
  CheckCircle2, 
  Flame, 
  FileText, 
  Upload, 
  ChevronDown, 
  ChevronUp, 
  X, 
  Sparkles, 
  Check,
  MapPin,
  ShieldCheck,
  Calendar,
  Eye,
  FileCheck,
  Loader2,
  Paperclip,
  RefreshCw,
  QrCode,
  TrendingDown,
  Bed,
  Plane,
  Ticket
} from 'lucide-react';
import { useTrip } from '../context/TripContext';
import { TripBookingItem, EncryptedDocumentAttachment } from '../types';
import { fileToBase64 } from '../services/crypto';
import { extractTextFromPdfFile, parseBookingText, ExtractedBookingData, CandidateAmount, cleanNumber } from '../services/pdfParser';
import { DocumentViewerModal } from '../components/DocumentViewerModal';
import { OntoPriceRadarCard } from '../components/OntoPriceRadarCard';
import { evaluateOntoPriceDropAndRefund } from '../services/ontoPricingService';
import { PastelHeroBanner } from '../components/PastelHeroBanner';

interface CancellationRadarViewProps {
  onOpenPass?: (passId: string) => void;
}

export const CancellationRadarView: React.FC<CancellationRadarViewProps> = ({ onOpenPass }) => {
  const { 
    bookings, 
    updateBooking, 
    itineraries,
    visaState, 
    updateVisaState, 
    vaultSecurity,
    totalRefundableAtStakeINR,
    totalNonRefundableLossINR,
    exchangeRates,
    setExchangeRates
  } = useTrip();

  const [isEmergencyMode, setIsEmergencyMode] = useState<boolean>(false);
  const [filterType, setFilterType] = useState<'to_book' | 'booked' | 'critical' | 'all'>('to_book');
  const [showAllItems, setShowAllItems] = useState<boolean>(false);
  const [showVisaDetails, setShowVisaDetails] = useState<boolean>(false);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  // Quick Self-Upload / Importer modal state
  const [isImporterOpen, setIsImporterOpen] = useState<boolean>(false);
  const [selectedItemToImport, setSelectedItemToImport] = useState<TripBookingItem | null>(null);
  const [pastedEmailText, setPastedEmailText] = useState<string>('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [dateDiscrepancy, setDateDiscrepancy] = useState<{
    voucherDate: string;
    bookingDate: string;
    targetDayNumber?: number;
    targetDayTitle?: string;
  } | null>(null);

  // Dynamic Refundability & Cutoff fields - Non-refundable by default
  const [importTitle, setImportTitle] = useState<string>('');
  const [importLocation, setImportLocation] = useState<string>('');
  const [importCheckInDate, setImportCheckInDate] = useState<string>('');
  const [importCheckOutDate, setImportCheckOutDate] = useState<string>('');
  const [importIsRefundable, setImportIsRefundable] = useState<boolean>(false);
  const [importCancellationDeadline, setImportCancellationDeadline] = useState<string>('');
  const [importRefundPolicy, setImportRefundPolicy] = useState<string>('');
  const [importBookedCostINR, setImportBookedCostINR] = useState<number | ''>('');
  const [importPNR, setImportPNR] = useState<string>('');

  // Currency and live conversion state
  const [importCurrency, setImportCurrency] = useState<'INR' | 'EUR' | 'CHF'>('INR');
  const [importOriginalAmount, setImportOriginalAmount] = useState<number | ''>('');
  const [importExchangeRate, setImportExchangeRate] = useState<number>(exchangeRates.EUR || 106.25);
  const [saveRateAsDefault, setSaveRateAsDefault] = useState<boolean>(false);

  // PDF Parser State & Document Attachment Persistence
  const [isParsingPdf, setIsParsingPdf] = useState<boolean>(false);
  const [extractedNotice, setExtractedNotice] = useState<ExtractedBookingData | null>(null);
  const [candidateAmounts, setCandidateAmounts] = useState<CandidateAmount[]>([]);
  const [showRawExtractedText, setShowRawExtractedText] = useState<boolean>(false);
  const [draftAttachment, setDraftAttachment] = useState<EncryptedDocumentAttachment | null>(null);
  const [activeViewingAttachment, setActiveViewingAttachment] = useState<EncryptedDocumentAttachment | null>(null);

  const openImporterFor = (
    item: TripBookingItem, 
    prefilledAttachment?: EncryptedDocumentAttachment, 
    prefilledData?: ExtractedBookingData
  ) => {
    setSelectedItemToImport(item);
    setImportTitle(item.title);
    setImportLocation(item.location);
    setImportCheckInDate(item.date || '2027-02-06');
    setImportCheckOutDate(item.checkOutDate || '');
    setDraftAttachment(prefilledAttachment || item.attachment || null);
    setUploadedFile(null);
    setExtractedNotice(prefilledData || null);
    setCandidateAmounts(prefilledData?.candidateAmounts || []);
    setShowRawExtractedText(false);
    setSaveRateAsDefault(false);
    setDateDiscrepancy(null);

    // Determine initial currency and active exchange rate
    const detectedCurr = prefilledData?.detectedCurrency || item.bookedCurrency || (item.location.toLowerCase().includes('switzerland') || item.location.toLowerCase().includes('lucerne') ? 'CHF' : (item.location.toLowerCase().includes('paris') || item.location.toLowerCase().includes('france') || item.location.toLowerCase().includes('finland') || item.location.toLowerCase().includes('rovaniemi') ? 'EUR' : 'INR'));
    setImportCurrency(detectedCurr);
    const activeRate = detectedCurr === 'EUR' ? (exchangeRates.EUR || 106.25) : (detectedCurr === 'CHF' ? (exchangeRates.CHF || 110.50) : 1);
    setImportExchangeRate(activeRate);

    const origAmount = prefilledData?.detectedPriceOriginal ?? item.bookedCostOriginal ?? '';
    setImportOriginalAmount(origAmount);

    let finalINR: number | '' = '';
    if (prefilledData?.detectedPriceINR !== undefined) {
      finalINR = prefilledData.detectedPriceINR;
    } else if (item.bookedCostINR !== null) {
      finalINR = item.bookedCostINR;
    } else if (origAmount !== '' && detectedCurr !== 'INR') {
      finalINR = Math.round(Number(origAmount) * activeRate);
    } else {
      finalINR = item.plannedCostINR;
    }
    setImportBookedCostINR(finalINR);

    const isNotBooked = item.bookingStatus === 'not_booked';

    // Default to non-refundable (false) unless detected otherwise or already confirmed refundable
    let initialIsRefundable = false;
    if (prefilledData?.detectedIsRefundable !== undefined) {
      initialIsRefundable = prefilledData.detectedIsRefundable;
    } else if (!isNotBooked && item.isRefundable) {
      initialIsRefundable = true;
    }
    setImportIsRefundable(initialIsRefundable);

    if (prefilledData?.detectedCancellationDeadline) {
      setImportCancellationDeadline(prefilledData.detectedCancellationDeadline.slice(0, 16));
    } else if (item.cancellationDeadline) {
      try {
        const d = new Date(item.cancellationDeadline);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const hh = String(d.getHours()).padStart(2, '0');
        const min = String(d.getMinutes()).padStart(2, '0');
        setImportCancellationDeadline(`${yyyy}-${mm}-${dd}T${hh}:${min}`);
      } catch {
        setImportCancellationDeadline('');
      }
    } else {
      // If user toggles to refundable later, suggest 3 days before travel date
      const itemDate = new Date(item.date || '2027-02-06');
      itemDate.setDate(itemDate.getDate() - 3);
      const yyyy = itemDate.getFullYear();
      const mm = String(itemDate.getMonth() + 1).padStart(2, '0');
      const dd = String(itemDate.getDate()).padStart(2, '0');
      setImportCancellationDeadline(`${yyyy}-${mm}-${dd}T23:59`);
    }

    if (prefilledData?.detectedRefundPolicy) {
      setImportRefundPolicy(prefilledData.detectedRefundPolicy);
    } else if (initialIsRefundable) {
      setImportRefundPolicy(item.refundPolicy && !item.refundPolicy.includes('Not booked yet') ? item.refundPolicy : 'Free cancellation until cutoff date');
    } else {
      setImportRefundPolicy('Non-refundable booking');
    }
    setImportPNR(
      prefilledData?.detectedPNR || item.confirmationNumber || ''
    );
    setPastedEmailText('');
    setImportStatus(null);
    setIsImporterOpen(true);
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) {
      setUploadedFile(null);
      return;
    }

    setUploadedFile(file);
    setIsParsingPdf(true);
    setExtractedNotice(null);

    try {
      // 1. Convert to Base64 for permanent encrypted on-device storage
      const base64Data = await fileToBase64(file);
      const newAttachment: EncryptedDocumentAttachment = {
        id: `att-${Date.now()}`,
        fileName: file.name,
        fileType: file.type || (file.name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
        fileSize: file.size,
        uploadedAt: new Date().toISOString(),
        isEncrypted: false,
        dataBase64: base64Data,
      };
      setDraftAttachment(newAttachment);

      // 2. Extract text & parse PDF fields
      if (file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf') {
        const text = await extractTextFromPdfFile(file);
        if (text && text.trim().length > 10) {
          const parsed = parseBookingText(
            text, 
            bookings.map(b => ({ id: b.id, title: b.title, location: b.location, date: b.date })),
            exchangeRates
          );
          setExtractedNotice(parsed);
          setCandidateAmounts(parsed.candidateAmounts || []);

          // Auto-prefill extracted details
          if (parsed.detectedCurrency) {
            setImportCurrency(parsed.detectedCurrency);
            const activeR = parsed.detectedCurrency === 'EUR' ? (exchangeRates.EUR || 106.25) : (parsed.detectedCurrency === 'CHF' ? (exchangeRates.CHF || 110.50) : 1);
            setImportExchangeRate(activeR);
          }
          if (parsed.detectedPriceOriginal) {
            setImportOriginalAmount(parsed.detectedPriceOriginal);
          }
          if (parsed.detectedPriceINR) {
            setImportBookedCostINR(parsed.detectedPriceINR);
          }
          if (parsed.detectedPNR) {
            setImportPNR(parsed.detectedPNR);
          }
          if (parsed.detectedIsRefundable !== undefined) {
            setImportIsRefundable(parsed.detectedIsRefundable);
          }
          if (parsed.detectedCancellationDeadline) {
            setImportCancellationDeadline(parsed.detectedCancellationDeadline.slice(0, 16));
          }
          if (parsed.detectedRefundPolicy) {
            setImportRefundPolicy(parsed.detectedRefundPolicy);
          }

          // Date Sanity Check: Verify if voucher date matches current booking itinerary date
          if (parsed.detectedCheckInDate && selectedItemToImport) {
            if (parsed.detectedCheckInDate !== selectedItemToImport.date) {
              const matchedDay = itineraries.find(d => d.date === parsed.detectedCheckInDate);
              setDateDiscrepancy({
                voucherDate: parsed.detectedCheckInDate,
                bookingDate: selectedItemToImport.date,
                targetDayNumber: matchedDay?.dayNumber,
                targetDayTitle: matchedDay?.title,
              });
            } else {
              setDateDiscrepancy(null);
            }
          }
        }
      }
    } catch (err) {
      console.warn('PDF parsing error:', err);
    } finally {
      setIsParsingPdf(false);
    }
  };

  const handleUniversalPdfScan = async (file: File) => {
    setIsParsingPdf(true);
    try {
      const text = await extractTextFromPdfFile(file);
      const base64Data = await fileToBase64(file);
      const newAttachment: EncryptedDocumentAttachment = {
        id: `att-${Date.now()}`,
        fileName: file.name,
        fileType: file.type || 'application/pdf',
        fileSize: file.size,
        uploadedAt: new Date().toISOString(),
        isEncrypted: false,
        dataBase64: base64Data,
      };

      const parsed = parseBookingText(
        text, 
        bookings.map(b => ({ id: b.id, title: b.title, location: b.location, date: b.date })),
        exchangeRates
      );

      // Match item from bookings
      let targetItem = bookings.find(b => b.id === parsed.matchedBookingId);
      if (!targetItem && parsed.detectedCheckInDate) {
        targetItem = bookings.find(b => b.date === parsed.detectedCheckInDate);
      }
      if (!targetItem) {
        targetItem = bookings.find(b => b.bookingStatus === 'not_booked') || bookings[0];
      }

      if (targetItem) {
        openImporterFor(targetItem, newAttachment, parsed);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsParsingPdf(false);
    }
  };

  const applyDeadlinePreset = (daysBefore: number) => {
    if (!selectedItemToImport) return;
    const baseDate = new Date(selectedItemToImport.date || '2027-02-06');
    baseDate.setDate(baseDate.getDate() - daysBefore);
    const yyyy = baseDate.getFullYear();
    const mm = String(baseDate.getMonth() + 1).padStart(2, '0');
    const dd = String(baseDate.getDate()).padStart(2, '0');
    const newDeadline = `${yyyy}-${mm}-${dd}T23:59`;
    setImportCancellationDeadline(newDeadline);
    const dateFormatted = baseDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    setImportRefundPolicy(`Free cancellation until ${dateFormatted} 23:59.`);
  };

  // Status calculator
  const getDeadlineStatus = (deadlineStr: string | null) => {
    if (!deadlineStr) return { days: null, label: 'Flexible Cancellation', urgency: 'safe' };
    const deadline = new Date(deadlineStr).getTime();
    const now = new Date().getTime();
    const diffHours = (deadline - now) / (1000 * 3600);
    const diffDays = Math.ceil(diffHours / 24);

    if (diffHours < 0) {
      return { days: diffDays, label: 'Cutoff Passed', urgency: 'expired' };
    }
    if (diffDays <= 3) {
      return { days: diffDays, label: `CRITICAL: ${diffDays}d left`, urgency: 'critical' };
    }
    if (diffDays <= 14) {
      return { days: diffDays, label: `Free cancel: ${diffDays}d left`, urgency: 'warning' };
    }
    return { days: diffDays, label: `Free cancel: ${diffDays}d left`, urgency: 'safe' };
  };

  // Sort bookings by deadline ascending
  const sortedBookings = [...bookings].sort((a, b) => {
    if (!a.cancellationDeadline && !b.cancellationDeadline) return 0;
    if (!a.cancellationDeadline) return 1;
    if (!b.cancellationDeadline) return -1;
    return new Date(a.cancellationDeadline).getTime() - new Date(b.cancellationDeadline).getTime();
  });

  const bookedItemsCount = bookings.filter(b => b.bookingStatus === 'confirmed' || b.bookingStatus === 'reserved').length;
  const pendingItemsCount = bookings.filter(b => b.bookingStatus === 'not_booked').length;
  const totalItemsCount = bookings.length;

  // Onto Price Drop Opportunities across hotel stays
  const hotelDropOpportunities = bookings
    .filter(b => b.category === 'stay')
    .map(b => evaluateOntoPriceDropAndRefund(b))
    .filter(e => e.status === 'REBOOK_AND_REFUND');

  const totalOntoSavingsINR = hotelDropOpportunities.reduce((acc, curr) => acc + curr.priceDiffINR, 0);

  // Filtered list
  const filteredBookings = sortedBookings.filter(item => {
    if (filterType === 'all') return true;
    if (filterType === 'to_book') return item.bookingStatus === 'not_booked';
    if (filterType === 'booked') return item.bookingStatus === 'confirmed' || item.bookingStatus === 'reserved';
    if (filterType === 'critical') {
      if (!item.cancellationDeadline || item.bookingStatus === 'cancelled' || item.bookingStatus === 'not_booked') return false;
      const days = (new Date(item.cancellationDeadline).getTime() - new Date().getTime()) / (1000 * 3600 * 24);
      return days >= 0 && days <= 3;
    }
    return true;
  });

  // Limited content per page: show top 3 by default unless "showAllItems" is clicked
  const displayedBookings = showAllItems ? filteredBookings : filteredBookings.slice(0, 3);

  const toggleItemBookedStatus = (item: TripBookingItem) => {
    const isCurrentlyBooked = item.bookingStatus === 'confirmed' || item.bookingStatus === 'reserved';
    updateBooking({
      ...item,
      bookingStatus: isCurrentlyBooked ? 'not_booked' : 'confirmed',
      bookedCostINR: isCurrentlyBooked ? null : (item.bookedCostINR ?? item.plannedCostINR),
      isRefundable: isCurrentlyBooked ? false : (item.isRefundable ?? false),
      refundPolicy: isCurrentlyBooked ? 'Not booked yet' : (item.refundPolicy === 'Not booked yet' ? 'Non-refundable booking' : item.refundPolicy),
      cancellationDeadline: isCurrentlyBooked ? null : item.cancellationDeadline,
    });
  };

  const toggleTaskCompleted = (taskId: string) => {
    updateVisaState({
      ...visaState,
      checklists: visaState.checklists.map(c => 
        c.id === taskId ? { ...c, completed: !c.completed } : c
      ),
    });
  };

  // Smart Parser & Saver for booking document & updated cancellation terms
  const handleParseAndSaveImport = async () => {
    if (!selectedItemToImport) return;

    let detectedPNR = importPNR || selectedItemToImport.confirmationNumber;
    let detectedPrice = typeof importBookedCostINR === 'number' ? importBookedCostINR : (selectedItemToImport.bookedCostINR ?? selectedItemToImport.plannedCostINR);

    if (pastedEmailText) {
      const pnrMatch = pastedEmailText.match(/(?:PNR|Booking (?:Reference|ID|Number)|Confirmation(?:\s+Code)?|Reservation(?:\s+ID)?)\s*[:#]?\s*([A-Z0-9]{5,12})/i);
      if (pnrMatch && pnrMatch[1] && !importPNR) {
        detectedPNR = pnrMatch[1].toUpperCase();
      }

      const priceMatchINR = pastedEmailText.match(/(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d{2})?)/i);
      const priceMatchEUR = pastedEmailText.match(/(?:EUR|€)\s*([\d,.]+)/i);

      if (priceMatchINR && priceMatchINR[1] && (importBookedCostINR === '' || importBookedCostINR === selectedItemToImport.plannedCostINR)) {
        detectedPrice = Number(priceMatchINR[1].replace(/,/g, ''));
      } else if (priceMatchEUR && priceMatchEUR[1] && (importBookedCostINR === '' || importBookedCostINR === selectedItemToImport.plannedCostINR)) {
        const eurVal = cleanNumber(priceMatchEUR[1]);
        detectedPrice = Math.round(eurVal * importExchangeRate);
        setImportOriginalAmount(eurVal);
        setImportCurrency('EUR');
      }
    }

    const finalDeadline = importIsRefundable && importCancellationDeadline
      ? new Date(importCancellationDeadline).toISOString()
      : null;

    const finalPolicy = importRefundPolicy || (
      importIsRefundable 
        ? (finalDeadline ? `Free cancellation until ${new Date(finalDeadline).toLocaleDateString('en-GB')}` : 'Free cancellation')
        : 'Non-refundable booking'
    );

    const finalAttachment = draftAttachment || selectedItemToImport.attachment;

    if (saveRateAsDefault && importCurrency !== 'INR') {
      setExchangeRates({
        ...exchangeRates,
        [importCurrency]: importExchangeRate,
      });
    }

    updateBooking({
      ...selectedItemToImport,
      title: importTitle.trim() || selectedItemToImport.title,
      location: importLocation.trim() || selectedItemToImport.location,
      date: importCheckInDate.trim() || selectedItemToImport.date,
      checkOutDate: importCheckOutDate.trim() || selectedItemToImport.checkOutDate,
      bookingStatus: 'confirmed',
      confirmationNumber: detectedPNR,
      bookedCostINR: detectedPrice,
      bookedCostOriginal: typeof importOriginalAmount === 'number' ? importOriginalAmount : (importCurrency === 'INR' ? detectedPrice : null),
      bookedCurrency: importCurrency,
      isRefundable: importIsRefundable,
      cancellationDeadline: finalDeadline,
      refundPolicy: finalPolicy,
      cancellationFeeINR: importIsRefundable ? 0 : detectedPrice,
      attachment: finalAttachment,
      notes: `${selectedItemToImport.notes ? selectedItemToImport.notes + ' • ' : ''}Voucher attached${finalAttachment ? ` (${finalAttachment.fileName})` : ''}`,
    });

    setImportStatus('Booking terms & voucher document saved successfully!');
    setTimeout(() => {
      setImportStatus(null);
      setIsImporterOpen(false);
      setPastedEmailText('');
      setUploadedFile(null);
      setExtractedNotice(null);
    }, 700);
  };

  return (
    <div className="pb-32 px-5 sm:px-6 max-w-xl mx-auto">
      {/* Scroll-to-Vanish Top Scenic Vector Illustration */}
      <PastelHeroBanner scene="paris" imageSrc="/radar-hero.jpg" lipClassName="bg-[#FFF7F2]" />

      <div className="space-y-5 relative -mt-2">
        {/* Header & Emergency Mode Toggle */}
        <div className={`p-5 sm:p-6 rounded-3xl transition-all ${
          isEmergencyMode
            ? 'pastel-peach border border-rose-300 shadow-sm'
            : 'glass-card'
        }`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                <h2 className="text-2xl font-black tracking-tight text-slate-900">
                  Cancellation Radar
                </h2>
                {isEmergencyMode && (
                  <span className="text-[10px] uppercase font-black px-2.5 py-0.5 rounded-full bg-rose-600 text-white">
                    Emergency
                  </span>
                )}
              </div>
              <div className="flex items-center space-x-2 mt-2 flex-wrap gap-y-1.5">
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full pastel-sky border inline-flex items-center space-x-1">
                  <Calendar className="w-3 h-3" />
                  <span>Feb 6–17</span>
                </span>
                <button
                  onClick={() => setIsEmergencyMode(!isEmergencyMode)}
                  className={`px-3 py-1 rounded-full text-[11px] font-black tracking-wide transition active:scale-95 border shrink-0 ${
                    isEmergencyMode 
                      ? 'bg-slate-900 text-white border-slate-900' 
                      : 'pastel-peach hover:brightness-95'
                  }`}
                >
                  {isEmergencyMode ? 'Exit Runbook' : '⚡ Visa Rejected?'}
                </button>
              </div>
            </div>
          </div>

          {/* 3 Pastel Bento Metric Tiles */}
          <div className="grid grid-cols-3 gap-2.5 mt-5">
            <div className="pastel-sky border p-3.5 rounded-2xl text-center">
              <span className="text-[10px] font-extrabold uppercase tracking-wider block opacity-75">Booked</span>
              <span className="text-xl font-black text-slate-900 block mt-0.5">
                {bookedItemsCount}/{totalItemsCount}
              </span>
              <span className="text-[10px] font-bold block mt-0.5 opacity-80">{pendingItemsCount} To Book</span>
            </div>

            <div className="pastel-mint border p-3.5 rounded-2xl text-center">
              <span className="text-[10px] font-extrabold uppercase tracking-wider block opacity-80">Refundable</span>
              <span className="text-xl font-black text-slate-900 block mt-0.5">
                ₹{(totalRefundableAtStakeINR / 100000).toFixed(2)}L
              </span>
              <span className="text-[10px] font-bold block mt-0.5 opacity-80">100% Safe</span>
            </div>

            <div className="pastel-peach border p-3.5 rounded-2xl text-center">
              <span className="text-[10px] font-extrabold uppercase tracking-wider block opacity-80">Non-Refund</span>
              <span className="text-xl font-black text-slate-900 block mt-0.5">
                ₹{(totalNonRefundableLossINR / 100000).toFixed(2)}L
              </span>
              <span className="text-[10px] font-bold block mt-0.5 opacity-80">At Risk</span>
            </div>
          </div>

          {/* Onto Price Drop Opportunities Alert Banner */}
          {totalOntoSavingsINR > 0 && (
            <div className="mt-4 p-4 rounded-2xl pastel-mint border flex items-center justify-between animate-in fade-in">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <TrendingDown className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-black tracking-tight text-slate-900">
                    🎉 Onto Fare Radar: ₹{totalOntoSavingsINR.toLocaleString('en-IN')} Savings Available!
                  </h4>
                  <p className="text-[11px] text-emerald-900/80 font-semibold">
                    {hotelDropOpportunities.length} stay(s) dropped in price with 100% free cancellation before cutoff.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Universal Instant PDF Scanner Banner */}
        <div className="p-4 sm:p-5 rounded-3xl pastel-sky border relative overflow-hidden">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-white border border-sky-200 text-[#fa7a35] flex items-center justify-center shrink-0 shadow-2xs">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-black text-slate-900">
                  Scan Any Booking PDF
                </h3>
                <p className="text-[11px] text-slate-600 font-medium truncate">
                  Auto-extracts price, dates, PNR & cancellation rules.
                </p>
              </div>
            </div>

            <label className="cursor-pointer shrink-0">
              <span className="px-4 py-2 rounded-full glass-pill-active font-black text-xs transition active:scale-95 inline-flex items-center space-x-1.5">
                <Upload className="w-3.5 h-3.5" />
                <span>Choose PDF</span>
              </span>
              <input 
                type="file" 
                accept="application/pdf,image/*" 
                className="hidden" 
                onChange={e => {
                  if (e.target.files?.[0]) {
                    handleUniversalPdfScan(e.target.files[0]);
                  }
                }} 
              />
            </label>
          </div>

          {isParsingPdf && (
            <div className="mt-3 pt-3 border-t border-sky-200 flex items-center space-x-2 text-sky-900 text-xs font-bold animate-pulse">
              <Loader2 className="w-4 h-4 animate-spin text-[#fa7a35]" />
              <span>Reading booking voucher details on-device...</span>
            </div>
          )}
        </div>

        {/* Emergency Visa Runbook (if activated) */}
        {isEmergencyMode && (
          <div className="p-5 sm:p-6 rounded-3xl pastel-peach border space-y-4">
            <div className="flex items-center space-x-2 text-rose-800">
              <Flame className="w-5 h-5" />
              <h3 className="text-sm font-black uppercase tracking-wider">
                Emergency Cancellation Runbook
              </h3>
            </div>
            <p className="text-xs text-rose-900 leading-relaxed font-semibold">
              Cancel refundable items in this order before deadlines expire:
            </p>

            <div className="space-y-3">
              {sortedBookings
                .filter(b => b.isRefundable && (b.bookingStatus === 'confirmed' || b.bookingStatus === 'reserved'))
                .map((item, idx) => (
                  <div key={item.id} className="p-4 rounded-2xl bg-white border border-rose-200 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-black text-rose-700 uppercase">Priority #{idx + 1}</span>
                      <h4 className="text-sm font-black text-slate-900">{item.title}</h4>
                      <p className="text-xs text-slate-500 font-medium">{item.provider}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-black text-emerald-700 block">
                        +₹{((item.bookedCostINR ?? item.plannedCostINR) - (item.cancellationFeeINR || 0)).toLocaleString('en-IN')}
                      </span>
                      <button
                        onClick={() => toggleItemBookedStatus(item)}
                        className="mt-1 px-3 py-1 rounded-full bg-rose-600 text-white font-bold text-[10px]"
                      >
                        Cancel Now
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Sunny Pastel Horizontal Filter Carousel */}
        <div className="flex space-x-2 overflow-x-auto pb-1 text-xs scrollbar-none">
          {[
            { id: 'to_book', label: `To Book (${pendingItemsCount})` },
            { id: 'booked', label: `Booked (${bookedItemsCount})` },
            { id: 'critical', label: 'Critical Cutoff' },
            { id: 'all', label: `All (${totalItemsCount})` },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setFilterType(tab.id as any);
                setShowAllItems(false);
              }}
              className={`px-4 py-2 rounded-full whitespace-nowrap transition font-black text-xs active:scale-95 ${
                filterType === tab.id
                  ? 'glass-pill-active'
                  : 'glass-pill text-slate-700 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Minimal Photo-Free Crisp White Booking Cards */}
        <div className="space-y-4">
          {displayedBookings.map(item => {
            const status = getDeadlineStatus(item.cancellationDeadline);
            const isBooked = item.bookingStatus === 'confirmed' || item.bookingStatus === 'reserved';
            const isExpanded = expandedItemId === item.id;
            const ontoEval = item.category === 'stay' ? evaluateOntoPriceDropAndRefund(item) : null;
            const CatIcon = item.category === 'stay' ? Bed : item.category === 'flight' ? Plane : Ticket;
            const catPastel = item.category === 'stay' ? 'pastel-peach' : item.category === 'flight' ? 'pastel-sky' : 'pastel-butter';

            return (
              <div
                key={item.id}
                className="rounded-3xl p-5 glass-card hover:shadow-md transition-all duration-200 space-y-3.5"
              >
                {/* Top Status & Price Strip */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start space-x-3 min-w-0">
                    <div className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 ${catPastel}`}>
                      <CatIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                        {!isBooked ? (
                          <span className="px-2.5 py-0.5 rounded-full pastel-butter border text-[10px] font-black uppercase">
                            To Book
                          </span>
                        ) : !item.isRefundable ? (
                          <span className="px-2.5 py-0.5 rounded-full pastel-peach border text-[10px] font-black uppercase">
                            Non-Refundable
                          </span>
                        ) : (
                          <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black ${
                            status.urgency === 'critical'
                              ? 'pastel-peach animate-pulse'
                              : status.urgency === 'warning'
                              ? 'pastel-butter'
                              : 'pastel-mint'
                          }`}>
                            {status.label}
                          </span>
                        )}
                        <span className="text-[10px] font-bold text-slate-400 uppercase capitalize">
                          • {item.category}
                        </span>
                      </div>

                      <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-snug mt-1">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-500 font-semibold truncate flex items-center space-x-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-[#fa7a35] shrink-0" />
                        <span className="truncate">
                          {item.location.split(',')[0]} • {item.nightsCount && item.nightsCount > 1 ? `${item.nightsCount} Nights` : `Day ${item.dayNumber}`} • {item.provider}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-lg font-black text-slate-900 block">
                      ₹{(item.bookedCostINR ?? item.plannedCostINR).toLocaleString('en-IN')}
                    </span>
                    {item.bookedCurrency && item.bookedCurrency !== 'INR' && item.bookedCostOriginal && (
                      <span className="text-[10px] font-bold text-slate-500 block">
                        ({item.bookedCostOriginal} {item.bookedCurrency})
                      </span>
                    )}
                  </div>
                </div>

                {/* Onto Price Drop Highlight Pill */}
                {ontoEval?.status === 'REBOOK_AND_REFUND' && (
                  <div className="px-3 py-1.5 rounded-full pastel-mint border text-[11px] font-black inline-flex items-center space-x-1.5">
                    <TrendingDown className="w-3.5 h-3.5" />
                    <span>Onto Fare Radar • Save ₹{ontoEval.priceDiffINR.toLocaleString('en-IN')}</span>
                  </div>
                )}

                {/* Attached Voucher Badge */}
                {item.attachment && (
                  <div className="p-3 rounded-2xl pastel-sky border flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2 text-sky-950 text-xs font-bold truncate">
                      <Paperclip className="w-4 h-4 text-sky-700 shrink-0" />
                      <span className="truncate">{item.attachment.fileName}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveViewingAttachment(item.attachment!)}
                      className="px-3 py-1 rounded-full glass-pill-active text-[11px] font-black shrink-0 flex items-center space-x-1 transition"
                    >
                      <Eye className="w-3 h-3" />
                      <span>View</span>
                    </button>
                  </div>
                )}

                {/* Quick Action Bar */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono text-xs text-slate-500 font-semibold">
                    Ref: {vaultSecurity.hideSensitive 
                      ? (item.confirmationNumber ? '••••••' + item.confirmationNumber.slice(-3) : 'Pending')
                      : (item.confirmationNumber || 'Pending')}
                  </span>

                  <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                    {item.passId && onOpenPass && (
                      <button
                        type="button"
                        onClick={() => onOpenPass(item.passId!)}
                        className="text-sky-900 font-black flex items-center space-x-1 text-[11px] pastel-sky border px-2.5 py-1 rounded-full transition active:scale-95"
                      >
                        <QrCode className="w-3 h-3" />
                        <span>Pass</span>
                      </button>
                    )}

                    <button
                      onClick={() => toggleItemBookedStatus(item)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-black flex items-center space-x-1 transition active:scale-95 border ${
                        isBooked ? 'pastel-mint' : 'pastel-butter'
                      }`}
                    >
                      {isBooked ? <Check className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      <span>{isBooked ? 'Booked' : 'To Book'}</span>
                    </button>

                    <button
                      onClick={() => openImporterFor(item)}
                      className="px-2.5 py-1 rounded-full glass-pill text-slate-800 font-bold text-[11px] flex items-center space-x-1 active:scale-95 transition"
                      title="Upload Ticket Voucher & Cancellation Policy"
                    >
                      <Upload className="w-3 h-3 text-[#fa7a35]" />
                      <span>Terms</span>
                    </button>

                    <button
                      onClick={() => setExpandedItemId(isExpanded ? null : item.id)}
                      className="text-slate-700 hover:text-slate-900 font-black flex items-center space-x-0.5 text-[11px] px-1.5 py-1"
                    >
                      <span>{isExpanded ? 'Hide' : 'Policy'}</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {/* Onto Price Drop & Refund Evaluation Card for Stays */}
                {item.category === 'stay' && isBooked && (
                  <OntoPriceRadarCard 
                    item={item} 
                    onUpdateItem={updateBooking} 
                    onEditItem={() => openImporterFor(item)}
                  />
                )}

                {/* Collapsible Details */}
                {isExpanded && (
                  <div className="p-4 rounded-2xl glass-subcard space-y-2 text-xs text-slate-700 font-medium animate-in fade-in">
                    <p>
                      <strong className="text-slate-900">Cancellation Policy:</strong>{' '}
                      {!isBooked ? (
                        <span className="text-[#c2410c] font-bold">
                          Not booked yet — cancellation terms will apply once reserved.
                        </span>
                      ) : (
                        item.refundPolicy
                      )}
                    </p>
                    {isBooked && item.cancellationDeadline && (
                      <p className="text-slate-600">
                        <strong className="text-slate-900">Cutoff:</strong> {new Date(item.cancellationDeadline).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    )}
                    {item.emergencyContact && (
                      <p className="text-sky-800 font-bold">Emergency Helpline: {item.emergencyContact}</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* "View All" toggle */}
        {filteredBookings.length > 3 && (
          <div className="text-center pt-1">
            <button
              onClick={() => setShowAllItems(!showAllItems)}
              className="px-6 py-3 rounded-full glass-pill text-slate-800 font-black text-xs transition active:scale-95"
            >
              {showAllItems ? 'Show Top 3 Items' : `View All ${filteredBookings.length} Bookings`}
            </button>
          </div>
        )}

        {/* Compact Schengen Visa Milestone Card */}
        <div className="p-5 sm:p-6 rounded-3xl glass-card space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-full pastel-sky border flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                  Schengen Visa Milestone
                </h3>
                <p className="text-xs text-slate-500 font-semibold">
                  VFS: {new Date(visaState.vfsAppointmentDate).toLocaleDateString('en-GB')} • Decision Safe: {new Date(visaState.decisionDeadlineDate).toLocaleDateString('en-GB')}
                </p>
              </div>
            </div>
            
            <button
              onClick={() => setShowVisaDetails(!showVisaDetails)}
              className="p-2 rounded-full bg-slate-100 text-slate-700 hover:text-slate-900"
            >
              {showVisaDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>

          {showVisaDetails && (
            <div className="space-y-2 pt-2 border-t border-slate-100 animate-in fade-in">
              {visaState.checklists.map(chk => (
                <button
                  key={chk.id}
                  onClick={() => toggleTaskCompleted(chk.id)}
                  className="w-full p-3 rounded-2xl text-left text-xs flex items-center space-x-3 glass-subcard hover:bg-slate-100/70"
                >
                  {chk.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <div className="w-5 h-5 rounded-full border-2 border-slate-300 shrink-0" />
                  )}
                  <span className={`text-xs flex-1 ${chk.completed ? 'line-through text-slate-400 font-medium' : 'font-bold text-slate-900'}`}>
                    {chk.task}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Self-Upload & Refundability Terms Modal */}
      {isImporterOpen && selectedItemToImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 sm:p-5 animate-in fade-in">
          <div className="glass-card-elevated rounded-[2.2rem] w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 sm:p-7 text-slate-900 shadow-2xl relative">
            <button
              onClick={() => setIsImporterOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-full text-slate-500 hover:text-slate-900 bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-2.5 text-[#fa7a35] mb-1">
              <Sparkles className="w-5 h-5" />
              <h3 className="text-base sm:text-lg font-black text-slate-900">Upload Voucher & Update Terms</h3>
            </div>
            <p className="text-xs text-slate-500 mb-3 font-semibold">
              Updating <strong className="text-slate-900">{selectedItemToImport.title}</strong>
            </p>

            {/* Document Role Clarification Banner */}
            <div className="p-3 mb-4 rounded-2xl pastel-sky border text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <FileText className="w-4 h-4 shrink-0" />
                <span>
                  <strong>Financial Voucher / Invoice:</strong> Records cost paid, cancellation deadlines & refund terms.
                </span>
              </div>
              {selectedItemToImport?.passId && onOpenPass && (
                <button
                  type="button"
                  onClick={() => {
                    const passId = selectedItemToImport.passId!;
                    setIsImporterOpen(false);
                    onOpenPass(passId);
                  }}
                  className="text-slate-900 font-black flex items-center space-x-1 shrink-0 bg-white px-2.5 py-1 rounded-full border border-sky-200 text-[10px] active:scale-95 transition"
                >
                  <QrCode className="w-3 h-3 text-[#fa7a35]" />
                  <span>Go to Wallet Pass →</span>
                </button>
              )}
            </div>

            {importStatus && (
              <div className="p-3.5 mb-4 rounded-2xl pastel-mint border text-xs font-bold flex items-center space-x-2 animate-in fade-in">
                <Check className="w-4 h-4 shrink-0" />
                <span>{importStatus}</span>
              </div>
            )}

            {/* Extracted Details Notice from PDF */}
            {extractedNotice && (
              <div className="p-4 mb-4 rounded-2xl pastel-mint border text-xs space-y-1.5 animate-in fade-in">
                <div className="flex items-center space-x-1.5 font-black">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>Voucher PDF Data Extracted Successfully!</span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] font-semibold">
                  {extractedNotice.detectedProvider && (
                    <div>Provider: <strong className="text-slate-900">{extractedNotice.detectedProvider}</strong></div>
                  )}
                  {extractedNotice.detectedPriceINR && (
                    <div>Amount: <strong className="text-slate-900">₹{extractedNotice.detectedPriceINR.toLocaleString('en-IN')}</strong></div>
                  )}
                  {extractedNotice.detectedPNR && (
                    <div>Ref / PNR: <strong className="font-mono text-slate-900">{extractedNotice.detectedPNR}</strong></div>
                  )}
                  {extractedNotice.detectedCheckInDate && (
                    <div>Date: <strong className="text-slate-900">{extractedNotice.detectedCheckInDate}</strong></div>
                  )}
                </div>
              </div>
            )}

            {/* Date Sanity Check Discrepancy Alert */}
            {dateDiscrepancy && (
              <div className="p-4 mb-4 rounded-2xl pastel-butter border text-xs space-y-3 animate-in fade-in">
                <div className="flex items-center space-x-2 font-black">
                  <AlertTriangle className="w-5 h-5 text-[#fa7a35] shrink-0" />
                  <span className="text-sm">Date Sanity Check: Voucher Date Discrepancy</span>
                </div>
                
                <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-white border border-amber-200">
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">Document Voucher Date</span>
                    <span className="font-mono font-black text-rose-700 text-xs">{dateDiscrepancy.voucherDate}</span>
                    {dateDiscrepancy.targetDayNumber && (
                      <span className="text-[10px] text-slate-600 font-bold block">
                        Day {dateDiscrepancy.targetDayNumber}: {dateDiscrepancy.targetDayTitle}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">Current Booking Schedule</span>
                    <span className="font-mono font-black text-slate-900 text-xs">{dateDiscrepancy.bookingDate}</span>
                    <span className="text-[10px] text-slate-600 font-bold block">
                      Day {selectedItemToImport.dayNumber}: {selectedItemToImport.title}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] font-semibold leading-relaxed">
                  The voucher date differs from your current planned itinerary. Choose how you would like to proceed:
                </p>

                <div className="space-y-1.5 pt-1">
                  {dateDiscrepancy.targetDayNumber && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedItemToImport(prev => prev ? {
                          ...prev,
                          date: dateDiscrepancy.voucherDate,
                          dayNumber: dateDiscrepancy.targetDayNumber!,
                        } : null);
                        setDateDiscrepancy(null);
                      }}
                      className="w-full py-2.5 px-3 rounded-full glass-pill-active font-black text-xs transition active:scale-95 flex items-center justify-center space-x-1.5"
                    >
                      <Check className="w-4 h-4" />
                      <span>Align Booking to Voucher Date (Move to Day {dateDiscrepancy.targetDayNumber})</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setDateDiscrepancy(null)}
                    className="w-full py-2 px-3 rounded-full bg-white text-slate-800 font-bold text-xs border border-amber-200 transition"
                  >
                    Keep Existing Itinerary Date ({dateDiscrepancy.bookingDate})
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsImporterOpen(false);
                      setDateDiscrepancy(null);
                    }}
                    className="w-full py-1.5 px-3 text-slate-500 hover:text-rose-700 font-bold text-[11px] transition text-center"
                  >
                    Stop Upload & Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-4 text-xs">
              {/* Hotel / Booking Name & Dates Section */}
              <div className="p-4 rounded-2xl glass-subcard space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-slate-900 font-black text-xs uppercase tracking-wider">
                    {selectedItemToImport.category === 'stay' ? 'Hotel / Accommodation Name' : 'Booking Name'}
                  </label>
                  <span className="text-[10px] font-bold pastel-sky px-2 py-0.5 rounded-full border">
                    Onto Fare Radar
                  </span>
                </div>
                <input
                  type="text"
                  value={importTitle}
                  onChange={e => setImportTitle(e.target.value)}
                  placeholder="e.g. Hotel Malte Opera Paris"
                  className="w-full glass-input rounded-xl px-3.5 py-2.5 font-black text-sm focus:outline-hidden focus:ring-2 focus:ring-[#fa7a35]"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <label className="text-slate-600 font-bold text-[11px] block mb-1">
                      City / Location
                    </label>
                    <input
                      type="text"
                      value={importLocation}
                      onChange={e => setImportLocation(e.target.value)}
                      placeholder="e.g. Paris, France"
                      className="w-full glass-input rounded-xl px-3 py-2 font-semibold text-xs focus:outline-hidden focus:ring-2 focus:ring-[#fa7a35]"
                    />
                  </div>

                  {selectedItemToImport.category === 'stay' && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-slate-600 font-bold text-[11px] block mb-1">
                          Check-In Date
                        </label>
                        <input
                          type="date"
                          value={importCheckInDate}
                          onChange={e => setImportCheckInDate(e.target.value)}
                          className="w-full glass-input rounded-xl px-2.5 py-2 font-bold text-xs focus:outline-hidden focus:ring-2 focus:ring-[#fa7a35]"
                        />
                      </div>
                      <div>
                        <label className="text-slate-600 font-bold text-[11px] block mb-1">
                          Check-Out Date
                        </label>
                        <input
                          type="date"
                          value={importCheckOutDate}
                          onChange={e => setImportCheckOutDate(e.target.value)}
                          className="w-full glass-input rounded-xl px-2.5 py-2 font-bold text-xs focus:outline-hidden focus:ring-2 focus:ring-[#fa7a35]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 1. Document Attachment / Existing Voucher */}
              <div className="space-y-2">
                <label className="text-slate-900 font-black text-xs uppercase tracking-wider block">
                  Booking Voucher File
                </label>

                {draftAttachment ? (
                  <div className="p-4 rounded-2xl pastel-mint border space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <FileCheck className="w-5 h-5 text-emerald-700 shrink-0" />
                        <div className="truncate">
                          <span className="text-xs font-black block truncate text-slate-900">
                            {draftAttachment.fileName}
                          </span>
                          <span className="text-[10px] text-emerald-800 block">
                            {(draftAttachment.fileSize / 1024).toFixed(1)} KB • Stored encrypted on device
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setActiveViewingAttachment(draftAttachment)}
                          className="px-2.5 py-1.5 rounded-full bg-white border border-emerald-200 text-slate-900 text-[11px] font-black flex items-center space-x-1 transition"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#fa7a35]" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraftAttachment(null)}
                          className="px-2.5 py-1.5 rounded-full bg-white/80 text-slate-700 text-[11px] font-bold transition"
                        >
                          Replace
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl pastel-sky border-2 border-dashed border-sky-300 text-center transition">
                    <Upload className="w-6 h-6 text-[#fa7a35] mx-auto mb-1.5" />
                    <span className="font-bold text-slate-900 block text-xs">
                      Attach Booking PDF or Voucher Image
                    </span>
                    <span className="text-[10px] text-slate-600 block mt-0.5">
                      Extracts price, dates, hotel name & cancellation policy automatically
                    </span>
                    <input
                      type="file"
                      accept="application/pdf,image/*"
                      onChange={e => handleFileChange(e.target.files?.[0] || null)}
                      className="w-full text-slate-600 text-xs mt-2"
                    />
                  </div>
                )}

                {isParsingPdf && (
                  <div className="p-3 rounded-2xl pastel-sky border text-xs font-bold flex items-center space-x-2 animate-pulse">
                    <Loader2 className="w-4 h-4 animate-spin text-[#fa7a35]" />
                    <span>Extracting details from PDF document...</span>
                  </div>
                )}

                {extractedNotice?.rawText && (
                  <div className="pt-0.5">
                    <button
                      type="button"
                      onClick={() => setShowRawExtractedText(!showRawExtractedText)}
                      className="text-[11px] font-bold text-[#fa7a35] underline underline-offset-2 flex items-center space-x-1"
                    >
                      <span>{showRawExtractedText ? '▲ Hide Extracted Document Text' : '🔍 Inspect Extracted PDF Text'}</span>
                    </button>
                    {showRawExtractedText && (
                      <div className="mt-2 p-3 rounded-2xl bg-slate-900 text-slate-100 font-mono text-[10px] max-h-40 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                        {extractedNotice.rawText}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 2. Cancellation Policy Toggle */}
              <div className="p-4 rounded-2xl glass-subcard space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-slate-900 font-black text-xs uppercase tracking-wider">
                    Cancellation Policy
                  </label>
                  <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                    importIsRefundable 
                      ? 'pastel-mint' 
                      : 'pastel-peach'
                  }`}>
                    {importIsRefundable ? 'Free Cancellation' : 'Non-Refundable (Default)'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-slate-200/80">
                  <button
                    type="button"
                    onClick={() => {
                      setImportIsRefundable(false);
                      setImportRefundPolicy('Non-refundable booking');
                    }}
                    className={`py-2 px-3 rounded-full font-black text-xs transition flex items-center justify-center space-x-1.5 ${
                      !importIsRefundable
                        ? 'bg-white text-rose-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span>🔒 Non-Refundable</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setImportIsRefundable(true);
                      if (!importCancellationDeadline) {
                        applyDeadlinePreset(3);
                      }
                      if (!importRefundPolicy || importRefundPolicy === 'Non-refundable booking') {
                        setImportRefundPolicy('Free cancellation until cutoff date');
                      }
                    }}
                    className={`py-2 px-3 rounded-full font-black text-xs transition flex items-center justify-center space-x-1.5 ${
                      importIsRefundable
                        ? 'bg-white text-emerald-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Free Cancellation</span>
                  </button>
                </div>

                {importIsRefundable ? (
                  <div className="space-y-3 pt-2 animate-in fade-in">
                    <div>
                      <label className="text-slate-700 font-bold text-xs flex items-center space-x-1 mb-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#fa7a35]" />
                        <span>Free Cancellation Until (Cutoff Date & Time):</span>
                      </label>
                      <input
                        type="datetime-local"
                        value={importCancellationDeadline}
                        onChange={e => setImportCancellationDeadline(e.target.value)}
                        className="w-full glass-input rounded-2xl px-3.5 py-2.5 font-bold text-xs"
                      />
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">
                        Quick Cutoff Presets (Relative to travel on {selectedItemToImport.date}):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {[1, 3, 7, 14].map(days => (
                          <button
                            key={days}
                            type="button"
                            onClick={() => applyDeadlinePreset(days)}
                            className="px-3 py-1 rounded-full glass-pill font-bold text-[11px] active:scale-95 transition"
                          >
                            {days === 1 ? '24h Prior' : `${days} Days Prior`}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-slate-700 font-bold text-xs block mb-1">
                        Refund Policy Notes:
                      </label>
                      <input
                        type="text"
                        value={importRefundPolicy}
                        onChange={e => setImportRefundPolicy(e.target.value)}
                        placeholder="e.g. Free cancellation until cutoff, 100% refund"
                        className="w-full glass-input rounded-2xl px-3.5 py-2 font-semibold text-xs"
                      />
                    </div>

                    <div className="p-3 rounded-xl pastel-mint border text-[11px] font-bold flex items-center space-x-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>
                        Protected: ₹{(Number(importBookedCostINR) || selectedItemToImport.plannedCostINR).toLocaleString('en-IN')} will be counted under 100% Refundable.
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl pastel-peach border text-xs font-semibold space-y-1 animate-in fade-in">
                    <p className="font-bold flex items-center space-x-1.5">
                      <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
                      <span>Marked as 100% Non-Refundable</span>
                    </p>
                    <p className="text-[11px]">
                      ₹{(Number(importBookedCostINR) || selectedItemToImport.plannedCostINR).toLocaleString('en-IN')} will be tracked under Non-Refundable Risk.
                    </p>
                  </div>
                )}
              </div>

              {/* 3. Pricing, Currency & Forex Converter */}
              <div className="space-y-3">
                <div className="p-4 rounded-2xl pastel-butter border space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider flex items-center space-x-1.5">
                      <RefreshCw className="w-3.5 h-3.5 text-[#fa7a35]" />
                      <span>Currency & Forex Converter</span>
                    </span>
                    {importCurrency !== 'INR' && (
                      <span className="text-[10px] font-bold bg-white px-2 py-0.5 rounded-full border border-amber-200">
                        1 {importCurrency} = ₹{importExchangeRate}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-1">Currency</label>
                      <select
                        value={importCurrency}
                        onChange={e => {
                          const curr = e.target.value as 'INR' | 'EUR' | 'CHF';
                          setImportCurrency(curr);
                          const r = curr === 'EUR' ? (exchangeRates.EUR || 106.25) : (curr === 'CHF' ? (exchangeRates.CHF || 110.50) : 1);
                          setImportExchangeRate(r);
                          if (typeof importOriginalAmount === 'number' && importOriginalAmount > 0) {
                            if (curr === 'INR') {
                              setImportBookedCostINR(importOriginalAmount);
                            } else {
                              setImportBookedCostINR(Math.round(importOriginalAmount * r));
                            }
                          }
                        }}
                        className="w-full glass-input rounded-xl px-2.5 py-2 font-bold text-xs"
                      >
                        <option value="EUR">EUR (€)</option>
                        <option value="CHF">CHF (Fr)</option>
                        <option value="INR">INR (₹)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-1">
                        Original ({importCurrency})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={importOriginalAmount}
                        onChange={e => {
                          const orig = e.target.value === '' ? '' : Number(e.target.value);
                          setImportOriginalAmount(orig);
                          if (orig !== '' && typeof orig === 'number' && importCurrency !== 'INR') {
                            setImportBookedCostINR(Math.round(orig * importExchangeRate));
                          } else if (orig !== '' && typeof orig === 'number' && importCurrency === 'INR') {
                            setImportBookedCostINR(orig);
                          }
                        }}
                        placeholder="e.g. 875"
                        className="w-full glass-input rounded-xl px-2.5 py-2 font-black text-xs"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-1">
                        Rate (₹/{importCurrency})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        disabled={importCurrency === 'INR'}
                        value={importCurrency === 'INR' ? 1 : importExchangeRate}
                        onChange={e => {
                          const r = e.target.value === '' ? 0 : Number(e.target.value);
                          setImportExchangeRate(r);
                          if (typeof importOriginalAmount === 'number' && importOriginalAmount > 0 && importCurrency !== 'INR') {
                            setImportBookedCostINR(Math.round(importOriginalAmount * r));
                          }
                        }}
                        className={`w-full glass-input rounded-xl px-2.5 py-2 font-bold text-xs ${
                          importCurrency === 'INR' ? 'opacity-50 cursor-not-allowed' : ''
                        }`}
                      />
                    </div>
                  </div>

                  {importCurrency === 'EUR' && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[10px] text-slate-600 font-bold">Presets:</span>
                      {[
                        { rate: 106.25, label: '₹106.25 (Live Market)' },
                        { rate: 108.0, label: '₹108.00 (Card Forex)' },
                        { rate: 91.5, label: '₹91.50 (Excel Plan)' },
                      ].map(p => (
                        <button
                          key={p.rate}
                          type="button"
                          onClick={() => {
                            setImportExchangeRate(p.rate);
                            if (typeof importOriginalAmount === 'number' && importOriginalAmount > 0) {
                              setImportBookedCostINR(Math.round(importOriginalAmount * p.rate));
                            }
                          }}
                          className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] border transition ${
                            importExchangeRate === p.rate
                              ? 'glass-pill-active'
                              : 'bg-white text-slate-800 border-amber-200 hover:bg-amber-50'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {importCurrency === 'CHF' && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[10px] text-slate-600 font-bold">Presets:</span>
                      {[
                        { rate: 110.5, label: '₹110.50 (Live Market)' },
                        { rate: 112.0, label: '₹112.00 (Card Forex)' },
                        { rate: 94.0, label: '₹94.00 (Excel Plan)' },
                      ].map(p => (
                        <button
                          key={p.rate}
                          type="button"
                          onClick={() => {
                            setImportExchangeRate(p.rate);
                            if (typeof importOriginalAmount === 'number' && importOriginalAmount > 0) {
                              setImportBookedCostINR(Math.round(importOriginalAmount * p.rate));
                            }
                          }}
                          className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] border transition ${
                            importExchangeRate === p.rate
                              ? 'glass-pill-active'
                              : 'bg-white text-slate-800 border-amber-200 hover:bg-amber-50'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {importOriginalAmount !== '' && importCurrency !== 'INR' && (
                    <div className="text-[11px] font-bold bg-white p-2.5 rounded-xl border border-amber-200 flex items-center justify-between">
                      <span className="text-slate-600">Calculated Value:</span>
                      <span className="font-mono font-black text-xs text-slate-900">
                        {importOriginalAmount} {importCurrency} × ₹{importExchangeRate} = ₹{(Number(importBookedCostINR) || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}

                  {importCurrency !== 'INR' && (
                    <label className="flex items-center space-x-2 pt-1 text-[11px] text-slate-700 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveRateAsDefault}
                        onChange={e => setSaveRateAsDefault(e.target.checked)}
                        className="rounded text-[#fa7a35] focus:ring-[#fa7a35]"
                      />
                      <span>Save this {importCurrency} rate (₹{importExchangeRate}) as default</span>
                    </label>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-700 block mb-1 font-bold text-xs">
                      Confirmed Cost (INR):
                    </label>
                    <input
                      type="number"
                      value={importBookedCostINR}
                      onChange={e => {
                        const val = e.target.value === '' ? '' : Number(e.target.value);
                        setImportBookedCostINR(val);
                        if (typeof val === 'number' && typeof importOriginalAmount === 'number' && importOriginalAmount > 0 && importCurrency !== 'INR') {
                          const effRate = Number((val / importOriginalAmount).toFixed(2));
                          setImportExchangeRate(effRate);
                        }
                      }}
                      placeholder="e.g. 92969"
                      className="w-full glass-input rounded-2xl px-3.5 py-2.5 font-black text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 block mb-1 font-bold text-xs">
                      Booking PNR / Ref:
                    </label>
                    <input
                      type="text"
                      value={importPNR}
                      onChange={e => setImportPNR(e.target.value)}
                      placeholder="e.g. EY849201"
                      className="w-full glass-input rounded-2xl px-3.5 py-2.5 font-mono font-bold text-xs uppercase"
                    />
                  </div>
                </div>

                {candidateAmounts.length > 0 && (
                  <div className="p-3 rounded-2xl pastel-sky border space-y-1.5 animate-in fade-in">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider block">
                      Amounts Detected in Document (Tap to Apply):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {candidateAmounts.map((cand, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setImportBookedCostINR(cand.amountINR);
                            if (cand.currency) {
                              setImportCurrency(cand.currency);
                              setImportOriginalAmount(cand.originalAmount);
                              const r = cand.currency === 'EUR' ? (exchangeRates.EUR || 106.25) : (cand.currency === 'CHF' ? (exchangeRates.CHF || 110.50) : 1);
                              setImportExchangeRate(r);
                            }
                          }}
                          className={`px-3 py-1.5 rounded-full font-bold text-xs transition active:scale-95 border flex items-center space-x-1.5 ${
                            (importBookedCostINR === cand.amountINR || (typeof importOriginalAmount === 'number' && importOriginalAmount === cand.originalAmount))
                              ? 'glass-pill-active shadow-xs'
                              : 'bg-white text-slate-900 border-sky-200'
                          }`}
                        >
                          <span className="font-black">₹{cand.amountINR.toLocaleString('en-IN')}</span>
                          <span className="text-[10px] uppercase font-bold opacity-80">{cand.label}</span>
                          {cand.currency !== 'INR' && (
                            <span className="opacity-80 text-[10px]">({cand.originalAmount} {cand.currency})</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Optional Text Paste */}
              <div>
                <label className="text-slate-700 block mb-1 font-bold text-xs">
                  Or Paste Confirmation Email / SMS Text:
                </label>
                <textarea
                  rows={2}
                  value={pastedEmailText}
                  onChange={e => {
                    const text = e.target.value;
                    setPastedEmailText(text);
                    const parsed = parseBookingText(text);
                    if (parsed.detectedPNR) setImportPNR(parsed.detectedPNR);
                    if (parsed.detectedPriceINR) setImportBookedCostINR(parsed.detectedPriceINR);
                    if (parsed.detectedIsRefundable !== undefined) setImportIsRefundable(parsed.detectedIsRefundable);
                    if (parsed.detectedCancellationDeadline) setImportCancellationDeadline(parsed.detectedCancellationDeadline.slice(0, 16));
                    if (parsed.detectedRefundPolicy) setImportRefundPolicy(parsed.detectedRefundPolicy);
                  }}
                  placeholder="Paste email with PNR, amount, or cancellation dates..."
                  className="w-full glass-input rounded-2xl p-3 text-xs"
                />
              </div>

              {/* 5. Action Buttons */}
              <div className="flex items-center space-x-3 pt-2">
                <button
                  type="button"
                  onClick={handleParseAndSaveImport}
                  className="flex-1 py-3.5 rounded-full glass-pill-active font-black text-xs active:scale-95 transition flex items-center justify-center space-x-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Save Booking & Terms</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsImporterOpen(false)}
                  className="px-5 py-3.5 rounded-full glass-pill text-slate-700 font-bold text-xs active:scale-95 transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Document Viewer Modal */}
      <DocumentViewerModal
        attachment={activeViewingAttachment}
        onClose={() => setActiveViewingAttachment(null)}
        titlePrefix="Financial Booking Voucher"
      />
    </div>
  );
};
