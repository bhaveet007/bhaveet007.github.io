export type Step = { i: number; expired: number | null; popped: number[]; deque: number[]; max: number | null };
/** The deque holds indexes whose values fall from front to back, so the front is the maximum of the window. */
export function slidingMax(nums: number[], k: number) {
  const deque: number[] = [], steps: Step[] = [];
  let ops = 0;
  nums.forEach((x, i) => {
    let expired: number | null = null; const popped: number[] = [];
    if (deque.length && deque[0] <= i - k) { expired = deque.shift()!; ops++; }
    while (deque.length && nums[deque.at(-1)!] <= x) { popped.push(deque.pop()!); ops++; }
    deque.push(i); ops++;
    steps.push({ i, expired, popped, deque: [...deque], max: i >= k - 1 ? nums[deque[0]] : null });
  });
  return { steps, ops };
}
export const rescanReads = (n: number, k: number) => Math.max(0, n - k + 1) * k;
