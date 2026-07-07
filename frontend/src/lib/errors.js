// Map contract error codes (see contracts/username-registry/src/lib.rs `Error`)
// and common Stellar failures into friendly Vietnamese messages.

const CONTRACT_CODE = {
  1: "Tên này đã có người khác đăng ký.",
  2: "Tên không hợp lệ (3–20 ký tự, chỉ gồm a–z, 0–9, _).",
  3: "Tên chưa được đăng ký.",
  4: "Bạn không phải chủ sở hữu của tên này.",
  5: "Số điện thoại này đã được đăng ký.",
  6: "Bạn vừa đổi tên gần đây — vui lòng thử lại sau ít phút.",
};

export function friendly(err) {
  const raw = (err && err.message) || String(err || "Đã có lỗi xảy ra");

  const m = raw.match(/Error\(Contract,\s*#(\d+)\)/);
  if (m) {
    const code = Number(m[1]);
    if (CONTRACT_CODE[code]) return CONTRACT_CODE[code];
  }
  if (/#1\b/.test(raw) && /Contract/.test(raw)) return CONTRACT_CODE[1];

  if (/User (declined|rejected)|denied|cancel/i.test(raw)) return "Bạn đã hủy ký giao dịch.";
  if (/insufficient|underfunded|INSUFFICIENT/i.test(raw))
    return "Số dư không đủ để thực hiện giao dịch.";
  if (/op_no_destination|account not found|not found/i.test(raw))
    return "Tài khoản nhận chưa được kích hoạt trên Testnet.";
  if (/CONTRACT_ID/i.test(raw)) return raw;

  return raw;
}
