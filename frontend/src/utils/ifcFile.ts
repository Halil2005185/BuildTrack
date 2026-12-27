import { t } from '../i18n';

const MAX_FILE_MB = 200;

/** Why this file can't be uploaded, or '' if it can. The server checks it again. */
export function ifcFileProblem(file: File): string {
  if (!file.name.toLowerCase().endsWith('.ifc')) return t('Choose an .ifc file. In Revit: File → Export → IFC.');
  if (file.size > MAX_FILE_MB * 1024 * 1024) return t('The file is too big ({0} MB at most).', MAX_FILE_MB);
  return '';
}
