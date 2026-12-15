# Bundled product artwork

`public/swdr-192.png` and `public/swdr-512.png` are original SWDR release assets authored on 10 December 2026. The design combines a folded screenplay page, indented text and a coloured revision mark. Both outputs were drawn from geometric primitives and contain no sourced imagery, fonts or third-party icons. The 512 × 512 icon uses a solid background and keeps every mark inside the maskable safe area.

Seven demo portraits introduced in `649c095` and two earlier install icons introduced in `8eb4b7d` had no source or rights record in their commits or file metadata. The release removes those portraits and replaces both install icons. The rc.1 demos used initials. User uploads and linked cast photos continue to resolve through project assets, including in projects saved before the release.

## Studio artwork

The [covers](../src/Cover.tsx) and [illustrated character fallbacks](../src/story/Portrait.tsx) are original procedural vector drawings. Character IDs determine the fallback’s features and palette. These drawings identify fictional records and do not establish an actor’s identity. No external photo search runs when you enter a name.

The [casting record](../src/story/casting.ts) distinguishes selected character art, performer headshots and visual references. Writer-supplied images carry the declared rights, credit, source, selection timestamp and crop. Selection time does not establish the original retrieval date. The owner must check permission for the intended use before sharing or issuing images. Original release artwork and dependency notices retain their own provenance.
