import type { Card, SignatureCard, Unit } from './game';

export type RivalPreference = (card: Card, enemy: Unit | null, lane: number) => number;

export interface Chapter {
  title: string;
  rival: string;
  trait: string;
  portrait: string;
  signature: SignatureCard;
  scene: string;
  challenge: string;
  victory: string;
  defeat: string;
  preference: RivalPreference;
}

export const CHAPTERS: Chapter[] = [
  {
    title: 'The Silent Bell', rival: 'Pip', trait: 'Impulsive', portrait: 'pip',
    signature: {
      id: 'viper', name: 'Viper', realm: 'grove', art: 14, cost: 0, attack: 2, health: 5,
      skills: ['venom'], description: 'Every enemy creature loses 1 attack, down to zero.'
    },
    scene: 'At dawn, the bell that wakes the four lands falls silent. Pip is already halfway up the tower, chasing a thief.',
    challenge: 'Race you to the top! First one up gets to ask the questions.',
    victory: 'Fine, you win. Look at this little trail of ash. It goes straight to the forge!',
    defeat: 'Too slow! Come on, I’ll give you a head start this time.',
    preference: card => card.cost === 1 ? 5 : 0
  },
  {
    title: 'The Empty Forge', rival: 'Brasa', trait: 'Hotheaded', portrait: 'brasa',
    signature: {
      id: 'golem', name: 'Forge Titan', realm: 'ember', art: 15, cost: 0, attack: 3, health: 5,
      skills: ['embers'], description: 'Deals 1 damage to every enemy creature.'
    },
    scene: 'The forge is cold. Brasa holds a broken mold in the shape of the bell’s missing clapper.',
    challenge: 'Somebody stole my work and left me the blame. You want answers? Face my fiercest creatures.',
    victory: 'Look at the seal on the mold. The crown ordered a copy. Ask the ferryman who picked it up.',
    defeat: 'Still standing? Good. I’ve got plenty of sparks left.',
    preference: card => card.effect === 'damage' ? 6 : 0
  },
  {
    title: 'The Last Ferry', rival: 'Neris', trait: 'Protective', portrait: 'neris',
    signature: {
      id: 'elemental', name: 'Tide Warden', realm: 'tide', art: 16, cost: 0, attack: 3, health: 6,
      skills: ['tide'], description: 'Restores 2 health to every allied creature, including itself.'
    },
    scene: 'A boat full of sleeping villagers drifts across Moonwater. Neris guards the only way aboard.',
    challenge: 'I promised to keep them safe. Show me you can hold the crossing while I tend to the sick.',
    victory: 'They fell asleep when the false bell rang. A fox carried it into Mosswood. Take my boat.',
    defeat: 'Rest a moment. I’ll hold the crossing until you’re ready.',
    preference: card => card.effect === 'heal' ? 7 : 0
  },
  {
    title: 'Two Copies', rival: 'Vix', trait: 'Mischievous', portrait: 'vix',
    signature: {
      id: 'fox', name: 'Mirage Fox', realm: 'grove', art: 17, cost: 0, attack: 3, health: 5,
      skills: ['trick'], description: 'Deals 2 direct damage when blocked.'
    },
    scene: 'Two iron clappers hang from an oak. A fox darts between the branches, tapping each with a twig.',
    challenge: 'Catch me in an open lane and I’ll tell you which one sings the truth.',
    victory: 'Both are copies! I stole them before the King could ring the bell twice. Alder has the real one. Follow the roots.',
    defeat: 'You’re watching my tail again. Try watching the gaps.',
    preference: (card, enemy) => !card.effect && !enemy ? 5 : 0
  },
  {
    title: 'The Old Oath', rival: 'Alder', trait: 'Stubborn', portrait: 'alder',
    signature: {
      id: 'ent', name: 'Oathroot', realm: 'grove', art: 18, cost: 0, attack: 3, health: 8,
      skills: ['roots'], description: 'Restores 3 of its own health.'
    },
    scene: 'Alder has grown his roots around the road to the palace. The true clapper glints beneath his bark.',
    challenge: 'I swore to guard this iron until the land itself could move me. Plant your feet.',
    victory: 'My oath is kept. Take the clapper to the seer. She remembers why the King fears the dawn.',
    defeat: 'A shallow root soon gives way. Stand firm and try again.',
    preference: card => (card.health ?? 0) * 0.9
  },
  {
    title: 'A Debt of Sleep', rival: 'Selene', trait: 'Calculating', portrait: 'selene',
    signature: {
      id: 'witch', name: 'Moon Oracle', realm: 'tide', art: 19, cost: 0, attack: 3, health: 6,
      skills: ['eclipse'], description: 'Restores 2 health to Selene.'
    },
    scene: 'Selene lays a map of the four lands on the water. Every sleeping village shines like a star.',
    challenge: 'One ring for sleep. Two for silence forever. Show me you can count the cost of every move.',
    victory: 'The King lost his daughter at sunrise. He means to keep the world asleep so he can dream of her.',
    defeat: 'You spent too much on that first move. Count again.',
    preference: (card, enemy) => card.effect === 'damage' && enemy && enemy.health <= card.amount! ? 8 : 0
  },
  {
    title: 'The Broken Gate', rival: 'Rook', trait: 'Honorable', portrait: 'rook',
    signature: {
      id: 'beetle', name: 'Iron Herald', realm: 'grove', art: 20, cost: 0, attack: 4, health: 6,
      skills: ['rally'], description: 'Gives every other allied creature +1 attack.'
    },
    scene: 'The palace gate lies in splinters. Rook, the last guard on duty, lowers his spear across the road.',
    challenge: 'My king gave me an order. Meet me face to face and earn your passage.',
    victory: 'You have my word and my spear. The princess left a letter in the rookery. Find it.',
    defeat: 'Pick up your cards. I’ll wait until you’re ready.',
    preference: (card, enemy) => !card.effect && enemy ? 6 : 0
  },
  {
    title: 'A Letter in Ash', rival: 'Sola', trait: 'Proud', portrait: 'sola',
    signature: {
      id: 'phoenix', name: 'Sunwing', realm: 'ember', art: 21, cost: 0, attack: 5, health: 5,
      skills: ['flare'], description: 'Deals 3 extra damage to its blocker.'
    },
    scene: 'Sola circles the rookery with a sealed letter in her talons. The paper is beginning to burn.',
    challenge: 'Only the strongest may carry her last words. Show me a strike worthy of the sky!',
    victory: 'She wrote, “Father, when you miss me, wake the whole valley. I want to hear them sing.”',
    defeat: 'Higher! Surely you have a stronger creature than that.',
    preference: card => (card.attack ?? 0) * 1.3
  },
  {
    title: 'The Bell Tower', rival: 'Orin', trait: 'Meticulous', portrait: 'orin',
    signature: {
      id: 'wolf', name: 'Clockfang', realm: 'tide', art: 22, cost: 0, attack: 4, health: 7,
      skills: ['frost'], description: 'Reduces its blocker’s attack to zero.'
    },
    scene: 'Orin is fitting the false clapper into the tower bell. He pauses to measure the gap one last time.',
    challenge: 'Four lanes, four perfect notes. I can hear a mistake before you make it.',
    victory: 'The princess wrote that? Give me the true clapper. I’ll fit it while you keep the King busy.',
    defeat: 'Your timing was off by a beat. Start again.',
    preference: (card, enemy, lane) => !card.effect && !enemy && lane === 3 ? 8 : 0
  },
  {
    title: 'The First Song', rival: 'The Hollow King', trait: 'Resolute', portrait: 'hollow-king',
    signature: {
      id: 'golem', name: 'Dread Knight', realm: 'ember', art: 23, cost: 0, attack: 5, health: 7,
      skills: ['drain'], description: 'Steals 2 health from you for the Hollow King.'
    },
    scene: 'The King reaches for the bell rope. You hold out his daughter’s letter as Orin climbs into the rafters.',
    challenge: 'I know her handwriting. I know what she asked. But I will fight for one more night with her.',
    victory: 'The King lets go. Orin rings the true bell and the valley wakes. From the ferry comes a single voice. The King joins in, and soon all four lands are singing.',
    defeat: 'The dream is fading. If you still have her letter, read it to me again.',
    preference: (card, enemy) => !card.effect && !enemy ? 2 * (card.attack ?? 0) : 0
  }
];

const PROGRESS_KEY = 'wildrealm-story-cleared';

export function clearedChapters(): number {
  try {
    const count = Number(localStorage.getItem(PROGRESS_KEY));
    if (Number.isInteger(count) && count >= 0 && count <= CHAPTERS.length) return count;
  } catch {
    // Storage may be unavailable in private browsing.
  }
  return 0;
}

export function saveProgress(count: number): void {
  try {
    localStorage.setItem(PROGRESS_KEY, String(count));
  } catch {
    // The current session can still continue.
  }
}
