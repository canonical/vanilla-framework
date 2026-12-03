const path = require('path');
const postcss = require('postcss');
const sass = require('sass');

let cachedRoot;

const compileLinksAst = () => {
  if (!cachedRoot) {
    const css = sass.compileString(
      `
        @import 'base_placeholders';
        @import 'base_icon-definitions';
        @import 'base_themes';
        @import 'base_links';
        @import 'patterns_links';

        @include vf-b-placeholders;
        @include vf-b-themes;
        @include vf-b-links;
        @include vf-p-links;
      `,
      {
        loadPaths: [path.join(__dirname, '..', 'scss')],
        silenceDeprecations: ['global-builtin', 'import', 'mixed-decls'],
      },
    ).css;
    cachedRoot = postcss.parse(css);
  }

  return cachedRoot;
};

const getSpecificity = (selector) => {
  let classes = (selector.match(/\.[a-zA-Z0-9_-]+|:(?!not\()[a-zA-Z0-9_-]+/g) || []).length;
  let types = (selector.replace(/\.[a-zA-Z0-9_-]+|:[a-zA-Z0-9_-]+(\([^)]*\))?/g, ' ').match(/\b[a-zA-Z][a-zA-Z0-9-]*\b/g) || []).length;
  return classes * 100 + types;
};

const matchesElement = (selector, {theme, classNames = [], states = []}) => {
  const parts = selector.trim().split(/\s+/);
  const target = parts[parts.length - 1];
  const ancestor = parts.length > 1 ? parts.slice(0, -1).join(' ') : null;

  if (ancestor) {
    if (ancestor !== `.is-${theme}`) return false;
  }

  // Must not require a pseudo-state that is absent (or :not(:focus-visible) when focus-visible is active)
  if (target.includes(':not(:focus-visible)') && states.includes('focus-visible')) return false;

  const withoutNot = target.replace(/:not\([^)]*\)/g, '');
  const reqType = withoutNot.match(/^([a-zA-Z][a-zA-Z0-9-]*)/);
  if (reqType && reqType[1] !== 'a') return false;

  const reqClasses = withoutNot.match(/\.[a-zA-Z0-9_-]+/g) || [];
  if (!reqClasses.every((cls) => classNames.includes(cls.slice(1)))) return false;

  const reqStates = withoutNot.match(/:[a-zA-Z0-9_-]+/g) || [];
  if (!reqStates.every((st) => states.includes(st.slice(1)))) return false;

  return Boolean(reqType || reqClasses.length || reqStates.length);
};

const resolveLinkStyles = ({theme = 'light', classNames = [], states = []}) => {
  const root = compileLinksAst();
  const customProps = new Map();
  const matched = [];
  let order = 0;

  root.walkRules((rule) => {
    for (const sel of rule.selectors) {
      const trimmed = sel.trim();
      if (trimmed === ':root' || trimmed === `.is-${theme}`) {
        rule.walkDecls((decl) => {
          if (decl.prop.startsWith('--')) customProps.set(decl.prop, decl.value);
        });
      }
      if (matchesElement(trimmed, {theme, classNames, states})) {
        const spec = getSpecificity(trimmed);
        rule.walkDecls((decl) => {
          matched.push({prop: decl.prop, value: decl.value, spec, order: order++});
        });
      }
    }
  });

  const resolved = {};
  matched
    .sort((a, b) => a.spec - b.spec || a.order - b.order)
    .forEach(({prop, value}) => {
      if (prop.startsWith('--')) {
        customProps.set(prop, value);
      } else {
        resolved[prop] = value;
      }
    });

  const resolveVars = (val) => val.replace(/var\((--[a-zA-Z0-9-]+)\)/g, (_, name) => (customProps.has(name) ? resolveVars(customProps.get(name)) : _));
  for (const [prop, value] of Object.entries(resolved)) {
    resolved[prop] = resolveVars(value);
  }
  return resolved;
};

test('Light, paper, and dark themes resolve link and focus colours as expected', () => {
  expect(resolveLinkStyles({theme: 'light'})).toMatchObject({
    color: '#06c',
    'text-decoration': 'none',
  });
  expect(resolveLinkStyles({theme: 'paper'})).toMatchObject({
    color: '#06c',
    'text-decoration': 'none',
  });
  expect(resolveLinkStyles({theme: 'dark'})).toMatchObject({
    color: '#69c',
    'text-decoration': 'none',
  });
  expect(resolveLinkStyles({theme: 'dark', states: ['visited']}).color).toBe('#a679d2');
  expect(resolveLinkStyles({theme: 'light', states: ['visited']}).color).toBe('#7d42b8');
});

test('Base links and .p-link preserve hover underline and themed focus outline states', () => {
  for (const classNames of [[], ['p-link']]) {
    const hover = resolveLinkStyles({theme: 'dark', classNames, states: ['hover']});
    expect(hover['text-decoration']).toBe('underline');
    expect(hover['text-decoration-thickness']).toBe('1px');
    expect(hover['text-underline-offset']).toBe('0.075em');

    const focusVisible = resolveLinkStyles({theme: 'dark', classNames, states: ['focus', 'focus-visible']});
    expect(focusVisible.outline).toContain('#9cf');
    expect(focusVisible['outline-offset']).toBe('0');
  }
});

test('Inverted links enforce a non-colour underline indicator across all states and cascade over base links', () => {
  const rest = resolveLinkStyles({theme: 'dark', classNames: ['p-link--inverted']});
  expect(rest).toMatchObject({
    color: 'hsl(0, 0%, 100%)',
    'font-weight': '550',
    'text-decoration': 'underline',
    'text-decoration-thickness': '1px',
    'text-underline-offset': '0.075em',
  });

  const visited = resolveLinkStyles({theme: 'dark', classNames: ['p-link--inverted'], states: ['visited']});
  expect(visited.color).toBe('rgba(255, 255, 255, 0.6)');
  expect(visited['text-decoration']).toBe('underline');

  // Hover and active must restore default text colour and thicken underline even on visited links
  for (const state of ['hover', 'active']) {
    const activeHover = resolveLinkStyles({theme: 'dark', classNames: ['p-link--inverted'], states: ['visited', state]});
    expect(activeHover.color).toBe('hsl(0, 0%, 100%)');
    expect(activeHover['text-decoration']).toBe('underline');
    expect(activeHover['text-decoration-thickness']).toBe('2px');
  }

  const focused = resolveLinkStyles({theme: 'dark', classNames: ['p-link--inverted'], states: ['focus', 'focus-visible']});
  expect(focused.outline).toContain('#9cf');
  expect(focused['outline-offset']).toBe('0');
});

test('Soft links preserve default text colour at rest and visited, with link colour and underline on hover', () => {
  const rest = resolveLinkStyles({theme: 'dark', classNames: ['p-link--soft']});
  expect(rest.color).toBe('hsl(0, 0%, 100%)');
  expect(rest['text-decoration']).toBe('none');

  const visited = resolveLinkStyles({theme: 'dark', classNames: ['p-link--soft'], states: ['visited']});
  expect(visited.color).toBe('hsl(0, 0%, 100%)');
  expect(visited['text-decoration']).toBe('none');

  const hover = resolveLinkStyles({theme: 'dark', classNames: ['p-link--soft'], states: ['hover']});
  expect(hover.color).toBe('#69c');
  expect(hover['text-decoration']).toBe('underline');

  const visitedHover = resolveLinkStyles({theme: 'dark', classNames: ['p-link--soft'], states: ['visited', 'hover']});
  expect(visitedHover.color).toBe('#69c');

  const selected = resolveLinkStyles({theme: 'light', classNames: ['p-link--soft', 'is-selected']});
  expect(selected.color).toBe('#000');
  expect(selected['font-weight']).toBe('550');
});
