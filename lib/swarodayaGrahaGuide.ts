/**
 * Complete Graha (Navagraha), Vara (Weekdays), Lagna/Rashi, Paksha & Roga-Nidana
 * Swara Yoga Reference Data extracted from:
 * "Pavana Vijaya Swarodaya" (KSTS 116, Ed. Kartar Chand Sharma / Commentary Khandelwala)
 */

export interface TattvaGrahaMatrixRow {
  tattvaKey: 'prithvi' | 'jala' | 'agni' | 'vayu' | 'akasha';
  tattvaHi: string;
  tattvaEn: string;
  pingalaGrahaHi: string;
  pingalaGrahaEn: string;
  idaGrahaHi: string;
  idaGrahaEn: string;
  sushumnaGrahaHi: string;
  sushumnaGrahaEn: string;
  resultHi: string;
  resultEn: string;
}

export interface PlanetNadiRow {
  planetHi: string;
  planetEn: string;
  pingalaTattvaHi: string;
  pingalaTattvaEn: string;
  idaTattvaHi: string;
  idaTattvaEn: string;
  sushumnaTattvaHi: string;
  sushumnaTattvaEn: string;
  roleHi: string;
  roleEn: string;
}

export interface WeekdaySwaraRow {
  daysHi: string;
  daysEn: string;
  pakshaHi: string;
  pakshaEn: string;
  favorableNadiHi: string;
  favorableNadiEn: string;
  shlokRef: string;
  guidanceHi: string;
  guidanceEn: string;
}

export interface RashiSwaraRow {
  nadiHi: string;
  nadiEn: string;
  natureHi: string;
  natureEn: string;
  signsHi: string;
  signsEn: string;
  shlokRef: string;
  guidanceHi: string;
  guidanceEn: string;
}

export interface ReverseSwaraDayRow {
  dayHi: string;
  dayEn: string;
  effectHi: string;
  effectEn: string;
}

export interface RogaKhetaRow {
  tattvaHi: string;
  tattvaEn: string;
  causeHi: string;
  causeEn: string;
  shlokRef: string;
}

/** Tattva-by-Nadi matrix directly matching Tattva-Nirnaya Prakarana Shlokas 46-48 (Page 69) */
export const TATTVA_GRAHA_MATRIX: TattvaGrahaMatrixRow[] = [
  {
    tattvaKey: 'prithvi',
    tattvaHi: 'पृथ्वी तत्त्व (पीला • चौकोर)',
    tattvaEn: 'Prithvi / Earth (Yellow • Square)',
    pingalaGrahaHi: 'सूर्य (रवि)',
    pingalaGrahaEn: 'Sun (Surya)',
    idaGrahaHi: 'बुध (Budha)',
    idaGrahaEn: 'Mercury (Budha)',
    sushumnaGrahaHi: 'बुध (Budha)',
    sushumnaGrahaEn: 'Mercury (Budha)',
    resultHi: 'मूल ज्ञान, स्थिर एवं सामान्य कर्मों में सिद्धि (श्लोक ४९)',
    resultEn: 'Steady foundation, earthly stability, success in routine works (v. 49)',
  },
  {
    tattvaKey: 'jala',
    tattvaHi: 'जल तत्त्व (श्वेत • अर्धचन्द्र)',
    tattvaEn: 'Jala / Water (White • Crescent)',
    pingalaGrahaHi: 'शनि (शनैश्चर)',
    pingalaGrahaEn: 'Saturn (Shani)',
    idaGrahaHi: 'चन्द्रमा (Chandra)',
    idaGrahaEn: 'Moon (Chandra)',
    sushumnaGrahaHi: 'चन्द्रमा व शुक्र',
    sushumnaGrahaEn: 'Moon & Venus',
    resultHi: 'जीव-सम्बन्धी शुभ कार्य, प्रीति, पुष्टि, सन्तोष व विजय (श्लोक ४९-५०)',
    resultEn: 'Nourishment, prosperity, harmony, fulfillment & victory (v. 49-50)',
  },
  {
    tattvaKey: 'agni',
    tattvaHi: 'अग्नि / तेज तत्त्व (रक्त • त्रिकोण)',
    tattvaEn: 'Agni / Fire (Red • Triangle)',
    pingalaGrahaHi: 'मंगल (कुज)',
    pingalaGrahaEn: 'Mars (Mangala)',
    idaGrahaHi: 'शुक्र (सित)',
    idaGrahaEn: 'Venus (Shukra)',
    sushumnaGrahaHi: 'सूर्य व मंगल',
    sushumnaGrahaEn: 'Sun & Mars',
    resultHi: 'धातु/रसायन-विज्ञान, तेज बुद्धि; अधिकता में ज्वर या प्रवास (श्लोक ४९-५०)',
    resultEn: 'Metallurgy, sharp intellect, energy; excess signals fever or travel (v. 49-50)',
  },
  {
    tattvaKey: 'vayu',
    tattvaHi: 'वायु तत्त्व (नील-हरित • वृत्त)',
    tattvaEn: 'Vayu / Air (Blue-Green • Circle)',
    pingalaGrahaHi: 'राहु (Rahu)',
    pingalaGrahaEn: 'Rahu (North Node)',
    idaGrahaHi: 'बृहस्पति (गुरु)',
    idaGrahaEn: 'Jupiter (Guru)',
    sushumnaGrahaHi: 'राहु व शनि',
    sushumnaGrahaEn: 'Rahu & Saturn',
    resultHi: 'गतिशीलता, प्रवास, अस्थिरता या कम्पन सम्बन्धी संकेत (श्लोक ५०)',
    resultEn: 'Movement, journey, restlessness or changeability (v. 50)',
  },
  {
    tattvaKey: 'akasha',
    tattvaHi: 'आकाश / व्योम तत्त्व (श्याम • बिन्दुमय)',
    tattvaEn: 'Akasha / Ether (Dark • Dotted)',
    pingalaGrahaHi: '— (प्रमुख ४ ग्रह वर्णित)',
    pingalaGrahaEn: '— (4 planets specified)',
    idaGrahaHi: '— (प्रमुख ४ ग्रह वर्णित)',
    idaGrahaEn: '— (4 planets specified)',
    sushumnaGrahaHi: 'बृहस्पति (गुरु)',
    sushumnaGrahaEn: 'Jupiter (Guru)',
    resultHi: 'सांसारिक कार्यों में शून्यता/निष्फलता; केवल ध्यान-साधना श्रेष्ठ (श्लोक ४९, ५१)',
    resultEn: 'Void for worldly undertakings; reserved for meditation & yogic silence (v. 49, 51)',
  },
];

/** Planet-by-planet lookup summarizing Tattva-Nirnaya Prakarana Shlokas 46-48 */
export const NAVAGRAHA_SWARA_ROWS: PlanetNadiRow[] = [
  {
    planetHi: '१. सूर्य (रवि)',
    planetEn: '1. Sun (Surya)',
    pingalaTattvaHi: 'पृथ्वी तत्त्व',
    pingalaTattvaEn: 'Prithvi (Earth)',
    idaTattvaHi: '—',
    idaTattvaEn: '—',
    sushumnaTattvaHi: 'अग्नि तत्त्व',
    sushumnaTattvaEn: 'Agni (Fire)',
    roleHi: 'पिंगला नाड़ी (दक्षिण स्वर) के स्वामी; सूर्योदय व कृष्ण प्रतिपदा के प्रथम स्वर के नायक।',
    roleEn: 'Lord of Pingala (Right Nostril); governs sunrise breath & Krishna Pratipada dawn cycle.',
  },
  {
    planetHi: '२. चन्द्रमा (सोम)',
    planetEn: '2. Moon (Chandra)',
    pingalaTattvaHi: '—',
    pingalaTattvaEn: '—',
    idaTattvaHi: 'जल तत्त्व',
    idaTattvaEn: 'Jala (Water)',
    sushumnaTattvaHi: 'जल तत्त्व',
    sushumnaTattvaEn: 'Jala (Water)',
    roleHi: 'इड़ा नाड़ी (वाम स्वर) के स्वामी; शुक्ल प्रतिपदा तथा समस्त सौम्य व स्थिर कार्यों के कारक।',
    roleEn: 'Lord of Ida (Left Nostril); governs Shukla Pratipada dawn & all gentle, lasting deeds.',
  },
  {
    planetHi: '३. मंगल (कुज)',
    planetEn: '3. Mars (Mangala)',
    pingalaTattvaHi: 'अग्नि तत्त्व',
    pingalaTattvaEn: 'Agni (Fire)',
    idaTattvaHi: '—',
    idaTattvaEn: '—',
    sushumnaTattvaHi: 'अग्नि तत्त्व',
    sushumnaTattvaEn: 'Agni (Fire)',
    roleHi: 'पिंगला व सुषुम्ना दोनों में अग्नि तत्त्व में स्थित; साहसिक, पराक्रम व तेजस्वी कर्मों का सूचक।',
    roleEn: 'Resides in Agni Tattva in both Pingala & Sushumna; fuels vigor, courage & intense action.',
  },
  {
    planetHi: '४. बुध (Budha)',
    planetEn: '4. Mercury (Budha)',
    pingalaTattvaHi: '—',
    pingalaTattvaEn: '—',
    idaTattvaHi: 'पृथ्वी तत्त्व',
    idaTattvaEn: 'Prithvi (Earth)',
    sushumnaTattvaHi: 'पृथ्वी तत्त्व',
    sushumnaTattvaEn: 'Prithvi (Earth)',
    roleHi: 'इड़ा व सुषुम्ना में पृथ्वी तत्त्व में स्थित; बुद्धि, विद्या, व्यापार व बुधवार को वाम नाड़ी में सिद्धिदायक।',
    roleEn: 'Resides in Prithvi Tattva in Ida & Sushumna; supports speech, trade, wisdom & Wednesday Ida.',
  },
  {
    planetHi: '५. बृहस्पति (गुरु)',
    planetEn: '5. Jupiter (Guru)',
    pingalaTattvaHi: '—',
    pingalaTattvaEn: '—',
    idaTattvaHi: 'वायु तत्त्व',
    idaTattvaEn: 'Vayu (Air)',
    sushumnaTattvaHi: 'आकाश / व्योम तत्त्व',
    sushumnaTattvaEn: 'Akasha (Ether)',
    roleHi: 'इड़ा के वायु तत्त्व व सुषुम्ना के आकाश तत्त्व में स्थित; गुरु-दीक्षा, ज्ञान व गुरुवार को वाम नाड़ी में श्रेष्ठ।',
    roleEn: 'In Vayu in Ida and Akasha in Sushumna; governs wisdom, initiation, meditation & Thursday Ida.',
  },
  {
    planetHi: '६. शुक्र (सित)',
    planetEn: '6. Venus (Shukra)',
    pingalaTattvaHi: '—',
    pingalaTattvaEn: '—',
    idaTattvaHi: 'अग्नि / तेज तत्त्व',
    idaTattvaEn: 'Agni / Tejas',
    sushumnaTattvaHi: 'जल तत्त्व',
    sushumnaTattvaEn: 'Jala (Water)',
    roleHi: 'इड़ा के तेज तत्त्व व सुषुम्ना के जल तत्त्व में स्थित; शुक्रवार को वाम नाड़ी में सर्वकार्य-सिद्धिदायक।',
    roleEn: 'In Agni/Tejas in Ida and Jala in Sushumna; grants artistic, relational & Friday Ida fulfillment.',
  },
  {
    planetHi: '७. शनि (शनैश्चर)',
    planetEn: '7. Saturn (Shani)',
    pingalaTattvaHi: 'जल तत्त्व',
    pingalaTattvaEn: 'Jala (Water)',
    idaTattvaHi: '—',
    idaTattvaEn: '—',
    sushumnaTattvaHi: 'वायु तत्त्व',
    sushumnaTattvaEn: 'Vayu (Air)',
    roleHi: 'पिंगला के जल तत्त्व व सुषुम्ना के वायु तत्त्व में स्थित; पिंगला व स्थिर तप में अनुशासन का कारक।',
    roleEn: 'In Jala in Pingala and Vayu in Sushumna; represents endurance, discipline & subtle Vayu force.',
  },
  {
    planetHi: '८. राहु (Rahu)',
    planetEn: '8. Rahu (North Node)',
    pingalaTattvaHi: 'वायु तत्त्व',
    pingalaTattvaEn: 'Vayu (Air)',
    idaTattvaHi: '—',
    idaTattvaEn: '—',
    sushumnaTattvaHi: 'वायु तत्त्व',
    sushumnaTattvaEn: 'Vayu (Air)',
    roleHi: 'पिंगला व सुषुम्ना दोनों में वायु तत्त्व में स्थित; तीव्र परिवर्तन, प्रवास व आकस्मिक गति का सूचक।',
    roleEn: 'Resides in Vayu Tattva in both Pingala & Sushumna; marks sudden shifts & restless motion.',
  },
  {
    planetHi: '९. केतु (ग्रंथ टिप्पणी)',
    planetEn: '9. Ketu (Text Note)',
    pingalaTattvaHi: '—',
    pingalaTattvaEn: '—',
    idaTattvaHi: '—',
    idaTattvaEn: '—',
    sushumnaTattvaHi: 'आध्यात्मिक मोक्ष भाव',
    sushumnaTattvaEn: 'Moksha / Inner Silence',
    roleHi: 'पवनविजय स्वरोदय के तत्त्वनिर्णय श्लोक ४६–४८ में उपरोक्त ८ ग्रहों (रवि से राहु) का स्पष्ट नामोल्लेख है; केतु पृथक् रूप से उक्त तीन श्लोकों में नामांकित नहीं है।',
    roleEn: 'Tattva-Nirnaya v. 46-48 explicitly maps the 8 named planets above (Sun through Rahu); Ketu is not separately named in those three verses.',
  },
];

export const WEEKDAY_SWARA_ROWS: WeekdaySwaraRow[] = [
  {
    daysHi: 'गुरुवार, शुक्रवार, बुधवार, सोमवार',
    daysEn: 'Thursday, Friday, Wednesday, Monday',
    pakshaHi: 'शुक्ल पक्ष (विशेषतः)',
    pakshaEn: 'Shukla Paksha (Waxing Moon)',
    favorableNadiHi: 'इड़ा / वाम नाड़ी (चन्द्र स्वर)',
    favorableNadiEn: 'Ida / Left Nostril (Chandra)',
    shlokRef: 'स्वर-प्रकरण श्लोक ६५',
    guidanceHi: 'इन सौम्य वारों में वाम नाड़ी प्रवाहित रहते किए गए सभी शुभ कार्य निश्चित रूप से सिद्ध होते हैं।',
    guidanceEn: 'All auspicious endeavors begun while Ida Nadi flows on these gentle weekdays attain definite success.',
  },
  {
    daysHi: 'शुक्ल प्रतिपदा, द्वितीया, तृतीया (१–३ दिन)',
    daysEn: 'Shukla Pratipada, Dwitiya, Tritiya (Days 1–3)',
    pakshaHi: 'शुक्ल पक्ष (प्रातःकाल)',
    pakshaEn: 'Shukla Paksha (Sunrise)',
    favorableNadiHi: 'चन्द्र नाड़ी से क्रम आरम्भ',
    favorableNadiEn: 'Starts with Chandra Nadi',
    shlokRef: 'स्वर-प्रकरण श्लोक ६०–६१',
    guidanceHi: 'शुक्ल पक्ष के आरम्भ में चन्द्र नाड़ी, फिर ३-३ दिन के क्रम से ढाई-ढाई घड़ी में नाड़ी बदलती है।',
    guidanceEn: 'Morning breath opens with Ida for the first 3 days of Shukla Paksha, cycling every 2.5 ghadis (~1 hour).',
  },
  {
    daysHi: 'कृष्ण प्रतिपदा, द्वितीया, तृतीया (१–३ दिन)',
    daysEn: 'Krishna Pratipada, Dwitiya, Tritiya (Days 1–3)',
    pakshaHi: 'कृष्ण पक्ष (प्रातःकाल)',
    pakshaEn: 'Krishna Paksha (Waning Moon)',
    favorableNadiHi: 'सूर्य / पिंगला नाड़ी से क्रम आरम्भ',
    favorableNadiEn: 'Starts with Surya Nadi',
    shlokRef: 'स्वर-प्रकरण श्लोक ६०–६१',
    guidanceHi: 'कृष्ण पक्ष के आरम्भ में सूर्य नाड़ी प्रवाहित होती है, फिर विपरीत क्रम से दोनों नाड़ियाँ चलती हैं।',
    guidanceEn: 'Morning breath opens with Pingala for the first 3 days of Krishna Paksha, alternating smoothly.',
  },
  {
    daysHi: 'सोमवार (शुक्ल द्वितीया विशेष योग)',
    daysEn: 'Monday on Shukla Dwitiya (Special Yoga)',
    pakshaHi: 'शुक्ल पक्ष द्वितीया',
    pakshaEn: 'Shukla Dwitiya',
    favorableNadiHi: 'सूर्य नाड़ी (दक्षिण स्वर)',
    favorableNadiEn: 'Surya Nadi (Pingala)',
    shlokRef: 'स्वर-प्रकरण श्लोक ७२',
    guidanceHi: 'शुक्ल द्वितीया के सोमवार को चन्द्र के स्थान पर सूर्य नाड़ी बहे तो पुरुषों को विशेष लाभ, जय व सुख मिलता है।',
    guidanceEn: 'When Pingala flows instead of Ida on a Shukla Dwitiya Monday, it yields rare victory, gain & happiness.',
  },
  {
    daysHi: 'सूर्योदय, मध्याह्न व सायंकाल',
    daysEn: 'Sunrise, Midday & Evening Alignment',
    pakshaHi: 'दैनिक काल-नियम',
    pakshaEn: 'Daily Diurnal Cycle',
    favorableNadiHi: 'प्रातः/मध्याह्न चन्द्र • सायं/सूर्योदय सूर्य (सन्दर्भानुसार)',
    favorableNadiEn: 'Balanced Sunrise Surya / Moonrise Ida & Morning-Noon Ida / Dusk Surya',
    shlokRef: 'स्वर-प्रकरण श्लोक ७३ व ७८',
    guidanceHi: 'सूर्योदय पर सूर्य व चन्द्रोदय पर चन्द्र नाड़ी शुभ (श्लोक ७३); प्रातः-मध्याह्न में चन्द्र व सायं सूर्य नाड़ी नित्य विजय देती है (श्लोक ७८)।',
    guidanceEn: 'Harmony at solar/lunar rise (v. 73) and lunar calm morning/noon shifting to solar vigor at dusk (v. 78) grants continuous victory.',
  },
];

export const RASHI_SWARA_ROWS: RashiSwaraRow[] = [
  {
    nadiHi: 'चन्द्र / इड़ा नाड़ी (वाम स्वर)',
    nadiEn: 'Ida / Chandra Nadi (Left Nostril)',
    natureHi: 'सम, शीतल व सौम्य लग्न (६ राशियाँ)',
    natureEn: 'Even, Cooling & Gentle Signs (6 Rashis)',
    signsHi: 'वृषभ (२), कर्क (४), कन्या (६), वृश्चिक (८), मकर/मृग (१०), मीन (१२)',
    signsEn: 'Taurus (2), Cancer (4), Virgo (6), Scorpio (8), Capricorn (10), Pisces (12)',
    shlokRef: 'स्वर-प्रकरण श्लोक ६७',
    guidanceHi: 'इन ६ संक्रान्ति/लग्नों के उदय में वाम (चन्द्र) नाड़ी का प्रवाह अत्यंत शुभ व सिद्धिदायक होता है।',
    guidanceEn: 'When Chandra Nadi flows during the rise of these 6 even signs, auspicious and stable results follow.',
  },
  {
    nadiHi: 'सूर्य / पिंगला नाड़ी (दक्षिण स्वर)',
    nadiEn: 'Pingala / Surya Nadi (Right Nostril)',
    natureHi: 'विषम, उष्ण व गतिशील लग्न (६ राशियाँ)',
    natureEn: 'Odd, Heating & Dynamic Signs (6 Rashis)',
    signsHi: 'मेष (१), मिथुन (३), सिंह (५), तुला (७), धनु (९), कुम्भ (११)',
    signsEn: 'Aries (1), Gemini (3), Leo (5), Libra (7), Sagittarius (9), Aquarius (11)',
    shlokRef: 'स्वर-प्रकरण श्लोक ६८',
    guidanceHi: 'इन ६ विषम संक्रान्ति/लग्नों में दक्षिण (सूर्य) नाड़ी का प्रवाह शुभ फल और शुभाशुभ का स्पष्ट निर्णय देता है।',
    guidanceEn: 'Right-nostril Pingala flow during these 6 odd Lagnas brings favorable outcomes and clear judgment.',
  },
];

export const REVERSE_SWARA_DAYS: ReverseSwaraDayRow[] = [
  { dayHi: 'प्रथम दिन', dayEn: 'Day 1', effectHi: 'मन में उद्वेग, चिंता व कोप (क्रोध)', effectEn: 'Mental agitation & anger (Udvega)' },
  { dayHi: 'द्वितीय दिन', dayEn: 'Day 2', effectHi: 'धन और आर्थिक संसाधन की हानि', effectEn: 'Financial or material loss' },
  { dayHi: 'तृतीय दिन', dayEn: 'Day 3', effectHi: 'स्थान परिवर्तन अथवा प्रवास (विदेश गमन)', effectEn: 'Unplanned travel or displacement' },
  { dayHi: 'चतुर्थ दिन', dayEn: 'Day 4', effectHi: 'इष्ट वस्तु या प्रियजन/लक्ष्य की हानि', effectEn: 'Loss of cherished object or goal' },
  { dayHi: 'पाँचवाँ दिन', dayEn: 'Day 5', effectHi: 'राजकीय बाधा, पद या प्रतिष्ठा में विध्न', effectEn: 'Administrative / status disruption' },
  { dayHi: 'छठा दिन', dayEn: 'Day 6', effectHi: 'समस्त कार्यों और संपत्ति का ह्रास (सर्वार्थनाश)', effectEn: 'Broad setbacks in wealth & efforts' },
  { dayHi: 'सातवाँ दिन', dayEn: 'Day 7', effectHi: 'शारीरिक व्याधि (रोग) और मानसिक दुःख', effectEn: 'Physical illness and sorrow' },
  { dayHi: 'आठवाँ दिन', dayEn: 'Day 8', effectHi: 'मृत्यु-तुल्य गंभीर संकट (तीनों काल लगातार विपरीत चलने पर)', effectEn: 'Critical life danger if persistent across all 3 daily periods' },
];

export const ROGA_KHETA_ROWS: RogaKhetaRow[] = [
  {
    tattvaHi: 'पृथ्वी तत्त्व',
    tattvaEn: 'Prithvi (Earth)',
    causeHi: 'स्वरोग — अपने ही शरीर, आहार-विहार अथवा प्रारब्ध कर्म से उत्पन्न रोग',
    causeEn: 'Sva-roga — bodily lifestyle or prarabdha karmic origin',
    shlokRef: 'रोग-प्रकरण श्लोक १',
  },
  {
    tattvaHi: 'जल तत्त्व',
    tattvaEn: 'Jala (Water)',
    causeHi: 'जलमातृका दोष — जल-संबंधी अथवा शीत-कफजन्य सूक्ष्म प्रभाव',
    causeEn: 'Jalamatrka dosha — water-element / subtle kapha imbalance',
    shlokRef: 'रोग-प्रकरण श्लोक १',
  },
  {
    tattvaHi: 'तेज / अग्नि तत्त्व',
    tattvaEn: 'Tejas / Agni (Fire)',
    causeHi: 'खेट (ग्रह-दोष) — प्रतिकूल ग्रहों की पीड़ा या उग्र पित्त-ऊर्जा जनित कष्ट',
    causeEn: 'Kheta (Graha-dosha) — planetary affliction or intense pitta/fiery distress',
    shlokRef: 'रोग-प्रकरण श्लोक १',
  },
  {
    tattvaHi: 'वायु व आकाश तत्त्व',
    tattvaEn: 'Vayu & Akasha',
    causeHi: 'शाकिनी-दोष अथवा पितृ-दोष — सूक्ष्म वायु-विकार एवं पूर्वज-सम्बन्धी दोष (अतः तत्त्वानुसार उपचार करें)',
    causeEn: 'Shakini or Pitru dosha — subtle energetic or ancestral imbalance (remedy accordingly)',
    shlokRef: 'रोग-प्रकरण श्लोक १',
  },
];
