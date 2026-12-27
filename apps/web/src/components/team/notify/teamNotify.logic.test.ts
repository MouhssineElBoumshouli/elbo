import { describe, expect, it } from "vite-plus/test";

import {
  alertPrior,
  teamNotifyAdoption,
  teamShowsNotification,
  withoutAlerts,
} from "./teamNotify.logic";

describe("teamNotify", () => {
  it("always shows a chat that needs you, and a finished one only when asked", () => {
    expect(teamShowsNotification("input", false)).toBe(true);
    expect(teamShowsNotification("completion", false)).toBe(false);
    expect(teamShowsNotification("completion", true)).toBe(true);
  });

  it("does not announce a card that was already waiting when Elbo started", () => {
    const prior = { attention: null };
    expect(alertPrior(prior, { waits: true, feedJustArrived: true })).toBeUndefined();
    expect(alertPrior(prior, { waits: true, feedJustArrived: false })).toBe(prior);
    expect(alertPrior(prior, { waits: false, feedJustArrived: true })).toBe(prior);
  });

  it("turns alerts off after Not now, and keeps a sound the person chose", () => {
    expect(withoutAlerts("notifications")).toBe("off");
    expect(withoutAlerts("notifications-and-sound")).toBe("sound");
  });

  it("turns alerts on once; whoever had them on keeps finished chats too", () => {
    expect(
      teamNotifyAdoption({ notificationMode: "off", inAppNotificationsEnabled: false }),
    ).toEqual({
      patch: { notificationMode: "notifications", inAppNotificationsEnabled: true },
      finishedOn: false,
    });
    expect(
      teamNotifyAdoption({ notificationMode: "sound", inAppNotificationsEnabled: false }),
    ).toEqual({ patch: null, finishedOn: true });
  });
});
