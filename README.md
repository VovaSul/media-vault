# Media Vault (Next.js + Direct-to-S3)

Client-side uploader with progress and an optimistic gallery. Files go straight to S3 via presigned URLs; the backend only issues signed URLs and handles list/delete.

## Quick start

```bash
npm install
npm run dev
# open http://localhost:3000
```

## Environment variables

Create `.env.local` (or `.env`) with:

```
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
S3_BUCKET=your-bucket
S3_PREFIX=media
```

Keep real credentials out of git.

## How it works

- **Presigned PUT (up to 50MB):** `/api/media/presign` validates type/size, generates a controlled key, returns a one-time PUT URL. The client uploads directly to S3 with `XMLHttpRequest` to get progress events.
- **Multipart (50MB+):** `/api/media/multipart/start` creates a multipart upload, `/part` signs each part, `/complete` finalizes. The client slices the file into 8MB parts, uploads each via PUT, collects ETags, then completes.
- **Direct-to-storage safety:** server validates type/size, generates the key under `S3_PREFIX`, uses short-lived signatures, and list/delete are limited to the same prefix. Bucket CORS must allow only required origins/methods.
- **UX:** drag & drop, previews via `URL.createObjectURL`, live progress, optimistic gallery (local previews merged with S3 data cached by React Query). Videos upload the same way and render with inline video players in the gallery.

## S3 CORS example

```
[
  {
    "AllowedOrigins": ["http://localhost:3000", "http://127.0.0.1:3000"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"]
  }
]
```

## Architecture: PUT vs POST

Chosen: presigned `PUT` + presigned multipart because the API is simpler, pairs well with XHR progress events, and keeps the backend out of the data path while still enforcing validation and key control. Presigned POST would also work but requires form assembly and is less convenient for streaming progress in this UI.

## Scripts

- `npm run dev` — dev server
- `npm run build && npm start` — production build + serve
- `npm run lint` — ESLint

## Large files

Files ≥50MB automatically use multipart: parts upload with byte-accurate progress, then `CompleteMultipartUpload` finalizes. Smaller files use single PUT. Videos follow the same rules and appear in the gallery with inline players.
