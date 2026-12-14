/** One entry of the main navigation, shared by the navbar and the tab bar. */
export interface NavItem {
  readonly path: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly icon: string;
  readonly activeOptions: { exact: boolean };
}
