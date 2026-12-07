export const LOCK_ACCOUNT_NAME = 'Tanvir Raj Nabil';
const SESSION_UNLOCK_KEY = 'operix_session_unlocked_v1';

// Expected credential hash check for client-side lock
const EXPECTED_PASS_BYTES = [110, 97, 98, 105, 108, 48, 48, 98];

export function verifyLoginPassword(input: string): boolean {
  if (!input || input.length !== EXPECTED_PASS_BYTES.length) return false;
  let match = 0;
  for (let i = 0; i < EXPECTED_PASS_BYTES.length; i += 1) {
    match |= input.charCodeAt(i) ^ EXPECTED_PASS_BYTES[i];
  }
  return match === 0;
}

export function isSessionUnlocked(): boolean {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_UNLOCK_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSessionUnlocked(unlocked: boolean): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (unlocked) {
      sessionStorage.setItem(SESSION_UNLOCK_KEY, 'true');
    } else {
      sessionStorage.removeItem(SESSION_UNLOCK_KEY);
    }
  } catch {
    // ignore
  }
}
