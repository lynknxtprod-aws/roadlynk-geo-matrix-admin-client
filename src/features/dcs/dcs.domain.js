export const DC_STATUS_LABELS = { active: "Active", voiding: "Voiding", voided: "Voided" };

export function dcApiErrorMessage(error) {
  const message = error?.message || "The delivery challan request could not be completed.";
  if (/no distance is configured|add it in the distance configurator/i.test(message)) return "No factory-to-dealer distance is configured. Add this route in the Distance Configurator before creating the DC.";
  return message;
}

export function dcNumberLabel(dc) { return dc?.dcNumber || "DC number pending"; }
export function snapshotId(value) { return String(value?._id || value || ""); }

export function tonnageToBags(tonnage) {
  const value = Number(tonnage);
  if (!tonnage || !Number.isFinite(value) || value <= 0) return "";
  return String(Math.max(1, Math.round(value * 20)));
}
