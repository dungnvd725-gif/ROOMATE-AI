import { roundEven, scoreParts } from "./match-score.js";
export { roundEven, scoreParts, SCORE_WEIGHTS } from "./match-score.js";
export const HABITS = ["sleep", "clean", "guests", "pets"];
export const DEFAULT_H = { sleep: 2, clean: 4, guests: 2, pets: 1 };
export const DEFAULT_T = {
    sleep: [1, 4],
    clean: [3, 5],
    guests: [1, 3],
    pets: [1, 3],
};
export const DEFAULT_W = { sleep: 3, clean: 4, guests: 2, pets: 2 };
function scoreDirection(source, target) {
    let points = 0;
    let total = 0;
    const details = HABITS.map((key) => {
        const habit = source.habits[key];
        const accept = target.tolerances[key];
        const [low, high] = accept;
        const distance = Math.max(low - habit, 0, habit - high);
        const score = Math.max(0, 100 - 35 * distance);
        const weight = target.weights[key];
        points += score * weight;
        total += weight;
        return { key, habit, accept, score, weight, distance };
    });
    return { score: total ? roundEven(points / total) : 0, details };
}
export function evaluate(a, b, lifestyle) {
    const reasons = [], limits=[];
    if (a.area !== b.area)
        reasons.push("Khác khu vực tìm phòng");
    if (a.move_days!=null && b.move_days!=null && Math.abs(a.move_days - b.move_days) > 45)
        reasons.push("Thời gian dự kiến chuyển vào quá chênh lệch");
    if (a.preferred_gender !== "Không quan trọng" &&
        b.gender !== a.preferred_gender) {
        limits.push("Không phù hợp lựa chọn bạn cùng phòng của bạn");
    }
    if (b.preferred_gender !== "Không quan trọng" &&
        a.gender !== b.preferred_gender) {
        limits.push("Bạn không thuộc nhóm đối phương muốn ở chung");
    }
    if (Math.max(a.budget_min, b.budget_min) > Math.min(a.budget_max, b.budget_max))
        reasons.push("Ngân sách không giao nhau");
    if ((a.no_smoking && b.smoking) || (b.no_smoking && a.smoking))
        limits.push("Không phù hợp điều kiện hút thuốc");
    if ((a.no_pets && b.pets) || (b.no_pets && a.pets))
        limits.push("Không phù hợp điều kiện thú cưng");
    const canInvite=limits.length===0;
    reasons.unshift(...limits);
    const yours = scoreDirection(b, a);
    const theirs = scoreDirection(a, b);
    // Mức chấp nhận hai chiều: thói quen của mỗi người có nằm trong khoảng người kia chấp nhận không.
    // Chỉ số này quyết định ngưỡng ghép (giữ nguyên như trước).
    const acceptance = roundEven(Math.sqrt(yours.score * theirs.score));
    if (Math.min(yours.score, theirs.score) < 65 || acceptance < 70)
        reasons.push("Chưa đạt ngưỡng phù hợp hai chiều");
    const parts = scoreParts(a, b, acceptance, lifestyle);
    return {
        // Điểm hiển thị: tổng hợp nhiều yếu tố để hai hồ sơ "đều chấp nhận được" vẫn phân biệt được mức hợp.
        score: parts.total,
        acceptance,
        you_accept: yours.score,
        other_accept: theirs.score,
        parts: parts.items,
        detail_you: yours.details,
        eligible: !reasons.length, canInvite, limits,
        reasons,
    };
}
