// Simple RFC4122-v4-ish id generator. Good enough for local records that get
// a server-assigned identity relationship via user_id + id uniqueness in Supabase.
export function makeId(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
