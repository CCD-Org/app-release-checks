import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, badge, checkOf, columns, cycleLinks, cycleUrl, groupCycles, releaseKeyOf, CHECKS } from '../src/lib/checks.js';

const S = (pass, fail = 0, notRun = 0) => [
  { executionResult: { name: 'Pass' }, count: pass },
  { executionResult: { name: 'Fail' }, count: fail },
  { executionResult: { name: 'Not Executed' }, count: notRun },
];

test('nazwa cyklu -> wydanie i kontrola (konwencja platformy)', () => {
  assert.equal(releaseKeyOf('Security CCD - R-2027-03-16 (CCD-17)'), 'CCD-17');
  assert.equal(releaseKeyOf('Security CCD2 - R-2027-03-16 (CCD2-5)'), 'CCD2-5');
  assert.equal(releaseKeyOf('bez wydania'), null);
  assert.equal(checkOf('BP01 Order-to-Cash - R-2027-03-16 (RM-4)'), 'regression');
  assert.equal(checkOf('E2E CCD - R-2027-03-16 (CCD-17)'), 'uat');
  assert.equal(checkOf('Compatibility - R-2027-03-16 (RM-4)'), 'compatibility');
  assert.equal(checkOf('Smoke - x (CCD-1)'), null);
});

test('grupowanie cykli po wydaniu i kontroli', () => {
  const g = groupCycles([
    { key: 'RM-TR-12', summary: 'BP01 Order-to-Cash - R-2027-03-16 (RM-4)' },
    { key: 'RM-TR-13', summary: 'BP02 Customer Onboarding - R-2027-03-16 (RM-4)' },
    { key: 'RM-TR-16', summary: 'Security - R-2027-03-16 (RM-4)' },
    { key: 'X', summary: 'cos innego' },
  ]);
  assert.deepEqual(Object.keys(g), ['RM-4']);
  assert.equal(g['RM-4'].regression.length, 2);
});

test('znaczniki: 100 % zielony, Fail czerwony, w trakcie niebieski, brak planu szary', () => {
  assert.equal(badge(aggregate([S(4)])).appearance, 'success');
  assert.equal(badge(aggregate([S(4)])).text, '100 %');
  const red = badge(aggregate([S(1, 3)]), ['CCD-TR-10']);
  assert.deepEqual([red.appearance, red.text], ['removed', '25 %']);
  assert.match(red.tip, /Fail 3.*CCD-TR-10/);
  assert.deepEqual([badge(aggregate([S(2, 0, 4)])).appearance, badge(aggregate([S(2, 0, 4)])).text], ['inprogress', '33 %']);
  assert.deepEqual([badge(aggregate([])).appearance, badge(aggregate([])).text], ['default', 'No Test Plan']);
  assert.equal(aggregate([S(2), S(1, 1)]).total, 4);   // kilka cykli jednej kontroli (np. BP01..BP03) sumowane
});

test('kolumny tylko dla kontroli z cyklami', () => {
  const none = { total: 0 };
  const row = (sec) => ({ checks: Object.fromEntries(CHECKS.map((c) => [c.key, c.key === 'security' ? sec : none])) });
  assert.deepEqual(columns([row({ total: 4 })]).map((c) => c.key), ['security']);
  assert.equal(columns([row(none)]).length, CHECKS.length);
});

test('cycle links: template filled and sorted by cycle number', () => {
  const tpl = '/q?project={projectKey}&pid={projectId}#/TestCycle/{cycleKey}?id={cycleId}';
  assert.equal(cycleUrl({ key: 'CCD', id: '10004' }, { key: 'CCD-TR-10', id: 77 }, tpl),
    '/q?project=CCD&pid=10004#/TestCycle/CCD-TR-10?id=77');
  const links = cycleLinks({ key: 'RM', id: 1 }, [{ key: 'RM-TR-10', id: 2 }, { key: 'RM-TR-2', id: 3 }], tpl);
  assert.deepEqual(links.map((l) => l.key), ['RM-TR-2', 'RM-TR-10']);
});

test('default cycle link opens QMetry TestCycleDetail on this site', () => {
  assert.equal(cycleUrl({ key: 'CCD', id: 10004 }, { key: 'CCD-TR-10', id: '0RYUZ9Ls9V' }),
    '/jira/apps/8b7b816c-2b85-4e73-ae22-aa0e6f0407ec/53926dc7-47de-4878-9fc2-5033dde60120'
    + '/TestCycleDetail/0RYUZ9Ls9V?projectId=10004&projectKey=CCD');
});
