import { describe, expect, it } from 'vitest';
import type { UserRole } from '../../store/authStore';
import { askHelp, suggestTopics, whoCanDoIt } from './helpService';
import { helpTopics } from './helpTopics';

const ask = async (question: string, role: UserRole = 'ENGINEER') => askHelp(question, { view: 'overview', role });
const topic = (id: string) => helpTopics.find((t) => t.id === id)!;

describe('ready answers', () => {
  it.each([
    ['how do i upload an ifc file', 'model-ifc'],
    ['why is the floor locked', 'floor-locked'],
    ['i forgot my password', 'password'],
    ['i forgot the qr code', 'attendance-hand'],
    ['who is late', 'attendance-late'],
    ['what is cpi', 'cpi-spi'],
    ['how to add buildings', 'building-add'],
  ])('answers "%s"', async (question, id) => {
    expect((await ask(question)).topic?.id).toBe(id);
  });

  it('doesn’t invent an answer', async () => {
    const reply = await ask('best pizza in istanbul');
    expect(reply.topic).toBeUndefined();
    expect(reply.suggestions.length).toBeGreaterThan(0);
  });

  it('suggests employees only what they can do', () => {
    const ids = suggestTopics({ view: 'overview', role: 'EMPLOYEE' }, 50).map((t) => t.id);
    expect(ids).toContain('attendance-scan');
    for (const id of ['project-create', 'cost-record', 'model-use']) expect(ids).not.toContain(id);
  });

  it('says who can do it', () => {
    expect(whoCanDoIt(topic('building-add'), 'EMPLOYEE')).toBe('Only company admins and engineers can do this.');
    expect(whoCanDoIt(topic('building-add'), 'ENGINEER')).toBeNull();
  });

  it('has no two topics with the same id', () => {
    expect(new Set(helpTopics.map((t) => t.id)).size).toBe(helpTopics.length);
  });
});
