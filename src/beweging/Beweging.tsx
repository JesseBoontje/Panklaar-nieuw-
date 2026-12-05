import type { Beweging as Soort } from "../../shared/beweging.ts";

// Getekende, bewegende kookplaatjes (uit docs/ontwerp-panklaar.html). Alleen SVG en CSS (stijl.css, "Beweging").
// Bij "Minder beweging" staat alles stil.

const NAMEN: Record<Soort, string> = {
  bakken: "Bakken in de pan",
  roeren: "Roeren",
  koken: "Koken",
  snijden: "Snijden",
  oven: "In de oven",
  kloppen: "Kloppen",
  rusten: "Laten rusten",
  opdienen: "Opdienen",
  pan: "Pan",
};

function Tekening({ soort }: { soort: Soort }) {
  switch (soort) {
    case "bakken":
      return (
        <>
          <circle class="spat s1" cx="48" cy="52" r="1.8" />
          <circle class="spat s2" cx="64" cy="50" r="1.8" />
          <circle class="spat s3" cx="56" cy="48" r="1.6" />
          <ellipse class="f warm" cx="56" cy="60" rx="18" ry="4" />
          <path class="f" d="M22 58 h68 q-2 16 -34 16 q-32 0 -34 -16 z" />
          <path class="i" d="M90 62 h24" />
          <path class="i vlam" d="M46 96 q3 -10 6 -4 q3 -8 6 4" />
          <path class="i vlam v2" d="M58 96 q3 -10 6 -4 q3 -8 6 4" />
        </>
      );
    case "roeren":
      return (
        <>
          <g class="lepel">
            <path class="i" d="M62 14 L58 56" />
            <ellipse class="f" cx="57.5" cy="60" rx="5" ry="3" />
          </g>
          <path class="f" d="M22 58 h68 q-2 18 -34 18 q-32 0 -34 -18 z" />
          <path class="i" d="M90 62 h24" />
        </>
      );
    case "koken":
      return (
        <>
          <path class="i damp" d="M46 30 q-4 -6 0 -12 q4 -6 0 -12" />
          <path class="i damp d2" d="M60 30 q-4 -6 0 -12 q4 -6 0 -12" />
          <path class="i damp d3" d="M74 30 q-4 -6 0 -12 q4 -6 0 -12" />
          <circle class="bel" cx="50" cy="44" r="3" />
          <circle class="bel b2" cx="62" cy="46" r="2.5" />
          <circle class="bel b3" cx="70" cy="44" r="3" />
          <path class="f" d="M30 40 h60 v34 q0 8 -8 8 h-44 q-8 0 -8 -8 z" />
          <path class="i" d="M30 46 h-8 M90 46 h8" />
        </>
      );
    case "snijden":
      return (
        <>
          <rect class="f" x="10" y="64" width="100" height="14" rx="5" />
          <g class="stukjes">
            <rect class="f groen" x="44" y="56" width="8" height="8" rx="2" />
            <rect class="f groen" x="56" y="56" width="8" height="8" rx="2" />
            <rect class="f groen" x="68" y="56" width="8" height="8" rx="2" />
          </g>
          <g class="mes">
            <path class="f papier" d="M78 60 L104 20 q6 -4 4 4 L86 62 z" />
            <path class="i" d="M104 20 l8 -12" />
          </g>
        </>
      );
    case "oven":
      return (
        <>
          <path class="i golf" d="M44 22 q-4 -5 0 -10 q4 -5 0 -10" />
          <path class="i golf g2" d="M60 22 q-4 -5 0 -10 q4 -5 0 -10" />
          <path class="i golf g3" d="M76 22 q-4 -5 0 -10 q4 -5 0 -10" />
          <rect class="f" x="22" y="28" width="76" height="62" rx="8" />
          <rect class="gloed" x="32" y="46" width="56" height="34" rx="5" />
          <rect class="i" x="32" y="46" width="56" height="34" rx="5" />
          <path class="i" d="M40 38 h40" />
        </>
      );
    case "kloppen":
      return (
        <>
          <g class="garde">
            <path class="i" d="M60 6 v26" />
            <path class="i" d="M60 32 q-12 18 0 30 q12 -12 0 -30 M60 32 q-5 18 0 30 q5 -12 0 -30" />
          </g>
          <path class="f" d="M24 56 h72 q-4 28 -36 28 q-32 0 -36 -28 z" />
        </>
      );
    case "rusten":
      return (
        <>
          <g class="deksel">
            <path class="f" d="M18 54 q30 -16 60 0 z" />
            <path class="i" d="M44 46 v-4 h8 v4" />
          </g>
          <path class="f" d="M18 56 h60 q-2 18 -30 18 q-28 0 -30 -18 z" />
          <circle class="f" cx="96" cy="30" r="14" />
          <path class="i wijzer" d="M96 30 v-9" />
          <path class="i" d="M96 30 h5" />
        </>
      );
    case "opdienen":
      return (
        <>
          <path class="i damp" d="M52 40 q-4 -6 0 -12 q4 -6 0 -12" />
          <path class="i damp d2" d="M66 40 q-4 -6 0 -12 q4 -6 0 -12" />
          <ellipse class="f" cx="60" cy="72" rx="44" ry="12" />
          <path class="f warm" d="M38 70 q22 -28 44 0 z" />
          <path class="blad" d="M60 54 q8 -8 12 0 q-6 6 -12 0 z" />
        </>
      );
    case "pan":
      return (
        <>
          <path class="i damp" d="M52 44 q-4 -6 0 -12 q4 -6 0 -12" />
          <path class="i damp d2" d="M66 44 q-4 -6 0 -12 q4 -6 0 -12" />
          <path class="f" d="M26 50 h68 q-2 30 -34 30 q-32 0 -34 -30 z" />
          <path class="i" d="M94 56 h22" />
        </>
      );
  }
}

/** Eén bewegend kookplaatje. */
export function Beweging({ soort, klasse }: { soort: Soort; klasse?: string }) {
  return (
    <svg class={klasse ? `beweging ${klasse}` : "beweging"} viewBox="0 0 120 100" role="img" aria-label={NAMEN[soort]}>
      <g class="w">
        <Tekening soort={soort} />
      </g>
    </svg>
  );
}
