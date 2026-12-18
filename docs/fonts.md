# Fonts

Jambo bundles six static font files at build time. Nothing is downloaded at run time (DEC-12).

| File                    | Family and version | Used for                              |
| ----------------------- | ------------------ | ------------------------------------- |
| `Literata-Regular.ttf`  | Literata 3.103     | Bible text                            |
| `Literata-Italic.ttf`   | Literata 3.103     | Italic Bible text, headings in italic |
| `Literata-SemiBold.ttf` | Literata 3.103     | Book and chapter titles               |
| `Inter-Regular.ttf`     | Inter 4.1          | Interface text                        |
| `Inter-Medium.ttf`      | Inter 4.1          | Buttons, tab labels, verse numbers    |
| `Inter-SemiBold.ttf`    | Inter 4.1          | Interface headings                    |

Each file is byte-identical to the file in its official release archive. `assets/fonts/fonts.manifest.json` records the sources and SHA-256 hashes, and a test checks them. Font subsetting (about 1 MB to save) is not done yet. It would be a build-pipeline step; the OFL allows it.

## Licences

Both families are under the SIL Open Font License 1.1, with no Reserved Font Name. The licence texts are in `assets/fonts/licences/` and must ship in the app's open-source notices (Settings > About, M6). The OFL requires the licence to travel with the fonts.

## Known gap: two characters missing from Literata

Literata 3.103 has no glyph for:

- **U+202F narrow no-break space**, used in French typography before `; ! ?` and inside `« »`.
- **U+2011 non-breaking hyphen**.

Android draws both from its fallback font. On the Android 16 virtual device (D-4) they render acceptably, but in a different typeface. This is virtual-device evidence only.

**This is an open owner question; nothing is decided here.** The options recorded in the Phase 4 blueprint (Section 10) are:

1. Map U+202F to U+00A0 and U+2011 to U+2010 when building content packs. This changes Scripture text, so it must fit each translation's licence terms.
2. Leave both to Android's fallback font.
3. Ship a modified Literata under another name, as the OFL allows.

P0 English packs (BSB, WEB) are not expected to use either character; French is P1. The pack pipeline reports any use of them, so the question can be settled before French packs are built.

## Known gap: two Phase 3 weights are not bundled

The Phase 3 type scale names two Literata styles that are not among the six bundled files:

| Style                        | Phase 3 asks for       | The token uses for now |
| ---------------------------- | ---------------------- | ---------------------- |
| Chapter number (64 / 68 sp)  | Literata Light         | Literata Regular       |
| Section heading (18 / 26 sp) | Literata Medium Italic | Literata Italic        |

`src/ui/theme/tokens.ts` marks both with `substitutedFor`, and a test keeps that list visible. **This is an open owner question.** Adding the two static files would add about 0.6 MB (each Literata file is about 0.3 MB) and needs the D-4 render check repeated for them. Keeping the substitutes changes only how those two styles look.
