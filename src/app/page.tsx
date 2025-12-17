"use client";

import { useEffect, useMemo, useRef } from "react";
import { Dropzone } from "@/components/Dropzone";
import { UploadList } from "@/components/UploadList";
import { Gallery } from "@/components/Gallery";
import type { MediaItem } from "@/shared/media";
import { useUploadManager } from "@/hooks/useUploadManager";
import { useGallery } from "@/hooks/useGallery";

export default function Page() {
  const { tasks, enqueueFiles, start, optimisticGalleryItems } =
    useUploadManager({ concurrency: 4 });
  const { items: serverItems, refetch, invalidate, removeLocal } = useGallery();
  const prevDone = useRef(0);

  useEffect(() => {
    const done = tasks.filter((t) => t.status === "done").length;
    if (done > prevDone.current) {
      void invalidate();
    }
    prevDone.current = done;
  }, [tasks, invalidate]);

  const gallery = useMemo(() => {
    const map = new Map<string, MediaItem>();
    for (const it of optimisticGalleryItems) map.set(it.key, it);
    for (const it of serverItems) map.set(it.key, it);
    return Array.from(map.values()).sort((a, b) =>
      (b.lastModified || "").localeCompare(a.lastModified || "")
    );
  }, [optimisticGalleryItems, serverItems]);

  const onDelete = async (key: string) => {
    removeLocal(key);
    await fetch("/api/media/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key })
    });
    await invalidate();
  };

  return (
    <main className="space-y-10 mx-auto p-8 md:p-12 max-w-6xl min-h-screen text-slate-900">
      <section className="space-y-5">
        <Dropzone
          onFiles={(files) => {
            enqueueFiles(files);
            start();
          }}
        />
      </section>

      {tasks.length ? (
        <section className="space-y-4 bg-white/80 shadow-sm backdrop-blur p-6 border border-slate-100 rounded-3xl">
          <h2 className="font-bold text-slate-800 text-xl">Uploads</h2>
          <UploadList tasks={tasks} />
        </section>
      ) : null}

      <section className="space-y-4 bg-white/80 shadow-sm backdrop-blur p-6 border border-slate-100 rounded-3xl">
        <div className="flex justify-between items-center gap-3">
          <div className="space-y-1">
            <h2 className="font-bold text-slate-800 text-xl">Gallery</h2>
            <p className="text-slate-500 text-sm">
              Recently uploaded media with instant previews
            </p>
          </div>
          <button
            type="button"
            className="bg-emerald-50 shadow-[0_10px_30px_rgba(16,185,129,0.18)] px-4 py-2 border border-emerald-100 rounded-xl font-semibold text-emerald-700 text-sm transition hover:-translate-y-0.5"
            onClick={() => refetch()}
          >
            Refresh
          </button>
        </div>
        <Gallery items={gallery} onDelete={onDelete} />
      </section>
    </main>
  );
}
