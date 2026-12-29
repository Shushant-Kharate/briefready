/**
 * Turns mixed Hindi and English into one spelling the rules can read.
 * Devanagari words become their usual Roman spelling ("नहीं" -> "nahi") and common
 * chat spellings are merged ("nhi" -> "nahi"). Every character remembers where it
 * came from, so quotes always show what the client really typed.
 */

const table = (rows: string) =>
  new Map(
    rows.trim().split('\n').flatMap((row) => {
      const [to, from] = row.split('=').map((s) => s.trim());
      return from.split(/\s+/).map((word) => [fold(word), to] as const);
    }),
  );

/** Drops the dots and joiners people type inconsistently, so "ज़रूरी" and "जरूरी" match. */
function fold(word: string): string {
  return word.normalize('NFD').replace(/[\u093C\u200C\u200D]/g, '').replace(/\u0901/g, '\u0902').normalize('NFC').toLowerCase();
}

const DEVANAGARI = table(`
tay = तय
dijiye = दीजिए दीजिये
maang = माँग मांग
rahe = रहे
rahi = रही
raha = रहा
ne = ने
jao = जाओ जाइए
baar = बार
kisi = किसी
kiya = किया
rupees = रुपए
ho = हों
bola = बोला कहा
bataunga = बताएँगे
hoon = हूँ हूं
namaste = नमस्ते नमस्कार
pranam = प्रणाम
hota = होता
hoti = होती
karke = करके
shuru = शुरू
wo = वो वह
dikhe = दिखे दिखें दिखेगा दिखेंगे
likhna = लिखना लिखनी लिखने लिखवाना
likh = लिख
badalna = बदलना बदलनी बदलने बदलवाना
bechna = बेचना बेचने
jodna = जोड़नी
jaye = जाए जाये जाएं जाएँ
aaye = आए आये आएं
bhare = भरें भरे भरना भरनी
dabaye = दबाए दबाएं
lena = लेना लेनी
dena = देना देनी
usse = उससे
jisme = जिसमें जिसमे
saath = साथ
socha = सोचा
soch = सोच सोचकर
bataunga = बताऊँगा बताऊंगा बताऊंगी बताएंगे
andar = अंदर
aakhir = आखिर आख़िर अंत
rupees = रु
gyarah = ग्यारह
barah = बारह
pandrah = पंद्रह पन्द्रह
bees = बीस
pachees = पच्चीस
tees = तीस
chalis = चालीस
pachas = पचास
navratri = नवरात्रि नवरात्र
rakhi = राखी रक्षाबंधन
dussehra = दशहरा
eid = ईद
website = वेबसाइट वेबसाईट वैबसाइट
site = साइट साईट
page = पेज पन्ना पन्ने पेजेस पृष्ठ
chahiye = चाहिए चाहिये चाहिएं चाहिऐ चाहता चाहती चाहते
nahi = नहीं नही नहि ना न
mat = मत
abhi = अभी
baad = बाद
mein = में मे
shayad = शायद
gallery = गैलरी गेलरी गैलेरी
photo = फोटो तस्वीरें तस्वीर
blog = ब्लॉग ब्लोग ब्लाग
menu = मेन्यू मेनू मैन्यू मीनू
online = ऑनलाइन आनलाइन ऑनलाईन
order = ऑर्डर आर्डर
ordering = ऑर्डरिंग
booking = बुकिंग
appointment = अपॉइंटमेंट अपॉइन्टमेंट अप्वाइंटमेंट
payment = पेमेंट पेमेन्ट भुगतान
upi = यूपीआई
login = लॉगिन लॉगइन लोगिन
whatsapp = व्हाट्सएप व्हाट्सऐप वॉट्सऐप व्हाट्सप्प वाट्सएप व्हाट्सअप वॉट्सएप
button = बटन
form = फॉर्म फार्म
contact = संपर्क कॉन्टैक्ट कांटेक्ट कॉन्टेक्ट
map = मैप नक्शा
google = गूगल
instagram = इंस्टाग्राम
facebook = फेसबुक
logo = लोगो
video = वीडियो विडियो
reviews = रिव्यू रिव्यूज समीक्षा समीक्षाएं
services = सर्विस सर्विसेज सेवाएं सेवाओं
chatbot = चैटबॉट
admin = एडमिन
panel = पैनल
newsletter = न्यूजलेटर
seo = एसईओ
checkout = चेकआउट
hindi = हिंदी हिन्दी
english = अंग्रेजी इंग्लिश
marathi = मराठी
aur = और तथा एवं
ya = या
bhi = भी
lekin = लेकिन मगर परंतु
par = पर
agar = अगर यदि
toh = तो
ka = का
ki = की कि
ke = के
ko = को
se = से
hai = है
hain = हैं
ho = हो
hona = होना होनी होने
sake = सके सकें सकूँ सकूं
sakte = सकते सकता सकती
liye = लिए लिये
ek = एक
doo = दो
three = तीन
four = चार
five = पांच
six = छह छः
seven = सात
eight = आठ
ten = दस
banao = बनाओ बनाना बनानी बनवाना बनवानी बनाएं बनाइए
bana = बना
daalo = डालो डालना डालनी डालें डालिए जोड़ो जोड़ना
daal = डाल जोड़
lagao = लगाओ लगाना लगानी
laga = लगा
rakho = रखो रखना रखनी
hatao = हटाओ हटाना
hata = हटा
dikhao = दिखाओ दिखाना दिखानी दिखाने दिखाएं
karo = करो कीजिए करें
karna = करना करनी
kar = कर
rehne = रहने
bhool = भूल भूलना
jana = जाना
kya = क्या
kyun = क्यों क्यूं
kab = कब
kitna = कितना कितने
jaldi = जल्दी
turant = तुरंत
sundar = सुंदर सुन्दर
accha = अच्छा अच्छी अच्छे
badhiya = बढ़िया
modern = आधुनिक मॉडर्न
simple = साधारण सिंपल सिम्पल सरल
chhota = छोटा छोटी
sasta = सस्ता सस्ती
budget = बजट
hazaar = हजार
lakh = लाख
rupees = रुपये रुपए रूपये रुपया रुपयों
tareekh = तारीख
tak = तक
hafte = हफ्ते हफ्ता सप्ताह
mahine = महीने महीना
agle = अगले अगला
iss = इस
din = दिन
kal = कल
parso = परसों
pehle = पहले
pehla = पहला पहली
doosra = दूसरा दूसरी
monday = सोमवार
tuesday = मंगलवार
wednesday = बुधवार
thursday = गुरुवार गुरूवार
friday = शुक्रवार
saturday = शनिवार
sunday = रविवार इतवार
january = जनवरी
february = फरवरी
march = मार्च
april = अप्रैल
may = मई
june = जून
july = जुलाई
august = अगस्त
september = सितंबर सितम्बर
october = अक्टूबर
november = नवंबर नवम्बर
december = दिसंबर दिसम्बर
diwali = दिवाली दीवाली
holi = होली
live = लाइव
launch = लॉन्च
pakka = पक्का पक्की
zaroori = जरूरी
zaroor = जरूर
zaroorat = जरूरत
domain = डोमेन
hosting = होस्टिंग
haan = हां हा जी
theek = ठीक
sirf = सिर्फ केवल
bas = बस
bina = बिना
pdf = पीडीएफ
cash = कैश नकद
delivery = डिलीवरी
customer = ग्राहक कस्टमर ग्राहकों
text = टेक्स्ट
email = ईमेल
team = टीम
sochenge = सोचेंगे
dekhenge = देखेंगे
dekhte = देखते
pata = पता
main = मैं
hum = हम
mujhe = मुझे हमें हमे हमको मुझको
naya = नया नई
purani = पुरानी पुराना
bhejenge = भेजेंगे भेजूंगा भेजूंगी
bhej = भेज
denge = देंगे दूंगा दूंगी
dono = दोनों
register = रजिस्टर रजिस्ट्रेशन
`);

const ROMAN = table(`
chahiye = chaiye chahie chahiyeh chaheye chahye chaiyeh chayiye chahiyen chaahiye chahiy chaiyee chahiyee chiye chaie chahta chahti chahte chahyie
nahi = nhi nahin nahee nhin nahii nahiin naheen nai nahe
shayad = shaayad shyad shayd sayad
likhna = likhni likhne likhwana likhwani likhana
dikhe = dikhen dikhein dikhey dikhna dikhega dikhenge dikhni
badalna = badalni badalne badalwana badalwani badlna badlni
jodna = jodni jodne jodhna
poochna = puchna poochhna puchhna poochni
bechna = bechni bechne
rupees = rupaye rupay rupya rupaiya rupe rupiya
chhod = chod chhor
jaye = jaaye jae jaaen jayein
aaye = aye aayein aae
sake = sakein saken sakey
navratri = navaratri navratra
rakhi = raakhi
abhi = abi abhee
baad mein = baadme baadmein badme badmein
jaldi = jldi jaldee jaldii
hazaar = hazar hajar hajaar hzar hazzar
lakh = lac lakhs lacs
tareekh = tarikh tareek tarik taarikh tarek
hafte = hafta haftey
mahine = mahina maheene
website = websit webiste wesbite wbsite websitee vebsite websight
gallery = gallary galary gallry galery gelary gallerie
whatsapp = watsapp whatsap wattsapp watsap whtsapp whatsaap whatsup whatapp
payment = pement paymnt paiment
booking = buking
daalo = dalo daalna dalna daalni dalni daaldo daldo daaliye daldena
banao = banana banani banaana banwana banwani banvana banwao banado banadena banaiye banavni
lagao = lagana lagani lagado lagaana
rakho = rakhna rakhni rakhdo
hatao = hatana hatado hataana
dikhao = dikhana dikhani dikhaana
kyun = kyu kyo kyon
bhool = bhul bhulna bhoolna
zaroori = zaruri jaruri jaroori zarori
zaroorat = zarurat jarurat jaroorat zarorat
zaroor = zarur jarur jaroor
rehne = rahne rhne
sirf = srf sirff
aur = aor
haan = haa haaan hanji haanji
theek = thik teek thk
bhejenge = bhejunga bhejungi bhejoonga bhejoongi bhejega
denge = dunga dungi doonga doongi
dekhte = dekhtey
dikhenge = dikhege
dekhenge = dekhege dekhnge
sochenge = sochege
monday = somvaar somwar somvar
tuesday = mangalvaar mangalwar mangalvar
wednesday = budhvaar budhwar budhvar
thursday = guruvaar guruwar guruvar
friday = shukravaar shukrawar shukravar
saturday = shanivaar shaniwar shanivar
sunday = ravivaar raviwar ravivar
diwali = deepavali deewali divali
pehle = pahle pehele phle
pehla = pahla pehli pahli
doosra = dusra dusri doosri
accha = acha achha achcha acchi achi achhi
badhiya = badiya badhiyaa
sundar = sunder
mujhe = muje mujhko humein hume hamein hame
`);

const DIGIT = /[०-९]/g;
const WORD = /[\p{L}\p{M}\p{N}\u200C\u200D]+/gu;

export type Reading = {
  /** What the rules read. */
  text: string;
  /** The place in the original text that a piece of the reading came from. */
  source: (start: number, end: number) => [number, number];
};

/** Hindi words the table does not know. They match no rule. */
const UNKNOWN = 'zz';

export function read(original: string): Reading {
  let text = '';
  const starts: number[] = [];
  const ends: number[] = [];
  const copy = (from: number, to: number) => {
    for (let i = from; i < to; i += 1) {
      const ch = original[i];
      text += ch === '\u2019' || ch === '\u2018' ? "'" : ch === '।' ? '.' : ch;
      starts.push(i);
      ends.push(i + 1);
    }
  };
  const put = (word: string, from: number, to: number) => {
    for (const ch of word) {
      text += ch;
      starts.push(from);
      ends.push(to);
    }
  };
  let last = 0;
  for (const m of original.matchAll(WORD)) {
    const from = m.index;
    const to = from + m[0].length;
    copy(last, from);
    last = to;
    if (/^[०-९]+$/.test(m[0])) {
      for (let i = from; i < to; i += 1) put(original[i].replace(DIGIT, (d) => String(d.charCodeAt(0) - 0x966)), i, i + 1);
    } else if (/\p{Script=Devanagari}/u.test(m[0])) {
      put(DEVANAGARI.get(fold(m[0])) ?? UNKNOWN, from, to);
    } else {
      const known = ROMAN.get(m[0].toLowerCase());
      if (known) put(known, from, to);
      else copy(from, to);
    }
  }
  copy(last, original.length);
  return {
    text,
    source: (start, end) => (end > start ? [starts[start] ?? original.length, ends[end - 1] ?? original.length] : [starts[start] ?? original.length, starts[start] ?? original.length]),
  };
}

/** True when the text uses Devanagari or common Hindi words. Used to suggest a Hinglish reply. */
export function hasHindi(text: string): boolean {
  return /\p{Script=Devanagari}/u.test(text) || /\b(?:chahiye|nahi|hai|abhi|banao|daalo|mujhe|aur|bhi|ke liye|haan)\b/i.test(read(text).text);
}
