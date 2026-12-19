// src/contexts/ReviewsContext.tsx
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchGoogleReviews, GoogleReview } from '../services/googleReviewsService';

interface ReviewsContextType {
  reviews: GoogleReview[];
  loading: boolean;
  error: string | null;
}

const ReviewsContext = createContext<ReviewsContextType | undefined>(undefined);

export const ReviewsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { i18n } = useTranslation();
  const currentLang = (i18n.language || 'fr').split('-')[0];

  const [sourceReviews, setSourceReviews] = useState<GoogleReview[]>([]);
  const [reviews, setReviews] = useState<GoogleReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadReviews = async () => {
      console.log('🔄 Fetching Google Reviews (once per session)...');
      setLoading(true);
      try {
        const fetchedReviews = await fetchGoogleReviews();
        console.log('📦 Received reviews:', fetchedReviews);
        console.log('📊 Reviews count:', fetchedReviews?.length || 0);
        setSourceReviews(fetchedReviews);
        setReviews(fetchedReviews);
        console.log('✅ Reviews cached in context');
      } catch (err) {
        console.error('❌ Error loading reviews:', err);
        setError(err instanceof Error ? err.message : 'Failed to load reviews');
      } finally {
        setLoading(false);
        console.log('🏁 Finished loading reviews');
      }
    };

    loadReviews();
  }, []); // Empty dependency array - runs only once on mount

  // Translate reviews into the current app language whenever the language changes.
  useEffect(() => {
    let cancelled = false;

    const translateReviews = async () => {
      if (sourceReviews.length === 0) {
        setReviews([]);
        return;
      }

      // Reviews are mainly French, which is the source language.
      if (currentLang === 'fr') {
        setReviews(sourceReviews);
        return;
      }

      try {
        const { translateBatch } = await import('../services/browserTranslationService');
        const options = { skipEnglishShortcut: true };

        const [translatedTexts, translatedTimes] = await Promise.all([
          translateBatch(sourceReviews.map(review => review.text), currentLang, 'auto', options),
          translateBatch(
            sourceReviews.map(review => review.relative_time_description || ''),
            currentLang,
            'auto',
            options
          ),
        ]);

        if (cancelled) return;

        setReviews(
          sourceReviews.map((review, index) => ({
            ...review,
            text: translatedTexts[index] || review.text,
            relative_time_description:
              translatedTimes[index] || review.relative_time_description,
          }))
        );
      } catch (translationError) {
        console.warn('⚠️ Could not translate reviews:', translationError);
        if (!cancelled) setReviews(sourceReviews);
      }
    };

    translateReviews();

    return () => {
      cancelled = true;
    };
  }, [sourceReviews, currentLang]);

  return (
    <ReviewsContext.Provider value={{ reviews, loading, error }}>
      {children}
    </ReviewsContext.Provider>
  );
};

export const useReviews = (): ReviewsContextType => {
  const context = useContext(ReviewsContext);
  if (context === undefined) {
    throw new Error('useReviews must be used within a ReviewsProvider');
  }
  return context;
};
