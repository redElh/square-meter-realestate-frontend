import React from 'react';
import { useTranslation } from 'react-i18next';

const GOOGLE_REVIEW_URL = 'https://www.google.com/maps/place/M2+SQUARE+METER/@31.5092207,-9.7659351,17z/data=!4m18!1m9!3m8!1s0xdad9b09c6937a49:0xb55e19a0b2ea3c65!2sM2+SQUARE+METER!8m2!3d31.5092207!4d-9.7659351!9m1!1b1!16s%2Fg%2F11_154ptjb!3m7!1s0xdad9b09c6937a49:0xb55e19a0b2ea3c65!8m2!3d31.5092207!4d-9.7659351!9m1!1b1!16s%2Fg%2F11_154ptjb?hl=fr&entry=ttu&g_ep=EgoyMDI2MTIxNi4wIKXMDSoASAFQAw%3D%3D';

const ReviewForm: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="mt-16 text-center">
      <a
        href={GOOGLE_REVIEW_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center space-x-2 text-[#023927] hover:text-[#035937] text-base sm:text-lg font-medium transition-colors"
      >
        <span>{t('home.testimonials.sharePrompt')}</span>
        <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
        </svg>
      </a>
    </div>
  );
};

export default ReviewForm;
