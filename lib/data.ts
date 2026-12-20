import { ImageSourcePropType } from 'react-native';

export type MuscleCategory = 'Chest' | 'Back' | 'Arms' | 'Shoulders' | 'Legs' | 'Core';

export interface Exercise {
  id: string;
  title: string;
  type: 'machine' | 'dumbbell' | 'bodyweight' | 'cable' | 'barbell';
  seated: boolean;
  sets_reps: string;
  muscle: string;
  category?: MuscleCategory;
  details: string;
  image_url?: string;
}

export interface Constraints {
  seated_only: boolean;
  machine_allowed: string[];
}

export const MUSCLE_CATEGORIES: ('All' | MuscleCategory)[] = [
  'All',
  'Chest',
  'Back',
  'Arms',
  'Shoulders',
  'Legs',
  'Core',
];

export const CATEGORY_THUMBS: Record<string, ImageSourcePropType> = {
  Chest: require('../assets/exercises/chest.png'),
  Back: require('../assets/exercises/back.png'),
  Arms: require('../assets/exercises/arms.png'),
  Shoulders: require('../assets/exercises/shoulders.png'),
  Legs: require('../assets/exercises/legs.png'),
  Core: require('../assets/exercises/core.png'),
};

export function getExerciseThumb(ex: Exercise): ImageSourcePropType {
  if (ex.image_url) {
    return { uri: ex.image_url };
  }
  const m = (ex.category || ex.muscle || '').toLowerCase();
  if (m.includes('chest') || m.includes('pec')) return CATEGORY_THUMBS.Chest;
  if (m.includes('back') || m.includes('lat') || m.includes('row')) return CATEGORY_THUMBS.Back;
  if (m.includes('shoulder') || m.includes('delt')) return CATEGORY_THUMBS.Shoulders;
  if (m.includes('leg') || m.includes('quad') || m.includes('ham') || m.includes('calf')) return CATEGORY_THUMBS.Legs;
  if (m.includes('core') || m.includes('ab')) return CATEGORY_THUMBS.Core;
  return CATEGORY_THUMBS.Arms;
}

export const ALL_MACHINES = [
  { key: 'chest_press', label: 'Chest Press' },
  { key: 'lat_pulldown', label: 'Lat Pulldown' },
  { key: 'cable_curl', label: 'Cable Curl' },
  { key: 'tricep_pushdown', label: 'Tricep Pushdown' },
  { key: 'leg_press', label: 'Leg Press' },
  { key: 'pec_deck', label: 'Pec Deck' },
  { key: 'seated_row_machine', label: 'Seated Row Machine' },
];

export const FOCUS_OPTIONS = [
  { key: 'arms_hypertrophy', label: 'Arms Hypertrophy' },
  { key: 'strength', label: 'Pure Strength' },
  { key: 'fat_loss', label: 'Conditioning' },
  { key: 'full_body', label: 'Full Body' },
];

export const BUILTIN_EXERCISES: Exercise[] = [
  { id: 'ex_1', title: 'Chest Press', type: 'machine', seated: true, sets_reps: '4 x 12', muscle: 'Chest / Triceps', category: 'Chest', details: 'Keep your back glued to the pad and control the 2-second negative.' },
  { id: 'ex_2', title: 'Lat Pulldown', type: 'machine', seated: true, sets_reps: '4 x 12', muscle: 'Back / Biceps', category: 'Back', details: 'Drive elbows down to upper chest; avoid swinging your torso.' },
  { id: 'ex_3', title: 'Hammer Curls', type: 'dumbbell', seated: true, sets_reps: '4 x 15', muscle: 'Arms / Brachialis', category: 'Arms', details: 'Strict seated form, no momentum, squeeze at the top.' },
  { id: 'ex_4', title: 'Cable Curl', type: 'machine', seated: true, sets_reps: '3 x 15', muscle: 'Biceps', category: 'Arms', details: 'Constant tension through the full range of motion.' },
  { id: 'ex_5', title: 'Tricep Pushdown', type: 'machine', seated: true, sets_reps: '4 x 12', muscle: 'Triceps', category: 'Arms', details: 'Lock elbows at your sides and flare the rope at lockout.' },
  { id: 'ex_6', title: 'Seated Shoulder Press', type: 'dumbbell', seated: true, sets_reps: '3 x 10', muscle: 'Shoulders', category: 'Shoulders', details: 'Brace your core and press vertically without arching.' },
  { id: 'ex_7', title: 'Leg Press', type: 'machine', seated: true, sets_reps: '4 x 12', muscle: 'Legs / Quads', category: 'Legs', details: 'Full depth without lifting your lower back off the seat.' },
  { id: 'ex_8', title: 'Standing Row', type: 'dumbbell', seated: false, sets_reps: '4 x 10', muscle: 'Back', category: 'Back', details: 'Hidden automatically when Seated-Only mode is enabled.' },
  { id: 'ex_9', title: 'Push-Ups', type: 'bodyweight', seated: false, sets_reps: '4 x AMRAP', muscle: 'Chest / Core', category: 'Chest', details: 'Chest to floor, body rigid like a steel plank.' },
  { id: 'ex_10', title: 'Incline Dumbbell Press', type: 'dumbbell', seated: true, sets_reps: '4 x 10', muscle: 'Upper Chest', category: 'Chest', details: '30-degree bench angle, deep stretch at the bottom.' },
  { id: 'ex_11', title: 'Pec Deck', type: 'machine', seated: true, sets_reps: '3 x 15', muscle: 'Chest', category: 'Chest', details: 'Soft elbows, squeeze pecs together for 1 second.' },
  { id: 'ex_12', title: 'Seated Row Machine', type: 'machine', seated: true, sets_reps: '4 x 12', muscle: 'Mid Back', category: 'Back', details: 'Pull shoulder blades back and pause at peak contraction.' },
  { id: 'ex_13', title: 'Preacher Curl', type: 'dumbbell', seated: true, sets_reps: '3 x 12', muscle: 'Biceps', category: 'Arms', details: 'Control the eccentric all the way down without bouncing.' },
  { id: 'ex_14', title: 'Overhead Tricep Extension', type: 'dumbbell', seated: true, sets_reps: '3 x 12', muscle: 'Triceps Long Head', category: 'Arms', details: 'Keep elbows pointed forward and stretch deep behind head.' },
  { id: 'ex_15', title: 'Lateral Raises', type: 'dumbbell', seated: true, sets_reps: '4 x 15', muscle: 'Side Delts', category: 'Shoulders', details: 'Lead with elbows to shoulder height, slow descent.' },
  { id: 'ex_16', title: 'Face Pulls', type: 'cable', seated: true, sets_reps: '3 x 15', muscle: 'Rear Delts', category: 'Shoulders', details: 'Pull rope toward forehead with external rotation.' },
  { id: 'ex_17', title: 'Seated Leg Curl', type: 'machine', seated: true, sets_reps: '3 x 12', muscle: 'Hamstrings', category: 'Legs', details: 'Lock thigh pad down and curl smoothly.' },
  { id: 'ex_18', title: 'Barbell Squat', type: 'barbell', seated: false, sets_reps: '4 x 8', muscle: 'Quads / Glutes', category: 'Legs', details: 'Brace hard, break parallel, drive through mid-foot.' },
  { id: 'ex_19', title: 'Hanging Knee Raise', type: 'bodyweight', seated: false, sets_reps: '3 x 15', muscle: 'Abs / Core', category: 'Core', details: 'Curl pelvis upward rather than swinging legs.' },
  { id: 'ex_20', title: 'Seated Cable Crunch', type: 'cable', seated: true, sets_reps: '4 x 15', muscle: 'Abs / Core', category: 'Core', details: 'Flex spine downward keeping hips stationary.' },
];

export function filterExercises(exercises: Exercise[], constraints: Constraints, hiddenIds: string[] = []): Exercise[] {
  return exercises.filter((ex) => {
    if (hiddenIds.includes(ex.id)) {
      return false;
    }
    if (constraints.seated_only && !ex.seated) {
      return false;
    }
    if (ex.type === 'machine') {
      const slug = ex.title.toLowerCase().trim().replace(/\s+/g, '_');
      if (!constraints.machine_allowed.includes(slug)) {
        return false;
      }
    }
    return true;
  });
}

export interface WgerSuggestion {
  title: string;
  category: string;
  image_url: string;
}

export async function searchWgerExercises(term: string): Promise<WgerSuggestion[]> {
  const q = encodeURIComponent(term.trim());
  if (!q) return [];
  const res = await fetch(`https://wger.de/api/v2/exercise/search/?term=${q}&language=english`);
  if (!res.ok) {
    throw new Error('Could not reach wger exercise database');
  }
  const data = await res.json();
  const suggestions = Array.isArray(data?.suggestions) ? data.suggestions : [];
  return suggestions.slice(0, 10).map((item: { value?: string; data?: { category?: string; image?: string } }) => ({
    title: item.value || 'Exercise',
    category: item.data?.category || 'General',
    image_url: item.data?.image ? `https://wger.de${item.data.image}` : '',
  }));
}

export interface GogginsCard {
  id: string;
  tag: string;
  quote: string;
  lesson: string;
  sticker: ImageSourcePropType;
  clipQuery: string;
}

export const GOGGINS_CARDS: GogginsCard[] = [
  {
    id: 'boats',
    tag: "WHO'S GONNA CARRY THE BOATS?!",
    quote: "Don't stop when you're tired. Stop when you're done.",
    lesson: 'When your brain begs you to rack the weight early, do two more clean reps.',
    sticker: require('../assets/stickers/carry_boats.png'),
    clipQuery: 'https://www.youtube.com/results?search_query=david+goggins+carry+the+boats',
  },
  {
    id: 'stay_hard',
    tag: 'STAY HARD',
    quote: 'Motivation is crap. Motivation comes and goes. When you are driven, whatever is in front of you will get destroyed.',
    lesson: 'Discipline means showing up on the days you have zero motivation.',
    sticker: require('../assets/stickers/stay_hard.png'),
    clipQuery: 'https://www.youtube.com/results?search_query=david+goggins+discipline+over+motivation',
  },
  {
    id: 'callus',
    tag: 'CALLUS YOUR MIND',
    quote: 'You have to build calluses on your brain just like you build calluses on your hands.',
    lesson: 'Do one uncomfortable thing every day so discomfort stops controlling you.',
    sticker: require('../assets/stickers/callus_mind.png'),
    clipQuery: 'https://www.youtube.com/results?search_query=david+goggins+callus+your+mind',
  },
  {
    id: 'cookie_jar',
    tag: 'THE COOKIE JAR',
    quote: 'When you think you are done, you are only at 40% of what your body is capable of doing.',
    lesson: 'Pull a past victory out of your Cookie Jar whenever doubt creeps in.',
    sticker: require('../assets/stickers/cookie_jar.png'),
    clipQuery: 'https://www.youtube.com/results?search_query=david+goggins+cookie+jar+40+percent+rule',
  },
];
