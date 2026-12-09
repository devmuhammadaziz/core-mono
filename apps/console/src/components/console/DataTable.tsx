"use client";

import { flexRender, getCoreRowModel, useReactTable, type ColumnDef, type Row } from "@tanstack/react-table";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/console/EmptyState";

type DataTableProps<T> = {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  getRowId: (row: T) => string;
  emptyTitle: string;
  emptyDescription: string;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  onRowClick?: (row: T) => void;
  expandedId?: string | null;
  renderExpanded?: (row: T) => ReactNode;
};

function isControl(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest("button, a, input, label, textarea"));
}

export function DataTable<T>({
  data,
  columns,
  getRowId,
  emptyTitle,
  emptyDescription,
  hasMore,
  loadingMore,
  onLoadMore,
  onRowClick,
  expandedId,
  renderExpanded,
}: DataTableProps<T>) {
  const table = useReactTable({ data, columns, getCoreRowModel: getCoreRowModel(), getRowId });

  if (data.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-surface">
        <EmptyState title={emptyTitle} description={emptyDescription} />
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface">
      <div className="max-h-[720px] overflow-auto">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead className="sticky top-0 z-10 bg-surface">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id} className="border-b border-border text-xs font-semibold uppercase tracking-wide text-muted">
                {group.headers.map((header) => (
                  <th key={header.id} className="h-11 px-4 font-semibold">
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                row={row}
                colSpan={columns.length}
                expanded={expandedId === row.id}
                onRowClick={onRowClick}
                renderExpanded={renderExpanded}
              />
            ))}
          </tbody>
        </table>
      </div>
      {hasMore ? (
        <div className="flex justify-center border-t border-border py-4">
          <Button variant="secondary" size="sm" onClick={onLoadMore} loading={loadingMore} disabled={loadingMore}>
            Load more
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function TableRow<T>({
  row,
  colSpan,
  expanded,
  onRowClick,
  renderExpanded,
}: {
  row: Row<T>;
  colSpan: number;
  expanded: boolean;
  onRowClick?: (row: T) => void;
  renderExpanded?: (row: T) => ReactNode;
}) {
  return (
    <>
      <tr
        className="h-[var(--table-row)] border-b border-border last:border-b-0 hover:bg-canvas data-[clickable=true]:cursor-pointer"
        data-clickable={onRowClick ? "true" : "false"}
        onClick={(event) => {
          if (!onRowClick || isControl(event.target)) return;
          onRowClick(row.original);
        }}
      >
        {row.getVisibleCells().map((cell) => (
          <td key={cell.id} className="whitespace-nowrap px-4 text-sm text-ink">
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </td>
        ))}
      </tr>
      {expanded && renderExpanded ? (
        <tr className="border-b border-border bg-canvas">
          <td colSpan={colSpan} className="px-4 py-3">
            {renderExpanded(row.original)}
          </td>
        </tr>
      ) : null}
    </>
  );
}
