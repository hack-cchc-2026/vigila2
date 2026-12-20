import type { ReactNode } from "react";
import { Hourglass } from "lucide-react";

/** Honest empty state for a part that is not connected yet. Never shows made-up agent activity. */
export function PendingNotice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="status" className="dui-alert dui-alert-soft dui-alert-info items-start">
      <Hourglass />
      <div>
        <b className="block">{title}</b>
        <p className="text-sm">{children}</p>
      </div>
    </div>
  );
}
