import { CLAIMS } from './sources.js';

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

/** Two answers only. Where sources differ, a sign goes in the more urgent group. */
export const SIGN_GROUPS = {
  emergency: { title: 'Call 911 or get emergency help now' },
  call: { title: 'Call your care team right away' },
};

const sign = (id, group, label, claims) => ({ id, group, label, claims });

/** Each sign appears once. `claims` are the sentences in sources.js that it comes from. */
export const SIGNS = [
  sign('breathing', 'emergency', 'Trouble breathing or short of breath', ['breathing911', 'emergency', 'severe']),
  sign('closing', 'emergency', 'Throat feels like it is closing', ['emergency', 'boxed']),
  sign('chest', 'emergency', 'Chest pain, pressure or tightness', ['emergency', 'severe', 'heart']),
  sign('wheezing', 'emergency', 'Wheezing', ['severe']),
  sign('swelling', 'emergency', 'Swelling of the face, eyelids, lips, tongue, mouth or throat', ['severe', 'swallowing']),
  sign('dizzy', 'emergency', 'Dizzy, faint or passing out', ['severe', 'heart']),
  sign('heartbeat', 'emergency', 'Irregular heartbeat', ['heart']),
  sign('swallowing', 'call', 'Trouble swallowing', ['swallowing', 'nerveSigns']),
  sign('words', 'call', 'Trouble saying words', ['nerveSigns']),
  sign('hoarse', 'call', 'Hoarse voice', ['boxed']),
  sign('jaw', 'call', 'Tight jaw', ['nerveSigns']),
  sign('tongue', 'call', 'Odd feeling in the tongue', ['nerveSigns']),
  sign('rash', 'call', 'Rash, hives, itching or flushed face', ['allergy']),
  sign('cough', 'call', 'Sudden cough or sweating', ['allergy']),
  sign('tingleHands', 'call', 'Tingling, burning or pain in hands or feet', ['nerveAny']),
  sign('tingleMouth', 'call', 'Tingling around the mouth or in the throat', ['nerveAny']),
  sign('numb', 'call', 'Numbness', ['nerveAny']),
  sign('coldPain', 'call', 'Very sensitive to cold things', ['nerveAny']),
];

export const signLabel = (id) => SIGNS.find((s) => s.id === id)?.label ?? id;

/** Source keys behind every sign in a group. */
export function sourcesFor(group) {
  const ids = SIGNS.filter((s) => s.group === group).flatMap((s) => s.claims);
  return [...new Set(ids.map((id) => CLAIMS[id].source))];
}

/** Our own wording, not from a source. */
export const DO_NOT_GUESS = 'Do not try to work out whether it is “just the cold.” Get help.';

export const STRENGTHS = ['A little', 'Medium', 'A lot'];
export const DURATIONS = ['Under 1 minute', 'A few minutes', 'Under an hour', 'Hours', 'A day or more', 'Still going'];

export function urgencyOf(signIds) {
  const groups = signIds.map((id) => SIGNS.find((s) => s.id === id)?.group);
  return ['emergency', 'call'].find((g) => groups.includes(g)) ?? null;
}
