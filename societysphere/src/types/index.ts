export type Role = 'secretary' | 'treasurer' | 'committee' | 'watchman' | 'resident';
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
  /** Small JPEG data URL. */
  photo?: string;
  flatId?: string;
  status: 'active' | 'pending' | 'inactive';
}

/** A record in the mock store. A real backend would return the same shapes. */
export type Row = { id: string; [key: string]: any };

export type Collection =
  | 'users' | 'flats' | 'residents' | 'family' | 'bills' | 'payments' | 'complaints'
  | 'visitors' | 'expenses' | 'notices' | 'notifications'
  | 'bookings' | 'polls' | 'parking' | 'documents'
  | 'me';

export type Database = Record<Collection, Row[]>;
