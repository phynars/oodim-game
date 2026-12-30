/**
 * Owns the vigil tray's expansion presentation independently from choice dispatch.
 *
 * @param {{window: Window, vigilChoice: HTMLElement | null, openVigilChoiceButton: HTMLElement | null, vigilChoiceCue: HTMLElement | null, vigilActionButtons: NodeListOf<HTMLButtonElement> | undefined, scrollDialogueToNewestSection: (element: HTMLElement, options: {alignStart: boolean, clearTopChrome: boolean}) => void}} options
 */
export function createVigilTrayController({
  window,
  vigilChoice,
  openVigilChoiceButton,
  vigilChoiceCue,
  vigilActionButtons,
  scrollDialogueToNewestSection,
}) {
  let expanded = false;
  let measurementVersion = 0;

  const render = (visible) => {
    if (!visible) expanded = false;
    if (openVigilChoiceButton) {
      openVigilChoiceButton.hidden = !visible || expanded;
      openVigilChoiceButton.setAttribute("aria-expanded", String(expanded));
    }
    if (vigilChoiceCue && !expanded) vigilChoiceCue.hidden = true;
    vigilActionButtons?.forEach((button) => { button.hidden = !expanded; });
  };

  const expand = () => {
    expanded = true;
    render(true);
    if (vigilChoice) {
      scrollDialogueToNewestSection(vigilChoice, { alignStart: true, clearTopChrome: true });
    }
    const version = ++measurementVersion;
    window.requestAnimationFrame(() => {
      if (version !== measurementVersion || !expanded) return;
      if (vigilChoiceCue) vigilChoiceCue.hidden = true;
      const needsScroll = [...(vigilActionButtons ?? [])].some(
        (button) => !button.hidden && button.getBoundingClientRect().bottom > window.innerHeight,
      );
      if (vigilChoiceCue) vigilChoiceCue.hidden = !needsScroll;
    });
  };

  openVigilChoiceButton?.addEventListener("click", expand);

  return {
    update({ visible }) {
      if (!visible) measurementVersion += 1;
      render(visible);
    },
  };
}
