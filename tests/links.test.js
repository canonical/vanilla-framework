const path = require('path');
const postcss = require('postcss');
const sass = require('sass');

const css = sass.compile(path.join(__dirname, '..', 'scss', 'standalone', 'patterns_links.scss'), {
  loadPaths: [path.join(__dirname, '..', 'node_modules')],
  silenceDeprecations: ['global-builtin', 'import', 'mixed-decls'],
}).css;
const rules = postcss.parse(css).nodes;

const ruleFor = (selector) => rules.find((rule) => rule.type === 'rule' && rule.selector.split(',').some((item) => item.trim() === selector));

const hasTextDecoration = (rule, value) => rule.nodes.some((node) => node.type === 'decl' && node.prop === 'text-decoration' && node.value === value);

test('links in paragraph text are underlined before interaction', () => {
  const rule = ruleFor('p a');
  expect(rule).toBeDefined();
  expect(hasTextDecoration(rule, 'underline')).toBe(true);
});

test('soft links in paragraphs stay underlined after being visited', () => {
  const rule = ruleFor('.p-link--soft:visited');
  expect(rule).toBeDefined();
  expect(hasTextDecoration(rule, 'none')).toBe(false);
});
