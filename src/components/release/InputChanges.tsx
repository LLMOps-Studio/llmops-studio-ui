import type { InputChange } from '../../api/types';
import { Card, CardHeader, Mono, Table, Td, Th } from '../ui';

/** What differs from the last gate of the version: why a nightly check ran. */
export function InputChanges({ changes }: { changes: InputChange[] }) {
  return (
    <Card>
      <CardHeader title="Changed inputs" actions={<p className="text-xs text-ink-muted">Compared with the last gate of this version.</p>} />
      {changes.length === 0 ? (
        <p className="p-4 text-sm text-ink-muted">No input changed since the last gate.</p>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Input</Th>
              <Th>Before</Th>
              <Th>After</Th>
            </tr>
          </thead>
          <tbody>
            {changes.map((change) => (
              <tr key={change.field}>
                <Td>{change.field}</Td>
                <Td>
                  <Mono className="text-xs">{change.before ?? '–'}</Mono>
                </Td>
                <Td>
                  <Mono className="text-xs">{change.after ?? '–'}</Mono>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
