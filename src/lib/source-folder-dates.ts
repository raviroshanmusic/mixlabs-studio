import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { b2, B2_BUCKET } from "./b2";
import { collectFolderDates, type FolderUploadDate } from "./source-media";

// Folder timestamps are metadata only; never download footage to calculate dates.
// Cache for one minute and share in-flight scans. This endpoint runs separately
// from the file list, so even a large card tree does not delay browsing/uploading.
const cache = new Map<
  string,
  { until: number; promise: Promise<Record<string, FolderUploadDate>> }
>();
export async function sourceFolderDates(
  prefix: string,
): Promise<Record<string, FolderUploadDate>> {
  const key = B2_BUCKET + ":" + prefix,
    existing = cache.get(key);
  if (existing && existing.until > Date.now()) return existing.promise;
  const entry = {
    until: Infinity,
    promise: Promise.resolve({} as Record<string, FolderUploadDate>),
  };
  entry.promise = (async () => {
    const dates: Record<string, FolderUploadDate> = {};
    let cursor: string | undefined;
    do {
      const page = await b2.send(
        new ListObjectsV2Command({
          Bucket: B2_BUCKET,
          Prefix: prefix,
          ContinuationToken: cursor,
          MaxKeys: 1000,
        }),
      );
      collectFolderDates(prefix, page.Contents ?? [], dates);
      if (!page.IsTruncated) break;
      if (!page.NextContinuationToken || page.NextContinuationToken === cursor)
        throw new Error("Storage pagination did not advance");
      cursor = page.NextContinuationToken;
    } while (true);
    entry.until = Date.now() + 60_000;
    return dates;
  })().catch((error) => {
    cache.delete(key);
    throw error;
  });
  if (cache.size >= 128) cache.delete(cache.keys().next().value!);
  cache.set(key, entry);
  return entry.promise;
}
