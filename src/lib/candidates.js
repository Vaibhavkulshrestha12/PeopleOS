import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

const DATA_DIR = join(process.cwd(), "data");
const DATA_FILE = join(DATA_DIR, "candidates.json");

const SEED_CANDIDATES = [
  { id: "C-1042", name: "Aarav Mehta", role: "Senior Product Designer", email: "aarav.mehta@example.com", stage: "Interview", score: 92, skills: ["Product design", "Figma", "Research"], applied: "Today", initials: "AM", color: "coral", source: "Referral", experience: "7 years", location: "Bengaluru" },
  { id: "C-1038", name: "Nisha Kapoor", role: "People Operations Lead", email: "nisha.kapoor@example.com", stage: "Review", score: 88, skills: ["HR operations", "Workday", "Analytics"], applied: "Yesterday", initials: "NK", color: "violet", source: "LinkedIn", experience: "8 years", location: "Mumbai" },
  { id: "C-1035", name: "Kabir Shah", role: "Senior Product Designer", email: "kabir.shah@example.com", stage: "Offer", score: 84, skills: ["Design systems", "Figma", "Prototyping"], applied: "Jun 12", initials: "KS", color: "blue", source: "Careers page", experience: "6 years", location: "Pune" },
  { id: "C-1031", name: "Rhea Iyer", role: "Data Analyst", email: "rhea.iyer@example.com", stage: "Screening", score: 81, skills: ["SQL", "Python", "Looker"], applied: "Jun 11", initials: "RI", color: "gold", source: "LinkedIn", experience: "4 years", location: "Hyderabad" },
  { id: "C-1027", name: "Dev Malhotra", role: "Data Analyst", email: "dev.malhotra@example.com", stage: "Interview", score: 78, skills: ["SQL", "Experimentation", "Tableau"], applied: "Jun 10", initials: "DM", color: "green", source: "Referral", experience: "5 years", location: "Delhi" },
  { id: "C-1024", name: "Ananya Bose", role: "People Operations Lead", email: "ananya.bose@example.com", stage: "Screening", score: 75, skills: ["Employee relations", "Onboarding"], applied: "Jun 9", initials: "AB", color: "pink", source: "Careers page", experience: "5 years", location: "Bengaluru" },
  { id: "C-1019", name: "Ishaan Rao", role: "Senior Product Designer", email: "ishaan.rao@example.com", stage: "Review", score: 72, skills: ["UX research", "Figma", "Accessibility"], applied: "Jun 8", initials: "IR", color: "teal", source: "LinkedIn", experience: "4 years", location: "Chennai" },
  { id: "C-1015", name: "Mira Sen", role: "Data Analyst", email: "mira.sen@example.com", stage: "Screening", score: 69, skills: ["SQL", "Excel", "Power BI"], applied: "Jun 7", initials: "MS", color: "lavender", source: "Referral", experience: "3 years", location: "Kolkata" },
];

export const validRoles = ["Senior Product Designer", "People Operations Lead", "Data Analyst"];
export const validStages = ["Review", "Screening", "Interview", "Offer", "Hired"];

let writeQueue = Promise.resolve();

async function ensureStore() {
  await mkdir(DATA_DIR, { recursive: true });
  try {
    await readFile(DATA_FILE, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await writeFile(DATA_FILE, JSON.stringify(SEED_CANDIDATES, null, 2), "utf8");
  }
}

export async function readCandidates() {
  await ensureStore();
  return JSON.parse(await readFile(DATA_FILE, "utf8"));
}

export async function updateCandidates(update) {
  const save = async () => {
    await ensureStore();
    const current = JSON.parse(await readFile(DATA_FILE, "utf8"));
    const { items, result } = await update(current);
    const temporaryFile = `${DATA_FILE}.tmp`;
    await writeFile(temporaryFile, JSON.stringify(items, null, 2), "utf8");
    await rename(temporaryFile, DATA_FILE);
    return result;
  };
  const operation = writeQueue.then(save, save);
  writeQueue = operation.then(() => undefined, () => undefined);
  return operation;
}
