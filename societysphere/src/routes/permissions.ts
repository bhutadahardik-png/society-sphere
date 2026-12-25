import type { Role } from '../types';

/** M = manage, O = own records / own actions, V = view only */
export type Access = 'M' | 'O' | 'V';

export const roleSlug: Record<Role, string> = {
  secretary: 'secretary', treasurer: 'treasurer', committee: 'committee', watchman: 'watchman', resident: 'resident',
};
export const roles = Object.keys(roleSlug) as Role[];

const A = (secretary?: Access, treasurer?: Access, committee?: Access, watchman?: Access, resident?: Access) =>
  ({ secretary, treasurer, committee, watchman, resident }) as Partial<Record<Role, Access>>;
const _ = undefined;

export const matrix = {
  visitors: A('V', _, 'V', 'M', 'O'),
  society: A('M', _, 'V', 'V'),
  residents: A('M', 'V', 'V', 'V', 'O'),
  maintenance: A('V', 'M', 'V', _, 'O'),
  finance: A('M', 'M', 'V', _, 'V'),
  complaints: A('M', 'O', 'M', 'O', 'O'),
  notices: A('M', 'V', 'M', 'V', 'V'),
  bookings: A('M', _, 'V', _, 'O'),
  polls: A('M', 'O', 'M', 'O', 'O'),
  parking: A('M', 'V', 'V', 'V'),
  documents: A('M', 'M', 'M', _, 'V'),
  championship: A('V', 'V', 'V', 'V', 'V'),
  emergency: A('V', 'V', 'V', 'V', 'V'),
  notifications: A('O', 'O', 'O', 'O', 'O'),
  settings: A('O', 'O', 'O', 'O', 'O'),
};

export type ModuleKey = keyof typeof matrix;
export const accessFor = (role: Role, module: string): Access | undefined => matrix[module as ModuleKey]?.[role];
export const modulesFor = (role: Role) => (Object.keys(matrix) as ModuleKey[]).filter((m) => matrix[m][role]);
