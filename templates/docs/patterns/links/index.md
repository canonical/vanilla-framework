---
wrapper_template: '_layouts/docs.html'
context:
  title: Links | Components
---

Links are used to embed actions or pathways to more information, allowing users to click their way from page to page.

## Default

Default links use the theme's link colour (`#06c` in light and paper themes, `#69c` in dark theme) with an underline on hover and a focus outline when focused. Use default links for inline links within text as well as standalone links.

<div class="embedded-example"><a href="/docs/examples/base/typography/links/" class="js-example">
View example of the default link pattern
</a></div>

## Soft

The `.p-link--soft` class uses the default text colour instead of the link colour at rest (changing to the link colour with an underline on hover). It should be used on hyperlinks where many links are grouped together, such as a link cloud or navigation list, and should not be used inline within body text where it would be indistinguishable from surrounding text.

<div class="embedded-example"><a href="/docs/examples/patterns/links/links-soft/" class="js-example">
View example of the soft link pattern
</a></div>

## Dark

Links fully support Vanilla's theming classes and automatically change colour based on the theme of their parent container (for example, `.is-dark` on a parent container or `<body>`).

In dark theme, default links use a lighter blue (`#69c`, and `#a679d2` when visited) instead of the light-theme blue (`#06c`). On dark theme backgrounds (`#262626`) and solid dark surfaces (`#2d2d2d` or darker), `#69c` achieves at least a 4.5:1 contrast ratio against the background and a 3:1 contrast ratio against surrounding white text. Use standard links inside a dark-themed container for links on dark backgrounds.

[View example of the dark link pattern](/docs/examples/patterns/links/default?theme=dark).

## Inverted

<div class="p-notification--caution">
  <div class="p-notification__content">
    <h3 class="p-notification__title">Deprecated</h3>
    <p class="p-notification__message">Inverted links are deprecated. Standard links in dark theme should be used instead.</p>
  </div>
</div>

For standard dark surfaces (`#2d2d2d` or darker), use default links inside a dark-themed container (`.is-dark`) instead of `.p-link--inverted`.

The `.p-link--inverted` class was previously intended for inline links on dark backgrounds lighter than `#2d2d2d`, gradients, or photographs, where a blue colour cannot simultaneously achieve a 4.5:1 contrast ratio against the background and a 3:1 contrast ratio against surrounding white text (see [WCAG 1.4.1: Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) and [WCAG 1.4.3: Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)). Because `.p-link--inverted` uses the theme's default text colour, it renders in bold with an underline so it remains distinguishable from surrounding text without relying on colour alone. Where possible, place content over a solid dark surface or overlay with `.is-dark` and use standard links.

<div class="embedded-example"><a href="/docs/examples/patterns/links/links-inverted/" class="js-example">
View example of the inverted link pattern
</a></div>

## Back to top

The `.p-top` link can be used to make it easier to go back to the top on long pages. If the page is divided into different sections, you can use more than one per page.

<div class="embedded-example"><a href="/docs/examples/patterns/links/links-back-to-top/" class="js-example">
View example of the back to top pattern
</a></div>

## Skip link

The `.p-link--skip` link is used to help keyboard users navigate quickly to the main content of a page. It should be the first element that can be tabbed to on any page, and should reference either the `<main>` landmark region element, or the ID of an element that contains the main content of the page.

<div class="embedded-example"><a href="/docs/examples/patterns/links/links-skip/" class="js-example">
View example of the back to skip link pattern
</a></div>

## Anchor link

The `.p-link--anchor-heading` class is used to add a visual on-hover state to anchor links.

<div class="embedded-example"><a href="/docs/examples/patterns/links/links-anchor/" class="js-example">
View example of the back to anchor link pattern
</a></div>

## Import

To import just this component into your project, copy the snippet below and include it in your main Sass file.

```scss
// import Vanilla and include base mixins
// this only needs to happen once in a given project
@import 'vanilla-framework';
@include vf-base;

@include vf-p-links;
```

For more information see [Customising Vanilla](/docs/customising-vanilla/) in your projects, which includes overrides and importing instructions.

## React

You can use links in React by installing our react-component library and importing `Link` component.

[See the documentation for our React `Link` component](https://canonical.github.io/react-components/?path=/docs/components-link--docs)
