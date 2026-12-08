import bcrypt from 'bcrypt';

const COST = 12;

// Compared against when the email doesn't exist, so a login for an unknown account
// takes about as long as one with a wrong password.
let dummyHash;

export function hashPassword(plain) {
  return bcrypt.hash(plain, COST);
}

export async function verifyPassword(plain, hash) {
  if (!hash) {
    dummyHash ??= await bcrypt.hash('timing-equaliser', COST);
    await bcrypt.compare(plain, dummyHash);
    return false;
  }
  return bcrypt.compare(plain, hash);
}
