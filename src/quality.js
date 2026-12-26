// All profiles preserve 43 building sections and 11 fixtures. Each of the
// 54 bodies can test the ground and at most 47 breakable targets per tick.
const common={bodies:54, collisions:54*48};
const profiles = {
  high:     {...common,chipsPerBlock:24, impacts:512, particles:300000, samples:96, lights:4, shadows:true, smoke:18, reflection:.58},
  balanced: {...common,chipsPerBlock:12, impacts:256, particles:150000, samples:48, lights:2, shadows:false, smoke:8, reflection:.38},
};

export function budget(settings) {
  return profiles[settings.quality] ?? profiles.high;
}

export const tailPoints=220;
// Both profiles use the same strand IDs. Reserve every ascent trail first,
// then distribute the remaining points evenly along the curved strands.
export function detail(settings, count) {
  const limits=budget(settings);
  const strands=count>14?110:count>6?200:410;
  const capacity=Math.floor((limits.particles/Math.max(1,count)-tailPoints)/strands);
  return {strands, samples:Math.min(capacity,limits.samples)};
}

export function physicsLimits(settings) {
  const {bodies,collisions,chipsPerBlock,impacts}=budget(settings);
  return {bodies,collisions,fragments:43*chipsPerBlock+impacts,chipsPerBlock,impacts};
}
