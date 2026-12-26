import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import * as chatApi from '../../api/chat';
import { logInAs, show } from '../../test/render';
import { HelpChat } from './HelpChat';
import * as recorder from './recorder';

vi.mock('../../api/chat');

const sound = new Blob(['sound'], { type: 'audio/wav' });
const recording = { stop: vi.fn(), cancel: vi.fn() };
const input = () => screen.getByLabelText<HTMLInputElement>('Your question');
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

async function openChat() {
  show(<HelpChat />);
  await press('Help');
  await screen.findByText(/Answers by/);
}

beforeEach(() => {
  logInAs('ENGINEER');
  vi.mocked(chatApi.getChatStatus).mockResolvedValue({ enabled: true, name: 'Google Gemini', left: 5, voice: true });
  vi.spyOn(recorder, 'canRecord').mockReturnValue(true);
  vi.spyOn(recorder, 'startRecording').mockResolvedValue(recording);
  recording.stop.mockReset().mockResolvedValue(sound);
  recording.cancel.mockReset();
});

it('writes what was said after what was typed, asks for no language and doesn’t send it', async () => {
  vi.mocked(chatApi.transcribe).mockResolvedValue('مين صاحب المشروع؟');
  await openChat();
  expect(screen.queryByRole('combobox')).toBeNull();
  await userEvent.type(input(), 'سؤال:');
  await press('Speak');
  await press('Stop and write');
  await waitFor(() => expect(input().value).toBe('سؤال: مين صاحب المشروع؟'));
  expect(chatApi.transcribe).toHaveBeenCalledWith(sound);
  expect(chatApi.askChat).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Speak' })).toBeTruthy();
});

it('says so when nothing was heard, without asking the server', async () => {
  recording.stop.mockResolvedValue(null);
  await openChat();
  await press('Speak');
  await press('Stop and write');
  expect((await screen.findByRole('alert')).textContent).toMatch(/heard nothing/);
  expect(chatApi.transcribe).not.toHaveBeenCalled();
});

it('says what to do when the microphone is blocked', async () => {
  vi.mocked(recorder.startRecording).mockRejectedValue(new DOMException('no', 'NotAllowedError'));
  await openChat();
  await press('Speak');
  expect((await screen.findByRole('alert')).textContent).toMatch(/microphone is blocked/);
});

it('turns the microphone off when the chat is closed', async () => {
  await openChat();
  await press('Speak');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Stop and write' })).toBeTruthy());
  await press('Help');
  expect(recording.cancel).toHaveBeenCalled();
});

it('has no microphone when the server can’t listen', async () => {
  vi.mocked(chatApi.getChatStatus).mockResolvedValue({ enabled: true, name: 'Claude', left: 5, voice: false });
  await openChat();
  expect(screen.queryByRole('button', { name: 'Speak' })).toBeNull();
});

it('makes a correct WAV file', () => {
  const wav = recorder.toWav(new Float32Array([0, 1, -1, 2]));
  const view = new DataView(wav);
  expect(wav.byteLength).toBe(52);
  expect(new TextDecoder().decode(wav.slice(0, 4))).toBe('RIFF');
  expect(view.getUint32(24, true)).toBe(16000);
  expect([44, 46, 48, 50].map((at) => view.getInt16(at, true))).toEqual([0, 32767, -32767, 32767]);
});
