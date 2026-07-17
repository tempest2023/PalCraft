import { palCatalog, palCatalogById } from "../src/content/palCatalog";
import { compileRouteAuthoring, generateRouteCandidates } from "../src/content/routeCompiler";
import { generatedRouteTemplates } from "../src/content/routeTemplates";

function readNumberArgument(name: string, fallback: number) {
  const index = Bun.argv.indexOf(name);
  if (index < 0) return fallback;
  const parsed = Number(Bun.argv[index + 1]);
  if (!Number.isFinite(parsed) || parsed <= 0) throw new Error(`${name} must be a positive number`);
  return Math.floor(parsed);
}

const count = readNumberArgument("--count", 5);
const seed = readNumberArgument("--seed", 0x50414c);
const report = generatedRouteTemplates.map((template, templateIndex) => {
  const candidates = generateRouteCandidates(template, palCatalog, {
    count,
    beamWidth: Math.max(48, count * 8),
    seed: (seed + templateIndex * 7919) >>> 0,
  });
  const compiledTopCandidate = candidates[0]
    ? compileRouteAuthoring(template, palCatalog, candidates[0].palIds)
    : null;
  return {
    templateId: template.id,
    displayName: template.displayName,
    candidates,
    compiledTopCandidate,
  };
});

if (Bun.argv.includes("--json")) {
  console.log(JSON.stringify({ seed, count, report }, null, 2));
} else {
  console.log(`PalCraft route candidate report · seed ${seed} · top ${count}`);
  for (const templateReport of report) {
    console.log(`\n${templateReport.displayName} (${templateReport.templateId})`);
    console.table(templateReport.candidates.map((candidate) => ({
      rank: candidate.rank,
      score: candidate.score,
      route: candidate.palIds.map((id) => palCatalogById.get(id)?.displayName ?? id).join(" → "),
      coverage: candidate.coverage.join(", "),
      warnings: candidate.warnings.join(", ") || "—",
    })));
  }
}

if (report.some((entry) => entry.candidates.length === 0 || !entry.compiledTopCandidate)) {
  console.error("Route generation failed: one or more templates produced no valid candidate.");
  process.exitCode = 1;
}
