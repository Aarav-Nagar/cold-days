// Every medical sentence in the app lives here, next to the words it comes from.
// `say` is the app's wording. `quote` is copied from the source. Pages were read on READ_DATE.

export const READ_DATE = '2026-12-22';

export const SOURCES = {
  label: {
    name: 'DailyMed (National Library of Medicine): oxaliplatin injection prescribing label and patient leaflet, Meitheal Pharmaceuticals',
    short: 'FDA-approved label (DailyMed)',
    url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=11377169-7986-45b1-8298-6f0533efa3c3',
    dated: 'Revised May 2024',
  },
  medline: {
    name: 'MedlinePlus: Oxaliplatin Injection (American Society of Health-System Pharmacists)',
    short: 'MedlinePlus',
    url: 'https://medlineplus.gov/druginfo/meds/a607035.html',
    dated: 'Last reviewed September 1, 2010',
  },
  oncolink: {
    name: 'OncoLink (Penn Medicine): Oxaliplatin (Eloxatin)',
    short: 'OncoLink',
    url: 'https://www.oncolink.org/cancer-treatment/oncolink-rx/oxaliplatin-eloxatin-R',
    dated: 'Last reviewed December 12, 2025',
  },
  oncolinkNerve: {
    name: 'OncoLink (Penn Medicine): Peripheral Neuropathy (Nerve Damage)',
    short: 'OncoLink',
    url: 'https://www.oncolink.org/support/side-effects/neurological-side-effects/peripheral-neuropathy-nerve-damage/peripheral-neuropathy-nerve-damage',
    dated: 'Last reviewed February 13, 2026',
  },
  acsNerve: {
    name: 'American Cancer Society: Peripheral Neuropathy',
    short: 'American Cancer Society',
    url: 'https://www.cancer.org/cancer/side-effects/pain/peripheral-neuropathy.html',
    dated: 'Last revised November 24, 2026',
  },
  acsChemo: {
    name: 'American Cancer Society: Chemotherapy Side Effects',
    short: 'American Cancer Society',
    url: 'https://www.cancer.org/cancer/treatment-types/chemotherapy/chemotherapy-side-effects.html',
    dated: 'Last revised December 14, 2026',
  },
  nci: {
    name: 'National Cancer Institute: Nerve Problems (Peripheral Neuropathy) and Cancer Treatment',
    short: 'National Cancer Institute',
    url: 'https://www.cancer.gov/about-cancer/treatment/side-effects/nerve-problems',
    dated: 'Reviewed January 15, 2020',
  },
};

export const CLAIMS = {
  what: {
    source: 'label',
    say: 'Oxaliplatin can cause tingling, numbness or odd feelings in the hands, feet, around the mouth or in the throat. Cold can bring this on or make it worse.',
    quote: 'The symptoms can be precipitated or exacerbated by exposure to cold temperature or cold objects and they usually present as transient paresthesia, dysesthesia and hypoesthesia in the hands, feet, perioral area, or throat.',
  },
  timing: {
    source: 'label',
    say: 'The short-term kind often starts within hours to 2 days after a dose, goes away within 14 days, and often comes back with later doses.',
    quote: 'Acute neuropathy typically presents as a reversible, primarily peripheral sensory neuropathy that occurs within hours or 2 days following a dose, resolves within 14 days, and frequently recurs with further dosing.',
  },
  windowFive: {
    source: 'medline',
    say: 'MedlinePlus says to avoid cold for five days after each dose. That page was last reviewed in 2010, so use the number your care team gave you.',
    quote: 'You should not eat or drink anything colder than room temperature, touch any cold objects, go near air conditioners or freezers, wash your hands in cold water, or go outside in cold weather unless absolutely necessary for five days after you receive each dose of oxaliplatin.',
  },
  windowSeveral: {
    source: 'oncolink',
    say: 'OncoLink says to avoid cold for several days after treatment.',
    quote: 'Avoid cold exposure for several days after treatment.',
  },
  lasting: {
    source: 'oncolink',
    say: 'A second kind of nerve problem can build up after several doses and stay between treatments. Tell your care team about it.',
    quote: 'The second type of neuropathy tends to develop after several doses, persists between treatments (no break in the symptoms), and can get progressively worse with additional doses of the medication.',
  },
  necessary: {
    source: 'medline',
    say: 'If you must go outside in cold weather, wear a hat, gloves and a scarf, and cover your mouth and nose.',
    quote: 'If you must go outside in cold weather, wear a hat, gloves, and a scarf, and cover your mouth and nose.',
  },
  cover: {
    source: 'label',
    say: 'Wear warm clothes. Cover your mouth and nose with a scarf or ski cap to warm the air you breathe.',
    quote: 'Wear warm clothing in cold weather at all times. Cover your mouth and nose with a scarf or a pull-down cap (ski cap) to warm the air that goes to your lungs.',
  },
  breathe: {
    source: 'label',
    say: 'Do not breathe deeply in cold air.',
    quote: 'Do not breathe deeply when exposed to cold air.',
  },
  metal: {
    source: 'label',
    say: 'Most metals feel cold, especially in winter, like your car door and mailbox. Wear gloves to touch cold things.',
    quote: 'Be aware that most metals are cold to touch, especially in the winter. These include your car door and mailbox. Wear gloves to touch cold objects.',
  },
  wheel: {
    source: 'oncolink',
    say: 'Touching a cold steering wheel can make your hands feel numb or tingly.',
    quote: 'touching a cold steering wheel could cause numbness or tingling of the hands',
  },
  carGloves: {
    source: 'acsNerve',
    say: 'Keep your hands and feet warm. Keep a pair of gloves in your car.',
    quote: 'Keep your hands and feet warm in cold weather. For example, keep a pair of gloves in your car.',
  },
  glovesSocks: {
    source: 'oncolink',
    say: 'Wear gloves and socks in cool weather.',
    quote: 'wear gloves and socks in cool weather.',
  },
  fridge: {
    source: 'label',
    say: 'Wear gloves when you take things from the freezer or fridge.',
    quote: 'Wear gloves when taking things from the freezer or refrigerator.',
  },
  drinks: {
    source: 'label',
    say: 'Drink things warm or at room temperature.',
    quote: 'Drink fluids warm or at room temperature.',
  },
  straw: {
    source: 'label',
    say: 'Drink through a straw.',
    quote: 'Always drink through a straw.',
  },
  food: {
    source: 'medline',
    say: 'Do not eat or drink anything colder than room temperature for five days after each dose (MedlinePlus, last reviewed 2010). Use the number your care team gave you.',
    quote: 'Do not eat or drink anything that is colder than room temperature for five days after you receive each dose of oxaliplatin.',
  },
  ice: {
    source: 'label',
    say: 'Do not use ice cubes in drinks, and do not put ice or ice packs on your body.',
    quote: 'Do not drink cold drinks or use ice cubes in drinks. Do not put ice or ice packs on your body.',
  },
  iceChips: {
    source: 'label',
    say: 'Do not use ice chips for nausea or mouth sores. Ask your doctor what to use.',
    quote: 'Do not use ice chips if you have nausea or mouth sores. Ask your doctor about what you can use.',
  },
  warmWater: {
    source: 'label',
    say: 'If your hands get cold, wash them with warm water.',
    quote: 'If your hands get cold, wash them with warm water.',
  },
  burns: {
    source: 'nci',
    say: 'Numb hands may not judge heat well. Ask someone to check that water is not too hot.',
    quote: 'Ask someone to check the water temperature, to make sure it’s not too hot.',
    also: ['inability to feel a hot or cold sensation, such as a hot stove'],
  },
  help: {
    source: 'nci',
    say: 'Let people help you with hard tasks.',
    quote: 'Let people help you with difficult tasks.',
  },
  drive: {
    source: 'label',
    say: 'This medicine can cause dizziness or vision problems. If you have them, do not drive.',
    quote: 'Oxaliplatin Injection can cause dizziness, vision problems, or vision loss that can affect your ability to drive or use machines. You should not drive or operate machinery if you develop these symptoms',
  },
  breathing911: {
    source: 'acsChemo',
    say: 'Trouble breathing: call 911 first (or your local emergency number).',
    quote: 'Shortness of breath or trouble breathing (If you’re having trouble breathing, call 911 first.)',
  },
  emergency: {
    source: 'label',
    say: 'Get emergency help right away for trouble breathing, a throat that feels like it is closing, or chest tightness.',
    quote: 'Get emergency help right away if you: have trouble breathing feel like your throat is closing up chest tightness',
  },
  anyTime: {
    source: 'label',
    say: 'A serious allergic reaction can happen at any time during treatment.',
    quote: 'Serious allergic reactions can happen within a few minutes of your Oxaliplatin Injection infusion or any time during your treatment with Oxaliplatin Injection.',
  },
  severe: {
    source: 'label',
    say: 'Get medical attention immediately for chest tightness, shortness of breath, wheezing, dizziness or faintness, or swelling of the face, eyelids or lips.',
    quote: 'Instruct patients to seek immediate medical attention for signs of severe hypersensitivity reaction such as chest tightness; shortness of breath; wheezing; dizziness or faintness; or swelling of the face, eyelids, or lips',
  },
  heart: {
    source: 'label',
    say: 'Get medical help right away if you faint, or have an irregular heartbeat or chest pain.',
    quote: 'If you faint (lose consciousness), or have an irregular heartbeat or chest pain during treatment with Oxaliplatin Injection, get medical help right away',
  },
  swallowing: {
    source: 'acsChemo',
    say: 'Contact your care team right away for swelling of the mouth or throat, severe itching or trouble swallowing.',
    quote: 'Contact your cancer care team right away if you have any of the following symptoms:',
    also: ['An allergic reaction, such as swelling of the mouth or throat, severe itching, or trouble swallowing'],
  },
  nerveSigns: {
    source: 'label',
    say: 'Tell your doctor right away about trouble breathing, swallowing or saying words, a tight jaw, odd feelings in your tongue, or chest pressure.',
    quote: 'Tell your doctor right away if you get any signs of nerve problems, including:',
    also: ['trouble breathing, swallowing, or saying words, jaw tightness, odd feelings in your tongue, or chest pressure'],
  },
  allergy: {
    source: 'label',
    say: 'Call your doctor right away for rash, flushed face, hives, itching, sudden cough or sweating.',
    quote: 'Call your doctor right away if you have any of the following signs or symptoms of an allergic reaction: rash flushed face hives itching swelling of your lips or tongue, face or eyelids wheezing sudden cough dizziness or feel faint sweating chest pain',
  },
  nerveAny: {
    source: 'label',
    say: 'Tell your doctor right away about any sign of nerve problems, including tingling, burning, numbness, or being very sensitive to cold.',
    quote: 'Tell your doctor right away if you get any signs of nerve problems, including:',
    also: ['very sensitive to cold temperatures and cold objects', 'pain, tingling, burning (pins and needles, numb feeling) in your hands, feet, or around your mouth or throat'],
  },
  boxed: {
    source: 'medline',
    say: 'Tell a doctor or nurse immediately about trouble breathing or swallowing, hoarseness, or feeling as if your throat is closing.',
    quote: 'If you experience any of the following symptoms, tell your doctor or other healthcare provider immediately: rash, hives, itching, reddening of the skin, difficulty breathing or swallowing, hoarseness, feeling as if your throat is closing',
  },
};

export const sourceOf = (claimId) => SOURCES[CLAIMS[claimId].source];
