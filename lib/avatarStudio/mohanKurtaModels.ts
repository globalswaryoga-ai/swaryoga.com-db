export interface MohanKurtaModel {
  id: string;
  slotNumber: number;
  name: string;
  kurtaStyle: string;
  mood: string;
  videoUrl: string;
  portraitUrl: string;
  isLiveFootage: boolean;
  notes?: string;
}

const HALFBODY_BASE = 'https://swaryogacrm.b-cdn.net/avatar-studio/halfbody-bank';
const MASTER_VOICE_URL = 'https://swaryogacrm.b-cdn.net/avatar-voices/mohan_clean_10s.wav';

export const MOHAN_MASTER_CLEAN_VOICE_URL = MASTER_VOICE_URL;

export const MOHAN_10_KURTA_MODELS: MohanKurtaModel[] = [
  {
    id: 'model_1_whiteboard_modi',
    slotNumber: 1,
    name: 'Model 1 — Whiteboard Educator (Modi Jacket)',
    kurtaStyle: 'Blue Shirt + Slate Modi Jacket',
    mood: 'Teaching & Explaining',
    videoUrl: `${HALFBODY_BASE}/halfbody_whiteboard_educator.mp4`,
    portraitUrl: `${HALFBODY_BASE}/halfbody_whiteboard_educator_portrait.jpg`,
    isLiveFootage: true,
  },
  {
    id: 'model_2_boardroom_modi',
    slotNumber: 2,
    name: 'Model 2 — Standing Lecture (Modi Jacket)',
    kurtaStyle: 'Modi Jacket Direct Camera Pose',
    mood: 'Authoritative & Confident',
    videoUrl: `${HALFBODY_BASE}/halfbody_boardroom_modi.mp4`,
    portraitUrl: `${HALFBODY_BASE}/halfbody_boardroom_modi_portrait.jpg`,
    isLiveFootage: true,
  },
  {
    id: 'model_3_spiritual_acharya',
    slotNumber: 3,
    name: 'Model 3 — Spiritual Acharya (Sea-Green Kurta)',
    kurtaStyle: 'Sea-Green Cotton Kurta',
    mood: 'Calm, Smiling & Peaceful',
    videoUrl: `${HALFBODY_BASE}/halfbody_spiritual_acharya.mp4`,
    portraitUrl: `${HALFBODY_BASE}/halfbody_spiritual_acharya_portrait.jpg`,
    isLiveFootage: true,
  },
  {
    id: 'model_4_green_kurta',
    slotNumber: 4,
    name: 'Model 4 — Studio Master (Bright Green Kurta)',
    kurtaStyle: 'Vibrant Lime-Green Kurta',
    mood: 'Energetic & Inspiring',
    videoUrl: `${HALFBODY_BASE}/halfbody_green_kurta.mp4`,
    portraitUrl: `${HALFBODY_BASE}/halfbody_green_kurta_portrait.jpg`,
    isLiveFootage: true,
  },
  {
    id: 'model_5_zoom_white_kurta',
    slotNumber: 5,
    name: 'Model 5 — White Cotton Kurta (Camera Facing)',
    kurtaStyle: 'Classic Off-White Linen Kurta',
    mood: 'Warm & Welcoming (No Watermark)',
    videoUrl: `${HALFBODY_BASE}/halfbody_zoom_hindi_kurta.mp4`,
    portraitUrl: `${HALFBODY_BASE}/halfbody_zoom_hindi_kurta_portrait.jpg`,
    isLiveFootage: true,
  },
  {
    id: 'model_6_cream_kurta',
    slotNumber: 6,
    name: 'Model 6 — Cream Linen Kurta (English Session)',
    kurtaStyle: 'Cream Collar Kurta',
    mood: 'Clear & Scientific Tone',
    videoUrl: `${HALFBODY_BASE}/halfbody_zoom_english_session.mp4`,
    portraitUrl: `${HALFBODY_BASE}/halfbody_zoom_english_session_portrait.jpg`,
    isLiveFootage: true,
  },
  {
    id: 'model_7_saffron_kurta',
    slotNumber: 7,
    name: 'Model 7 — Saffron Bhagwa Kurta (Slot Ready)',
    kurtaStyle: 'Saffron / Bhagwa Meditation Kurta',
    mood: 'Meditative & Pranayama',
    videoUrl: `${HALFBODY_BASE}/halfbody_spiritual_acharya.mp4`,
    portraitUrl: `${HALFBODY_BASE}/halfbody_spiritual_acharya_portrait.jpg`,
    isLiveFootage: false,
    notes: 'Record a 2-min 1080p Saffron Kurta video & paste MP4 URL to activate custom look.',
  },
  {
    id: 'model_8_royal_white_shawl',
    slotNumber: 8,
    name: 'Model 8 — White Chikankari Kurta + Shawl (Slot Ready)',
    kurtaStyle: 'Pure White Kurta + Spiritual Stole',
    mood: 'Upanishad & Blessing',
    videoUrl: `${HALFBODY_BASE}/halfbody_zoom_hindi_kurta.mp4`,
    portraitUrl: `${HALFBODY_BASE}/halfbody_zoom_hindi_kurta_portrait.jpg`,
    isLiveFootage: false,
    notes: 'Record a 2-min 1080p White Kurta + Shawl clip to activate custom look.',
  },
  {
    id: 'model_9_desk_linen_studio',
    slotNumber: 9,
    name: 'Model 9 — Desk Studio Kurta (Shorts/Reels Format)',
    kurtaStyle: 'Beige/Blue Studio Desk Sitting Look',
    mood: 'Conversational & Friendly',
    videoUrl: `${HALFBODY_BASE}/halfbody_zoom_english_session.mp4`,
    portraitUrl: `${HALFBODY_BASE}/halfbody_zoom_english_session_portrait.jpg`,
    isLiveFootage: false,
    notes: 'Record 2-min 1080p seated-at-desk clip facing straight at lens (matching Ifau8bx7tiA).',
  },
  {
    id: 'model_10_navy_keynote_modi',
    slotNumber: 10,
    name: 'Model 10 — Navy/Maroon Kurta + Modi Jacket (Keynote)',
    kurtaStyle: 'Keynote Kurta + Structured Waistcoat',
    mood: 'International Summit & Formal',
    videoUrl: `${HALFBODY_BASE}/halfbody_boardroom_modi.mp4`,
    portraitUrl: `${HALFBODY_BASE}/halfbody_boardroom_modi_portrait.jpg`,
    isLiveFootage: false,
    notes: 'Record 2-min 1080p keynote kurta clip to activate custom look.',
  },
];
