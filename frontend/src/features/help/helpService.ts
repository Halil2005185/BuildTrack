import type { AppView } from '../../components/layout/Sidebar';
import type { UserRole } from '../../store/authStore';
import { language, locale, t } from '../../i18n';
import { helpTopics, type HelpTopic } from './helpTopics';

// The ready answers: found in helpTopics, without AI and without the server.
// They are used when there is no AI key, or when the AI can't answer.

export interface HelpReply {
  /** Shown above a ready answer when the AI could not answer. */
  warning?: string;
  text?: string;
  topic?: HelpTopic;
  /** Questions to offer next. */
  suggestions: HelpTopic[];
}

export interface HelpContext {
  view: AppView;
  role: UserRole;
}

const NOT_EMPLOYEES: UserRole[] = ['COMPANY_ADMIN', 'ENGINEER', 'OWNER'];
const rolesOf = (topic: HelpTopic) => topic.roles ?? (topic.employees ? undefined : NOT_EMPLOYEES);
const canDo = (topic: HelpTopic, role: UserRole) => rolesOf(topic)?.includes(role) ?? true;

// The platform admin has no projects, so only gets the questions about companies.
const topicsFor = (role: UserRole) =>
  helpTopics.filter((topic) => (role === 'ADMIN') === topic.views.includes('companies'));

/** The questions about this page first, then the general ones. */
export function suggestTopics({ view, role }: HelpContext, count = 4): HelpTopic[] {
  const mine = topicsFor(role).filter((topic) => canDo(topic, role));
  const rank = (topic: HelpTopic) => {
    const at = topic.views.indexOf(view);
    return at === -1 ? topic.views.length + 10 : at;
  };
  return [...mine].sort((a, b) => rank(a) - rank(b)).slice(0, count);
}

const SKIP = new Set(
  'a an and are as at be been by can could did do does for from get give go had has have he hello help her hey hi how i if in into is it its me my need not now of ok on or our please she should so some tell thank thanks that the their them then there they this to too us use using want was way we what when where which who why will with would you your mean'.split(' '),
);

// "Uploading the files!" → ["upload", "file"]
function words(text: string): string[] {
  return text
    .toLocaleLowerCase(locale)
    .replace(/[’']/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word && !SKIP.has(word))
    .map((word) => (word.length > 4 ? word.replace(/(ing|ed|es|s)$/, '') : word.replace(/s$/, '')))
    .map((word) => (word.length > 4 ? word.replace(/e$/, '') : word));
}

const index = helpTopics.map((topic) => ({
  topic,
  title: new Set(words(topic.question)),
  // The keywords are English. In another language, the words of the answer are searched too.
  other: new Set(words([topic.keywords, ...(language === 'en' ? [] : [topic.text, ...(topic.steps ?? []), topic.note])].join(' '))),
}));

const has = (list: Set<string>, word: string) =>
  list.has(word) || (word.length > 3 && [...list].some((entry) => entry.startsWith(word)));

function findTopics(question: string, { role }: HelpContext): HelpTopic[] {
  const asked = [...new Set(words(question))];
  if (asked.length === 0) return [];
  const allowed = new Set(topicsFor(role));
  const entries = index.filter((entry) => allowed.has(entry.topic));
  // A word that is in few questions says more than one that is in many.
  const weight = new Map(asked.map((word) => {
    const found = entries.filter((entry) => has(entry.title, word) || has(entry.other, word)).length;
    return [word, found ? 1 / Math.sqrt(found) : 0];
  }));

  return entries
    .map((entry) => {
      let score = 0;
      let matched = 0;
      for (const word of asked) {
        const inTitle = has(entry.title, word);
        if (!inTitle && !has(entry.other, word)) continue;
        matched++;
        score += weight.get(word)! * (inTitle ? 1.5 : 1);
      }
      return { topic: entry.topic, score, share: matched / asked.length };
    })
    .filter((result) => result.share >= 0.5)
    .sort((a, b) => b.score - a.score)
    .map((result) => result.topic);
}

export function answerTopic(topic: HelpTopic, context: HelpContext, related: HelpTopic[] = []): HelpReply {
  const next = [...related, ...suggestTopics(context, 6)].filter((other) => other !== topic && canDo(other, context.role));
  return { topic, suggestions: [...new Set(next)].slice(0, 2) };
}

/** A ready answer as plain text, with who can do it. */
export function topicText(topic: HelpTopic): string {
  const roles = rolesOf(topic);
  const only = roles ? t('Only {0} can do this.', roles.join(', ')) : '';
  return [topic.text, ...(topic.steps ?? []).map((step, i) => `${i + 1}. ${step}`), topic.note, only].filter(Boolean).join('\n');
}

/** All ready answers for this role, for the AI. */
export function guideText(role: UserRole): string {
  return topicsFor(role).map((topic) => `Q: ${topic.question}\n${topicText(topic)}`).join('\n\n');
}

export function askHelp(question: string, context: HelpContext): HelpReply {
  if (words(question).length === 0) {
    return { text: t('Ask me how to do something in SITEBOARD, or pick a question.'), suggestions: suggestTopics(context) };
  }
  const [best, ...others] = findTopics(question, context);
  if (!best) {
    return { text: t('I don’t have an answer for that. Try other words, or pick a question.'), suggestions: suggestTopics(context) };
  }
  return answerTopic(best, context, others.slice(0, 2));
}

const roleNames: Partial<Record<UserRole, string>> = {
  COMPANY_ADMIN: t('company admins'), ENGINEER: t('engineers'), EMPLOYEE: t('employees'), OWNER: t('project owners'),
};

/** "Only company admins and engineers can do this.", or null when this user can do it. */
export function whoCanDoIt(topic: HelpTopic, role: UserRole): string | null {
  if (canDo(topic, role)) return null;
  const names = rolesOf(topic)!.map((r) => roleNames[r] ?? r);
  return t('Only {0} can do this.', new Intl.ListFormat(language).format(names));
}
