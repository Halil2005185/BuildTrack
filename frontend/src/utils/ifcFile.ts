const MAX_FILE_MB = 200;

/** Why this file can't be uploaded, or '' if it can. The server checks it again. */
export function ifcFileProblem(file: File): string {
  if (!file.name.toLowerCase().endsWith('.ifc')) return 'Choose an .ifc file. In Revit: File → Export → IFC.';
  if (file.size > MAX_FILE_MB * 1024 * 1024) return `The file is too big (${MAX_FILE_MB} MB at most).`;
  return '';
}
