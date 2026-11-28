/**
 * Which device the visitor is on, for the download buttons: iPhone or iPad, Android, or anything
 * else (a laptop or desktop, and the default when nothing says otherwise). Pure, so it is tested.
 *
 * `uaDataPlatform` is navigator.userAgentData.platform where the browser has it ("Android", "iOS",
 * "Windows", "macOS"); the user agent string is the fallback. iPadOS reports itself as a Mac, so a
 * Mac with a touch screen (`maxTouchPoints > 1`) counts as an iPad.
 */
export type Platform = "ios" | "android" | "desktop";

export function pickPlatform(userAgent: string, uaDataPlatform?: string | null, maxTouchPoints = 0): Platform {
  const hint = (uaDataPlatform ?? "").toLowerCase();
  if (hint === "android") return "android";
  if (hint === "ios") return "ios";
  if (/android/i.test(userAgent)) return "android";
  if (/iphone|ipad|ipod/i.test(userAgent)) return "ios";
  if (/macintosh/i.test(userAgent) && maxTouchPoints > 1) return "ios";
  return "desktop";
}
