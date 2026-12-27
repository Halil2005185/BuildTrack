// weight: the usual share of the cost of a building, together 100. Each company can change it on the stage.
// main: structure stages, finished in order floor by floor (see services/floorRules.ts)
export const STAGES: readonly { type: string; en: string; ar: string; from: number; to: number; weight: number; main?: boolean }[] = [
    { type: "CARPENTRY", en: "Carpentry (formwork)", ar: "النجارين", from: 0.03, to: 0.55, weight: 12, main: true },
    { type: "STEEL", en: "Steel fixing (rebar)", ar: "الحدادين", from: 0.04, to: 0.57, weight: 14, main: true },
    { type: "CONCRETE", en: "Concrete", ar: "الباطون", from: 0.06, to: 0.60, weight: 18, main: true },
    { type: "WALLS", en: "Walls (blockwork)", ar: "الجدران", from: 0.35, to: 0.72, weight: 8 },
    { type: "FRAMES", en: "Frames (doors & windows)", ar: "البرواز", from: 0.62, to: 0.82, weight: 8 },
    { type: "ELECTRICAL", en: "Electrical", ar: "الكهرباء", from: 0.40, to: 0.80, weight: 9 },
    { type: "WATER", en: "Water & plumbing", ar: "الماء", from: 0.40, to: 0.80, weight: 8 },
    { type: "PLASTER", en: "Gypsum or plaster", ar: "جبس أو زريقة", from: 0.60, to: 0.85, weight: 6 },
    { type: "FLOORING", en: "Flooring", ar: "الأرضيات", from: 0.70, to: 0.92, weight: 7 },
    { type: "CEILINGS", en: "Ceilings", ar: "الأسقف", from: 0.74, to: 0.95, weight: 3 },
    { type: "FACADES", en: "Facades", ar: "الواجهات", from: 0.68, to: 1.00, weight: 7 },
];