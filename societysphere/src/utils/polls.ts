import type { Row, User } from '../types';

type Voter = Pick<User, 'role' | 'flatId'>;

/** A poll with no "to" is for everyone. Otherwise "to" is a role or one flat. */
export const isPollFor = (poll: Row, user: Voter) =>
  !poll.to || poll.to === user.role || (user.role === 'resident' && poll.to === user.flatId);

/** One vote per flat; each staff role has one vote of its own. */
export const voterKey = (user: Voter) => (user.role === 'resident' ? user.flatId : user.role);
