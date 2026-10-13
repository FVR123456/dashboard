"use client";

import type { ReactNode } from "react";
import { intFmt } from "../chart-formatters";

export interface TooltipRow {
  color: string;
  label: string;
  value: string | number;
}

export interface TooltipContentProps {
  title?: string;
  rows: TooltipRow[];
  /** Optional additional content (e.g., markers) */
  children?: ReactNode;
}

export function TooltipContent({ title, rows, children }: TooltipContentProps) {
  return (
    <div className="overflow-hidden">
      <div className="px-3.5 py-2.5">
        {title && (
          <div
            className="mb-2 text-left font-semibold text-xs tracking-tight"
            style={{ color: "var(--chart-tooltip-foreground, #0f172a)" }}
          >
            {title}
          </div>
        )}
        <div className="space-y-1.5">
          {rows.map((row) => (
            <div
              className="flex items-center justify-between gap-4"
              key={`${row.label}-${row.color}`}
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full shadow-sm ring-1 ring-black/10 dark:ring-white/20"
                  style={{ backgroundColor: row.color }}
                />
                <span
                  className="text-sm font-normal"
                  style={{ color: "var(--chart-tooltip-muted, #64748b)" }}
                >
                  {row.label}
                </span>
              </div>
              <span
                className="font-semibold text-sm tabular-nums"
                style={{ color: "var(--chart-tooltip-foreground, #0f172a)" }}
              >
                {typeof row.value === "number" ? intFmt(row.value) : row.value}
              </span>
            </div>
          ))}
        </div>

        {children && (
          <div
            className="mt-2.5 pt-2 transition-opacity duration-200 ease-out"
            style={{ borderTop: "1px solid var(--chart-tooltip-border, rgba(15,23,42,0.1))" }}
          >
            {children}
          </div>
        )}
      </div>
    </div>
  );
}

TooltipContent.displayName = "TooltipContent";

export default TooltipContent;
