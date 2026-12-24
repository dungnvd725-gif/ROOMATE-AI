import { catalogHometown, schoolCampus } from "./profile-catalog.js";
export const SCORE_WEIGHTS = { acceptance: 32, habits: 20, budget: 14, move: 10, lifestyle: 14 };
const scoreHabits = ["sleep", "clean", "guests", "pets"];
const neighboringSchoolZones = new Set([
    "duong-noi:nguyen-trai",
    "duong-noi:pho-xom",
    "nguyen-trai:pho-xom",
    "ho-tung-mau:xuan-thuy",
    "ho-tung-mau:minh-khai",
    "lang:xuan-thuy",
]);
export function roundEven(value) {
    const floor = Math.floor(value);
    return value - floor === 0.5 ? floor + Math.abs(floor % 2) : Math.round(value);
}
function schoolPoints(a, b) {
    const left = schoolCampus(a);
    const right = schoolCampus(b);
    if (!left || !right)
        return null;
    if (["Đi làm","Trường ngoài danh mục"].some(v=>left.value===v||right.value===v))return null;
    if (left.value === right.value)
        return 4;
    if ([left,right].some(x=>x.zone.startsWith("campus-")))return null;
    if (left.zone === right.zone)
        return 3;
    return neighboringSchoolZones.has([left.zone, right.zone].sort().join(":")) ? 1 : -4;
}
function hometownPoints(a, b) {
    const left = catalogHometown(a);
    const right = catalogHometown(b);
    return left && right ? (left === right ? 2 : 0) : null;
}
function habitCloseness(a, b) {
    let points = 0;
    let total = 0;
    for (const key of scoreHabits) {
        const weight = a.weights[key] + b.weights[key];
        points += Math.max(0, 100 - 20 * Math.abs(a.habits[key] - b.habits[key])) * weight;
        total += weight;
    }
    return total ? points / total : 0;
}
function budgetOverlap(a, b) {
    const low = Math.min(a.budget_min, b.budget_min);
    const high = Math.max(a.budget_max, b.budget_max);
    if (low === high)
        return 100;
    const overlap = Math.min(a.budget_max, b.budget_max) - Math.max(a.budget_min, b.budget_min);
    // Both ends are selectable in 500,000 VND increments.
    return Math.max(0, overlap + 500) / (high - low + 500) * 100;
}
export function scoreParts(a, b, acceptance, lifestyle) {
    const items = {
        acceptance,
        habits: roundEven(habitCloseness(a, b)),
        budget: roundEven(budgetOverlap(a, b)),
        move: a.move_days==null||b.move_days==null?null:Math.max(0, 100 - 2 * Math.abs(a.move_days - b.move_days)),
        // Two matching and two non-matching prior answers keep a small sample near
        // neutral. A single matching answer cannot earn the entire criterion.
        lifestyle: lifestyle?.compared ? roundEven(100 * (lifestyle.aligned + 2) / (lifestyle.compared + 4)) : null,
        school: schoolPoints(a.school, b.school),
        hometown: hometownPoints(a.hometown, b.hometown),
    };
    const base = Object.keys(SCORE_WEIGHTS)
        .reduce((sum, key) => sum + (items[key] ?? 50) * SCORE_WEIGHTS[key] / 100, 0);
    return { items, total: roundEven(base + (items.school ?? 0) + (items.hometown ?? 0)) };
}
