# AGENTS.md

## Good and preferred practices

Use these preferred practices when creating code.

## Coding conventions

* Avoid single-letter variable names. Use short, domain-specific names, even for lambda parameters.
* Avoid long functions and methods.
* Use lowercase `kebab-case` for all source files, test files, and component folders (e.g., `tempo-deck/tempo-deck.tsx`, `use-pwa-install.ts`, `song-db.ts`).
* Put each component into its own `kebab-case` folder under `src/components/` with its implementation files, tests, and `index.ts` barrel export inside.

## Coding styles

* Use a functional style where possible instead of an imperative style.
* Avoid multi-line lambdas.
* Prefer immutability where possible.
* Avoid side effects in functional-style code.
* Use semantic HTML elements (such as `button`, `nav`, `table` and `label`) and make every interactive element accessible: properly labelled, usable with a keyboard, and announced correctly by screen readers.
* Use the design tokens defined in `src/index.css` (such as `--space-4` for spacing, and the colour tokens) instead of one-off values, so the UI stays consistent.
* In tests, find elements the way a user would, by their accessible role, label or text, rather than by CSS classes or test IDs.
* Put generic, reusable helper functions in `src/utils/` and export them from there. Keep feature-specific logic with the feature it belongs to.
* Treat security as a priority, because this is a production app:
  * validate all input (on the server when a backend exists, and at every untrusted client boundary such as file uploads and IndexedDB reads);
  * keep secrets out of the code;
  * make sure users can only see and change their own data.
