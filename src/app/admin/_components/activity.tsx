"use client";

/** The raw action code (`store.settings.update`) — operators filter by it, so it is shown as is. */
export function actionLabel(action: string) {
  return <code className="break-all rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] text-slate-700">{action}</code>;
}
