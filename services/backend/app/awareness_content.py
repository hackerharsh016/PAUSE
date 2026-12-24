"""Versioned, reviewed multilingual awareness articles (en-IN, hi-IN, mr-IN) for Task 09."""

from __future__ import annotations

AWARENESS_VERSION = "1.0.0"

ARTICLES: dict[str, list[dict[str, str]]] = {
    "en-IN": [
        {
            "id": "digital-arrest",
            "category": "Impersonation",
            "title": "Fake police or 'digital arrest' calls",
            "summary": "Real police, CBI, RBI, or customs officers never demand money over a video or phone call to clear your name.",
            "body": "If someone threatens arrest or asks you to stay on a call while transferring money, disconnect safely and verify via official local police channels or call 1930.",
            "version": AWARENESS_VERSION,
        },
        {
            "id": "qr-receive-myth",
            "category": "QR Scams",
            "title": "Scanning a QR never receives money",
            "summary": "You never need to scan a QR code or enter your UPI PIN to receive a refund, prize, or marketplace payment.",
            "body": "Entering your UPI PIN authorizes money leaving your bank account. If a buyer sends a QR code claiming it is for receiving funds, stop and verify independently.",
            "version": AWARENESS_VERSION,
        },
        {
            "id": "remote-access",
            "category": "Remote Support",
            "title": "Remote-access apps during payments",
            "summary": "Never install or open remote-support tools while speaking to an unknown caller about a bank or UPI issue.",
            "body": "Scammers coach users to install remote tools to view screens or capture payment flows. Close the call and contact your bank only through its official app or card number.",
            "version": AWARENESS_VERSION,
        },
        {
            "id": "advance-fee",
            "category": "Advance Fee",
            "title": "Cashback, job & loan fee requests",
            "summary": "Be cautious of small 'processing fees' or 'refundable deposits' promised to unlock larger rewards or jobs.",
            "body": "Legitimate employers and official portals do not ask for personal UPI transfers to unlock salaries, refunds, or lottery prizes.",
            "version": AWARENESS_VERSION,
        },
    ],
    "hi-IN": [
        {
            "id": "digital-arrest",
            "category": "नकल / धोखाधड़ी",
            "title": "नकली पुलिस या 'डिजिटल अरेस्ट' कॉल",
            "summary": "असली पुलिस, CBI, RBI या कस्टम्स अधिकारी फोन या वीडियो कॉल पर पैसे ट्रांसफर करने को नहीं कहते।",
            "body": "अगर कोई गिरफ्तारी की धमकी देकर तुरंत भुगतान करने को कहे, तो कॉल काटें और आधिकारिक नंबर या 1930 पर संपर्क करें।",
            "version": AWARENESS_VERSION,
        },
        {
            "id": "qr-receive-myth",
            "category": "QR धोखाधड़ी",
            "title": "QR स्कैन करने से पैसे मिलते नहीं हैं",
            "summary": "रिफंड, इनाम या भुगतान प्राप्त करने के लिए कभी भी QR स्कैन करने या UPI PIN डालने की जरूरत नहीं होती।",
            "body": "UPI PIN डालने से पैसे आपके खाते से कटते हैं। किसी अनजान के भेजे QR या लिंक पर भरोसा न करें।",
            "version": AWARENESS_VERSION,
        },
    ],
    "mr-IN": [
        {
            "id": "digital-arrest",
            "category": "तोतयागिरी",
            "title": "बनावट पोलीस किंवा 'डिजिटल अरेस्ट' कॉल",
            "summary": "खरे पोलीस, CBI किंवा RBI अधिकारी कधीही फोनवर पैसे पाठवण्याची मागणी करत नाहीत.",
            "body": "कोणी अटकेची धमकी देऊन पैसे मागत असल्यास कॉल बंद करा आणि अधिकृत क्रमांक किंवा 1930 वर संपर्क साधा.",
            "version": AWARENESS_VERSION,
        },
        {
            "id": "qr-receive-myth",
            "category": "QR फसवणूक",
            "title": "QR स्कॅन केल्याने पैसे येत नाहीत",
            "summary": "परतावा किंवा बक्षीस मिळवण्यासाठी कधीही QR स्कॅन किंवा UPI PIN टाकायची गरज नसते.",
            "body": "UPI PIN टाकल्यास पैसे तुमच्या खात्यातून जातात. अनोळखी व्यक्तीने पाठवलेला QR तपासल्याशिवाय वापरू नका.",
            "version": AWARENESS_VERSION,
        },
    ],
}


def get_articles(locale: str = "en-IN", version: str | None = None) -> list[dict[str, str]]:
    _ = version
    return ARTICLES.get(locale) or ARTICLES["en-IN"]
