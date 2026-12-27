import { t } from '../../i18n';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircleQuestionMark, Mic, SendHorizontal, Square, X } from 'lucide-react';
import { askChat, getChatStatus } from '../../api/chat';
import { getErrorMessage } from '../../api/client';
import type { AppView } from '../../components/layout/Sidebar';
import { viewFromPath, viewPath } from '../../app/paths';
import { queryKeys } from '../../hooks/queryKeys';
import { useProject } from '../../hooks/useProjects';
import { useAuthStore, type User } from '../../store/authStore';
import { answerTopic, askHelp, guideText, suggestTopics, topicText, whoCanDoIt, type HelpContext, type HelpReply } from './helpService';
import type { HelpTopic } from './helpTopics';
import { speechLanguages, useDictation, type SpeechLanguage } from './useDictation';

type Message = { from: 'user'; text: string } | { from: 'help'; reply: HelpReply };
const noMessages: Message[] = [];
const MAX_QUESTION = 500;

const pageNames: Record<AppView, string> = {
  overview: t('All projects'), team: t('Team'), payroll: t('Payroll'), companies: t('Companies'), buildings: t('Buildings'), model: t('3D model'),
  estimation: t('Cost & quantity estimation'), management: t('Project management'), reports: t('Reports'), plans: t('Plans'), attendance: t('Attendance'), alerts: t('Alerts'),
};

/** The help button in the corner of every page. It stays mounted, so the chat is kept while moving between pages. */
export function HelpChat() {
  const user = useAuthStore((state) => state.user);
  const { pathname } = useLocation();
  if (!user || pathname === '/login') return null;
  return <Chat key={user.id} user={user} pathname={pathname} />;
}

function Chat({ user, pathname }: { user: User; pathname: string }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [busyChat, setBusyChat] = useState<string | null>(null);   // the chat that waits for an answer
  const busy = busyChat !== null;
  // What is said is added to what was already typed. It is not sent by itself, so a wrong word can be corrected first.
  const typed = useRef('');
  const speech = useDictation((text) => setDraft(`${typed.current} ${text}`.trim().slice(0, MAX_QUESTION)));
  const ai = useQuery({ queryKey: queryKeys.chatStatus, queryFn: getChatStatus, enabled: open });
  const queryClient = useQueryClient();
  const button = useRef<HTMLButtonElement>(null);
  const lastQuestion = useRef<HTMLDivElement>(null);

  const context: HelpContext = { view: viewFromPath(pathname), role: user.role };
  const projectId = matchPath('/projects/:projectId/*', pathname)?.params.projectId;
  const projectName = useProject(open && ai.data?.enabled ? projectId : undefined).data?.name;

  // Every project has its own chat, so an answer about one project is never mixed with another.
  const [chats, setChats] = useState<Record<string, Message[]>>({});
  const chatId = projectId ?? 'all';
  const messages = chats[chatId] ?? noMessages;

  // Bring the new question to the top, so its answer is read from the start.
  useEffect(() => {
    if (open) lastQuestion.current?.scrollIntoView({ block: 'start' });
  }, [messages, open]);

  function toggleMicrophone() {
    if (speech.listening) return speech.stop();
    typed.current = draft.trim();
    speech.start();
  }

  function close() {
    speech.cancel();
    setOpen(false);
    button.current?.focus();
  }

  // An answer goes to the chat of its question, also when another project was opened meanwhile.
  const add = (...news: Message[]) => setChats((all) => ({ ...all, [chatId]: [...(all[chatId] ?? []), ...news] }));

  // The last questions with their answers, so "and yesterday?" is understood.
  function history() {
    const turns = messages.flatMap((message, i) => {
      const next = messages[i + 1];
      if (message.from !== 'user' || next?.from !== 'help') return [];
      const { text, topic } = next.reply;
      return [{ question: message.text, answer: (text ?? (topic ? topicText(topic) : '')).slice(0, 4000) }];
    });
    return turns.filter((turn) => turn.answer).slice(-4);
  }

  async function answer(question: string): Promise<HelpReply> {
    if (!ai.data?.enabled) return askHelp(question, context);
    try {
      return { text: await askChat({ question, projectId, guide: guideText(user.role), history: history() }), suggestions: [] };
    } catch (error) {
      // The ready answers still work without the AI.
      return { ...askHelp(question, context), warning: getErrorMessage(error) };
    } finally {
      void queryClient.invalidateQueries({ queryKey: queryKeys.chatStatus });   // one message less
      void queryClient.invalidateQueries({ queryKey: queryKeys.aiBalance });
    }
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const question = draft.trim();
    if (!question || busy) return;
    speech.cancel();
    setBusyChat(chatId);
    setDraft('');
    add({ from: 'user', text: question });
    const reply = await answer(question);
    add({ from: 'help', reply });
    setBusyChat(null);
  }

  const pick = (topic: HelpTopic) => {
    if (!busy) add({ from: 'user', text: topic.question }, { from: 'help', reply: answerTopic(topic, context) });
  };
  const lastUserMessage = messages.findLastIndex((message) => message.from === 'user');

  return (
    <>
      <button ref={button} type="button" aria-label={t('Help')} title={t('Help')} aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className="fixed end-5 bottom-5 z-50 grid print:hidden size-12 cursor-pointer place-items-center rounded-full border-0 bg-primary !text-white shadow-lg hover:bg-primary/90 max-sm:end-3 max-sm:bottom-3">
        {open ? <X size={22} aria-hidden /> : <MessageCircleQuestionMark size={24} aria-hidden />}
      </button>

      {open && (
        <section role="dialog" aria-label={t('Help')} onKeyDown={(event) => event.key === 'Escape' && close()}
          className="fixed end-5 bottom-20 z-50 flex print:hidden h-[min(560px,calc(100dvh-110px))] w-[380px] flex-col overflow-hidden rounded-lg border border-line bg-surface text-primary shadow-2xl max-sm:end-3 max-sm:bottom-[68px] max-sm:w-[calc(100%-24px)]">
          <header className="border-b border-line px-4 py-3">
            <h2 className="m-0 text-base font-bold">{t('Help')}</h2>
            <p className="mt-0.5 mb-0 text-xs text-muted">{ai.data?.enabled ? t('Answers by {0}. They can be wrong, so check important numbers. Messages left: {1}', ai.data.name, ai.data.left) : t('Ready answers about using SITEBOARD')}</p>
          </header>

          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4" aria-live="polite">
            {messages.length === 0 && (
              <Answer reply={{ text: t('Hi {0}, {1}', user.name.split(' ')[0], projectName ? t('ask me about {0}, or how to use SITEBOARD.', projectName) : t('what do you need help with?')), suggestions: suggestTopics(context) }} context={context} onPick={pick} />
            )}
            {messages.map((message, i) =>
              message.from === 'user' ? (
                <div key={i} dir="auto" ref={i === lastUserMessage ? lastQuestion : undefined}
                  className="max-w-[85%] scroll-mt-4 self-end rounded-lg bg-primary px-3 py-2 text-sm break-words text-white">{message.text}</div>
              ) : (
                <Answer key={i} reply={message.reply} context={context} onPick={pick}
                  onOpenPage={(view) => navigate(viewPath(view, projectId))} />
              ),
            )}
            {busyChat === chatId && <p className="m-0 text-sm text-muted" role="status">{t('Thinking…')}</p>}
          </div>

          {speech.error && <p className="m-0 border-t border-line px-4 pt-2 text-xs text-danger" role="alert">{speech.error}</p>}
          <form onSubmit={send} className="flex gap-2 border-t border-line p-3">
            <input autoFocus value={draft} maxLength={MAX_QUESTION} dir="auto" onChange={(event) => { speech.cancel(); setDraft(event.target.value); }}
              aria-label={t('Your question')} placeholder={speech.listening ? t('Listening…') : speech.supported ? t('Type or speak…') : t('Type a question…')}
              className="h-10 min-w-0 flex-1 rounded-md border border-line bg-surface px-3 text-sm text-primary max-sm:text-base" />
            {speech.supported && (
              <>
                <select aria-label={t('Language you speak')} title={t('Language you speak')} value={speech.language} onChange={(event) => speech.changeLanguage(event.target.value as SpeechLanguage)}
                  className="h-10 w-13 shrink-0 cursor-pointer rounded-md border border-line bg-surface px-1.5 text-xs font-semibold text-primary max-sm:text-base">
                  {Object.entries(speechLanguages).map(([id, { label, name }]) => <option key={id} value={id} aria-label={name}>{label}</option>)}
                </select>
                <button type="button" onClick={toggleMicrophone} disabled={busy} aria-label={speech.listening ? t('Stop the microphone') : t('Speak')} title={speech.listening ? t('Stop the microphone') : t('Speak')}
                  className={`grid size-10 shrink-0 cursor-pointer place-items-center rounded-md border disabled:cursor-not-allowed disabled:opacity-50 ${speech.listening ? 'animate-pulse border-danger bg-danger !text-white motion-reduce:animate-none' : 'border-line bg-surface !text-primary hover:bg-surface-subtle'}`}>
                  {speech.listening ? <Square size={16} fill="currentColor" aria-hidden /> : <Mic size={18} aria-hidden />}
                </button>
              </>
            )}
            <button type="submit" aria-label={t('Send')} disabled={busy || !draft.trim()}
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-brand !text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50">
              <SendHorizontal size={18} aria-hidden />
            </button>
          </form>
        </section>
      )}
    </>
  );
}

function Answer({ reply, context, onPick, onOpenPage }: {
  reply: HelpReply;
  context: HelpContext;
  onPick: (topic: HelpTopic) => void;
  onOpenPage?: (view: AppView) => void;
}) {
  const { topic } = reply;
  const text = reply.text ?? topic?.text;
  const onlyFor = topic && whoCanDoIt(topic, context.role);
  const page = topic?.views[0];
  // The Team page is only open to company admins.
  const canOpen = page && page !== context.view && !onlyFor && (page !== 'team' || context.role === 'COMPANY_ADMIN');

  return (
    <div className="flex flex-col gap-2 text-sm leading-normal">
      {reply.warning && <p className="m-0 text-xs text-warning">{reply.warning}</p>}
      {text && <p dir="auto" className="m-0 break-words whitespace-pre-wrap">{text}</p>}
      {topic?.steps && (
        <ol className="m-0 flex list-decimal flex-col gap-1.5 ps-5">
          {topic.steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
      )}
      {topic?.note && <p className="m-0 text-muted">{topic.note}</p>}
      {onlyFor && <p className="m-0 font-semibold">{onlyFor}</p>}
      {canOpen && onOpenPage && (
        <button type="button" onClick={() => onOpenPage(page)}
          className="cursor-pointer self-start border-0 bg-transparent p-0 text-sm font-semibold !text-blue underline underline-offset-2">{t('Open')}{' '}{pageNames[page]}
        </button>
      )}
      {reply.suggestions.length > 0 && (
        <ul className="m-0 mt-1 flex list-none flex-col gap-1.5 p-0">
          {reply.suggestions.map((next) => (
            <li key={next.id}>
              <button type="button" onClick={() => onPick(next)}
                className="w-full cursor-pointer rounded-md border border-line bg-surface px-3 py-2 text-start text-sm text-primary hover:bg-surface-subtle">
                {next.question}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
