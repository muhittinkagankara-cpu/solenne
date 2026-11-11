# Fonts

Self-hosted so the build never fetches from Google Fonts. Loaded with
`next/font/local` in `app/layout.tsx`.

| File | Family | Source | License |
|---|---|---|---|
| `Sora-latin-ext.woff2` | Sora, variable wght 100–800 | `ofl/sora/Sora[wght].ttf` in github.com/google/fonts | `Sora-OFL.txt` (SIL OFL 1.1) |
| `JetBrainsMono-latin-ext.woff2` | JetBrains Mono, variable wght 100–800 | `ofl/jetbrainsmono/JetBrainsMono[wght].ttf` in github.com/google/fonts | `JetBrainsMono-OFL.txt` (SIL OFL 1.1) |

Each file holds Google Fonts' `latin` and `latin-ext` ranges together
(Turkish letters included), with all OpenType features and the name table
kept. To rebuild one (fonttools + brotli):

```sh
pyftsubset "Sora[wght].ttf" --flavor=woff2 --layout-features='*' \
  --name-IDs='*' --name-languages='*' --notdef-outline \
  --unicodes="U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD,U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF" \
  --output-file=Sora-latin-ext.woff2
```

Neither license declares a Reserved Font Name, so the subset files may keep
the original family names. The OFL requires the license to travel with the
font files — keep the `*-OFL.txt` files next to them.
