// Stand-in for the recent sign-in check in the component harness: shows where it would return.
import type { ReactNode } from "react";
export function RecentLoginGate({ purpose, returnTo, children }: { purpose: string; returnTo: string; children: ReactNode }) {
  return (
    <div className="fake-recent-login" data-purpose={purpose} data-return-to={returnTo}>
      {children}
    </div>
  );
}
