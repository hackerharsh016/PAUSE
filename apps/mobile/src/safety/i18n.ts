/**
 * Lightweight offline localization strings for English (en), Hindi (hi), and Marathi (mr).
 * Covers Safety Hub, Risk Warnings, Emergency 1930 guidance, and Privacy disclaimers.
 */

export type AppLang = 'en' | 'hi' | 'mr';

interface Strings {
  safetyTitle: string;
  safetySubtitle: string;
  checkSuspicious: string;
  trustedContacts: string;
  deviceSafety: string;
  awarenessLibrary: string;
  emergencyTitle: string;
  emergencySubtitle: string;
  bgForegroundOnly: string;
  iosNotice: string;
}

const DICT: Record<AppLang, Strings> = {
  en: {
    safetyTitle: 'Stay a step ahead',
    safetySubtitle: 'Check suspicious messages, review device context, and reach official help.',
    checkSuspicious: 'Check suspicious message',
    trustedContacts: 'Trusted contacts',
    deviceSafety: 'Device safety',
    awarenessLibrary: 'Scam awareness',
    emergencyTitle: 'Think you’re being scammed?',
    emergencySubtitle: 'PAUSE cannot freeze bank accounts or file reports for you. Take these steps directly.',
    bgForegroundOnly: 'Background checks: Foreground only (deferred)',
    iosNotice: 'iOS restricts cross-app usage & remote-tool visibility. Reduced signals only.',
  },
  hi: {
    safetyTitle: 'एक कदम आगे रहें',
    safetySubtitle: 'संदिग्ध संदेश जांचें, डिवाइस स्थिति देखें और आधिकारिक सहायता पाएं।',
    checkSuspicious: 'संदिग्ध संदेश जांचें',
    trustedContacts: 'विश्वसनीय संपर्क',
    deviceSafety: 'डिवाइस सुरक्षा',
    awarenessLibrary: 'ठगी जागरूकता',
    emergencyTitle: 'क्या आपको लगता है ठगी हो रही है?',
    emergencySubtitle: 'PAUSE बैंक खाता फ्रीज नहीं कर सकता। नीचे दिए गए कदम सीधे उठाएं।',
    bgForegroundOnly: 'बैकग्राउंड जांच: केवल ऐप खुले रहने पर',
    iosNotice: 'iOS अन्य ऐप उपयोग और रिमोट टूल जांच की अनुमति नहीं देता।',
  },
  mr: {
    safetyTitle: 'एक पाऊल पुढे राहा',
    safetySubtitle: 'संशयित संदेश तपासा, डिव्हाइस स्थिती पहा आणि अधिकृत मदत मिळवा.',
    checkSuspicious: 'संशयित संदेश तपासा',
    trustedContacts: 'विश्वासू संपर्क',
    deviceSafety: 'डिव्हाइस सुरक्षा',
    awarenessLibrary: 'फसवणूक जागरूकता',
    emergencyTitle: 'तुमची फसवणूक होत आहे का?',
    emergencySubtitle: 'PAUSE बँक खाते गोठवू शकत नाही. खालील पावले थेट उचला.',
    bgForegroundOnly: 'बॅकग्राउंड तपासणी: फक्त ॲप सुरू असताना',
    iosNotice: 'iOS इतर ॲप्सचा वापर किंवा रिमोट टूल तपासणीस परवानगी देत नाही.',
  },
};

export function t(lang: string): Strings {
  if (lang === 'hi') return DICT.hi;
  if (lang === 'mr') return DICT.mr;
  return DICT.en;
}
