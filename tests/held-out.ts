import type { Labelled } from './requests';

/** 15 more requests, written after the rules were tuned on the first 25 and scored before any further change.
 * First run: 36 of 39 checklist entries supported, 36 of 36 requested items found, 11 of 13 traps kept out, 55 of 55 quotes exact.
 * Round 3 added registration forms, so request 8 now lists one.
 * The causes were then fixed, so later runs of this set are regression checks and not a fair score.
 */
export const HELD_OUT: Labelled[] = [
  { text: 'Hello, we are a small pet shop in Nerul. We would like a website with our services list, a map and customer reviews.', scope: ['site', 'services', 'map', 'testimonials'], notScope: [] },
  { text: 'Create a two page site for my yoga studio. People should be able to book a class. Newsletter not required.', scope: ['site', 'booking'], notScope: ['newsletter'] },
  { text: "I'd love a gallery on the site. A blog might be useful down the line.", scope: ['gallery'], notScope: ['blog'] },
  { text: 'Website for our housing society, with login for residents and an admin panel. Budget 25k max.', scope: ['site', 'login', 'admin'], notScope: [] },
  { text: 'Do you also do logos? Right now I only need a landing page.', scope: ['site'], notScope: ['logo'] },
  { text: 'Need website for catering business: menu, gallery, WhatsApp button. Leave out online payment.', scope: ['site', 'menu', 'gallery', 'whatsapp'], notScope: ['checkout'] },
  { text: 'My cousin says I should have a chatbot but I doubt it. Just make a clean site with an FAQ.', scope: ['site', 'faq'], notScope: ['chatbot'] },
  { text: 'Event website for our college fest on 20 Feb. Registration form, video on top, Instagram feed.', scope: ['site', 'registration', 'video', 'social'], notScope: [] },
  { text: 'We sell pickles. Want an online shop, UPI payment, and SEO. Hindi and English both.', scope: ['shop', 'checkout', 'seo', 'languages'], notScope: [] },
  { text: 'Please do not include testimonials or a blog. Contact form and map are enough.', scope: ['contact-form', 'map'], notScope: ['testimonials', 'blog'] },
  { text: 'Ek website banao dukaan ke liye. Map aur WhatsApp button daalo. Login nahi chahiye.', scope: ['site', 'map', 'whatsapp'], notScope: ['login'] },
  { text: 'How much for a website? If it is under 10k I also want a gallery.', scope: [], notScope: ['site', 'gallery'] },
  { text: 'Website needed for my physiotherapy clinic. Appointment booking is the main thing. Later on maybe live chat.', scope: ['site', 'booking'], notScope: ['chatbot'] },
  { text: "The site should have an about us page and a contact form. We had a gallery earlier, don't bring it back.", scope: ['about', 'contact-form'], notScope: ['gallery'] },
  { text: 'One page site for a wedding. Photo gallery, Google map, and no videos since they slow things down.', scope: ['site', 'gallery', 'map'], notScope: ['video'] },
];
