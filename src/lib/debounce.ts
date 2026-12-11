export interface Debounced<TArgs extends unknown[]> {
  (...args: TArgs): void;
  cancel(): void;
  flush(): void;
}

export function debounce<TArgs extends unknown[]>(fn: (...args: TArgs) => void, delayMs: number): Debounced<TArgs> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let lastArgs: TArgs | undefined;
  const invoke = () => {
    if (!lastArgs) return;
    const args = lastArgs;
    lastArgs = undefined;
    fn(...args);
  };
  const debounced = ((...args: TArgs) => {
    lastArgs = args;
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => {
      timeout = undefined;
      invoke();
    }, Math.max(0, delayMs));
  }) as Debounced<TArgs>;
  debounced.cancel = () => {
    if (timeout) clearTimeout(timeout);
    timeout = undefined;
    lastArgs = undefined;
  };
  debounced.flush = () => {
    if (timeout) clearTimeout(timeout);
    timeout = undefined;
    invoke();
  };
  return debounced;
}
