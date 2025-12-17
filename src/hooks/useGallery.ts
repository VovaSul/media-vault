"use client";

import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ListResponse } from "@/shared/media";
import { queryKeys } from "@/shared/query";

async function fetchGallery(): Promise<ListResponse> {
  const res = await fetch("/api/media/list", { cache: "no-store" });
  if (!res.ok) throw new Error(await res.text());
  return (await res.json()) as ListResponse;
}

export function useGallery() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: queryKeys.gallery,
    queryFn: fetchGallery
  });

  const invalidate = useCallback(
    () => queryClient.invalidateQueries({ queryKey: queryKeys.gallery }),
    [queryClient]
  );

  const removeLocal = useCallback(
    (key: string) =>
      queryClient.setQueryData<ListResponse | undefined>(
        queryKeys.gallery,
        (prev) =>
          prev
            ? { ...prev, items: prev.items.filter((it) => it.key !== key) }
            : prev
      ),
    [queryClient]
  );

  return {
    ...query,
    items: query.data?.items ?? [],
    invalidate,
    removeLocal
  };
}
