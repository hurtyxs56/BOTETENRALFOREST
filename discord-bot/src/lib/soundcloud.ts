export function isSoundcloudInput(raw: string) {
  return /soundcloud\.com/i.test(String(raw || ""));
}
