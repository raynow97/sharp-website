/* localStorage that never throws: private windows and full disks just forget. */
export const storage = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {
      // nothing is remembered
    }
  },
};

export function storedJson(key) {
  try {
    return JSON.parse(storage.get(key) || "null");
  } catch (e) {
    return null;
  }
}
