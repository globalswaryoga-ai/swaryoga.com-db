export type KabirBookKey = 'sakhi' | 'ramaini' | 'shabad';

export type KabirCategoryKey =
  | 'body'
  | 'mind'
  | 'living'
  | 'aatma_gyan'
  | 'stri'
  | 'wealth_marriage_morality'
  | 'vivek';

export interface KabirBookMeta {
  key: KabirBookKey;
  titleEn: string;
  titleHi: string;
  subtitleEn: string;
  subtitleHi: string;
  traditionalCount: string;
}

export interface KabirCategoryMeta {
  key: KabirCategoryKey;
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
}

export const KABIR_BOOKS: KabirBookMeta[] = [
  {
    key: 'sakhi',
    titleEn: 'Sakhi',
    titleHi: 'साखी',
    subtitleEn: 'Direct two-line couplets (Dohas) of practical wisdom and truth',
    subtitleHi: 'जीवन सत्य, आचरण और प्रत्यक्ष अनुभव के दोहे',
    traditionalCount: '353 (Standard Bijak)',
  },
  {
    key: 'ramaini',
    titleEn: 'Ramaini',
    titleHi: 'रमैनी',
    subtitleEn: 'Philosophical Chaupai & Doha verses on creation, Maya, and liberation',
    subtitleHi: 'सृष्टि, माया, तत्वज्ञान और ब्रह्म-विचार की चौपाई व दोहे',
    traditionalCount: '84 (Standard Bijak)',
  },
  {
    key: 'shabad',
    titleEn: 'Shabad',
    titleHi: 'सबद',
    subtitleEn: 'Devotional lyrical hymns on inner realization and breaking blind rituals',
    subtitleHi: 'आत्मबोध, निर्गुण भक्ति और पाखंड-खंडन के गेय पद',
    traditionalCount: '113–115 (Standard Bijak)',
  },
];

export const KABIR_CATEGORIES: KabirCategoryMeta[] = [
  {
    key: 'body',
    order: 1,
    titleEn: '1. Body (Health & Impermanence)',
    titleHi: '१. शरीर (क्या करें, क्या न करें)',
    descriptionEn: 'Caring for the body through discipline while remembering it is temporary clay.',
    descriptionHi: 'शरीर की नश्वरता को समझते हुए संयमित आहार, सदाचार और स्वाध्याय में शरीर को लगाना।',
    doSummaryEn: 'Practice daily breath/remembrance, eat simple pure food, serve others with your hands.',
    doSummaryHi: 'शरीर से सत्कर्म, सेवा, सादा आहार और समय रहते भक्ति-साधना करें।',
    dontSummaryEn: 'Do not feel ego about physical beauty or waste health in addictions and laziness.',
    dontSummaryHi: 'शरीर का झूठा अहंकार, आलस्य, व्यसन और अतिभोग न करें।',
    color: 'from-emerald-600 to-teal-700',
  },
  {
    key: 'mind',
    order: 2,
    titleEn: '2. Mind (Control & Purity)',
    titleHi: '२. मन (क्या करें, क्या न करें)',
    descriptionEn: 'Observing and taming the restless mind rather than mechanical outer rituals.',
    descriptionHi: 'चंचल मन को भीतर से बदलना—केवल बाहरी दिखावा छोड़कर मन की शुद्धि करना।',
    doSummaryEn: 'Turn attention inward, witness thoughts calmly, cultivate stillness and devotion.',
    doSummaryHi: 'मन को शांत, एकाग्र, शुद्ध और गुरु-वचन में स्थिर करें।',
    dontSummaryEn: 'Do not blindly follow desires, anger, jealousy, or mechanical bead-counting without inner change.',
    dontSummaryHi: 'तृष्णा, क्रोध, अहंकार और बिना मन लगाए दिखावे के कर्मकांड न करें।',
    color: 'from-amber-500 to-orange-600',
  },
  {
    key: 'living',
    order: 3,
    titleEn: '3. Way of Living (Daily Life)',
    titleHi: '३. जीवन जीने की कला',
    descriptionEn: 'Sweet speech, good company, self-reflection, honesty, and loving conduct.',
    descriptionHi: 'दैनिक जीवन में मधुर वाणी, उत्तम संगति, सत्य, विनम्रता और आत्म-निरीक्षण।',
    doSummaryEn: 'Speak soothing truth, keep saintly company, inspect your own faults first, live with urgency.',
    doSummaryHi: 'मीठी वाणी बोलें, सत्संगति करें, अपने अवगुण सुधारें और आज का काम आज ही करें।',
    dontSummaryEn: 'Do not speak harsh words, gossip, postpone good deeds, or keep corrupt company.',
    dontSummaryHi: 'कड़वा न बोलें, कुसंगति न करें, दूसरों की निंदा न करें और कल पर बात न टालें।',
    color: 'from-sky-600 to-blue-700',
  },
  {
    key: 'aatma_gyan',
    order: 4,
    titleEn: '4. Self-Knowledge (Aatma Gyan)',
    titleHi: '४. आत्मज्ञान (आत्मा व परमात्मा)',
    descriptionEn: 'Recognizing the indwelling Divine inside every heart instead of wandering outside.',
    descriptionHi: 'ईश्वर को बाहर मस्जिद-मंदिर में खोजने के बजाय अपने घट के भीतर पहचानना।',
    doSummaryEn: 'Seek a true living Guru, look inside your own breath and consciousness, realize unity.',
    doSummaryHi: 'सद्गुरु की शरण लें, अंतर्मन में परमात्मा का अनुभव करें और सब में एक ब्रह्म देखें।',
    dontSummaryEn: 'Do not trap yourself in blind idol/stone worship or external dogma without self-inquiry.',
    dontSummaryHi: 'अंतर्मुखी हुए बिना केवल बाहरी भेष, पाखंड और पत्थर-तीर्थ के भ्रम में न भटकें।',
    color: 'from-purple-600 to-indigo-700',
  },
  {
    key: 'stri',
    order: 5,
    titleEn: '5. Women & Attachment Context (Stri)',
    titleHi: '५. स्त्री / नारी (संदर्भ और मर्यादा)',
    descriptionEn: 'Spiritual warning against lust/infatuation and honor for chaste devotion (Pativrata).',
    descriptionHi: 'साधना में काम-वासना व परस्त्री आसक्ति से चेतावनी तथा पतिव्रता भक्ति व मर्यादा का बोध।',
    doSummaryEn: 'Maintain respectful boundaries, single-pointed fidelity, and inner mastery over lust.',
    doSummaryHi: 'दृष्टि और आचरण में मर्यादा, एकनिष्ठ भक्ति तथा काम-विकार पर संयम रखें।',
    dontSummaryEn: 'Do not fall into lust, adultery (par-nari), or objectify anyone under infatuation.',
    dontSummaryHi: 'परनारी आसक्ति, वासना और अनैतिक आकर्षण में फँसकर साधना नष्ट न करें।',
    color: 'from-rose-600 to-pink-700',
  },
  {
    key: 'wealth_marriage_morality',
    order: 6,
    titleEn: '6. Wealth, Marriage & Good/Bad',
    titleHi: '६. पैसा, शादी (गृहस्थ) व अच्छा-बुरा',
    descriptionEn: 'Contentment with earned livelihood, balanced householder life, and discerning good vs evil.',
    descriptionHi: 'संतोषजनक धन, मर्यादित गृहस्थ जीवन तथा सज्जन-दुर्जन व पाप-पुण्य की स्पष्ट समझ।',
    doSummaryEn: 'Earn honestly, wish only for sufficiency to feed family and guests, stay humble in family life.',
    doSummaryHi: 'परिश्रम की ईमानदार कमाई करें, उतना ही चाहें जिसमें कुटुंब व अतिथि सुखी रहें, सज्जन बनें।',
    dontSummaryEn: 'Do not hoard greedily, exploit others, or mistake wealth/status for spiritual worth.',
    dontSummaryHi: 'लोभ-लालच में तृष्णा न बढ़ाएँ, किसी का हक न मारें और धन का घमंड न करें।',
    color: 'from-teal-600 to-green-700',
  },
  {
    key: 'vivek',
    order: 7,
    titleEn: '7. Wisdom (Vivek)',
    titleHi: '७. विवेक (सत्य-असत्य की परख)',
    descriptionEn: 'Swan-like discrimination (Neer-Ksheer Vivek): separating eternal truth from illusion.',
    descriptionHi: 'हंस की तरह नीर-क्षीर विवेक—सत्य, ज्ञान और धर्म को झूठ व भ्रम से अलग पहचानना।',
    doSummaryEn: 'Test every belief with reason and inner truth, choose righteousness over superstition.',
    doSummaryHi: 'हर बात को विवेक की कसौटी पर परखें, सार ग्रहण करें और सत्य मार्ग पर चलें।',
    dontSummaryEn: 'Do not accept falsehood blindly just out of custom, greed, or fear.',
    dontSummaryHi: 'अंधविश्वास, क्रोध, लोभ और भीड़ के भ्रम में बिना सोचे-समझे न बहें।',
    color: 'from-indigo-600 to-violet-700',
  },
];

export interface KabirVerseInput {
  book: KabirBookKey;
  shlokNumber: number;
  category: KabirCategoryKey;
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
