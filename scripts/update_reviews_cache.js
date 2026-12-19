const fs = require('fs');
const path = require('path');
const { scrapeGoogleReviews } = require('../api/google-reviews');

(async () => {
  try {
    const reviews = await scrapeGoogleReviews();
    if (!reviews || reviews.length === 0) {
      console.error('No Google reviews scraped; cache left unchanged.');
      process.exitCode = 1;
      return;
    }

    const payload = {
      scrapedAt: new Date().toISOString(),
      source: 'google_maps_scraped',
      count: reviews.length,
      reviews,
    };

    const target = path.join(__dirname, '..', 'data', 'google-reviews.json');
    fs.writeFileSync(target, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    console.log(`Wrote ${reviews.length} Google review(s) to ${target}`);
  } catch (err) {
    console.error('Failed to update Google reviews cache:', err.message);
    process.exitCode = 1;
  }
})();
