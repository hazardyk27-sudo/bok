import "./roundResultOverlay.css";
import "./tableRulesUi.css";
import { mountBlackjackLive as mountBaseBlackjackLive } from "./live";
import { installBlackjackTableRulesUi } from "./tableRulesUi";

export function mountBlackjackLive(app: HTMLDivElement): void {
  const cleanupRules = installBlackjackTableRulesUi(app);
  mountBaseBlackjackLive(app);

  window.addEventListener("pagehide", () => {
    cleanupRules();
  }, { once: true });
}
