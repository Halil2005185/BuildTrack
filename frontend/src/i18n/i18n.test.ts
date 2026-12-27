import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';
import ar from './ar.json';
import { setWords, t, tServer } from '.';
import tr from './tr.json';

// Every text the code gives to t(), plural() and <Rich>.
function textsOfTheCode(): Set<string> {
  const found = new Set<string>();
  const files = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.*'], { query: '?raw', import: 'default', eager: true });
  for (const [file, code] of Object.entries(files)) {
    const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node)) {
        const name = node.expression.getText();
        const texts = name === 't' ? [node.arguments[0]] : name === 'plural' ? [node.arguments[1], node.arguments[2]] : [];
        for (const text of texts) if (text && ts.isStringLiteral(text)) found.add(text.text);
      }
      if (ts.isJsxAttribute(node) && node.name.getText() === 'text' && node.parent.parent.getText().startsWith('<Rich') && node.initializer && ts.isStringLiteral(node.initializer)) found.add(node.initializer.text);
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return found;
}

const places = (text: string) => (text.match(/\{\d+\}/g) ?? []).sort().join();

describe.each([['Turkish', tr], ['Arabic', ar]])('%s', (_name, words) => {
  it('has every text of the interface', () => {
    const missing = [...textsOfTheCode()].filter((text) => !(text in words.ui));
    expect(missing).toEqual([]);
  });
  it('has the same {0} places as the English text', () => {
    const wrong = [...Object.entries<string>(words.ui), ...Object.entries<string>(words.server)].filter(([text, translation]) => {
      const forms = translation.split('|');
      // The Arabic words for one and two need no number.
      return forms.length === 1 ? places(text) !== places(translation) : forms.length !== 4 || forms.slice(2).some((form) => places(form) !== places(text));
    });
    expect(wrong).toEqual([]);
  });
  it('has no texts that are not used anymore', () => {
    const used = textsOfTheCode();
    expect(Object.keys(words.ui).filter((text) => !used.has(text))).toEqual([]);
  });
});

it('both languages know the same messages of the server', () => {
  expect(Object.keys(tr.server).sort()).toEqual(Object.keys(ar.server).sort());
});

describe('texts', () => {
  afterEach(() => setWords({ ui: {}, server: {} }));

  it('stay English without a translation', () => {
    expect(t('{0} of {1} floors', 3, 9)).toBe('3 of 9 floors');
    expect(tServer('Something new')).toBe('Something new');
  });
  it('use the Arabic word that fits the number', () => {
    setWords(ar);
    expect([1, 2, 5, 11, 100].map((n) => t('{0} floors', n))).toEqual(['طابق واحد', 'طابقان', '5 طوابق', '11 طابقاً', '100 طابقاً']);
  });
  it('translate a message of the server with the names in it', () => {
    setWords(tr);
    expect(tServer('Finish Carpentry (formwork), Concrete on floor 3 first')).toContain(tr.server.Concrete);
    expect(tServer('Finish Carpentry (formwork), Concrete on floor 3 first')).not.toContain('Finish');
    expect(tServer('You are not on the project Garden Tower. Ask your company admin to add you.')).toContain('Garden Tower');
  });
});
