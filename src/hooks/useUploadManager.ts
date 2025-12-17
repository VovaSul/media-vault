"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type {
  MediaItem,
  MultipartCompleteRequest,
  MultipartPartResponse,
  MultipartStartResponse,
  PresignResponse
} from "@/shared/media";

type UploadStatus = "queued" | "uploading" | "done" | "error";

export type UploadTask = {
  id: string;
  file: File;
  previewUrl: string;
  status: UploadStatus;
  progress: number;
  key?: string;
  viewUrl?: string;
  error?: string;
};

const MAX_SIZE = 5 * 1024 * 1024 * 1024; // 5GB
const MULTIPART_THRESHOLD = 50 * 1024 * 1024; // 50MB
const PART_SIZE = 8 * 1024 * 1024; // 8MB
const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime"
]);

function uid() {
  return Math.random().toString(16).slice(2) + Date.now().toString(16);
}

export function useUploadManager(opts?: { concurrency?: number }) {
  const concurrency = opts?.concurrency ?? 3;

  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const inflight = useRef(0);
  const queueRef = useRef<string[]>([]);
  const tasksRef = useRef<UploadTask[]>([]);

  const commitTasks = useCallback(
    (updater: (prev: UploadTask[]) => UploadTask[]) => {
      const next = updater(tasksRef.current);
      tasksRef.current = next;
      setTasks(next);
    },
    []
  );

  const validate = useCallback((f: File) => {
    if (!ALLOWED.has(f.type)) return "Only images allowed";
    if (f.size <= 0 || f.size > MAX_SIZE) return "Max size is 5GB";
    return null;
  }, []);

  const enqueueFiles = useCallback(
    (files: File[]) => {
      const next: UploadTask[] = [];

      for (const file of files) {
        const err = validate(file);
        const id = uid();
        const previewUrl = URL.createObjectURL(file);

        next.push({
          id,
          file,
          previewUrl,
          status: err ? "error" : "queued",
          progress: err ? 0 : 0,
          error: err ?? undefined
        });
      }

      commitTasks((prev) => {
        const merged = [...next, ...prev];
        queueRef.current.push(
          ...next.filter((t) => t.status === "queued").map((t) => t.id)
        );
        return merged;
      });
    },
    [commitTasks, validate]
  );

  const updateTask = useCallback((id: string, patch: Partial<UploadTask>) => {
    commitTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch } : t))
    );
  }, [commitTasks]);

  const presign = useCallback(async (file: File): Promise<PresignResponse> => {
    const res = await fetch("/api/media/presign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: file.name,
        contentType: file.type,
        size: file.size
      })
    });

    if (!res.ok) throw new Error(await res.text());
    return (await res.json()) as PresignResponse;
  }, []);

  const startMultipart = useCallback(
    async (file: File): Promise<MultipartStartResponse> => {
      const res = await fetch("/api/media/multipart/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type,
          size: file.size
        })
      });

      if (!res.ok) throw new Error(await res.text());
      return (await res.json()) as MultipartStartResponse;
    },
    []
  );

  const presignPart = useCallback(
    async (
      key: string,
      uploadId: string,
      partNumber: number
    ): Promise<MultipartPartResponse> => {
      const res = await fetch("/api/media/multipart/part", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, uploadId, partNumber })
      });
      if (!res.ok) throw new Error(await res.text());
      return (await res.json()) as MultipartPartResponse;
    },
    []
  );

  const completeMultipart = useCallback(
    async (body: MultipartCompleteRequest) => {
      const res = await fetch("/api/media/multipart/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error(await res.text());
      return (await res.json());
    },
    []
  );

  const uploadViaXHR = useCallback(
    (taskId: string, file: File, uploadUrl: string) =>
      new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", uploadUrl, true);
        xhr.setRequestHeader("Content-Type", file.type);

        xhr.upload.onprogress = (e) => {
          if (!e.lengthComputable) return;
          const pct = Math.round((e.loaded / e.total) * 100);
          updateTask(taskId, { progress: pct });
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error(`Upload failed: ${xhr.status}`));
        };

        xhr.onerror = () => reject(new Error("Network error"));
        xhr.send(file);
      }),
    [updateTask]
  );

  const uploadPartViaXHR = useCallback(
    (
      taskId: string,
      part: Blob,
      uploadUrl: string,
      uploadedBefore: number,
      totalSize: number
    ) =>
      new Promise<string>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", uploadUrl, true);
        xhr.setRequestHeader("Content-Type", "application/octet-stream");

        xhr.upload.onprogress = (e) => {
          if (!e.lengthComputable) return;
          const pct = Math.round(
            ((uploadedBefore + e.loaded) / totalSize) * 100
          );
          updateTask(taskId, { progress: pct });
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            const etag = xhr.getResponseHeader("ETag") || "";
            resolve(etag.replace(/"/g, ""));
          } else {
            reject(new Error(`Upload failed: ${xhr.status}`));
          }
        };

        xhr.onerror = () => reject(new Error("Network error"));
        xhr.send(part);
      }),
    [updateTask]
  );

  const pump = useCallback(async () => {
    while (inflight.current < concurrency && queueRef.current.length > 0) {
      const id = queueRef.current.shift()!;
      const task = tasksRef.current.find((t) => t.id === id);
      if (!task || task.status !== "queued") continue;

      inflight.current += 1;
      updateTask(id, { status: "uploading", progress: 0 });

      (async () => {
        try {
          if (task.file.size >= MULTIPART_THRESHOLD) {
            const start = await startMultipart(task.file);
            updateTask(id, { key: start.key, viewUrl: start.viewUrl });

            const parts: { etag: string; partNumber: number }[] = [];
            let uploaded = 0;
            let partNumber = 1;

            for (
              let offset = 0;
              offset < task.file.size;
              offset += PART_SIZE, partNumber += 1
            ) {
              const end = Math.min(offset + PART_SIZE, task.file.size);
              const blob = task.file.slice(offset, end);
              const signed = await presignPart(
                start.key,
                start.uploadId,
                partNumber
              );
              const etag = await uploadPartViaXHR(
                id,
                blob,
                signed.uploadUrl,
                uploaded,
                task.file.size
              );
              uploaded += blob.size;
              parts.push({ etag, partNumber });
            }

            await completeMultipart({
              key: start.key,
              uploadId: start.uploadId,
              parts
            });
          } else {
            const p = await presign(task.file);
            updateTask(id, { key: p.key, viewUrl: p.viewUrl });

            await uploadViaXHR(id, task.file, p.uploadUrl);
          }
          updateTask(id, { status: "done", progress: 100 });
        } catch (e) {
          updateTask(id, { status: "error", error: (e as Error).message });
        } finally {
          inflight.current -= 1;
          pump();
        }
      })();
    }
  }, [
    completeMultipart,
    concurrency,
    presign,
    presignPart,
    startMultipart,
    updateTask,
    uploadPartViaXHR,
    uploadViaXHR
  ]);

  const start = useCallback(() => {
    pump();
  }, [pump]);

  const clearDone = useCallback(() => {
    commitTasks((prev) => prev.filter((t) => t.status !== "done"));
  }, [commitTasks]);

  const optimisticGalleryItems = useMemo<MediaItem[]>(() => {
    return tasks
      .filter((t) => t.status === "queued" || t.status === "uploading")
      .map((t) => ({
        key: t.key ?? `local:${t.id}`,
        size: t.file.size,
        lastModified: new Date(t.file.lastModified).toISOString(),
        url: t.viewUrl ?? t.previewUrl,
        contentType: t.file.type
      }));
  }, [tasks]);

  return { tasks, enqueueFiles, start, clearDone, optimisticGalleryItems };
}
