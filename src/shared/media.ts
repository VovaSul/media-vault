export type PresignRequest = {
  filename: string;
  contentType: string;
  size: number;
};

export type PresignResponse = {
  key: string;
  uploadUrl: string;
  viewUrl?: string;
};

export type MediaItem = {
  key: string;
  size: number;
  lastModified?: string;
  url: string;
  contentType?: string;
};

export type ListResponse = {
  items: MediaItem[];
};

export type DeleteRequest = {
  key: string;
};

export type DeleteResponse = {
  ok: true;
};

export type MultipartStartRequest = PresignRequest;

export type MultipartStartResponse = {
  key: string;
  uploadId: string;
  viewUrl?: string;
};

export type MultipartPartRequest = {
  key: string;
  uploadId: string;
  partNumber: number;
};

export type MultipartPartResponse = {
  uploadUrl: string;
};

export type MultipartCompleteRequest = {
  key: string;
  uploadId: string;
  parts: { etag: string; partNumber: number }[];
};

export type MultipartCompleteResponse = {
  ok: true;
};
