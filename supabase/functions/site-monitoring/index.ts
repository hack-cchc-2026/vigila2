import { serveAgent } from "../_shared/infrastructure/serve-agent.ts";
import { observe } from "../_shared/modules/site-monitoring/observe.ts";

serveAgent("site-monitoring", observe);
