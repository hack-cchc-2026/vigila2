import { serveAgent } from "../_shared/infrastructure/serve-agent.ts";
import { scan } from "../_shared/modules/document-processing/scan.ts";

serveAgent("document-processing", scan);
