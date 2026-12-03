/**
 * Renders different wording per theme. Both strings are in the markup and CSS
 * shows one, so there's no hydration mismatch and screen readers only get the visible one.
 */
export default function Themed({ clean, pixel }: { clean: string; pixel: string }) {
  return (
    <>
      <span className="t-clean">{clean}</span>
      <span className="t-pixel">{pixel}</span>
    </>
  );
}
