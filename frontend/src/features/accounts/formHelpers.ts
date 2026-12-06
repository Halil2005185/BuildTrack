// Shared by the account and company forms.

export const fieldClass = 'flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted [&_select]:h-10 [&_select]:w-full [&_select]:rounded-md [&_select]:border [&_select]:border-line [&_select]:bg-surface [&_select]:px-3 [&_select]:text-sm [&_select]:font-normal [&_select]:text-primary';

// A random, easy-to-type password, e.g. "kp7mx3rt9w".
export function generatePassword(): string {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789'; // no look-alikes like l/1 and o/0
  const random = new Uint32Array(10);
  crypto.getRandomValues(random);
  let password = '';
  for (const n of random) password += letters[n % letters.length];
  return password;
}
