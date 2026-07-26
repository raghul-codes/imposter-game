// ═══════════════════════════════════════════════════════════════════
//  WORD BANK — "The Imposter" game
//
//  HOW TO EDIT:
//  - Add a word: add {w:'WordName', h:'Broad hint'} to any category array
//  - Add a category: add a new key here AND add a matching entry in
//    CAT_LABELS below AND in public/game.js → const CATS = {...}
//
//  HINT RULES (important!):
//  Hints must be BROAD category-level clues, never specific enough
//  for the imposter to deduce the exact word. Good: "Indian dish",
//  "Sports personality". Bad: "South Indian breakfast eaten with sambar"
//  (too specific — basically gives away "Idli"/"Dosa").
// ═══════════════════════════════════════════════════════════════════

const WORDS = {
  food:[
    {w:'Idli',h:'Breakfast dish'},{w:'Dosa',h:'Indian dish'},
    {w:'Sambar',h:'Indian dish'},{w:'Biryani',h:'Rice dish'},
    {w:'Rasam',h:'Indian dish'},{w:'Pongal',h:'Rice dish'},
    {w:'Vada',h:'Fried food'},{w:'Filter Coffee',h:'Hot drink'},
    {w:'Parotta',h:'Indian bread'},{w:'Bajji',h:'Fried snack'},
    {w:'Payasam',h:'Sweet dish'},{w:'Murukku',h:'Snack item'},
    {w:'Uttapam',h:'Indian dish'},{w:'Halwa',h:'Sweet dish'},
    {w:'Appam',h:'Indian bread'},{w:'Puttu',h:'Breakfast dish'},
    {w:'Curd Rice',h:'Rice dish'},{w:'Lemon Rice',h:'Rice dish'},
    {w:'Kesari',h:'Sweet dish'},{w:'Puri',h:'Indian bread'},
    {w:'Chapati',h:'Indian bread'},{w:'Paneer',h:'Dairy product'},
    {w:'Lassi',h:'Cold drink'},{w:'Dhokla',h:'Snack item'},
    {w:'Poha',h:'Breakfast dish'},{w:'Upma',h:'Breakfast dish'},
  ],
  places:[
    {w:'Marina Beach',h:'Tourist destination'},{w:'Ooty',h:'Indian destination'},
    {w:'Kodaikanal',h:'Tourist spot'},{w:'Meenakshi Temple',h:'Religious site'},
    {w:'Mahabalipuram',h:'Historic site'},{w:'Munnar',h:'Indian destination'},
    {w:'Rameshwaram',h:'Religious site'},{w:'Mysore Palace',h:'Historic site'},
    {w:'Kanyakumari',h:'Tourist destination'},{w:'Hampi',h:'Historic site'},
    {w:'Pondicherry',h:'Indian destination'},{w:'Tirupati',h:'Religious site'},
    {w:'Coorg',h:'Tourist spot'},{w:'Madurai',h:'South Indian city'},
    {w:'Thanjavur',h:'South Indian city'},{w:'Yercaud',h:'Tourist destination'},
    {w:'Hogenakkal',h:'Natural site'},{w:'Valparai',h:'Tourist spot'},
    {w:'Rameswaram',h:'Religious site'},{w:'Chidambaram',h:'Religious site'},
  ],
  festivals:[
    {w:'Pongal',h:'Indian festival'},{w:'Diwali',h:'Indian festival'},
    {w:'Navratri',h:'Religious festival'},{w:'Karthigai Deepam',h:'South Indian festival'},
    {w:'Onam',h:'Indian festival'},{w:'Ugadi',h:'Indian festival'},
    {w:'Ganesh Chaturthi',h:'Religious festival'},{w:'Holi',h:'Indian festival'},
    {w:'Christmas',h:'Cultural celebration'},{w:'Eid',h:'Religious festival'},
    {w:'Puthandu',h:'South Indian festival'},{w:'Aadi Perukku',h:'Regional festival'},
    {w:'Shivaratri',h:'Religious festival'},{w:'Baisakhi',h:'Indian festival'},
    {w:'Vishu',h:'South Indian festival'},
  ],
  animals:[
    {w:'Elephant',h:'Animal'},{w:'Peacock',h:'Bird'},
    {w:'Cow',h:'Animal'},{w:'Crow',h:'Bird'},
    {w:'Monkey',h:'Animal'},{w:'Parrot',h:'Bird'},
    {w:'Snake',h:'Reptile'},{w:'Tiger',h:'Wild animal'},
    {w:'Squirrel',h:'Small animal'},{w:'Buffalo',h:'Animal'},
    {w:'Camel',h:'Animal'},{w:'Deer',h:'Wild animal'},
    {w:'Cat',h:'Animal'},{w:'Dog',h:'Animal'},
    {w:'Donkey',h:'Animal'},{w:'Cobra',h:'Reptile'},
    {w:'Kingfisher',h:'Bird'},{w:'Mongoose',h:'Wild animal'},
  ],
  sports:[
    {w:'Cricket',h:'Sport'},{w:'Kabaddi',h:'Traditional sport'},
    {w:'Badminton',h:'Sport'},{w:'Carrom',h:'Indoor game'},
    {w:'Chess',h:'Board game'},{w:'Kite Flying',h:'Outdoor activity'},
    {w:'Volleyball',h:'Team sport'},{w:'Football',h:'Team sport'},
    {w:'Swimming',h:'Sport'},{w:'Cycling',h:'Outdoor activity'},
    {w:'Wrestling',h:'Combat sport'},{w:'Gilli Danda',h:'Traditional game'},
    {w:'Table Tennis',h:'Indoor sport'},{w:'Jallikattu',h:'Traditional event'},
    {w:'Kho Kho',h:'Traditional sport'},
  ],
  daily:[
    {w:'Auto-rickshaw',h:'Vehicle'},{w:'Lungi',h:'Clothing item'},
    {w:'Jasmine',h:'Plant'},{w:'Kolam',h:'Cultural practice'},
    {w:'Coconut',h:'Natural item'},{w:'Banana',h:'Natural item'},
    {w:'Umbrella',h:'Everyday item'},{w:'Cycle',h:'Vehicle'},
    {w:'Temple Bell',h:'Everyday object'},{w:'Broom',h:'Household item'},
    {w:'Gas Stove',h:'Household item'},{w:'Milk Packet',h:'Everyday item'},
    {w:'Newspaper',h:'Everyday item'},{w:'Matchbox',h:'Household item'},
    {w:'Bucket',h:'Household item'},{w:'Ceiling Fan',h:'Household item'},
    {w:'Pressure Cooker',h:'Kitchen item'},{w:'Dhoti',h:'Clothing item'},
  ],
  movies:[
    {w:'Baahubali',h:'Indian film'},{w:'KGF',h:'Indian film'},
    {w:'RRR',h:'Indian film'},{w:'Vikram',h:'Indian film'},
    {w:'Ponniyin Selvan',h:'Indian film'},{w:'Mersal',h:'Indian film'},
    {w:'Master',h:'Indian film'},{w:'Pushpa',h:'Indian film'},
    {w:'Enthiran',h:'Indian film'},{w:'Kaithi',h:'Indian film'},
    {w:'Bigil',h:'Indian film'},{w:'Leo',h:'Indian film'},
    {w:'Jailer',h:'Indian film'},{w:'96',h:'Indian film'},
    {w:'Vikram Vedha',h:'Indian film'},{w:'Pariyerum Perumal',h:'Indian film'},
  ],
  cricket:[
    {w:'MS Dhoni',h:'Sports personality'},{w:'Virat Kohli',h:'Sports personality'},
    {w:'Sachin Tendulkar',h:'Famous athlete'},{w:'Rohit Sharma',h:'Sports personality'},
    {w:'Jasprit Bumrah',h:'Sports personality'},{w:'Ravindra Jadeja',h:'Cricket player'},
    {w:'R Ashwin',h:'Sports personality'},{w:'Suresh Raina',h:'Cricket player'},
    {w:'VVS Laxman',h:'Famous athlete'},{w:'Kapil Dev',h:'Sports legend'},
    {w:'Sourav Ganguly',h:'Cricket legend'},{w:'Yuvraj Singh',h:'Famous athlete'},
    {w:'Harbhajan Singh',h:'Cricket player'},{w:'Zaheer Khan',h:'Cricket player'},
  ],
  actors:[
    {w:'Rajinikanth',h:'Famous personality'},{w:'Vijay',h:'Film celebrity'},
    {w:'Ajith Kumar',h:'Film celebrity'},{w:'Kamal Haasan',h:'Famous personality'},
    {w:'Dhanush',h:'Film celebrity'},{w:'Suriya',h:'Film celebrity'},
    {w:'Sivakarthikeyan',h:'Film celebrity'},{w:'Nayanthara',h:'Film celebrity'},
    {w:'Trisha',h:'Film celebrity'},{w:'Samantha',h:'Film celebrity'},
    {w:'Allu Arjun',h:'Film celebrity'},{w:'Prabhas',h:'Famous personality'},
    {w:'Ram Charan',h:'Film celebrity'},{w:'Jr NTR',h:'Film celebrity'},
    {w:'Rashmika Mandanna',h:'Film celebrity'},
  ],
  streetfood:[
    {w:'Pani Puri',h:'Street snack'},{w:'Sundal',h:'Street food'},
    {w:'Kothu Parotta',h:'Street food'},{w:'Egg Roll',h:'Street snack'},
    {w:'Banana Bun',h:'Bakery item'},{w:'Samosa',h:'Fried snack'},
    {w:'Chaat',h:'Street food'},{w:'Bhel Puri',h:'Street food'},
    {w:'Jigarthanda',h:'Cold drink'},{w:'Tender Coconut',h:'Natural drink'},
    {w:'Sugarcane Juice',h:'Street drink'},{w:'Pav Bhaji',h:'Street food'},
    {w:'Corn',h:'Grilled snack'},{w:'Vadapav',h:'Street snack'},
    {w:'Masala Puri',h:'Street food'},
  ],
};

const CAT_LABELS = {
  food:'Food & Drinks', places:'Places', festivals:'Festivals',
  animals:'Animals', sports:'Sports', daily:'Daily Life', movies:'Movies',
  cricket:'Cricket', actors:'Kollywood', streetfood:'Street Food',
  custom:'Custom',
};

// ── Pick a random word from selected categories + any custom words ──
function pickWord(cats, customWords=[]) {
  const custom = customWords.filter(w=>w.trim()).map(w=>({
    w:w.trim(), h:'Custom word', cat:'custom'
  }));
  const pool = cats.flatMap(c=>(WORDS[c]||[]).map(x=>({...x,cat:c})));
  const all  = [...pool, ...custom];
  if (!all.length) return {w:'Dosa',h:'Indian dish',cat:'food'};
  return all[Math.floor(Math.random()*all.length)];
}

module.exports = { WORDS, CAT_LABELS, pickWord };
