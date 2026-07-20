export interface RadialSkillEffectSpec {
  innerRadius: number;
  outerRadius: number;
  color: number;
  duration: number;
  startScale: number;
  endScale: number;
  initialOpacity: number;
}

export function updraftPulseSpecs(): readonly RadialSkillEffectSpec[] {
  return [
    { innerRadius: 27, outerRadius: 36, color: 0xb8fff0, duration: 620, startScale: 0.45, endScale: 15, initialOpacity: 0.86 },
    { innerRadius: 20, outerRadius: 27, color: 0xf4fff8, duration: 720, startScale: 0.8, endScale: 18, initialOpacity: 0.68 },
  ];
}
