// The size of files, for people.
//
// Consumers: the admin page of custom activities, the editor of a Custom Activity.
const BYTES_IN_MB = 1_000_000;
const BYTES_IN_KB = 1000;

export const formatSize = (bytes: number): string =>
  bytes < BYTES_IN_MB / 10 ? `${Math.max(1, Math.round(bytes / BYTES_IN_KB))} KB` : `${(bytes / BYTES_IN_MB).toFixed(1)} MB`;
