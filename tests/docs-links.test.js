const path = require('path');
const postcss = require('postcss');
const sass = require('sass');

let cachedBuildCss;
let cachedSiteAst;

const compileBuildCss = () => {
  if (!cachedBuildCss) {
    cachedBuildCss = sass.compile(path.join(__dirname, '..', 'scss', 'build.scss'), {
      loadPaths: [path.join(__dirname, '..', 'scss'), path.join(__dirname, '..', 'node_modules')],
      silenceDeprecations: ['global-builtin', 'import', 'mixed-decls'],
    }).css;
  }

  return cachedBuildCss;
};

const compileSiteAst = () => {
  if (!cachedSiteAst) {
    const css = sass.compile(path.join(__dirname, '..', 'scss', 'docs', 'site.scss'), {
      loadPaths: [path.join(__dirname, '..', 'scss'), path.join(__dirname, '..', 'node_modules')],
      silenceDeprecations: ['global-builtin', 'import', 'mixed-decls'],
    }).css;
    cachedSiteAst = postcss.parse(css);
  }

  return cachedSiteAst;
};

const getSpecificity = (selector) => {
  let maxNotSpec = 0;
  const withoutNot = selector.replace(/:not\(([^)]*)\)/g, (_, inner) => {
    for (const part of inner.split(',')) {
      const partSpec = getSpecificity(part.trim());
      if (partSpec > maxNotSpec) maxNotSpec = partSpec;
    }
    return ' ';
  });
  const classesAndAttrs = (withoutNot.match(/\.[a-zA-Z0-9_-]+|\[[^\]]+\]|:[a-zA-Z0-9_-]+/g) || []).length;
  const types = (withoutNot.replace(/\.[a-zA-Z0-9_-]+|\[[^\]]+\]|:[a-zA-Z0-9_-]+/g, ' ').match(/\b[a-zA-Z][a-zA-Z0-9-]*\b/g) || []).length;
  return classesAndAttrs * 100 + types + maxNotSpec;
};

const matchesSimpleTarget = (simpleSelector, {tag = 'a', theme, ancestors = [], classNames = [], states = []}) => {
  const notGroups = [...simpleSelector.matchAll(/:not\(([^)]*)\)/g)];
  for (const match of notGroups) {
    const excluded = match[1]
      .split(',')
      .map((sel) => sel.trim())
      .filter(Boolean);
    if (
      excluded.some((sel) =>
        /\s/.test(sel) ? matchesSelector(sel, {theme, ancestors, classNames, states}) : matchesSimpleTarget(sel, {tag, theme, ancestors, classNames, states}),
      )
    ) {
      return false;
    }
  }

  const cleaned = simpleSelector.replace(/:not\([^)]*\)/g, '');
  if (/\[[^\]]+\]/.test(cleaned.replace(/\[class\*=[^\]]+\]/g, ''))) return false;

  const typeMatch = cleaned.match(/^([a-zA-Z][a-zA-Z0-9-]*)/);
  if (typeMatch && typeMatch[1] !== tag) return false;

  const attrMatches = [...cleaned.matchAll(/\[class\*=(?:['"]([^'"]+)['"]|([^\]]+))\]/g)].map((m) => (m[1] || m[2]).trim());
  if (!attrMatches.every((val) => classNames.some((cls) => cls.includes(val)))) return false;

  const reqClasses = cleaned.replace(/\[[^\]]+\]/g, '').match(/\.[a-zA-Z0-9_-]+/g) || [];
  if (!reqClasses.every((cls) => classNames.includes(cls.slice(1)))) return false;

  const reqStates = cleaned.replace(/\[[^\]]+\]/g, '').match(/:[a-zA-Z0-9_-]+/g) || [];
  if (!reqStates.every((st) => states.includes(st.slice(1)))) return false;

  return Boolean(typeMatch || reqClasses.length || attrMatches.length || reqStates.length);
};

const matchesAncestorToken = (token, ancestors) => {
  const cleaned = token.trim();
  if (cleaned.startsWith('.')) {
    return ancestors.some((a) => a.classNames.includes(cleaned.slice(1)));
  }
  return ancestors.some((a) => a.tag === cleaned);
};

const splitCombinators = (selector) => {
  const parts = [];
  let current = '';
  let parenDepth = 0;
  let bracketDepth = 0;

  for (const ch of selector.trim()) {
    if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '[') bracketDepth++;
    else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);

    if (/\s/.test(ch) && parenDepth === 0 && bracketDepth === 0) {
      if (current) {
        parts.push(current);
        current = '';
      }
    } else {
      current += ch;
    }
  }

  if (current) parts.push(current);
  return parts;
};

const matchesSelector = (selector, {theme, ancestors = [], classNames = [], states = []}) => {
  if (selector.includes('>') || selector.includes('+') || selector.includes('~')) return false;
  const parts = splitCombinators(selector);
  const target = parts[parts.length - 1];
  const ancestorTokens = parts.slice(0, -1);

  const rootAncestors = theme ? [{tag: 'body', classNames: [`is-${theme}`]}] : [];
  const allAncestors = [...rootAncestors, ...ancestors];
  let idx = 0;
  for (const token of ancestorTokens) {
    let found = false;
    while (idx < allAncestors.length) {
      if (matchesAncestorToken(token, [allAncestors[idx]])) {
        found = true;
        idx++;
        break;
      }
      idx++;
    }
    if (!found) return false;
  }

  return matchesSimpleTarget(target, {tag: 'a', theme, ancestors, classNames, states});
};

const resolveSiteLinkStyles = ({theme = 'paper', ancestors = [], classNames = [], states = []}) => {
  const root = compileSiteAst();
  const customProps = new Map();
  const matched = [];
  let order = 0;

  root.walkRules((rule) => {
    for (const sel of rule.selectors) {
      const trimmed = sel.trim();
      if (trimmed === ':root' || (theme && trimmed === `.is-${theme}`)) {
        rule.walkDecls((decl) => {
          if (decl.prop.startsWith('--')) customProps.set(decl.prop, decl.value);
        });
      }
      if (matchesSelector(trimmed, {theme, ancestors, classNames, states})) {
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

const DOCS_MAIN_ANCESTORS = [
  {tag: 'div', classNames: ['l-docs__main']},
  {tag: 'main', classNames: ['u-fixed-width']},
];

test('Published build.css remains unaffected by documentation inline link rules', () => {
  const buildCss = compileBuildCss();
  expect(buildCss).not.toContain('.l-docs__main main');
});

test('Documentation inline links in paragraphs, lists, tables, blockquotes, and headings remain underlined across states and themes', () => {
  const containers = [
    [{tag: 'p', classNames: []}],
    [
      {tag: 'ul', classNames: []},
      {tag: 'li', classNames: []},
    ],
    [
      {tag: 'table', classNames: []},
      {tag: 'td', classNames: []},
    ],
    [{tag: 'blockquote', classNames: []}],
    [{tag: 'h2', classNames: []}],
  ];

  const themeExpectations = [
    {theme: 'paper', defaultColor: '#06c', visitedColor: '#7d42b8', focusColor: '#2e96ff'},
    {theme: 'dark', defaultColor: '#69c', visitedColor: '#a679d2', focusColor: '#9cf'},
  ];

  for (const container of containers) {
    const ancestors = [...DOCS_MAIN_ANCESTORS, ...container];

    for (const {theme, defaultColor, visitedColor, focusColor} of themeExpectations) {
      const rest = resolveSiteLinkStyles({theme, ancestors});
      expect(rest['text-decoration']).toBe('underline');
      expect(rest['text-decoration-thickness']).toBe('1px');
      expect(rest['text-underline-offset']).toBe('0.075em');
      expect(rest.color).toBe(defaultColor);

      const visited = resolveSiteLinkStyles({theme, ancestors, states: ['visited']});
      expect(visited['text-decoration']).toBe('underline');
      expect(visited['text-decoration-thickness']).toBe('1px');
      expect(visited.color).toBe(visitedColor);

      const hover = resolveSiteLinkStyles({theme, ancestors, states: ['hover']});
      expect(hover['text-decoration']).toBe('underline');
      expect(hover['text-decoration-thickness']).toBe('2px');

      const active = resolveSiteLinkStyles({theme, ancestors, states: ['active']});
      expect(active['text-decoration']).toBe('underline');
      expect(active['text-decoration-thickness']).toBe('2px');

      const focusVisible = resolveSiteLinkStyles({theme, ancestors, states: ['focus', 'focus-visible']});
      expect(focusVisible['text-decoration']).toBe('underline');
      expect(focusVisible.outline).toContain(focusColor);
      expect(focusVisible['outline-offset']).toBe('0');

      const pointerFocus = resolveSiteLinkStyles({theme, ancestors, states: ['focus']});
      expect(pointerFocus['text-decoration']).toBe('underline');
      expect(pointerFocus.outline).toBe('0');
    }
  }

  // Non-UI utility/prose classes must not be excluded by component exclusions
  for (const classNames of [['p-link'], ['help-link'], ['step-link'], ['is-dark'], ['p-button--link']]) {
    const proseClassed = resolveSiteLinkStyles({theme: 'paper', ancestors: DOCS_MAIN_ANCESTORS, classNames});
    expect(proseClassed['text-decoration']).toBe('underline');
  }
});

test('Soft links (.p-link--soft) in documentation prose remain underlined across states and themes while global soft links remain unchanged', () => {
  const paragraphAncestors = [...DOCS_MAIN_ANCESTORS, {tag: 'p', classNames: []}];

  for (const {theme, textColor, linkColor, focusColor} of [
    {theme: 'paper', textColor: '#000', linkColor: '#06c', focusColor: '#2e96ff'},
    {theme: 'dark', textColor: 'hsl(0, 0%, 100%)', linkColor: '#69c', focusColor: '#9cf'},
  ]) {
    const rest = resolveSiteLinkStyles({theme, ancestors: paragraphAncestors, classNames: ['p-link--soft']});
    expect(rest['text-decoration']).toBe('underline');
    expect(rest['text-decoration-thickness']).toBe('1px');
    expect(rest.color).toBe(textColor);

    const visited = resolveSiteLinkStyles({theme, ancestors: paragraphAncestors, classNames: ['p-link--soft'], states: ['visited']});
    expect(visited['text-decoration']).toBe('underline');
    expect(visited.color).toBe(textColor);

    const hover = resolveSiteLinkStyles({theme, ancestors: paragraphAncestors, classNames: ['p-link--soft'], states: ['hover']});
    expect(hover['text-decoration']).toBe('underline');
    expect(hover['text-decoration-thickness']).toBe('2px');
    expect(hover.color).toBe(linkColor);

    const active = resolveSiteLinkStyles({theme, ancestors: paragraphAncestors, classNames: ['p-link--soft'], states: ['active']});
    expect(active['text-decoration']).toBe('underline');
    expect(active['text-decoration-thickness']).toBe('2px');

    const focusVisible = resolveSiteLinkStyles({
      theme,
      ancestors: paragraphAncestors,
      classNames: ['p-link--soft'],
      states: ['focus', 'focus-visible'],
    });
    expect(focusVisible['text-decoration']).toBe('underline');
    expect(focusVisible.outline).toContain(focusColor);
  }

  // Outside .l-docs__main main, .p-link--soft retains its global non-underlined appearance
  const globalSoft = resolveSiteLinkStyles({theme: 'paper', ancestors: [{tag: 'div', classNames: ['p-strip']}], classNames: ['p-link--soft']});
  expect(globalSoft['text-decoration']).toBe('none');
});

test('Button, navigation, pagination, tab, chip, code snippet, and example links preserve existing styling', () => {
  for (const classNames of [
    ['p-button'],
    ['p-button--positive'],
    ['p-pagination__link'],
    ['p-article-pagination__link--next'],
    ['p-tabs__link'],
    ['p-chip'],
    ['p-chip--positive'],
    ['p-list-tree__link'],
    ['p-top__link'],
    ['p-navigation__link'],
    ['p-side-navigation__link'],
    ['js-example'],
  ]) {
    const atRest = resolveSiteLinkStyles({theme: 'paper', ancestors: DOCS_MAIN_ANCESTORS, classNames});
    expect(atRest['text-decoration']).toBe('none');
  }

  for (const classNames of [['p-button--positive'], ['p-chip'], ['p-tabs__link']]) {
    const onHover = resolveSiteLinkStyles({theme: 'paper', ancestors: DOCS_MAIN_ANCESTORS, classNames, states: ['hover']});
    expect(onHover['text-decoration']).toBe('none');
  }

  const listTreeHover = resolveSiteLinkStyles({theme: 'paper', ancestors: DOCS_MAIN_ANCESTORS, classNames: ['p-list-tree__link'], states: ['hover']});
  expect(listTreeHover['text-decoration']).toBe('underline');
  expect(listTreeHover['text-decoration-thickness']).toBe('1px');

  const codeSnippetHeaderLink = resolveSiteLinkStyles({
    theme: 'paper',
    ancestors: [...DOCS_MAIN_ANCESTORS, {tag: 'div', classNames: ['p-code-snippet__header']}],
  });
  expect(codeSnippetHeaderLink['text-decoration']).toBe('none');

  const codeSnippetHeaderHover = resolveSiteLinkStyles({
    theme: 'paper',
    ancestors: [...DOCS_MAIN_ANCESTORS, {tag: 'div', classNames: ['p-code-snippet__header']}],
    states: ['hover'],
  });
  expect(codeSnippetHeaderHover['text-decoration']).toBe('underline');
  expect(codeSnippetHeaderHover['text-decoration-thickness']).toBe('1px');

  const headerNavLink = resolveSiteLinkStyles({
    theme: 'dark',
    ancestors: [
      {tag: 'header', classNames: ['p-navigation']},
      {tag: 'div', classNames: ['l-docs__main']},
    ],
    classNames: ['p-navigation__link'],
  });
  expect(headerNavLink['text-decoration']).toBe('none');

  const footerLink = resolveSiteLinkStyles({
    theme: 'dark',
    ancestors: [
      {tag: 'footer', classNames: ['l-footer--sticky']},
      {tag: 'div', classNames: ['l-docs__main']},
    ],
    classNames: ['is-dark'],
  });
  expect(footerLink['text-decoration']).toBe('none');

  const sideNavLink = resolveSiteLinkStyles({
    theme: 'paper',
    ancestors: [{tag: 'aside', classNames: ['l-docs__sidebar']}],
    classNames: ['p-side-navigation__link'],
  });
  expect(sideNavLink['text-decoration']).toBe('none');
});
