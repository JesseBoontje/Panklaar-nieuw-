export type IcoonNaam =
  | "mic"
  | "golf"
  | "herhaal"
  | "plek"
  | "links"
  | "rechts"
  | "mensen"
  | "home"
  | "face"
  | "spark"
  | "lock"
  | "check"
  | "alert"
  | "moon"
  | "zon"
  | "copy"
  | "link"
  | "deel"
  | "terug"
  | "uit"
  | "mail"
  | "plus"
  | "agenda"
  | "klok"
  | "prul"
  | "stuur"
  | "lijst"
  | "op"
  | "neer"
  | "bel"
  | "camera"
  | "sleutel"
  | "hamer"
  | "potlood"
  | "bezem"
  | "hoofd"
  | "hart"
  | "boek"
  | "min"
  | "zoek";

/** Getekend icoon uit de symbolen in index.html. Nooit emoji. */
export function Icoon({ naam, klasse }: { naam: IcoonNaam; klasse?: string }) {
  return (
    <svg class={klasse ? `ic ${klasse}` : "ic"} aria-hidden="true">
      <use href={`#i-${naam}`} />
    </svg>
  );
}
