// The made-up progress of an audio upload (components/src/audio/input/components/main_content.rs:59-79): it never reads
// the request, it slows down as it nears the end.
//
// Owns: createUploadProgress and its interval. Consumer: main-content.tsx. Cases: upload-progress.test.ts.

/** main_content.rs:67: IntervalStream::new(50). */
export const UPLOAD_PROGRESS_INTERVAL_MS = 50;

/** Each call is one step; gives the percentage to show, cut to a whole number (`as i32`). */
export function createUploadProgress(): () => number {
  let progress = 0;
  let step = 0.8;
  return () => {
    progress += step;
    if (progress > 95) step = 0.01;
    else if (progress > 80) step = 0.1;
    else if (progress > 60) step = 0.3;
    else if (progress > 40) step = 0.5;
    return Math.trunc(progress);
  };
}
