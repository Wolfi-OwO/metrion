/**
 * First stop in the tab order: lets a keyboard user jump past the header and the navigation. It aims at whichever
 * <main> the current screen renders (or the first heading on a screen without one), so no screen has to know about it.
 */
export function SkipLink() {
  return (
    <nav aria-label="Skip links">
      <a
        href="#main"
        className="skip-link"
        onClick={(event) => {
          const target = document.querySelector<HTMLElement>('main, [role="main"], h1');
          if (!target) return;
          event.preventDefault();
          if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
          target.focus();
        }}
      >
        Skip to content
      </a>
    </nav>
  );
}
