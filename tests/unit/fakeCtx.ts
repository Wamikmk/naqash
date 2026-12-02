// A recording fake of the Canvas 2D context: enough to check what the renderer does without a browser.
export function fakeCtx() {
  const calls: string[] = [];
  const transforms: number[][] = [];
  const handler: ProxyHandler<Record<string, unknown>> = {
    get(t, k: string) {
      if (k in t) return t[k];
      return (...args: number[]) => {
        calls.push(k);
        if (k === 'setTransform') transforms.push(args);
        if (k === 'createRadialGradient' || k === 'createLinearGradient') return { addColorStop() {} };
        return undefined;
      };
    },
    set(t, k: string, v) {
      t[k] = v;
      return true;
    },
  };
  return { ctx: new Proxy({}, handler) as unknown as CanvasRenderingContext2D, calls, transforms };
}
