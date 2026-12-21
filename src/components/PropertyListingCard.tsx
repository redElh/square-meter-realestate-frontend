import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  HeartIcon,
  CameraIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@heroicons/react/24/outline';
import { HeartIcon as HeartIconSolid } from '@heroicons/react/24/solid';
import type { Property } from '../services/apimoService';

// Deliberately unhurried: long dwell + long, soft easing reads as premium,
// where a short interval with a snappy curve reads as a slideshow flicker.
const AUTO_ADVANCE_MS = 7000;
const SWIPE_THRESHOLD_PX = 45;
const SLIDE_DURATION_MS = 900;

// One shared clock for every card on the page. Each card used to own a timer
// started when it mounted, so cards rendered at different moments advanced at
// different times and the grid looked chaotic. A single interval now drives
// them all: because React batches the updates from one callback, every card
// starts its slide transition on the same frame.
let globalTick = 0;
let sharedTicker: number | null = null;
const tickSubscribers = new Set<() => void>();

function subscribeToSharedTicker(onTick: () => void): () => void {
  tickSubscribers.add(onTick);
  if (sharedTicker === null) {
    sharedTicker = window.setInterval(() => {
      globalTick += 1;
      tickSubscribers.forEach((notify) => notify());
    }, AUTO_ADVANCE_MS);
  }

  return () => {
    tickSubscribers.delete(onTick);
    if (tickSubscribers.size === 0 && sharedTicker !== null) {
      window.clearInterval(sharedTicker);
      sharedTicker = null;
    }
  };
}

interface PropertyListingCardProps {
  property: Property;
  statusLabel: string;
  sold: boolean;
  exclusive: boolean;
  priceLabel: string;
  priceCaption: string;
  isFavorite: boolean;
  onToggleFavorite: (id: number) => void;
  onOpenGallery: (images: string[], title: string, index: number) => void;
  onNavigate?: () => void;
}

const PropertyListingCard: React.FC<PropertyListingCardProps> = ({
  property,
  statusLabel,
  sold,
  exclusive,
  priceLabel,
  priceCaption,
  isFavorite,
  onToggleFavorite,
  onOpenGallery,
  onNavigate,
}) => {
  const { t } = useTranslation();

  const images = useMemo(() => property.images || [], [property.images]);
  const count = images.length;

  // Start on the first photo. Track index 0 is the cloned *last* photo, so a
  // lazy initialiser is required — deriving it later would flash the last
  // photo before snapping away from it.
  const [index, setIndex] = useState(() =>
    (property.images?.length ?? 0) > 1 ? 1 : 0
  );
  const [paused, setPaused] = useState(false);
  const [dragDx, setDragDx] = useState(0);
  const [snapping, setSnapping] = useState(false);
  const [inView, setInView] = useState(false);
  const carouselRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);
  // Offset from the shared clock, so a card the user paged manually stays in
  // phase instead of drifting back to the global rhythm.
  const phaseRef = useRef(0);
  const indexRef = useRef(0);
  const wasPausedRef = useRef(false);
  indexRef.current = index;

  // Infinite carousel without a rewind: the last photo is cloned in front and
  // the first is cloned at the end. Landing on a clone jumps silently back to
  // the real slide, so every move is exactly one photo in one direction.
  const track = useMemo(() => {
    if (images.length <= 1) return images;
    return [images[images.length - 1], ...images, images[0]];
  }, [images]);

  const firstReal = images.length > 1 ? 1 : 0;
  const lastReal = images.length > 1 ? images.length : 0;
  const lastIndex = track.length - 1;

  // Snap to the equivalent real slide without animating when a clone is showing.
  // The transition must be off *before* the index changes, otherwise the track
  // would visibly rewind through every photo on the way to the real one.
  useEffect(() => {
    if (images.length <= 1) return;

    let real = index;
    if (index === 0) real = lastReal;
    else if (index === lastIndex) real = firstReal;
    if (real === index) return;

    setSnapping(true);
    const frame = window.requestAnimationFrame(() => setIndex(real));
    const restore = window.requestAnimationFrame(() => setSnapping(false));
    return () => {
      window.cancelAnimationFrame(frame);
      window.cancelAnimationFrame(restore);
    };
  }, [index, lastIndex, firstReal, lastReal, images.length]);

  // Only advance while the photo is actually on screen. Off-screen cards used
  // to keep animating, which cost frames nobody could see, and a card scrolled
  // back into view had silently fallen behind its neighbours.
  useEffect(() => {
    const el = carouselRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Anchor to the shared clock so this card starts on its first photo and joins
  // the common rhythm from the next tick onwards.
  useEffect(() => {
    if (count <= 1) return;
    phaseRef.current = ((-globalTick) % count + count) % count;
  }, [count]);

  const step = useCallback(
    (delta: number) => {
      if (images.length <= 1) return;
      // Manual paging keeps the card in phase with its neighbours.
      phaseRef.current =
        ((phaseRef.current + delta) % images.length + images.length) %
        images.length;
      setIndex((current) => {
        const next = current + delta;
        if (next < 0) return track.length - 1;
        if (next > track.length - 1) return 0;
        return next;
      });
    },
    [images.length, track.length]
  );

  // Advance on the shared tick rather than on a private timer. Paused on
  // hover/focus and skipped entirely for visitors who asked for reduced motion.
  useEffect(() => {
    if (count <= 1) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    // Being off screen behaves exactly like being hovered: both freeze the
    // card and re-anchor it to the shared clock when it comes back.
    if (paused || !inView) {
      wasPausedRef.current = true;
      return;
    }

    if (wasPausedRef.current) {
      // Re-anchor on the shared clock so the card rejoins in step, keeping the
      // photo it is currently showing instead of jumping forward.
      wasPausedRef.current = false;
      const real = Math.max(
        0,
        Math.min(indexRef.current - firstReal, count - 1)
      );
      phaseRef.current = ((real - globalTick) % count + count) % count;
    }

    return subscribeToSharedTicker(() => {
      const target = firstReal + ((globalTick + phaseRef.current) % count);
      setIndex((current) => (current === target ? current : target));
    });
  }, [count, paused, inView, firstReal]);

  const hasCarousel = count > 1;

  // Index within the original photo list, used to open the gallery in sync.
  const safeIndex = Math.max(0, Math.min(index - firstReal, count - 1));

  const openGalleryAt = (e: React.MouseEvent, i: number) => {
    e.preventDefault();
    e.stopPropagation();
    onOpenGallery(images, property.title, i);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    setDragDx(0);
  };

  // Track the finger 1:1 so the photo follows the gesture instead of only
  // reacting at the end of it.
  const handleTouchMove = (e: React.TouchEvent) => {
    const start = touchStartX.current;
    if (start == null) return;
    setDragDx(e.touches[0]?.clientX - start);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartX.current;
    const end = e.changedTouches[0]?.clientX;
    touchStartX.current = null;

    const dx = start == null || end == null ? 0 : end - start;
    setDragDx(0);
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX) return;
    step(dx < 0 ? 1 : -1);
  };

  // While dragging, the offset is in pixels; otherwise it is a whole slide.
  const trackStyle: React.CSSProperties = {
    transform: dragDx
      ? `translateX(calc(${-index * 100}% + ${dragDx}px))`
      : `translateX(${-index * 100}%)`,
    transitionDuration: `${SLIDE_DURATION_MS}ms`,
  };

  return (
    <Link
      to={`/properties/${property.id}`}
      onClick={onNavigate}
      className="group relative block bg-white border border-gray-100 rounded-3xl overflow-hidden hover:border-gray-200 hover:shadow-[0_24px_64px_rgba(0,0,0,0.10)] hover:-translate-y-1 transition-all duration-700"
    >
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[#C8A97E]/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>

      {/* Single photo area with carousel */}
      <div
        ref={carouselRef}
        className="relative h-[300px] sm:h-[340px] lg:h-[380px] overflow-hidden bg-gray-50"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="absolute inset-0 transition-transform duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]">
          <div
            className={`absolute inset-0 flex will-change-transform ${
              dragDx || snapping ? '' : 'transition-transform ease-[cubic-bezier(0.22,1,0.36,1)]'
            }`}
            style={trackStyle}
          >
            {track.map((img, i) => (
              <img
                key={`${img}-${i}`}
                src={img}
                alt={`${property.title} — ${i + 1}`}
                loading="lazy"
                className="w-full h-full shrink-0 object-cover"
              />
            ))}
          </div>
        </div>

        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/5 to-transparent"></div>

        {/* Badges */}
        <div className="absolute top-3 sm:top-4 left-3 sm:left-4 right-14 z-10 flex items-center gap-2 flex-wrap">
          {exclusive && (
            <span className="inline-flex items-center gap-1.5 bg-white/92 backdrop-blur-xl border border-[#C8A97E]/25 px-2.5 sm:px-3 py-1 text-[10px] tracking-[0.18em] uppercase font-semibold text-[#023927] shadow-sm">
              <span className="w-1 h-1 rounded-full bg-[#C8A97E]"></span>
              {t('properties.listing.exclusive')}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 text-[10px] tracking-[0.14em] uppercase font-medium backdrop-blur-xl border shadow-sm ${
              sold ? 'bg-gray-900 text-white border-gray-800' : 'bg-white/90 text-gray-700 border-white/60'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${sold ? 'bg-gray-400' : 'bg-emerald-500'}`}></span>
            {statusLabel}
          </span>
        </div>

        {/* Favorite */}
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleFavorite(property.id);
          }}
          aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          className="absolute top-3 sm:top-4 right-3 sm:right-4 z-10 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/90 backdrop-blur-xl border border-white/60 shadow-[0_4px_20px_rgba(0,0,0,0.08)] flex items-center justify-center hover:bg-white hover:scale-105 active:scale-95 transition-all duration-300 group/fav"
        >
          {isFavorite ? (
            <HeartIconSolid className="w-4 h-4 sm:w-5 sm:h-5 text-red-500" />
          ) : (
            <HeartIcon className="w-4 h-4 sm:w-5 sm:h-5 text-gray-600 group-hover/fav:text-red-500 transition-colors" />
          )}
        </button>

        {/* Carousel arrows — centred on the sides, revealed on hover (always visible on touch) */}
        {hasCarousel && (
          <>
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                step(-1);
              }}
              aria-label="Previous photo"
              className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/85 backdrop-blur-xl border border-white/60 shadow-[0_4px_20px_rgba(0,0,0,0.12)] flex items-center justify-center text-gray-700 hover:bg-white hover:text-[#023927] hover:scale-105 active:scale-95 transition-all duration-300 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
            >
              <ChevronLeftIcon className="w-4 h-4 sm:w-5 h-5" />
            </button>
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                step(1);
              }}
              aria-label="Next photo"
              className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/85 backdrop-blur-xl border border-white/60 shadow-[0_4px_20px_rgba(0,0,0,0.12)] flex items-center justify-center text-gray-700 hover:bg-white hover:text-[#023927] hover:scale-105 active:scale-95 transition-all duration-300 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
            >
              <ChevronRightIcon className="w-4 h-4 sm:w-5 h-5" />
            </button>
          </>
        )}

        {/* Bottom: photo counter */}
        <div className="absolute bottom-0 left-0 right-0 p-3 sm:p-4 z-10 flex items-end justify-between gap-3">
          <div className="inline-flex items-center gap-1.5 bg-black/30 backdrop-blur-md border border-white/15 text-white px-2.5 py-1 text-[11px] tracking-wide shadow-sm">
            <CameraIcon className="w-3.5 h-3.5 opacity-80" />
            <span>{count} {t('properties.listing.photos')}</span>
          </div>
        </div>

        {/* Click the photo to open the full gallery */}
        <button
          onClick={(e) => openGalleryAt(e, safeIndex)}
          aria-label="Open photo gallery"
          className="absolute inset-0 z-[5] cursor-zoom-in"
        ></button>
      </div>

      {/* Content */}
      <div className="px-5 sm:px-7 lg:px-8 pt-6 sm:pt-7 pb-6 sm:pb-7">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5 lg:gap-8">
          <div className="flex gap-3 sm:gap-4 min-w-0 flex-1">
            <div className="hidden sm:block w-px self-stretch bg-gradient-to-b from-[#C8A97E] via-[#C8A97E]/30 to-transparent shrink-0"></div>
            <div className="min-w-0 flex-1">
              <h3 className="font-serif text-[19px] sm:text-[21px] lg:text-[23px] leading-[1.02] tracking-[-0.025em] font-light text-gray-900 truncate group-hover:text-[#023927] transition-colors duration-500">
                {property.title}
              </h3>

              <div className="mt-2 text-[12px] sm:text-[13px] text-gray-500">
                <span className="truncate font-light">— {property.location}</span>
              </div>

              <div className="mt-3.5 flex items-center gap-2.5 sm:gap-3.5 text-[11px] tracking-[0.16em] uppercase font-medium text-gray-500">
                <span>{property.rooms ?? 0} p.</span>
                <span className="w-px h-3.5 bg-gray-200"></span>
                <span>{property.surface > 0 ? `${property.surface.toFixed(0)} m²` : '—'}</span>
              </div>
            </div>
          </div>

          <div className="flex lg:flex-col items-center lg:items-end justify-between lg:justify-start gap-4 lg:text-right shrink-0 lg:min-w-[190px] border-t lg:border-t-0 border-gray-100 pt-4 lg:pt-0">
            <div>
              <div className="font-serif text-[21px] sm:text-[23px] lg:text-[25px] leading-none tracking-[-0.02em] font-light text-[#023927]">
                {priceLabel}
              </div>
              <div className="text-[10px] tracking-[0.18em] uppercase text-gray-400 mt-1.5 font-medium">
                {priceCaption}
              </div>
            </div>
            <span className="group/cta inline-flex items-center gap-2.5 sm:gap-3 shrink-0">
              <span className="relative text-[11px] sm:text-xs tracking-[0.18em] uppercase font-semibold text-[#023927]">
                Voir
                <span className="absolute left-0 -bottom-1 h-px w-0 bg-[#023927] group-hover:w-full transition-all duration-500 ease-out"></span>
              </span>
              <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[#023927]/15 bg-white flex items-center justify-center text-[#023927] group-hover:bg-[#023927] group-hover:text-white group-hover:border-[#023927] group-hover:scale-105 transition-all duration-300 shadow-sm">
                <span className="text-[14px] leading-none">→</span>
              </span>
            </span>
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-0 rounded-3xl border border-transparent group-hover:border-[#C8A97E]/10 transition-colors duration-700 hidden lg:block"></div>
    </Link>
  );
};

export default PropertyListingCard;
