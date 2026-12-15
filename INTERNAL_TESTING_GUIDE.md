# SWDR 1.0.0 internal testing

Use the [installation guide](INSTALLATION_GUIDE.md) and the exact ZIP listed in [SHA256SUMS](SHA256SUMS). These are review scenarios. Check [acceptance evidence](ACCEPTANCE_MATRIX.md) for recorded results and [release status](RELEASE_STATUS.md) for outstanding gates. A local pass cannot establish live service readiness or commercial approval.

Use disposable, non-private browser profiles and invented material. Keep customer manuscripts, real casting photographs and production credentials out of this exercise. Use a separate profile per starting state. Save the recovery files before removing a test installation.

## Free and existing Studio installations

1. **Start fresh.** Open **SWDR Free** on Projects. Check the comparison and dismiss it with Escape. Create a **Film** called *Morning ferry*. Type `INT. FERRY OFFICE - DAWN`, press Enter and type an action. Use Tab for a character cue, then Enter for dialogue. Add another exchange with a parenthetical. Check suggestions, find and replace, undo, focus mode, title page and pagination. Reload after **Saved on this device** and compare text, line types and scene order.
2. **Check local ownership.** Add a character and a portrait you created. Record image rights, choose **Use as preferred portrait**, save and reload. Check the profile and dialogue evidence. Follow **Production · Pro** to **Schedule**. The upgrade prompt should offer **Explore a Pro sample**. Open it, change a sample scene, then reopen *Morning ferry*. The original text and portrait must survive and its Production route must still require Pro.
3. **Test recovery.** Export Fountain, PDF, a project archive and an encrypted backup. Follow the [restore procedure](INSTALLATION_GUIDE.md#back-up-and-restore). A wrong passphrase must reveal no project preview. Restore the correct file in another profile and inspect the portrait and script. Confirm a duplicate restore cannot overwrite that project. Compare printed Letter and A4 pages against the page view. Record any warning, font substitution or missing content.
4. **Exercise prior access separately.** In a disposable profile with a project saved by the previous Studio package, back up and upgrade at the identical address. Expect **Studio access** while signed out. Open the old project and create a new one. Production should remain available after reload. Follow the rollback procedure with the pre-update copy. Record rollback and forward compatibility separately.
5. **Check stage writing.** Create a **Stage** project, format a Cast List and New Act, then enter a scene, cues and dialogue. Compare the saved draft with its printed copy.

## Founder review with the four samples

Choose **Load demo projects** on a fresh Projects screen. Sample edits persist locally. Start a fresh profile for another clean run. These scenarios exercise local Pro tools without issuing a licence or granting access to hosted services.

| Project | Try this | Expected evidence |
| --- | --- | --- |
| The North Shore | In **Series Intelligence**, set **As of episode** to S1E03. Search for “The timetable they sent you is for tomorrow” and choose **Export visible story**. Switch to S1E04, then open **Relationships** and Nora Vale’s dossier. | The earlier search returns no result and the export excludes Elias. The later search finds the line. The S1E04 scene 1 line 9 link opens the read-only passage. |
| The North Shore | In **Writer** with the full working draft, add a fictional dream performer and a cropped portrait. Compare Characters and Relationships. Return to the S1E03 cutoff. | Private casting information and the uploaded image disappear from the restricted view. Audience filtering is an editorial aid. Team permissions need separate tests. |
| The North Shore | Open **Outline** for *Doubt*. Make *A missed departure* depend on *The paper ticket*. Move the dependent beat before its setup. Review the proposed order and choose **Keep script unchanged**. | The dependency warning appears. The first manuscript scene remains the ferry office. Inspect Timeline, Storylines and Continuity against their cited passages. |
| The North Shore | In **Production** open **Schedule**. Focus **Reorder scene 2** and press Up. Preview the day-one call sheet. Issue a test copy, change the schedule and reissue. | Scene 2 moves ahead of scene 1. The call sheet follows the order and both issued versions remain distinct. Compare Breakdown, Budget, sides and shot references with the issued draft. |
| The Evidence Room | Open *The Price of Progress* and **Editorial** → **Claims**. Follow the verified committee claim to its S1E01 source, then inspect the disputed approval claim. | The source opens scene 1 line 4. The disputed claim reports no script link. Check source, segment and interview records before changing verification status. |
| Night Signal | Open *Sixty-second cut*. Move cue 1 down and give the new first cue a five-second start override. Open *Twenty-minute rehearsal*. | Moving the cue preserves 60 seconds. The override gives 65 seconds. The rehearsal contains 20 cues totalling 20 minutes. |
| Frame by Frame | Open **Creator studio** and the £500 car-chase video. Try **Teleprompter**, preview the short, then use **Publish** → **Captions (.srt)** and **Export pack**. | Check the timing, caption text and publishing pack against the script. Exporting should produce local files without posting anything. |

## Devices and accessibility

Repeat in a browser tab and installed window where available. Check light and dark themes, phone-width navigation, and real browser zoom at 100% and 200%. Use the keyboard alone to open and close dialogs, verify focus returns, then check labels and save announcements with a screen reader. Record OS, browser, keyboard layout, assistive technology and any intercepted keys.

In Write, select the last two letters of “Mara and Jun”. Try Command+0 through 9 on Mac or Ctrl+0 through 9 on Windows and Linux. Verify the format against the [keyboard guide](SHORTCUT_GUIDE.md) with the selection intact. Test undo, redo, remapping and F2 followed by a digit separately. Commit and cancel a composition with an actual input method. Check for duplicate text or an extra paragraph. Repeat the launcher-off test in the installation guide.

## Local engineering checks

Use a clean checkout at the build revision, Node 22 or newer, OpenSSL and the project’s Playwright browser dependencies. Use an environment without database overrides, service credentials or `VERCEL_ENV`. Leave `SWDR_TEST_DATABASE_URL` unset so the harness creates disposable PostgreSQL. Keep port 4173 free and stop any stale preview. These commands use a POSIX shell.

```sh
git rev-parse HEAD
git status --short
npm ci
npx playwright install chromium firefox webkit
npm run typecheck
npm run lint
node --import tsx tests/support/team-postgres.ts npm test
npm run build
npx astryx doctor --built dist
SWDR_BROWSER_MATRIX=1 npm run test:browser -- --workers=1
node --import tsx scripts/verify-licence.ts
```

The [signed Pro exercise](scripts/verify-licence.ts) builds a separate temporary client, generates a P-256 key pair and seeds a grant in an embedded database. Chromium checks Free restoration denial, authenticated restore, issuing a production draft, offline reopening with an unreachable origin, tamper rejection and an online downgrade followed by another saved edit. Record all five PASS lines and the exit status. The fixture performs no checkout.

For a Linux installation rehearsal, use a disposable desktop with Xvfb, xauth, xdotool, a compatible Chrome build and port 17444 available. The following commands build fresh local packages and run the isolated installed-window check. Compare the tested ZIP hash with the handoff before attributing the result to it.

```sh
npm run package:release
xvfb-run -a -s '-screen 0 1600x1100x24' node scripts/verify-installed.mjs
xvfb-run -a -s '-screen 0 1600x1100x24' node --import tsx scripts/verify-licence.ts --installed
```

Run [editor benchmarks](docs/editor-benchmark.md) separately on an idle machine. Preserve raw first-frame samples and the historical second-frame result. Record a missed latency target even if text integrity passes.

## Evidence and escalation

Record the source SHA or package digest, device, profile state, exact steps, expected and actual result, screenshots and first failure. Preserve failed attempts and report retries separately. Stop on lost text, unexpected access, failed restoration or stale issued records. Keep the affected profile intact and remove secrets and manuscript content from reports.

Record authenticated hosting, provider calls, real mail, vendor-native format round trips and Stripe sandbox delivery separately. Local fixtures cannot verify them. See [payment verification](docs/plans.md), [workspace security](docs/team-release-security.md), [interchange](docs/interchange.md) and the [release runbook](docs/release-runbook.md) for those checks.
