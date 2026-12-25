import directory from '../../../projects/space-mission/study-entry/directory.json';
import spacecraft from '../../../projects/space-mission/study-entry/craft-directory.json';

export const SPACE_DIRECTORY = directory;
export const SPACECRAFT_DIRECTORY = spacecraft;

export function spaceEntryHref(id: string): string {
  return '/projects/space-exploration?' + new URLSearchParams({ entry: id, welcome: '0' }).toString();
}

export function spaceEntryTitle(id: string | undefined): string | undefined {
  return directory.flatMap((group) => group.entries).find((entry) => entry.id === id)?.title
    ?? spacecraft.groups.flatMap((group) => group.entries).find((entry) => entry.id === id)?.name;
}
