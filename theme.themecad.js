// ThemeCAD theme module for 0x800 — open in https://pcad.cognotik.com/
// or solve directly with: node .themecad/themecad.mjs solve theme.themecad.js --strict --json
export default {
  project: '0x800',

  output: {
    css: 'tokens.css',
    manifest: 'src/themes.js',
    prefix: 'color-',
    format: 'oklch',
    scope: ':root',
    switchMode: ['attribute'],
    defaultTheme: 'mainMenu',
    fallback: false,
  },

  pcad: `# 0x800 — parametric OKLab colour system (11 themes across light & dark polarities)
# Preserves light, dark, and high-contrast themes and adds expressive chromatic palettes.
space oklab
units none deg
gamut srgb

var glowStep     = 0.03   locked  # canvas -> surfaceGlow (radial glow behind hex board)
var s1Step       = -0.05  locked  # canvas -> surface1 (empty hex cells)
var s2Step       = -0.025 locked  # canvas -> surface2 (buttons & pad)
var s3Step       = -0.06  locked  # canvas -> surface3 (button hover)
var cardStep     = 0.03   locked  # canvas -> card (overlay dialog)
var accentDH     = 130    locked  # colour-theory hue harmony from brand
var accentC      = 0.16   locked  # secondary accent chroma
var accentL      = 0.50   locked  # target lightness for secondary accent
var textL        = 0.27   locked  # target lightness for primary body text
var mutedL       = 0.48   locked  # target lightness for muted labels & meta
var cellDotL     = 0.72   locked  # target lightness for empty-cell ·· glyph
var borderL      = 0.58   locked  # target lightness for UI borders
var onBrandL     = 0.98   locked  # target lightness for text on brand / focus
var panelFgL     = 0.95   locked  # target lightness for score panel value text
var panelMutedL  = 0.74   locked  # target lightness for score panel caption
var tile1FgL     = 0.43   locked  # target lightness for 0x1 tile label
var tile2FgL     = 0.43   locked  # target lightness for 0x2 tile label
var brandHoverStep = -0.07 locked # brand -> brandHover lightness step
var onAccentL    = 0.98   locked  # target lightness for text on accent
var linkL        = 0.45   locked  # target lightness for links on canvas
var linkC        = 0.15   locked  # chroma for links
var statusL      = 0.45   locked  # target lightness for semantic status tokens
var statusC      = 0.14   locked  # chroma for success / warning
var dangerC      = 0.17   locked  # chroma for danger
var textFloor    = 7      locked  # AAA body text
var mutedFloor   = 4.5    locked  # AA muted labels & meta
var borderFloor  = 3      locked  # UI borders & dividers
var onBrandFloor = 4.5    locked  # AA text on brand / focus
var accentFloor  = 4.5    locked  # AA secondary accent on canvas

# ---- inputs (light = default warm parchment) ----------------------------
point canvas      at #f6f1e7               anchor      # page background
point brand       at #3462c4               anchor      # focus ring & primary brand
point panel       at #2a251d               anchor      # score / best badge background
point gold        at #8f6b00               anchor      # 0x800 trophy & score gain highlight
point readingGray at oklch(35% 0.014 82)   orientation # hue/chroma family for text & borders

# tile palette — one step per exponent, hue rotating through the wheel
point tile1     at #f5f0e6 anchor
point tile2     at #efe4cf anchor
point tile4     at #f4b183 anchor
point tile4Fg   at #201a12 anchor
point tile8     at #ef8354 anchor
point tile8Fg   at #2a1206 anchor
point tile10    at #c0331c anchor
point tile10Fg  at #fdf9f3 anchor
point tile20    at #b8305e anchor
point tile20Fg  at #fdf9f3 anchor
point tile40    at #9a34c4 anchor
point tile40Fg  at #fdf9f3 anchor
point tile80    at #6c4bd1 anchor
point tile80Fg  at #fdf9f3 anchor
point tile100   at #3462c4 anchor
point tile100Fg at #fdf9f3 anchor
point tile200   at #1c6f96 anchor
point tile200Fg at #fdf9f3 anchor
point tile400   at #22b39a anchor
point tile400Fg at #06201c anchor
point tile800   at #ffce3a anchor
point tile800Fg at #2a2000 anchor
point tile1000   at #b8ff3a anchor
point tile1000Fg at #12200a anchor
point tile2000   at #6cffd1 anchor
point tile2000Fg at #04211a anchor
point tile4000   at #ff6cd1 anchor
point tile4000Fg at #22041a anchor
point tile8000   at #101014 anchor
point tile8000Fg at #ffce3a anchor

# ---- derived outputs (seeds = light) ------------------------------------
point surfaceGlow at oklch(98.5% 0.012 85) derived  # radial stage glow
point surface1    at oklch(90% 0.022 84)   derived  # empty hex cells
point surface2    at oklch(92.5% 0.018 84) derived  # buttons & direction pad
point surface3    at oklch(89% 0.022 84)   derived  # button hover
point card        at oklch(98.5% 0.008 85) derived  # overlay card
point text        at oklch(27% 0.014 82)   derived  # primary copy
point textMuted   at oklch(48% 0.014 82)   derived  # meta & log copy
point cellDot     at oklch(72% 0.016 82)   derived  # empty cell ·· glyph
point border      at oklch(58% 0.014 82)   derived  # borders & dividers
point accent      at oklch(50% 0.16 32)    derived  # colour-theory secondary accent
point onBrand     at oklch(98% 0.01 260)   derived  # text on brand / focus
point panelFg     at oklch(95% 0.012 85)   derived  # score panel primary text
point panelMuted  at oklch(74% 0.012 85)   derived  # score panel label
point tile1Fg     at oklch(43% 0.018 80)   derived  # 0x1 tile label
point tile2Fg     at oklch(43% 0.018 80)   derived  # 0x2 tile label
point brandHover  at oklch(45% 0.16 263)   derived  # hover state for brand
point onAccent    at oklch(98% 0.012 33)   derived  # text on accent
point link        at oklch(45% 0.15 263)   derived  # links on canvas
point success     at oklch(45% 0.14 148)   derived  # positive / success status
point warning     at oklch(48% 0.13 78)    derived  # warning status
point danger      at oklch(46% 0.17 26)    derived  # destructive / danger status

# ---- surfaces: lightness offsets from canvas ----------------------------
dL canvas surfaceGlow = glowStep
dL canvas surface1    = s1Step
dL canvas surface2    = s2Step
dL canvas surface3    = s3Step
dL canvas card        = cardStep
lock H canvas surfaceGlow surface1 surface2 surface3 card weight 0.3
lock C canvas surfaceGlow surface1 surface2 surface3 card weight 0.3

# ---- reading family: tinted neutral text, muted & borders ---------------
lock H readingGray text textMuted cellDot border weight 0.3
lock C readingGray text textMuted cellDot border weight 0.3
L text      = textL    weight 0.2
L textMuted = mutedL   weight 0.2
L cellDot   = cellDotL weight 0.4
L border    = borderL  weight 0.2
contrast text canvas      >= textFloor
contrast textMuted canvas >= mutedFloor
contrast border canvas    >= borderFloor

# ---- score panel foregrounds --------------------------------------------
lock H readingGray panelFg panelMuted weight 0.2
lock C readingGray panelFg panelMuted weight 0.2
L panelFg    = panelFgL    weight 0.2
L panelMuted = panelMutedL weight 0.2
contrast panelFg panel    >= 7
contrast panelMuted panel >= 4.5

# ---- colour-theory secondary accent & on-brand --------------------------
dH brand accent = accentDH
C accent = accentC
L accent = accentL weight 0.2
contrast accent canvas >= accentFloor

lock H brand onBrand weight 0.2
C onBrand = 0.012
L onBrand = onBrandL weight 0.2
contrast onBrand brand >= onBrandFloor

# ---- brand hover, on-accent, link & semantic status tokens --------------
dL brand brandHover = brandHoverStep
lock H brand brandHover weight 0.3
lock C brand brandHover weight 0.3

lock H accent onAccent weight 0.2
C onAccent = 0.012
L onAccent = onAccentL weight 0.2
contrast onAccent accent >= 4.5

lock H brand link weight 0.3
C link = linkC weight 0.2
L link = linkL weight 0.2
contrast link canvas >= 4.5

H success = 148 weight 0.3
C success = statusC weight 0.2
L success = statusL weight 0.2
contrast success canvas >= 4.5

H warning = 78 weight 0.3
C warning = statusC weight 0.2
L warning = statusL weight 0.2
contrast warning canvas >= 4.5

H danger = 26 weight 0.3
C danger = dangerC weight 0.2
L danger = statusL weight 0.2
contrast danger canvas >= 4.5

# ---- low-tile foregrounds (solved against every theme's tile1 / tile2) --
lock H readingGray tile1Fg tile2Fg weight 0.2
lock C readingGray tile1Fg tile2Fg weight 0.2
L tile1Fg = tile1FgL weight 0.2
L tile2Fg = tile2FgL weight 0.2
contrast tile1Fg tile1 >= 4.5
contrast tile2Fg tile2 >= 4.5

# ---- static tile pair WCAG AA contrast verification ---------------------
contrast tile4Fg tile4       >= 4.5
contrast tile8Fg tile8       >= 4.5
contrast tile10Fg tile10     >= 4.5
contrast tile20Fg tile20     >= 4.5
contrast tile40Fg tile40     >= 4.5
contrast tile80Fg tile80     >= 4.5
contrast tile100Fg tile100   >= 4.5
contrast tile200Fg tile200   >= 4.5
contrast tile400Fg tile400   >= 4.5
contrast tile800Fg tile800   >= 4.5
contrast tile1000Fg tile1000 >= 4.5
contrast tile2000Fg tile2000 >= 4.5
contrast tile4000Fg tile4000 >= 4.5
contrast tile8000Fg tile8000 >= 4.5

# =========================================================================
# LIGHT THEMES
# =========================================================================

theme newGame {
  canvas at #f6f1e7
  brand  at #3462c4
}

theme questLog {
  canvas      at oklch(92% 0.032 68)
  brand       at oklch(48% 0.145 36)
  panel       at oklch(28% 0.038 44)
  gold        at oklch(52% 0.135 82)
  readingGray at oklch(28% 0.025 52)
  tile1       at oklch(95% 0.024 72)
  tile2       at oklch(88% 0.036 66)
  var glowStep    = 0.035
  var s1Step      = -0.055
  var s2Step      = -0.03
  var s3Step      = -0.07
  var cardStep    = 0.04
  var accentDH    = 180
  var accentC     = 0.13
  var accentL     = 0.44
  var textL       = 0.22
  var mutedL      = 0.44
  var cellDotL    = 0.68
  var borderL     = 0.54
  var onBrandL    = 0.98
  var panelFgL    = 0.95
  var panelMutedL = 0.74
  var tile1FgL    = 0.36
  var tile2FgL    = 0.34
  surfaceGlow at oklch(95.5% 0.032 68)
  surface1    at oklch(86.5% 0.032 68)
  surface2    at oklch(89% 0.032 68)
  surface3    at oklch(85% 0.032 68)
  card        at oklch(96% 0.032 68)
  text        at oklch(22% 0.025 52)
  textMuted   at oklch(44% 0.025 52)
  cellDot     at oklch(68% 0.025 52)
  border      at oklch(54% 0.025 52)
  accent      at oklch(44% 0.13 216)
  onBrand     at oklch(98% 0.012 36)
  panelFg     at oklch(95% 0.025 52)
  panelMuted  at oklch(74% 0.025 52)
  tile1Fg     at oklch(36% 0.025 52)
  tile2Fg     at oklch(34% 0.025 52)
  brandHover  at oklch(41% 0.145 36)
  onAccent    at oklch(98% 0.012 216)
  link        at oklch(44% 0.145 36)
  success     at oklch(44% 0.14 148)
  warning     at oklch(46% 0.13 78)
  danger      at oklch(45% 0.17 26)
}

theme powerUp {
  canvas      at oklch(93% 0.028 128)
  brand       at oklch(44% 0.125 148)
  panel       at oklch(26% 0.032 145)
  gold        at oklch(52% 0.13 88)
  readingGray at oklch(26% 0.022 145)
  tile1       at oklch(96% 0.022 126)
  tile2       at oklch(89% 0.034 130)
  var glowStep    = 0.035
  var s1Step      = -0.055
  var s2Step      = -0.03
  var s3Step      = -0.065
  var cardStep    = 0.04
  var accentDH    = 180
  var accentC     = 0.14
  var accentL     = 0.44
  var textL       = 0.22
  var mutedL      = 0.44
  var cellDotL    = 0.68
  var borderL     = 0.54
  var onBrandL    = 0.98
  var panelFgL    = 0.95
  var panelMutedL = 0.74
  var tile1FgL    = 0.36
  var tile2FgL    = 0.34
  surfaceGlow at oklch(96.5% 0.028 128)
  surface1    at oklch(87.5% 0.028 128)
  surface2    at oklch(90% 0.028 128)
  surface3    at oklch(86.5% 0.028 128)
  card        at oklch(97% 0.028 128)
  text        at oklch(22% 0.022 145)
  textMuted   at oklch(44% 0.022 145)
  cellDot     at oklch(68% 0.022 145)
  border      at oklch(54% 0.022 145)
  accent      at oklch(44% 0.14 328)
  onBrand     at oklch(98% 0.012 148)
  panelFg     at oklch(95% 0.022 145)
  panelMuted  at oklch(74% 0.022 145)
  tile1Fg     at oklch(36% 0.022 145)
  tile2Fg     at oklch(34% 0.022 145)
  brandHover  at oklch(37% 0.125 148)
  onAccent    at oklch(98% 0.012 328)
  link        at oklch(44% 0.125 148)
  success     at oklch(44% 0.14 148)
  warning     at oklch(46% 0.13 78)
  danger      at oklch(45% 0.17 26)
}

theme sakura {
  canvas      at oklch(94% 0.022 14)
  brand       at oklch(48% 0.155 352)
  panel       at oklch(27% 0.036 355)
  gold        at oklch(52% 0.135 80)
  readingGray at oklch(26% 0.02 355)
  tile1       at oklch(97% 0.016 14)
  tile2       at oklch(90% 0.028 12)
  var glowStep    = 0.03
  var s1Step      = -0.05
  var s2Step      = -0.028
  var s3Step      = -0.065
  var cardStep    = 0.035
  var accentDH    = 155
  var accentC     = 0.125
  var accentL     = 0.44
  var textL       = 0.22
  var mutedL      = 0.45
  var cellDotL    = 0.70
  var borderL     = 0.55
  var onBrandL    = 0.98
  var panelFgL    = 0.95
  var panelMutedL = 0.75
  var tile1FgL    = 0.36
  var tile2FgL    = 0.34
  surfaceGlow at oklch(97% 0.022 14)
  surface1    at oklch(89% 0.022 14)
  surface2    at oklch(91.2% 0.022 14)
  surface3    at oklch(87.5% 0.022 14)
  card        at oklch(97.5% 0.022 14)
  text        at oklch(22% 0.02 355)
  textMuted   at oklch(45% 0.02 355)
  cellDot     at oklch(70% 0.02 355)
  border      at oklch(55% 0.02 355)
  accent      at oklch(44% 0.125 147)
  onBrand     at oklch(98% 0.012 352)
  panelFg     at oklch(95% 0.02 355)
  panelMuted  at oklch(75% 0.02 355)
  tile1Fg     at oklch(36% 0.02 355)
  tile2Fg     at oklch(34% 0.02 355)
  brandHover  at oklch(41% 0.155 352)
  onAccent    at oklch(98% 0.012 147)
  link        at oklch(45% 0.15 352)
  success     at oklch(45% 0.14 148)
  warning     at oklch(47% 0.13 78)
  danger      at oklch(46% 0.17 26)
}

# =========================================================================
# DARK THEMES
# =========================================================================

theme mainMenu {
  canvas      at #0f1116
  brand       at #7aa2ff
  panel       at #1a1d26
  gold        at #ffce3a
  readingGray at oklch(90% 0.012 260)
  tile1       at #2e3140
  tile2       at #3b3f52
  var glowStep    = 0.055
  var s1Step      = 0.05
  var s2Step      = 0.07
  var s3Step      = 0.115
  var cardStep    = 0.04
  var accentDH    = 135
  var accentC     = 0.18
  var accentL     = 0.70
  var textL       = 0.92
  var mutedL      = 0.72
  var cellDotL    = 0.38
  var borderL     = 0.52
  var onBrandL    = 0.18
  var panelFgL    = 0.94
  var panelMutedL = 0.74
  var tile1FgL    = 0.87
  var tile2FgL    = 0.91
  var brandHoverStep = 0.07
  var onAccentL   = 0.16
  var linkL       = 0.78
  var linkC       = 0.14
  var statusL     = 0.76
  var statusC     = 0.15
  var dangerC     = 0.17
  surfaceGlow at oklch(23% 0.012 265)
  surface1    at oklch(22.5% 0.012 265)
  surface2    at oklch(24.5% 0.012 265)
  surface3    at oklch(29% 0.012 265)
  card        at oklch(21.5% 0.012 265)
  text        at oklch(92% 0.012 260)
  textMuted   at oklch(72% 0.012 260)
  cellDot     at oklch(38% 0.012 260)
  border      at oklch(52% 0.012 260)
  accent      at oklch(70% 0.18 37)
  onBrand     at oklch(18% 0.012 262)
  panelFg     at oklch(94% 0.012 260)
  panelMuted  at oklch(74% 0.012 260)
  tile1Fg     at oklch(87% 0.012 260)
  tile2Fg     at oklch(91% 0.012 260)
  brandHover  at oklch(79% 0.14 265)
  onAccent    at oklch(16% 0.012 40)
  link        at oklch(78% 0.14 265)
  success     at oklch(76% 0.15 148)
  warning     at oklch(80% 0.14 78)
  danger      at oklch(72% 0.17 26)
}

theme hydroZone {
  canvas      at oklch(22% 0.062 252)
  brand       at oklch(84% 0.135 202)
  panel       at oklch(28% 0.062 252)
  gold        at oklch(88% 0.15 88)
  readingGray at oklch(94% 0.022 242)
  tile1       at oklch(30% 0.06 250)
  tile2       at oklch(37% 0.065 245)
  var glowStep    = 0.06
  var s1Step      = 0.05
  var s2Step      = 0.075
  var s3Step      = 0.12
  var cardStep    = 0.045
  var accentDH    = 180
  var accentC     = 0.15
  var accentL     = 0.78
  var textL       = 0.94
  var mutedL      = 0.76
  var cellDotL    = 0.44
  var borderL     = 0.56
  var onBrandL    = 0.18
  var panelFgL    = 0.95
  var panelMutedL = 0.78
  var tile1FgL    = 0.90
  var tile2FgL    = 0.93
  var brandHoverStep = 0.06
  var onAccentL   = 0.16
  var linkL       = 0.82
  var linkC       = 0.135
  var statusL     = 0.78
  var statusC     = 0.15
  var dangerC     = 0.17
  surfaceGlow at oklch(28% 0.062 252)
  surface1    at oklch(27% 0.062 252)
  surface2    at oklch(29.5% 0.062 252)
  surface3    at oklch(34% 0.062 252)
  card        at oklch(26.5% 0.062 252)
  text        at oklch(94% 0.022 242)
  textMuted   at oklch(76% 0.022 242)
  cellDot     at oklch(44% 0.022 242)
  border      at oklch(56% 0.022 242)
  accent      at oklch(78% 0.15 22)
  onBrand     at oklch(18% 0.012 202)
  panelFg     at oklch(95% 0.022 242)
  panelMuted  at oklch(78% 0.022 242)
  tile1Fg     at oklch(90% 0.022 242)
  tile2Fg     at oklch(93% 0.022 242)
  brandHover  at oklch(90% 0.135 202)
  onAccent    at oklch(16% 0.012 22)
  link        at oklch(82% 0.135 202)
  success     at oklch(78% 0.15 148)
  warning     at oklch(82% 0.14 78)
  danger      at oklch(74% 0.17 26)
}

theme jungleBiome {
  canvas      at oklch(20% 0.038 158)
  brand       at oklch(88% 0.175 130)
  panel       at oklch(26% 0.04 158)
  gold        at oklch(88% 0.15 92)
  readingGray at oklch(94% 0.016 155)
  tile1       at oklch(28% 0.038 158)
  tile2       at oklch(35% 0.045 154)
  var glowStep    = 0.055
  var s1Step      = 0.045
  var s2Step      = 0.07
  var s3Step      = 0.115
  var cardStep    = 0.04
  var accentDH    = 120
  var accentC     = 0.14
  var accentL     = 0.78
  var textL       = 0.94
  var mutedL      = 0.75
  var cellDotL    = 0.42
  var borderL     = 0.55
  var onBrandL    = 0.18
  var panelFgL    = 0.95
  var panelMutedL = 0.76
  var tile1FgL    = 0.89
  var tile2FgL    = 0.93
  var brandHoverStep = 0.05
  var onAccentL   = 0.16
  var linkL       = 0.84
  var linkC       = 0.15
  var statusL     = 0.78
  var statusC     = 0.15
  var dangerC     = 0.17
  surfaceGlow at oklch(25.5% 0.038 158)
  surface1    at oklch(24.5% 0.038 158)
  surface2    at oklch(27% 0.038 158)
  surface3    at oklch(31.5% 0.038 158)
  card        at oklch(24% 0.038 158)
  text        at oklch(94% 0.016 155)
  textMuted   at oklch(75% 0.016 155)
  cellDot     at oklch(42% 0.016 155)
  border      at oklch(55% 0.016 155)
  accent      at oklch(78% 0.14 250)
  onBrand     at oklch(18% 0.012 130)
  panelFg     at oklch(95% 0.016 155)
  panelMuted  at oklch(76% 0.016 155)
  tile1Fg     at oklch(89% 0.016 155)
  tile2Fg     at oklch(93% 0.016 155)
  brandHover  at oklch(93% 0.175 130)
  onAccent    at oklch(16% 0.012 250)
  link        at oklch(84% 0.15 130)
  success     at oklch(78% 0.15 148)
  warning     at oklch(82% 0.14 78)
  danger      at oklch(74% 0.17 26)
}

theme synthwave {
  canvas      at oklch(17% 0.058 294)
  brand       at oklch(74% 0.22 335)
  panel       at oklch(23% 0.062 294)
  gold        at oklch(88% 0.17 90)
  readingGray at oklch(94% 0.022 295)
  tile1       at oklch(26% 0.062 294)
  tile2       at oklch(33% 0.072 302)
  var glowStep    = 0.06
  var s1Step      = 0.05
  var s2Step      = 0.075
  var s3Step      = 0.12
  var cardStep    = 0.045
  var accentDH    = -150
  var accentC     = 0.15
  var accentL     = 0.82
  var textL       = 0.94
  var mutedL      = 0.76
  var cellDotL    = 0.42
  var borderL     = 0.56
  var onBrandL    = 0.14
  var panelFgL    = 0.95
  var panelMutedL = 0.77
  var tile1FgL    = 0.90
  var tile2FgL    = 0.94
  var brandHoverStep = 0.07
  var onAccentL   = 0.14
  var linkL       = 0.80
  var linkC       = 0.16
  var statusL     = 0.78
  var statusC     = 0.15
  var dangerC     = 0.17
  surfaceGlow at oklch(23% 0.058 294)
  surface1    at oklch(22% 0.058 294)
  surface2    at oklch(24.5% 0.058 294)
  surface3    at oklch(29% 0.058 294)
  card        at oklch(21.5% 0.058 294)
  text        at oklch(94% 0.022 295)
  textMuted   at oklch(76% 0.022 295)
  cellDot     at oklch(42% 0.022 295)
  border      at oklch(56% 0.022 295)
  accent      at oklch(82% 0.15 185)
  onBrand     at oklch(14% 0.012 335)
  panelFg     at oklch(95% 0.022 295)
  panelMuted  at oklch(77% 0.022 295)
  tile1Fg     at oklch(90% 0.022 295)
  tile2Fg     at oklch(94% 0.022 295)
  brandHover  at oklch(81% 0.22 335)
  onAccent    at oklch(14% 0.012 185)
  link        at oklch(80% 0.16 335)
  success     at oklch(78% 0.15 148)
  warning     at oklch(82% 0.14 78)
  danger      at oklch(74% 0.17 26)
}

theme rosewood {
  canvas      at oklch(19% 0.052 350)
  brand       at oklch(82% 0.125 62)
  panel       at oklch(25% 0.054 350)
  gold        at oklch(88% 0.14 86)
  readingGray at oklch(94% 0.018 15)
  tile1       at oklch(27% 0.052 350)
  tile2       at oklch(34% 0.058 354)
  var glowStep    = 0.055
  var s1Step      = 0.045
  var s2Step      = 0.07
  var s3Step      = 0.115
  var cardStep    = 0.04
  var accentDH    = 150
  var accentC     = 0.125
  var accentL     = 0.78
  var textL       = 0.94
  var mutedL      = 0.75
  var cellDotL    = 0.42
  var borderL     = 0.55
  var onBrandL    = 0.18
  var panelFgL    = 0.95
  var panelMutedL = 0.76
  var tile1FgL    = 0.89
  var tile2FgL    = 0.93
  var brandHoverStep = 0.06
  var onAccentL   = 0.16
  var linkL       = 0.82
  var linkC       = 0.125
  var statusL     = 0.78
  var statusC     = 0.15
  var dangerC     = 0.17
  surfaceGlow at oklch(24.5% 0.052 350)
  surface1    at oklch(23.5% 0.052 350)
  surface2    at oklch(26% 0.052 350)
  surface3    at oklch(30.5% 0.052 350)
  card        at oklch(23% 0.052 350)
  text        at oklch(94% 0.018 15)
  textMuted   at oklch(75% 0.018 15)
  cellDot     at oklch(42% 0.018 15)
  border      at oklch(55% 0.018 15)
  accent      at oklch(78% 0.125 212)
  onBrand     at oklch(18% 0.012 62)
  panelFg     at oklch(95% 0.018 15)
  panelMuted  at oklch(76% 0.018 15)
  tile1Fg     at oklch(89% 0.018 15)
  tile2Fg     at oklch(93% 0.018 15)
  brandHover  at oklch(88% 0.125 62)
  onAccent    at oklch(16% 0.012 212)
  link        at oklch(82% 0.125 62)
  success     at oklch(78% 0.15 148)
  warning     at oklch(82% 0.14 78)
  danger      at oklch(74% 0.17 26)
}

theme amber {
  canvas      at oklch(16% 0.026 70)
  brand       at oklch(82% 0.155 78)
  panel       at oklch(22% 0.028 70)
  gold        at oklch(88% 0.16 88)
  readingGray at oklch(94% 0.025 76)
  tile1       at oklch(25% 0.03 70)
  tile2       at oklch(32% 0.038 72)
  var glowStep    = 0.055
  var s1Step      = 0.05
  var s2Step      = 0.075
  var s3Step      = 0.12
  var cardStep    = 0.04
  var accentDH    = 180
  var accentC     = 0.14
  var accentL     = 0.76
  var textL       = 0.93
  var mutedL      = 0.74
  var cellDotL    = 0.40
  var borderL     = 0.54
  var onBrandL    = 0.18
  var panelFgL    = 0.95
  var panelMutedL = 0.76
  var tile1FgL    = 0.89
  var tile2FgL    = 0.93
  var brandHoverStep = 0.06
  var onAccentL   = 0.16
  var linkL       = 0.82
  var linkC       = 0.15
  var statusL     = 0.78
  var statusC     = 0.15
  var dangerC     = 0.17
  surfaceGlow at oklch(21.5% 0.026 70)
  surface1    at oklch(21% 0.026 70)
  surface2    at oklch(23.5% 0.026 70)
  surface3    at oklch(28% 0.026 70)
  card        at oklch(20% 0.026 70)
  text        at oklch(93% 0.025 76)
  textMuted   at oklch(74% 0.025 76)
  cellDot     at oklch(40% 0.025 76)
  border      at oklch(54% 0.025 76)
  accent      at oklch(76% 0.14 258)
  onBrand     at oklch(18% 0.012 78)
  panelFg     at oklch(95% 0.025 76)
  panelMuted  at oklch(76% 0.025 76)
  tile1Fg     at oklch(89% 0.025 76)
  tile2Fg     at oklch(93% 0.025 76)
  brandHover  at oklch(88% 0.155 78)
  onAccent    at oklch(16% 0.012 258)
  link        at oklch(82% 0.15 78)
  success     at oklch(78% 0.15 148)
  warning     at oklch(82% 0.14 78)
  danger      at oklch(74% 0.17 26)
}

theme hardcoreMode {
  canvas      at #000000
  brand       at #ffe600
  panel       at #ffffff
  gold        at #ffe600
  readingGray at oklch(100% 0 0)
  tile1       at #ffffff
  tile2       at #ffe600
  tile4       at #00e5ff
  tile4Fg     at #000000
  tile8       at #ff9ecf
  tile8Fg     at #000000
  tile10      at #9dff57
  tile10Fg    at #000000
  tile20      at #ffb347
  tile20Fg    at #000000
  tile40      at #a8c8ff
  tile40Fg    at #000000
  tile80      at #ff6b6b
  tile80Fg    at #000000
  tile100     at #c9a6ff
  tile100Fg   at #000000
  tile200     at #7dffc8
  tile200Fg   at #000000
  tile400     at #ffd6a5
  tile400Fg   at #000000
  tile800     at #ffe600
  tile800Fg   at #000000
  tile1000    at #baff29
  tile1000Fg  at #000000
  tile2000    at #57d8ff
  tile2000Fg  at #000000
  tile4000    at #ffabab
  tile4000Fg  at #000000
  tile8000    at #ffffff
  tile8000Fg  at #000000
  var glowStep    = 0
  var s1Step      = 0.22
  var s2Step      = 0.14
  var s3Step      = 0.26
  var cardStep    = 0.08
  var accentDH    = -80
  var accentC     = 0.20
  var accentL     = 0.72
  var textL       = 1
  var mutedL      = 0.86
  var cellDotL    = 0.58
  var borderL     = 0.96
  var onBrandL    = 0.08
  var panelFgL    = 0.08
  var panelMutedL = 0.34
  var tile1FgL    = 0.08
  var tile2FgL    = 0.08
  var brandHoverStep = -0.08
  var onAccentL   = 0.08
  var linkL       = 0.88
  var linkC       = 0.16
  var statusL     = 0.82
  var statusC     = 0.16
  var dangerC     = 0.19
  surfaceGlow at oklch(0% 0 0)
  surface1    at oklch(22% 0 0)
  surface2    at oklch(14% 0 0)
  surface3    at oklch(26% 0 0)
  card        at oklch(8% 0 0)
  text        at oklch(100% 0 0)
  textMuted   at oklch(86% 0 0)
  cellDot     at oklch(58% 0 0)
  border      at oklch(96% 0 0)
  accent      at oklch(72% 0.20 26)
  onBrand     at oklch(8% 0.012 106)
  panelFg     at oklch(8% 0 0)
  panelMuted  at oklch(34% 0 0)
  tile1Fg     at oklch(8% 0 0)
  tile2Fg     at oklch(8% 0 0)
  brandHover  at oklch(84% 0.19 101)
  onAccent    at oklch(8% 0.012 21)
  link        at oklch(88% 0.16 101)
  success     at oklch(82% 0.16 148)
  warning     at oklch(84% 0.16 78)
  danger      at oklch(76% 0.19 26)
}

solver gauss-newton iterations 200 tolerance 1e-6`,

  preview: {
    html: `<div class="top">
  <div class="logo"><span class="muted">0x</span>800</div>
  <div class="panel"><span class="pk">SCORE</span><span class="pv">0x4A0</span></div>
</div>
<div class="board">
  <div class="hex cell">··</div>
  <div class="hex t1">1</div>
  <div class="hex t2">2</div>
  <div class="hex t10">10</div>
  <div class="hex t100">100</div>
  <div class="hex t800">800</div>
</div>
<div class="card">
  <strong class="acc">SEGMENTATION FAULT</strong>
  <p>Primary text meets 7:1 AAA; <span class="muted">muted meta</span> meets 4.5:1 AA.</p>
  <span class="btn primary">new game</span>
  <span class="btn">theme</span>
</div>`,
    css: `body { margin: 0; padding: 18px; font: 14px/1.45 ui-monospace, Menlo, monospace; background: var(--color-canvas); color: var(--color-text); }
.top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
.logo { font-size: 28px; font-weight: 800; }
.muted { color: var(--color-text-muted); }
.panel { background: var(--color-panel); color: var(--color-panel-fg); padding: 6px 10px; border-radius: 8px; }
.pk { display: block; font-size: 10px; letter-spacing: 0.14em; color: var(--color-panel-muted); }
.pv { font-size: 16px; font-weight: 700; }
.board { display: flex; gap: 8px; flex-wrap: wrap; padding: 14px; border-radius: 14px; background: radial-gradient(closest-side, var(--color-surface-glow), transparent); margin-bottom: 14px; }
.hex { width: 44px; height: 50px; display: grid; place-items: center; font-weight: 700; clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%); }
.cell { background: var(--color-surface-1); color: var(--color-cell-dot); }
.t1 { background: var(--color-tile-1); color: var(--color-tile-1-fg); }
.t2 { background: var(--color-tile-2); color: var(--color-tile-2-fg); }
.t10 { background: var(--color-tile-10); color: var(--color-tile-10-fg); }
.t100 { background: var(--color-tile-100); color: var(--color-tile-100-fg); }
.t800 { background: var(--color-tile-800); color: var(--color-tile-800-fg); }
.card { background: var(--color-card); border: 1px solid var(--color-border); border-radius: 12px; padding: 14px; }
.acc { color: var(--color-accent); }
.btn { display: inline-block; padding: 6px 12px; border-radius: 8px; border: 1px solid var(--color-border); background: var(--color-surface-2); color: var(--color-text); margin-right: 6px; font-size: 12px; }
.btn.primary { background: var(--color-brand); color: var(--color-on-brand); border-color: var(--color-brand); }`,
  },
};
