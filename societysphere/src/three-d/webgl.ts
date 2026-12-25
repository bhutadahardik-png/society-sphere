let cached: boolean | undefined;
export function hasWebGL() {
  if (cached === undefined) {
    try {
      cached = !!document.createElement('canvas').getContext('webgl2');
    } catch {
      cached = false;
    }
  }
  return cached;
}
