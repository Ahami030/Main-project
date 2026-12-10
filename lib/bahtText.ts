// Amount in Thai words, like Excel's BAHTTEXT: 1250.5 → "หนึ่งพันสองร้อยห้าสิบบาทห้าสิบสตางค์"
const DIGIT = ["ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
const UNIT  = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];

// up to 6 digits; `higher` = there are non-zero digits to the left (so a trailing 1 reads "เอ็ด")
function readGroup(s: string, higher: boolean): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const d = +s[i];
    const p = s.length - 1 - i;
    if (d === 0) continue;
    if (p === 1 && d === 1) out += "สิบ";
    else if (p === 1 && d === 2) out += "ยี่สิบ";
    else if (p === 0 && d === 1 && (higher || out)) out += "เอ็ด";
    else out += DIGIT[d] + UNIT[p];
  }
  return out;
}

function readInt(n: number): string {
  const s = String(n);
  if (s.length <= 6) return readGroup(s, false);
  const head = s.slice(0, -6);
  return readInt(+head) + "ล้าน" + readGroup(s.slice(-6), true);
}

export function bahtText(amount: number): string {
  const cents  = Math.round(Math.abs(amount) * 100);
  const baht   = Math.floor(cents / 100);
  const satang = cents % 100;
  if (cents === 0) return "ศูนย์บาทถ้วน";
  return (
    (baht ? readInt(baht) + "บาท" : "") +
    (satang ? readGroup(String(satang), false) + "สตางค์" : "ถ้วน")
  );
}
