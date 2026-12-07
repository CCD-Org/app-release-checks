import Resolver from '@forge/resolver';
import api, { route, fetch } from '@forge/api';
import { CHECKS, aggregate, badge, columns, cycleLinks, groupCycles } from './lib/checks';

const QMETRY = 'https://eu-qtm4j-cloud.qmetry.com/rest/api/latest';
const ORG_PROJECT = 'RM';   // w projekcie organizacji wydaniem jest Epik
const MAX_RELEASES = 25;

const resolver = new Resolver();

async function qmetry(path, body) {
  const res = await fetch(`${QMETRY}${path}`, {
    method: 'POST',
    headers: { apiKey: process.env.QMETRY_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`QMetry ${path.split('?')[0]}: HTTP ${res.status}`);
  return res.json();
}

async function projectCycles(projectId) {
  const out = [];
  for (let startAt = 0; ; ) {
    const page = await qmetry(`/testcycles/search?maxResults=100&startAt=${startAt}&fields=id,key,summary`,
      { filter: { projectId: Number(projectId) } });
    out.push(...page.data);
    startAt += page.data.length;
    if (!page.data.length || startAt >= page.total) return out;
  }
}

async function inBatches(items, size, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  return out;
}

resolver.define('getReleaseChecks', async ({ context }) => {
  const { key, id } = context.extension.project;
  const type = key === ORG_PROJECT ? 'Epic' : 'Release';
  const jql = `project = "${key}" AND issuetype = "${type}" ORDER BY duedate DESC, created DESC`;
  const res = await api.asUser().requestJira(
    route`/rest/api/3/search/jql?jql=${jql}&maxResults=${MAX_RELEASES}&fields=summary,status,duedate,fixVersions`);
  if (!res.ok) return { project: key, error: `Jira: HTTP ${res.status}` };
  const issues = (await res.json()).issues || [];
  if (!process.env.QMETRY_API_KEY) return { project: key, error: 'Brak klucza QMetry (zmienna Forge QMETRY_API_KEY)' };

  const grouped = groupCycles(await projectCycles(id));
  const needed = issues.flatMap((i) => Object.values(grouped[i.key] || {}).flat());
  const summaries = Object.fromEntries(await inBatches(needed, 8, async (c) =>
    [c.id, (await qmetry(`/testcycles/${c.id}/testcases/summary`, { filter: {} })).data]));

  const rows = issues.map((i) => ({
    key: i.key,
    summary: i.fields.summary,
    status: i.fields.status.name,
    statusCategory: i.fields.status.statusCategory?.key,
    due: i.fields.duedate || '',
    fixVersions: (i.fields.fixVersions || []).map((v) => v.name),
    checks: Object.fromEntries(CHECKS.map((c) => {
      const cyc = (grouped[i.key] || {})[c.key] || [];
      return [c.key, { ...badge(aggregate(cyc.map((x) => summaries[x.id])), cyc.map((x) => x.key)),
        cycles: cycleLinks({ key, id }, cyc) }];
    })),
  }));
  return { project: key, type, columns: columns(rows), rows };
});

export const handler = resolver.getDefinitions();
