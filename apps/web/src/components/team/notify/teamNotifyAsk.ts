// team-layer: "Allow alerts" asks the system and shows one sample, so the person sees where alerts
// appear. A browser asks for permission here; the desktop app shows the sample.
import { toastManager } from "../../ui/toast";

export async function allowAlerts(): Promise<void> {
  if (typeof Notification === "undefined") return;
  const permission =
    Notification.permission === "default"
      ? await Notification.requestPermission().catch(() => "denied" as const)
      : Notification.permission;
  if (permission !== "granted") {
    toastManager.add({
      type: "warning",
      title: "Alerts are blocked",
      description: "Allow them for Elbo in your system or browser settings, then try again.",
    });
    return;
  }
  try {
    const sample = new Notification("Alerts are on", {
      body: "This is how Elbo tells you a chat needs you. Click an alert to open its chat.",
      silent: true,
    });
    sample.addEventListener("click", () => sample.close());
  } catch {}
}
