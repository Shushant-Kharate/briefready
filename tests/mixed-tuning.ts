/**
 * Mixed Hindi and English requests used WHILE writing the rules, so their score is not a fair one.
 * `out` is work the client refused. `open` is work that is hedged, conditional or only asked about.
 * `date` and `budget` say whether the message contains one the tool should notice.
 */
export type Mixed = { text: string; scope: string[]; out?: string[]; open?: string[]; date?: boolean; budget?: boolean };

export const MIXED_TUNING: Mixed[] = [
  { text: 'Bhai ek website banwani hai apni bakery ke liye. Menu aur gallery chahiye, online order abhi nahi.', scope: ['site', 'menu', 'gallery'], out: ['ordering'] },
  { text: 'Gym ke liye 3 page ki site chahiye. Trainer profiles bhi dalna. Budget 15k hai.', scope: ['site', 'team'], budget: true },
  { text: 'Mujhe coaching class ka website chahiye, enquiry form ho aur map bhi. Login ki zaroorat nahi hai.', scope: ['site', 'contact-form', 'map'], out: ['login'] },
  { text: 'Website chahiye jisme customers table book kar sake aur online payment kar sake.', scope: ['site', 'booking', 'checkout'] },
  { text: 'Salon ki website banao yaar, gallery dalo, price list dalo, blog mat dalo.', scope: ['site', 'gallery', 'pricing'], out: ['blog'] },
  { text: 'Agar budget mein ho to chatbot bhi laga dena. Baaki simple website chahiye contact form ke saath.', scope: ['site', 'contact-form'], open: ['chatbot'] },
  { text: 'Kya aap online booking bhi bana sakte ho? Website to chahiye hi.', scope: ['site'], open: ['booking'] },
  { text: '15 tareekh tak live karna hai, WhatsApp button zaroori hai.', scope: ['whatsapp'], date: true },
  { text: 'Diwali se pehle website ready chahiye. Budget 20 se 25 hazaar.', scope: ['site'], date: true, budget: true },
  { text: 'Instagram link chahiye, reviews chahiye, newsletter rehne do.', scope: ['social', 'testimonials'], out: ['newsletter'] },
  { text: 'Gallery nahi chahiye sirf menu aur WhatsApp button chahiye', scope: ['menu', 'whatsapp'], out: ['gallery'] },
  { text: 'Website purani wali hatao, nayi banao. Blog baad mein dekhenge.', scope: [], open: ['blog', 'site'] },
  { text: 'Online payment ke bina site banao. Cash on delivery chalega.', scope: ['site'], out: ['checkout'] },
  { text: 'Hindi aur English dono mein website chahiye. Video bhi lagana hai home page par.', scope: ['site', 'languages', 'video'] },
  { text: 'Admin panel pata nahi chahiye ya nahi. Logo bana do.', scope: ['logo'], open: ['admin'] },
  { text: 'मुझे अपनी दुकान के लिए वेबसाइट चाहिए। गैलरी और मैप चाहिए।', scope: ['site', 'gallery', 'map'] },
  { text: 'ऑनलाइन बुकिंग चाहिए लेकिन पेमेंट अभी नहीं।', scope: ['booking'], out: ['checkout'] },
  { text: 'वेबसाइट में ब्लॉग मत डालो। संपर्क फॉर्म डालो।', scope: ['contact-form'], out: ['blog'], open: ['site'] },
  { text: 'शायद बाद में ऑनलाइन ऑर्डर भी चाहिए होगा। अभी सिर्फ मेन्यू दिखाना है।', scope: ['menu'], open: ['ordering'] },
  { text: 'बजट २५,००० रुपये है और १५ जनवरी तक साइट लाइव चाहिए।', scope: ['site'], date: true, budget: true },
  { text: 'क्या व्हाट्सएप बटन लग सकता है? लॉगिन नहीं चाहिए।', scope: [], open: ['whatsapp'], out: ['login'] },
  { text: 'हमें योगा क्लास के लिए website चाहिए, online booking और UPI payment के साथ।', scope: ['site', 'booking', 'checkout'] },
  { text: 'Mera ek photo studio hai. Portfolio website chahiye, client login nahi chahiye, gallery must hai.', scope: ['site', 'gallery'], out: ['login'] },
  { text: 'Website ka kitna lagega? Menu, gallery aur contact form chahiye.', scope: ['menu', 'gallery', 'contact-form'], open: ['site'] },
  { text: 'Site pe online ordering to chahiye hi chahiye, app abhi nahi banana.', scope: ['site', 'ordering'], out: ['app'] },
  { text: 'Blog bhi nahi, gallery bhi nahi. Bas ek page ki site with map.', scope: ['site', 'map'], out: ['blog', 'gallery'] },
];
