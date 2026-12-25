export type Role = 'superAdmin' | 'admin' | 'resident' | 'security' | 'staff' | 'accountant';
export type Lang = 'en' | 'hi' | 'mr';
/** Sample content is stored in three languages; text typed by users stays as typed. */
export type Text = string | { en: string; hi: string; mr: string };

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  phone: string;
  flatId?: string;
  status: 'active' | 'pending' | 'inactive';
}

/** A record in the mock store. A real backend would return the same shapes. */
export type Row = { id: string; [key: string]: any };

export type Collection =
  | 'users' | 'societies' | 'flats' | 'residents' | 'family' | 'bills' | 'payments' | 'complaints'
  | 'visitors' | 'parking' | 'facilities' | 'bookings' | 'staff' | 'attendance' | 'leaves' | 'tasks'
  | 'vendors' | 'invoices' | 'expenses' | 'budgets' | 'notices' | 'polls' | 'documents' | 'alerts'
  | 'contacts' | 'helpers' | 'helpLogs' | 'tankers' | 'utilities' | 'moves' | 'events' | 'chargers'
  | 'charging' | 'notifications' | 'activity';

export type Database = Record<Collection, Row[]>;
