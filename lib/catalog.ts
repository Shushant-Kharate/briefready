/**
 * What website requests usually contain, and what has to be settled before anyone can price them.
 * Priorities follow the plan: scope (1x), timeline (2x), content (3x), design (4x), commercial (5x).
 */

export type Feature = {
  key: string;
  /** Used in checklists: "Show the menu". */
  statement: string;
  /** Used in messages: "your menu". */
  noun: string;
  re: RegExp;
  /** What changes in the job if the client says yes. */
  effect: string;
};

const NOT_THE_JOB =
  '(?<!\\b(?:the|my|our|your|this|that) )(?<!\\b(?:old|purani|purane|current|existing|previous|their|your|other|competitor|competitors|competitor\'s) )';

export const SITE_RE = new RegExp(
  `${NOT_THE_JOB}(?<!\\b(?:don't|dont|do not) have (?:a |any |our )?)(?<!\\bno )\\b(?:web ?site|web ?page|site|web app|portfolio|online store|e-?commerce store)\\b(?! (?:nahi hai|in mind|for reference|pe|par|mein)\\b)`,
  'i',
);

export const NUMBER_WORDS: Record<string, string> = {
  ek: 'one', single: 'one', '1': 'one', doo: 'two', teen: 'three', char: 'four', chaar: 'four', paanch: 'five', panch: 'five', saat: 'seven', aath: 'eight', das: 'ten',
};

export const PAGE_COUNT_RE =
  /(?:(?<!\bke liye )|(?=(?:ek|one) page (?:ka|ki|wali|web ?site|site)))\b(one|single|two|three|four|five|six|seven|eight|nine|ten|ek|doo|teen|chaa?r|paanch|panch|saat|aath|das|\d{1,2}(?:\s?(?:-|–|to|se)\s?\d{1,2})?)[- ]?(?:page|pager)s?\b(?! (?:per|a) )(?:[- ](?:(?:ki|ka|wali) )?(?:web ?site|site))?|\blanding page\b(?:[- ]site)?/i;

export const FEATURES: Feature[] = [
  { key: 'menu', statement: 'Show the menu', noun: 'your menu', re: /\b(?:food |drinks? )?menu\b(?! ?bar)/i, effect: 'Adds the menu to the job.' },
  { key: 'whatsapp', statement: 'Add a link to WhatsApp', noun: 'a WhatsApp button', re: /\bwhats ?app(?: (?:button|link|chat|icon))?\b(?! (?:me|you|us|it|them|number is))/i, effect: 'A button that opens a chat. Small job.' },
  { key: 'contact-form', statement: 'Add a contact form', noun: 'a contact form', re: /\b(?:contact|enquiry|inquiry|feedback|lead|query) form\b/i, effect: 'Adds a form, spam protection and somewhere for messages to go.' },
  { key: 'gallery', statement: 'Add a photo gallery', noun: 'a photo gallery', re: /\b(?:photo |image |picture )?gallery\b|\bphotos? (?:section|page)\b/i, effect: 'Adds a gallery and the work of preparing photos.' },
  { key: 'ordering', statement: 'Take orders on the site', noun: 'online ordering', re: /\b(?:online |food )?ordering(?: online| system)?\b|\bonline orders?\b|\border (?:[\w']+ ){0,3}online\b|\b(?:place|take|accept) (?:an |online |their )?orders?\b|\b(?:can|to|should|could) order\b|\border (?:kar|karke|kare|le|lena|lene|de|dena)\b/i, effect: 'Adds a basket, order handling and a way for the business to receive orders. Needs a new estimate.' },
  { key: 'checkout', statement: 'Add checkout and online payment', noun: 'online payment', re: /\bcheck-?out\b|\b(?:online |upi |card |accept |take )payments?\b|\bpayments? (?:online|gateway|option)\b|\bpay (?:\w+ )?online\b|\bpay (?:by|via|with|through|using) (?:upi|card|cards|gpay|google pay|phonepe|paytm|razorpay|net ?banking)\b|\b(?:razorpay|stripe|gpay|google pay|phonepe|paytm)\b|\bupi\b|\bshopping cart\b|(?<=\b(?:with|no|without|take|accept) )payments?\b(?! (?:terms|plans?|of|to)\b)|\bpayment (?:bhi |ka )?(?:chahiye|daalo|lagao|lena)\b|\bpayment\b(?= (?:abhi |bhi )?(?:nahi|baad|mat|hatao|rehne)\b)/i, effect: 'Adds a payment provider, refunds and testing with real payments.' },
  { key: 'shop', statement: 'Sell products on the site', noun: 'an online shop', re: /\b(?:online (?:shop|store)|e-?commerce|sell (?:our |my )?products online|product catalog(?:ue)?)\b/i, effect: 'Adds product pages, stock and an order process.' },
  { key: 'booking', statement: 'Take bookings on the site', noun: 'online booking', re: /(?<!airbnb aur )(?!booking\.com)(?:\b(?:online |table |appointment |class |room |slot )?(?:bookings?|reservations?)(?: (?:system|form|page|calendar|option))?\b|\bbook (?:[\w']+ ){0,3}(?:tables?|appointments?|slots?|class(?:es)?|sessions?|rooms?|seats?|visits?|tickets?|online)\b|\b(?:schedule|reserve|make) (?:an? )?(?:appointments?|tables?)\b|\bappointments? (?:online|le|lena|book)\b|\bbook (?:kar|karna|karo)\b|\bbook now\b)/i, effect: 'Adds a calendar, confirmations and a way to manage slots.' },
  { key: 'blog', statement: 'Add a blog', noun: 'a blog', re: /\bblogs?\b|\bnews section\b/i, effect: 'Adds a way to write and publish posts.' },
  { key: 'login', statement: 'Add user login', noun: 'user login', re: /\blog-?ins?\b|\blog in\b|(?<!\b(?:newsletter|email) )\bsign-?ups?\b(?! for)|\b(?:user|customer|member) accounts?\b/i, effect: 'Adds accounts, password resets and stored personal data.' },
  { key: 'admin', statement: 'Add an admin panel', noun: 'an admin panel', re: /\badmin (?:panel|page|dashboard|area)\b|\bdashboard\b|\bcms\b|\b(?:edit|update|change) (?:it |the (?:site|content|menu) |content |menu )?(?:my|our)sel(?:f|ves)\b/i, effect: 'Adds a private area for changing content.' },
  { key: 'map', statement: 'Show the location on a map', noun: 'a map', re: /\b(?:google )?maps?\b(?! ?out)/i, effect: 'A map embed. Small job.' },
  { key: 'social', statement: 'Link to social media', noun: 'social media links', re: /\b(?:instagram|facebook|linkedin|social media)(?: (?:links?|feed|page|icons?))?\b(?! (?:jaisa|jaisi|jaise|style|se)\b)/i, effect: 'Links are quick. A live feed needs extra setup.' },
  { key: 'testimonials', statement: 'Show customer reviews', noun: 'customer reviews', re: /\btestimonials?\b|\b(?:customer |google )?reviews?\b/i, effect: 'Adds a reviews section and collecting the reviews.' },
  { key: 'about', statement: 'Add an About section', noun: 'an About section', re: /\babout(?: us| me)? (?:page|section)\b|\babout us\b|(?<=[,:] ?)about\b(?=\s*(?:,|and\b|&|aur\b|\.|$))/i, effect: 'Adds a section and its text.' },
  { key: 'services', statement: 'List the services', noun: 'a services section', re: /\bservices? (?:page|section|list)\b|\b(?:list|show) (?:of )?(?:our |my )?services\b|\bservices (?:dikhao|chahiye)\b|(?<=[,:] ?)(?:our )?services\b(?=\s*(?:,|and\b|&|aur\b|\.|$))/i, effect: 'Adds a section and its text.' },
  { key: 'pricing', statement: 'Show prices or packages', noun: 'a price list', re: /\bpric(?:e list|ing (?:page|section|table))\b|\b(?:packages|rates?|fees?) (?:page|section|list)\b|\bpricing\b(?=\s*(?:,|and\b|&|aur\b|\.|$))|\brate card\b/i, effect: 'Adds a section that has to be kept up to date.' },
  { key: 'faq', statement: 'Add an FAQ section', noun: 'an FAQ section', re: /\bfaqs?\b/i, effect: 'Adds a section and its text.' },
  { key: 'video', statement: 'Show a video', noun: 'a video', re: /\b(?:youtube |intro |promo )?videos?\b/i, effect: 'Embedding is quick. Making or editing a video is separate work.' },
  { key: 'chatbot', statement: 'Add a chatbot', noun: 'a chatbot', re: /\bchat ?bots?\b|\blive chat\b|\bai (?:chat|assistant)\b/i, effect: 'Adds a chat service, its answers and running costs.' },
  { key: 'newsletter', statement: 'Add a newsletter sign-up', noun: 'a newsletter sign-up', re: /\bnewsletters?(?: sign-?up)?\b/i, effect: 'Adds an email service and consent wording.' },
  { key: 'languages', statement: 'Offer the site in more than one language', noun: 'a second language', re: /\b(?:multi-?lingual|bilingual|(?:two|both|dono) languages|(?:hindi|marathi|english) (?:and|&|aur|or|ya) (?:hindi|marathi|english)|(?:hindi|marathi|english) (?:version|mein bhi)|(?:site|website) (?:hindi|marathi) mein)\b/i, effect: 'Every page has to be translated and checked.' },
  { key: 'seo', statement: 'Set up the site for search engines', noun: 'search engine setup', re: /\bseo\b|\b(?:rank|show up|come up) (?:on|in) google\b/i, effect: 'Basic setup is quick. Ranking is ongoing work.' },
  { key: 'registration', statement: 'Add a registration form', noun: 'a registration form', re: /\b(?:registration|admission|application|sign-?up|volunteer) form\b|\bregister (?:online|for|kar)\b/i, effect: 'Adds a form, checks on what people type and somewhere to keep the entries.' },
  { key: 'team', statement: 'Show the team', noun: 'team profiles', re: /\b(?:team|staff|teachers?|doctors?|trainers?|faculty|founders?|coach(?:es)?)(?:'s)? (?:page|section|profiles?|details|list|introductions?)\b|\bmeet the team\b|\bour team\b/i, effect: 'Adds a section, and someone has to supply photos and text for each person.' },
  { key: 'events', statement: 'Show events or a timetable', noun: 'an events section', re: /(?<!\b(?:booking|appointment) )\b(?:(?:events?|class|course) )?(?:calendar|timetable|time table|schedule)\b(?! (?:an?|the|my))|\bevents? (?:page|section|list)\b|\bupcoming events\b/i, effect: 'Someone has to keep it up to date.' },
  { key: 'products', statement: 'Show the products', noun: 'a product list', re: /\b(?:product|item|property|course|room|tour)s? (?:pages?|list(?:ing)?s?|catalog(?:ue)?|section|details)\b|\bcatalog(?:ue)?\b|\b(?:show|list|display) (?:all )?(?:our |my |the )?(?:products|courses|rooms|tours|properties|projects|cakes|dishes)\b/i, effect: 'Every item needs a photo, text and often a price.' },
  { key: 'donation', statement: 'Take donations', noun: 'donations', re: /\bdonat(?:e|ions?)\b(?! (?:checkout|page checkout))/i, effect: 'Adds a payment provider and receipts.' },
  { key: 'search', statement: 'Add search', noun: 'search', re: /\bsearch (?:bar|box|option|feature|function)\b/i, effect: 'Needs enough content to be worth searching.' },
  { key: 'contact', statement: 'Show contact details', noun: 'contact details', re: /\bcontact (?:us|page|section|details|info(?:rmation)?|number)\b(?! form)|\b(?:phone number|address) (?:on|dikhao|chahiye)\b|\b(?:put|add|show|give|use) (?:my|our) (?:phone |mobile |whatsapp )?number\b|\b(?:call|click to call) button\b|(?<=[,:&] ?|\band |\baur )contact\b(?=\s*(?:,|and\b|&|\.|$))/i, effect: 'Adds a phone number, address or email. Small job.' },
  { key: 'app', statement: 'Build a mobile app', noun: 'a mobile app', re: /\b(?:mobile|android|ios|iphone|phone) app(?:lication)?s?\b|\ban app\b|\bapp\b(?= (?:abhi|nahi|bhi|chahiye|banao|mat|baad|later)\b)/i, effect: 'A separate project from the website, with its own price.' },
  { key: 'logo', statement: 'Design a logo', noun: 'a logo', re: /(?<!\b(?:our|my|the|your|have a|have the|hamara) )\b(?:new |design (?:a |our |my |the )?)?logo\b|\blogo design\b|(?<=\b(?:handle|do|make|create|design|redesign|redo|need|banao) (?:the|our|my) )(?:new )?logo\b/i, effect: 'A separate design job with its own rounds of changes.' },
];

export type Decision = {
  key: string;
  label: string;
  question: string;
  effect: string;
  priority: number;
  /** Only ask once one of these points is in the confirmed scope. Empty means every website job. */
  needs?: string[];
  /** Shorter label for a free-text answer. */
  short?: string;
  /** The question in Hinglish. */
  hi: string;
  /** The options the question offers, in the order it offers them. `say` is what the client may call each one. */
  choices?: { value: string; statement: string; say: RegExp }[];
  options: { value: string; statement: string; re: RegExp }[];
};

export const DECISIONS: Decision[] = [
  {
    key: 'ordering-method', label: 'How orders reach the business', priority: 11, needs: ['ordering'],
    question: 'Should the site send an order to WhatsApp, or do you need checkout on the site?',
    hi: 'Order WhatsApp par aana chahiye, ya site par hi checkout chahiye?',
    choices: [
      { value: 'whatsapp', statement: 'Orders go to WhatsApp', say: /\bwhats ?app\b/i },
      { value: 'checkout', statement: 'Orders use checkout on the site', say: /\bcheck-?out\b|\b(?:on|site) (?:the )?(?:site|par)\b/i },
    ],
    effect: 'A WhatsApp order is a short form. Checkout adds a basket, payments and refunds.',
    options: [
      { value: 'whatsapp', statement: 'Orders go to WhatsApp', re: /\border(?:s|ing)?\b[^.?!]{0,30}\b(?:on|to|via|through|by) whats ?app\b/i },
      { value: 'checkout', statement: 'Orders use checkout on the site', re: /\bcheck-?out on the site\b/i },
    ],
  },
  {
    key: 'payment', label: 'How customers pay', priority: 12, needs: ['ordering', 'checkout', 'shop'],
    question: 'How should customers pay: online, or when they receive the order?',
    hi: 'Customers payment kaise karenge: online, ya order milne par?',
    choices: [
      { value: 'online', statement: 'Customers pay online', say: /\bonline\b|\bupi\b|\bcards?\b|\bgpay\b|\brazorpay\b/i },
      { value: 'cash', statement: 'Customers pay on delivery or pickup', say: /\bcash\b|\bcod\b|\bon delivery\b|\bpickup\b|\bmilne par\b|\breceive\b/i },
    ],
    effect: 'Online payment needs a provider account and testing. Paying on delivery needs neither.',
    options: [
      { value: 'cash', statement: 'Customers pay on delivery or pickup', re: /\b(?:cash on delivery|cod|take cash|cash only|pay (?:on|at) (?:delivery|pickup|the counter|the shop|the clinic))\b/i },
      { value: 'online', statement: 'Customers pay online', re: /\b(?:razorpay|stripe|upi|gpay|google pay|phonepe|paytm|payment gateway|pay (?:\w+ )?online|online payments?|card payments?)\b/i },
    ],
  },
  {
    key: 'pages', label: 'Which pages the site needs', priority: 13,
    question: 'Which pages do you need, or is one page enough for the first version?',
    hi: 'Kaunse pages chahiye, ya pehle version ke liye ek page kaafi hai?',
    short: 'Pages',
    effect: 'Each extra page adds design, content and testing.',
    options: [],
  },
  {
    key: 'features', label: 'What visitors should be able to do', priority: 14,
    question: 'What should a visitor be able to do on the site: read about you, contact you, book or buy?',
    hi: 'Visitor site par kya kar sake: jaankari padhna, contact karna, booking ya kharidna?',
    short: 'First version',
    effect: 'This decides most of the price. Reading is quick; booking and buying are not.',
    options: [],
  },
  {
    key: 'form-destination', label: 'Where form messages go', priority: 16, needs: ['contact-form'],
    question: 'Where should messages from the form go: email, WhatsApp or a sheet?',
    hi: 'Form ke messages kahan aane chahiye: email, WhatsApp ya sheet?',
    choices: [
      { value: 'email', statement: 'Form messages go to email', say: /\be-?mail\b|\bgmail\b/i },
      { value: 'whatsapp', statement: 'Form messages go to WhatsApp', say: /\bwhats ?app\b/i },
      { value: 'sheet', statement: 'Form messages go to a sheet', say: /\bsheets?\b|\bexcel\b/i },
    ],
    effect: 'Email is quick. Other places need a connection to set up and test.',
    options: [
      { value: 'email', statement: 'Form messages go to email', re: /\b(?:to|on|via|by) (?:my |our )?e-?mail\b/i },
      { value: 'sheet', statement: 'Form messages go to a sheet', re: /\b(?:google )?sheets?\b/i },
    ],
  },
  {
    key: 'booking-method', label: 'How bookings are confirmed', priority: 17, needs: ['booking'],
    question: 'Should bookings confirm automatically, or will you confirm each one yourself?',
    hi: 'Booking apne aap confirm ho, ya aap khud har booking confirm karenge?',
    choices: [
      { value: 'auto', statement: 'Bookings confirm automatically', say: /\bauto(?:matic(?:ally)?)?\b|\bapne aap\b/i },
      { value: 'manual', statement: 'The client confirms each booking', say: /\bmanual(?:ly)?\b|\b(?:my|our)sel(?:f|ves)\b|\b(?:i|we)(?:'ll| will)? confirm\b|\bkhud\b/i },
    ],
    effect: 'Automatic booking needs a live calendar. Manual confirmation only needs a form.',
    options: [
      { value: 'manual', statement: 'You confirm each booking yourself', re: /\bconfirm (?:it |them |each (?:one )?)?(?:manually|ourselves|myself)\b/i },
      { value: 'auto', statement: 'Bookings confirm automatically', re: /\bconfirm(?:ed)? automatically\b|\bautomatic confirmation\b/i },
    ],
  },
  {
    key: 'deadline', label: 'When it has to be live', priority: 21,
    question: 'Is there a date the site has to be live by?',
    hi: 'Kya site kisi khaas date tak live honi chahiye?',
    effect: 'A fixed date may need rush pricing or a smaller first version.',
    options: [],
  },
  {
    key: 'menu-format', label: 'Menu on the page or as a PDF link', priority: 31, needs: ['menu'],
    question: 'Would you prefer a PDF link or the menu laid out on the page?',
    hi: 'Menu PDF link mein chahiye ya page par likha hua?',
    choices: [
      { value: 'pdf', statement: 'Link to the supplied PDF', say: /\bpdf\b/i },
      { value: 'page', statement: 'Lay the menu out on the page', say: /\b(?:laid out|typed out|page|likha)\b/i },
    ],
    effect: 'A PDF link is quick. A laid-out menu means typing and styling every item.',
    options: [
      { value: 'pdf', statement: 'Link to the supplied PDF', re: /\bpdf\b/i },
      { value: 'page', statement: 'Lay the menu out on the page', re: /\b(?:laid out|on the page|typed out|as text)\b/i },
    ],
  },
  {
    key: 'content', label: 'Who supplies the text and photos, and when', priority: 32,
    question: 'Who will send the text and photos, and when could I have them?',
    hi: 'Text aur photos kaun bhejega, aur kab tak mil jayenge?',
    short: 'Text and photos',
    effect: 'Writing or shooting content is extra work, and late content moves the date.',
    options: [
      { value: 'freelancer', statement: 'You write the content', re: /\b(?:you|u) (?:can |will |should |please )?(?:write|provide|arrange) (?:the |all )?(?:text|content|copy|photos?)\b/i },
    ],
  },
  {
    key: 'design', label: 'A design reference', priority: 41,
    question: 'Could you send me one site you like and tell me what you’d borrow from it?',
    hi: 'Ek aisi site bhej sakte ho jo aapko pasand hai, aur usmein kya achha laga?',
    short: 'Design reference',
    effect: 'Gives a starting point you can design against, and fewer rounds of changes.',
    options: [
      { value: 'reference', statement: 'Follow the reference the client gave', re: /\b(?:similar to|just like|inspired by|same as|look like|looks like|website like|site like)\s+\S+|\b\S+ (?:jaisa|jaisi)\b(?! (?:slot|booking|system|option|feature))|\b\S+ jaise (?:website|site|design|chahiye|banao)\b|\bhttps?:\/\/\S+/i },
    ],
  },
  {
    key: 'budget', label: 'Budget', priority: 51,
    question: 'Do you have a budget in mind?',
    hi: 'Kya aapke mind mein koi budget hai?',
    effect: 'Tells you whether to offer a smaller first version.',
    options: [],
  },
  {
    key: 'hosting', label: 'Domain and hosting', priority: 52,
    question: 'Do you already have a domain and hosting?',
    hi: 'Kya aapke paas domain aur hosting pehle se hai?',
    short: 'Domain and hosting',
    effect: 'Setting them up is extra work and has a yearly cost someone must pay.',
    options: [
      { value: 'has', statement: 'The client already has a domain or hosting', re: /\b(?:(?<!\b(?:don't|dont|do not|not) )have|has|got|bought|own|purchased) (?:a |the |our |my )?(?:domain|hosting)\b|\b(?:domain|hosting) (?:already |pehle se )?(?:hai|le liya|liya hua)\b/i },
      { value: 'needs', statement: 'Set up the domain and hosting', re: /\b(?:need|want|buy|arrange|set ?up|include) (?:a |the |our |my )?(?:domain|hosting)\b|\b(?:domain|hosting) (?:bhi )?(?:chahiye|lena|le lo|karo)\b/i },
    ],
  },
  {
    key: 'done', label: 'When the job counts as finished', priority: 53,
    question: 'Who approves the final version, and how many rounds of changes should I include?',
    hi: 'Final version kaun approve karega, aur kitne rounds of changes chahiye?',
    short: 'Approval and changes',
    effect: 'Puts a limit on unpaid changes after delivery.',
    options: [
      { value: 'rounds', statement: 'The number of change rounds is stated', re: /\b(?:one|two|three|\d+) (?:rounds?|revisions?)(?: of (?:changes|edits|revisions?))?\b/i },
      { value: 'approver', statement: 'The person who approves it is named', re: /\b(?!main\b|zz\b|i\b|to\b|can\b|we\b|and\b|aur\b|panel\b)[\w']+ (?:will |has to |should )?(?:approves?|give (?:the )?(?:final )?approval)\b|\bapprove [\w']+ (?:karenge|karega|karegi)\b/i },
    ],
  },
];

export type Vague = { key: string; label: string; re: RegExp; question: string; hi: string; effect: string; priority: number };

export const VAGUE: Vague[] = [
  {
    key: 'vague-style', label: 'Visual style', priority: 40,
    re: /\b(?:modern|clean|sleek|stylish|trendy|professional|premium|elegant|classy|attractive|beautiful|nice(?:ly)?|cool|catchy|eye-?catching|aesthetic|good[- ]looking|creative|unique|fancy|badhiya|badiya|(?:accha|acha|achha)(?!\s*,)(?! (?:soch|suno|theek|ok|bhai|to|toh)\b)|mast|sundar|ekdum)\b/i,
    question: 'Could you send me one site you like and tell me what you’d borrow from it?',
    hi: 'Ek aisi site bhej sakte ho jo aapko pasand hai, aur usmein kya achha laga?',
    effect: 'Turns a word like “modern” into something you can design against.',
  },
  {
    key: 'vague-size', label: 'Size of the job', priority: 15,
    re: /\b(?:simple|basic|small(?= (?:web ?site|site|page|project|job|budget|one|thing)\b|\W*$)|normal|standard|minimal|nothing fancy|user[- ]friendly|full[- ]fledged|complete|proper|everything|and so on|etc|the usual|usual stuff|some features|chhota|chota|sada)\b/i,
    question: 'What must the first version include, and what can wait?',
    hi: 'Pehle version mein kya zaroori hai, aur kya baad mein ho sakta hai?',
    effect: '“Simple” means different things to different people. A list fixes the price.',
  },
  {
    key: 'vague-time', label: 'Timing', priority: 20,
    re: /(?<!\bnot )(?<!\bno )\b(?:asap|as soon as possible|quick(?:ly)?|soon|urgent(?:ly)?|immediately|right away|jaldi|turant|fatafat|urgent hai)\b(?! nahi)/i,
    question: 'What date do you need it live, and what is that date tied to?',
    hi: 'Site kis date tak live chahiye, aur us date par kya hai?',
    effect: 'A real date tells you whether you need rush pricing.',
  },
  {
    key: 'vague-cost', label: 'Cost', priority: 50,
    re: /\b(?:cheap|affordable|reasonable|low budget|small budget|tight budget|best price|sasta|kam budget|budget friendly)\b/i,
    question: 'What budget should I plan around?',
    hi: 'Main kitna budget maan kar chalun?',
    effect: 'Tells you whether to offer a smaller first version.',
  },
];
