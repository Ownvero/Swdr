# Script interchange

Open **Import script** from Home or within a project. The preview preserves the uploaded file, displays the source and conversion together and flags ambiguous cues. Edit the text or element type in the preview, match AV columns, and review any scene or cue links before committing a reimport. Use **Cancel** to stop the pending batch or **Skip file** to continue after an unusable source.

| Format | Editable import | Export and scope |
| --- | --- | --- |
| Final Draft (.fdx) | Script paragraphs, dual dialogue, scene numbers, basic title page fields, paper and revision markers | FDX preserves supported fields, including mixed revision IDs on unchanged paragraphs and supported revision set attributes. Custom settings, private notes, alternate dialogue and page locks need the original or a native archive. |
| Fountain | Core script elements, dual dialogue, numbered scenes and basic title fields | Fountain export carries those fields. Inline styling, special page breaks and proprietary revision metadata require review. |
| Word / Google Docs (.docx) | Native paragraph text, standard screenplay styles and the first suitable AV table in AV mode | Editable screenplay DOCX or an AV table with timing fields. DOCX pagination depends on Word and its installed fonts. |
| RTF and plain text | RTF text and plain text using the script element review | Plain text carries block text. |
| PDF | Local extraction for supported text-layer PDFs. Mixed or scan-only pages and detected encryption produce recovery guidance. | Shared screenplay layout in points, page and scene numbers, title page and revision colours. ASCII retains Courier. Other supported text selects embedded Noto Sans Mono throughout the PDF. Characters outside the font’s single-cell repertoire stop export with the first unsupported code point. |
| OpenDraft (.odraft) | A limited v1/v2 native reader based on the pinned open source schema. Script elements, AV rows and embedded AV storyboard images are mapped where available. | Import fixture is source-conforming and synthetic. Live OpenDraft round-trip, assets stored outside the file and other OpenDraft feature metadata require verification. |
| Fade In template bundles and Open Screenplay Format | Five official templates imported through both the bundled and bare OSF paths. Dialogue text and recognizable paragraph styles import. | Unsupported template fields include title-page metadata, Act Heading, and page/scene settings. OSF scene numbers, dual dialogue grouping and revision marks can be lost. Fade In manuscript export compatibility is unverified. |
| AV CSV / XLSX / YAML | Mapping for Video, Audio, Duration and optional Start cue. For XLSX the first worksheet is read. | Matching data columns and timings, along with AV Word and PDF exports. Storyboard images travel in the project archive. |
| SWDR project archive (.swdr) | Restore one versioned project with binary assets, named or issued document snapshots and stored links. | ZIP manifest version 1. Export from the script or AV toolbar. Restore into a fresh workspace to preserve the original IDs. |

For two-column sources without timings, select the Video and Audio columns, review the duration inputs, then confirm the use of preview timings. Include the first row as data when the table has no headers. For DOCX supplied by a cloud editor, download the editable file before opening Import.

PDF extraction supports a bounded set of page text structures. It presents a recognisable warning when a page yields no text and offers an OCR or editable re-export route. OCR happens in your chosen PDF editor. Always check the readable content against the retained source after conversion.

`.celtx`, `.cxscript`, `.wdz`, `.sbx`, `.fadein` and `.osf` need real permitted exports and an independent compatibility test. Import routes those files to an editable FDX, Fountain or DOCX conversion in the source editor. For older Final Draft `.fdr`, use Save As FDX.

Inputs are capped at 24 MB compressed and ZIP expansion is capped at 80 MB. Export a standalone archive before clearing local workspace data. Original attachments in the archive are identified by asset ID and keep their bytes.

Revision sources retain their episode IDs even after a working script is unlinked. If that episode has been removed, restoring the revision as a new draft uses the working script's current episode or leaves it standalone. Storyboard images referenced by a retained revision stay in use in Files & media. If a locked page loses its first block, its archive preserves the inactive anchor. Older archives can restore an unmarked inactive anchor when a retained revision contains the original block.

## Final Draft and PDF checks on 14 December 2026

Final Draft interchange is a Pro tool. Free preserves export for FDX imports and their historical revisions. Older projects with retained FDX files lack individual associations and retain export at project level. Native and encrypted backups remain available regardless of tier when the writer has full project access.

A paragraph can carry multiple revision IDs with independent bold, italic and underline boundaries. SWDR preserves these boundaries in unedited paragraphs, including across native archive restore. The writing view uses a block-level revision. Editing a paragraph applies one revision to it. The original source remains available. Revisions preserve the supported display settings, names, marks and colours through a fixed set of XML attributes. Inspect conversion warnings for unsupported data.

The [independent corpus check](../tests/support/interchange-corpus.ts) passed on 11 FDX and nine Fountain files from the [OpenDraft export fixtures](https://github.com/Proteus-Technologies-Private-Limited/OpenDraft/tree/6e96f2879dcc7dc655db35b6ef9825194016ceb7/frontend/src/utils/__snapshots__/exportGolden). Run `node --import tsx tests/support/interchange-corpus.ts /path/to/exportGolden` against that revision. It checks retained file bytes and supported fields after SWDR export and reimport, including 21 numbered scene headings across the FDX files, four dual-dialogue blocks in the dual fixture and mixed revisions in the revisions fixture. It does not establish a native Final Draft round trip, custom element layout or vendor approval.

[PDF tests](../tests/pdf-unicode.test.ts) check both paper sizes, searchable text, the embedded font digest, byte offsets and unsupported-glyph handling. Poppler reported a searchable embedded CID TrueType face on the two multilingual samples. The rendered Letter and A4 pages showed extended Latin, Greek and Cyrillic text, numbered scenes, dual dialogue, revision colour, title credits and emphasis. The original three ASCII PDF SHA-256 checks still pass. Noto Sans Mono uses a 600-unit advance for the selected glyphs. The exporter normalises each run to NFC and simulates bold and oblique on that face. CJK, complex shaping, remaining combining marks, unsupported emoji and physical printer calibration are outside this coverage. Use browser print with an installed font or an editable export, and inspect the result.

## Repeatable checks

Release evidence used first-party Fade In sample templates and OpenDraft exporter goldens. Fade In templates loaded through 10 entry-point checks. The already-imported representations survived a SWDR FDX round trip. OpenDraft FDX goldens preserved 15 numbered scenes, four dual-dialogue blocks and two marked revision blocks. OpenDraft OSF coverage recorded silent losses in the same advanced metadata fields. Native Final Draft-generated FDX, Celtx, WriterDuet, Fade In manuscripts and genuine `.odraft` exports still require permitted samples. [Fade In templates](https://www.fadeinpro.com/page.pl?content=download) [OpenDraft export goldens](https://github.com/Proteus-Technologies-Private-Limited/OpenDraft/tree/6e96f2879dcc7dc655db35b6ef9825194016ceb7/frontend/src/utils/__snapshots__/exportGolden)

Run `node --import tsx --test src/interchange/interchange.test.ts` with Node 22 and installed dependencies. The fixtures check editable script fields, A4 and Letter media boxes, PDF classifications, AV timing and formats, scene and cue identity, and native project archive recovery. Commercial-format claims are limited to the supported fields and conversion exercises above.

## Encrypted project backup

Choose **Export → Encrypted backup**. Enter a strong passphrase of at least 12 characters and keep it separately. Restore with **Import script** and select the `.swdrx` file. You need a secure context such as HTTPS or localhost. Verify the restore in another profile before removing the original. SWDR cannot recover a forgotten passphrase. A damaged file and an incorrect passphrase produce the same authentication error.

Only the exported backup is encrypted. The active database, browser journal and ordinary `.swdr` archives retain their existing storage model. The encrypted file still reveals its size. The 24 MB archive limit applies. Version 1 stores the eight-byte `SWDRLOCK` signature, version byte, random 16-byte salt and 12-byte nonce. PBKDF2-HMAC-SHA256 derives a 256-bit key in 600,000 rounds from the NFC-normalised UTF-8 passphrase. AES-GCM authenticates the header and seals the SWDR archive with a 128-bit tag. [Implementation](../src/interchange/encrypted-backup.ts) · [Independent round trip and damage tests](../tests/encrypted-backup.test.ts)

## Screenplay fidelity

[General, Cast List and custom elements](../SHORTCUT_GUIDE.md#formats-and-host-support) have format-specific fallbacks. Check the import preview before committing. [Six independent fixtures](research/studio-workflows.md#independent-interchange-checks) verify source retention and show where editable FDX or Fountain representations can lose information. Keep the original and a native project archive for reference.
