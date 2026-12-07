import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  DynamicTable, Heading, Inline, Link, Lozenge, SectionMessage, Spinner, Stack, Text, Tooltip,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const STATUS = { done: 'success', indeterminate: 'inprogress', new: 'default' };

const App = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    invoke('getReleaseChecks').then(setData).catch((e) => setError(String(e?.message || e)));
  }, []);

  if (error || data?.error) {
    return <SectionMessage appearance="error" title="Release checks"><Text>{error || data.error}</Text></SectionMessage>;
  }
  if (!data) return <Spinner label="Ladowanie wydan i kontroli QMetry" />;

  const head = {
    cells: [
      { key: 'key', content: 'Key' },
      { key: 'status', content: 'Status' },
      { key: 'due', content: 'Data wydania' },
      { key: 'summary', content: 'Summary' },
      ...data.columns.map((c) => ({ key: c.key, content: `${c.label} check` })),
    ],
  };
  const rows = data.rows.map((r) => ({
    key: r.key,
    cells: [
      { key: 'key', content: <Link href={`/browse/${r.key}`}>{r.key}</Link> },
      { key: 'status', content: <Lozenge appearance={STATUS[r.statusCategory] || 'default'}>{r.status}</Lozenge> },
      { key: 'due', content: r.due || '-' },
      { key: 'summary', content: r.summary },
      ...data.columns.map((c) => {
        const b = r.checks[c.key];
        return {
          key: c.key,
          content: (
            <Stack space="space.050">
              <Tooltip content={b.tip}><Lozenge appearance={b.appearance} isBold>{b.text}</Lozenge></Tooltip>
              {b.cycles?.length > 0 && (
                <Inline space="space.050" shouldWrap>
                  {b.cycles.map((x) => <Link key={x.key} href={x.url} openNewTab>{x.key}</Link>)}
                </Inline>
              )}
            </Stack>
          ),
        };
      }),
    ],
  }));

  return (
    <Stack space="space.200">
      <Heading as="h2">Release checks - {data.project}</Heading>
      <Text>Zadania {data.type} i wyniki cykli QMetry przypisanych do wydania. Zielony 100 %, czerwony - sa Fail, niebieski - w trakcie, szary - brak cyklu. Klucze pod znacznikiem otwieraja cykle w QMetry.</Text>
      <DynamicTable head={head} rows={rows} emptyView={`Brak zadan ${data.type} w projekcie`} />
    </Stack>
  );
};

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
