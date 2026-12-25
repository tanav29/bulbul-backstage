export type EmotionId =
  | "happy"
  | "sad"
  | "angry"
  | "fear"
  | "confused"
  | "lust"
  | "whisper"
  | "shout";

export type SoundId = "LAUGH" | "CRY" | "SIGH" | "COUGH";

export interface Emotion {
  id: EmotionId;
  label: string;
  cue: string;
  hint: string;
  color: string;
  ink: string;
}

export interface Sound {
  id: SoundId;
  cue: string;
}

export interface Actor {
  id: string;
  name: string;
  role: string;
  voice: string;
  color: string;
  avatar: 0 | 1 | 2 | 3;
}

export interface Line {
  id: string;
  actorId: string;
  emotion: EmotionId;
  text: string;
  sounds: SoundId[];
}

export interface Scene {
  id: string;
  title: string;
  tabTitle: string;
  blurb: string;
  subtitle: string;
  languageCode: string;
  cast: Actor[];
  lines: Line[];
}

/**
 * The twelve tags Bulbul v4 Pro understands. Anything else is ignored or read
 * aloud, so the UI only ever emits values from these two lists.
 */
export const EMOTIONS: Emotion[] = [
  {
    id: "happy",
    label: "Happy",
    cue: "Joy, good news",
    hint: "Lift the corners. Exclamation marks and a little laugh go a long way.",
    color: "#FFC43D",
    ink: "#2B1A00",
  },
  {
    id: "sad",
    label: "Sad",
    cue: "Grief, a goodbye",
    hint: "Slow down. Let the sentence trail off... and give it room to land.",
    color: "#76A3FF",
    ink: "#07152E",
  },
  {
    id: "angry",
    label: "Angry",
    cue: "Anger, confrontation",
    hint: "Short, clipped sentences. Let the consonants bite.",
    color: "#FF625E",
    ink: "#2B0707",
  },
  {
    id: "fear",
    label: "Fear",
    cue: "Panic, suspense",
    hint: "Break the sentence. Leave the thought unfinished.",
    color: "#A78BFA",
    ink: "#190D3D",
  },
  {
    id: "confused",
    label: "Confused",
    cue: "Doubt, puzzlement",
    hint: "Questions work harder than statements. Pause before the turn.",
    color: "#57DDC6",
    ink: "#032B26",
  },
  {
    id: "lust",
    label: "Lust",
    cue: "Adult romance",
    hint: "Low and close. Keep it playful, and keep it for grown-ups.",
    color: "#FF88B4",
    ink: "#3A0A1F",
  },
  {
    id: "whisper",
    label: "Whisper",
    cue: "Secrets, night scenes",
    hint: "One short line, said quietly. Some voices whisper better than others.",
    color: "#C7C1F2",
    ink: "#1A1640",
  },
  {
    id: "shout",
    label: "Shout",
    cue: "Warnings, calling out",
    hint: "One big line at a time. Don't stack two shouts back to back.",
    color: "#FF9345",
    ink: "#2E1200",
  },
];

export const SOUNDS: Sound[] = [
  { id: "LAUGH", cue: "Amusement, relief" },
  { id: "CRY", cue: "Grief, overwhelmed" },
  { id: "SIGH", cue: "Tired, giving in" },
  { id: "COUGH", cue: "Illness, awkward pause" },
];

export const EMOTION_IDS = EMOTIONS.map((emotion) => emotion.id);
export const SOUND_IDS = SOUNDS.map((sound) => sound.id);

const ACTOR_COLORS = {
  gold: "#FFB627",
  violet: "#B3A1FF",
  coral: "#FF6B5E",
  mint: "#6ED6B3",
  rose: "#FF9DBA",
  sky: "#7BC8FF",
};

const BACKSTAGE_RADIO: Actor = {
  id: "radio",
  name: "Backstage Radio",
  role: "The station with a big mouth",
  voice: "varun_en_ads",
  color: ACTOR_COLORS.coral,
  avatar: 2,
};

export const SCENES: Scene[] = [
  {
    id: "chai",
    title: "The 2 A.M. Chai Stall",
    tabTitle: "The 2 A.M. Chai Stall",
    blurb: "A ghost walks into a chai stall. He is not very good at haunting.",
    subtitle: "A ghost story with extra sugar.",
    languageCode: "en-IN",
    cast: [
      {
        id: "meera",
        name: "Meera",
        role: "Runs the stall. Fears nothing.",
        voice: "aparna_en_companion",
        color: ACTOR_COLORS.gold,
        avatar: 0,
      },
      {
        id: "stranger",
        name: "The Stranger",
        role: "Supposed to haunt this crossing.",
        voice: "rustom_en_suspense",
        color: ACTOR_COLORS.violet,
        avatar: 1,
      },
      BACKSTAGE_RADIO,
    ],
    lines: [
      {
        id: "chai-1",
        actorId: "radio",
        emotion: "happy",
        text: "You're listening to Backstage Radio, ninety-eight point three. It's two in the morning. Do you know where your chai is?",
        sounds: ["LAUGH"],
      },
      {
        id: "chai-2",
        actorId: "meera",
        emotion: "happy",
        text: "One cutting chai, extra sugar, extra cardamom. That's what you ordered, isn't it?",
        sounds: [],
      },
      {
        id: "chai-3",
        actorId: "stranger",
        emotion: "fear",
        text: "You keep a stall open at two in the morning... and you don't even have a name board?",
        sounds: [],
      },
      {
        id: "chai-4",
        actorId: "meera",
        emotion: "happy",
        text: "Best chai in the city! A name board would only attract customers.",
        sounds: ["LAUGH"],
      },
      {
        id: "chai-5",
        actorId: "stranger",
        emotion: "confused",
        text: "There's nobody here for a kilometer. Except that dog. Is that dog... wearing a tie?",
        sounds: [],
      },
      {
        id: "chai-6",
        actorId: "meera",
        emotion: "happy",
        text: "That's Inspector Bhosle. He takes bribes in biscuits.",
        sounds: [],
      },
      {
        id: "chai-7",
        actorId: "stranger",
        emotion: "fear",
        text: "Then he can arrest me. I'm the ghost who was supposed to haunt this crossing.",
        sounds: ["SIGH"],
      },
      {
        id: "chai-8",
        actorId: "meera",
        emotion: "shout",
        text: "You're the ghost? You're supposed to scare me! You've been standing there for ten minutes asking about the sugar!",
        sounds: [],
      },
      {
        id: "chai-9",
        actorId: "stranger",
        emotion: "sad",
        text: "I know. I'm not very good at it.",
        sounds: ["SIGH"],
      },
      {
        id: "chai-10",
        actorId: "meera",
        emotion: "happy",
        text: "Then sit down. Ghosts don't eat, so I'll give you half a cup.",
        sounds: ["LAUGH"],
      },
      {
        id: "chai-11",
        actorId: "stranger",
        emotion: "whisper",
        text: "That's... actually very kind.",
        sounds: [],
      },
      {
        id: "chai-12",
        actorId: "meera",
        emotion: "shout",
        text: "But you're still paying full price!",
        sounds: ["LAUGH"],
      },
      {
        id: "chai-13",
        actorId: "radio",
        emotion: "happy",
        text: "That was The 2 A.M. Chai Stall. No ghosts were harmed. One dog was bribed.",
        sounds: [],
      },
    ],
  },
  {
    id: "varanasi",
    title: "The Last Train to वाराणसी",
    tabTitle: "Last Train to वाराणसी",
    blurb: "Two strangers are racing to stop the same wedding. Neither packed a speech.",
    subtitle: "Two objections, one wedding, zero chai.",
    languageCode: "en-IN",
    cast: [
      {
        id: "anaya",
        name: "Anaya",
        role: "The bride's ex. Has notes.",
        voice: "aparna_en_companion",
        color: ACTOR_COLORS.gold,
        avatar: 0,
      },
      {
        id: "dev",
        name: "Dev",
        role: "The groom's brother. Has opinions.",
        voice: "dev_en_conversational",
        color: ACTOR_COLORS.mint,
        avatar: 1,
      },
      {
        ...BACKSTAGE_RADIO,
        name: "The Announcement",
        role: "Platform nine's voice of doom",
      },
    ],
    lines: [
      {
        id: "vara-1",
        actorId: "radio",
        emotion: "happy",
        text: "Attention please. The last train to वाराणसी will depart from platform nine, right after these two finish arguing.",
        sounds: ["LAUGH"],
      },
      {
        id: "vara-2",
        actorId: "dev",
        emotion: "angry",
        text: "Platform nine. Train delayed by three hours, and the chai machine is broken. Terrific.",
        sounds: [],
      },
      {
        id: "vara-3",
        actorId: "anaya",
        emotion: "happy",
        text: "Then you're stuck with me. I'm Anaya. I'm going to वाराणसी to stop a wedding.",
        sounds: [],
      },
      {
        id: "vara-4",
        actorId: "dev",
        emotion: "confused",
        text: "Stop a wedding? Wait. Are you the bride?",
        sounds: [],
      },
      {
        id: "vara-5",
        actorId: "anaya",
        emotion: "whisper",
        text: "Worse. I'm the bride's ex. I have a speech prepared.",
        sounds: ["SIGH"],
      },
      {
        id: "vara-6",
        actorId: "dev",
        emotion: "fear",
        text: "Oh no. I'm the groom's brother. I'm going there to stop the same wedding!",
        sounds: [],
      },
      {
        id: "vara-7",
        actorId: "anaya",
        emotion: "confused",
        text: "Hold on. Which wedding?",
        sounds: [],
      },
      {
        id: "vara-8",
        actorId: "dev",
        emotion: "happy",
        text: "Same one! He's marrying my old roommate, and I object to his taste in curtains.",
        sounds: ["LAUGH"],
      },
      {
        id: "vara-9",
        actorId: "anaya",
        emotion: "angry",
        text: "You dragged me across two platforms... for curtains?",
        sounds: [],
      },
      {
        id: "vara-10",
        actorId: "dev",
        emotion: "happy",
        text: "They were beige, Anaya. Beige!",
        sounds: ["LAUGH"],
      },
      {
        id: "vara-11",
        actorId: "anaya",
        emotion: "shout",
        text: "Fine! We stop the wedding together. But I'm holding the microphone!",
        sounds: [],
      },
      {
        id: "vara-12",
        actorId: "dev",
        emotion: "whisper",
        text: "Deal. And if we fail... at least there's कचौरी.",
        sounds: ["SIGH"],
      },
      {
        id: "vara-13",
        actorId: "radio",
        emotion: "sad",
        text: "Final call for platform nine. The chai machine remains broken.",
        sounds: ["SIGH"],
      },
    ],
  },
  {
    id: "monsoon",
    title: "The 11:47 Monsoon",
    tabTitle: "The 11:47 Monsoon",
    blurb: "The power is out. The stairs are dark. One packet of Maggi, two forks.",
    subtitle: "One candle. Two forks. Zero power.",
    languageCode: "en-IN",
    cast: [
      {
        id: "ira",
        name: "Ira",
        role: "Fifth floor. Has intuition.",
        voice: "chandrika_en_stories",
        color: ACTOR_COLORS.rose,
        avatar: 0,
      },
      {
        id: "kabir",
        name: "Kabir",
        role: "Fourth floor. Brought Maggi.",
        voice: "dev_en_conversational",
        color: ACTOR_COLORS.mint,
        avatar: 1,
      },
      {
        ...BACKSTAGE_RADIO,
        name: "The Radio",
        role: "Still broadcasting through the storm",
      },
    ],
    lines: [
      {
        id: "mon-1",
        actorId: "radio",
        emotion: "happy",
        text: "Monsoon special on Backstage Radio! One candle, two forks, and a love story with extra masala.",
        sounds: ["LAUGH"],
      },
      {
        id: "mon-2",
        actorId: "ira",
        emotion: "sad",
        text: "Great. No power, no Wi-Fi, no dinner. Happy monsoon.",
        sounds: ["SIGH"],
      },
      {
        id: "mon-3",
        actorId: "kabir",
        emotion: "happy",
        text: "I have a candle, two forks, and one packet of Maggi. I was going to eat it alone, but the stairs were dark.",
        sounds: [],
      },
      {
        id: "mon-4",
        actorId: "ira",
        emotion: "confused",
        text: "You climbed four floors with a candle and a packet of Maggi?",
        sounds: [],
      },
      {
        id: "mon-5",
        actorId: "kabir",
        emotion: "happy",
        text: "I told myself it was for safety. I'm Kabir. Fourth floor. The one who keeps pressing the lift button and never says hello.",
        sounds: ["LAUGH"],
      },
      {
        id: "mon-6",
        actorId: "ira",
        emotion: "whisper",
        text: "I'm Ira. Fifth floor. I thought you were rude.",
        sounds: [],
      },
      {
        id: "mon-7",
        actorId: "kabir",
        emotion: "fear",
        text: "And now I'm on your terrace, holding a fork. Should I leave?",
        sounds: [],
      },
      {
        id: "mon-8",
        actorId: "ira",
        emotion: "happy",
        text: "Absolutely not. You can't cook Maggi alone in the dark, Kabir. That's how ghosts are made.",
        sounds: [],
      },
      {
        id: "mon-9",
        actorId: "kabir",
        emotion: "whisper",
        text: "Then I'll stay.",
        sounds: ["SIGH"],
      },
      {
        id: "mon-10",
        actorId: "kabir",
        emotion: "angry",
        text: "Wait. You put the Maggi in before the water boiled?",
        sounds: [],
      },
      {
        id: "mon-11",
        actorId: "ira",
        emotion: "shout",
        text: "It's called intuition!",
        sounds: [],
      },
      {
        id: "mon-12",
        actorId: "kabir",
        emotion: "happy",
        text: "It's called a crime. Move over, I'll show you.",
        sounds: ["LAUGH"],
      },
      {
        id: "mon-13",
        actorId: "ira",
        emotion: "happy",
        text: "Fine. You cook, I'll hold the candle. And then you're telling me why you never say hello.",
        sounds: ["LAUGH"],
      },
    ],
  },
  {
    id: "blank",
    title: "Your Scene, Here",
    tabTitle: "Blank stage",
    blurb: "The microphone is yours. Edit every line, mood and voice.",
    subtitle: "The microphone is yours. Write the first line.",
    languageCode: "en-IN",
    cast: [
      {
        id: "voice-one",
        name: "Voice One",
        role: "Warm, bright, quick to laugh",
        voice: "aparna_en_companion",
        color: ACTOR_COLORS.gold,
        avatar: 0,
      },
      {
        id: "voice-two",
        name: "Voice Two",
        role: "Deep, deliberate, a little ominous",
        voice: "rustom_en_suspense",
        color: ACTOR_COLORS.violet,
        avatar: 1,
      },
      {
        id: "voice-three",
        name: "Voice Three",
        role: "Punchy, theatrical, born for ads",
        voice: "varun_en_ads",
        color: ACTOR_COLORS.coral,
        avatar: 3,
      },
    ],
    lines: [
      {
        id: "blank-1",
        actorId: "voice-one",
        emotion: "happy",
        text: "Every good radio play starts with one completely unreasonable line.",
        sounds: ["LAUGH"],
      },
      {
        id: "blank-2",
        actorId: "voice-two",
        emotion: "confused",
        text: "Like what?",
        sounds: [],
      },
      {
        id: "blank-3",
        actorId: "voice-one",
        emotion: "happy",
        text: "Like this. Edit us. Change our moods. Give us a scene.",
        sounds: ["LAUGH"],
      },
    ],
  },
];

/** Clone the script lines so each scene's edits live independently in memory. */
export function initialScripts(): Record<string, Line[]> {
  return Object.fromEntries(
    SCENES.map((scene) => [scene.id, scene.lines.map((line) => ({ ...line, sounds: [...line.sounds] }))]),
  );
}
