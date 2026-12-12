# Central Regional High School Museum

The public museum uses the published objects in `collection.json`, including donated objects transcribed from owner-supplied label photographs. Museum inventory numbers, origin flags, donors, subtitles and display-case assignments are kept separately from permanent exhibit URLs. Label descriptions have not been independently fact-checked.

Build: `node tools/build.mjs --import collection.json`

`passport-help.html` gives students illustrated Google Drive and Google Docs directions for computers, iPhone/iPad and Android. My Passport links to it and to a separate blank `.docx` passport; the build generates that document from the current published collection, including the eleven special stamp spaces. Existing browser-based HTML passport exports remain available. `device-shortcut.js` shows labeled illustrations for the detected browser, lets students change the device selection, and keeps native installation behind a deliberate Install button. The editable illustration source is `tools/make-guide-images.mjs`; run it after changing the diagrams. The help pages link to official Google, Apple and Microsoft instructions. Illustrations are not screenshots; managed school-device restrictions may vary.

Country and territory flag PNGs are stored in the self-contained `flag-images-*.js` atlases; the catalog contains 249 ISO entries plus Bali, England, Hawaii and New Jersey. Source and license notices are retained with the assets.

`placards.html` makes a single photo card: choose an artifact, then CVS (4×6 JPG, with 5×7 and 8×10 options) or Instagram (1080×1350 PNG). Device-specific directions explain how to save the picture. Item links and Instagram shortcuts open the matching card. Paper/PDF layouts, PNG batches and QR-only labels remain under `placards-tools.html`. `install.html` opens the student museum with its Home Screen helper. The on-page button uses the browser install prompt when available; Safari shows the short Share → Add to Home Screen instructions. The Teacher Desk is a separately authenticated site and is omitted from student navigation.

Passport downloads use two clearly labeled blank choices, Google Docs and web browser. The current-progress export is labeled “Save passport with my stamps.” Students choose one blank format; the guide explains how each is edited and saved, including Drive storage versus browser editing.

The browser passport editor includes artifact and special PNG stamps in one saved dataset; blank exports contain no carried-over activity notes. Restoring an edited saved passport maps special notes back to their challenge fields. Date and material metadata are optional. The trophy guide distinguishes the issued HTML download from Google Docs/PDF classroom records.

Student recovery downloads use plain-text `.txt` files containing the existing recovery data. Restore still accepts older JSON backups and stamped HTML passports. Folder saves preserve the chosen TXT or JSON extension. How It Works gives the school-hours Chromebook requirement, and the Journey gallery list explains the Antarctica/New Jersey curatorial choice.

Activity content lives with each object in `collection.json`: the quick question, choices, answer, explanation, observation prompt and Mystery Match clue. Mystery Match and the curiosity cabinet use the published clue pool; Where in the World draws gallery questions from the current published collection. New exhibits also appear in passports, gallery pages and earned-artifact choices in Explorer exchange. Keep permanent exhibit IDs and teacher-assigned passport requirements when editing activity content.

My Passport separates the assigned object trail from extra discoveries, counts only assigned stamps toward required progress, and links to the next unfinished assigned object. Collection search uses the displayed museum number, countries, gallery names and story text; permanent URLs and saved exhibit IDs stay unchanged.

The student pages load `visits.js`, which sends only a random visit receipt to the companion service. A visit is reused across refreshes and page navigation until a 30-minute idle gap; private totals are shown only in the authenticated Teacher Desk. The client skips previews and common automated browsers, retries the same receipt after network failure, and never sends student progress or page URLs. Run `node tools/check-visits.mjs` for client regressions.
