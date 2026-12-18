"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowUpDown, ArrowUp, ArrowDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ColumnDef<T> {
  key: string;
  label: string;
  align?: "left" | "right" | "center";
  sortable?: boolean;
  mono?: boolean;
  className?: string;
  sortValue?: (row: T) => string | number;
  render?: (row: T) => ReactNode;
}

export function DataTable<T extends Record<string, unknown>>({
  columns,
  rows,
  rowKey,
  searchable = false,
  searchPlaceholder = "Filter rows...",
  emptyMessage = "No records available.",
  maxHeightClass,
  defaultSortKey,
  defaultSortDir = "desc",
  compact = false,
  toolbarRight,
}: {
  columns: ColumnDef<T>[];
  rows: T[];
  rowKey?: (row: T, index: number) => string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
  maxHeightClass?: string;
  defaultSortKey?: string;
  defaultSortDir?: "asc" | "desc";
  compact?: boolean;
  toolbarRight?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(defaultSortKey ?? null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">(defaultSortDir);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      columns.some((col) => {
        const val = col.sortValue ? col.sortValue(row) : row[col.key];
        return String(val ?? "").toLowerCase().includes(q);
      })
    );
  }, [rows, query, columns]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return filtered;
    return [...filtered].sort((a, b) => {
      const av = col.sortValue ? col.sortValue(a) : a[col.key];
      const bv = col.sortValue ? col.sortValue(b) : b[col.key];
      const an = typeof av === "number" ? av : Number(String(av ?? "").replace(/[,%]/g, ""));
      const bn = typeof bv === "number" ? bv : Number(String(bv ?? "").replace(/[,%]/g, ""));
      let cmp = 0;
      if (av !== "" && bv !== "" && !Number.isNaN(an) && !Number.isNaN(bn)) {
        cmp = an - bn;
      } else {
        cmp = String(av ?? "").localeCompare(String(bv ?? ""));
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [filtered, sortKey, sortDir, columns]);

  function toggleSort(key: string) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  return (
    <div className="w-full min-w-0">
      {(searchable || toolbarRight) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {searchable ? (
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#3366cc] focus:outline-none focus:ring-2 focus:ring-[#3366cc]/15"
              />
            </div>
          ) : (
            <div />
          )}
          {toolbarRight && <div className="flex items-center gap-2">{toolbarRight}</div>}
        </div>
      )}

      <div className={cn("overflow-x-auto rounded-lg border border-slate-200", maxHeightClass && `overflow-y-auto ${maxHeightClass}`)}>
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-xs">
            <tr className="border-b border-slate-200">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    "font-semibold uppercase tracking-wider text-[10px] text-slate-500 whitespace-nowrap select-none",
                    compact ? "px-3 py-2" : "px-3.5 py-2.5",
                    col.align === "right" && "text-right",
                    col.align === "center" && "text-center",
                    col.sortable && "cursor-pointer hover:text-slate-800",
                    col.className
                  )}
                  onClick={col.sortable ? () => toggleSort(col.key) : undefined}
                >
                  <span
                    className={cn(
                      "inline-flex items-center gap-1",
                      col.align === "right" && "flex-row-reverse"
                    )}
                  >
                    {col.label}
                    {col.sortable &&
                      (sortKey === col.key ? (
                        sortDir === "asc" ? (
                          <ArrowUp className="h-3 w-3 text-[#3366cc]" />
                        ) : (
                          <ArrowDown className="h-3 w-3 text-[#3366cc]" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-slate-300" />
                      ))}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-xs text-slate-500">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              sorted.map((row, idx) => (
                <tr
                  key={rowKey ? rowKey(row, idx) : String(idx)}
                  className="transition-colors hover:bg-slate-50/80"
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        "text-slate-700 whitespace-nowrap",
                        compact ? "px-3 py-2" : "px-3.5 py-2.5",
                        col.align === "right" && "text-right",
                        col.align === "center" && "text-center",
                        col.mono && "font-mono tabular-nums text-[11.5px]",
                        col.className
                      )}
                    >
                      {col.render ? col.render(row) : String(row[col.key] ?? "—")}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
