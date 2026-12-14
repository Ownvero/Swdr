import type { Project } from '../model';
import type { Character } from './series-model';

export const castingStatuses = ['Provisional', 'Shortlisted', 'Confirmed', 'Dream', 'Former'] as const;
export const portraitRights = ['Own work', 'Licensed', 'Permission granted'] as const;
export const biographyFields = [
  'Goal', 'Fear', 'Flaw', 'Internal conflict', 'External conflict', 'Secret', 'Backstory', 'Stakes', 'Development'
] as const;
export type Biography = Partial<Record<typeof biographyFields[number], string>>;
export interface Performer {
  id: string;
  name: string;
  /** Production catalogue id, assigned only on explicit selection. */
  personId?: string;
}
export interface CastingAssignment {
  id: string;
  performerId: string;
  status: typeof castingStatuses[number];
  /** E.g. childhood, flashback, season or understudy. */
  part: string;
}
export interface Portrait {
  assetId: string;
  kind: 'Character' | 'Headshot' | 'Reference';
  performerId?: string;
  rights: typeof portraitRights[number];
  sourceUrl: string;
  credit: string;
  selectedAt: string;
  preferred?: boolean;
  crop: { x: number; y: number; zoom: number };
}
/** Stored with its character so approved snapshots never resolve to a recast performer. */
export interface Casting {
  performers: Performer[];
  assignments: CastingAssignment[];
  portraits: Portrait[];
}

export const emptyCasting = (): Casting => ({ performers: [], assignments: [], portraits: [] });

export function credits(character: Pick<Character, 'casting'>) {
  const casting = character.casting;
  if (!casting) return [];
  return casting.assignments.flatMap(assignment => {
    const performer = casting.performers.find(item => item.id === assignment.performerId);
    return performer ? [{ ...assignment, performer }] : [];
  });
}

export function castingLabel(character: Pick<Character, 'casting'>): string {
  return credits(character).filter(item => item.status !== 'Former')
    .map(({ performer, status, part }) => [performer.name, status === 'Dream' ? 'Dream casting' : status, part].filter(Boolean).join(' · '))
    .join(' / ') || 'Uncast';
}

/** Scope projections never include undated casting, notes, photos or character development. */
export function audienceCharacter(character: Character): Character {
  const { id, source, name, billing } = character;
  const aliases = character.aliases.filter(alias => alias.toLocaleLowerCase('en-GB') === name.split(/\s+/)[0].toLocaleLowerCase('en-GB'));
  return { id, source, name, billing, avatarDesign: character.avatarDesign, role: '', aliases, motivation: '', conflict: '' };
}

export type PortraitSource = Pick<Character, 'photoAssetId' | 'portraitUrl' | 'casting'>;
export const localImage = (url?: string) => url && /^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(url) ? url : undefined;

/** No name matching, remote URLs or silently chosen production photos. */
export function selectedPortrait(project: Project, character: PortraitSource) {
  const asset = (id?: string) => id && localImage(project.assets.find(item => item.id === id)?.dataUrl);
  const legacy = asset(character.photoAssetId) || localImage(character.portraitUrl);
  const portraits = character.casting?.portraits ?? [];
  const assigned = credits(character);
  const usable = (portrait: Portrait) => portraitRights.includes(portrait.rights)
    && (portrait.kind !== 'Headshot' || assigned.some(a => a.performerId === portrait.performerId && a.status !== 'Former'));
  const preferred = portraits.find(portrait => portrait.preferred && usable(portrait));
  const preferredUrl = asset(preferred?.assetId);
  if (preferred && preferredUrl) return { url: preferredUrl, portrait: preferred };
  for (const kind of ['Character', 'Headshot', 'Reference'] as const) {
    for (const portrait of portraits) {
      if (portrait.kind !== kind || !usable(portrait)) continue;
      const url = asset(portrait.assetId);
      if (url) return { url, portrait };
    }
    if (kind === 'Character' && legacy) return { url: legacy, portrait: undefined };
  }
  return undefined;
}

export function validCreditUrl(url: string) {
  if (!url) return true;
  try {
    const source = new URL(url);
    return (source.protocol === 'https:' || source.protocol === 'http:') && !source.username && !source.password;
  } catch {
    return false;
  }
}

/** Only validate the optional additions. Pre-existing character files remain readable. */
export function validateCharacterAdditions(character: Character, assets: ReadonlySet<string>) {
  const invalid = () => { throw new Error('Invalid casting, biography or portrait record. Check the selected performer, credit and local image.'); };
  const { casting, biography, avatarDesign } = character;
  if (avatarDesign !== undefined && (!Number.isSafeInteger(avatarDesign) || avatarDesign < 1 || avatarDesign > 10000)) invalid();
  if (biography !== undefined && (!biography || typeof biography !== 'object' || Array.isArray(biography)
    || Object.values(biography).some(value => typeof value !== 'string'))) invalid();
  if (casting === undefined) return;
  if (!casting || !Array.isArray(casting.performers) || !Array.isArray(casting.assignments) || !Array.isArray(casting.portraits)) invalid();
  const ids = new Set<string>();
  for (const actor of casting.performers) {
    if (!actor || !actor.id || typeof actor.id !== 'string' || ids.has(actor.id) || typeof actor.name !== 'string' || !actor.name.trim()
      || (actor.personId !== undefined && typeof actor.personId !== 'string')) invalid();
    ids.add(actor.id);
  }
  const links = new Set<string>();
  for (const link of casting.assignments) {
    if (!link || !ids.has(link.performerId) || !link.id || typeof link.id !== 'string' || links.has(link.id)
      || !castingStatuses.includes(link.status) || typeof link.part !== 'string') invalid();
    links.add(link.id);
  }
  if (casting.portraits.filter(item => item?.preferred).length > 1) invalid();
  for (const photo of casting.portraits) {
    if (!photo || (photo.preferred !== undefined && typeof photo.preferred !== 'boolean') || !assets.has(photo.assetId) || !portraitRights.includes(photo.rights)
      || !['Character', 'Headshot', 'Reference'].includes(photo.kind) || (photo.kind === 'Headshot' && !ids.has(photo.performerId ?? ''))
      || typeof photo.sourceUrl !== 'string' || !validCreditUrl(photo.sourceUrl) || typeof photo.credit !== 'string'
      || typeof photo.selectedAt !== 'string' || !Number.isFinite(Date.parse(photo.selectedAt)) || !photo.crop
      || ![photo.crop.x, photo.crop.y].every(n => Number.isFinite(n) && n >= 0 && n <= 100)
      || !Number.isFinite(photo.crop.zoom) || photo.crop.zoom < 1 || photo.crop.zoom > 3) invalid();
  }
}
