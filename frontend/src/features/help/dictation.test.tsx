import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as chatApi from '../../api/chat';
import { logInAs, show } from '../../test/render';
import { HelpChat } from './HelpChat';

vi.mock('../../api/chat');

// A pretend microphone.
class Recognition {
  static last: Recognition;
  lang = '';
  onresult: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn(() => this.onend?.());
  constructor() {
    Recognition.last = this;
  }
  say = (...words: string[]) => act(() => this.onresult?.({ results: words.map((transcript) => [{ transcript }]) }));
}

const input = () => screen.getByLabelText<HTMLInputElement>('Your question');

async function openChat() {
  show(<HelpChat />);
  await userEvent.click(screen.getByRole('button', { name: 'Help' }));
}

beforeEach(() => {
  localStorage.clear();
  logInAs('ENGINEER');
  vi.mocked(chatApi.getChatStatus).mockResolvedValue({ enabled: false, name: null, left: null });
  vi.stubGlobal('webkitSpeechRecognition', Recognition);
});
afterEach(() => vi.unstubAllGlobals());

it('writes what is said after what was typed, and doesn’t send it', async () => {
  await openChat();
  await userEvent.selectOptions(screen.getByLabelText('Language you speak'), 'tr');
  await userEvent.type(input(), 'Soru:');
  await userEvent.click(screen.getByRole('button', { name: 'Speak' }));
  expect(Recognition.last.lang).toBe('tr-TR');
  Recognition.last.say('proje');
  Recognition.last.say('proje sahibi', ' kim');
  expect(input().value).toBe('Soru: proje sahibi kim');
  await userEvent.click(screen.getByRole('button', { name: 'Stop the microphone' }));
  expect(screen.getByRole('button', { name: 'Speak' })).toBeTruthy();
  expect(input().value).toBe('Soru: proje sahibi kim');
});

it('offers English, Turkish and Arabic, and remembers the choice', async () => {
  localStorage.setItem('siteboard-speech-language', 'xx');
  await openChat();
  const select = screen.getByLabelText<HTMLSelectElement>('Language you speak');
  expect([...select.options].map((option) => option.value)).toEqual(['en', 'tr', 'ar']);
  expect(select.value).toBe('en');
  await userEvent.selectOptions(select, 'ar');
  expect(localStorage.getItem('siteboard-speech-language')).toBe('ar');
  await userEvent.click(screen.getByRole('button', { name: 'Speak' }));
  expect(Recognition.last.lang).toBe('ar-LB');
});

it('writes nothing more after the question was sent', async () => {
  await openChat();
  await userEvent.click(screen.getByRole('button', { name: 'Speak' }));
  const recognition = Recognition.last;
  recognition.say('how do i add a project');
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));
  recognition.say('how do i add a project please');
  expect(recognition.abort).toHaveBeenCalled();
  expect(input().value).toBe('');
});

it('says what to do when the microphone is blocked', async () => {
  await openChat();
  await userEvent.click(screen.getByRole('button', { name: 'Speak' }));
  act(() => { Recognition.last.onerror?.({ error: 'not-allowed' }); Recognition.last.onend?.(); });
  expect(screen.getByRole('alert').textContent).toMatch(/microphone is blocked/);
});

it('has no microphone in a browser that can’t do it', async () => {
  vi.unstubAllGlobals();
  await openChat();
  expect(screen.queryByRole('button', { name: 'Speak' })).toBeNull();
  expect(input()).toBeTruthy();
});
