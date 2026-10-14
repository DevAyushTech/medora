const key = 'medora-recovery-user'
// UI workflow marker only. It grants no authority; Supabase verifies the session.
export const recovery = {
  matches(userId: string) {
    return sessionStorage.getItem(key) === userId
  },
  begin(userId: string) {
    sessionStorage.setItem(key, userId)
  },
  clear() {
    sessionStorage.removeItem(key)
  },
}
