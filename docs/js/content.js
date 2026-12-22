// What is cold in each errand and each room, and which sourced sentences go with it.
// `claims` are ids in sources.js. Everything else here is our own plain description or idea,
// and the app labels it that way.

export const TYPES = {
  air: { label: 'Cold air', claims: ['cover', 'breathe', 'necessary'] },
  metal: { label: 'Cold metal and hard things', claims: ['metal'] },
  food: { label: 'Cold food and drink', claims: ['fridge', 'food', 'drinks', 'ice', 'straw'] },
  water: { label: 'Cold water', claims: ['windowFive', 'warmWater', 'burns'] },
};

export const ERRAND_DETAIL = {
  dog: {
    air: 'Outdoor air on your face and in your throat.',
    metal: 'The leash clip and the door handle.',
    idea: 'Ask someone else to take the dog out on your first few days.',
  },
  bus: {
    air: 'Standing still outside, breathing cold air.',
    metal: 'The bench, the shelter rail and the hand bar.',
    idea: 'Check the bus times so you can wait indoors.',
  },
  groceries: {
    air: 'Walking between the car and the door.',
    metal: 'The car door, the trunk and the door handle.',
    food: 'Milk, frozen food and other chilled items.',
    idea: 'Ask someone else to put away the cold and frozen bags.',
    claims: ['help'],
  },
  gas: {
    air: 'Standing outside at the pump.',
    metal: 'The pump handle, the fuel cap and the steering wheel.',
    idea: 'Fill up before your infusion day, or ask someone to do it.',
    claims: ['wheel', 'drive'],
  },
  bins: {
    air: 'Walking out to the curb.',
    metal: 'The bin handle, the lid and the gate latch.',
    idea: 'This is an easy one to hand to a family member or neighbor.',
    claims: ['help'],
  },
  mail: {
    air: 'Stepping outside.',
    metal: 'The mailbox, your keys and the door handle.',
    idea: 'Let the mail wait, or ask whoever comes home next.',
  },
  lunch: {
    food: 'Food and drink straight from the fridge.',
    water: 'Rinsing fruit or washing your hands.',
    idea: 'Choose a warm meal, or ask someone to heat it for you.',
  },
  dishes: {
    water: 'Cold water from the tap before it warms up.',
    idea: 'Let the tap run warm before you put your hands in, or leave the dishes.',
  },
  other: {
    air: 'Outdoor air.',
    idea: 'Look for cold air, metal, food or water on the way.',
  },
};

export const HOUSE = [
  {
    name: 'Fridge',
    cold: 'The handle, the shelves, bottles, jars and everything inside.',
    claims: ['fridge', 'food'],
    idea: 'Keep a pair of gloves or an oven mitt by the fridge door.',
  },
  {
    name: 'Freezer and ice',
    cold: 'Frozen bags, ice trays, ice packs and ice cubes.',
    claims: ['fridge', 'ice', 'iceChips'],
    idea: 'Ask someone else to take frozen food out.',
  },
  {
    name: 'Drinks',
    cold: 'Cold water, soda, juice, and the glass or can itself.',
    claims: ['drinks', 'straw', 'food'],
    idea: 'Leave a water bottle out on the counter so it is never cold.',
  },
  {
    name: 'Sink and washing up',
    cold: 'The first seconds from the tap, and a metal faucet.',
    claims: ['windowFive', 'warmWater', 'burns'],
    idea: 'Let the water run warm before your hands go under it.',
  },
  {
    name: 'Car',
    cold: 'The door handle, the steering wheel, the seat belt buckle and cold air from the vents.',
    claims: ['metal', 'wheel', 'carGloves', 'drive'],
    idea: 'Ask someone to warm the car up before you get in. Never run an engine inside a closed garage.',
  },
  {
    name: 'Keys, handles and mailbox',
    cold: 'Keys, door knobs, railings and the mailbox.',
    claims: ['metal', 'glovesSocks'],
    idea: 'Keep gloves by the door, next to your keys.',
  },
  {
    name: 'Front door and outdoors',
    cold: 'The rush of cold air when the door opens.',
    claims: ['cover', 'breathe', 'necessary'],
    idea: 'Put a scarf on the hook by the door.',
  },
];

export const TRIGGERS = [
  'Cold drink or food', 'Fridge or freezer', 'Tap water', 'Metal (car, keys, handle)',
  'Cold air outside', 'Air conditioning or a draft', 'Not sure',
];

export const LEVELS = {
  emergency: 'Get medical help right away',
  call: 'Contact your care team right away',
  nerve: 'Tell your care team',
};

export const SYMPTOMS = [
  { id: 'breathing', label: 'Trouble breathing or short of breath', level: 'emergency' },
  { id: 'closing', label: 'Throat feels like it is closing', level: 'emergency' },
  { id: 'chestTight', label: 'Chest tightness', level: 'emergency' },
  { id: 'chestPain', label: 'Chest pain or pressure', level: 'emergency' },
  { id: 'wheezing', label: 'Wheezing', level: 'emergency' },
  { id: 'swelling', label: 'Swelling of lips, tongue, throat, face or eyelids', level: 'emergency' },
  { id: 'dizzy', label: 'Dizzy, faint or passed out', level: 'emergency' },
  { id: 'heartbeat', label: 'Irregular heartbeat', level: 'emergency' },
  { id: 'swallowing', label: 'Trouble swallowing', level: 'call' },
  { id: 'words', label: 'Trouble saying words', level: 'call' },
  { id: 'jaw', label: 'Tight jaw', level: 'call' },
  { id: 'tongue', label: 'Odd feeling in the tongue', level: 'call' },
  { id: 'rash', label: 'Rash, hives or itching', level: 'call' },
  { id: 'tingleHands', label: 'Tingling in hands or feet', level: 'nerve' },
  { id: 'numb', label: 'Numbness', level: 'nerve' },
  { id: 'tingleMouth', label: 'Tingling around the mouth or in the throat', level: 'nerve' },
  { id: 'coldPain', label: 'Pain when touching something cold', level: 'nerve' },
];

/** Sourced sentences shown for each level of urgency. */
export const URGENT_CLAIMS = {
  emergency: ['breathing911', 'emergency', 'severe', 'heart', 'anyTime'],
  call: ['breathing911', 'swallowing', 'boxed', 'nerveSigns', 'allergy'],
  nerve: ['nerveAny'],
};

/** Our own wording, not from a source. */
export const DO_NOT_GUESS = 'Do not try to work out whether it is “just the cold.” Get help.';

export const STRENGTHS = ['A little', 'Medium', 'A lot'];
export const DURATIONS = ['Under 1 minute', 'A few minutes', 'Under an hour', 'Hours', 'A day or more', 'Still going'];

export function urgencyOf(symptomIds) {
  const levels = symptomIds.map((id) => SYMPTOMS.find((s) => s.id === id)?.level);
  return ['emergency', 'call', 'nerve'].find((l) => levels.includes(l)) ?? null;
}
