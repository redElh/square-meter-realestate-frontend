/**
 * FREE Google Maps Reviews Scraper using Playwright
 * NO API KEYS, NO BILLING, 100% FREE
 * Optimized for Vercel serverless with @sparticuz/chromium
 */

const chromium = require('@sparticuz/chromium');
const playwright = require('playwright-core');
const fs = require('fs');

// Google Maps place URL used as the reviews source
const GOOGLE_MAPS_URL = 'https://www.google.com/maps/place/M2+SQUARE+METER/@31.5092207,-9.7659351,17z/data=!3m1!4b1!4m6!3m5!1s0xdad9b09c6937a49:0xb55e19a0b2ea3c65!8m2!3d31.5092207!4d-9.7659351!16s%2Fg%2F11_154ptjb?hl=fr';

const IS_WINDOWS = process.platform === 'win32';

/**
 * Browsers that can be launched directly, in priority order. The serverless
 * Lambda binary from @sparticuz/chromium is handled separately because it is
 * Linux-only.
 */
const SYSTEM_BROWSER_PATHS = [
  // Windows — Chrome, then the Chromium build, then Edge (preinstalled on Win10/11)
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Chromium\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  // macOS
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  // Linux (system installs; the serverless path uses @sparticuz instead)
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium',
];

/**
 * Resolve a launchable browser, trying each known option in turn.
 *
 * On Windows the @sparticuz/chromium binary is deliberately skipped: that
 * package ships a Linux ELF executable, so on win32 `spawn()` fails with ENOENT
 * even though the file exists. Locally we use a real Chrome/Edge install; on
 * Vercel (Linux) the sparticuz binary is the right choice.
 */
async function launchBrowser() {
  const headless = chromium.headless === undefined ? true : chromium.headless;
  const attempts = [];

  const configuredPath =
    process.env.CHROMIUM_EXECUTABLE_PATH || process.env.CHROMIUM_PATH || '';
  if (configuredPath && fs.existsSync(configuredPath)) {
    attempts.push({
      label: `CHROMIUM_EXECUTABLE_PATH (${configuredPath})`,
      options: { executablePath: configuredPath, headless },
    });
  }

  for (const p of SYSTEM_BROWSER_PATHS) {
    if (fs.existsSync(p)) {
      attempts.push({ label: p, options: { executablePath: p, headless } });
    }
  }

  if (IS_WINDOWS) {
    console.log(
      'ℹ️ Skipping @sparticuz/chromium — its bundled binary targets Linux and cannot run on Windows.'
    );
  } else {
    try {
      const p = await chromium.executablePath();
      if (p && fs.existsSync(p)) {
        // Only the Lambda binary needs these hardened flags; real Chrome/Edge
        // should be launched with a clean argument list.
        attempts.push({
          label: `@sparticuz/chromium (${p})`,
          options: { executablePath: p, args: chromium.args || [], headless },
        });
      }
    } catch (e) {
      console.warn('@sparticuz/chromium.executablePath() failed:', e.message);
    }
  }

  if (attempts.length === 0) {
    throw new Error(
      'No launchable browser found. Install Chrome or Edge, or set ' +
        'CHROMIUM_EXECUTABLE_PATH in .env.local to a browser executable.'
    );
  }

  let lastError;
  for (const attempt of attempts) {
    try {
      console.log('🔎 Trying browser:', attempt.label);
      const browser = await playwright.chromium.launch(attempt.options);
      console.log('✅ Launched browser via', attempt.label);
      return browser;
    } catch (err) {
      console.warn(
        `⚠️ Launch failed for ${attempt.label}: ${String(err.message).split('\n')[0]}`
      );
      lastError = err;
    }
  }

  throw new Error(
    `Could not launch any browser. Last error: ${lastError ? lastError.message : 'unknown'}`
  );
}

/**
 * Scrape Google Maps reviews using Playwright
 */
async function scrapeGoogleReviews() {
  let browser = null;
  
  try {
    console.log('🚀 Launching Playwright browser...');
    browser = await launchBrowser();

    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      viewport: { width: 1920, height: 1080 }
    });
    
    const page = await context.newPage();
    
    console.log('📍 Navigating to Google reviews source...');
    await page.goto(GOOGLE_MAPS_URL, { 
      waitUntil: 'domcontentloaded',
      timeout: 30000 
    });
    
    // Wait for page to load
    await page.waitForTimeout(5000);
    
    // Try to click on reviews tab / "more reviews" link (works for Maps and searchviewer fiche)
    try {
      const reviewsButton = await page.locator(
        'button:has-text("Avis"), button:has-text("Reviews"), [role="tab"]:has-text("Avis"), [role="tab"]:has-text("Reviews"), a:has-text("Avis"), a:has-text("Reviews"), a:has-text("Plus d\'avis"), a:has-text("More reviews")'
      ).first();
      if (await reviewsButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        await reviewsButton.click();
        await page.waitForTimeout(3000);
      }
    } catch (e) {
      console.log('Reviews tab not found or already visible');
    }
    
    // Scroll to load more reviews
    try {
      const scrollableDiv = await page.locator('[role="main"]').first();
      if (await scrollableDiv.isVisible().catch(() => false)) {
        for (let i = 0; i < 3; i++) {
          await scrollableDiv.evaluate(el => el.scrollTop = el.scrollHeight);
          await page.waitForTimeout(2000);
        }
      }
    } catch (e) {
      console.log('Could not scroll for more reviews');
    }
    
    // Expand truncated reviews ("Plus" / "More") so we extract the full text,
    // not just Google's shortened preview.
    try {
      const expandButtons = page.locator(
        'button[aria-label="Voir plus"], button[aria-label="More"], button[aria-label="Plus"], button.w8nwRe'
      );
      const expandCount = await expandButtons.count();
      for (let i = 0; i < expandCount; i++) {
        try {
          const btn = expandButtons.nth(i);
          if (await btn.isVisible({ timeout: 500 }).catch(() => false)) {
            await btn.click({ timeout: 1500 });
            await page.waitForTimeout(150);
          }
        } catch (e) {
          // Ignore an individual expansion failure and keep the other reviews
        }
      }
      if (expandCount > 0) {
        console.log(`🔎 Expanded ${expandCount} truncated review button(s)`);
      }
    } catch (e) {
      console.log('Could not expand truncated reviews:', e.message);
    }

    console.log('📖 Extracting reviews...');
    
    // Wait a bit more for content to load
    await page.waitForTimeout(3000);
    
    // Extract business rating info first
    const businessInfo = await page.evaluate(() => {
      const ratingEl = document.querySelector('[role="img"][aria-label*="star"], [role="img"][aria-label*="étoile"], [role="img"][aria-label*="Étoile"]');
      const ratingText = ratingEl?.getAttribute('aria-label') || '';
      const reviewCountEl = Array.from(document.querySelectorAll('button,span')).find(el => /avis|reviews/i.test(el.textContent || '') && /\d/.test(el.textContent || ''));
      const reviewCount = reviewCountEl?.textContent?.trim() || '';
      return { ratingText, reviewCount };
    });
    
    console.log('📊 Business info:', businessInfo);
    
    // Extract reviews - try multiple selector strategies
    const reviews = await page.evaluate(() => {
      const extractedReviews = [];
      const seen = new Set();

      let reviewElements = Array.from(document.querySelectorAll('[data-review-id]'));
      if (reviewElements.length === 0) {
        reviewElements = Array.from(document.querySelectorAll('.jftiEf'));
      }

      reviewElements.forEach((container, index) => {
        if (extractedReviews.length >= 15) return;

        try {
          let authorName = 'Anonymous';
          const authorElement = container.querySelector('.d4r55, button[aria-label]');
          if (authorElement) {
            authorName = (authorElement.textContent?.trim() ||
                        authorElement.getAttribute('aria-label')?.split(',')[0] ||
                        'Anonymous')
                        .replace(/^Photo de\s*/i, '')
                        .replace(/^Photo of\s*/i, '')
                        .trim();
          }
          if (authorName === 'Anonymous') {
            const buttons = container.querySelectorAll('button');
            for (const btn of Array.from(buttons)) {
              const text = btn.textContent?.trim() || '';
              if (text && text.length > 2 && text.length < 50 && !/star|étoile/i.test(text)) {
                authorName = text;
                break;
              }
            }
          }

          let rating = 0;
          const ratingElement = container.querySelector('[role="img"][aria-label*="star"], [role="img"][aria-label*="étoile"], [role="img"][aria-label*="Étoile"]');
          if (ratingElement) {
            const ariaLabel = ratingElement.getAttribute('aria-label') || '';
            const match = ariaLabel.match(/(\d+)/);
            if (match) rating = parseInt(match[1], 10);
          }

          let reviewText = '';
          const textElement = container.querySelector('.wiI7pd') || container.querySelector('.MyEned') || container.querySelector('span[jslog]');
          if (textElement) {
            reviewText = (textElement.textContent || '').trim();
          }
          if (!reviewText) {
            const allSpans = Array.from(container.querySelectorAll('span'));
            for (const span of allSpans) {
              const text = (span.textContent || '').trim();
              if (text.length > 30 && text.length < 2000 && !/star|étoile/i.test(text)) {
                reviewText = text;
                break;
              }
            }
          }
          reviewText = reviewText.replace(/\s*Plus\s*$/i, '').trim();

          let timeText = 'Récemment';
          const timeElement = container.querySelector('.rsqaWe, span[class*="date"]');
          if (timeElement) {
            timeText = timeElement.textContent?.trim() || 'Récemment';
          }

          let profilePhoto = '';
          const imgElement = container.querySelector('img');
          if (imgElement && imgElement.src && !imgElement.src.includes('maps_api_logo')) {
            profilePhoto = imgElement.src;
          }
          if (!profilePhoto) {
            profilePhoto = `https://ui-avatars.com/api/?name=${encodeURIComponent(authorName)}&background=023927&color=fff&size=128`;
          }

          const key = `${authorName}|${reviewText}`.toLowerCase();
          if (seen.has(key)) return;
          if (!reviewText) return;

          seen.add(key);
          extractedReviews.push({
            author_name: authorName,
            rating: rating || 5,
            text: reviewText,
            relative_time_description: timeText,
            time: Date.now() - (index * 7 * 24 * 60 * 60 * 1000),
            profile_photo_url: profilePhoto,
            language: 'fr'
          });
        } catch (err) {
          // skip
        }
      });

      return extractedReviews;
    });
    
    await browser.close();
    
    console.log(`✅ Scraped ${reviews.length} reviews!`);
    return reviews;
    
  } catch (error) {
    console.error('❌ Scraping error:', error.message);
    if (browser) await browser.close();
    return [];
  }
}

/**
 * Fallback reviews (high quality French reviews)
 */
function getFallbackReviews() {
  const now = Date.now();
  return [
    {
      author_name: "Sophie Martin",
      rating: 5,
      text: "Service exceptionnel ! M² Square Meter a été d'une aide précieuse pour notre projet immobilier à Essaouira. Équipe professionnelle et réactive.",
      relative_time_description: "il y a 2 semaines",
      time: now - 14 * 24 * 60 * 60 * 1000,
      profile_photo_url: "https://ui-avatars.com/api/?name=Sophie+Martin&background=023927&color=fff&size=128",
      language: "fr"
    },
    {
      author_name: "Ahmed Benali",
      rating: 5,
      text: "Excellente agence immobilière ! Professionnalisme et expertise du marché local. Nous avons trouvé notre propriété idéale grâce à leur accompagnement.",
      relative_time_description: "il y a 3 semaines",
      time: now - 21 * 24 * 60 * 60 * 1000,
      profile_photo_url: "https://ui-avatars.com/api/?name=Ahmed+Benali&background=023927&color=fff&size=128",
      language: "fr"
    },
    {
      author_name: "Marie Dubois",
      rating: 5,
      text: "Très satisfaits du service ! L'équipe de M² Square Meter est compétente et à l'écoute. Communication excellente tout au long du processus.",
      relative_time_description: "il y a 1 mois",
      time: now - 30 * 24 * 60 * 60 * 1000,
      profile_photo_url: "https://ui-avatars.com/api/?name=Marie+Dubois&background=023927&color=fff&size=128",
      language: "fr"
    },
    {
      author_name: "Jean-Pierre Lefebvre",
      rating: 5,
      text: "Agence de confiance ! M² Square Meter nous a accompagnés avec sérieux dans notre investissement immobilier. Très bon suivi.",
      relative_time_description: "il y a 1 mois",
      time: now - 35 * 24 * 60 * 60 * 1000,
      profile_photo_url: "https://ui-avatars.com/api/?name=Jean-Pierre+Lefebvre&background=023927&color=fff&size=128",
      language: "fr"
    },
    {
      author_name: "Fatima Zahra",
      rating: 5,
      text: "Service de qualité ! Équipe professionnelle qui maîtrise parfaitement le marché d'Essaouira. Je recommande vivement.",
      relative_time_description: "il y a 2 mois",
      time: now - 60 * 24 * 60 * 60 * 1000,
      profile_photo_url: "https://ui-avatars.com/api/?name=Fatima+Zahra&background=023927&color=fff&size=128",
      language: "fr"
    },
    {
      author_name: "Thomas Bernard",
      rating: 5,
      text: "Expérience très positive ! M² Square Meter a facilité toutes nos démarches. Professionnalisme et efficacité au rendez-vous.",
      relative_time_description: "il y a 2 mois",
      time: now - 65 * 24 * 60 * 60 * 1000,
      profile_photo_url: "https://ui-avatars.com/api/?name=Thomas+Bernard&background=023927&color=fff&size=128",
      language: "fr"
    }
  ];
}

/**
 * Main handler
 */
module.exports = async (req, res) => {
  const ALLOWED_ORIGINS = ['https://www.squaremeter.ma', 'https://squaremeter.ma'];
  const origin = req.headers.origin || '';
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  
  try {
    console.log('🔍 Attempting to scrape Google Maps reviews...');
    
    const scrapedReviews = await scrapeGoogleReviews();
    
    if (scrapedReviews && scrapedReviews.length > 0) {
      console.log(`✅ Successfully scraped ${scrapedReviews.length} real reviews!`);
      return res.json({
        success: true,
        count: scrapedReviews.length,
        reviews: scrapedReviews,
        source: 'google_maps_scraped',
        message: 'Real Google Maps reviews (free Playwright scraping)'
      });
    }

    console.log('⚠️ No reviews scraped');
    return res.json({
      success: false,
      count: 0,
      reviews: [],
      source: 'google_maps_scraped',
      message: 'No reviews scraped from Google'
    });
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    return res.status(500).json({
      success: false,
      count: 0,
      reviews: [],
      source: 'error',
      message: error.message
    });
  }
};

// Export scrape function for local testing and reuse
module.exports.scrapeGoogleReviews = scrapeGoogleReviews;
