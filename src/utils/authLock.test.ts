import test from 'node:test';
import assert from 'node:assert/strict';
import { LOCK_ACCOUNT_NAME, verifyLoginPassword } from './authLock';

test('LOCK_ACCOUNT_NAME matches Tanvir Raj Nabil', () => {
  assert.equal(LOCK_ACCOUNT_NAME, 'Tanvir Raj Nabil');
});

test('verifyLoginPassword accepts exact password and rejects blank or wrong inputs', () => {
  assert.equal(verifyLoginPassword('nabil00b'), true);
  assert.equal(verifyLoginPassword(''), false);
  assert.equal(verifyLoginPassword('nabil00B'), false);
  assert.equal(verifyLoginPassword('wrongpass'), false);
});
