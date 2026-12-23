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
  '(?<!\\b(?:on|to|from|in|of|visit|see|redo|redesign|revamp|update|improve|fix|change) (?:the|my|our|your|this|that) )(?<!\\b(?:old|current|existing|previous|their|your|other|competitor|competitors|competitor\'s) )';

export const SITE_RE = new RegExp(`${NOT_THE_JOB}\\b(?:web ?site|web ?page|site|web app|portfolio|online store|e-?commerce store)\\b`, 'i');

export const PAGE_COUNT_RE =
  /\b(one|single|1|two|2|three|3|four|4|five|5|six|6|seven|7|eight|8|nine|9|ten|10)[- ]?(?:page|pager)s?\b(?:[- ](?:web ?site|site))?|\blanding page\b(?:[- ]site)?/i;

export const FEATURES: Feature[] = [
  { key: 'menu', statement: 'Show the menu', noun: 'your menu', re: /\b(?:food |drinks? )?menu\b(?! ?bar)/i, effect: 'Adds the menu to the job.' },
  { key: 'whatsapp', statement: 'Add a link to WhatsApp', noun: 'a WhatsApp button', re: /\bwhats ?app(?: (?:button|link|chat|icon))?\b(?! (?:me|you|us|it|them|number is))/i, effect: 'A button that opens a chat. Small job.' },
  { key: 'contact-form', statement: 'Add a contact form', noun: 'a contact form', re: /\b(?:contact|enquiry|inquiry|feedback|lead) form\b/i, effect: 'Adds a form, spam protection and somewhere for messages to go.' },
  { key: 'gallery', statement: 'Add a photo gallery', noun: 'a photo gallery', re: /\b(?:photo |image |picture )?gallery\b/i, effect: 'Adds a gallery and the work of preparing photos.' },
  { key: 'ordering', statement: 'Take orders on the site', noun: 'online ordering', re: /\b(?:online |food )?ordering(?: online| system)?\b|\bonline orders?\b|\border online\b|\b(?:place|take|accept) (?:an |online )?orders?\b/i, effect: 'Adds a basket, order handling and a way for the business to receive orders. Needs a new estimate.' },
  { key: 'checkout', statement: 'Add checkout and online payment', noun: 'online payment', re: /\bcheck-?out\b|\b(?:online |upi )payments?\b|\bpay online\b|\bpayment gateway\b|\brazorpay\b|\bstripe\b|\bshopping cart\b/i, effect: 'Adds a payment provider, refunds and testing with real payments.' },
  { key: 'shop', statement: 'Sell products on the site', noun: 'an online shop', re: /\b(?:online (?:shop|store)|e-?commerce|sell (?:our |my )?products online|product catalog(?:ue)?)\b/i, effect: 'Adds product pages, stock and an order process.' },
  { key: 'booking', statement: 'Take bookings on the site', noun: 'online booking', re: /\b(?:online |table |appointment )?(?:bookings?|reservations?)(?: (?:system|form|page|calendar))?\b|\bbook (?:a |an )?(?:table|appointment|slot|class)\b/i, effect: 'Adds a calendar, confirmations and a way to manage slots.' },
  { key: 'blog', statement: 'Add a blog', noun: 'a blog', re: /\bblogs?\b|\bnews section\b/i, effect: 'Adds a way to write and publish posts.' },
  { key: 'login', statement: 'Add user login', noun: 'user login', re: /\blog-?ins?\b|\bsign-?ups?\b|\buser accounts?\b/i, effect: 'Adds accounts, password resets and stored personal data.' },
  { key: 'admin', statement: 'Add an admin panel', noun: 'an admin panel', re: /\badmin (?:panel|page|dashboard|area)\b|\bdashboard\b|\bcms\b|\b(?:edit|update) (?:it |the (?:site|content|menu) )?(?:my|our)sel(?:f|ves)\b/i, effect: 'Adds a private area for changing content.' },
  { key: 'map', statement: 'Show the location on a map', noun: 'a map', re: /\b(?:google )?maps?\b(?! ?out)/i, effect: 'A map embed. Small job.' },
  { key: 'social', statement: 'Link to social media', noun: 'social media links', re: /\b(?:instagram|facebook|linkedin|social media)(?: (?:links?|feed|page|icons?))?\b/i, effect: 'Links are quick. A live feed needs extra setup.' },
  { key: 'testimonials', statement: 'Show customer reviews', noun: 'customer reviews', re: /\btestimonials?\b|\b(?:customer |google )?reviews?\b/i, effect: 'Adds a reviews section and collecting the reviews.' },
  { key: 'about', statement: 'Add an About section', noun: 'an About section', re: /\babout(?: us)? (?:page|section)\b|\babout us\b/i, effect: 'Adds a section and its text.' },
  { key: 'services', statement: 'List the services', noun: 'a services section', re: /\bservices? (?:page|section|list)\b|\b(?:list|show) (?:of )?(?:our |my )?services\b/i, effect: 'Adds a section and its text.' },
  { key: 'pricing', statement: 'Show prices or packages', noun: 'a price list', re: /\bpric(?:e list|ing (?:page|section|table))\b|\bpackages (?:page|section)\b/i, effect: 'Adds a section that has to be kept up to date.' },
  { key: 'faq', statement: 'Add an FAQ section', noun: 'an FAQ section', re: /\bfaqs?\b/i, effect: 'Adds a section and its text.' },
  { key: 'video', statement: 'Show a video', noun: 'a video', re: /\b(?:youtube |intro |promo )?videos?\b/i, effect: 'Embedding is quick. Making or editing a video is separate work.' },
  { key: 'chatbot', statement: 'Add a chatbot', noun: 'a chatbot', re: /\bchat ?bots?\b|\blive chat\b/i, effect: 'Adds a chat service, its answers and running costs.' },
  { key: 'newsletter', statement: 'Add a newsletter sign-up', noun: 'a newsletter sign-up', re: /\bnewsletters?(?: sign-?up)?\b/i, effect: 'Adds an email service and consent wording.' },
  { key: 'languages', statement: 'Offer the site in more than one language', noun: 'a second language', re: /\b(?:multi-?lingual|bilingual|two languages|both languages|(?:hindi|marathi|english) (?:and|&) (?:hindi|marathi|english)|(?:hindi|marathi) version)\b/i, effect: 'Every page has to be translated and checked.' },
  { key: 'seo', statement: 'Set up the site for search engines', noun: 'search engine setup', re: /\bseo\b|\b(?:rank|show up|come up) (?:on|in) google\b/i, effect: 'Basic setup is quick. Ranking is ongoing work.' },
  { key: 'logo', statement: 'Design a logo', noun: 'a logo', re: /\b(?:new |design (?:a |our |my )?)logo\b|\blogo design\b/i, effect: 'A separate design job with its own rounds of changes.' },
];

export type Decision = {
  key: string;
  label: string;
  question: string;
  effect: string;
  priority: number;
  /** Only ask once one of these points is in the confirmed scope. Empty means every website job. */
  needs?: string[];
  options: { value: string; statement: string; re: RegExp }[];
};

export const DECISIONS: Decision[] = [
  {
    key: 'ordering-method', label: 'How orders reach the business', priority: 11, needs: ['ordering'],
    question: 'Should the site send an order to WhatsApp, or do you need checkout on the site?',
    effect: 'A WhatsApp order is a short form. Checkout adds a basket, payments and refunds.',
    options: [
      { value: 'whatsapp', statement: 'Orders go to WhatsApp', re: /\border(?:s|ing)?\b[^.?!]{0,30}\b(?:on|to|via|through|by) whats ?app\b/i },
      { value: 'checkout', statement: 'Orders use checkout on the site', re: /\bcheck-?out on the site\b/i },
    ],
  },
  {
    key: 'payment', label: 'How customers pay', priority: 12, needs: ['ordering', 'checkout', 'shop'],
    question: 'How should customers pay: online, or when they receive the order?',
    effect: 'Online payment needs a provider account and testing. Paying on delivery needs neither.',
    options: [
      { value: 'cash', statement: 'Customers pay on delivery or pickup', re: /\b(?:cash on delivery|cod|pay (?:on|at) (?:delivery|pickup|the counter))\b/i },
      { value: 'online', statement: 'Customers pay online', re: /\b(?:razorpay|stripe|upi|payment gateway|pay online|online payments?)\b/i },
    ],
  },
  {
    key: 'pages', label: 'Which pages the site needs', priority: 13,
    question: 'Which pages do you need, or is one page enough for the first version?',
    effect: 'Each extra page adds design, content and testing.',
    options: [],
  },
  {
    key: 'features', label: 'What visitors should be able to do', priority: 14,
    question: 'What should a visitor be able to do on the site: read about you, contact you, book or buy?',
    effect: 'This decides most of the price. Reading is quick; booking and buying are not.',
    options: [],
  },
  {
    key: 'form-destination', label: 'Where form messages go', priority: 16, needs: ['contact-form'],
    question: 'Where should messages from the form go: email, WhatsApp or a sheet?',
    effect: 'Email is quick. Other places need a connection to set up and test.',
    options: [
      { value: 'email', statement: 'Form messages go to email', re: /\b(?:to|on|via|by) (?:my |our )?e-?mail\b/i },
      { value: 'sheet', statement: 'Form messages go to a sheet', re: /\b(?:google )?sheets?\b/i },
    ],
  },
  {
    key: 'booking-method', label: 'How bookings are confirmed', priority: 17, needs: ['booking'],
    question: 'Should bookings confirm automatically, or will you confirm each one yourself?',
    effect: 'Automatic booking needs a live calendar. Manual confirmation only needs a form.',
    options: [
      { value: 'manual', statement: 'You confirm each booking yourself', re: /\bconfirm (?:it |them |each (?:one )?)?(?:manually|ourselves|myself)\b/i },
      { value: 'auto', statement: 'Bookings confirm automatically', re: /\bconfirm(?:ed)? automatically\b|\bautomatic confirmation\b/i },
    ],
  },
  {
    key: 'deadline', label: 'When it has to be live', priority: 21,
    question: 'Is there a date the site has to be live by?',
    effect: 'A fixed date may need rush pricing or a smaller first version.',
    options: [],
  },
  {
    key: 'menu-format', label: 'Menu on the page or as a PDF link', priority: 31, needs: ['menu'],
    question: 'Would you prefer a PDF link or the menu laid out on the page?',
    effect: 'A PDF link is quick. A laid-out menu means typing and styling every item.',
    options: [
      { value: 'pdf', statement: 'Link to the supplied PDF', re: /\bpdf\b/i },
      { value: 'page', statement: 'Lay the menu out on the page', re: /\b(?:laid out|on the page|typed out|as text)\b/i },
    ],
  },
  {
    key: 'content', label: 'Who supplies the text and photos, and when', priority: 32,
    question: 'Who will send the text and photos, and when could I have them?',
    effect: 'Writing or shooting content is extra work, and late content moves the date.',
    options: [
      { value: 'freelancer', statement: 'You write the content', re: /\b(?:you|u) (?:can |will |should |please )?(?:write|provide|arrange) (?:the |all )?(?:text|content|copy|photos?)\b/i },
    ],
  },
  {
    key: 'design', label: 'A design reference', priority: 41,
    question: 'Could you send me one site you like and tell me what you’d borrow from it?',
    effect: 'Gives a starting point you can design against, and fewer rounds of changes.',
    options: [
      { value: 'reference', statement: 'Follow the reference the client gave', re: /\b(?:similar to|just like|inspired by|same as|look like|looks like)\s+\S+|\bhttps?:\/\/\S+/i },
    ],
  },
  {
    key: 'budget', label: 'Budget', priority: 51,
    question: 'Do you have a budget in mind?',
    effect: 'Tells you whether to offer a smaller first version.',
    options: [],
  },
  {
    key: 'hosting', label: 'Domain and hosting', priority: 52,
    question: 'Do you already have a domain and hosting?',
    effect: 'Setting them up is extra work and has a yearly cost someone must pay.',
    options: [
      { value: 'has', statement: 'The client already has a domain or hosting', re: /\b(?:have|has|got|bought|own) (?:a |the |our |my )?(?:domain|hosting)\b/i },
      { value: 'needs', statement: 'Set up the domain and hosting', re: /\b(?:need|want|buy|arrange|set ?up|include) (?:a |the |our |my )?(?:domain|hosting)\b/i },
    ],
  },
  {
    key: 'done', label: 'When the job counts as finished', priority: 53,
    question: 'Who approves the final version, and how many rounds of changes should I include?',
    effect: 'Puts a limit on unpaid changes after delivery.',
    options: [
      { value: 'rounds', statement: 'The number of change rounds is stated', re: /\b(?:one|two|three|\d+) (?:rounds?|revisions?)(?: of (?:changes|edits|revisions?))?\b/i },
    ],
  },
];

export type Vague = { key: string; label: string; re: RegExp; question: string; effect: string; priority: number };

export const VAGUE: Vague[] = [
  {
    key: 'vague-style', label: 'Visual style', priority: 40,
    re: /\b(?:modern|clean|sleek|stylish|trendy|professional|premium|elegant|classy|attractive|beautiful|nice(?:ly)?|cool|catchy|eye-?catching|aesthetic|good[- ]looking|creative|unique|fancy|badhiya|badiya|accha|acha|achha|mast|sundar|ekdum)\b/i,
    question: 'Could you send me one site you like and tell me what you’d borrow from it?',
    effect: 'Turns a word like “modern” into something you can design against.',
  },
  {
    key: 'vague-size', label: 'Size of the job', priority: 15,
    re: /\b(?:simple|basic|small|normal|standard|minimal|nothing fancy|user[- ]friendly|full[- ]fledged|complete|proper|everything|and so on|etc|the usual|usual stuff|some features|chhota|chota|sada)\b/i,
    question: 'What must the first version include, and what can wait?',
    effect: '“Simple” means different things to different people. A list fixes the price.',
  },
  {
    key: 'vague-time', label: 'Timing', priority: 20,
    re: /\b(?:asap|as soon as possible|quick(?:ly)?|soon|urgent(?:ly)?|immediately|right away|jaldi|turant|fatafat)\b/i,
    question: 'What date do you need it live, and what is that date tied to?',
    effect: 'A real date tells you whether you need rush pricing.',
  },
  {
    key: 'vague-cost', label: 'Cost', priority: 50,
    re: /\b(?:cheap|affordable|reasonable|low budget|small budget|tight budget|best price|sasta|kam budget|budget friendly)\b/i,
    question: 'What budget should I plan around?',
    effect: 'Tells you whether to offer a smaller first version.',
  },
];
