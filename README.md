# MathPad — Trình Soạn Thảo Toán Học Nhanh 

**MathPad** là ứng dụng web soạn thảo văn bản kết hợp công thức toán học theo cơ chế **WYSIWYG** (*thấy gì nhận nấy*), được xây dựng hoàn toàn bằng **HTML, CSS và JavaScript thuần** (ES Modules, **không cần bước build**), lấy cảm hứng từ tốc độ và sự tiện dụng của [Mathcha](https://www.mathcha.io/editor).

---

## Tính năng nổi bật

- **Soạn thảo liên tục Văn bản & Toán học:** Gõ văn bản tự nhiên, bấm `$` (hoặc `Ctrl + M`) để chèn công thức nội dòng và `$$` (hoặc `Ctrl + Shift + M`) cho công thức khối căn giữa; dùng mũi tên `←` / `→` hoặc `Esc` để di chuyển mượt mà giữa chữ và công thức.
- **Gõ công thức siêu tốc:**
  - **Phím tắt nội dòng (Inline Shortcuts):** Gõ trực tiếp `a/b`, `x^2`, `x_i`, `sqrt`, `->`, `=>`, `<=>`, `<=`, `>=`, `!=`, `~=`, `inf`, `sum`, `int`, `lim`, `RR`, `alpha`, `pi`... tự chuyển thành ký hiệu toán học ngay lập tức.
  - **Hộp gợi ý lệnh `\` (Suggestion Box):** Nhấn `\` trong công thức (hoặc `Ctrl + Space`) để tìm kiếm lệnh bằng cả tiếng Anh lẫn tiếng Việt không dấu (ví dụ: `\he` / `\cases`, `\align`, `\mat2`, `\dint`, `\dsum`, `\liminf`...), có sẵn công thức minh họa.
  - **Thanh toán học nhanh:** Các nút bấm render trực tiếp bằng công thức toán thật (4 nhóm: *Cơ bản*, *Giải tích*, *Cấu trúc*, *Hy Lạp & Quan hệ*), kèm tooltip hiển thị câu lệnh LaTeX dạng nhãn code khi rê chuột.
  - **Smart Paste:** Dán trực tiếp đoạn văn bản có chứa `$...$`, `$$...$$`, `\(...\)` hoặc `\[...\]` sẽ tự động chuyển thành công thức WYSIWYG.
- **Soạn code LaTeX trực tiếp `<>` (2 chiều):** Bấm nút `<>` trên thanh ngữ cảnh công thức (hoặc `Ctrl + E`) để bật/tắt ô chỉnh sửa mã LaTeX đồng bộ trực tiếp theo thời gian thực với công thức WYSIWYG phía trên.
- **Cấu trúc nhiều dòng & nhiều cột (> 2 hàng/cột):**
  - Bộ chọn **`⊞ Lưới m×n`** trong tab *Cấu trúc* hỗ trợ tạo nhanh Ma trận (`[ ]`, `( )`), Định thức (`| |`), Hệ phương trình (`{`), Căn lề (`aligned`) và Bảng (`array`) với kích thước tùy ý đến `12 × 12`.
  - Thanh ngữ cảnh tự động hiện 4 nút **`+Hàng`**, **`−Hàng`**, **`+Cột`**, **`−Cột`** khi con trỏ đứng bên trong cấu trúc nhiều dòng/cột.
- **Định dạng phong phú cho cả Văn bản & Công thức:**
  - Hỗ trợ **Đậm (`Ctrl + B`)**, **Nghiêng (`Ctrl + I`)**, **Màu chữ (`A`)** và **Màu nền / Highlight** dùng chung cho cả văn bản lẫn phần biểu thức được bôi đen bên trong công thức.
  - Nút màu tô ngay bằng màu đang chọn; mũi tên `▾` bên cạnh mở bảng màu. Bật **Dùng tên màu** trong bảng để LaTeX ghi `\textcolor{red}{x}` thay cho mã `#dc2626`.
  - **Sao chép định dạng**: đặt con trỏ ở chỗ có định dạng, bấm nút cọ lăn rồi bôi chọn (hoặc bấm vào) từ hay công thức cần áp dụng. Bấm đúp nút để dùng nhiều lần, `Esc` để thôi.
  - Trạng thái các nút thanh công cụ tự động đồng bộ theo vị trí con trỏ.
  - Hỗ trợ nút bật/tắt **Thanh ngữ cảnh** nổi của công thức và **Thanh toán học** nhanh để tối giản không gian làm việc.
- **Hỗ trợ thị lực & Trải nghiệm gõ:**
  - Chế độ **Sáng / Tối (Light & Dark Mode)**.
  - **Thu phóng tài liệu (`75% – 200%`)** sắc nét theo vector (`Ctrl + +`, `Ctrl + -`, `Ctrl + 0`) và tự ghi nhớ.
  - Vùng chọn và con trỏ **tương phản cao**, dễ quan sát cả trong văn bản lẫn công thức.
  - Bộ lịch sử **Undo / Redo (`Ctrl + Z`, `Ctrl + Y`, `Ctrl + Shift + Z`)** hoạt động ổn định trên Chrome cho cả văn bản và công thức.
- **Quản lý nhiều tài liệu & Xuất đa định dạng:**
  - Tự động lưu vào `localStorage`, sidebar thu gọn để tạo mới, tìm kiếm, nhân bản, xóa tài liệu.
  - Xuất **LaTeX (`.tex`)** chuẩn biên dịch (tự kèm `amsmath, amssymb, amsthm, bm, xcolor`), **Markdown + LaTeX (`.md`)**, **In / Xuất PDF** tối ưu khổ A4, sao lưu/khôi phục **`.json`**, và xuất riêng từng công thức ra ảnh **SVG / PNG** độ phân giải cao (hoặc copy ảnh PNG trực tiếp vào Clipboard).

---

## Cách chạy ứng dụng

Vì ứng dụng sử dụng ES Modules (`<script type="module">`) và nạp MathLive qua CDN, bạn cần mở thông qua một máy chủ HTTP tĩnh (cần kết nối mạng lần đầu để tải thư viện và font toán học):

### Cách 1: Chạy bằng Python
Từ thư mục gốc dự án (`app-math-editor`):
```bash
python -m http.server 8765
```
Sau đó mở trình duyệt tại: **http://localhost:8765**

*(Nếu dùng môi trường Conda `ml_env`: `conda run -n ml_env --no-capture-output python -m http.server 8765`)*

### Cách 2: Dùng VS Code Live Server
Mở thư mục dự án bằng VS Code, nhấn chuột phải vào `index.html` → **Open with Live Server**.

---

## Phím tắt nhanh

| Thao tác | Phím tắt |
| :--- | :--- |
| Chèn công thức nội dòng (Inline Math) | `$` hoặc `Ctrl + M` |
| Chèn công thức khối căn giữa (Block Math) | `$$` hoặc `Ctrl + Shift + M` |
| Gõ dấu `$` thường trong văn bản | `\$` |
| Mở hộp gợi ý lệnh `\` | `\` (trong công thức) hoặc `Ctrl + Space` |
| Bật / tắt bảng soạn code LaTeX `<>` | `Ctrl + E` (trong công thức) |
| Xóa màu của công thức (hoặc mọi công thức trong đoạn bôi chọn) | `Ctrl + \` |
| Copy mã LaTeX của công thức đang chọn | `Ctrl + Shift + C` |
| Thoát khỏi công thức ra văn bản | `←` / `→` / `Esc` / `Shift + Enter` |
| Đậm / Nghiêng (cả văn bản & công thức) | `Ctrl + B` / `Ctrl + I` |
| Tô màu chữ / Màu nền đang chọn (văn bản & công thức) | `Alt + C` / `Alt + H` |
| Gạch chân (văn bản) | `Ctrl + U` |
| Hoàn tác / Làm lại | `Ctrl + Z` / `Ctrl + Y` (hoặc `Ctrl + Shift + Z`) |
| Phóng to / Thu nhỏ / Về 100% | `Ctrl + +` / `Ctrl + -` / `Ctrl + 0` |
| Lưu ngay (bình thường tự lưu) | `Ctrl + S` |
| In / Xuất PDF khổ A4 | `Ctrl + P` |
| Mở bảng tra cứu phím tắt | `F1` hoặc nút `?` |
| Markdown nhanh đầu dòng (văn bản) | `# `, `## `, `### `, `- `, `* `, `1. ` |

Menu chuột phải và phím tắt riêng của trình duyệt (`Ctrl + F`, `Ctrl + D`, `Alt + ←`…) bị chặn để không ngắt việc soạn thảo. Danh sách nằm trong `js/browser-guard.js`. Vẫn dùng được: tải lại (`F5`, `Ctrl + R`), `F11`, `F12`, `Ctrl + P`.

---

## Cấu trúc thư mục

```text
app-math-editor/
├── embed.html          # Trình soạn một công thức để ứng dụng khác nhúng
├── index.html          # Khung giao diện chính, thanh công cụ, sidebar và các modal
├── README.md           # Tài liệu hướng dẫn sử dụng
├── styles/
│   ├── main.css        # Hệ thống biến màu Light/Dark, layout, bảng màu, tooltip, lưới ma trận
│   ├── editor.css      # Trang giấy A4, vùng chọn tương phản cao, style cho <math-field>
│   └── print.css       # Tối ưu @media print cho xuất PDF khổ A4
└── js/
    ├── app.js          # Khởi chạy ứng dụng, quản lý theme, zoom, sidebar và modal
    ├── editor.js       # Lõi soạn thảo liên tục Text + Math, Smart Paste và lịch sử Undo/Redo
    ├── math-engine.js  # Cấu hình MathLive, phím tắt nội dòng, định dạng & thao tác ma trận
    ├── suggestion.js   # Hộp gợi ý lệnh `\` hỗ trợ tìm kiếm tiếng Việt/Anh
    ├── commands.js     # Bảng lệnh của hộp gợi ý và cách xếp hạng kết quả tìm
    ├── latex-normalize.js # Đổi LaTeX riêng của MathLive sang LaTeX chuẩn (KaTeX, MathJax, pdfLaTeX) khi copy/xuất
    ├── rich-clipboard.js  # Copy/cắt/dán đoạn văn có công thức
    ├── sanitize.js     # Lọc HTML của tài liệu trước khi nạp (file .json có thể đến từ người khác)
    ├── embed.js, embed-protocol.js # Trang nhúng và giao thức postMessage
    ├── mathpad-client.js  # Thư viện gọi trang nhúng, chép sang ứng dụng khác
    ├── browser-guard.js # Chặn menu và phím tắt của trình duyệt
    ├── colors.js       # Bảng màu, tên màu dùng chung cho soạn thảo và xuất file
    ├── format-painter.js # Sao chép định dạng
    ├── toolbar.js      # Thanh định dạng, đồng bộ trạng thái nút, bảng màu, lưới m×n, panel `<>`
    ├── storage.js      # Lưu trữ đa tài liệu trên localStorage và sao lưu/nhập JSON
    └── exporter.js     # Xuất LaTeX (.tex), Markdown (.md) và ảnh công thức SVG/PNG
```

---

## Nhúng vào ứng dụng khác

`embed.html` là trình soạn **một công thức**, chạy trong `<iframe>` của ứng dụng khác (ví dụ DrawMotion ở `app-animation`). Chép `js/mathpad-client.js` (một file, không phụ thuộc) sang ứng dụng đó rồi gọi:

```js
import { openMathPad } from './mathpad-client.js';

const result = await openMathPad({
  url: 'http://localhost:8765/embed.html',
  latex: '$x^2$',     // công thức cần sửa, có hoặc không có dấu $; bỏ trống để soạn mới
  mode: 'inline',     // 'inline' | 'block', dùng khi latex không kèm dấu
  theme: 'light',     // 'light' | 'dark'
});
// { latex: 'x^2', mode: 'inline', text: '$x^2$' }, hoặc null nếu người dùng hủy
```

- `Ctrl + Enter` để chèn, `Esc` để hủy. LaTeX trả về là LaTeX chuẩn, KaTeX đọc được.
- MathPad phải đang chạy ở địa chỉ trong `url`; nếu không, lời gọi báo lỗi sau 15 giây (đổi bằng `timeout`).
- Chỉ ứng dụng chạy trên máy này (`localhost`, `127.0.0.1`) được nhúng. Thêm địa chỉ khác vào `ALLOWED_ORIGINS` trong `js/embed-protocol.js`.

---

## Kiểm thử

Phần logic không cần trình duyệt (xếp hạng lệnh, chuẩn hóa LaTeX, lưu trữ, giao thức nhúng) chạy bằng Node 22+:

```bash
node --test "tests/*.test.js"
```

---

## Công nghệ sử dụng

- **HTML5 / CSS3 / Vanilla JavaScript (ES Modules)** — Không framework, không bundler.
- **[MathLive](https://cortexjs.io/mathlive/)** (khóa ở `0.111.4`, qua `jsdelivr` CDN; khi nâng cấp hãy đổi ở `index.html`, `embed.html` và `js/math-engine.js`) — Lõi nhập & hiển thị công thức toán WYSIWYG.
- **[MathJax v3 `tex-svg`](https://www.mathjax.org/)** (nạp lười theo nhu cầu qua `jsdelivr` CDN) — Xuất công thức sang vector SVG và ảnh PNG độ phân giải cao.
