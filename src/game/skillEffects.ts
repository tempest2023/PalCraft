export interface RadialSkillEffectSpec {
  innerRadius: number;
  outerRadius: number;
  color: number;
  duration: number;
  startScale: number;
  endScale: number;
  initialOpacity: number;
}

export function shakePulseSpecs(): readonly RadialSkillEffectSpec[] {
  return [
    { innerRadius: 27, outerRadius: 36, color: 0xfff0a8, duration: 620, startScale: 0.45, endScale: 20, initialOpacity: 0.92 },
    { innerRadius: 20, outerRadius: 27, color: 0xffb45e, duration: 700, startScale: 0.8, endScale: 24, initialOpacity: 0.76 },
    { innerRadius: 34, outerRadius: 43, color: 0xffffff, duration: 780, startScale: 0.3, endScale: 17, initialOpacity: 0.64 },
  ];
}
