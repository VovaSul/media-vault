"use client";

import { useRef, useState } from "react";

export function Dropzone(props: { onFiles: (files: File[]) => void }) {
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const files = Array.from(e.dataTransfer.files || []);
        props.onFiles(files);
      }}
      className={[
        "rounded-3xl border border-dashed p-10 text-center transition shadow-[0_20px_60px_rgba(15,23,42,0.08)]",
        over
          ? "border-emerald-400 bg-emerald-50/70"
          : "border-slate-200 bg-white/90"
      ].join(" ")}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          props.onFiles(files);
          e.currentTarget.value = "";
        }}
      />

      <div className="space-y-3">
        <div className="font-bold text-2xl">Drop media here</div>
        <div className="text-slate-500 text-sm">
          JPEG/PNG/WebP/GIF/MP4/WebM/QuickTime, small files direct, &gt;50MB upload in chunks
        </div>

        <button
          type="button"
          className="bg-emerald-500 hover:bg-emerald-600 mt-4 px-5 py-3 rounded-xl font-semibold text-white text-sm shadow-[0_12px_30px_rgba(16,185,129,0.35)] transition transform hover:-translate-y-0.5"
          onClick={() => inputRef.current?.click()}
        >
          Select files
        </button>
      </div>
    </div>
  );
}
