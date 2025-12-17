"use client";

import type { UploadTask } from "@/hooks/useUploadManager";

export function UploadList(props: { tasks: UploadTask[] }) {
  return (
    <div className="space-y-3">
      {props.tasks.map((t) => (
        <div
          key={t.id}
          className="p-4 border border-slate-100 bg-white/80 rounded-2xl shadow-sm"
        >
          <div className="flex items-center gap-3">
            <img
              src={t.previewUrl}
              alt=""
              className="rounded-lg w-12 h-12 object-cover"
            />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm truncate text-slate-800">
                {t.file.name}
              </div>
              <div className="text-slate-500 text-xs capitalize">
                {t.status}
              </div>
            </div>
            <div className="w-14 tabular-nums text-xs text-right text-slate-600">
              {t.progress}%
            </div>
          </div>

          <div className="bg-slate-100 mt-3 rounded-full w-full h-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-emerald-400 to-emerald-600 h-full transition-all"
              style={{ width: `${t.progress}%` }}
            />
          </div>

          {t.error ? (
            <div className="mt-2 text-red-600 text-xs font-semibold">
              {t.error}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
