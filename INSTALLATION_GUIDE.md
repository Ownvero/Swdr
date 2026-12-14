# Install SWDR 1.0.0 for private review

**Local release candidate.** Use the portable ZIP for an individual workstation. The web ZIP is for an operator with a private static server. Both contain the same writing application. Free works without an account. The four sample projects include local Pro tools. These packages cannot sell or restore purchases, host team accounts or connect to hosted AI. See the [internal testing guide](INTERNAL_TESTING_GUIDE.md) for a separate signed Pro exercise.

**Protect your drafts first.** Each browser profile stores its own projects in IndexedDB for one exact address. Before replacing an earlier build, [back up each project](#back-up-and-restore) from its original profile and address. Keep the old build and its data until you have verified restoration. For a first evaluation, use a separate, ordinary browser profile. Private browsing and automatic site-data cleanup can erase work.

## Check the download

Keep the original ZIP, its matching `.cdx.json` software inventory and the [SHA256SUMS](SHA256SUMS) file from the trusted handoff. The list covers both archives and both inventories. Check the hash of every file you received **before** extracting it. Stop if any value differs. A matching digest checks integrity. It does not establish publisher identity.

| System | In the download directory |
| --- | --- |
| Windows PowerShell | Run `(Get-FileHash -Algorithm SHA256 -Path .\swdr-1.0.0-local-rc-portable-pwa.zip).Hash` and compare with the matching line in `Get-Content .\SHA256SUMS`. Substitute each filename in turn. Letter case does not matter. |
| macOS | With all four files present, run `shasum -a 256 -c SHA256SUMS`. For a single ZIP, run `shasum -a 256 swdr-1.0.0-local-rc-portable-pwa.zip` and compare its line. |
| Linux | With all four files present, run `sha256sum -c SHA256SUMS`. For a single ZIP, run `sha256sum swdr-1.0.0-local-rc-portable-pwa.zip` and compare its line. |

## Launch the portable app

1. Extract **swdr-1.0.0-local-rc-portable-pwa.zip** into a new folder. Keep `web/`, `release.json`, the launch scripts and notices together. Do not open `index.html` as a file.
2. Check `node --version` in a terminal. The launcher requires [Node.js](https://nodejs.org/) 22 or newer. It uses the files in the ZIP and needs no npm installation.
3. Use the entry for your platform below. If file execution is restricted, follow the device's security policy. The common terminal command is `node launch.mjs` from the extracted directory.
4. Wait for the launcher to verify the packaged files and print its address. Open [http://127.0.0.1:17444/](http://127.0.0.1:17444/) in the chosen profile if necessary. Keep the launcher open while writing. It listens on this device only.

| Platform | Start | Stop |
| --- | --- | --- |
| Windows | Double-click `Launch.cmd` or run `.\Launch.cmd` in PowerShell. | Press Ctrl+C in the launcher window. |
| macOS | Open `Launch.command` in Finder or run `sh Launch.command` in Terminal. | Press Control+C in Terminal. |
| Linux | Run `sh Launch.sh` from the extracted folder. Open the address manually if there is no desktop URL handler. | Press Ctrl+C in the terminal. |

If port 17444 is busy, check for another SWDR launcher. Save and close that instance first. Do not stop an unidentified process or change the port to find your projects. If verification reports a changed file, recheck the ZIP and extract it to a fresh folder.

## Install a window and verify offline writing

In Chrome or Edge, use the install icon in the address bar or the browser's app installation menu when available. Launch **SWDR Writing Workspace** from the installed shortcut. You can also work in a regular tab. The platform instructions describe a browser app. Physical Mac and Windows verification remains a separate acceptance step.

Create a throwaway **Film** from **New project**, type a scene heading and wait for **Saved on this device**. Reload once while the launcher is running so the offline worker can take control. Stop the launcher, reload, add a line, wait for the saved status and reload again. Confirm both lines remain. Restart the launcher for normal use. A missing or evicted offline cache requires the launcher again. Keep the browser profile intact.

## Back up and restore

1. Open **Write** in the full project, clearing any story selection. Wait for **Saved on this device**. Under **Export**, choose **Project archive** for an unencrypted `.swdr` file or **Encrypted backup** for a `.swdrx` file. A screenplay PDF or Fountain file alone cannot restore the project.
2. For encryption, enter and confirm a unique passphrase of at least 12 characters and choose **Download encrypted backup**. Store the passphrase separately. SWDR cannot recover it. Encryption applies to the downloaded backup. Secure the device, browser profile and any unencrypted exports separately.
3. Keep a copy outside the app directory and browser profile. Check the download completed. The project archive limits are 24 MiB compressed, 80 MiB expanded and 2,048 entries. If export fails, preserve the original profile and source media, save separate manuscript exports and investigate before changing builds.
4. In a fresh profile, choose **Import script** and **Single script or archive**. Select one backup. For `.swdrx`, enter the passphrase and choose **Unlock backup**. Check the preview, then **Restore project**. SWDR refuses to overwrite an existing project with the same ID. Compare the latest lines, episode order, portraits, attachments and issued versions before relying on the copy.

If saving fails, keep the original tab open and preserve the latest text separately. On **Projects**, inspect **Recovered drafts** if offered. Download the recovery archive or interrupted edits before further changes. Restore an archive in another profile to compare drafts. Interrupted edits in JSON need manual review.

## Update, roll back or remove

- **Update** after a verified backup. Close every SWDR window and tab, stop the launcher and extract the new ZIP to a separate folder. Start the new launcher and reopen the exact address in the same profile. Confirm the launcher version, reload and check the prior project and a newly saved line. Earlier Studio profiles retain their local access on that origin. Moving to another profile or address starts a separate library.
- **Roll back** by saving a separate copy of any new work first. Close the app and launcher, then start the previous verified package at the same address and reload. The worker retains one previous static shell for older assets. It cannot undo database changes. If compatibility is uncertain, test the pre-update archive in a separate profile with the previous build before opening current data. Keep the newer archive and build for newer fields and edits.
- **Remove** after checking a backup elsewhere. Use the installed window's app menu or the browser's app manager to uninstall SWDR. Decline any option to clear site data if you intend to keep local projects. Stop the launcher. The extracted files can be removed independently of the browser data.

## Private web installation

Extract **swdr-1.0.0-local-rc-web.zip** at the root of a dedicated private HTTPS origin or loopback server. Serve `/` and `/team` from `index.html` and `/about` from `about.html`. Serve `/sw.js` as JavaScript, the manifest as `application/manifest+json` and hashed assets at their original paths. Revalidate HTML and the worker on each load. Apply the [security headers](vercel.json), retain access protection, and keep `LICENSES/` and `THIRD_PARTY_NOTICES.md` available. Static installation provides no API.

Stage the complete replacement before switching files. Preserve the prior release directory and the same scheme, host and port for rollback. Test in a separate profile before switching an existing installation. The [release runbook](docs/release-runbook.md) covers hosted services and database recovery separately.
