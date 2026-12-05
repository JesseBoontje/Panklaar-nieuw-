// Eén wekker (Durable Object) per timer: gaat precies op de eindtijd af en stuurt dan een melding,
// ook als de telefoon op slot is. Een cron van een minuut is te grof voor een eitje van 6 minuten.
import { DurableObject } from "cloudflare:workers";
import type { Env } from "./env.ts";
import { type Abonnement, stuurMelding } from "./push.ts";

export class TimerWekker extends DurableObject<Env> {
  async zet(timerId: string, eind: number): Promise<void> {
    await this.ctx.storage.put("timer", timerId);
    await this.ctx.storage.setAlarm(eind);
  }

  async stop(): Promise<void> {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  override async alarm(): Promise<void> {
    const timerId = await this.ctx.storage.get<string>("timer");
    if (!timerId) return;
    await stuurTimerMelding(this.env, timerId);
    await this.ctx.storage.deleteAll();
  }
}

/** Stuurt de melding voor een timer naar alle apparaten van de eigenaar (één keer). */
export async function stuurTimerMelding(env: Env, timerId: string): Promise<number> {
  const timer = await env.DB.prepare(
    `UPDATE timers SET sent_at = ? WHERE id = ? AND stopped_at IS NULL AND sent_at IS NULL
       AND EXISTS (SELECT 1 FROM users u WHERE u.id = timers.user_id AND u.removed_at IS NULL)
     RETURNING user_id, label`,
  )
    .bind(Date.now(), timerId)
    .first<{ user_id: string; label: string }>();
  if (!timer) return 0;
  const { results } = await env.DB.prepare("SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?")
    .bind(timer.user_id)
    .all<Abonnement>();
  let verstuurd = 0;
  for (const ab of results) {
    try {
      const uit = await stuurMelding(env, ab, { titel: "Timer klaar", tekst: `${timer.label} is klaar.` });
      if (uit === "weg") await env.DB.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").bind(ab.endpoint).run();
      if (uit === "ok") verstuurd++;
    } catch (err) {
      console.error("Panklaar melding mislukt", err instanceof Error ? err.name : "onbekend");
    }
  }
  return verstuurd;
}
