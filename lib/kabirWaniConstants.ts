export type KabirBookKey = 'sakhi' | 'ramaini' | 'shabad';

export type KabirBuiltInCategoryKey =
  | 'body'
  | 'mind'
  | 'living'
  | 'aatma_gyan'
  | 'stri'
  | 'wealth_marriage_morality'
  | 'vivek'
  | 'guru_satsang'
  | 'bhakti_prem'
  | 'time_urgency'
  | 'vani_ahankar'
  | 'karma_truth'
  | 'sadhana_simran'
  | 'maya_sansar';

export type KabirCategoryKey = KabirBuiltInCategoryKey | (string & {});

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
  isCustom?: boolean;
}

export const KABIR_BOOKS: KabirBookMeta[] = [
  {
    key: 'sakhi',
    titleEn: 'Sakhi & Dohe',
    titleHi: 'साखी व दोहे',
    subtitleEn: 'Complete Bijak Dohe & Sakhi couplets with Bhavarth and topic headings',
    subtitleHi: 'कबीर बीजक के संपूर्ण दोहे व साखी — विषय-हेडिंग व भावार्थ सहित',
    traditionalCount: '353 Sakhi + Bijak Dohe',
  },
  {
    key: 'ramaini',
    titleEn: 'Ramaini & Chaupai',
    titleHi: 'रमैनी व चौंतीसा',
    subtitleEn: 'Philosophical Ramaini, Gyan Chauntisa & Vipramatisi on creation & truth',
    subtitleHi: 'रमैनी, ज्ञान चौंतीसा व विप्रमतीसी — तत्वज्ञान व विवेक की चौपाइयाँ',
    traditionalCount: '84 Ramaini + Chaupai',
  },
  {
    key: 'shabad',
    titleEn: 'Shabad & Pada',
    titleHi: 'सबद व पद',
    subtitleEn: 'Shabad, Kahra, Basant, Chachar, Beli, Birhuli & Hindola sacred songs',
    subtitleHi: 'शब्द, कहरा, बसंत, चाचर, बेलि, बिरहुली व हिण्डोला — संपूर्ण गेय पद',
    traditionalCount: '113–115 Shabad + Bijak Pada',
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
  {
    key: 'guru_satsang',
    order: 8,
    titleEn: '8. Guru & Satsang (True Guidance)',
    titleHi: '८. सद्गुरु, सत्संग व मार्गदर्शन',
    descriptionEn: 'The necessity of a true awakened Guru and uplifting company (Satsang) in life.',
    descriptionHi: 'जीवन में सच्चे सद्गुरु के मार्गदर्शन और श्रेष्ठ संतों की संगति का महत्व।',
    doSummaryEn: 'Honor a true Guru whose words bring inner clarity, and keep wise, uplifting company daily.',
    doSummaryHi: 'विवेकपूर्ण सद्गुरु के वचनों का पालन करें और प्रतिदिन अच्छे विचारों व सज्जनों की संगति में रहें।',
    dontSummaryEn: 'Do not follow blind teachers or waste life in toxic, gossipy company.',
    dontSummaryHi: 'अज्ञानी या पाखंडी मार्गदर्शक के पीछे न चलें और कुसंगति से दूर रहें।',
    color: 'from-amber-600 to-yellow-700',
  },
  {
    key: 'bhakti_prem',
    order: 9,
    titleEn: '9. Devotion, Love & Compassion',
    titleHi: '९. भक्ति, प्रेम व करुणा',
    descriptionEn: 'True spiritual realization blooms only through pure love (Prem), humility, and kindness to all beings.',
    descriptionHi: 'अहंकार से रहित निश्छल प्रेम, भक्ति और प्राणिमात्र के प्रति दया ही सच्चा धर्म है।',
    doSummaryEn: 'Cultivate selfless love, forgiveness, and compassion for every living creature.',
    doSummaryHi: 'हृदय में निश्छल प्रेम, दया, क्षमा और सेवा का भाव रखें—यही ईश्वर-प्राप्ति का सरल मार्ग है।',
    dontSummaryEn: 'Do not boast about bookish knowledge while lacking kindness and love in your heart.',
    dontSummaryHi: 'प्रेम और करुणा के बिना केवल कोरे पोथी-ज्ञान का घमंड न करें।',
    color: 'from-rose-500 to-red-600',
  },
  {
    key: 'time_urgency',
    order: 10,
    titleEn: '10. Value of Time & Urgency',
    titleHi: '१०. समय का मूल्य व मृत्यु-बोध',
    descriptionEn: 'Life passes swiftly like water or a passing night; act on righteousness and meditation right now.',
    descriptionHi: 'जीवन का हर श्वास अनमोल है—शुभ कार्य व साधना को कल पर टालने के बजाय आज ही प्रारंभ करें।',
    doSummaryEn: 'Do good right now, value every breath today, and prepare your inner life early.',
    doSummaryHi: 'शुभ कर्म और आत्म-विकास आज व अभी करें; समय रहते प्रभु व कर्तव्य का स्मरण रखें।',
    dontSummaryEn: 'Do not procrastinate noble work to tomorrow assuming endless time ahead.',
    dontSummaryHi: 'आलस्य में शुभ काम कल पर न टालें और न ही नश्वर आयु पर झूठा भरोसा करें।',
    color: 'from-cyan-600 to-sky-700',
  },
  {
    key: 'vani_ahankar',
    order: 11,
    titleEn: '11. Sweet Speech & Dropping Ego',
    titleHi: '११. वाणी, विनम्रता व अहंकार-त्याग',
    descriptionEn: 'Using gentle, healing speech and removing pride (“Main” / Ego) so inner peace and Divine grace shine.',
    descriptionHi: 'मीठी, संवेदनशील वाणी का प्रयोग और "मैं" (अहंकार) के त्याग से जीवन में शांति व प्रेम का उदय।',
    doSummaryEn: 'Weigh words before speaking, accept constructive criticism humbly, and dissolve ego.',
    doSummaryHi: 'तौलकर मधुर बोलें, विनम्र रहें और निंदक की सीख से भी स्वयं को निखारें।',
    dontSummaryEn: 'Do not wound people with bitter speech or cling to pride of caste, fame, or status.',
    dontSummaryHi: 'कठोर शब्दों से किसी का दिल न दुखाएं और पद, कुल या विद्या का घमंड न करें।',
    color: 'from-emerald-500 to-lime-700',
  },
  {
    key: 'karma_truth',
    order: 12,
    titleEn: '12. Karma, Truth & Character',
    titleHi: '१२. कर्म, सत्य व सदाचार',
    descriptionEn: 'As you sow, so shall you reap; truth, honesty, patience, and noble character determine life destiny.',
    descriptionHi: 'जैसे कर्म मनुष्य करता है वैसा ही फल पाता है—सत्य, धैर्य, परिश्रम और पवित्र आचरण ही जीवन की नींव हैं।',
    doSummaryEn: 'Stand by truth, work patiently through effort, and take ownership of every action.',
    doSummaryHi: 'सदा सत्य बोलें, ईमानदार पुरुषार्थ व धैर्य रखें और अपने हर कर्म के प्रति सजग रहें।',
    dontSummaryEn: 'Do not sow seeds of deceit or hatred expecting sweet fruits later.',
    dontSummaryHi: 'बबूल (गलत कर्म) बोकर आम की आशा न रखें और असत्य का सहारा न लें।',
    color: 'from-orange-600 to-amber-700',
  },
  {
    key: 'sadhana_simran',
    order: 13,
    titleEn: '13. Meditation, Breath & Simran',
    titleHi: '१३. साधना, सुमिरन व श्वास-ध्यान',
    descriptionEn: 'Constant inner remembrance (Ajapa Jaap) in every breath—moving from mechanical rituals to deep stillness.',
    descriptionHi: 'सुख-दुःख दोनों में अखंड सुमिरन, श्वास-साधना (अजपा जप) और अंतर्मन के अनहद नाद की अनुभूति।',
    doSummaryEn: 'Remember the Divine in joy as much as sorrow; watch each breath with silent gratitude.',
    doSummaryHi: 'दुःख ही नहीं सुख में भी ईश्वर का स्मरण रखें और हर श्वास में शांत ध्यान (सुमिरन) साधें।',
    dontSummaryEn: 'Do not remember Truth only during crises or treat meditation as noisy outward show.',
    dontSummaryHi: 'केवल विपत्ति आने पर ही प्रार्थना न करें और साधना को बाहरी आडंबर न बनाएं।',
    color: 'from-violet-600 to-purple-700',
  },
  {
    key: 'maya_sansar',
    order: 14,
    titleEn: '14. Maya & Understanding the World',
    titleHi: '१४. माया, मोह व संसार-बोध',
    descriptionEn: 'Seeing clearly through worldly illusions, flattery, and fleeting pleasures while staying detached inside.',
    descriptionHi: 'संसार के स्वार्थ, माया के प्रलोभन और नश्वर आकर्षणों को समझकर भीतर से निर्लिप्त व सजग रहना।',
    doSummaryEn: 'Live actively in the world like a lotus in water—untainted by greed, flattery, or attachment.',
    doSummaryHi: 'संसार में कर्तव्य निभाते हुए भी कमल के पत्ते की तरह मोह-माया से निर्लिप्त रहें।',
    dontSummaryEn: 'Do not be fooled by fair-weather praise or trade eternal peace for temporary illusion.',
    dontSummaryHi: 'स्वार्थी प्रशंसा व मायावी चमक-दमक में फँसकर जीवन का मूल लक्ष्य न भूलें।',
    color: 'from-slate-600 to-zinc-800',
  },
];

export interface KabirVerseInput {
  book: KabirBookKey;
  shlokNumber: number;
  category: KabirCategoryKey;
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
