// Every Project Wallace rule is on, and every limit is the value the
// stylesheet has today, so any regression fails. Lower a limit when the CSS
// gets smaller; raising one needs a reason. Warnings are errors.
//
// The target is the source stylesheet (`src/**/*.css`): `make qa` runs before
// the build, and the source is deterministic, with no hashed file names or
// generated Tailwind utilities. The `@import`s are never resolved.
//
// Counts that must be at least 1 (the plugin rejects 0) sit at 1 for a kind
// the stylesheet does not use, so adding the first one is a deliberate choice.

const config = {
  extends: ["@projectwallace/stylelint-plugin/configs/recommended"],
  rules: {
    // Inapplicable here. `@theme` tokens are consumed by Tailwind utilities in
    // the TSX files (`text-ochre`, `rounded-lg`), which this stylesheet-only
    // check cannot see, so a token without a `var()` is not unused.
    "projectwallace/no-unused-custom-properties": null,
    // Inapplicable here. The `.dark` block redeclares every colour token on
    // purpose, and the rule compares names across the whole file without
    // looking at the selector.
    "projectwallace/no-duplicate-custom-properties": null,

    // Size and volume.
    "projectwallace/max-file-size": 8816,
    "projectwallace/max-lines-of-code": 247,
    "projectwallace/max-embedded-content-size": 466,
    "projectwallace/max-comments": [9, { ignoreCopyrightComments: true }],
    "projectwallace/max-comment-size": [808, { ignoreCopyrightComments: true }],
    "projectwallace/max-rules": 43,
    "projectwallace/max-atrules": 9,
    "projectwallace/max-selectors": 51,
    "projectwallace/max-declarations": 187,

    // Structure and complexity.
    "projectwallace/max-selectors-per-rule": 3,
    "projectwallace/max-declarations-per-rule": 13,
    "projectwallace/max-selector-complexity": 1,
    "max-nesting-depth": 1,
    "selector-max-specificity": "0,3,0",
    "projectwallace/max-spacing-resets": 0,
    // The averages accept whole numbers only, so they are rounded up.
    "projectwallace/max-average-selectors-per-rule": 2,
    "projectwallace/max-average-declarations-per-rule": 4,
    "projectwallace/max-average-selector-complexity": 2,
    // Rounded up to four decimal places.
    "projectwallace/max-average-selector-specificity": [0, 1.1569, 0.4118],
    "projectwallace/max-important-ratio": 0.0107,
    // Rounded down to four decimal places.
    "projectwallace/min-declaration-uniqueness-ratio": 0.7165,
    "projectwallace/min-selector-uniqueness-ratio": 0.9019,

    // Design tokens.
    "projectwallace/max-unique-colors": 28,
    "projectwallace/max-unique-color-formats": 3,
    "projectwallace/max-unique-custom-properties": 23,
    "projectwallace/max-unique-font-families": 2,
    "projectwallace/max-unique-font-sizes": 1,
    "projectwallace/max-unique-line-heights": 2,
    "projectwallace/max-unique-units": 7,
    "projectwallace/max-unique-durations": 4,
    "projectwallace/max-unique-animation-functions": 1,
    "projectwallace/max-unique-gradients": 1,
    "projectwallace/max-unique-border-radiuses": 3,
    "projectwallace/max-unique-box-shadows": 1,
    "projectwallace/max-unique-text-shadows": 1,
    "projectwallace/max-unique-z-indexes": 1,
    "projectwallace/max-unique-keyframes": 1,
    "projectwallace/max-unique-media-queries": 1,
    "projectwallace/max-unique-supports-queries": 1,
    "projectwallace/max-unique-layers": 2,
  },
};

export default config;
