/** Het getekende pannetje van Panklaar, met damp. Met `naam` staat "Panklaar" eronder. */
export function Pannetje({ naam = false, klein = false }: { naam?: boolean; klein?: boolean }) {
  return (
    <div class={klein ? "merk klein" : "merk"}>
      <svg class="pannetje" viewBox="0 0 120 100" role="img" aria-label="Panklaar">
        <g class="w">
          <path class="lijn damp" d="M48 40 q-5 -7 0 -14 q5 -7 0 -14" />
          <path class="lijn damp d2" d="M60 40 q-5 -7 0 -14 q5 -7 0 -14" />
          <path class="lijn damp d3" d="M72 40 q-5 -7 0 -14 q5 -7 0 -14" />
          <path class="vlak" d="M26 50 h68 q-2 30 -34 30 q-32 0 -34 -30 z" />
          <path class="lijn" d="M94 56 h22" />
          <path class="lijn" d="M22 50 h76" />
        </g>
      </svg>
      {naam && <p class="merk-naam">Panklaar</p>}
    </div>
  );
}
