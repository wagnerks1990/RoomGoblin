"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

test('Securly private pipe, page recovery and Eastern weekday schedule', {
  skip: process.platform !== 'linux' && 'Run with the supported Linux test runner',
}, () => {
  const result = spawnSync('python3', ['-m', 'unittest', 'discover', '-s', 'test', '-p', 'securly_kiosk_test.py'], {
    encoding: 'utf8', timeout: 30000,
  });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  const syntax = spawnSync('bash', ['-n', 'deploy/configure-securly-kiosk.sh'], { encoding: 'utf8' });
  assert.equal(syntax.status, 0, syntax.stderr);
});
