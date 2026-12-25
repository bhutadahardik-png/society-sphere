import type { Row, User } from '../types';

export const myNotifications = (all: Row[], user: User) =>
  all.filter((n) => n.to === user.role && (!n.flatId || user.role !== 'resident' || n.flatId === user.flatId));
