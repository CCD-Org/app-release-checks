// Logika kontroli (bez zaleznosci od Forge - testowana przez node --test).
// Cykl QMetry przypisany do wydania konwencja platformy: nazwa konczy sie "(KLUCZ-RELEASE)",
// rodzaj kontroli z poczatku nazwy, np. "Security CCD - R-2027-03-16 (CCD-17)", "BP01 Order-to-Cash - ... (RM-4)".

export const CHECKS = [
  { key: 'regression', label: 'Regression', test: (n) => /^BP\d+\s/.test(n) },
  { key: 'uat', label: 'UAT (E2E)', test: (n) => n.startsWith('E2E ') },
  { key: 'functional', label: 'Functional', test: (n) => n.startsWith('Functional ') },
  { key: 'automated', label: 'Automated', test: (n) => n.startsWith('Automated ') },
  { key: 'compatibility', label: 'Compatibility', test: (n) => n.startsWith('Compatibility ') },
  { key: 'performance', label: 'Performance', test: (n) => n.startsWith('Performance ') },
  { key: 'security', label: 'Security', test: (n) => n.startsWith('Security ') },
];

const FAILED = new Set(['Fail', 'Blocked']);

// Link do cyklu w QMetry (aplikacja QMetry w Jira na tej stronie: id aplikacji / srodowiska), sciezka wzgledna.
export const CYCLE_URL = '/jira/apps/8b7b816c-2b85-4e73-ae22-aa0e6f0407ec/53926dc7-47de-4878-9fc2-5033dde60120'
  + '/TestCycleDetail/{cycleId}?projectId={projectId}&projectKey={projectKey}';

/** Link do cyklu QMetry: {projectKey}, {projectId}, {cycleKey}, {cycleId} w CYCLE_URL. */
export function cycleUrl(project, cycle, template = CYCLE_URL) {
  const v = { projectKey: project.key, projectId: project.id, cycleKey: cycle.key, cycleId: cycle.id };
  return template.replace(/\{(\w+)\}/g, (m, k) => encodeURIComponent(v[k] ?? ''));
}

/** Cykle kontroli -> [{key, url}] posortowane po kluczu (CCD-TR-2 przed CCD-TR-10). */
export function cycleLinks(project, cycles, template = CYCLE_URL) {
  const num = (k) => Number(/(\d+)$/.exec(k)?.[1] || 0);
  return [...cycles].sort((a, b) => num(a.key) - num(b.key)).map((c) => ({ key: c.key, url: cycleUrl(project, c, template) }));
}

export function releaseKeyOf(summary) {
  const m = /\(([A-Z][A-Z0-9]+-\d+)\)\s*$/.exec(summary || '');
  return m ? m[1] : null;
}

export function checkOf(summary) {
  const c = CHECKS.find((x) => x.test(summary || ''));
  return c ? c.key : null;
}

/** Cykle projektu -> { KLUCZ-RELEASE: { kontrola: [cykl] } } */
export function groupCycles(cycles) {
  const out = {};
  for (const c of cycles) {
    const rel = releaseKeyOf(c.summary);
    const chk = checkOf(c.summary);
    if (!rel || !chk) continue;
    ((out[rel] ??= {})[chk] ??= []).push(c);
  }
  return out;
}

/** Podsumowania wykonan cykli ([{executionResult: {name}, count}]) -> liczniki. */
export function aggregate(summaries) {
  const t = { cycles: summaries.length, total: 0, pass: 0, fail: 0, notRun: 0, other: 0 };
  for (const rows of summaries) {
    for (const r of rows || []) {
      const name = r.executionResult?.name;
      const n = r.count || 0;
      t.total += n;
      if (name === 'Pass') t.pass += n;
      else if (FAILED.has(name)) t.fail += n;
      else if (name === 'Not Executed') t.notRun += n;
      else t.other += n;
    }
  }
  return t;
}

/** Znacznik jak na tablicy kontroli: zielony 100 %, czerwony gdy Fail, niebieski w trakcie, szary bez planu. */
export function badge(t, cycleKeys = []) {
  if (!t.cycles || !t.total) return { text: 'No Test Plan', appearance: 'default', tip: 'Brak cyklu testow dla tego wydania', total: 0 };
  const pct = Math.floor((t.pass * 100) / t.total);
  const tip = `Pass ${t.pass} / ${t.total}` + (t.fail ? ` - Fail ${t.fail}` : '') + (t.notRun ? ` - Not Executed ${t.notRun}` : '')
    + (cycleKeys.length ? ` (${cycleKeys.join(', ')})` : '');
  if (t.fail) return { text: `${pct} %`, appearance: 'removed', tip, total: t.total };
  if (t.pass === t.total) return { text: '100 %', appearance: 'success', tip, total: t.total };
  return { text: `${pct} %`, appearance: 'inprogress', tip, total: t.total };
}

/** Kolumny: kontrole z cyklami w ktorymkolwiek wydaniu (brak cykli w projekcie -> wszystkie, szare). */
export function columns(rows) {
  const used = CHECKS.filter((c) => rows.some((r) => r.checks[c.key].total > 0));
  return (used.length ? used : CHECKS).map(({ key, label }) => ({ key, label }));
}
