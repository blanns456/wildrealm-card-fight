import type { HeroPortrait, SignatureCard, Skill } from './game';
import { CHAPTERS } from './story.ts';

const HERO_KEY = 'wildrealm-hero-skills';
const appearances: Record<Skill, { name: string; title: string; color: string }> = {
  venom:   { name: 'Venom',        title: 'Thorn',  color: '#9def41' },
  embers:  { name: 'Embers',       title: 'Ash',    color: '#ff6425' },
  tide:    { name: 'Healing Tide', title: 'Tide',   color: '#38e5e5' },
  trick:   { name: 'Feint',        title: 'Shade',  color: '#f05ac7' },
  roots:   { name: 'Regrowth',     title: 'Bloom',  color: '#32ca76' },
  eclipse: { name: 'Moonlight',    title: 'Moon',   color: '#bba0ff' },
  rally:   { name: 'Rally',        title: 'Steel',  color: '#ffe7aa' },
  flare:   { name: 'Sunfire',      title: 'Sun',    color: '#ffc33b' },
  frost:   { name: 'Frost',        title: 'Frost',  color: '#76c5ff' },
  drain:   { name: 'Life Drain',   title: 'Blood',  color: '#ef264e' }
};

const names = ['Ari', 'Kira', 'Samir', 'Elio', 'Mina', 'Tavi', 'Nia', 'Zev', 'Iris', 'Kian', 'Lumi', 'Ashe'];

export const HERO_SKILLS = CHAPTERS.map(({ signature }) => {
  const id = signature.skills[0];
  const description = id === 'eclipse' ? 'Restores 2 of your health.'
    : id === 'drain' ? 'Steals 2 health from your rival.'
    : signature.description;
  return { id, ...appearances[id], description, realm: signature.realm };
});

export type PlayerHero = SignatureCard & { art: HeroPortrait };

export function createHero(skills: readonly Skill[], seed = Math.floor(Math.random() * 0x100000000)): PlayerHero | null {
  if (skills.length !== 3 || new Set(skills).size !== 3) return null;
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return null;
  const picks = skills.map(id => HERO_SKILLS.find(skill => skill.id === id));
  const [first, second, third] = picks;
  if (!first || !second || !third) return null;
  return {
    id: 'custom-hero', realm: first.realm, cost: 0, attack: 3, health: 6,
    art: { seed, colors: [first.color, second.color, third.color], skill: first.id },
    name: `${names[seed % names.length]} ${second.title}${third.title.toLowerCase()}`,
    skills: [...skills],
    description: [first, second, third].map(skill => skill.name).join(' · ')
  };
}

export function loadHero(): PlayerHero | null {
  try {
    const saved = JSON.parse(localStorage.getItem(HERO_KEY) ?? 'null');
    if (Array.isArray(saved)) {
      const migrated = createHero(saved);
      if (migrated) saveHero(migrated);
      return migrated;
    }
    return Array.isArray(saved?.skills) ? createHero(saved.skills, saved.seed) : null;
  } catch {
    return null;
  }
}

export function saveHero(hero: PlayerHero): void {
  try {
    localStorage.setItem(HERO_KEY, JSON.stringify({ skills: hero.skills, seed: hero.art.seed }));
  } catch {
    // The hero remains available for this session.
  }
}
