const MAX_FILE_NAME_LENGTH = 200;

/** Makes a client-supplied file name safe to store: no path separators, control characters or leading dots. */
export function sanitizeFileName(name: string): string {
  return name
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "")
    .slice(0, MAX_FILE_NAME_LENGTH)
    .trim();
}

/** ASCII-only name for the quoted `filename="..."` of a Content-Disposition header (a quote or non-ASCII character would break the header). */
export function contentDispositionName(name: string): string {
  return sanitizeFileName(name).replace(/[^\w.\- ]/g, "_");
}
