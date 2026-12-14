import type { NavItem } from '../interfaces/nav-item.interface';

/**
 * Main navigation, in the order of the maquettes « M2 » and « 02 ». `label` is
 * for the navbar, `shortLabel` for the tab bar. The statistics entry waits for
 * its V2 route: a tab leading nowhere is worse than no tab at all.
 *
 * `activeOptions` is stored rather than built in the template, where a fresh
 * literal on every check would make `routerLinkActive` recompute for nothing.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  {
    path: '/',
    label: 'Tableau de bord',
    shortLabel: 'Bord',
    // Speedometer: a half-circle dial and its needle.
    icon: 'M3.5 17.5a8.5 8.5 0 0 1 17 0M12 17.5l3.9-5.2',
    // The root path is a prefix of every other one.
    activeOptions: { exact: true },
  },
  {
    path: '/garage',
    label: 'Garage',
    shortLabel: 'Garage',
    // Car seen from the side: body, beltline and two wheels.
    icon:
      'M4 16.4V13.4L6.2 8.4A2 2 0 0 1 7.8 7.4H16.2A2 2 0 0 1 17.8 8.4L20 13.4V16.4' +
      'M5.2 13.4H18.8' +
      'M7 16.4a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0' +
      'M13.6 16.4a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0',
    // Stays active on a vehicle page, `/garage/:id`.
    activeOptions: { exact: false },
  },
];
