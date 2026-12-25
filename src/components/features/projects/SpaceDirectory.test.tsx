import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SpaceDirectory } from './SpaceDirectory';
import { SPACECRAFT_DIRECTORY, SPACE_DIRECTORY, spaceEntryHref, spaceEntryTitle } from '@/lib/projects/space-directory';

describe('Space project directory', () => {
  it('separates experiments, missions, spacecraft and reference tools at the first screen', () => {
    render(<SpaceDirectory />);
    const experiments = screen.getByRole('region', { name: 'Experiments' });
    expect(within(experiments).getByRole('link', { name: /Spacetime curvature/ })).toHaveAttribute('href', spaceEntryHref('spacetime-curvature'));
    expect(within(experiments).getByRole('link', { name: /3D space fabric/ })).toHaveAttribute('href', spaceEntryHref('3d-space-fabric'));
    const missions = screen.getByRole('region', { name: 'Missions & journeys' });
    expect(within(missions).getByRole('link', { name: /Journey to Mars/ })).toHaveAttribute('href', spaceEntryHref('journey-mars'));
    expect(screen.getByRole('region', { name: 'Spacecraft & mission maps' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Reference & classroom' })).toBeTruthy();
  });

  it('searches the real mission catalogue and returns direct links', () => {
    render(<SpaceDirectory />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Voyager 1' } });
    const craft = screen.getByRole('link', { name: /^Voyager 1 / });
    expect(craft).toHaveAttribute('href', spaceEntryHref('craft:voyager-1'));
    expect(screen.queryByRole('region', { name: 'Experiments' })).toBeNull();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'no-possible-match-123' } });
    expect(screen.getByRole('status')).toHaveTextContent('0 matching options');
  });

  it('uses distinct, resolvable IDs for all existing cards', () => {
    const activities = SPACE_DIRECTORY.flatMap((group) => group.entries);
    const craft = SPACECRAFT_DIRECTORY.groups.flatMap((group) => group.entries);
    const ids = [...activities.map((item) => item.id), ...craft.map((item) => item.id)];
    expect(new Set(ids).size).toBe(ids.length);
    expect(craft).toHaveLength(133);
    expect(ids.every((id) => !!spaceEntryTitle(id))).toBe(true);
    expect(spaceEntryTitle('not-a-real-entry')).toBeUndefined();
  });
});
