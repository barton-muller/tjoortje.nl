import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { checkValue, decryptJson, deriveBits, encryptJson, importKey } from '../src/crypto';



test('encrypt/decrypt roundtrip; wrong secret fails', async () => {
  const key = await importKey(await deriveBits('geheim wachtwoord'));
  const sealed = await encryptJson(key, { name: 'Zoë', text: 'ä ✓' });
  expect(JSON.stringify(sealed)).not.toContain('Zoë');
  expect(await decryptJson(key, sealed)).toEqual({ name: 'Zoë', text: 'ä ✓' });
  const wrong = await importKey(await deriveBits('verkeerd'));
  await expect(decryptJson(wrong, sealed)).rejects.toThrow();
  await expect(decryptJson(key, { v: 1, iv: 'x' })).rejects.toThrow();
});

test('tools/set_forum_password.py derives the same check value as the browser code', async () => {
  const py = execFileSync('python3', ['-c', 'import sys; sys.path.insert(0,"tools"); import set_forum_password as s; print(s.check_value(" geheim wachtwoord "))'], { encoding: 'utf8' }).trim();
  expect(await checkValue(await deriveBits('geheim wachtwoord'))).toBe(py);
});
