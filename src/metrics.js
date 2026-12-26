export function distribution(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a,b)=>a-b);
  const at = p => +sorted[Math.ceil(p*sorted.length)-1].toFixed(3);
  return { median:at(.5), p95:at(.95), p99:at(.99) };
}

export function verdict(ms) {
  const limits = {p95:16.7, p99:33.3};
  const failures = Object.keys(limits).filter(key => ms[key] > limits[key]);
  return { limits, failures, passed:failures.length===0 };
}
