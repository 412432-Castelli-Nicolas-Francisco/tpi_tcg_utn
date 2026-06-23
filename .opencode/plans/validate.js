const fs = require("fs");
const content = fs.readFileSync("FE/src/assets/i18n/es.json","utf8");

try {
  JSON.parse(content);
  console.log("VALID");
} catch(e) {
  const pos = e.message.match(/position (\d+)/);
  if (pos) {
    const p = parseInt(pos[1]);
    const before = content.substring(0, p);
    const lines = before.split("\n");
    const line = lines.length;
    const col = lines[lines.length-1].length;
    console.log("FAIL at line " + line + ", col " + col + " (pos " + p + ")");
    console.log("Char: " + JSON.stringify(content[p]));
    console.log("Context: ..." + JSON.stringify(content.substring(Math.max(0,p-40), Math.min(content.length, p+40))) + "...");

    // Check brace balance at error point
    let depth = 0;
    let inStr = false;
    for (let i = 0; i < p; i++) {
      if (content[i] === '"' && (i === 0 || content[i-1] !== "\\")) inStr = !inStr;
      if (inStr) continue;
      if (content[i] === "{") depth++;
      if (content[i] === "}") depth--;
    }
    console.log("Brace depth at error: " + depth);
  }
}
