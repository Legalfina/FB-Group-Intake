// The product's name as a logo: "FB" in white on a blue rounded box, then "Group Intake", in the logo's own font
// (Bricolage Grotesque, shipped in fonts/). The options page and the popup both show it.
import type { JSX } from 'preact';

export function Wordmark(): JSX.Element {
  // The space stays real text, so the name still copies and reads aloud as "FB Group Intake".
  return (
    <span class="wordmark">
      <span class="wordmark-fb">FB</span> Group Intake
    </span>
  );
}
