# 1.0.0 evidence index

Private review • 14 December 2026 • [Acceptance and commands](../../../ACCEPTANCE_MATRIX.md) • [Definition of each status](../../../FEATURE_REGISTER.md)

| Evidence | Scope |
| --- | --- |
| [Local checks](local.json) | Original and final Node test names, durations, assertion summaries, corpus, archive, licence and Astryx results |
| [Browsers](browsers.json) | Engine, case, first outcome, duration and separate repeats. The first interrupted integration run is recorded separately. |
| [Installed Free](installed.json) • [window](installed.png) • [200%](installed-zoom-200.png) | Fresh Linux Chrome profile, portable ZIP hash and real zoom |
| [Installed Pro](installed-pro.json) | Ephemeral signed grant. Run on worktree revision `2cb87ff6e1365356cef04a51665ddb24b8117277`, based on frozen app `6f6159d`. Identical verifier integrated as `0fa6637`. |
| [Upgrade](rollback.json) | Two local profiles, ten observations, old and current worker hashes and two-way backups |
| [Gallery inventory](visual-manifest.json) | Browser, source commit, display mode, viewport, file size and SHA-256 for each new image. Use the visual review ZIP offline. |
| [Free accessibility](access/axe.json) | Six Chromium samples. WCAG 2.0, 2.1 and 2.2 A/AA tags, with incomplete rules left open. Adjacent screenshots show the corresponding layouts. |
| [Interchange](interchange/README.md) | Source and cached app PDF reproduction, grid and script coverage, test commands and fixture provenance |
| [Input samples](typing) • [earlier integration](typing/earlier) | Read the [performance report](../../../PERFORMANCE_REPORT.md) before comparing volumes, hardware and measurement definitions. |
| [Source inventory](source.cdx.json) • [web](swdr-1.0.0-local-rc-web.cdx.json) • [portable](swdr-1.0.0-local-rc-portable-pwa.cdx.json) | Source dependencies including tooling, then shipped assets and libraries per archive |
| [Dependency audit](npm-audit.json) • [production](npm-production.json) • [secret review](secret-review.json) | Results apply to the recorded snapshots. Recheck any new release. |

## Reproduce the two-build checks

Extract `git archive f999de01133de17a64e586ef2d178bcaf25572c0` and `git archive 6f6159d2da4d51c4a2b6e19ca1ce2a8b19f0f2bf` into separate directories. Use a private workspace without deployment variables. In each, run `npm ci`, `npm run build` and `npx astryx doctor --built dist`. Set `STUDIO` and `CANDIDATE` below to the absolute paths of the corresponding directories. Serve the first build with Vite Preview on loopback port 4193 and the second on 4188. Use a fresh `RESULTS` directory. From the continuation checkout with its current verification scripts, run the following.

```bash
node scripts/verify-rollback.mjs "$STUDIO/dist" "$CANDIDATE/dist" "$RESULTS/rollback"
SWDR_BASELINE_URL=http://127.0.0.1:4193 SWDR_BROWSER_URL=http://127.0.0.1:4188 \
  SWDR_CANDIDATE_REV=6f6159d SWDR_REVIEW_DIR="$RESULTS/visual-review" \
  node --import tsx scripts/visual-review.mjs
(cd "$RESULTS/visual-review" && sha256sum -c SHA256SUMS)
```

Fresh timestamps, IDs and rendered images can change gallery hashes. The release [checksums](../../../SHA256SUMS) refer to the delivered files. The application packaging command regenerates its four entries. The fifth is the separately generated gallery.

## Security and device checks

Use Gitleaks 8.30.1 with `git --redact=100 --log-opts='--all --full-history' .`, then `dir --redact=100` on dist, each extracted ZIP and the gallery. Review the reported files against the [redacted disposition](secret-review.json) without committing raw reports or secrets. Keep the release origin free of unrelated applications. See the [internal guide](../../../INTERNAL_TESTING_GUIDE.md) for isolated installed verification. A normal headless browser test cannot establish native installation, system shortcut behaviour, assistive technology usability or authorised pricing.

The [vendor template page](https://www.finaldraft.com/support/script-templates/) did not provide an authorised native example during this review. [Final Draft support](https://kb.finaldraft.com/hc/en-us/articles/15575377602580-How-can-I-see-what-certain-templates-look-like-when-they-don-t-have-text-in-them) points to **Help → Sample Scripts → Script** in the licensed application. In an authorised installation, create a disposable original excerpt with a dual block, revision colours, custom paragraph and lock. Keep original bytes privately. Compare import, supported export and reopening in Final Draft, including line numbers, notes and warnings. Log only authorised structural results.
