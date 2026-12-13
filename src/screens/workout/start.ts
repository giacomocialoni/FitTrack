/** Avvio di un allenamento da Home e Workout: uno solo alla volta (specifica §6.6). */
import type { Plan } from "../../lib/domain/types";
import { app } from "../../lib/state/app.svelte";
import { router } from "../../lib/state/router.svelte";
import { type StartResult, workout } from "../../lib/state/workout.svelte";
import { confirm } from "../../lib/ui/confirm.svelte";

/** C'è già un allenamento in corso: si propone di riprenderlo invece di iniziarne un altro. */
async function offerResume(): Promise<void> {
  const active = app.data.activeSession;
  if (!active) {
    return;
  }
  const resume = await confirm({
    title: "C'è già un allenamento in corso",
    message: `${active.planName}: riprendilo da dove eri rimasto. Per iniziarne un altro, prima terminalo o scartalo.`,
    confirmLabel: "Riprendi l'allenamento",
    cancelLabel: "Non ora",
  });
  if (resume) {
    router.navigate({ name: "session" });
  }
}

async function open(result: StartResult): Promise<boolean> {
  if (result === "busy") {
    await offerResume();
  }
  if (result !== "started") {
    return false;
  }
  router.navigate({ name: "session" });
  return true;
}

/** Vero se l'allenamento è partito: la schermata dell'allenamento è già aperta. */
export async function startPlanWorkout(plan: Plan): Promise<boolean> {
  return open(await workout.startFromPlan(plan));
}

export async function startFreeWorkout(): Promise<boolean> {
  return open(await workout.startFree());
}
