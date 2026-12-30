import { describe, expect, it } from 'vitest';
import { appScreens, importsOf } from '../../scripts/actions/app-screens.mjs';
import { actionCoverage, coverageProblems } from '../../scripts/actions/coverage.mjs';
import { readActions } from '../../scripts/actions/read-actions.mjs';
import { namesAction, namesInTest } from '../../scripts/actions/tested-names.mjs';

describe('reading the actions of a screen', () => {
  it('goes by the name a person sees or hears', () => {
    expect(
      readActions(`
        <><Button onClick={save}><Check /> Save</Button>
        <IconButton label="Close" icon={X} onClick={close} />
        <Button aria-label={open ? 'Hide' : 'Show'}><Eye /></Button>
        <Menu items={[{ label: 'Rename', action: rename }, { label: 'Section title' }]} /></>`),
    ).toEqual(['Save', 'Close', 'Hide', 'Show', 'Rename']);
  });

  it('marks what the app fills in, and joins the words around it', () => {
    expect(
      readActions(
        '<><Button aria-label={`Open ${name}`} /><Button>Make {name} <b>the main one</b></Button></>',
      ),
    ).toEqual(['Open *', 'Make * the main one']);
  });

  it('reads each way a condition can go, and no icon as a word', () => {
    expect(
      readActions(
        '<Button>{on ? <Check /> : <Plus />} {on ? "Pause" : "Resume"} it{busy && <Spinner />}</Button>',
      ),
    ).toEqual(['Pause it', 'Resume it']);
  });

  it("goes by a field's label, without the choices of the field", () => {
    expect(
      readActions('<Label>Don&apos;t repeat <Select><Item value="1">Daily</Item></Select></Label>'),
    ).toEqual(["Don't repeat"]);
  });

  it('uses a title only where nothing else names the control', () => {
    expect(
      readActions(
        '<><Button title="Tip">Save</Button><Row title="Hide" onClick={hide} /><Row title="Storage" /><Input title="3 letters" /></>',
      ),
    ).toEqual(['Save', 'Hide']);
  });

  it('leaves out plain text, controls named elsewhere and work in progress', () => {
    expect(
      readActions('<><p>Hello</p><Button>{label}</Button><Button>Saving…</Button></>'),
    ).toEqual([]);
  });
});

describe('finding an action in a browser test', () => {
  const names = (source, action) => namesAction(namesInTest(source), action);

  it('accepts its exact name, a name it can take and a pattern', () => {
    expect(names("page.getByRole('button', { name: 'Save' })", 'Save')).toBe(true);
    expect(names("page.getByLabel('Open Beta')", 'Open *')).toBe(true);
    expect(names('page.getByRole("button", { name: /^Save( all)?$/ })', 'Save')).toBe(true);
    expect(names('page.getByLabel(`Open ${name}`)', 'Open *')).toBe(true);
    expect(names('page.getByLabel(/^Open Beta$/)', 'Open *')).toBe(true);
    expect(names('page.getByLabel(/^Delete (Beta|Nova)\\?$/)', 'Delete *?')).toBe(true);
  });

  it('refuses a longer name, a comment and a pattern that matches anything', () => {
    expect(names("page.getByText('Save changes')", 'Save')).toBe(false);
    expect(names("// 'Save'", 'Save')).toBe(false);
    expect(names('page.getByText(/.+/)', 'Save')).toBe(false);
    expect(names('expect(style.overflow).toMatch(/hidden|clip/)', 'Show hidden')).toBe(false);
  });
});

it('reports a new action without a test, and a listed one that is tested or gone', () => {
  const coverage = [
    { action: 'Save', screens: ['a.tsx'], tests: ['a.spec.ts'] },
    { action: 'Copy', screens: ['a.tsx'], tests: [] },
    { action: 'Share', screens: ['b.tsx'], tests: [] },
  ];
  expect(coverageProblems(coverage, ['Copy', 'Save', 'Old'])).toEqual([
    'No browser test uses "Share" (b.tsx).',
    '"Save" is tested or gone. Remove it from untested.json.',
    '"Old" is tested or gone. Remove it from untested.json.',
  ]);
  expect(coverageProblems(coverage.slice(0, 2), ['Copy'])).toEqual([]);
});

it('finds what a file loads now, later or for others, and not its types', () => {
  expect(
    importsOf(`
      import { A } from './a';
      import type { B } from './b';
      export { C } from './c';
      const D = lazy(() => import('./d'));`),
  ).toEqual(['./a', './c', './d']);
});

it('covers the shared parts the app loads, and none only the lab shows', () => {
  const screens = appScreens();
  expect(screens).toContain('apps/web/src/components/ui/image-viewer.tsx');
  expect(screens).toContain('apps/web/src/components/ai-elements/confirmation.tsx');
  expect(screens).not.toContain('apps/web/src/components/ai-elements/checkpoint.tsx');
  expect(screens.filter((file) => file.includes('/ui-lab/'))).toEqual([]);
});

it('reads every folder of the app and its browser tests', () => {
  const found = new Map(actionCoverage().map((entry) => [entry.action, entry]));
  expect(found.get('Toggle navigation').screens).toContain('apps/web/src/App.tsx');
  expect(found.get('Create task').tests).toContain('test/chat-workspace/work.spec.ts');
});
