"use client";

import type { MediaItem } from "@/shared/media";

function isVideo(it: MediaItem) {
  const ct = it.contentType || "";
  if (ct.startsWith("video/")) return true;
  const ext = it.key.split(".").pop()?.toLowerCase() || "";
  return ["mp4", "webm", "mov", "qt"].includes(ext);
}

export function Gallery(props: {
  items: MediaItem[];
  onDelete: (key: string) => Promise<void>;
}) {
  return (
    <div className="gap-4 grid grid-cols-2 md:grid-cols-4">
      {props.items.map((it) => {
        const video = isVideo(it);
        return (
          <div
            key={it.key}
            className="group relative border border-slate-100 bg-white/70 rounded-2xl overflow-hidden shadow-sm"
          >
            {video ? (
              <video
                src={it.url}
                className="w-full h-44 object-cover bg-black"
                controls
                preload="metadata"
                playsInline
                muted
              />
            ) : (
              <img
                src={it.url}
                alt={it.key}
                className="w-full h-44 object-cover transition duration-300 group-hover:scale-[1.02]"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/25 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition" />
            {video ? (
              <div className="top-2 left-2 absolute bg-black/70 text-white px-2 py-1 rounded-md text-[11px] font-semibold uppercase tracking-wide">
                Video
              </div>
            ) : null}
            <button
              type="button"
              className="top-2 right-2 absolute bg-white/90 text-slate-800 border border-slate-200 opacity-0 group-hover:opacity-100 px-2.5 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition"
              onClick={() => props.onDelete(it.key)}
              disabled={it.key.startsWith("local:")}
              title={it.key.startsWith("local:") ? "Uploading..." : "Delete"}
            >
              Delete
            </button>
          </div>
        );
      })}
    </div>
  );
}
