/**
 * Turns automated changelog bullets (English or Hebrew) into Hebrew-first copy for the site.
 */

const HEADING_MAP: Record<string, string> = {
  "ערים שנוספו למאגר": "ערים שנוספו למאגר",
  "שינוי במספר הרחובות ביישובים קיימים": "שינוי במספר הרחובות ביישובים קיימים",
  "Cities added": "ערים שנוספו למאגר",
  "Cities removed": "ערים שהוסרו מהמאגר",
  "Cities that gained streets": "יישובים שקיבלו רחובות לראשונה",
  "Cities that lost all streets": "יישובים שאבדו את כל הרחובות",
  "Street count changes in existing cities": "שינוי במספר הרחובות ביישובים קיימים",
  "ריכוז לפי מחוז": "ריכוז לפי מחוז",
  "יישובים עם הכי הרבה רחובות חדשים": "יישובים עם הכי הרבה רחובות חדשים",
  "ערים חדשות לפי מחוז": "ערים חדשות לפי מחוז",
};

function localizeHeading(line: string): string {
  const match = line.match(/^### (.+?) \((\d+)\)$/);
  if (!match) return line;
  const [, title, count] = match;
  const he = HEADING_MAP[title!];
  if (he) return `### ${he} (${count})`;
  return line;
}

function localizeSummaryLine(line: string): string {
  let m = line.match(/^- Cities: (\d+) \(unchanged\)$/);
  if (m) return `- ערים רשומות: ${m[1]} (ללא שינוי)`;

  m = line.match(/^- Cities: (\d+) → (\d+) \(([+-]?\d+)\)$/);
  if (m) return `- ערים רשומות: ${m[1]} ← ${m[2]} (${m[3]})`;

  m = line.match(/^- Cities: (\d+) \(initial\)$/);
  if (m) return `- ערים רשומות: ${m[1]} (מאגר ראשוני)`;

  m = line.match(/^- Unique streets: (\d+) \(unchanged\)$/);
  if (m) return `- רחובות ייחודיים: ${m[1]} (ללא שינוי)`;

  m = line.match(/^- Unique streets: (\d+) → (\d+) \(([+-]?\d+)\)$/);
  if (m) return `- רחובות ייחודיים: ${m[1]} ← ${m[2]} (${formatDelta(m[3]!)})`;

  m = line.match(/^- Unique streets: (\d+) \(initial\)$/);
  if (m) return `- רחובות ייחודיים: ${m[1]} (מאגר ראשוני)`;

  m = line.match(/^- Cities with street files: (\d+) \(unchanged\)$/);
  if (m) return `- יישובים עם קובץ רחובות: ${m[1]} (ללא שינוי)`;

  m = line.match(/^- Cities with street files: (\d+) → (\d+) \(([+-]?\d+)\)$/);
  if (m) return `- יישובים עם קובץ רחובות: ${m[1]} ← ${m[2]} (${formatDelta(m[3]!)})`;

  m = line.match(/^- Cities with street files: (\d+) \(initial\)$/);
  if (m) return `- יישובים עם קובץ רחובות: ${m[1]} (מאגר ראשוני)`;

  if (line.startsWith("- ערים רשומות:")) return line;
  if (line.startsWith("- רחובות ייחודיים:")) return line;
  if (line.startsWith("- יישובים עם קובץ רחובות:")) return line;

  return line;
}

function localizeCityLineAlreadyHebrew(line: string): string {
  if (line.includes("(קוד ") && (line.includes("←") || line.includes("רחובות"))) return line;
  return line;
}

function formatDelta(signed: string): string {
  const n = Number(signed);
  if (n > 0) return `+${n}`;
  if (n < 0) return String(n);
  return "ללא שינוי";
}

/** e.g. `- 1152 אשלים / ASHALIM: 2 → 20 (+18)` */
function localizeCityDeltaLine(line: string): string {
  const m = line.match(
    /^- (\d+) ([\u0590-\u05FF\s\-'״]+?)(?:\s*\/\s*[A-Za-z0-9'\\-\\s]+)?\s*:\s*(\d+)\s*→\s*(\d+)\s*\(([+-]?\d+)\)$/,
  );
  if (m) {
    const [, , nameHe, before, after, delta] = m;
    return `- ${nameHe!.trim()}: ${before} ← ${after} (${formatDelta(delta!)} רחובות)`;
  }

  const gained = line.match(
    /^- (\d+) ([\u0590-\u05FF\s\-'״]+?)(?:\s*\/\s*[A-Za-z0-9'\\-\\s]+)?\s*\(\+(\d+)\)$/,
  );
  if (gained) {
    return `- ${gained[2]!.trim()}: ${gained[3]} רחובות חדשים במאגר`;
  }

  const removed = line.match(
    /^- (\d+) ([\u0590-\u05FF\s\-'״]+?)(?:\s*\/\s*[A-Za-z0-9'\\-\\s]+)?\s*\(was (\d+)\)$/,
  );
  if (removed) {
    return `- ${removed[2]!.trim()}: הוסרו ${removed[3]} רחובות`;
  }

  const plainCity = line.match(
    /^- (\d+) ([\u0590-\u05FF\s\-'״]+?)(?:\s*\/\s*[A-Za-z0-9'\\-\\s]+)?$/,
  );
  if (plainCity) return `- ${plainCity[2]!.trim()} (קוד ${plainCity[1]})`;

  return line.replace(/^- …and (\d+) more$/, "- ועוד $1 יישובים");
}

function localizeNote(line: string): string {
  if (line.includes("Content fingerprint changed")) {
    return "_עודכנו שמות/כינויים בלי שינוי במניין הכולל._";
  }
  return line;
}

export function localizeChangelogBody(body: string): string {
  return body
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith("### ")) return localizeHeading(trimmed);
      if (trimmed.startsWith("- Cities") || trimmed.startsWith("- Unique") || trimmed.startsWith("- ערים") || trimmed.startsWith("- רחובות") || trimmed.startsWith("- יישובים"))
        return localizeSummaryLine(trimmed);
      if (trimmed.startsWith("-")) {
        const he = localizeCityLineAlreadyHebrew(trimmed);
        if (he === trimmed) return localizeCityDeltaLine(trimmed);
        return he;
      }
      if (trimmed.startsWith("_")) return localizeNote(trimmed);
      return line;
    })
    .join("\n");
}