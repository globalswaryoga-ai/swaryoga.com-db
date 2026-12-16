import crypto from 'crypto';
import { bunnyExecute } from '@/lib/bunnyDatabase';
import type { KabirBookKey, KabirCategoryKey, KabirVerseInput } from '@/lib/kabirWaniConstants';

let tableReady = false;

async function ensureKabirTable() {
  if (tableReady) return;
  try {
    await bunnyExecute({
      sql: `CREATE TABLE IF NOT EXISTS kabir_wani_sql (
        id TEXT PRIMARY KEY,
        book TEXT NOT NULL,
        shlok_number INTEGER NOT NULL DEFAULT 1,
        category TEXT NOT NULL,
        is_published INTEGER NOT NULL DEFAULT 1,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      args: [],
    });
    await bunnyExecute({
      sql: `CREATE INDEX IF NOT EXISTS idx_kabir_book_cat ON kabir_wani_sql (book, category, shlok_number)`,
      args: [],
    });
    tableReady = true;
  } catch (err) {
    console.warn('[BunnyKabirWaniRepo] ensureKabirTable warning:', err);
    tableReady = true;
  }
}

export interface KabirVerseRecord extends KabirVerseInput {
  id: string;
  _id: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

function rowToVerse(row: Record<string, any>): KabirVerseRecord | null {
  try {
    const parsed = JSON.parse(String(row.data_json || '{}'));
    const id = String(row.id);
    return {
      id,
      _id: id,
      book: String(row.book) as KabirBookKey,
      shlokNumber: Number(row.shlok_number) || 1,
      category: String(row.category) as KabirCategoryKey,
      reference: String(parsed.reference || ''),
      originalText: String(parsed.originalText || ''),
      meaningHi: String(parsed.meaningHi || ''),
      meaningEn: String(parsed.meaningEn || ''),
      doHi: String(parsed.doHi || ''),
      dontHi: String(parsed.dontHi || ''),
      doEn: String(parsed.doEn || ''),
      dontEn: String(parsed.dontEn || ''),
      isPublished: Boolean(Number(row.is_published)),
      createdAt: String(row.created_at || new Date().toISOString()),
      updatedAt: String(row.updated_at || new Date().toISOString()),
    };
  } catch {
    return null;
  }
}

// Verified starter verses covering all 3 books (Sakhi, Ramaini, Shabad) & all 7 categories
const VERIFIED_STARTER_VERSES: KabirVerseInput[] = [
  // ── SAKHI (साखी) ──
  {
    book: 'sakhi',
    shlokNumber: 6,
    category: 'body',
    reference: 'Bijak Sakhi 6',
    originalText: 'माटी का सब भांड है, माटी का कुम्हार।\nमाटी का सब छिनि गया, का पर करै अहंकार॥',
    meaningHi: 'कबीर साहब कहते हैं कि यह सारा शरीर मिट्टी का बर्तन है और बनाने वाला भी मूल रूप से उसी तत्व से रचा है। एक दिन यह मिट्टी रूपी काया समाप्त हो जाएगी, तो फिर इस शरीर पर कैसा घमंड?',
    meaningEn: 'Kabir Sahab says every body is a vessel of clay made by the Supreme Potter. Since this clay body dissolves in the end, why hold ego over physical form?',
    doHi: 'शरीर को सेवा, साधना और अच्छे कर्मों का माध्यम मानें।',
    dontHi: 'शरीर की सुंदरता, बल या रूप पर अहंकार न करें।',
    doEn: 'Use your body for selfless service, breath awareness, and noble actions.',
    dontEn: 'Do not carry pride over physical beauty or bodily strength.',
    isPublished: true,
  },
  {
    book: 'sakhi',
    shlokNumber: 201,
    category: 'body',
    reference: 'Kabir Sakhi (Kaya)',
    originalText: 'काची काया काँच मन, जो मिलै सो साँच।\nबिनसै जैसी बादरी, मिलै न काहू आँच॥',
    meaningHi: 'यह शरीर कच्चा है और मन भी काँच की तरह चंचल है। जैसे आकाश में बादल थोड़ी देर दिखकर बिखर जाते हैं, वैसे ही यह देह नष्ट हो जाती है। इसलिए समय रहते सत्य को अपनाएं।',
    meaningEn: 'This body is fragile and the mind is brittle like glass; like passing clouds, the physical frame soon vanishes. Hold onto eternal truth before time slips away.',
    doHi: 'आहार-विहार शुद्ध रखें और स्वास्थ्य का संयम से ध्यान रखें।',
    dontHi: 'शरीर को स्थायी मानकर व्यसन या प्रमाद में समय न गँवाएँ।',
    doEn: 'Keep food and daily routine pure and disciplined.',
    dontEn: 'Do not waste health in laziness or harmful habits assuming the body lasts forever.',
    isPublished: true,
  },
  {
    book: 'sakhi',
    shlokNumber: 202,
    category: 'mind',
    reference: 'Kabir Sakhi (Man)',
    originalText: 'माला फेरत जुग भया, फिरा न मन का फेर।\nकर का मनका डारि दे, मन का मनका फेर॥',
    meaningHi: 'हाथ में माला घुमाते हुए युग बीत गया, पर मन का स्वभाव (चंचलता, क्रोध, कपट) नहीं बदला। हाथ के दाने छोड़ो और अपने मन की प्रवृत्ति को बदलो—मन को शांत व शुद्ध बनाओ।',
    meaningEn: 'Ages passed turning beads by hand, yet the mind never turned away from restlessness and deceit. Set aside outer beads and transform the beads of your own mind.',
    doHi: 'भीतर के विकार—क्रोध, ईर्ष्या और चंचलता—को शांत करें।',
    dontHi: 'केवल बाहरी दिखावे के जप में मन को भटकता न छोड़ें।',
    doEn: 'Purify inner thoughts, quiet restlessness, and cultivate sincere awareness.',
    dontEn: 'Do not confuse mechanical outer rituals with inner transformation.',
    isPublished: true,
  },
  {
    book: 'sakhi',
    shlokNumber: 203,
    category: 'mind',
    reference: 'Kabir Sakhi (Man & Maya)',
    originalText: 'माया मरी न मन मरा, मर मर गये शरीर।\nआशा तृष्णा न मरी, कह गये दास कबीर॥',
    meaningHi: 'कबीर साहब कहते हैं कि शरीर बार-बार जन्म लेकर समाप्त हो जाता है, लेकिन न मन का मोह मरता है और न आशा-तृष्णा खत्म होती है। सच्ची शांति इच्छाओं के संयम से ही आती है।',
    meaningEn: 'Bodies perish age after age, yet neither attachment nor endless craving dies. Kabir Sahab reminds us that lasting peace comes only by mastering desire.',
    doHi: 'संतोष और साक्षी भाव का अभ्यास कर मन को वश में रखें।',
    dontHi: 'असीमित तृष्णा और लालच के पीछे मन को न भटकाएँ।',
    doEn: 'Practice contentment and witness cravings calmly.',
    dontEn: 'Do not let endless greed and restless desires govern your mind.',
    isPublished: true,
  },
  {
    book: 'sakhi',
    shlokNumber: 204,
    category: 'living',
    reference: 'Kabir Sakhi (Vani)',
    originalText: 'ऐसी वाणी बोलिए, मन का आपा खोइ।\nऔरन को शीतल करै, आपहुं शीतल होइ॥',
    meaningHi: 'अपने भीतर का अहंकार छोड़कर ऐसी मधुर और विनम्र वाणी बोलनी चाहिए जो सुनने वाले के हृदय को शांति दे और बोलने वाले का मन भी शीतल व आनंदित रहे।',
    meaningEn: 'Speak words free of ego—gentle and compassionate—so that listeners feel cooled with peace and your own heart remains calm and joyful.',
    doHi: 'मधुर, सत्य और विनम्र बोलने का अभ्यास करें।',
    dontHi: 'अहंकार में आकर कठोर, चुभने वाले या क्रोधी शब्द न बोलें।',
    doEn: 'Speak kindly, humbly, and truthfully in every interaction.',
    dontEn: 'Do not utter harsh, arrogant, or hurtful words.',
    isPublished: true,
  },
  {
    book: 'sakhi',
    shlokNumber: 205,
    category: 'living',
    reference: 'Kabir Sakhi (Self-Correction)',
    originalText: 'बुरा जो देखन मैं चला, बुरा न मिलिया कोय।\nजो दिल खोजा आपना, मुझसे बुरा न कोय॥',
    meaningHi: 'जब मैं संसार में बुराई खोजने निकला तो कोई बुरा न दिखा, पर जब मैंने अपने ही मन में झाँक कर देखा तो पाया कि सुधार की सबसे पहली आवश्यकता मुझमें ही है।',
    meaningEn: 'When I went looking for evil in others, I found none; when I searched my own heart, I saw the root of flaws within myself first.',
    doHi: 'हर रोज़ आत्मनिरीक्षण करें और अपनी कमियाँ सुधारें।',
    dontHi: 'दूसरों में दोष ढूँढने और निंदा करने में समय न गँवाएँ।',
    doEn: 'Examine and refine your own habits daily.',
    dontEn: 'Do not waste life judging or blaming others.',
    isPublished: true,
  },
  {
    book: 'sakhi',
    shlokNumber: 2,
    category: 'aatma_gyan',
    reference: 'Bijak Sakhi 2 & 7',
    originalText: 'ज्यों नैनन में पूतली, त्यों गुरु घट माहिं।\nमूर्ख लोग न जानहीं, बाहर ढूँढ़त जाहिं॥',
    meaningHi: 'जैसे आँख के भीतर ही पुतली होती है, वैसे ही सद्गुरु और परमात्मा का वास मनुष्य के अपने घट (हृदय) के भीतर ही है। अज्ञानी लोग उसे बाहर खोजते फिरते हैं।',
    meaningEn: 'Just as the pupil resides inside the eye itself, the Guru and Divine Truth dwell within your own heart; only ignorance makes people search outside.',
    doHi: 'ध्यान और अंतर्मुखी साधना द्वारा अपने भीतर सत्य को पहचानें।',
    dontHi: 'स्वयं के भीतर की ज्योति को भूलकर केवल बाहरी स्थलों में न भटकें।',
    doEn: 'Turn inward through meditation and self-inquiry to realize the Divine.',
    dontEn: 'Do not ignore the inner presence while wandering blindly outside.',
    isPublished: true,
  },
  {
    book: 'sakhi',
    shlokNumber: 206,
    category: 'aatma_gyan',
    reference: 'Kabir Sakhi (Kasturi)',
    originalText: 'कस्तूरी कुंडल बसै, मृग ढूँढ़ै बन माहिं।\nऐसै घट घट राम हैं, दुनिया देखै नाहीं॥',
    meaningHi: 'जैसे हिरण की नाभि में ही कस्तूरी की सुगंध होती है पर वह जंगल में भटकता है, वैसे ही ईश्वर हर प्राणी के भीतर है, पर अज्ञान के कारण इंसान बाहर भटकता है।',
    meaningEn: 'Just as musk lies within the deer’s own navel while it searches the whole forest, the Divine abides in every heart, unseen due to ignorance.',
    doHi: 'प्रत्येक प्राणी में उसी परमात्मा का अंश देखें।',
    dontHi: 'घृणा या भेदभाव में फँसकर घट-घट वासी सत्य को न भूलें।',
    doEn: 'See the same Divine Consciousness residing within every being.',
    dontEn: 'Do not let ignorance or division blind you to your own inner truth.',
    isPublished: true,
  },
  {
    book: 'sakhi',
    shlokNumber: 207,
    category: 'stri',
    reference: 'Kabir Sakhi (Maryada)',
    originalText: 'परनारी पैनी छुरी, बिरला बाचै कोय।\nकबहूँ छेड़ि न देखिए, हँसि हँसि खावै रोय॥',
    meaningHi: 'यहाँ कबीर साहब नैतिक मर्यादा की चेतावनी देते हैं कि पराई स्त्री (या अनैतिक काम-संबंध) धारदार छुरी के समान है जो जीवन और साधना को नष्ट कर देती है; इससे बचना ही समझदारी है।',
    meaningEn: 'Kabir Sahab warns regarding moral discipline: illicit attraction and adultery (par-nari) cut like a sharp blade—destroying peace and spiritual growth; wise seekers keep clean boundaries.',
    doHi: 'गृहस्थ और ब्रह्मचर्य दोनों में चरित्र, मर्यादा व एकनिष्ठा रखें।',
    dontHi: 'कामासक्ति, परस्त्री-आकर्षण या अनैतिक छेड़छाड़ में न पड़ें।',
    doEn: 'Uphold dignity, fidelity, and disciplined gaze in all relationships.',
    dontEn: 'Do not indulge in lust, infidelity, or moral recklessness.',
    isPublished: true,
  },
  {
    book: 'sakhi',
    shlokNumber: 208,
    category: 'wealth_marriage_morality',
    reference: 'Kabir Sakhi (Santosh & Dhan)',
    originalText: 'साईं इतना दीजिए, जा में कुटुंब समाय।\nमैं भी भूखा ना रहूँ, साधु न भूखा जाय॥',
    meaningHi: 'कबीर साहब कहते हैं कि धन उतना ही श्रेष्ठ है जिसमें परिवार का भरण-पोषण सम्मानपूर्वक हो जाए और द्वार पर आया अतिथि या संत भी भूखा न लौटे। संतोष ही सबसे बड़ा धन है।',
    meaningEn: 'O Lord, grant me just enough wealth to sustain my family with dignity—so neither I go hungry nor any guest leaves unfed. Contentment in household life is true prosperity.',
    doHi: 'मेहनत से ईमानदार कमाई करें, संतोष और अतिथि-सेवा रखें।',
    dontHi: 'लालच में अनीति का धन इकट्ठा न करें और न ही असंतोष में दुःखी रहें।',
    doEn: 'Earn honestly, care for your family, practice hospitality and contentment.',
    dontEn: 'Do not hoard out of greed or sacrifice ethics for excess money.',
    isPublished: true,
  },
  {
    book: 'sakhi',
    shlokNumber: 209,
    category: 'vivek',
    reference: 'Kabir Sakhi (Vivek)',
    originalText: 'जहाँ विवेक तहाँ धर्म है, जहाँ झूठ तहाँ पाप।\nजहाँ लोभ तहाँ पाप है, जहाँ क्रोध तहाँ आप॥',
    meaningHi: 'जहाँ सत्य-असत्य को परखने वाला विवेक है वहीं सच्चा धर्म है। जहाँ झूठ, लोभ और क्रोध हावी होते हैं वहाँ विवेक नष्ट हो जाता है और मनुष्य अपने पतन को न्योता देता है।',
    meaningEn: 'Where true discernment (Vivek) lives, true Dharma abides; where falsehood, greed, and anger take over, spiritual wisdom collapses.',
    doHi: 'क्रोध व लोभ को छोड़कर हर निर्णय विवेक और सत्य पर लें।',
    dontHi: 'अंधविश्वास, क्रोध या लालच में आकर गलत कदम न उठाएँ।',
    doEn: 'Test choices against Vivek (clarity and truth) instead of impulse.',
    dontEn: 'Do not let falsehood, greed, or anger dictate your decisions.',
    isPublished: true,
  },

  // ── RAMAINI (रमैनी) ──
  {
    book: 'ramaini',
    shlokNumber: 1,
    category: 'aatma_gyan',
    reference: 'Bijak Ramaini 1',
    originalText: 'आदि अंत एकै अवतारा। जोति स्वरूप रहा संसारा॥\nनारी रूप कीन्हा तब होई। गायत्री नाम धरै तिन सोई॥\nतिन नारी के भए कुमारा। ब्रह्मा बिष्णु महेस उचारा॥',
    meaningHi: 'आदि और अंत में एक ही परम ज्योति सर्वत्र व्याप्त है। उसी परम सत्ता से सृष्टि-प्रवाह (प्रकृति/गायत्री) और त्रिगुण-रूपी ब्रह्मा, विष्णु, महेश की अभिव्यक्ति का वर्णन कर कबीर साधक को मूल एकत्व की ओर ले जाते हैं।',
    meaningEn: 'In the beginning and end, one primordial Radiant Reality pervades all. From that root emerged Prakriti (symbolized as Gayatri) and the creative forces, pointing seekers back to the One non-dual Truth.',
    doHi: 'भेदभाव से ऊपर उठकर सबके मूल एक परम सत्य को समझें।',
    dontHi: 'सृष्टि के बाहरी भेदों में उलझकर मूल चेतना को न भूलें।',
    doEn: 'Contemplate the single underlying Consciousness behind all creation.',
    dontEn: 'Do not get lost in surface divisions forgetting the One source.',
    isPublished: true,
  },
  {
    book: 'ramaini',
    shlokNumber: 2,
    category: 'vivek',
    reference: 'Bijak Ramaini 2',
    originalText: 'आदि पुरुख पहँ उपजी जोति। ताकर मरम न जानै कोति॥\nसत रज तम तीनों गुण कीन्हा। माया जाल जगत कहँ दीन्हा॥\nकहै कबीर जो सब घट चीन्है। सोई मुक्त परम पद लीन्है॥',
    meaningHi: 'आदि पुरुष से प्रकाश उत्पन्न हुआ और सत्व, रज, तम तीन गुणों से संसार में माया का जाल फैला। जीव जन्म-मरण के चक्र में भटकता है; कबीर कहते हैं जो विवेक से सब घट में सत्य पहचान लेता है वही मुक्त होता है।',
    meaningEn: 'From the Primal Being arose Light and the three Gunas (Sattva, Rajas, Tamas), weaving Maya’s net. Trapped in delusion, beings wander in rebirth; Kabir says whoever recognizes Truth in all beings attains liberation.',
    doHi: 'तीनों गुणों और माया के खेल को विवेक से समझें।',
    dontHi: 'मोह और भ्रम के जाल को स्थायी सत्य मानने की भूल न करें।',
    doEn: 'Discern the play of the three Gunas and Maya with clear wisdom.',
    dontEn: 'Do not mistake Maya’s temporary web for permanent reality.',
    isPublished: true,
  },
  {
    book: 'ramaini',
    shlokNumber: 12,
    category: 'mind',
    reference: 'Bijak Ramaini (Maya & Mind)',
    originalText: 'आधी रैन बोलै उठी कोइ। जागत सुपने की सुधि होई॥\nमाया मोहि रहा सब जग भुलाई। छूटै न काहू ते सगाई॥',
    meaningHi: 'यह संसार एक स्वप्न के समान माया से घिरा है। जागते हुए भी मन मोह-निद्रा में सोया रहता है और झूठे संबंधों-आसक्तियों से छूट नहीं पाता। विवेक के जागने पर ही स्वप्न टूटता है।',
    meaningEn: 'The world sleeps inside Maya like a waking dream; caught in attachment, the mind cannot see reality until inner awareness awakens.',
    doHi: 'मोह-निद्रा से जागकर मन को साक्षी भाव में स्थिर करें।',
    dontHi: 'सपने जैसे नश्वर आकर्षणों में मन को बंदी न बनाएं।',
    doEn: 'Awaken from mental slumber and practice calm awareness.',
    dontEn: 'Do not bind your mind to fleeting dream-like attachments.',
    isPublished: true,
  },

  // ── SHABAD (सबद) ──
  {
    book: 'shabad',
    shlokNumber: 1,
    category: 'vivek',
    reference: 'Bijak Shabad 1',
    originalText: 'पाहन पूजे हरि मिलै तो मैं पूजूँ पहार।\nता तें ये चाकी भली पीस खाय संसार॥\nसात दीप नौ खंड में पूजत फिरै गवार।\nआतम छाँड़ि के पूजा करै, बूड़ै मजधार॥',
    meaningHi: 'यदि केवल पत्थर पूजने से ईश्वर मिल जाते तो मैं पूरा पहाड़ पूज लेता—उससे अच्छी तो घर की चक्की है जिससे पिसा आटा सारा संसार खाता है। अपने भीतर की आत्मा को छोड़कर बाहर भटकने से भवसागर पार नहीं होता।',
    meaningEn: 'If God were found by worshipping stones, I would worship a mountain—better still is the grinding stone whose flour feeds the world. Neglecting the inner Self while chasing empty rituals leads nowhere.',
    doHi: 'अंधविश्वास छोड़ें, विवेक जगाएं और भीतर की चेतना में ईश्वर को खोजें।',
    dontHi: 'आत्मज्ञान के बिना केवल बाहरी पाखंड व दिखावे में जीवन न गँवाएँ।',
    doEn: 'Drop blind superstition, use Vivek, and seek Truth within.',
    dontEn: 'Do not abandon self-inquiry for hollow outward shows.',
    isPublished: true,
  },
  {
    book: 'shabad',
    shlokNumber: 2,
    category: 'aatma_gyan',
    reference: 'Kabir Shabad (Anhad)',
    originalText: 'मोको कहाँ ढूँढ़े बन्दे, मैं तो तेरे पास में।\nना मैं देवल ना मैं मस्जिद, ना काबे कैलास में॥\nखोजी होय तो तुरतै मिलिहौं, पल भर की तालास में।\nकहैं कबीर सुनो भई साधो, सब स्वाँसों की स्वाँस में॥',
    meaningHi: 'परमात्मा कहते हैं—हे मनुष्य! मुझे बाहर मंदिर, मस्जिद या तीर्थों में क्यों ढूँढ़ता है? मैं तो तेरे बिल्कुल पास—हर श्वास की श्वास में बसा हूँ। सच्चा खोजी मुझे पल भर के भीतर-मुखी ध्यान में पा लेता है।',
    meaningEn: 'Where do you search for Me, O seeker? I am right beside you—not confined to temple, mosque, or pilgrimage. A true seeker finds Me in an instant, dwelling in the breath of every breath.',
    doHi: 'अपनी श्वास और अंतर्मन की शांति में परमात्मा का अनुभव करें।',
    dontHi: 'केवल बाहरी स्थानों और कट्टरता में ईश्वर को सीमित न समझें।',
    doEn: 'Connect with the Divine within your own breath and stillness.',
    dontEn: 'Do not confine God to external walls or sectarian conflict.',
    isPublished: true,
  },
  {
    book: 'shabad',
    shlokNumber: 3,
    category: 'body',
    reference: 'Kabir Shabad (Kumbh)',
    originalText: 'जल में कुंभ कुंभ में जल है, बाहर भीतर पानी।\nफूटा कुंभ जल जलहिं समाना, यह तथ कथौ गियानी॥',
    meaningHi: 'जैसे पानी के भीतर घड़ा है और घड़े के भीतर भी पानी है—घड़ा फूटने पर भीतर-बाहर का जल एक हो जाता है। ऐसे ही इस नश्वर शरीर के गिरने पर जीवात्मा परम तत्व में लीन हो जाती है; जीवन भर इस एकता को जानकर जिएँ।',
    meaningEn: 'The pot rests in water and holds water inside; when the clay pot breaks, water merges back into water. So too when this body dissolves, inner consciousness merges with the Infinite.',
    doHi: 'शरीर रहते हुए इस अद्वैत सत्य का बोध प्राप्त करें और निर्भय रहें।',
    dontHi: 'केवल देह-अभिमान में सीमित होकर मृत्यु या भेद से भयभीत न हों।',
    doEn: 'Realize unity while living in this body and live fearlessly.',
    dontEn: 'Do not trap identity solely in the fragile clay body.',
    isPublished: true,
  },
];

let seedPromise: Promise<number> | null = null;

export async function seedDefaultKabirWaniIfEmpty(): Promise<number> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    await ensureKabirTable();
    const countRs = await bunnyExecute({
      sql: 'SELECT COUNT(*) as cnt FROM kabir_wani_sql',
      args: [],
    });
    const count = Number((countRs.rows[0] as any)?.cnt || 0);
    if (count > 0) return 0;

    const now = new Date().toISOString();
    for (const item of VERIFIED_STARTER_VERSES) {
      const id = `seed-${item.book}-${item.shlokNumber}`;
      const payload = {
        reference: item.reference || '',
        originalText: item.originalText,
        meaningHi: item.meaningHi,
        meaningEn: item.meaningEn,
        doHi: item.doHi || '',
        dontHi: item.dontHi || '',
        doEn: item.doEn || '',
        dontEn: item.dontEn || '',
      };
      await bunnyExecute({
        sql: `INSERT INTO kabir_wani_sql (id, book, shlok_number, category, is_published, data_json, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO NOTHING`,
        args: [
          id,
          item.book,
          item.shlokNumber,
          item.category,
          item.isPublished === false ? 0 : 1,
          JSON.stringify(payload),
          now,
          now,
        ],
      });
    }
    return VERIFIED_STARTER_VERSES.length;
  })().finally(() => {
    seedPromise = null;
  });

  return seedPromise;
}

export async function listKabirVerses(filters?: {
  book?: string | null;
  category?: string | null;
  search?: string | null;
  publishedOnly?: boolean;
}): Promise<KabirVerseRecord[]> {
  await seedDefaultKabirWaniIfEmpty();

  const rs = await bunnyExecute({
    sql: `SELECT id, book, shlok_number, category, is_published, data_json, created_at, updated_at
          FROM kabir_wani_sql
          ORDER BY book ASC, shlok_number ASC, created_at ASC`,
    args: [],
  });

  let rows = rs.rows.map(rowToVerse).filter((x): x is KabirVerseRecord => x !== null);

  if (filters?.publishedOnly) {
    rows = rows.filter((x) => x.isPublished);
  }
  if (filters?.book && filters.book !== 'all') {
    rows = rows.filter((x) => x.book === filters.book);
  }
  if (filters?.category && filters.category !== 'all') {
    rows = rows.filter((x) => x.category === filters.category);
  }
  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    rows = rows.filter(
      (x) =>
        x.originalText.toLowerCase().includes(q) ||
        x.meaningHi.toLowerCase().includes(q) ||
        x.meaningEn.toLowerCase().includes(q) ||
        (x.reference || '').toLowerCase().includes(q) ||
        String(x.shlokNumber).includes(q)
    );
  }

  return rows;
}

export async function createKabirVerse(input: KabirVerseInput): Promise<KabirVerseRecord> {
  await ensureKabirTable();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const payload = {
    reference: String(input.reference || '').trim(),
    originalText: String(input.originalText || '').trim(),
    meaningHi: String(input.meaningHi || '').trim(),
    meaningEn: String(input.meaningEn || '').trim(),
    doHi: String(input.doHi || '').trim(),
    dontHi: String(input.dontHi || '').trim(),
    doEn: String(input.doEn || '').trim(),
    dontEn: String(input.dontEn || '').trim(),
  };

  const shlokNumber = Math.max(1, Number(input.shlokNumber) || 1);
  const isPublished = input.isPublished !== false;

  await bunnyExecute({
    sql: `INSERT INTO kabir_wani_sql (id, book, shlok_number, category, is_published, data_json, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      input.book,
      shlokNumber,
      input.category,
      isPublished ? 1 : 0,
      JSON.stringify(payload),
      now,
      now,
    ],
  });

  return {
    id,
    _id: id,
    book: input.book,
    shlokNumber,
    category: input.category,
    ...payload,
    isPublished,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateKabirVerse(
  id: string,
  patch: Partial<KabirVerseInput>
): Promise<KabirVerseRecord | null> {
  await ensureKabirTable();
  const existingRs = await bunnyExecute({
    sql: `SELECT id, book, shlok_number, category, is_published, data_json, created_at, updated_at
          FROM kabir_wani_sql WHERE id = ? LIMIT 1`,
    args: [id],
  });
  const row = existingRs.rows[0];
  if (!row) return null;
  const existing = rowToVerse(row);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextBook = (patch.book ?? existing.book) as KabirBookKey;
  const nextNum = patch.shlokNumber !== undefined ? Math.max(1, Number(patch.shlokNumber) || 1) : existing.shlokNumber;
  const nextCategory = (patch.category ?? existing.category) as KabirCategoryKey;
  const nextPublished = patch.isPublished !== undefined ? Boolean(patch.isPublished) : existing.isPublished;

  const payload = {
    reference: patch.reference !== undefined ? String(patch.reference).trim() : existing.reference || '',
    originalText: patch.originalText !== undefined ? String(patch.originalText).trim() : existing.originalText,
    meaningHi: patch.meaningHi !== undefined ? String(patch.meaningHi).trim() : existing.meaningHi,
    meaningEn: patch.meaningEn !== undefined ? String(patch.meaningEn).trim() : existing.meaningEn,
    doHi: patch.doHi !== undefined ? String(patch.doHi).trim() : existing.doHi || '',
    dontHi: patch.dontHi !== undefined ? String(patch.dontHi).trim() : existing.dontHi || '',
    doEn: patch.doEn !== undefined ? String(patch.doEn).trim() : existing.doEn || '',
    dontEn: patch.dontEn !== undefined ? String(patch.dontEn).trim() : existing.dontEn || '',
  };

  await bunnyExecute({
    sql: `UPDATE kabir_wani_sql
          SET book = ?, shlok_number = ?, category = ?, is_published = ?, data_json = ?, updated_at = ?
          WHERE id = ?`,
    args: [
      nextBook,
      nextNum,
      nextCategory,
      nextPublished ? 1 : 0,
      JSON.stringify(payload),
      now,
      id,
    ],
  });

  return {
    ...existing,
    book: nextBook,
    shlokNumber: nextNum,
    category: nextCategory,
    isPublished: nextPublished,
    ...payload,
    updatedAt: now,
  };
}

export async function deleteKabirVerse(id: string): Promise<boolean> {
  await ensureKabirTable();
  const existing = await bunnyExecute({
    sql: `SELECT id FROM kabir_wani_sql WHERE id = ? LIMIT 1`,
    args: [id],
  });
  if (existing.rows.length === 0) return false;
  await bunnyExecute({ sql: `DELETE FROM kabir_wani_sql WHERE id = ?`, args: [id] });
  return true;
}

export async function bulkImportKabirVerses(items: KabirVerseInput[]): Promise<number> {
  let created = 0;
  for (const item of items) {
    if (!item?.originalText?.trim()) continue;
    await createKabirVerse(item);
    created++;
  }
  return created;
}
