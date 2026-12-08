// Apimo CRM API Service
// Documentation: https://apimo.net/fr/api/webservice/

import { env } from '../config/env';

const APIMO_CONFIG = {
  // Same-origin proxy: CRA dev proxy in development, Vercel function in production.
  // The proxy attaches the Apimo credentials server-side, so no token is exposed.
  baseUrl: env.apimoBaseUrl,
  agencyId: env.apimoAgencyId,
};

// Apimo API Response Types
export interface ApimoProperty {
  id: number;
  reference: string;
  agency?: number;
  user?: {
    id: number;
    agency: number;
    active: boolean;
    created_at: string;
    updated_at: string;
    firstname: string;
    lastname: string;
    language: string;
    group: string;
    email: string;
    phone?: string;
    fax?: string;
    mobile?: string;
    birthday_at?: string;
    timezone?: string;
    picture?: string;
  };
  step: number;
  status: number;
  group: number;
  parent?: number;
  ranking?: number;
  category: number;
  subcategory: number;
  name?: string;
  type: number;
  subtype: number;
  agreement?: {
    type: number;
    reference: string;
    start_at: string;
    end_at: string;
  };
  block_name?: string;
  lot_reference?: string;
  cadastre_reference?: string;
  stairs_reference?: string;
  address?: string;
  address_more?: string;
  publish_address?: boolean;
  country?: string;
  region?: {
    id: number;
    name: string;
  };
  city?: {
    id: number;
    name: string;
    zipcode?: string;
  };
  district?: {
    id: number;
    name: string;
  };
  location?: number | {
    comment?: string;
    longitude: number;
    latitude: number;
    radius: number;
    altitude?: number;
  };
  longitude?: number;
  latitude?: number;
  area?: {
    unit: number;
    value: number;
    total?: number;
    weighted?: number;
  };
  rooms?: string | number;
  bedrooms?: number;
  sleeps?: number;
  price?: {
    value: number;
    max?: number;
    fees?: number;
    unit?: number;
    period?: number;
    hide?: boolean;
    inventory?: number;
    deposit?: number;
    currency?: string;
    commission?: number;
    transfer_tax?: number;
    contribution?: number;
    pension?: number;
    tenant?: number;
    vat?: boolean;
    sold?: number;
    sold_at?: string;
  };
  rates?: Array<{
    step: number;
    start_at: string;
    end_at: string;
    price: number;
    days: number;
  }>;
  residence?: {
    id?: number;
    type: number;
    fees?: number;
    period?: number;
    lots?: number;
  };
  view?: {
    type: number;
    landscape?: number[];
  };
  construction?: {
    method?: number[];
    construction_year?: number;
    construction_step?: number;
    renovation_year?: number;
  };
  floor?: {
    type: number;
    value: number;
    levels?: number;
    floors?: number;
  };
  heating?: {
    device?: number;
    access?: number;
    type?: number;
  };
  water?: {
    hot_device?: number;
    hot_access?: number;
    waste?: number;
  };
  condition?: number;
  standing?: number;
  style?: {
    name: string;
  };
  facades?: {
    name: string;
  };
  url?: string;
  availability?: string;
  available_at?: string;
  delivered_at?: string;
  activities?: number[];
  orientations?: number[];
  services?: number[];
  proximities?: number[];
  tags?: number[];
  tags_customized?: Array<{
    comment: string;
  }>;
  pictures?: Array<{
    id: number;
    rank: number;
    url: string;
    url_large?: string;
    url_small?: string;
    width_max?: number;
    height_max?: number;
    internet?: boolean;
    print?: boolean;
    panorama?: boolean;
    comments?: Array<{
      language: string;
      comment: string;
    }>;
  }>;
  medias?: Array<{
    type: string;
    value: string;
    comments?: Array<{
      language: string;
      comment: string;
    }>;
  }>;
  comments?: Array<{
    language: string;
    title?: string;
    subtitle?: string;
    hook?: string;
    comment?: string;
    comment_full?: string;
  }>;
  areas?: Array<{
    type: string | number;
    number?: string | number;
    area?: number;
    flooring?: string | number;
    floor?: {
      id?: number;
      type?: number;
      value?: number;
    };
    orientations?: number[];
    comments?: Array<{
      language: string;
      comment: string;
    }>;
  }>;
  regulations?: Array<{
    type: number;
    value?: string;
    date?: string;
  }>;
  financial?: Array<{
    type: string;
    amount: number;
    year?: number;
  }>;
  created_at: string;
  updated_at: string;
}

export interface ApimoResponse {
  total_items: number;
  timestamp: number;
  properties: ApimoProperty[];
  /** Set by the proxy when the upstream call failed, so it is never mistaken for an empty result. */
  error?: string;
}

// Application Property Interface
export interface Property {
  id: number;
  title: string;
  description: string;
  type: 'buy' | 'rent' | 'seasonal';
  status?: number; // APIMO status (1=published, 30/31/32=sold, etc.)
  price: number;
  pricePeriod?: number; // 1=Jour, 2=Semaine, 3=Quinzaine, 4=Mois, 5=Trimestre, 6=Bimensuel, 7=Semestre, 8=An
  priceFrom?: boolean; // Show "à partir de" before the price even when there is no period
  location: string;
  surface: number;
  bedrooms: number;
  bathrooms: number;
  floors: number;
  images: string[];
  confidential?: boolean;
  featured?: boolean;
  yearBuilt?: number;
  features?: string[];
  reference?: string;
  // Additional fields from Apimo
  rooms: number;
  city?: string;
  // Property type fields for filtering
  category?: number; // APIMO category (1=Appartement, 2=Maison, 9=Villa, etc.)
  subtype?: number; // APIMO subtype
  zipcode?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  currency?: string;
  agent?: {
    name: string;
    email?: string;
    phone?: string;
    mobile?: string;
    image?: string;
  };
  areas?: Array<{
    type: string;
    number?: number;
    area?: number;
    description?: string;
  }>;
  landSurface?: number;
  condition?: number;
  tags?: number[]; // APIMO tags array
  agreementType?: number;
  standing?: number;
  orientation?: string[];
  services?: string[];
  energyRating?: string;
}

// APIMO statuses considered as sold
export const SOLD_STATUSES = [30, 31, 32];
export const isSoldStatus = (status?: number): boolean => !!status && SOLD_STATUSES.includes(status);

// Listings whose Apimo category contradicts how they are actually sold.
// These references are forced to "À vendre" regardless of category/agreement,
// which is the only safe fix while the source data is inconsistent: category
// alone misfiles several listings (6 are category 3 with agreement.type 1, and
// 4 are category 1 with agreement.type 3), so changing the category rule would
// silently reclassify unrelated properties.
//
// Add a reference here when a listing shows up under the wrong tab. Remove it
// once the record is corrected in Apimo.
const FORCED_SALE_REFERENCES = new Set<string>(['86919491', '87603435']);

// Sale listings that must still display a "à partir de" (= starting from) prefix
// before the price, even though they have no price period. Reference 87603435 is
// a sale whose price is a range (value → max), so the "from" wording is kept.
const PRICE_FROM_REFERENCES = new Set<string>(['87603435']);

// Mapping functions
const getCategoryType = (
  category: number,
  subcategory: number,
  reference?: string
): 'buy' | 'rent' | 'seasonal' => {
  if (reference && FORCED_SALE_REFERENCES.has(String(reference).trim())) return 'buy';

  // Category mapping based on APIMO API:
  // 1 = Vente (Sale/Buy) - Tag: "À vendre"
  // 2 = Location (Rental) - Tag: "À louer"
  // 3 = Location saisonnière (Seasonal/Vacation) - Tag: "Vacances"
  if (category === 1) return 'buy';
  if (category === 2) {
    // Subcategory check for seasonal rentals
    if (subcategory === 22 || subcategory === 23) return 'seasonal';
    return 'rent';
  }
  // New development (category 4) with "New construction" subcategory (41)
  // must be listed for sale, not in the seasonal/vacances tab.
  if (category === 4 && subcategory === 41) return 'buy';
  if (category === 3 || category === 4) return 'seasonal'; // Category 3 or 4 = Seasonal
  return 'buy'; // Default fallback
};

const getPropertyTypeLabel = (type: number, subtype: number): string => {
  const typeMap: { [key: number]: string } = {
    1: 'Appartement',
    2: 'Maison',
    3: 'Terrain',
    4: 'Parking',
    5: 'Commerce',
    6: 'Bureau',
    7: 'Immeuble',
    8: 'Château',
    9: 'Villa',
    10: 'Loft',
  };
  
  const subtypeMap: { [key: number]: string } = {
    1: 'Studio',
    2: 'T2',
    3: 'T3',
    4: 'T4',
    5: 'T5+',
    6: 'Duplex',
    7: 'Triplex',
    8: 'Villa',
    9: 'Mas',
    10: 'Bastide',
  };

  const typeLabel = typeMap[type] || 'Propriété';
  const subtypeLabel = subtypeMap[subtype];
  
  return subtypeLabel ? `${typeLabel} ${subtypeLabel}` : typeLabel;
};

const mapApimoToProperty = (apimoProperty: ApimoProperty, language: string = 'fr', t?: any): Property => {
  // Get title directly from API - prefer the comment matching the requested
  // language, falling back to French, English, then any comment.
  const comment = apimoProperty.comments?.find(c => c.language === language) ||
                  apimoProperty.comments?.find(c => c.language === 'fr') ||
                  apimoProperty.comments?.find(c => c.language === 'en') ||
                  apimoProperty.comments?.[0];
  
  const title = comment?.title || getPropertyTypeLabel(apimoProperty.type, apimoProperty.subtype);
  // comment_full may contain a stub like `"` or `""` from the CMS; fall back to the real comment text
  const fullComment = (comment?.comment_full || '').trim();
  const description = (fullComment.length > 2 ? fullComment : '') || comment?.comment || comment?.hook || '';
  
  console.log(`📋 [${apimoProperty.id}] API Title: "${title}"`);
  
  // Get location - try to translate city name if translation function is available
  let cityName = apimoProperty.city?.name || '';
  if (t && cityName) {
    const translatedCity = t(`locations.${cityName}`, { defaultValue: cityName });
    console.log(`🌍 Translating city "${cityName}" to "${translatedCity}" in language:`, language);
    cityName = translatedCity;
  }
  const zipcode = apimoProperty.city?.zipcode || '';
  const location = zipcode ? `${cityName} ${zipcode}` : cityName;
  
  // Get images
  const images = (apimoProperty.pictures || [])
    .sort((a, b) => a.rank - b.rank)
    .map(pic => pic.url)
    .filter(Boolean);
  
  // Fallback image if no pictures
  if (images.length === 0) {
    images.push('https://images.pexels.com/photos/106399/pexels-photo-106399.jpeg?auto=compress&cs=tinysrgb&w=800');
  }
  
  // Calculate bathrooms from areas
  const bathroomAreas = apimoProperty.areas?.filter(area => 
    ['4', '5', '41'].includes(String(area.type)) // bathroom, shower room, toilet
  ) || [];
  const bathrooms = bathroomAreas.reduce((sum, area) => sum + (Number(area.number) || 1), 0);

  // Calculate bedrooms from areas (type 1). The Apimo `bedrooms` field is
  // missing/0 for many listings even when bedrooms are recorded per area, so
  // fall back to summing the bedroom areas.
  const bedroomAreas = apimoProperty.areas?.filter(area =>
    String(area.type) === '1' // bedroom
  ) || [];
  const bedroomsFromAreas = bedroomAreas.reduce((sum, area) => sum + (Number(area.number) || 1), 0);

  // Calculate main rooms from areas (bedroom, living, lounge). Used as a
  // fallback for the `rooms` count when the API omits it.
  const mainRoomAreas = apimoProperty.areas?.filter(area =>
    ['1', '2', '20'].includes(String(area.type)) // bedroom, living, lounge
  ) || [];
  const roomsFromAreas = mainRoomAreas.reduce((sum, area) => sum + (Number(area.number) || 1), 0);
  
  // Get number of floors/levels from floor data
  const floors = Number(apimoProperty.floor?.levels || apimoProperty.floor?.floors || 0);
  
  // Get features from services, proximities, and tags
  const features: string[] = [];
  
  // Add area-based features
  apimoProperty.areas?.forEach(area => {
    const areaComment = area.comments?.find(c => c.language === language)?.comment;
    if (areaComment) {
      features.push(areaComment);
    }
  });
  
  // Add services, orientations, etc.
  if (apimoProperty.services && apimoProperty.services.length > 0) {
    // You can map service IDs to labels here
    const servicesText = t ? t('propertyDetail.roomTypes.services') : 'services';
    features.push(`${apimoProperty.services.length} ${servicesText}`);
  }
  
  // Map area types for detailed view
  const areaTypeMap: { [key: string]: string } = {
    '1': t ? t('propertyDetail.roomTypes.bedroom') : 'Chambre',
    '2': t ? t('propertyDetail.roomTypes.living') : 'Salon',
    '3': t ? t('propertyDetail.roomTypes.kitchen') : 'Cuisine',
    '4': t ? t('propertyDetail.roomTypes.bathroom') : 'Salle de bain',
    '5': t ? t('propertyDetail.roomTypes.showerRoom') : 'Salle d\'eau',
    '6': t ? t('propertyDetail.roomTypes.parking') : 'Parking',
    '15': t ? t('propertyDetail.roomTypes.entrance') : 'Entrée',
    '20': t ? t('propertyDetail.roomTypes.lounge') : 'Séjour',
    '41': t ? t('propertyDetail.roomTypes.wc') : 'WC',
    '68': t ? t('propertyDetail.roomTypes.terrace') : 'Terrasse',
  };
  
  const typeText = t ? t('propertyDetail.roomTypes.type') : 'Type';
  
  const areas = apimoProperty.areas?.map(area => ({
    type: areaTypeMap[String(area.type)] || `${typeText} ${area.type}`,
    number: Number(area.number) || 1,
    area: area.area,
    description: area.comments?.find(c => c.language === language)?.comment || '',
  })) || [];
  
  // Get agent info
  const agent = apimoProperty.user ? {
    name: `${apimoProperty.user.firstname} ${apimoProperty.user.lastname}`,
    email: apimoProperty.user.email,
    phone: apimoProperty.user.phone,
    mobile: apimoProperty.user.mobile,
    image: apimoProperty.user.picture,
  } : undefined;

  const roomsRaw = apimoProperty.rooms;
  const roomsParsed = roomsRaw === undefined || roomsRaw === null || roomsRaw === ''
    ? NaN
    : Number(roomsRaw);
  const bedroomsParsed = apimoProperty.bedrooms === undefined || apimoProperty.bedrooms === null
    ? NaN
    : Number(apimoProperty.bedrooms);
  const apiRoomsCount = Number.isFinite(roomsParsed) && roomsParsed > 0 ? roomsParsed : 0;
  const apiBedroomsCount = Number.isFinite(bedroomsParsed) && bedroomsParsed > 0
    ? bedroomsParsed
    : 0;
  // Resolve bedrooms first (API value, then bedroom areas) without depending on
  // the rooms count, so the two fallbacks can't reference each other.
  const resolvedBedrooms = apiBedroomsCount > 0 ? apiBedroomsCount : bedroomsFromAreas;
  // `rooms` (pièces) must always be a valid, non-null count. Prefer the API
  // value, then the main-room areas, then one more than the bedrooms.
  const roomsCount = apiRoomsCount > 0
    ? apiRoomsCount
    : roomsFromAreas > 0
      ? roomsFromAreas
      : resolvedBedrooms > 0
        ? resolvedBedrooms + 1
        : 0;
  // The API omits `bedrooms` for many listings; fall back to the bedroom areas,
  // then to rooms minus the living room (min 0).
  const bedroomsCount = resolvedBedrooms > 0
    ? resolvedBedrooms
    : Math.max(0, roomsCount - 1);

  return {
    id: apimoProperty.id,
    reference: apimoProperty.reference,
    title,
    description,
    type: getCategoryType(
      apimoProperty.category,
      apimoProperty.subcategory,
      apimoProperty.reference
    ),
    status: apimoProperty.status,
    category: apimoProperty.type, // APIMO type number for filtering
    subtype: apimoProperty.subtype, // APIMO subtype number
    price: apimoProperty.price?.value || 0,
    pricePeriod: apimoProperty.price?.period, // 1=Jour, 2=Semaine, 3=Quinzaine, 4=Mois, 5=Trimestre, 6=Bimensuel, 7=Semestre, 8=An
    // "À partir de" for range-priced sales and for new developments
    // (category 4 = Programme neuf, subcategory 41 = Construction neuve).
    priceFrom:
      (!!apimoProperty.reference && PRICE_FROM_REFERENCES.has(String(apimoProperty.reference).trim())) ||
      (apimoProperty.category === 4 && apimoProperty.subcategory === 41),
    currency: apimoProperty.price?.currency || 'EUR',
    location,
    city: cityName,
    zipcode,
    country: apimoProperty.country,
    surface: apimoProperty.area?.value || apimoProperty.area?.total || 0,
    landSurface: apimoProperty.area?.total,
    rooms: roomsCount,
    bedrooms: bedroomsCount,
    bathrooms,
    floors,
    images,
    yearBuilt: apimoProperty.construction?.construction_year,
    features,
    areas,
    latitude: apimoProperty.latitude,
    longitude: apimoProperty.longitude,
    agent,
    condition: apimoProperty.condition,
    standing: apimoProperty.standing,
    featured: apimoProperty.ranking ? apimoProperty.ranking >= 4 : false,
    confidential: !apimoProperty.publish_address,
    tags: apimoProperty.tags || [],
    agreementType: apimoProperty.agreement?.type,
  };
};

// API Functions
class ApimoService {
  private propertiesCache = new Map<string, Promise<{ properties: Property[]; total: number }>>();

  private buildPropertiesCacheKey(params?: {
    limit?: number;
    offset?: number;
    timestamp?: number;
    step?: number;
    status?: number;
    group?: number;
  }, language?: string): string {
    return JSON.stringify({
      params: params || {},
      language: language || 'fr',
    });
  }

  async getProperties(params?: {
    limit?: number;
    offset?: number;
    timestamp?: number;
    step?: number;
    status?: number;
    group?: number;
    translateDescriptions?: boolean;
  }, t?: any, language?: string): Promise<{ properties: Property[]; total: number }> {
    try {
      const cacheKey = this.buildPropertiesCacheKey(params, language);
      const cachedRequest = this.propertiesCache.get(cacheKey);
      if (cachedRequest) {
        return await cachedRequest;
      }

      const requestPromise = (async () => {
      console.log('🔧 apimoService.getProperties called with params:', params);
      // The Apimo API accepts a single status per request. When no explicit
      // status is requested, fetch live (1) and sold (30/31/32) listings and
      // merge them so sold properties stay visible with a "Vendu" tag.
      const statusesToFetch = params?.status !== undefined ? [params.status] : [1, 30, 31, 32];
      console.log('📂 Fetching statuses:', statusesToFetch);

      const results = await Promise.all(statusesToFetch.map(async (status) => {
        const queryParams = new URLSearchParams();
        if (params?.limit) queryParams.append('limit', params.limit.toString());
        if (params?.offset) queryParams.append('offset', params.offset.toString());
        if (params?.timestamp) queryParams.append('timestamp', params.timestamp.toString());
        if (params?.step) queryParams.append('step', params.step.toString());
        queryParams.append('status', status.toString());
        if (params?.group) queryParams.append('group', params.group.toString());

        const url = `${APIMO_CONFIG.baseUrl}/agencies/${APIMO_CONFIG.agencyId}/properties${
          queryParams.toString() ? '?' + queryParams.toString() : ''
        }`;

        console.log('📍 Fetching from URL:', url);
        console.log('🌐 Environment:', process.env.NODE_ENV);
        console.log('🔑 Base URL:', APIMO_CONFIG.baseUrl);

        // The proxy/serverless function handles authentication
        const headers: HeadersInit = {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        };

        console.log('📤 Sending request...');
        const response = await fetch(url, {
          method: 'GET',
          headers,
        });

        console.log('📥 Response status:', response.status, response.statusText);

        const rawBody = await response.text();

        if (!response.ok) {
          console.error('❌ API Error Response:', rawBody);
          // The proxy reports upstream/auth failures with a JSON body; surface
          // its message so a missing APIMO_TOKEN is not mistaken for "no listings".
          let detail = rawBody;
          try {
            const parsed = JSON.parse(rawBody);
            detail = parsed.error || parsed.detail || parsed.title || rawBody;
          } catch {
            // Not JSON — keep the raw text.
          }
          throw new Error(`Apimo API error ${response.status}: ${detail}`);
        }

        console.log('📦 Parsing response JSON...');
        const data: ApimoResponse = JSON.parse(rawBody);

        // A 200 carrying `error` means the proxy swallowed an upstream failure.
        // Throwing here keeps broken credentials from rendering as an empty page.
        if (data.error) {
          throw new Error(`Apimo proxy error: ${data.error}`);
        }

        return { properties: data.properties || [], total_items: data.total_items || 0 };
      }));

      console.log('📊 Received data:', results);

      console.log('🔄 Mapping properties...');
      const seen = new Set<string>();
      const uniqueProperties = results.flatMap(result => result.properties).filter(prop => {
        const id = String(prop.id);
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
      const properties = uniqueProperties.map(prop => mapApimoToProperty(prop, language || 'fr', t));

      // Translate property names for all languages except English and French.
      // French titles/descriptions come straight from the API and must not be altered.
      if (language && language !== 'en' && language !== 'fr') {
        await this.translatePropertyNames(properties, language, params?.translateDescriptions !== false);
      }

      return {
        properties,
        total: statusesToFetch.length === 1
          ? results[0].total_items
          : properties.length,
      };
      })();

      this.propertiesCache.set(cacheKey, requestPromise);

      try {
        return await requestPromise;
      } catch (error) {
        this.propertiesCache.delete(cacheKey);
        throw error;
      }
    } catch (error) {
      console.error('💥 Error fetching properties from Apimo:', error);
      throw error;
    }
  }

  /**
   * Translate property names and descriptions using browser-side Google Translate
   */
  async translatePropertyNames(properties: Property[], targetLang: string, translateDescriptions: boolean = true): Promise<void> {
    try {
      const { translateBatch } = await import('./browserTranslationService');
      
      // Get all property titles and descriptions
      const titles = properties.map(prop => prop.title);
      const descriptions = translateDescriptions ? properties.map(prop => prop.description) : [];
      
      // Translate all titles and descriptions in parallel
      const translatedTitlesPromise = translateBatch(titles, targetLang, 'auto');
      const translatedDescriptionsPromise = translateDescriptions
        ? translateBatch(descriptions, targetLang, 'auto')
        : Promise.resolve([] as string[]);

      const [translatedTitles, translatedDescriptions] = await Promise.all([
        translatedTitlesPromise,
        translatedDescriptionsPromise
      ]);
      
      // Update property titles and descriptions
      let translatedTitleCount = 0;
      let translatedDescCount = 0;
      properties.forEach((prop, index) => {
        const originalTitle = prop.title;
        const translatedTitle = translatedTitles[index];
        
        if (translatedTitle && translatedTitle !== originalTitle) {
          prop.title = translatedTitle;
          translatedTitleCount++;
        }
        
        if (translateDescriptions) {
          const originalDesc = prop.description;
          const translatedDesc = translatedDescriptions[index];
          
          if (translatedDesc && translatedDesc !== originalDesc) {
            prop.description = translatedDesc;
            translatedDescCount++;
          }
        }
      });
      
      if (translatedTitleCount > 0 || translatedDescCount > 0) {
        console.log(`✅ Translated ${translatedTitleCount} property titles and ${translatedDescCount} descriptions to ${targetLang}`);
      }
    } catch (error) {
      console.error('Translation error:', error);
      // Fail gracefully - keep original names and descriptions
    }
  }

  async getPropertyById(propertyId: number, t?: any, language?: string): Promise<Property | null> {
    try {
      const { properties } = await this.getProperties({ limit: 1000 }, t, language);
      const property = properties.find(p => p.id === propertyId);
      return property || null;
    } catch (error) {
      console.error(`Error fetching property ${propertyId} from Apimo:`, error);
      throw error;
    }
  }
}

export const apimoService = new ApimoService();
export default apimoService;
