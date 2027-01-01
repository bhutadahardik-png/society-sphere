import type { User } from '../../types';

/** The person's photo, or the first letter of their name. */
export function Avatar({ user, className = 'size-10' }: { user: User; className?: string }) {
  return user.photo
    ? <img src={user.photo} alt="" className={`${className} rounded-full border border-line object-cover`} />
    : <span aria-hidden className={`${className} grid place-items-center rounded-full bg-primary/12 font-bold text-primary`}>{user.name.trim().charAt(0).toUpperCase()}</span>;
}
