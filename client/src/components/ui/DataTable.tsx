import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface TableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  className,
}: {
  columns: Array<TableColumn<T>>;
  data: T[];
  rowKey: (row: T) => string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'overflow-x-auto rounded-xl border border-slate-200/80 bg-white',
        className,
      )}
    >
      <table className="min-w-full divide-y divide-slate-200/80 text-left text-sm">
        <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className={cn('whitespace-nowrap px-4 py-3.5', col.className)}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
          {data.map((row) => (
            <tr
              key={rowKey(row)}
              className="transition-colors duration-150 hover:bg-teal-50/35"
            >
              {columns.map((col) => (
                <td key={col.key} className={cn('px-4 py-3.5 align-middle', col.className)}>
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
