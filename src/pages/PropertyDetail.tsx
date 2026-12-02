// src/pages/PropertyDetail.tsx
import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { 
  MapPinIcon, 
  CalendarIcon,
  DocumentTextIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CameraIcon,
  ArrowTopRightOnSquareIcon,
  PhoneIcon,
  EnvelopeIcon
} from '@heroicons/react/24/outline';
import { apimoService, Property, isSoldStatus } from '../services/apimoService';
import propertyStatsService from '../services/propertyStatsService';
import PropertyCard from '../components/PropertyCard';
import { useCurrency } from '../hooks/useCurrency';
import SEO from '../components/SEO/SEO';
import ImageGalleryModal from '../components/ImageGalleryModal';
import ReservationCalendar from '../components/ReservationCalendar';
import { DateRange } from 'react-day-picker';
import { format, differenceInCalendarDays } from 'date-fns';

const PropertyDetail: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const currentLanguage = i18n.language;
  const { format: formatPrice } = useCurrency();
  const [property, setProperty] = useState<Property | null>(null);
  const [similarProperties, setSimilarProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryInitialIndex, setGalleryInitialIndex] = useState(0);
  const [reservationSaved, setReservationSaved] = useState(false);
  const isPlaying = true;
  const viewTrackedRef = useRef(false);
  const [heroStatIndex, setHeroStatIndex] = useState(0);
  const heroStatsTimerRef = useRef<number | null>(null);
  const heroStatPausedRef = useRef(false);

  // Track click interactions
  const trackClick = () => {
    if (property && property.id) {
      propertyStatsService.trackStat(property.id, 'clicks', 1).catch(error => {
        console.error('Failed to track click:', error);
      });
    }
  };

  useEffect(() => {
    const trackPropertyViewWithRetry = async (propertyId: number, maxAttempts: number = 3): Promise<boolean> => {
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        console.log(`[Stats] Tracking view for property ${propertyId} (attempt ${attempt}/${maxAttempts})`);
        const trackResult = await propertyStatsService.trackStat(propertyId, 'views', 1);

        if (trackResult) {
          console.log('✅ View tracked successfully:', trackResult);
          return true;
        }

        if (attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 350 * attempt));
        }
      }

      return false;
    };

    const fetchPropertyData = async () => {
      if (!id) return;
      
      setLoading(true);
      try {
        // Fetch the property list once and reuse it for both the detail data and similar items.
        const { properties: allProperties } = await apimoService.getProperties({ limit: 1000 }, t, currentLanguage);
        const propertyData = allProperties.find(p => p.id === Number(id)) || null;
        setProperty(propertyData);

        // Track the view only once per property visit
        if (propertyData && propertyData.id && !viewTrackedRef.current) {
          try {
            const trackedSuccessfully = await trackPropertyViewWithRetry(propertyData.id);
            viewTrackedRef.current = trackedSuccessfully;

            if (!trackedSuccessfully) {
              console.warn(`⚠️ Failed to track view for property ${propertyData.id} after retries`);
            }
          } catch (trackError) {
            viewTrackedRef.current = false;
            console.error('⚠️ Failed to track view:', trackError);
            // Don't fail the page load if stats tracking fails
          }
        }

        // Get similar properties (same type, different id, limit to 3)
        if (propertyData) {
          const similar = allProperties
            .filter(p => p.type === propertyData.type && p.id !== propertyData.id)
            .slice(0, 3);
          setSimilarProperties(similar);
        }
      } catch (error) {
        console.error('Error fetching property details:', error);
      } finally {
        setLoading(false);
      }
    };

    // Reset the tracking flag when the property ID changes
    viewTrackedRef.current = false;
    fetchPropertyData();
  }, [id, t, currentLanguage]);

  // Carousel autoplay effect
  useEffect(() => {
    let slideInterval: NodeJS.Timeout;
    if (isPlaying && property && property.images.length > 1) {
      slideInterval = setInterval(() => {
        setActiveImage(prev => (prev + 1) % property.images.length);
      }, 5000);
    }
    return () => clearInterval(slideInterval);
  }, [isPlaying, property]);

  // Quick stats loop carousel autoplay (smartphone only)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const tick = () => setHeroStatIndex(prev => (prev + 1) % 5);
    const startTimer = () => {
      if (heroStatsTimerRef.current) return;
      heroStatsTimerRef.current = window.setInterval(tick, 3500);
    };
    const stopTimer = () => {
      if (heroStatsTimerRef.current) {
        window.clearInterval(heroStatsTimerRef.current);
        heroStatsTimerRef.current = null;
      }
    };
    const apply = () => {
      if (mq.matches && !heroStatPausedRef.current) startTimer();
      else {
        stopTimer();
        if (!mq.matches) setHeroStatIndex(0);
      }
    };
    apply();
    const onChange = () => {
      heroStatPausedRef.current = false;
      apply();
    };
    mq.addEventListener('change', onChange);
    return () => {
      stopTimer();
      mq.removeEventListener('change', onChange);
    };
  }, []);

  const heroStatPause = () => {
    heroStatPausedRef.current = true;
    if (heroStatsTimerRef.current) {
      window.clearInterval(heroStatsTimerRef.current);
      heroStatsTimerRef.current = null;
    }
  };
  const heroStatGo = (index: number) => setHeroStatIndex(index);
  const heroStatPrev = () => setHeroStatIndex(prev => (prev - 1 + 5) % 5);
  const heroStatNext = () => setHeroStatIndex(prev => (prev + 1) % 5);

  const nextImage = () => {
    if (!property) return;
    trackClick();
    setActiveImage(prev => (prev + 1) % property.images.length);
  };

  const prevImage = () => {
    if (!property) return;
    trackClick();
    setActiveImage(prev => (prev - 1 + property.images.length) % property.images.length);
  };

  const openGallery = (initialIndex: number = 0) => {
    trackClick();
    setGalleryInitialIndex(initialIndex);
    setGalleryOpen(true);
  };

  const handleReserve = (range: DateRange | undefined, guests: number) => {
    if (!range?.from || !range?.to || !property) return;
    
    const startDate = format(range.from, 'yyyy-MM-dd');
    const endDate = format(range.to, 'yyyy-MM-dd');
    const nights = Math.max(1, differenceInCalendarDays(range.to, range.from));
    const totalPrice = nights * (property.price || 0);
    
    // Show success notification
    setReservationSaved(true);
    
    // Track the interaction
    trackClick();

    // Redirect after a short delay to let the user see the notification
    setTimeout(() => {
      const titleParam = encodeURIComponent(property.title || '');
      navigate(`/contact?type=reservation&property=${property.reference || property.id}&propertyTitle=${titleParam}&startDate=${startDate}&endDate=${endDate}&guests=${guests}&reservationNights=${nights}&pricePerNight=${property.price || 0}&reservationTotal=${totalPrice}&priceCurrency=${encodeURIComponent(property.currency || 'EUR')}`);
    }, 1500);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-[#023927]"></div>
          <p className="mt-4 text-gray-600">{t('common.loading') || 'Chargement...'}</p>
        </div>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-inter text-gray-900 mb-4">Propriété non trouvée</h2>
          <Link to="/properties" className="text-[#023927] hover:underline">
            Retour aux propriétés
          </Link>
        </div>
      </div>
    );
  }

  const isExclusiveProperty = Number(property.agreementType) === 3;

  // Apimo descriptions use \r\n\r\n between paragraphs - preserve them on the page
  const descriptionParagraphs = property.description
    ? property.description.split(/\r?\n+/).map((p) => p.trim()).filter(Boolean)
    : [];

  const heroStats = [
    { value: property.surface > 0 ? `${property.surface} m²` : '—', label: t('propertyDetail.stats.surface') },
    { value: property.landSurface ? `${property.landSurface} m²` : '—', label: t('propertyDetail.stats.land') },
    { value: property.rooms ?? 0, label: t('propertyDetail.stats.rooms') },
    { value: property.floors ?? 0, label: t('propertyDetail.stats.floors') },
    { value: property.yearBuilt || '—', label: t('propertyDetail.stats.year') }
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Reservation Saved Notification */}
      {reservationSaved && (
        <div className="fixed top-24 left-1/2 transform -translate-x-1/2 z-[100] w-full max-w-md px-4 pointer-events-none">
          <div className="bg-[#023927] text-white p-4 shadow-2xl flex items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="bg-white/20 p-2 rounded-full">
              <CalendarIcon className="w-6 h-6" />
            </div>
            <div>
              <p className="font-inter font-medium">
                {t('propertyDetail.reservation.savedTitle') || 'Sélection enregistrée !'}
              </p>
              <p className="text-xs text-white/80">
                {t('propertyDetail.reservation.savedSubtitle') || 'Redirection vers le formulaire de contact...'}
              </p>
            </div>
          </div>
        </div>
      )}

      <SEO 
        title={property.title}
        description={`${property.description?.substring(0, 155)}... | ${property.location} - ${property.surface}m² - ${property.rooms ?? 0} pièces`}
        keywords={`${property.location}, immobilier ${property.location}, ${property.type === 'buy' ? 'vente' : 'location'} ${property.location}, ${property.rooms ?? 0} pièces ${property.location}`}
        image={property.images[0]}
        url={`/properties/${property.id}`}
        type="product"
        property={{
          price: property.price,
          currency: property.currency,
          rooms: property.rooms,
          bedrooms: property.bedrooms,
          bathrooms: property.bathrooms,
          area: property.surface,
          location: property.location,
          type: property.type
        }}
      />
      {/* HERO SECTION - Includes carousel and stats bar */}
      <div className="h-[70vh] sm:h-screen flex flex-col">
        {/* HERO CAROUSEL */}
        <section className="relative flex-1 overflow-hidden bg-white">
          {/* Background Carousel — clears fixed header on all sizes */}
          <div className="absolute inset-0 mt-20 sm:mt-24 md:mt-28 lg:mt-32">
          {property.images.map((image, index) => (
            <div
              key={index}
              className={`absolute inset-0 transition-opacity duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                activeImage === index ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {/* Blurred background — subtle, neutral, no green tint */}
              <div
                className="hidden sm:block absolute inset-0 bg-center bg-cover filter blur-[22px] scale-[1.04] brightness-[0.72] z-0"
                style={{ backgroundImage: `url(${image})` }}
              />

              {/* Main image */}
              <div
                className="relative z-10 w-full h-full flex items-center justify-center cursor-pointer"
                onClick={() => openGallery(index)}
              >
                <img
                  src={image}
                  alt={`${property.title} - Vue ${index + 1}`}
                  className="w-full h-full object-cover sm:object-contain object-center"
                  loading={index === 0 ? 'eager' : 'lazy'}
                />
              </div>

              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent z-20"></div>
              <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-transparent z-20 pointer-events-none" />
            </div>
          ))}
        </div>

        <button
          onClick={() => openGallery(activeImage)}
          className="absolute top-[104px] sm:top-[216px] right-2 sm:right-4 md:right-6 lg:right-8 z-30 bg-white text-[#023927] hover:bg-white/95 px-3 sm:px-4 py-2 rounded-full shadow-[0_8px_24px_rgba(0,0,0,0.28)] backdrop-blur-md transition-all duration-300 flex items-center gap-2 group border border-white/20"
        >
          <span className="w-6 h-6 rounded-full bg-[#023927] flex items-center justify-center">
            <CameraIcon className="w-3.5 h-3.5 text-white" />
          </span>
          <span className="text-[11px] sm:text-xs uppercase tracking-widest font-medium">
            {property.images.length} {t('properties.listing.photos')}
          </span>
          <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5 text-[#023927]/40 group-hover:text-[#023927] transition-colors" />
        </button>

        {/* Carousel Controls — smartphone: above stats next to price, tablet/desktop as before */}
        <div className="absolute bottom-[84px] sm:bottom-[140px] md:bottom-[180px] lg:bottom-[200px] right-2 sm:right-4 md:right-6 lg:right-8 z-30">
          <div className="flex items-center gap-1.5 bg-white/10 backdrop-blur-xl border border-white/15 rounded-full p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.35)]">
            <button
              onClick={prevImage}
              className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white text-[#023927] hover:bg-white/90 flex items-center justify-center transition-colors active:scale-95"
              aria-label="Image précédente"
            >
              <ChevronLeftIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <div className="w-px h-6 bg-white/20" />
            <button
              onClick={nextImage}
              className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white text-[#023927] hover:bg-white/90 flex items-center justify-center transition-colors active:scale-95"
              aria-label="Image suivante"
            >
              <ChevronRightIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* Property Title Overlay - premium, smartphone bottom row above stats */}
        <div className="absolute bottom-[84px] sm:bottom-[148px] lg:bottom-[148px] left-0 right-0 z-20 p-2.5 sm:p-8 lg:p-12 pr-[104px] sm:pr-6 lg:pr-8">
          <div className="container mx-auto px-2 sm:px-4">
            <div className="max-w-6xl">
              {/* Property Type Badge — same position, premium pill */}
              <div className="flex flex-wrap items-center gap-2 mb-2 sm:mb-4">
                <span className="px-3 py-1.5 rounded-full bg-white text-[#023927] border border-white/20 font-inter uppercase text-[11px] font-medium tracking-widest shadow-[0_4px_16px_rgba(0,0,0,0.18)]">
                  {isSoldStatus(property.status) ? (property.type === 'buy' ? t('properties.listing.sold') : t('properties.listing.rented')) : property.type === 'buy' ? t('properties.listing.forSale') : property.type === 'rent' ? t('properties.listing.forRent') : t('properties.listing.forVacation')}
                </span>
                {isExclusiveProperty && (
                  <span className="px-3 py-1.5 rounded-full bg-[#023927] text-white border border-white/15 font-inter uppercase text-[11px] font-medium tracking-widest shadow-lg">
                    {t('properties.listing.exclusive')}
                  </span>
                )}
                {property.reference && (
                  <span className="inline-flex items-center rounded-full bg-black/30 backdrop-blur border border-white/15 px-3 py-1.5 text-white/90 font-inter text-xs">
                    Ref. {property.reference}
                  </span>
                )}
              </div>

              <h1 className="font-didont font-light text-white leading-[0.95] tracking-tight text-[22px] sm:text-[34px] lg:text-[44px] drop-shadow-[0_4px_20px_rgba(0,0,0,0.45)] mb-1 sm:mb-3">
                {property.title}
              </h1>
              
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur border border-white/15 px-3 py-1.5 text-white">
                  <MapPinIcon className="w-3.5 h-3.5 text-white/80" />
                  <span className="font-inter text-xs sm:text-sm">{property.location}</span>
                </span>
                <span className="inline-flex items-baseline gap-2 rounded-full bg-white px-4 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.30)]">
                  <span className="font-didont text-[17px] sm:text-[20px] lg:text-[22px] text-[#023927] leading-none">
                    {property.priceFrom
                      ? t('properties.listing.fromPrice', { price: formatPrice(property.price || 0, property.currency as any || 'EUR') })
                      : property.type === 'seasonal' || property.pricePeriod === 1
                        ? t('properties.listing.fromPerDay', { price: formatPrice(property.price || 0, property.currency as any || 'EUR') })
                        : formatPrice(property.price || 0, property.currency as any || 'EUR')}
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Stats — transparent premium; smartphone: auto-loop carousel, tablet/desktop editorial grid */}
        <div className="absolute bottom-0 inset-x-0 z-20 py-2 sm:py-3.5 border-t border-white/10">
          <div className="container mx-auto px-2 sm:px-4">
            {/* Smartphone loop carousel */}
            <div className="sm:hidden" onPointerDown={heroStatPause} onTouchStart={heroStatPause}>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={heroStatPrev}
                  aria-label="Statistique précédente"
                  className="w-7 h-7 rounded-full bg-white/10 backdrop-blur border border-white/25 text-white flex items-center justify-center flex-shrink-0 active:scale-90 transition-transform"
                >
                  <ChevronLeftIcon className="w-3.5 h-3.5" />
                </button>
                <div key={heroStatIndex} className="flex-1 min-w-0 py-1 text-center animate-in fade-in slide-in-from-right-3 duration-300">
                  <div className="font-didont font-light text-white text-[17px] leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
                    {heroStats[heroStatIndex].value}
                  </div>
                  <div className="font-inter text-[9px] tracking-[0.18em] uppercase text-white/70 mt-1 whitespace-nowrap drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]">
                    {heroStats[heroStatIndex].label}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={heroStatNext}
                  aria-label="Statistique suivante"
                  className="w-7 h-7 rounded-full bg-white/10 backdrop-blur border border-white/25 text-white flex items-center justify-center flex-shrink-0 active:scale-90 transition-transform"
                >
                  <ChevronRightIcon className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-center gap-1 mt-1">
                {heroStats.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => heroStatGo(i)}
                    aria-label={`Statistique ${i + 1}`}
                    className={`h-1 rounded-full transition-all duration-300 ${i === heroStatIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/40'}`}
                  />
                ))}
              </div>
            </div>
            {/* Tablet & desktop editorial grid */}
            <div className="hidden sm:grid sm:grid-cols-3 lg:grid-cols-5 text-center">
              {heroStats.map((stat, index) => (
                <div key={stat.label} className={`py-3 px-3 sm:border-l sm:border-white/15 ${index === 0 ? 'sm:border-l-0' : ''}`}>
                  <div className="font-didont font-light text-white text-lg lg:text-[22px] leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
                    {stat.value}
                  </div>
                  <div className="font-inter text-[11px] tracking-[0.18em] uppercase text-white/65 mt-1.5 whitespace-nowrap drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      </div>

      {/* Description & Contact — premium */}
      <section className="py-10 sm:py-14 bg-white">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="max-w-6xl mx-auto">
            {/* Reservation Calendar for Seasonal Properties */}
            {property.type === 'seasonal' && (
              <div className="mb-10 sm:mb-14">
                <ReservationCalendar 
                  propertyId={property.id} 
                  propertyName={property.title}
                  pricePerDay={property.price || 0}
                  currency={property.currency || 'EUR'}
                  onReserve={handleReserve}
                />
              </div>
            )}

            {/* Description — premium card */}
            <div className="mb-8 sm:mb-10 rounded-[28px] bg-white border border-[#023927]/10 shadow-[0_16px_48px_rgba(2,57,39,0.06)] overflow-hidden">
              <div className="h-[3px] bg-gradient-to-r from-[#023927] via-[#0a4d3a] to-[#023927]" />
              <div className="p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div>
                    <p className="font-inter text-[11px] tracking-[0.14em] uppercase text-[#023927]/50 font-medium">Exclusivité • Détails</p>
                    <h2 className="font-didont font-light text-[#023927] text-[26px] sm:text-[30px] leading-none mt-1">
                      {t('propertyDetail.sections.description')}
                    </h2>
                  </div>
                  <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#023927]/5 border border-[#023927]/10 px-3 py-1.5 text-[#023927]/60 font-inter text-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#023927] animate-pulse" />
                    {property.surface} m² • {property.rooms ?? 0} p.
                  </span>
                </div>
                <div className="h-px bg-[#023927]/10 mb-6" />
                {descriptionParagraphs.length > 0 ? (
                  descriptionParagraphs.map((paragraph, index) => (
                    <p key={index} className="font-inter text-[#1f2937] text-[15px] sm:text-[16px] leading-7 mb-4 last:mb-0">
                      {paragraph}
                    </p>
                  ))
                ) : (
                  <p className="font-inter text-[#1f2937] text-[15px] sm:text-[16px] leading-7">
                    {property.description}
                  </p>
                )}
              </div>
            </div>

            {/* Contact — premium two-column */}
            <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-6 sm:gap-7">
              {/* Premium Actions */}
              <div className="rounded-[28px] bg-[#023927] p-6 sm:p-7 shadow-[0_20px_60px_rgba(2,57,39,0.22)] overflow-hidden relative">
                <div className="absolute -top-14 -right-14 w-48 h-48 rounded-full bg-white/10 blur-2xl" />
                <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: `radial-gradient(circle at 1px 1px, white 1px, transparent 0)`, backgroundSize: '20px 20px' }} />
                <div className="relative">
                  <p className="font-inter text-[11px] tracking-[0.14em] uppercase text-white/60 font-medium">Conciergerie • Privé</p>
                  <h3 className="font-didont font-light text-white text-[22px] sm:text-[24px] leading-none mt-1">Organisez votre visite</h3>
                  <p className="font-inter text-sm text-white/70 mt-2 leading-relaxed">Accès prioritaire, réponse sous 2h. Confidentiel.</p>
                  <div className="mt-6 space-y-3">
                    <Link
                      to={`/contact?type=visit&property=${property.reference || property.id}`}
                      onClick={trackClick}
                      className="group relative flex items-center justify-center gap-2 w-full bg-white text-[#023927] rounded-full py-4 px-6 font-inter font-semibold text-sm shadow-[0_12px_32px_rgba(0,0,0,0.28)] hover:bg-white/95 hover:scale-[1.01] active:scale-[0.99] transition-all duration-300 overflow-hidden"
                    >
                      <span className="absolute inset-0 bg-gradient-to-r from-transparent via-[#023927]/5 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />
                      <CalendarIcon className="w-5 h-5" />
                      <span>{t('propertyDetail.actions.privateVisit')}</span>
                    </Link>
                    <Link
                      to={`/contact?type=info&property=${property.reference || property.id}`}
                      onClick={trackClick}
                      className="flex items-center justify-center gap-2 w-full bg-white/10 backdrop-blur border border-white/15 text-white rounded-full py-4 px-6 font-inter font-medium text-sm hover:bg-white hover:text-[#023927] hover:border-white transition-all duration-300"
                    >
                      <DocumentTextIcon className="w-5 h-5" />
                      <span>{t('propertyDetail.actions.completeFile')}</span>
                    </Link>
                  </div>
                  <div className="mt-4 flex items-center justify-center gap-2 text-white/50 font-inter text-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Réponse rapide • Sans engagement
                  </div>
                </div>
              </div>

              {/* Agent — premium card */}
              {property.agent && (
                <div className="rounded-[28px] bg-white border border-[#023927]/10 shadow-[0_20px_60px_rgba(2,57,39,0.08)] overflow-hidden">
                  <div className="h-[3px] bg-gradient-to-r from-[#023927] via-[#0a4d3a] to-[#023927]" />
                  <div className="p-6 sm:p-7">
                    <p className="font-inter text-[11px] tracking-[0.14em] uppercase text-[#023927]/50 font-medium">
                      {t('propertyDetail.contact.advisor')}
                    </p>
                    <div className="mt-4 flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
                      {property.agent.image ? (
                        <img
                          src={property.agent.image}
                          alt={property.agent.name}
                          className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover flex-shrink-0 ring-4 ring-[#023927]/10 shadow-[0_8px_24px_rgba(2,57,39,0.12)] mx-auto sm:mx-0"
                        />
                      ) : (
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#023927] flex items-center justify-center text-white font-didont text-xl flex-shrink-0 mx-auto sm:mx-0">
                          {property.agent.name.split(' ').map(n=>n[0]).slice(0,2).join('')}
                        </div>
                      )}
                      <div className="min-w-0 flex-1 w-full">
                        <div className="font-didont font-light text-[#023927] text-[20px] leading-none">
                          {property.agent.name}
                        </div>
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#023927]/5 border border-[#023927]/10 px-2.5 py-1 mt-2 text-[#023927] text-xs font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#023927]" />
                          {t('propertyDetail.contact.realEstateAdvisor') || 'Conseiller Immobilier'}
                        </div>
                        <div className="mt-4 grid gap-2 justify-items-center sm:justify-items-start">
                          {property.agent.phone && (
                            <a href={`tel:${property.agent.phone}`} className="inline-flex items-center gap-2 rounded-full bg-gray-50 border border-[#023927]/10 px-3 py-2 text-[#023927] hover:bg-[#023927] hover:text-white hover:border-[#023927] transition-colors group w-full sm:w-fit max-w-full justify-center sm:justify-start">
                              <span className="w-7 h-7 rounded-full bg-white border border-[#023927]/10 group-hover:bg-white/15 group-hover:border-white/15 flex items-center justify-center flex-shrink-0">
                                <PhoneIcon className="w-3.5 h-3.5" />
                              </span>
                              <span className="font-inter text-sm font-medium truncate">{property.agent.phone}</span>
                            </a>
                          )}
                          {property.agent.mobile && (
                            <a href={`tel:${property.agent.mobile}`} className="inline-flex items-center gap-2 rounded-full bg-gray-50 border border-[#023927]/10 px-3 py-2 text-[#023927] hover:bg-[#023927] hover:text-white hover:border-[#023927] transition-colors group w-full sm:w-fit max-w-full justify-center sm:justify-start">
                              <span className="w-7 h-7 rounded-full bg-white border border-[#023927]/10 group-hover:bg-white/15 group-hover:border-white/15 flex items-center justify-center flex-shrink-0">
                                <PhoneIcon className="w-3.5 h-3.5" />
                              </span>
                              <span className="font-inter text-sm font-medium truncate">{property.agent.mobile}</span>
                            </a>
                          )}
                          {property.agent.email && (
                            <a href={`mailto:${property.agent.email}`} className="flex items-center gap-2 rounded-full bg-gray-50 border border-[#023927]/10 px-3 py-2 text-[#023927] hover:bg-[#023927] hover:text-white hover:border-[#023927] transition-colors group w-full sm:w-fit max-w-full justify-center sm:justify-start">
                              <span className="w-7 h-7 rounded-full bg-white border border-[#023927]/10 group-hover:bg-white/15 group-hover:border-white/15 flex items-center justify-center flex-shrink-0">
                                <EnvelopeIcon className="w-3.5 h-3.5" />
                              </span>
                              <span className="font-inter text-xs font-medium break-all text-center sm:text-left sm:truncate">{property.agent.email}</span>
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Similar Properties */}
      {similarProperties.length > 0 && (
        <section className="py-8 sm:py-16 bg-white border-t border-gray-200">
          <div className="container mx-auto px-4 sm:px-6">
            <div className="mb-6 sm:mb-12">
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-inter font-light text-gray-900 mb-2 sm:mb-4">
                {t('propertyDetail.similar.title')}
              </h2>
              <p className="text-gray-600 text-sm sm:text-base">
                {t('propertyDetail.similar.subtitle')}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-8 items-stretch">
              {similarProperties.map(similar => (
                <div key={similar.id} className="w-full h-full">
                  <PropertyCard
                    id={similar.id}
                    title={similar.title}
                    description={similar.description || ''}
                    price={similar.price || 0}
                    currency={similar.currency}
                    location={similar.location || ''}
                    surface={similar.surface || 0}
                    rooms={similar.rooms ?? 0}
                    bathrooms={similar.bathrooms || 0}
                    floors={similar.floors}
                    images={similar.images && similar.images.length > 0 ? similar.images : ['https://images.pexels.com/photos/106399/pexels-photo-106399.jpeg?auto=compress&cs=tinysrgb&w=800']}
                    type={(similar.type as 'buy' | 'rent') || 'buy'}
                    reference={similar.reference}
                    status={similar.status}
                    isExclusive={Number(similar.agreementType) === 3}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <ImageGalleryModal
        isOpen={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        images={property.images}
        propertyTitle={property.title}
        initialIndex={galleryInitialIndex}
        onInteraction={trackClick}
      />
    </div>
  );
};

export default PropertyDetail;