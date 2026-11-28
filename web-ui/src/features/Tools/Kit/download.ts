/** Saves text or a blob through a temporary link; revokes the object URL right after the click. */
export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function downloadText(filename: string, content: string, type = 'text/plain'): void {
  downloadBlob(filename, new Blob([content], { type: `${type};charset=utf-8` }));
}
