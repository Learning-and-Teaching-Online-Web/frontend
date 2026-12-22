# FIX REPORT – NovaLearn Frontend (`frontend-main`)

- **Ngày cập nhật:** 22/12/2026
- **Nhánh sửa lỗi:** `fix/google-signup-token`
- **Kết quả kiểm thử:**
  - `npx tsc -b`: **0 lỗi**
  - `npx vitest run`: **41/41 test files PASS (238/238 tests PASS)**

---

## Tổng hợp các lỗi đã sửa

### BUG-001 — Đồng bộ xác thực `signupToken` cho luồng hoàn tất đăng ký Google OAuth
- **Vấn đề:** Sau khi Backend vá lỗ hổng tự tạo tài khoản `admin` qua `POST /api/auth/google/complete` (yêu cầu vé tạm `signupToken` có chữ ký từ callback Google OAuth), Frontend cần đọc và gửi kèm `signupToken` khi người dùng mới chọn vai trò (`student` / `tutor`) để hoàn tất đăng ký.
- **Các file đã sửa:**
  - `src/pages/AuthPage.tsx`:
    - Bổ sung trường `signupToken` vào state `googleSignupData`.
    - Đọc `searchParams.get('signupToken')` từ URL callback Google OAuth và lưu vào state.
    - Truyền kèm `signupToken` khi gọi `authApi.completeGoogleSignup(...)`.
  - `src/services/authApi.ts`:
    - Cập nhật kiểu dữ liệu tham số của `completeGoogleSignup` để nhận và gửi `signupToken` lên Backend.
- **Kiểm thử xác nhận:**
  - Biên dịch TypeScript (`npx tsc -b`) đạt 0 lỗi.
  - Toàn bộ bộ test Frontend (`npx vitest run`) đạt **41/41 file PASS (238/238 tests PASS)**.

---

## Ghi chú đồng bộ với Backend
- Các lỗi bảo mật, giao dịch đồng thời Escrow/Hoàn tiền, chặn trùng hồ sơ gia sư, chặn trùng lịch và ẩn thông tin liên hệ lớp Offline (`BUG-001` → `BUG-011`) được xử lý ở phía `backend-main` (xem chi tiết tại `backend-main/FIX_REPORT.md`).
- Riêng `BUG-007` (khóa endpoint `/quizzes/simulate` trả `403` ở Backend): hàm `quizApi.simulateAttempt` trong `src/services/quizApi.ts` hiện không được gọi ở bất kỳ giao diện nào nên không ảnh hưởng luồng người dùng.
