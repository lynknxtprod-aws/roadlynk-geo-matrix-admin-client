/** Display a 10-digit mobile number as "87966 54321" (+91 dropped); anything else is shown as-is. */
export function formatPhoneDisplay(raw = "") {
  const digits = String(raw).replace(/\D/g, "");
  const local = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  return local.length === 10 ? `${local.slice(0, 5)} ${local.slice(5)}` : raw;
}
