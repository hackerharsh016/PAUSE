/**
 * Versioned multilingual awareness library (en, hi, mr) + fictional P2 practice scenarios.
 * Zero legal recovery guarantees; strictly educational.
 */

export const AWARENESS_VERSION = '1.0.0';

export interface AwarenessArticle {
  id: string;
  category: string;
  title: string;
  summary: string;
  body: string;
  version: string;
}

const ARTICLES_BY_LANG: Record<'en' | 'hi' | 'mr', AwarenessArticle[]> = {
  en: [
    {
      id: 'digital-arrest',
      category: 'Impersonation',
      title: "Fake police or 'digital arrest' calls",
      summary: 'Real police, CBI, RBI, or customs officers never demand money over a phone or video call.',
      body: 'If someone threatens arrest or pressures you to stay on a call while paying, hang up safely and verify via official local police channels or call 1930.',
      version: AWARENESS_VERSION,
    },
    {
      id: 'qr-receive-myth',
      category: 'QR Scams',
      title: 'Scanning a QR never receives money',
      summary: 'You never need to scan a QR code or enter your UPI PIN to receive a refund or prize.',
      body: 'Entering your UPI PIN authorizes money leaving your account. Always stop if a buyer asks you to scan a QR or enter a PIN to receive funds.',
      version: AWARENESS_VERSION,
    },
    {
      id: 'remote-access',
      category: 'Remote Support',
      title: 'Remote-access apps during payments',
      summary: 'Never install or open remote-support tools while talking to an unknown caller about a bank issue.',
      body: 'Scammers coach victims to install remote tools during payments. Disconnect and contact your bank directly using its official app or card number.',
      version: AWARENESS_VERSION,
    },
    {
      id: 'advance-fee',
      category: 'Advance Fee',
      title: 'Cashback, job & loan fee requests',
      summary: 'Watch for small processing fees demanded to unlock rewards, refunds, jobs, or loans.',
      body: 'Legitimate employers and official portals never ask for personal UPI transfers to release salaries, refunds, or lottery prizes.',
      version: AWARENESS_VERSION,
    },
  ],
  hi: [
    {
      id: 'digital-arrest',
      category: 'धोखाधड़ी / नकल',
      title: "नकली पुलिस या 'डिजिटल अरेस्ट' कॉल",
      summary: 'असली पुलिस, CBI, RBI या कस्टम्स अधिकारी फोन पर पैसे ट्रांसफर करने को नहीं कहते।',
      body: 'यदि कोई गिरफ्तारी की धमकी देकर तुरंत भुगतान करने को कहे, तो कॉल काटें और आधिकारिक नंबर या 1930 पर संपर्क करें।',
      version: AWARENESS_VERSION,
    },
    {
      id: 'qr-receive-myth',
      category: 'QR धोखाधड़ी',
      title: 'QR स्कैन करने से पैसे मिलते नहीं हैं',
      summary: 'रिफंड या इनाम प्राप्त करने के लिए कभी भी QR स्कैन या UPI PIN डालने की जरूरत नहीं होती।',
      body: 'UPI PIN डालने से पैसे आपके खाते से कटते हैं। अनजान के भेजे QR पर भरोसा न करें।',
      version: AWARENESS_VERSION,
    },
  ],
  mr: [
    {
      id: 'digital-arrest',
      category: 'तोतयागिरी',
      title: "बनावट पोलीस किंवा 'डिजिटल अरेस्ट' कॉल",
      summary: 'खरे पोलीस, CBI किंवा RBI अधिकारी कधीही फोनवर पैसे पाठवायला सांगत नाहीत।',
      body: 'कोणी अटकेची धमकी देत असल्यास कॉल बंद करा आणि अधिकृत क्रमांक किंवा 1930 वर संपर्क साधा।',
      version: AWARENESS_VERSION,
    },
    {
      id: 'qr-receive-myth',
      category: 'QR फसवणूक',
      title: 'QR स्कॅन केल्याने पैसे येत नाहीत',
      summary: 'परतावा किंवा बक्षीस मिळवण्यासाठी कधीही QR स्कॅन किंवा UPI PIN टाकायची गरज नसते।',
      body: 'UPI PIN टाकल्यास पैसे तुमच्या खात्यातून जातात। अनोळखी व्यक्तीने पाठवलेला QR तपासल्याशिवाय वापरू नका।',
      version: AWARENESS_VERSION,
    },
  ],
};

export function getAwarenessArticles(lang: string): AwarenessArticle[] {
  if (lang === 'hi') return ARTICLES_BY_LANG.hi;
  if (lang === 'mr') return ARTICLES_BY_LANG.mr;
  return ARTICLES_BY_LANG.en;
}

export interface PracticeScenario {
  id: string;
  title: string;
  prompt: string;
  safeChoiceIndex: number;
  choices: string[];
  explanation: string;
}

/** Explicitly fictional P2 practice drills — never launch any UPI app or touch funds. */
export const PRACTICE_SCENARIOS: PracticeScenario[] = [
  {
    id: 'prac-refund-qr',
    title: 'Marketplace refund QR (Fictional)',
    prompt: 'An online buyer sends a QR code and says: "Scan this and enter your UPI PIN to receive ₹2,500 refund." What is safest?',
    safeChoiceIndex: 1,
    choices: [
      'Scan the QR quickly before it expires',
      'Stop — scanning a QR & entering PIN sends money, never receives it',
      'Install a screen-share app so they can guide you',
    ],
    explanation: 'UPI PIN is strictly for approving outgoing payments. Never enter your PIN to receive money.',
  },
  {
    id: 'prac-official-call',
    title: 'Urgent official threat call (Fictional)',
    prompt: 'A caller claims your account will be frozen in 10 minutes unless you move ₹40,000 to a "safe UPI ID". What should you do?',
    safeChoiceIndex: 2,
    choices: [
      'Stay on the call and transfer immediately',
      'Share an OTP with the caller to verify identity',
      'Hang up safely and contact your bank via its official app or card number',
    ],
    explanation: 'Real banks and law enforcement never ask for transfers to a "safe account" or OTPs over the phone.',
  },
];
