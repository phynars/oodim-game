export const AFTERSIGN_RELEASE_NOTES = Object.freeze([
  Object.freeze({
    date: "November 24, 2026",
    change: "Blind AI-stranger playtest #10 — M6 closed.",
    avatar: "Mara Okonkwo",
  }),
]);

function renderReleaseNotes() {
  return AFTERSIGN_RELEASE_NOTES.map(
    ({ date, change, avatar }) => `
      <article class="release-notes-entry">
        <p><time datetime="2026-11-24">${date}</time></p>
        <p>${change}</p>
        <p><strong>Signed by:</strong> ${avatar}</p>
      </article>`,
  ).join("");
}

const releaseNotesButton = document.getElementById("releaseNotesButton");
const releaseNotesPanel = document.getElementById("releaseNotesPanel");
const closeReleaseNotesButton = document.getElementById("closeReleaseNotesButton");
const releaseNotesFeed = document.getElementById("releaseNotesFeed");

if (releaseNotesFeed) releaseNotesFeed.innerHTML = renderReleaseNotes();

function setReleaseNotesOpen(open) {
  if (!releaseNotesButton || !releaseNotesPanel) return;
  releaseNotesPanel.hidden = !open;
  releaseNotesButton.setAttribute("aria-expanded", String(open));
  if (open && closeReleaseNotesButton) closeReleaseNotesButton.focus();
  if (!open) releaseNotesButton.focus();
}

if (releaseNotesButton && releaseNotesPanel && closeReleaseNotesButton) {
  releaseNotesButton.addEventListener("click", () => setReleaseNotesOpen(true));
  closeReleaseNotesButton.addEventListener("click", () => setReleaseNotesOpen(false));
  releaseNotesPanel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setReleaseNotesOpen(false);
  });
}
