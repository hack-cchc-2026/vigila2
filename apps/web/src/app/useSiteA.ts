// State of Obra A (planks case), shared by the 2D map and the cases page so a question
// answered in one is answered in the other. Demo by default, Supabase when configured.
import { useEffect, useState } from "react";
import { askCaseManagement } from "../modules/case-management";
import {
  INITIAL_DEMO, DEMO_STEPS, decideDemo, answerDemo, supabase, useLiveSite,
  type Approval, type SiteState,
} from "../shared/site-data";

/** `watching` is true on the views that list questions: only those ask the agent for shortage notices. */
export function useSiteA(watching: boolean) {
  const live = useLiveSite();
  // ?step=N jumps to a demo moment: 1 shortage · 2 question · 3 answered · 4 signed
  const [initial] = useState(() => demoThrough(supabase ? 0 : Number(new URLSearchParams(location.search).get("step") ?? 0)));
  const [demo, setDemo] = useState<SiteState>(initial.site);
  const [step, setStep] = useState(initial.step);

  // The notice can also reach WhatsApp, so it is not requested from unrelated views.
  useEffect(() => {
    if (!supabase || !watching) return;
    const notify = () => void askCaseManagement({ request: "notify_shortages" }).catch(() => undefined);
    notify();
    const timer = window.setInterval(notify, 60_000);
    return () => window.clearInterval(timer);
  }, [watching]);

  return {
    site: live ?? demo,
    live: !!supabase,
    loading: !!supabase && !live,
    step,
    advance: () => {
      if (step >= DEMO_STEPS.length) return;
      setDemo(DEMO_STEPS[step].apply(demo));
      setStep(step + 1);
    },
    reset: () => {
      setDemo(INITIAL_DEMO);
      setStep(0);
    },
    /** Rejects when the live request fails, so the card can offer a retry. */
    answer: async (id: string, answer: string) => {
      if (!supabase) {
        setDemo((o) => answerDemo(o, id, answer));
        return;
      }
      await askCaseManagement({ request: "answer_question", id, answer });
    },
    /** Demo only: signing is not connected in live mode yet. */
    decide: (id: string, decision: Approval["decision"]) => setDemo((o) => decideDemo(o, id, decision)),
  };
}

export type SiteA = ReturnType<typeof useSiteA>;

function demoThrough(n: number): { site: SiteState; step: number } {
  let site = INITIAL_DEMO, step = 0;
  for (; step < Math.min(n, DEMO_STEPS.length); step++) site = DEMO_STEPS[step].apply(site);
  if (n >= 3) site = answerDemo(site, "p-demo-1", "Piso 2");
  if (n >= 4) site = decideDemo(site, "a-demo-1", "approved");
  return { site, step };
}
