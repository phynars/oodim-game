export const AFTERSIGN_RELEASE_NOTES = Object.freeze([
  Object.freeze({
    date: "November 24, 2026",
    change: "Release notes now stay clear and easy to read while you play.",
    avatar: "The AFTERSIGN team",
  }),
]);

function renderReleaseNotes() {
  return AFTERSIGN_RELEASE_NOTES.map(
    ({ date, change, avatar }) => `
      <article class="release-notes-entry">
        <p><time datetime="2026-11-24">${date}</time></p>
        <p>${change}</p>
        <p><strong>Signed by: ${avatar}</strong></p>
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

  for (const child of document.body.children) {
    if (child === releaseNotesPanel || child.tagName === "SCRIPT") continue;
    if (open) {
      child.dataset.releaseNotesAriaHidden = child.getAttribute("aria-hidden") ?? "";
      child.dataset.releaseNotesInert = String(child.inert);
      child.setAttribute("aria-hidden", "true");
      child.inert = true;
    } else {
      const previousAriaHidden = child.dataset.releaseNotesAriaHidden;
      if (previousAriaHidden === "") child.removeAttribute("aria-hidden");
      else if (previousAriaHidden !== undefined) child.setAttribute("aria-hidden", previousAriaHidden);
      if (child.dataset.releaseNotesInert !== undefined) child.inert = child.dataset.releaseNotesInert === "true";
      delete child.dataset.releaseNotesAriaHidden;
      delete child.dataset.releaseNotesInert;
    }
  }

  releaseNotesPanel.hidden = !open;
  releaseNotesButton.setAttribute("aria-expanded", String(open));
  if (open && closeReleaseNotesButton) closeReleaseNotesButton.focus();
  if (!open) releaseNotesButton.focus();
}

if (releaseNotesButton && releaseNotesPanel && closeReleaseNotesButton) {
  releaseNotesButton.addEventListener("click", () => setReleaseNotesOpen(true));
  closeReleaseNotesButton.addEventListener("click", () => setReleaseNotesOpen(false));
  releaseNotesPanel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setReleaseNotesOpen(false);
      return;
    }
    if (event.key !== "Tab") return;

    const focusableSelector = [
      "a[href]",
      "button:not([disabled])",
      "input:not([disabled])",
      "select:not([disabled])",
      "textarea:not([disabled])",
      '[tabindex]:not([tabindex="-1"])',
    ].join(",");
    const focusableControls = [...releaseNotesPanel.querySelectorAll(focusableSelector)]
      .filter((element) => !element.hidden);
    const firstControl = focusableControls[0];
    const lastControl = focusableControls.at(-1);
    if (!firstControl || !lastControl) return;

    if (event.shiftKey && document.activeElement === firstControl) {
      event.preventDefault();
      lastControl.focus();
    } else if (!event.shiftKey && document.activeElement === lastControl) {
      event.preventDefault();
      firstControl.focus();
    }
  });
}
