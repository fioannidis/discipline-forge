import { ImageSourcePropType } from 'react-native';

export interface Exercise {
  id: string;
  title: string;
  type: 'machine' | 'dumbbell' | 'bodyweight' | 'cable';
  seated: boolean;
  sets_reps: string;
  muscle: string;
  details: string;
}

export interface Constraints {
  seated_only: boolean;
  machine_allowed: string[];
}

export const ALL_MACHINES = [
  { key: 'chest_press', label: 'Chest Press' },
  { key: 'lat_pulldown', label: 'Lat Pulldown' },
  { key: 'cable_curl', label: 'Cable Curl' },
  { key: 'tricep_pushdown', label: 'Tricep Pushdown' },
  { key: 'leg_press', label: 'Leg Press' },
];

export const FOCUS_OPTIONS = [
  { key: 'arms_hypertrophy', label: 'Arms Hypertrophy' },
  { key: 'strength', label: 'Pure Strength' },
  { key: 'fat_loss', label: 'Conditioning' },
  { key: 'full_body', label: 'Full Body' },
];

export const BUILTIN_EXERCISES: Exercise[] = [
  {
    id: 'ex_1',
    title: 'Chest Press',
    type: 'machine',
    seated: true,
    sets_reps: '4 x 12',
    muscle: 'Chest / Triceps',
    details: 'Keep your back glued to the pad and control the 2-second negative.',
  },
  {
    id: 'ex_2',
    title: 'Lat Pulldown',
    type: 'machine',
    seated: true,
    sets_reps: '4 x 12',
    muscle: 'Back / Biceps',
    details: 'Drive elbows down to upper chest; avoid swinging your torso.',
  },
  {
    id: 'ex_3',
    title: 'Hammer Curls',
    type: 'dumbbell',
    seated: true,
    sets_reps: '4 x 15',
    muscle: 'Arms / Brachialis',
    details: 'Strict seated form, no momentum, squeeze at the top.',
  },
  {
    id: 'ex_4',
    title: 'Cable Curl',
    type: 'machine',
    seated: true,
    sets_reps: '3 x 15',
    muscle: 'Biceps',
    details: 'Constant tension through the full range of motion.',
  },
  {
    id: 'ex_5',
    title: 'Tricep Pushdown',
    type: 'machine',
    seated: true,
    sets_reps: '4 x 12',
    muscle: 'Triceps',
    details: 'Lock elbows at your sides and flare the rope at lockout.',
  },
  {
    id: 'ex_6',
    title: 'Seated Shoulder Press',
    type: 'dumbbell',
    seated: true,
    sets_reps: '3 x 10',
    muscle: 'Shoulders',
    details: 'Brace your core and press vertically without arching.',
  },
  {
    id: 'ex_7',
    title: 'Leg Press',
    type: 'machine',
    seated: true,
    sets_reps: '4 x 12',
    muscle: 'Legs',
    details: 'Full depth without lifting your lower back off the seat.',
  },
  {
    id: 'ex_8',
    title: 'Standing Row',
    type: 'dumbbell',
    seated: false,
    sets_reps: '4 x 10',
    muscle: 'Back',
    details: 'Hidden automatically when Seated-Only mode is enabled.',
  },
  {
    id: 'ex_9',
    title: 'Push-Ups',
    type: 'bodyweight',
    seated: false,
    sets_reps: '4 x AMRAP',
    muscle: 'Chest / Core',
    details: 'Chest to floor, body rigid like a steel plank.',
  },
];

export function filterExercises(exercises: Exercise[], constraints: Constraints): Exercise[] {
  return exercises.filter((ex) => {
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
