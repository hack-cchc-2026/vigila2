import { serveAgent } from "../_shared/infrastructure/serve-agent.ts";
import { receive } from "../_shared/modules/case-management/field-reports/receive.ts";

serveAgent("field-reports", receive);
