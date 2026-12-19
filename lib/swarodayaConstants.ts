export type SwarodayaChapterKey =
  | 'swara'
  | 'tattva'
  | 'yuddha'
  | 'garbha'
  | 'samvatsara'
  | 'roga'
  | 'kaala'
  | 'naadi';

export type SwarodayaBuiltInCategoryKey =
  | 'ida_chandra'
  | 'pingala_surya'
  | 'sushumna_dhyan'
  | 'pancha_tattva'
  | 'daily_karma'
  | 'health_roga'
  | 'family_garbha'
  | 'time_destiny'
  | 'aatma_tatva'
  | 'graha_swara';

export type SwarodayaCategoryKey = SwarodayaBuiltInCategoryKey | (string & {});

export interface SwarodayaChapterMeta {
  key: SwarodayaChapterKey;
  order: number;
  titleEn: string;
  titleHi: string;
  subtitleEn: string;
  subtitleHi: string;
}

export interface SwarodayaCategoryMeta {
  key: SwarodayaCategoryKey;
  order: number;
  titleEn: string;
  titleHi: string;
  descriptionEn: string;
  descriptionHi: string;
  doSummaryEn: string;
  doSummaryHi: string;
  dontSummaryEn: string;
  dontSummaryHi: string;
  color: string;
  isCustom?: boolean;
}

export const SWARODAYA_CHAPTERS: SwarodayaChapterMeta[] = [
  {
    key: 'swara',
    order: 1,
    titleEn: '1. Swara Prakarana',
    titleHi: '१. स्वर-प्रकरण',
    subtitleEn: 'Ida, Pingala, Sushumna Nadis & auspicious breath currents',
    subtitleHi: 'इड़ा, पिंगला, सुषुम्ना नाड़ी, हंस मंत्र व श्वास-प्रवाह का मूल विज्ञान',
  },
  {
    key: 'tattva',
    order: 2,
    titleEn: '2. Tattva Nirnaya',
    titleHi: '२. तत्त्वनिर्णय-प्रकरण',
    subtitleEn: 'Pancha Tattva (Earth, Water, Fire, Air, Ether) recognition',
    subtitleHi: 'पृथ्वी, जल, अग्नि, वायु व आकाश पंचतत्त्वों की पहचान और फल',
  },
  {
    key: 'yuddha',
    order: 3,
    titleEn: '3. Yuddha & Victory',
    titleHi: '३. युद्ध व विजय-प्रकरण',
    subtitleEn: 'Swara alignment for courage, conflict resolution & victory',
    subtitleHi: 'विजय, साहस, कठिन कार्यों और प्रतिद्वंद्विता में स्वर-संतुलन',
  },
  {
    key: 'garbha',
    order: 4,
    titleEn: '4. Garbha Prakarana',
    titleHi: '४. गर्भ-प्रकरण',
    subtitleEn: 'Progeny science, harmony & auspicious household timing',
    subtitleHi: 'गर्भ-संस्कार, संतान कल्याण व गृहस्थ संतुलन का स्वर-विवेक',
  },
  {
    key: 'samvatsara',
    order: 5,
    titleEn: '5. Samvatsara Prakarana',
    titleHi: '५. संवत्सर-प्रकरण',
    subtitleEn: 'Annual cycles, rainfall, harvest & seasonal forecasts',
    subtitleHi: 'संवत्सर फल, वर्षा, अन्न-समृद्धि व ऋतु-प्रवाह का सूक्ष्म ज्ञान',
  },
  {
    key: 'roga',
    order: 6,
    titleEn: '6. Roga (Health & Healing)',
    titleHi: '६. रोग व स्वास्थ्य-प्रकरण',
    subtitleEn: 'Preventing illness and restoring vitality through breath control',
    subtitleHi: 'रोग निवारण, औषधि-सेवन और श्वास-नियमन से दीर्घायु व आरोग्य',
  },
  {
    key: 'kaala',
    order: 7,
    titleEn: '7. Kaala Prakarana',
    titleHi: '७. काल-प्रकरण',
    subtitleEn: 'Signs of time, mortality awareness & Prana contemplation',
    subtitleHi: 'काल-ज्ञान, जीवन-सजगता व प्राण-चेतना के सूक्ष्म संकेत',
  },
  {
    key: 'naadi',
    order: 8,
    titleEn: '8. Naadi Prakarana',
    titleHi: '८. नाड़ी-प्रकरण',
    subtitleEn: 'Subtle energy channels, meditation & supreme liberation',
    subtitleHi: 'सूक्ष्म नाड़ी-चक्र, ध्यान, समाधि और आत्म-साक्षात्कार का निष्कर्ष',
  },
];

export const SWARODAYA_CATEGORIES: SwarodayaCategoryMeta[] = [
  {
    key: 'ida_chandra',
    order: 1,
    titleEn: '1. Ida / Moon Swara (Left)',
    titleHi: '१. इड़ा / चन्द्र स्वर (बायाँ)',
    descriptionEn: 'Cooling lunar breath through the left nostril — ideal for peaceful, creative, healing, and auspicious long-term works.',
    descriptionHi: 'बाएँ नथुने से प्रवाहित शीतल चन्द्र स्वर — शांति, विद्या, शुभ आरंभ, मैत्री व स्थिर कार्यों के लिए श्रेष्ठ।',
    doSummaryEn: 'Start peaceful, artistic, study, travel, charity, and long-term auspicious tasks when Ida flows.',
    doSummaryHi: 'अध्ययन, शांत निर्णय, शुभ यात्रा, मित्रता और स्वास्थ्य-संवर्धन के कार्य इड़ा स्वर में करें।',
    dontSummaryEn: 'Avoid fierce disputes, anger, or heavy aggressive tasks during Moon Swara.',
    dontSummaryHi: 'चन्द्र स्वर चलते समय क्रोध, विवाद या उग्र स्वभाव के कार्यों से बचें।',
    color: 'from-sky-600 to-cyan-700',
  },
  {
    key: 'pingala_surya',
    order: 2,
    titleEn: '2. Pingala / Sun Swara (Right)',
    titleHi: '२. पिंगला / सूर्य स्वर (दायाँ)',
    descriptionEn: 'Warm solar breath through the right nostril — generates energy, digestive fire, courage, and swift action.',
    descriptionHi: 'दाएँ नथुने से प्रवाहित ऊष्मायुक्त सूर्य स्वर — पाचन, पुरुषार्थ, कठिन कार्य, साहस व ऊर्जा के लिए उत्तम।',
    doSummaryEn: 'Eat meals, do physical exercise, bold negotiations, or challenging tasks when Pingala is active.',
    doSummaryHi: 'भोजन, व्यायाम, कठिन कार्य, निर्णय व ऊर्जा-प्रमुख कर्म सूर्य स्वर चलने पर करें।',
    dontSummaryEn: 'Do not undertake delicate emotional reconciliation or cooling tasks in extreme solar heat.',
    dontSummaryHi: 'सूर्य स्वर के अतिरेक में उतावलेपन या क्रोध से कोई संबंध न बिगाड़ें।',
    color: 'from-amber-600 to-orange-700',
  },
  {
    key: 'sushumna_dhyan',
    order: 3,
    titleEn: '3. Sushumna & Meditation',
    titleHi: '३. सुषुम्ना व ध्यान-साधना',
    descriptionEn: 'Balanced breath flowing evenly through both nostrils — dedicated solely to Yoga, mantra, contemplation, and inner stillness.',
    descriptionHi: 'दोनों नासिकाओं में सम-प्रवाह (सुषुम्ना) — केवल ध्यान, जप, योग और ईश्वर-चिंतन का परम काल।',
    doSummaryEn: 'Sit calmly for meditation, Prana-dharana, or sacred contemplation whenever Sushumna activates.',
    doSummaryHi: 'सुषुम्ना चलते ही मौन, ध्यान, प्राणायाम और ईश्वरीय चिंतन में मन लगाएं।',
    dontSummaryEn: 'Do not initiate worldly deals, travel, or external disputes during Sushumna flow.',
    dontSummaryHi: 'सुषुम्ना प्रवाह के समय सांसारिक लेन-देन, क्रोध या नई भौतिक योजनाओं की शुरुआत न करें।',
    color: 'from-purple-600 to-indigo-700',
  },
  {
    key: 'pancha_tattva',
    order: 4,
    titleEn: '4. Five Elements (Pancha Tattva)',
    titleHi: '४. पंचतत्त्व विज्ञान (पृथ्वी, जल, अग्नि, वायु, आकाश)',
    descriptionEn: 'Recognizing the active element inside breath (Earth, Water, Fire, Air, Ether) by length, direction, taste, and shape.',
    descriptionHi: 'श्वास की लंबाई, दिशा व गति से शरीर में सक्रिय पृथ्वी, जल, अग्नि, वायु व आकाश तत्त्व को पहचानना।',
    doSummaryEn: 'Choose harmonious actions during Earth (Prithvi) and Water (Apas) Tattvas for steady fulfillment.',
    doSummaryHi: 'पृथ्वी व जल तत्त्व के समय स्थिर, स्थायी और लोक-कल्याण के कार्य संपन्न करें।',
    dontSummaryEn: 'Avoid major undertakings during Air (Vayu) or Ether (Akasha) turbulence.',
    dontSummaryHi: 'वायु या आकाश तत्त्व की चंचलता में जल्दबाज़ी के बड़े निर्णय लेने से बचें।',
    color: 'from-teal-600 to-emerald-700',
  },
  {
    key: 'daily_karma',
    order: 5,
    titleEn: '5. Daily Action, Travel & Victory',
    titleHi: '५. दैनिक कार्य, यात्रा व सफलता',
    descriptionEn: 'Practical alignment of stepping out, directional travel, public speaking, and work success with the fuller Swara.',
    descriptionHi: 'घर से निकलने, दिशा-यात्रा, कार्य-सिद्धि और विवाद-विजय में पूर्ण स्वर (चलते हुए स्वर की ओर पग) का नियम।',
    doSummaryEn: 'Lead your first step with the foot matching the active Swara and align journeys favorably.',
    doSummaryHi: 'जिस ओर का स्वर चल रहा हो, यात्रा व शुभ कार्य की शुरुआत उसी ओर का पैर आगे बढ़ाकर करें।',
    dontSummaryEn: 'Do not force important launches against unbalanced breath or agitated mind.',
    dontSummaryHi: 'अशांत मन और विपरीत स्वर की हड़बड़ी में महत्त्वपूर्ण कार्य शुरू न करें।',
    color: 'from-emerald-600 to-green-700',
  },
  {
    key: 'health_roga',
    order: 6,
    titleEn: '6. Health, Vitality & Healing',
    titleHi: '६. स्वास्थ्य, रोग-निवारण व दीर्घायु',
    descriptionEn: 'Balancing Chandra & Surya Nadis to cool fever, aid digestion, improve sleep, and maintain vibrant vitality.',
    descriptionHi: 'चन्द्र व सूर्य स्वर के संतुलन से ज्वर-शमन, पाचन-सुधार, औषधि-सेवन व निरोगी दीर्घ जीवन।',
    doSummaryEn: 'Use opposite nostril awareness gently (rest on right side after meals, balance fever with cooling Ida).',
    doSummaryHi: 'भोजन के बाद वाम करवट (सूर्य स्वर सक्रिय) व स्वास्थ्य अनुकूल श्वास-नियमन का अभ्यास करें।',
    dontSummaryEn: 'Do not neglect irregular breath warnings or overstrain the body.',
    dontSummaryHi: 'अस्वस्थ श्वास, अतिभोग और निद्रा-असंतुलन की अनदेखी न करें।',
    color: 'from-rose-600 to-red-700',
  },
  {
    key: 'family_garbha',
    order: 7,
    titleEn: '7. Family Harmony & Garbha',
    titleHi: '७. गृहस्थ व गर्भ-संस्कार विज्ञान',
    descriptionEn: 'Classical Swara insights on household harmony, marital timing, and virtuous progeny.',
    descriptionHi: 'गृहस्थ जीवन में सद्भाव, स्वास्थ्य तथा सुसंस्कारी संतान के लिए स्वर-विज्ञान के नियम।',
    doSummaryEn: 'Keep mind serene, virtuous, and aligned with natural lunar-solar balance in family life.',
    doSummaryHi: 'पारिवारिक जीवन में शुद्ध विचार, संयम और प्राकृतिक स्वर-लय का पालन करें।',
    dontSummaryEn: 'Do not act with agitation, intoxicants, or disrespectful intent in household relations.',
    dontSummaryHi: 'क्रोधावेश, व्यसन या असंतुलित अवस्था में कोई पारिवारिक संकल्प न लें।',
    color: 'from-pink-600 to-rose-700',
  },
  {
    key: 'time_destiny',
    order: 8,
    titleEn: '8. Time Cycles, Seasons & Kaala',
    titleHi: '८. संवत्सर, समय व काल-बोध',
    descriptionEn: 'Observing sunrise breath transitions across fortnights, months, and years, plus awareness of finite life.',
    descriptionHi: 'प्रातः सूर्योदय के समय शुक्ल-कृष्ण पक्ष अनुसार स्वर-परिवर्तन, वर्षफल व अमूल्य आयु-बोध।',
    doSummaryEn: 'Observe sunrise breath daily and use every finite breath mindfully for noble deeds.',
    doSummaryHi: 'प्रातः जागते ही श्वास-निरीक्षण करें और अमूल्य जीवन का उपयोग सार्थक व शुद्ध कर्म में करें।',
    dontSummaryEn: 'Do not live carelessly forgetting that time and breath are precious.',
    dontSummaryHi: 'आलस्य में समय गँवाकर शरीर के अमूल्य श्वासों को व्यर्थ न खोएँ।',
    color: 'from-cyan-600 to-blue-700',
  },
  {
    key: 'aatma_tatva',
    order: 9,
    titleEn: '9. Aatma Tatva & Shiva-Parvati Samvad',
    titleHi: '९. आत्मतत्त्व व शिव-पार्वती संवाद',
    descriptionEn: 'Supreme non-dual philosophy of Hamsa (So’ham), cosmic creation from Shiva-Shakti, and inner liberation.',
    descriptionHi: 'हंस-मंत्र (सोऽहम्), शिव-शक्ति संवाद, ब्रह्माण्ड-उत्पत्ति व आत्म-ज्ञान का परम दर्शन।',
    doSummaryEn: 'Recognize the “Sa” and “Ha” (Hamsa) Ajapa Japa happening spontaneously in every breath.',
    doSummaryHi: 'प्रत्येक आती-जाती श्वास में स्वतः चलने वाले "सोऽहम् / हंस" अजपा जप को अनुभव करें।',
    dontSummaryEn: 'Do not overlook the inner Guru of breath while searching only outside.',
    dontSummaryHi: 'अपने ही शरीर में स्थित इस दिव्य स्वर-ज्योति को भूलकर बाहर भ्रम में न भटकें।',
    color: 'from-indigo-600 to-violet-700',
  },
  {
    key: 'graha_swara',
    order: 10,
    titleEn: '10. Graha, Vara & Swara Alignment',
    titleHi: '१०. ग्रह, वार, लग्न व स्वर योग',
    descriptionEn:
      'Navagraha placements across Pingala, Ida & Sushumna Nadis and the 5 Tattvas, auspicious weekdays, Zodiac Lagna alignment, Sankranti, and planetary dosha indicators.',
    descriptionHi:
      'पिंगला, इड़ा व सुषुम्ना नाड़ी के पाँचों तत्त्वों में नवग्रहों की स्थिति (तत्त्वनिर्णय श्लोक ४६–४८), शुभ वार, १२ लग्न/राशि, संक्रान्ति एवं तेज तत्त्व के ग्रह-दोष रोग संकेत।',
    doSummaryEn:
      'Align deeds with active Nadi-Tattva planetary lords, favor Shukla Paksha Mon/Wed/Thu/Fri in Ida Nadi, and remember steady Swara overcomes planetary obstacles.',
    doSummaryHi:
      'इड़ा व पिंगला के अनुकूल ग्रह-तत्त्व पहचानकर कर्म करें; शुक्ल पक्ष के सोम, बुध, गुरु व शुक्र को इड़ा नाड़ी में शुभ कार्य निश्चित सिद्ध होते हैं।',
    dontSummaryEn:
      'Avoid mundane disputes during Sushumna or Akasha dominance, and do not ignore multi-day reverse Swara cycles or Tejas-Tattva Graha dosha health signals.',
    dontSummaryHi:
      'सुषुम्ना, आकाश तत्त्व या लगातार विपरीत स्वर चलते समय बड़े विवाद व आर्थिक जोखिम न लें; तेज तत्त्व के रोग प्रश्न में ग्रह-दोष की अनदेखी न करें।',
    color: 'from-amber-600 to-orange-700',
  },
];

export interface SwarodayaVerseInput {
  chapter: SwarodayaChapterKey;
  shlokNumber: number;
  category: SwarodayaCategoryKey;
  headingHi?: string;
  headingEn?: string;
  reference?: string;
  originalText: string;
  meaningHi: string;
  meaningEn: string;
  doHi?: string;
  dontHi?: string;
  doEn?: string;
  dontEn?: string;
  isPublished?: boolean;
}
