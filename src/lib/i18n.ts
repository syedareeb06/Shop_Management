import { useApp } from "./store";

export type Lang = "en" | "hinglish" | "hi" | "ur" | "te";

export const LANG_OPTIONS: { code: Lang; label: string; native: string }[] = [
  { code: "en", label: "English", native: "English" },
  { code: "hinglish", label: "Hinglish", native: "Hinglish" },
  { code: "hi", label: "Hindi", native: "हिन्दी" },
  { code: "ur", label: "Urdu", native: "اردو" },
  { code: "te", label: "Telugu", native: "తెలుగు" },
];

type Entry = Record<Exclude<Lang, "en">, string>;

const DICT: Record<string, Entry> = {
  // Navigation groups & routes
  "Overview": { hinglish: "Overview", hi: "ओवरव्यू", ur: "جائزہ", te: "అవలోకనం" },
  "Customers": { hinglish: "Customers", hi: "ग्राहक", ur: "گاہک", te: "కస్టమర్లు" },
  "Milk": { hinglish: "Doodh", hi: "दूध", ur: "دودھ", te: "పాలు" },
  "Catalogue": { hinglish: "Samaan", hi: "सामान", ur: "سامان", te: "సరుకులు" },
  "Money": { hinglish: "Paisa & Hisab", hi: "पैसे व बिल", ur: "رقم و حساب", te: "డబ్బు & బిల్లులు" },
  "Operations": { hinglish: "Kaam-Kaaj", hi: "दुकान संचालन", ur: "کاروباری انتظام", te: "కార్యకలాపాలు" },
  "System": { hinglish: "System", hi: "सिस्टम", ur: "سسٹم", te: "సిస్టమ్" },

  "Dashboard": { hinglish: "Dashboard", hi: "डैशबोर्ड", ur: "ڈیش بورڈ", te: "డ్యాష్‌బోర్డ్" },
  "All Customers": { hinglish: "Sabhi Customers", hi: "सभी ग्राहक", ur: "تمام گاہک", te: "కస్టమర్ల జాబితా" },
  "Access Requests": { hinglish: "Portal Requests", hi: "एक्सेस अनुरोध", ur: "رسائی کی درخواستیں", te: "యాక్సెస్ అభ్యర్థనలు" },
  "Milk Book": { hinglish: "Doodh Khata", hi: "दूध खाता", ur: "دودھ کھاتہ", te: "పాల ఖాతా" },
  "Products & Inventory": { hinglish: "Products & Stock", hi: "उत्पाद और स्टॉक", ur: "مصنوعات اور اسٹاک", te: "ఉత్పత్తులు & స్టాక్" },
  "Sales & Payments": { hinglish: "Bikri & Payments", hi: "बिक्री और भुगतान", ur: "فروخت اور ادائیگی", te: "అమ్మకాలు & చెల్లింపులు" },
  "Monthly Bills": { hinglish: "Mahine ke Bills", hi: "मासिक बिल", ur: "ماہانہ بل", te: "నెలవారీ బిల్లులు" },
  "Staff & Salaries": { hinglish: "Staff & Tankhwa", hi: "स्टाफ और वेतन", ur: "عملہ اور تنخواہ", te: "సిబ్బంది & జీతాలు" },
  "Suppliers": { hinglish: "Suppliers", hi: "सप्लायर", ur: "سپلائرز", te: "సప్లయర్లు" },
  "Expenses": { hinglish: "Kharcha", hi: "खर्च", ur: "اخراجات", te: "ఖర్చులు" },
  "Cash Book": { hinglish: "Cash Khata", hi: "रोकड़ बही", ur: "کیش بک", te: "క్యాష్ బుక్" },
  "Reports": { hinglish: "Reports", hi: "रिपोर्ट्स", ur: "رپورٹس", te: "నివేదికలు" },
  "Audit Log": { hinglish: "Audit Log", hi: "ऑडिट लॉग", ur: "آڈٹ لاگ", te: "ఆడిట్ లాగ్" },
  "Settings": { hinglish: "Settings", hi: "सेटिंग्स", ur: "سیٹنگز", te: "సెట్టింగ్‌లు" },

  // Header & common actions
  "Quick payment": { hinglish: "Jaldi Payment", hi: "त्वरित भुगतान", ur: "فوری ادائیگی", te: "త్వరిత చెల్లింపు" },
  "Search ledger, customers, items...": { hinglish: "Customer, item ya hisab khojein...", hi: "ग्राहक, सामान या खाता खोजें...", ur: "گاہک، سامان یا کھاتہ تلاش کریں...", te: "కస్టమర్, వస్తువు లేదా ఖాతా వెతకండి..." },
  "Notifications": { hinglish: "Soochana", hi: "सूचनाएँ", ur: "اطلاعات", te: "నోటిఫికేషన్లు" },
  "Clear": { hinglish: "Saaf karein", hi: "साफ़ करें", ur: "صاف کریں", te: "క్లియర్" },
  "No new notifications": { hinglish: "Koi nayi soochana nahi", hi: "कोई नई सूचना नहीं", ur: "کوئی نئی اطلاع نہیں", te: "కొత్త నోటిఫికేషన్లు లేవు" },
  "Today's register": { hinglish: "Aaj ka register", hi: "आज का रजिस्टर", ur: "آج کا رجسٹر", te: "నేటి రిజిస్టర్" },
  "Closed": { hinglish: "Band hai", hi: "बंद है", ur: "بند ہے", te: "మూసివేయబడింది" },
  "Open": { hinglish: "Khula hai", hi: "खुला है", ur: "کھلا ہے", te: "తెరిచి ఉంది" },
  "Left in box": { hinglish: "Galle mein cash", hi: "गल्ले में नकद", ur: "گلے میں نقد", te: "బాక్స్‌లో ఉన్న నగదు" },
  "Light mode": { hinglish: "Light mode", hi: "लाइट मोड", ur: "لائٹ موڈ", te: "లైట్ మోడ్" },
  "Dark mode": { hinglish: "Dark mode", hi: "डार्क मोड", ur: "ڈارک موڈ", te: "డార్క్ మోడ్" },
  "About Store": { hinglish: "Dukaan ke Baare Mein", hi: "दुकान के बारे में", ur: "دکان کے بارے میں", te: "దుకాణం గురించి" },
  "Terms & Policy": { hinglish: "Niyam aur Shartein", hi: "नियम और शर्तें", ur: "شرائط و ضوابط", te: "నిబంధనలు & విధానం" },
  "Contact & Map": { hinglish: "Sampark aur Location", hi: "संपर्क और नक्शा", ur: "رابطہ اور نقشہ", te: "సంప్రదింపు & మ్యాప్" },
  "Google Maps": { hinglish: "Google Maps", hi: "गूगल मैप्स", ur: "گوگل میپس", te: "గూగుల్ మ్యాప్స్" },
  "Language": { hinglish: "Bhasha", hi: "भाषा", ur: "زبان", te: "భాష" },

  // Dashboard
  "Welcome back": { hinglish: "Khush Aamdeed", hi: "वापसी पर स्वागत है", ur: "خوش آمدید", te: "తిరిగి స్వాగతం" },
  "Milk Sheet": { hinglish: "Doodh Sheet", hi: "दूध शीट", ur: "دودھ شیٹ", te: "పాల షీట్" },
  "Add Sale": { hinglish: "Bikri Jodein", hi: "बिक्री जोड़ें", ur: "فروخت درج کریں", te: "అమ్మకం నమోదు" },
  "Record Payment": { hinglish: "Payment Darj Karein", hi: "भुगतान दर्ज करें", ur: "ادائیگی درج کریں", te: "చెల్లింపు నమోదు" },
  "Today's Sales": { hinglish: "Aaj ki Bikri", hi: "आज की बिक्री", ur: "آج کی فروخت", te: "నేటి అమ్మకాలు" },
  "Customer Receivables": { hinglish: "Baaki Udhaar", hi: "ग्राहकों पर बकाया", ur: "گاہکوں پر بقایا", te: "రావాల్సిన బకాయి" },
  "Net Operating Profit": { hinglish: "Shuddh Munafa", hi: "शुद्ध मुनाफा", ur: "خالص منافع", te: "నికర లాభం" },
  "Cash Drawer": { hinglish: "Cash Galla", hi: "नकद गल्ला", ur: "کیش گلہ", te: "నగదు పెట్టె" },
  "Inventory": { hinglish: "Stock / Samaan", hi: "इन्वेंटरी / स्टॉक", ur: "اسٹاک / سامان", te: "స్టాక్ విలువ" },
  "Payroll & Opex": { hinglish: "Salary & Kharcha", hi: "वेतन और खर्च", ur: "تنخواہ اور اخراجات", te: "జీతాలు & ఖర్చులు" },
  "Portal Requests": { hinglish: "Portal Requests", hi: "पोर्टल अनुरोध", ur: "پورٹل درخواستیں", te: "పోర్టల్ అభ్యర్థనలు" },

  // Milk Book & Suppliers & Cash Book & Printable Actions
  "Daily Entry": { hinglish: "Rozana Entry", hi: "दैनिक एंट्री", ur: "روزانہ اندراج", te: "రోజువారీ ఎంట్రీ" },
  "Monthly Sheet": { hinglish: "Mahine ki Sheet", hi: "मासिक शीट", ur: "ماہانہ شیٹ", te: "నెలవారీ షీట్" },
  "Milk Receipts": { hinglish: "Supplier Doodh Aamad", hi: "सप्लायर दूध रसीद", ur: "سپلائر دودھ رسید", te: "సప్లయర్ పాల రసీదులు" },
  "Save All": { hinglish: "Sab Save Karein", hi: "सब सेव करें", ur: "سب محفوظ کریں", te: "అన్నీ సేవ్ చేయండి" },
  "Excel": { hinglish: "Excel", hi: "एक्सेल", ur: "ایکسل", te: "ఎక్సెల్" },
  "Print / Save PDF": { hinglish: "Print / PDF Save", hi: "प्रिंट / PDF सेव", ur: "پرنٹ / PDF محفوظ", te: "ప్రింట్ / PDF సేవ్" },
  "Print Slip": { hinglish: "Slip Print", hi: "स्लिप प्रिंट", ur: "سلپ پرنٹ", te: "స్లిప్ ప్రింట్" },
  "Print Day Report": { hinglish: "Din ki Report Print", hi: "दिन की रिपोर्ट प्रिंट", ur: "دن کی رپورٹ پرنٹ", te: "రోజు నివేదిక ప్రింట్" },
  "Send WhatsApp": { hinglish: "WhatsApp Bhejein", hi: "व्हाट्सएप भेजें", ur: "واٹس ایپ بھیجیں", te: "వాట్సాప్ పంపండి" },
  "Add supplier": { hinglish: "Naya Supplier", hi: "नया सप्लायर", ur: "نیا سپلائر", te: "కొత్త సప్లయర్" },
  "Milk (L)": { hinglish: "Doodh (L)", hi: "दूध (लीटर)", ur: "دودھ (لیٹر)", te: "పాలు (లీ)" },
  "Purchase": { hinglish: "Kharidari", hi: "खरीद", ur: "خریداری", te: "కొనుగోలు" },
  "Pay": { hinglish: "Pay Karein", hi: "भुगतान", ur: "ادائیگی", te: "చెల్లించు" },
  "Daily Milk (L)": { hinglish: "Rozana Doodh (L)", hi: "दैनिक दूध (लीटर)", ur: "روزانہ دودھ (لیٹر)", te: "రోజువారీ పాలు (లీ)" },
  "Other Purchase": { hinglish: "Anya Kharidari", hi: "अन्य खरीद", ur: "دیگر خریداری", te: "ఇతర కొనుగోలు" },
  "Fat % (optional)": { hinglish: "Fat % (optional)", hi: "फैट % (वैकल्पिक)", ur: "فیٹ % (اختیاری)", te: "ఫ్యాట్ % (ఐచ్ఛికం)" },
  "SNF % (optional)": { hinglish: "SNF % (optional)", hi: "एसएनएफ % (वैकल्पिक)", ur: "SNF % (اختیاری)", te: "SNF % (ఐచ్ఛికం)" },
  "Milk (Litres)": { hinglish: "Doodh (Litres)", hi: "दूध (लीटर)", ur: "دودھ (لیٹر)", te: "పాలు (లీటర్లు)" },
  "Close day — cash in box": { hinglish: "Din band karein — cash in box", hi: "दिन बंद करें — गल्ला नकद", ur: "دن بند کریں — گلے میں نقد", te: "రోజు ముగించు — పెట్టెలో నగదు" },
  "Daily Sales (Cash & Online)": { hinglish: "Aaj ki Bikri (Cash & Online)", hi: "दैनिक बिक्री (नकद व ऑनलाइन)", ur: "روزانہ فروخت (نقد و آن لائن)", te: "రోజువారీ అమ్మకాలు (నగదు & ఆన్‌లైన్)" },
  "Opening cash": { hinglish: "Shuruati Cash", hi: "प्रारंभिक नकद", ur: "ابتدائی نقد", te: "ప్రారంభ నగదు" },
  "Cash in": { hinglish: "Cash Aaya", hi: "नकद आया", ur: "نقد آمد", te: "నగదు రాబడి" },
  "Cash out": { hinglish: "Cash Gaya", hi: "नकद गया", ur: "نقد اخراج", te: "నగదు ఖర్చు" },
  "Expected in box": { hinglish: "Box mein hona chahiye", hi: "गल्ले में अपेक्षित", ur: "متوقع کیش", te: "బాక్స్‌లో ఉండాల్సినది" },
  "UPI / Online in": { hinglish: "UPI / Online Aaya", hi: "यूपीआई / ऑनलाइन", ur: "یو پی آئی / آن لائن", te: "యూపీఐ / ఆన్‌లైన్" },
  "Bank in": { hinglish: "Bank mein Aaya", hi: "बैंक में आया", ur: "بینک میں آمد", te: "బ్యాంక్ రాబడి" },
  "Close Day": { hinglish: "Din Band Karein", hi: "दिन बंद करें", ur: "دن بند کریں", te: "రోజు ముగించండి" },

  // Login & Cloud Gate & Customer Portal
  "Sign in": { hinglish: "Login Karein", hi: "साइन इन करें", ur: "سائن ان کریں", te: "సైన్ ఇన్" },
  "Staff & Owner": { hinglish: "Owner aur Staff", hi: "मालिक और स्टाफ", ur: "مالک اور عملہ", te: "యజమాని & సిబ్బంది" },
  "Customer Portal": { hinglish: "Customer Portal", hi: "ग्राहक पोर्टल", ur: "گاہک پورٹل", te: "కస్టమర్ పోర్టల్" },
  "Sign out": { hinglish: "Bahar Niklein", hi: "साइन आउट", ur: "سائن آؤٹ", te: "సైన్ అవుట్" },
  "Cancel": { hinglish: "Radd Karein", hi: "रद्द करें", ur: "منسوخ کریں", te: "రద్దు" },
  "Save": { hinglish: "Save Karein", hi: "सेव करें", ur: "محفوظ کریں", te: "సేవ్ చేయండి" },
  "Delete": { hinglish: "Hataein", hi: "हटाएं", ur: "حذف کریں", te: "తొలగించు" },
  "Confirm": { hinglish: "Confirm Karein", hi: "पुष्टि करें", ur: "تصدیق کریں", te: "నిర్ధారించు" },
  "Phone number": { hinglish: "Phone number", hi: "फ़ोन नंबर", ur: "فون نمبر", te: "ఫోన్ నంబర్" },
  "Password": { hinglish: "Password", hi: "पासवर्ड", ur: "پاس ورڈ", te: "పాస్‌వర్డ్" },
  "Create Account": { hinglish: "Naya Account Banayein", hi: "खाता बनाएं", ur: "اکاؤنٹ بنائیں", te: "ఖాతా సృష్టించండి" },
  "Connect Cloud": { hinglish: "Cloud Connect Karein", hi: "क्लाउड से जुड़ें", ur: "کلاؤڈ سے جڑیں", te: "క్లౌడ్ కనెక్ట్ చేయండి" },
  "My Summary": { hinglish: "Mera Hisab", hi: "मेरा सारांश", ur: "میرا حساب", te: "నా సారాంశం" },
  "My Bills": { hinglish: "Mere Bills", hi: "मेरे बिल", ur: "میرے بل", te: "నా బిల్లులు" },
  "Make Payment": { hinglish: "Payment Karein", hi: "भुगतान करें", ur: "ادائیگی کریں", te: "చెల్లింపు చేయండి" },
};

export function tr(lang: Lang, key: string): string {
  if (lang === "en") return key;
  const hit = DICT[key];
  if (hit && hit[lang]) return hit[lang];
  return key;
}

export function useT() {
  const lang = useApp((s) => s.lang);
  const setLang = useApp((s) => s.setLang);
  return {
    lang,
    setLang,
    t: (key: string) => tr(lang, key),
  };
}
