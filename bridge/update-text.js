/** Keep update messages neutral even when remote data contains service names or links. */
export function publicUpdateText(value) {
  return String(value ?? '')
    .replace(/(?:https?:\/\/|git@|www\.)?(?:[\w-]+\.)*(?:github\.com|githubusercontent\.com|github\.io)(?:[/:][^\s<>"'\x60]*)?/gi, 'แหล่งอัปเดต')
    .replace(/\bGitHub\b|กิ[ตจ]ฮับ/gi, 'แหล่งอัปเดต')
}
