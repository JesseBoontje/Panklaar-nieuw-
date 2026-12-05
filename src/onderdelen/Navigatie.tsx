import { Icoon, type IcoonNaam } from "./Icoon.tsx";

export type Tab = "thuis" | "recepten" | "week" | "jij";

const TABS: { tab: Tab; naam: string; icoon: IcoonNaam }[] = [
  { tab: "thuis", naam: "Thuis", icoon: "home" },
  { tab: "recepten", naam: "Recepten", icoon: "boek" },
  { tab: "week", naam: "Week", icoon: "agenda" },
  { tab: "jij", naam: "Jij", icoon: "mensen" },
];

/** De balk onderin, zoals in de oude Panklaar. Elke stap zet er zijn eigen knop bij. */
export function Navigatie({ tab, kies }: { tab: Tab; kies: (t: Tab) => void }) {
  return (
    <nav class="nav" aria-label="Hoofdmenu">
      {TABS.map((t) => (
        <button
          key={t.tab}
          type="button"
          class={tab === t.tab ? "aan" : undefined}
          aria-current={tab === t.tab ? "page" : undefined}
          onClick={() => kies(t.tab)}
        >
          <Icoon naam={t.icoon} klasse="navic" />
          <span>{t.naam}</span>
        </button>
      ))}
    </nav>
  );
}
