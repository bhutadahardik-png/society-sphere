import type { Role } from '../types';

/** M = manage, O = own records / own actions, V = view only */
export type Access = 'M' | 'O' | 'V';

export const roleSlug: Record<Role, string> = {
  superAdmin: 'super-admin', admin: 'society-admin', resident: 'resident', security: 'security', staff: 'staff', accountant: 'accountant',
};
export const roles = Object.keys(roleSlug) as Role[];

const A = (superAdmin?: Access, admin?: Access, resident?: Access, security?: Access, staff?: Access, accountant?: Access) =>
  ({ superAdmin, admin, resident, security, staff, accountant }) as Partial<Record<Role, Access>>;
const _ = undefined;

export const matrix = {
  societies: A('M'),
  users: A('M'),
  society: A(_, 'M', 'O', 'V', _, 'V'),
  residents: A(_, 'M', 'O', 'V', _, 'V'),
  maintenance: A(_, 'M', 'O', _, _, 'M'),
  finance: A(_, 'M', 'V', _, _, 'M'),
  complaints: A(_, 'M', 'O', _, 'O'),
  visitors: A(_, 'V', 'O', 'M'),
  parking: A(_, 'M', 'O', 'M'),
  facilities: A(_, 'M', 'O', _, _, 'V'),
  staff: A(_, 'M', _, _, 'O', 'V'),
  vendors: A(_, 'M', _, _, _, 'M'),
  notices: A('M', 'M', 'V', 'V', 'V', 'V'),
  polls: A(_, 'M', 'O'),
  documents: A(_, 'M', 'V', _, _, 'V'),
  emergencies: A(_, 'M', 'V', 'M', 'V', 'V'),
  'domestic-help': A(_, 'M', 'O', 'M'),
  utilities: A(_, 'M', 'V', _, _, 'M'),
  move: A(_, 'M', 'O', 'V'),
  events: A(_, 'M', 'O', _, _, 'V'),
  'ev-charging': A(_, 'M', 'O', _, _, 'V'),
  analytics: A('M', 'M', _, _, _, 'M'),
  notifications: A('O', 'O', 'O', 'O', 'O', 'O'),
  activity: A('M', 'V', _, _, _, 'V'),
  settings: A('M', 'M', 'O', 'O', 'O', 'O'),
};

export type ModuleKey = keyof typeof matrix;
export const accessFor = (role: Role, module: string): Access | undefined => matrix[module as ModuleKey]?.[role];
export const modulesFor = (role: Role) => (Object.keys(matrix) as ModuleKey[]).filter((m) => matrix[m][role]);
