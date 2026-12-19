// src/components/ReviewModal.tsx
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { GoogleReview } from '../services/googleReviewsService';

interface ReviewModalProps {
  review: GoogleReview | null;
  onClose: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  /** Required on touch devices so a tap on the backdrop dismisses the modal. */
  backdropInteractive?: boolean;
  /** Lock page scroll when the modal was opened by long press on touch devices. */
  lockScroll?: boolean;
  closeLabel: string;
  dialogLabel?: string;
}

const ReviewModal: React.FC<ReviewModalProps> = ({
  review,
  onClose,
  onMouseEnter,
  onMouseLeave,
  backdropInteractive = false,
  lockScroll = false,
  closeLabel,
  dialogLabel,
}) => {
  useEffect(() => {
    if (!review) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);

    let previousOverflow = '';
    if (lockScroll) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (lockScroll) {
        document.body.style.overflow = previousOverflow;
      }
    };
  }, [review, onClose, lockScroll]);

  return createPortal(
    <AnimatePresence>
      {review && (
        <motion.div
          key="review-modal"
          className={`fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6 bg-black/45 backdrop-blur-sm ${
            backdropInteractive ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            if (backdropInteractive && e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={dialogLabel}
            className="pointer-events-auto relative w-full max-w-xl max-h-[85vh] overflow-y-auto bg-white border-t-4 border-[#023927] shadow-2xl p-6 sm:p-8"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onMouseEnter={onMouseEnter}
            onMouseLeave={onMouseLeave}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="absolute right-3 top-3 sm:right-4 sm:top-4 p-2 text-gray-400 hover:text-[#023927] hover:bg-gray-50 transition-colors duration-200"
            >
              <XMarkIcon className="w-5 h-5" />
            </button>

            <div className="flex items-center mb-5 pr-10">
              <img
                src={review.profile_photo_url}
                alt={review.author_name}
                className="w-14 h-14 rounded-full object-cover mr-4 flex-shrink-0"
              />
              <div className="min-w-0">
                <p className="font-inter text-gray-900 font-medium text-lg truncate">{review.author_name}</p>
                <div className="flex items-center mt-1">
                  {[...Array(5)].map((_, i) => (
                    <svg
                      key={i}
                      className={`w-4 h-4 ${i < review.rating ? 'text-green-400' : 'text-gray-300'}`}
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  ))}
                </div>
              </div>
            </div>

            <p className="text-gray-700 italic leading-relaxed text-base sm:text-lg whitespace-pre-line break-words" dir="auto">
              "{review.text}"
            </p>

            <p className="text-sm text-gray-500 border-t border-gray-100 pt-4 mt-6">
              {review.relative_time_description}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default ReviewModal;
