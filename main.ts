// Entrypoint for the stocks entry repository (Node 22+).
// Grader contract: copy PREDICTED.json to /output/PREDICTED.json.
// Live trading runs outside the grader via bots/stocks.mjs + lib/client.mjs
// with CT_API_KEY injected from the secure flow (never committed).
import { copyFileSync, existsSync, mkdirSync } from "node:fs";

if (existsSync("PREDICTED.json")) {
  mkdirSync("/output", { recursive: true });
  copyFileSync("PREDICTED.json", "/output/PREDICTED.json");
  console.log("PREDICTED.json copied to /output");
} else {
  console.log("No PREDICTED.json yet: bind the fresh predicted.gg agent first (see registration-and-submit-plan.md).");
}
