// State of Obra A (planks case), shared by the 2D map and the cases page so a question
// answered in one is answered in the other. Demo by default, Supabase when configured.
import { useEffect, useState } from "react";
import { askCaseManagement } from "../modules/case-management";
import {
  DEMO_INICIAL, PASOS_DEMO, decidirDemo, responderDemo, supabase, useObraEnVivo,
  type Aprobacion, type EstadoObra,
} from "../shared/site-data";

/** `watching` is true on the views that list questions: only those ask the agent for shortage notices. */
export function useObraA(watching: boolean) {
  const enVivo = useObraEnVivo();
  // ?step=N jumps to a demo moment: 1 shortage · 2 question · 3 answered · 4 signed
  const [inicio] = useState(() => demoHasta(supabase ? 0 : Number(new URLSearchParams(location.search).get("step") ?? 0)));
  const [demo, setDemo] = useState<EstadoObra>(inicio.obra);
  const [paso, setPaso] = useState(inicio.paso);

  // The notice can also reach WhatsApp, so it is not requested from unrelated views.
  useEffect(() => {
    if (!supabase || !watching) return;
    const notify = () => void askCaseManagement({ request: "notify_shortages" }).catch(() => undefined);
    notify();
    const timer = window.setInterval(notify, 60_000);
    return () => window.clearInterval(timer);
  }, [watching]);

  return {
    obra: enVivo ?? demo,
    live: !!supabase,
    loading: !!supabase && !enVivo,
    paso,
    avanzar: () => {
      if (paso >= PASOS_DEMO.length) return;
      setDemo(PASOS_DEMO[paso].aplicar(demo));
      setPaso(paso + 1);
    },
    reiniciar: () => {
      setDemo(DEMO_INICIAL);
      setPaso(0);
    },
    /** Rejects when the live request fails, so the card can offer a retry. */
    responder: async (id: string, answer: string) => {
      if (!supabase) {
        setDemo((o) => responderDemo(o, id, answer));
        return;
      }
      await askCaseManagement({ request: "answer_question", id, answer });
    },
    /** Demo only: signing is not connected in live mode yet. */
    decidir: (id: string, decision: Aprobacion["decision"]) => setDemo((o) => decidirDemo(o, id, decision)),
  };
}

export type ObraA = ReturnType<typeof useObraA>;

function demoHasta(n: number): { obra: EstadoObra; paso: number } {
  let obra = DEMO_INICIAL, paso = 0;
  for (; paso < Math.min(n, PASOS_DEMO.length); paso++) obra = PASOS_DEMO[paso].aplicar(obra);
  if (n >= 3) obra = responderDemo(obra, "p-demo-1", "Piso 2");
  if (n >= 4) obra = decidirDemo(obra, "a-demo-1", "aprobada");
  return { obra, paso };
}
