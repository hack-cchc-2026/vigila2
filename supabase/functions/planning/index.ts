import { serveAgent } from "../_shared/infrastructure/serve-agent.ts";
import { supabaseRepo } from "../_shared/modules/planning/repository.ts";
import { resolve } from "../_shared/modules/planning/constraints.ts";

serveAgent("planning", (mission) => resolve(mission, supabaseRepo()));
