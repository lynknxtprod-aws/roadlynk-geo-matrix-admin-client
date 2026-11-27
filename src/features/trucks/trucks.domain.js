export const TRUCK_PROVIDERS = [
  { value: "eicher", label: "Eicher" },
  { value: "ashok-leyland", label: "Ashok Leyland" },
  { value: "tata", label: "Tata" },
  { value: "mahindra", label: "Mahindra" },
];

export function normalizeTruckNumber(value = "") {
  return value.replace(/[\s-]/g, "").toUpperCase();
}

export function validateTruckForm(values) {
  const errors = {};
  if (!values.truckProvider) errors.truckProvider = "Select a truck provider.";
  if (!values.truckNumber.trim()) {
    errors.truckNumber = "Truck number is required.";
  } else if (!/^[A-Z0-9]{6,11}$/.test(normalizeTruckNumber(values.truckNumber))) {
    errors.truckNumber = "Enter 6–11 letters or numbers, for example TN01AB1234.";
  }
  return errors;
}

export function truckApiErrors(error) {
  const fieldErrors = {};
  const known = ["truckProvider", "truckId", "truckNumber"];
  for (const item of [...(error?.missing || []), ...(error?.invalid || [])]) {
    const field = known.find((key) => String(item).toLowerCase().includes(key.toLowerCase()));
    if (field) fieldErrors[field] = String(item);
  }
  if (error?.duplicate === "truckNumber") {
    fieldErrors.truckNumber = "This truck number is already registered.";
  } else if (error?.duplicate === "truckId") {
    fieldErrors.truckNumber = "This truck number is already registered for this company.";
  }
  return {
    fieldErrors,
    formError: Object.keys(fieldErrors).length ? "" : error?.message || "Unable to register truck.",
  };
}

export function truckProviderLabel(value) {
  return TRUCK_PROVIDERS.find((item) => item.value === value)?.label || value || "—";
}
