/**
 * Command table and search for the `\` Suggestion Box (no DOM, testable on its own)
 */

export const MATH_COMMANDS = [
  // Cấu trúc phổ biến
  { cmd: 'frac', symbol: 'a/b', desc: 'Phân số (fraction)', keywords: 'phan so chia', latex: '\\frac{#?}{#?}' },
  { cmd: 'sqrt', symbol: '√x', desc: 'Căn bậc 2 (square root)', keywords: 'can bac hai', latex: '\\sqrt{#?}' },
  { cmd: 'nroot', symbol: 'ⁿ√x', desc: 'Căn bậc n (nth root)', keywords: 'can bac n', latex: '\\sqrt[#?]{#?}' },
  { cmd: 'cases', symbol: '{', desc: 'Hệ phương trình / hàm từng khúc', keywords: 'he phuong trinh ngoac nhon', latex: '\\begin{cases} #? \\\\ #? \\end{cases}' },
  { cmd: 'align', symbol: '≡', desc: 'Căn lề nhiều dòng (aligned)', keywords: 'can le nhieu dong bien doi', latex: '\\begin{aligned} #? &= #? \\\\ &= #? \\end{aligned}' },
  { cmd: 'mat2', symbol: '[2×2]', desc: 'Ma trận 2×2 ngoặc vuông', keywords: 'ma tran matrix bmatrix', latex: '\\begin{bmatrix} #? & #? \\\\ #? & #? \\end{bmatrix}' },
  { cmd: 'mat3', symbol: '[3×3]', desc: 'Ma trận 3×3 ngoặc vuông', keywords: 'ma tran matrix bmatrix', latex: '\\begin{bmatrix} #? & #? & #? \\\\ #? & #? & #? \\\\ #? & #? & #? \\end{bmatrix}' },
  { cmd: 'pmat', symbol: '(2×2)', desc: 'Ma trận 2×2 ngoặc tròn', keywords: 'ma tran pmatrix', latex: '\\begin{pmatrix} #? & #? \\\\ #? & #? \\end{pmatrix}' },
  { cmd: 'det', symbol: '|A|', desc: 'Định thức ma trận 2×2', keywords: 'dinh thuc vmatrix determinant', latex: '\\begin{vmatrix} #? & #? \\\\ #? & #? \\end{vmatrix}' },
  { cmd: 'binom', symbol: '(n k)', desc: 'Tổ hợp nhị thức C(n,k)', keywords: 'to hop nhi thuc', latex: '\\binom{#?}{#?}' },

  // Giải tích
  { cmd: 'dint', symbol: '∫ᵇₐ', desc: 'Tích phân xác định', keywords: 'tich phan xac dinh integral', latex: '\\int_{#?}^{#?} #? \\, dx' },
  { cmd: 'int', symbol: '∫', desc: 'Tích phân bất định', keywords: 'tich phan nguyen ham', latex: '\\int #? \\, dx' },
  { cmd: 'iint', symbol: '∬', desc: 'Tích phân bội hai', keywords: 'tich phan boi hai', latex: '\\iint_{#?} #? \\, dA' },
  { cmd: 'oint', symbol: '∮', desc: 'Tích phân đường cong kín', keywords: 'tich phan duong', latex: '\\oint_{#?} #?' },
  { cmd: 'dsum', symbol: '∑ⁿᵢ', desc: 'Tổng chạy từ i=1 đến n', keywords: 'tong sigma sum', latex: '\\sum_{i=1}^{n} #?' },
  { cmd: 'sum', symbol: '∑', desc: 'Tổng (cận tùy chọn)', keywords: 'tong sigma', latex: '\\sum_{#?}^{#?} #?' },
  { cmd: 'prod', symbol: '∏', desc: 'Tích (product)', keywords: 'tich pi lon', latex: '\\prod_{#?}^{#?} #?' },
  { cmd: 'lim', symbol: 'lim', desc: 'Giới hạn (limit)', keywords: 'gioi han', latex: '\\lim_{#? \\to #?} #?' },
  { cmd: 'liminf', symbol: 'lim∞', desc: 'Giới hạn khi x → ∞', keywords: 'gioi han vo cuc', latex: '\\lim_{x \\to \\infty} #?' },
  { cmd: 'deriv', symbol: 'dy/dx', desc: 'Đạo hàm bậc nhất', keywords: 'dao ham vi phan', latex: '\\frac{d#?}{dx}' },
  { cmd: 'pderiv', symbol: '∂f/∂x', desc: 'Đạo hàm riêng phần', keywords: 'dao ham rieng partial', latex: '\\frac{\\partial #?}{\\partial #?}' },

  // Dấu mũ, vector, chú thích
  { cmd: 'vec', symbol: 'x⃗', desc: 'Vector mũi tên', keywords: 'vecto mui ten', latex: '\\vec{#?}' },
  { cmd: 'overrightarrow', symbol: 'AB⃗', desc: 'Vector đoạn thẳng AB', keywords: 'vecto doan thang', latex: '\\overrightarrow{#?}' },
  { cmd: 'hat', symbol: 'x̂', desc: 'Dấu mũ (hat)', keywords: 'mu uoc luong', latex: '\\hat{#?}' },
  { cmd: 'bar', symbol: 'x̄', desc: 'Gạch ngang trên (trung bình / liên hợp)', keywords: 'trung binh lien hop ngang', latex: '\\bar{#?}' },
  { cmd: 'overline', symbol: 'AB̅', desc: 'Gạch ngang dài trên biểu thức', keywords: 'gach ngang phu dinh', latex: '\\overline{#?}' },
  { cmd: 'underbrace', symbol: '⎵', desc: 'Ngoặc nhọn ghi chú phía dưới', keywords: 'ghi chu duoi', latex: '\\underbrace{#?}_{#?}' },
  { cmd: 'overbrace', symbol: '⎴', desc: 'Ngoặc nhọn ghi chú phía trên', keywords: 'ghi chu tren', latex: '\\overbrace{#?}^{#?}' },
  { cmd: 'boxed', symbol: '□', desc: 'Đóng khung kết quả', keywords: 'dong khung ket qua', latex: '\\boxed{#?}' },
  { cmd: 'text', symbol: 'Aa', desc: 'Chữ thường trong công thức', keywords: 'van ban chu text', latex: '\\text{#?}' },

  // Tập hợp & Quan hệ
  { cmd: 'mathbb', symbol: 'ℝ', desc: 'Ký hiệu tập số (R, N, Z, Q, C)', keywords: 'tap so thuc', latex: '\\mathbb{#?}' },
  { cmd: 'forall', symbol: '∀', desc: 'Với mọi (for all)', keywords: 'voi moi', latex: '\\forall' },
  { cmd: 'exists', symbol: '∃', desc: 'Tồn tại (exists)', keywords: 'ton tai', latex: '\\exists' },
  { cmd: 'in', symbol: '∈', desc: 'Thuộc tập hợp', keywords: 'thuoc', latex: '\\in' },
  { cmd: 'notin', symbol: '∉', desc: 'Không thuộc tập hợp', keywords: 'khong thuoc', latex: '\\notin' },
  { cmd: 'subset', symbol: '⊂', desc: 'Tập con', keywords: 'tap con', latex: '\\subset' },
  { cmd: 'subseteq', symbol: '⊆', desc: 'Tập con hoặc bằng', keywords: 'tap con bang', latex: '\\subseteq' },
  { cmd: 'cup', symbol: '∪', desc: 'Hợp hai tập hợp (union)', keywords: 'hop', latex: '\\cup' },
  { cmd: 'cap', symbol: '∩', desc: 'Giao hai tập hợp (intersection)', keywords: 'giao', latex: '\\cap' },
  { cmd: 'emptyset', symbol: '∅', desc: 'Tập rỗng', keywords: 'tap rong', latex: '\\emptyset' },

  // Mũi tên & Phép toán
  { cmd: 'rightarrow', symbol: '→', desc: 'Mũi tên phải (tiến tới)', keywords: 'mui ten tien toi', latex: '\\rightarrow' },
  { cmd: 'Rightarrow', symbol: '⇒', desc: 'Suy ra', keywords: 'suy ra', latex: '\\Rightarrow' },
  { cmd: 'Leftrightarrow', symbol: '⇔', desc: 'Tương đương', keywords: 'tuong duong khi va chi khi', latex: '\\Leftrightarrow' },
  { cmd: 'le', symbol: '≤', desc: 'Nhỏ hơn hoặc bằng', keywords: 'nho hon bang', latex: '\\le' },
  { cmd: 'ge', symbol: '≥', desc: 'Lớn hơn hoặc bằng', keywords: 'lon hon bang', latex: '\\ge' },
  { cmd: 'ne', symbol: '≠', desc: 'Khác', keywords: 'khac khong bang', latex: '\\ne' },
  { cmd: 'approx', symbol: '≈', desc: 'Xấp xỉ', keywords: 'xap xi gan bang', latex: '\\approx' },
  { cmd: 'equiv', symbol: '≡', desc: 'Đồng nhất / đồng dư', keywords: 'dong du dong nhat', latex: '\\equiv' },
  { cmd: 'infty', symbol: '∞', desc: 'Vô cực (infinity)', keywords: 'vo cuc vo cung', latex: '\\infty' },
  { cmd: 'pm', symbol: '±', desc: 'Cộng trừ', keywords: 'cong tru', latex: '\\pm' },
  { cmd: 'times', symbol: '×', desc: 'Dấu nhân (×)', keywords: 'nhan tich co huong', latex: '\\times' },
  { cmd: 'cdot', symbol: '·', desc: 'Dấu chấm nhân (·)', keywords: 'nhan vo huong cham', latex: '\\cdot' },

  // Hình học & Góc
  { cmd: 'angle', symbol: '∠', desc: 'Ký hiệu góc', keywords: 'goc hinh hoc', latex: '\\angle' },
  { cmd: 'perp', symbol: '⊥', desc: 'Vuông góc', keywords: 'vuong goc', latex: '\\perp' },
  { cmd: 'parallel', symbol: '∥', desc: 'Song song', keywords: 'song song', latex: '\\parallel' },
  { cmd: 'triangle', symbol: '△', desc: 'Tam giác', keywords: 'tam giac', latex: '\\triangle' },
  { cmd: 'degree', symbol: '°', desc: 'Độ (góc / nhiệt độ)', keywords: 'do goc', latex: '^\\circ' },

  // Hy Lạp
  { cmd: 'alpha', symbol: 'α', desc: 'Alpha', keywords: 'hy lap greek', latex: '\\alpha' },
  { cmd: 'beta', symbol: 'β', desc: 'Beta', keywords: 'hy lap greek', latex: '\\beta' },
  { cmd: 'gamma', symbol: 'γ', desc: 'Gamma', keywords: 'hy lap greek', latex: '\\gamma' },
  { cmd: 'delta', symbol: 'δ', desc: 'Delta thường', keywords: 'hy lap greek', latex: '\\delta' },
  { cmd: 'Delta', symbol: 'Δ', desc: 'Delta hoa (biệt thức / biến thiên)', keywords: 'biet thuc bien thien hy lap', latex: '\\Delta' },
  { cmd: 'epsilon', symbol: 'ε', desc: 'Epsilon', keywords: 'hy lap greek', latex: '\\varepsilon' },
  { cmd: 'theta', symbol: 'θ', desc: 'Theta (góc)', keywords: 'goc hy lap greek', latex: '\\theta' },
  { cmd: 'lambda', symbol: 'λ', desc: 'Lambda (trị riêng / bước sóng)', keywords: 'tri rieng hy lap greek', latex: '\\lambda' },
  { cmd: 'mu', symbol: 'μ', desc: 'Mu', keywords: 'hy lap greek', latex: '\\mu' },
  { cmd: 'pi', symbol: 'π', desc: 'Pi', keywords: 'hy lap greek', latex: '\\pi' },
  { cmd: 'sigma', symbol: 'σ', desc: 'Sigma thường (độ lệch chuẩn)', keywords: 'do lech chuan hy lap', latex: '\\sigma' },
  { cmd: 'phi', symbol: 'φ', desc: 'Phi', keywords: 'hy lap greek', latex: '\\varphi' },
  { cmd: 'omega', symbol: 'ω', desc: 'Omega thường', keywords: 'hy lap greek', latex: '\\omega' },
  { cmd: 'Omega', symbol: 'Ω', desc: 'Omega hoa', keywords: 'hy lap greek', latex: '\\Omega' },

  { cmd: 'zeta', desc: 'Zeta', keywords: 'hy lap greek', latex: '\\zeta' },
  { cmd: 'eta', desc: 'Eta', keywords: 'hy lap greek', latex: '\\eta' },
  { cmd: 'iota', desc: 'Iota', keywords: 'hy lap greek', latex: '\\iota' },
  { cmd: 'kappa', desc: 'Kappa', keywords: 'hy lap greek', latex: '\\kappa' },
  { cmd: 'nu', desc: 'Nu', keywords: 'hy lap greek', latex: '\\nu' },
  { cmd: 'xi', desc: 'Xi', keywords: 'hy lap greek', latex: '\\xi' },
  { cmd: 'rho', desc: 'Rho', keywords: 'hy lap greek', latex: '\\rho' },
  { cmd: 'tau', desc: 'Tau', keywords: 'hy lap greek', latex: '\\tau' },
  { cmd: 'chi', desc: 'Chi', keywords: 'hy lap greek', latex: '\\chi' },
  { cmd: 'psi', desc: 'Psi', keywords: 'hy lap greek', latex: '\\psi' },
  { cmd: 'Gamma', desc: 'Gamma hoa', keywords: 'hy lap greek', latex: '\\Gamma' },
  { cmd: 'Theta', desc: 'Theta hoa', keywords: 'hy lap greek', latex: '\\Theta' },
  { cmd: 'Lambda', desc: 'Lambda hoa', keywords: 'hy lap greek', latex: '\\Lambda' },
  { cmd: 'Xi', desc: 'Xi hoa', keywords: 'hy lap greek', latex: '\\Xi' },
  { cmd: 'Pi', desc: 'Pi hoa', keywords: 'hy lap greek', latex: '\\Pi' },
  { cmd: 'Sigma', desc: 'Sigma hoa', keywords: 'hy lap greek', latex: '\\Sigma' },
  { cmd: 'Phi', desc: 'Phi hoa', keywords: 'hy lap greek', latex: '\\Phi' },
  { cmd: 'Psi', desc: 'Psi hoa', keywords: 'hy lap greek', latex: '\\Psi' },

  // Lệnh LaTeX thông dụng, để gõ đúng tên luôn ra đúng lệnh
  { cmd: 'to', desc: 'Mũi tên phải (tiến tới)', keywords: 'mui ten tien toi', latex: '\\to' },
  { cmd: 'leq', desc: 'Nhỏ hơn hoặc bằng', keywords: 'nho hon bang', latex: '\\leq' },
  { cmd: 'geq', desc: 'Lớn hơn hoặc bằng', keywords: 'lon hon bang', latex: '\\geq' },
  { cmd: 'neq', desc: 'Khác', keywords: 'khac', latex: '\\neq' },
  { cmd: 'partial', desc: 'Ký hiệu đạo hàm riêng', keywords: 'dao ham rieng', latex: '\\partial' },
  { cmd: 'nabla', desc: 'Nabla (gradient)', keywords: 'gradient', latex: '\\nabla' },
  { cmd: 'min', desc: 'Giá trị nhỏ nhất', keywords: 'nho nhat', latex: '\\min' },
  { cmd: 'max', desc: 'Giá trị lớn nhất', keywords: 'lon nhat', latex: '\\max' },
  { cmd: 'sin', desc: 'Hàm sin', keywords: 'luong giac', latex: '\\sin' },
  { cmd: 'cos', desc: 'Hàm cos', keywords: 'luong giac', latex: '\\cos' },
  { cmd: 'tan', desc: 'Hàm tan', keywords: 'luong giac', latex: '\\tan' },
  { cmd: 'ln', desc: 'Logarit tự nhiên', keywords: 'logarit', latex: '\\ln' },
  { cmd: 'log', desc: 'Logarit', keywords: 'logarit', latex: '\\log' },
];

/**
 * Rank commands for a query. What the user typed exactly wins, with case respected
 * (\Delta is not \delta), then name prefix, Vietnamese keyword, name substring, description.
 */
export function searchCommands(query, commands = MATH_COMMANDS) {
  const q = query.trim().replace(/^\\+/, '');
  if (!q) return commands.slice(0, 14);
  const lower = q.toLowerCase();

  const score = (item) => {
    const cmd = item.cmd.toLowerCase();
    const keywords = (item.keywords || '').toLowerCase();
    if (item.cmd === q) return 0;
    if (cmd === lower) return 1;
    if (item.cmd.startsWith(q)) return 2;
    if (cmd.startsWith(lower)) return 3;
    if (` ${keywords}`.includes(` ${lower}`)) return 4;
    if (cmd.includes(lower)) return 5;
    if (keywords.includes(lower) || item.desc.toLowerCase().includes(lower)) return 6;
    return -1;
  };

  return commands
    .map((item) => ({ item, rank: score(item) }))
    .filter((entry) => entry.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .map((entry) => entry.item);
}
