export function sourcePath(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.length > 700 ||
    /[\\\x00-\x1f]/.test(value)
  )
    throw new Error("Invalid folder path");
  const path = value.replace(/\/$/, "");
  if (
    path &&
    path.split("/").some((p) => !p || p === "." || p === ".." || p.length > 200)
  )
    throw new Error("Invalid folder path");
  return path;
}
export function sourcePartSize(size: number): number {
  if (!Number.isSafeInteger(size) || size < 0 || size > 5_000_000_000_000)
    throw new Error("Files must be between 0 bytes and 5 TB");
  return Math.max(
    100 * 1024 * 1024,
    Math.ceil(size / 9999 / (1024 * 1024)) * 1024 * 1024,
  );
}
export function sourceName(key: string): string {
  return key
    .split("/")
    .pop()!
    .replace(/^(?:[0-9a-f-]{36}|[0-9a-f]{64})~/, "");
}
export function bytes(n: number): string {
  if (!n) return "0 B";
  const i = Math.min(4, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${["B", "KB", "MB", "GB", "TB"][i]}`;
}

export type FolderUploadDate = {
  modified: string;
  timestampKind: "uploaded" | "created";
};
export function collectFolderDates(
  prefix: string,
  objects: { Key?: string; LastModified?: Date }[],
  dates: Record<string, FolderUploadDate>,
) {
  for (const object of objects) {
    if (
      !object.Key?.startsWith(prefix) ||
      !object.LastModified ||
      !Number.isFinite(object.LastModified.getTime())
    )
      continue;
    const relative = object.Key.slice(prefix.length),
      slash = relative.indexOf("/");
    if (slash <= 0) continue;
    const folder = prefix + relative.slice(0, slash + 1),
      isFile = !relative.endsWith("/");
    if (!isFile && slash !== relative.length - 1) continue;
    const next: FolderUploadDate = {
      modified: object.LastModified.toISOString(),
      timestampKind: isFile ? "uploaded" : "created",
    };
    const old = dates[folder];
    if (
      !old ||
      (next.timestampKind === "uploaded" && old.timestampKind === "created") ||
      (next.timestampKind === old.timestampKind && next.modified > old.modified)
    )
      dates[folder] = next;
  }
}
export function formatUploadDate(
  value?: string | null,
  timeZone?: string,
): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}
