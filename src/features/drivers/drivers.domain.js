export function normalizeMobile(value = "") {
  const digits = value.replace(/\D/g, "");
  return digits.startsWith("91") && digits.length === 12 ? digits.slice(2) : digits;
}

export function normalizeLicence(value = "") {
  return value.replace(/[\s-]/g, "").toUpperCase();
}

export function validateDriverForm(values) {
  const errors = {};
  if (!values.driverName.trim()) errors.driverName = "Driver name is required.";
  const mobile = normalizeMobile(values.mobileNumber);
  if (!mobile) errors.mobileNumber = "Mobile number is required.";
  else if (!/^[6-9]\d{9}$/.test(mobile)) errors.mobileNumber = "Enter a valid 10-digit Indian mobile number.";
  if (!values.email.trim()) errors.email = "Email is required.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = "Enter a valid email address.";
  const licence = normalizeLicence(values.licenceNumber);
  if (!licence) errors.licenceNumber = "Licence number is required.";
  else if (!/^[A-Z]{2}\d{2}[A-Z0-9]{9,14}$/.test(licence)) errors.licenceNumber = "Enter a valid licence number, for example TN01 20190012345.";
  if (!values.password) errors.password = "Password is required.";
  return errors;
}

export function driverApiErrors(error) {
  const fieldErrors = {};
  const known = ["driverName", "mobileNumber", "email", "licenceNumber", "password"];
  for (const item of [...(error?.missing || []), ...(error?.invalid || [])]) {
    const field = known.find((key) => String(item).toLowerCase().includes(key.toLowerCase()));
    if (field) fieldErrors[field] = String(item);
  }
  if (error?.duplicate === "mobileNumber") fieldErrors.mobileNumber = "This mobile number is already registered for this company.";
  if (error?.duplicate === "licenceNumber") fieldErrors.licenceNumber = "This licence number is already registered for this company.";
  return {
    fieldErrors,
    formError: Object.keys(fieldErrors).length ? "" : error?.message || "Unable to register driver.",
  };
}
