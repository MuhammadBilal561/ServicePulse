import { useState, type ReactNode } from 'react'

import { Table, Td } from '../components/Table'
import { Button, Card, EmptyState } from '../components/ui'

interface Props {
  title: string
  description?: string
  /** Shown instead of a chart when there is nothing to plot. */
  empty?: string | false
  legend?: { label: string; color: string; line?: boolean }[]
  columns: string[]
  /** The same data as text: the first cell names the row. */
  rows: string[][]
  children: ReactNode
}

/** Every chart has a table with the same values, for screen readers and exact numbers. */
export function ChartCard({ title, description, empty, legend, columns, rows, children }: Props) {
  const [asTable, setAsTable] = useState(false)
  return (
    <Card
      title={title}
      description={description}
      flush={asTable}
      actions={
        !empty && (
          <Button
            variant="ghost"
            small
            aria-label={`${asTable ? 'Show chart' : 'Show table'}: ${title}`}
            onClick={() => setAsTable(!asTable)}
          >
            {asTable ? 'Show chart' : 'Show table'}
          </Button>
        )
      }
    >
      {empty ? (
        <EmptyState title={empty} />
      ) : asTable ? (
        <div className="max-h-80 overflow-y-auto">
          <Table label={title} columns={columns.map((label, index) => ({ label, numeric: index > 0 }))}>
            {rows.map((row, index) => (
              <tr key={index}>
                {row.map((cell, column) => (
                  <Td key={column} numeric={column > 0}>
                    {cell}
                  </Td>
                ))}
              </tr>
            ))}
          </Table>
        </div>
      ) : (
        <figure aria-label={`${title} chart`}>
          {legend && (
            <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
              {legend.map((item) => (
                <li key={item.label} className="flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className={item.line ? 'h-0.5 w-4' : 'size-2.5 rounded-sm'}
                    style={{ background: item.color }}
                  />
                  {item.label}
                </li>
              ))}
            </ul>
          )}
          {children}
        </figure>
      )}
    </Card>
  )
}
