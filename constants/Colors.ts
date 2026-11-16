// FishWiz Brand Palette
// Translated from professional web design (React/Tailwind)
// CSS source: hsl(184,31%,14%) bg, hsl(46,41%,92%) cream, hsl(38,45%,48%) gold, hsl(356,57%,58%) accent
// Do not add logic here — color constants only.

export const Colors = {
  // Backgrounds
  bgPrimary:   '#192d2f', // hsl(184,31%,14%) — dark charcoal teal, main screen bg
  bgSecondary: '#1e3638', // slightly lighter teal — overlays, pressed states

  // Foreground text (on dark bg)
  cream:       '#f0e9d8', // hsl(46,41%,92%) — warm cream, primary text
  creamMuted:  '#c8bfa8', // dimmed cream — secondary text
  creamDim:    '#8a8070', // muted — labels, hints, inactive states

  // Primary accent — brownish gold (from beer/heritage palette)
  gold:        '#b18943', // hsl(38,45%,48%) — primary accent, borders, active states

  // Accent — salmon/pink (trout stripe color)
  accent:      '#d0575f', // hsl(356,57%,58%) — Stocked tags, salmon highlights

  // Card surfaces — warm weathered cream
  cardBg:        '#f0e9d8', // hsl(46,41%,92%) — card backgrounds
  cardText:      '#192d2f', // same as bgPrimary — dark text on cream cards
  cardTextMuted: '#3a5050', // medium — secondary text on cards
  cardTextDim:   '#6a7c7a', // dim — labels/hints on cards, inactive icons
  cardBorder:    '#192d2f33', // card-foreground at 20% opacity — vintage border

  // Semantic status colors
  statusGood:    '#4a9e6b', // muted green — normal flow, good conditions
  statusWarn:    '#b18943', // gold — high flow, warning
  statusDanger:  '#b84a3a', // brick red — flood, danger
  statusUnknown: '#6b7c7a', // muted teal-gray — unavailable data

  // Tag colors (badge-style pills)
  tagStockedBg:     '#d0575f1a', // accent at 10%
  tagStockedBorder: '#d0575f',
  tagWildBg:        '#b189431a', // gold at 10%
  tagWildBorder:    '#b18943',
  tagTypeBg:        '#192d2f0d', // card-foreground at 5%
  tagTypeBorder:    '#192d2f33', // card-foreground at 20%
};
