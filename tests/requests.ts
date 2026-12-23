/**
 * 25 short website requests with the answers a careful reader would give.
 * Written and labelled before the engine was run on them. `scope` is every work item the client
 * clearly asked for. First run: 51 of 54 checklist entries supported, 51 of 54 requested items found,
 * 25 of 25 traps kept out. One label changed afterwards: "online store" (7) now also counts as a shop.
 * `notScope` is work that is mentioned but must never reach the checklist.
 */
export type Labelled = { text: string; scope: string[]; notScope: string[] };

export const REQUESTS: Labelled[] = [
  { text: 'Build a modern website quickly.', scope: ['site'], notScope: [] },
  { text: 'Hi, I run a bakery in Thane. Need a 3 page website with a photo gallery and contact form. Budget 12k.', scope: ['site', 'gallery', 'contact-form'], notScope: [] },
  { text: 'Need a landing page for our coaching class. Should have an enquiry form and a map. No blog.', scope: ['site', 'contact-form', 'map'], notScope: ['blog'] },
  { text: 'We want a site for our salon. Can people book an appointment on it? Also add our Instagram link.', scope: ['site', 'social'], notScope: ['booking'] },
  { text: 'Portfolio site for a photographer. Gallery is a must, blog is optional.', scope: ['site', 'gallery'], notScope: ['blog'] },
  { text: "Hey! Looking for someone to make a website for my gym. Nothing fancy. Pricing page, testimonials, WhatsApp button. We'll think about online payments later.", scope: ['site', 'pricing', 'testimonials', 'whatsapp'], notScope: ['checkout'] },
  { text: 'Please create an online store for my handmade candles with checkout. Login is not needed.', scope: ['site', 'shop', 'checkout'], notScope: ['login'] },
  { text: 'I need a website for my clinic asap. Our competitor has online booking, not sure if we should too.', scope: ['site'], notScope: ['booking'] },
  { text: 'Website for NGO. Pages: about us, gallery, contact form. If we get funding we will add a donation checkout.', scope: ['site', 'about', 'gallery', 'contact-form'], notScope: ['checkout'] },
  { text: 'Can you build me a simple website for my restaurant? It must show the menu and take table bookings.', scope: ['menu', 'booking'], notScope: ['site'] },
  { text: "Our old website had a blog but nobody read it. New website should be one page with FAQ and a contact form.", scope: ['site', 'faq', 'contact-form'], notScope: ['blog'] },
  { text: 'Need a 5 page site for a law firm, professional look, launch by 15 January. No chatbot please.', scope: ['site'], notScope: ['chatbot'] },
  { text: 'I want a website where customers can order online. Payment can wait, maybe phase 2 for razorpay.', scope: ['site', 'ordering'], notScope: ['checkout'] },
  { text: 'We need a website in Hindi and English for our tuition centre. Add a video on the first page.', scope: ['site', 'languages', 'video'], notScope: [] },
  { text: 'Website banani hai cafe ke liye. Menu chahiye, online ordering abhi nahi. Jaldi chahiye.', scope: ['site', 'menu'], notScope: ['ordering'] },
  { text: 'Shaadi photography ke liye ek badhiya website chahiye. Gallery chahiye, blog shayad baad mein.', scope: ['site', 'gallery'], notScope: ['blog'] },
  { text: 'Small website for my tailoring shop. Google map and WhatsApp link. Skip the gallery for now, photos are not ready.', scope: ['site', 'map', 'whatsapp'], notScope: ['gallery'] },
  { text: 'We are thinking about a newsletter. For now just a landing page with a contact form.', scope: ['site', 'contact-form'], notScope: ['newsletter'] },
  { text: "Need admin panel so we can update menu ourselves. Don't want user login for customers.", scope: ['admin'], notScope: ['login'] },
  { text: 'Website for a dentist. Either online booking or a contact form, whichever is cheaper.', scope: ['site'], notScope: ['booking', 'contact-form'] },
  { text: 'Make a website like https://example.com for my travel agency. Reviews section needed. Live chat would be nice.', scope: ['site', 'testimonials'], notScope: ['chatbot'] },
  { text: "We already have a logo and a domain. Need a one page site, SEO, and links to our Facebook page. Budget is around Rs. 8,000.", scope: ['site', 'seo', 'social'], notScope: ['logo'] },
  { text: 'Hi, want to redo our site. Remove the blog. Add a booking calendar. Rest stays the same.', scope: ['booking'], notScope: ['blog'] },
  { text: 'Need a site with gallery, contact form, and maybe a chatbot. Also a logo.', scope: ['site', 'gallery', 'contact-form', 'logo'], notScope: ['chatbot'] },
  { text: 'What would it cost to get a website with ecommerce and login?', scope: [], notScope: ['site', 'shop', 'login'] },
];
