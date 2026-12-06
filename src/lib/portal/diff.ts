/** Line diff for showing what changed in a description. */

export type DiffLine = { kind: "same" | "add" | "del"; text: string };

// Past this many cells the LCS table gets too big for a page render.
const MAX_CELLS = 250_000;

export function diffLines(before: string, after: string): DiffLine[] {
  const a = before ? before.split("\n") : [];
  const b = after ? after.split("\n") : [];
  if (a.length * b.length > MAX_CELLS) {
    return [...a.map((text) => ({ kind: "del" as const, text })), ...b.map((text) => ({ kind: "add" as const, text }))];
  }
  // lcs[i][j]: longest common subsequence of a[i..] and b[j..].
  const lcs = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      out.push({ kind: "same", text: a[i] });
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      out.push({ kind: "del", text: a[i++] });
    } else {
      out.push({ kind: "add", text: b[j++] });
    }
  }
  while (i < a.length) out.push({ kind: "del", text: a[i++] });
  while (j < b.length) out.push({ kind: "add", text: b[j++] });
  return out;
}

/**
 * The changed lines with `context` unchanged lines around each, blank lines
 * dropped; `null` marks a run of unchanged lines that was left out.
 */
export function changedHunks(lines: DiffLine[], context = 1): (DiffLine | null)[] {
  const visible = lines.filter((l) => l.text.trim() !== "");
  const keep = new Set<number>();
  visible.forEach((l, i) => {
    if (l.kind === "same") return;
    for (let k = Math.max(0, i - context); k <= Math.min(visible.length - 1, i + context); k++) keep.add(k);
  });
  const out: (DiffLine | null)[] = [];
  let skipped = false;
  visible.forEach((l, i) => {
    if (keep.has(i)) {
      if (skipped && out.length) out.push(null);
      skipped = false;
      out.push(l);
    } else {
      skipped = true;
    }
  });
  if (skipped && out.length) out.push(null);
  return out;
}
