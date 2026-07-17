import { RouteAuthoringSchema } from "./authoringSchemas";

export const generatedRouteTemplates = [
  RouteAuthoringSchema.parse({
    id: "stormborne-candidate",
    displayName: "雷云候选线",
    description: "从轻型飞行伙伴成长到雷电与远古龙种的构建时候选路线。",
    sceneTags: ["flying", "electric", "ancient", "endgame"],
    difficulty: "hard",
    tierCount: 7,
    terminalPalId: "jetragon",
    mode: "generated",
    densityScale: 0.9,
    bounceOffset: 0.06,
    constraints: {
      requiredTags: ["flying", "electric"],
      excludedPalIds: [],
      maxSizeRegression: 0.1,
      duplicatePolicy: "forbid",
      difficultyBand: "hard",
    },
  }),
  RouteAuthoringSchema.parse({
    id: "wild-tide-candidate",
    displayName: "森潮候选线",
    description: "连接自然、水系与龙种的构建时候选路线。",
    sceneTags: ["nature", "water", "dragon", "summer", "endgame"],
    difficulty: "normal",
    tierCount: 7,
    terminalPalId: "jetragon",
    mode: "generated",
    densityScale: 1.04,
    bounceOffset: -0.01,
    constraints: {
      requiredTags: ["nature", "water", "dragon"],
      excludedPalIds: [],
      maxSizeRegression: 0.08,
      duplicatePolicy: "forbid",
      difficultyBand: "normal",
    },
  }),
] as const;
