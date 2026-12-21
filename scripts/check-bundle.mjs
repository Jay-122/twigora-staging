// Performance budget: first-load JS (gzip, excluding lazy pdfjs worker)
// must stay lean for student phones. Fails CI when the budget breaks.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

const dir = "dist/assets";
const BUDGET_KB = 350;
let total = 0;
for (const f of readdirSync(dir)) {
  if (!f.endsWith(".js") || /pdf|worker/i.test(f)) continue;
  const gz = gzipSync(readFileSync(join(dir, f))).length;
  total += gz;
  console.log(`${f}: ${(statSync(join(dir, f)).size / 1024).toFixed(0)} KB raw, ${(gz / 1024).toFixed(0)} KB gzip`);
}
console.log(`First-load JS gzip total: ${(total / 1024).toFixed(0)} KB / budget ${BUDGET_KB} KB`);
if (total > BUDGET_KB * 1024) {
  console.error("Bundle budget exceeded");
  process.exit(1);
}
