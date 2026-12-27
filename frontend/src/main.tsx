import { loadLanguage } from './i18n';
import './index.css';

// The words first: the pages already use them while they are loaded.
void loadLanguage()
  .catch(() => undefined)   // without its words the app is in English
  .then(() => import('./start'));
