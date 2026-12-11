/** Company form/domain helpers mirrored from the supplied RoadLynk frontend contract. */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_RE = /^(\+91[\s-]?)?[6-9][0-9]{9}$/;
export const PINCODE_RE = /^[1-9][0-9]{5}$/;

export const EMPTY_COMPANY_FORM = {
  companyName: "",
  companyCode: "",
  ownerName: "",
  email: "",
  phoneNumber: "",
  mode: "address",
  fullAddress: "",
  city: "",
  state: "",
  pincode: "",
  lat: "",
  lng: "",
};

const TEXT_KEYS = [
  "companyName",
  "companyCode",
  "ownerName",
  "email",
  "phoneNumber",
];
const ADDRESS_KEYS = ["fullAddress", "city", "state", "pincode"];
const REQUIRED = "This field is required";

export const hasAddress = (mode) => mode !== "coordinates";
export const hasCoords = (mode) => mode !== "address";

export function companyLatLng(company) {
  const coordinates = company?.location?.coordinates;
  if (
    !Array.isArray(coordinates) ||
    !Number.isFinite(coordinates[0]) ||
    !Number.isFinite(coordinates[1])
  )
    return null;
  const [lng, lat] = coordinates;
  return { lat, lng };
}

export function formatCompanyAddress(address) {
  if (!address) return "";
  const parts = [address.fullAddress, address.city, address.state]
    .filter(Boolean)
    .join(", ");
  return [parts, address.pincode].filter(Boolean).join(" - ");
}

export function companyToForm(company) {
  const point = companyLatLng(company);
  const address = company?.address;
  return {
    companyName: company?.companyName ?? "",
    companyCode: company?.companyCode ?? "",
    ownerName: company?.ownerName ?? "",
    email: company?.email ?? "",
    phoneNumber: company?.phoneNumber ?? "",
    mode: address && point ? "both" : point ? "coordinates" : "address",
    fullAddress: address?.fullAddress ?? "",
    city: address?.city ?? "",
    state: address?.state ?? "",
    pincode: address?.pincode ?? "",
    lat: point ? String(point.lat) : "",
    lng: point ? String(point.lng) : "",
  };
}

const isNumberIn = (value, min, max) =>
  value.trim() !== "" &&
  Number.isFinite(Number(value)) &&
  Number(value) >= min &&
  Number(value) <= max;

export function validateCompanyForm(values) {
  const errors = {};
  for (const key of TEXT_KEYS) if (!values[key].trim()) errors[key] = REQUIRED;
  if (!errors.email && !EMAIL_RE.test(values.email.trim()))
    errors.email = "Enter a valid email address.";
  if (!errors.phoneNumber && !PHONE_RE.test(values.phoneNumber.trim()))
    errors.phoneNumber =
      "Enter a valid 10-digit Indian mobile number. +91 is optional.";

  if (hasAddress(values.mode)) {
    for (const key of ADDRESS_KEYS)
      if (!values[key].trim()) errors[key] = REQUIRED;
    if (!errors.pincode && !PINCODE_RE.test(values.pincode.trim()))
      errors.pincode =
        "Enter a valid 6-digit PIN code that does not start with 0.";
  }
  if (hasCoords(values.mode)) {
    if (!values.lat.trim()) errors.lat = REQUIRED;
    else if (!isNumberIn(values.lat, -90, 90))
      errors.lat = "Latitude must be between -90 and 90.";
    if (!values.lng.trim()) errors.lng = REQUIRED;
    else if (!isNumberIn(values.lng, -180, 180))
      errors.lng = "Longitude must be between -180 and 180.";
  }
  return errors;
}

const trimmed = (values, keys) =>
  Object.fromEntries(keys.map((key) => [key, values[key].trim()]));
const coordinatesOf = (values) => ({
  lat: Number(values.lat),
  lng: Number(values.lng),
});

export function toCreateBody(values) {
  return {
    ...trimmed(values, TEXT_KEYS),
    ...(hasAddress(values.mode)
      ? { address: trimmed(values, ADDRESS_KEYS) }
      : {}),
    ...(hasCoords(values.mode) ? { coordinates: coordinatesOf(values) } : {}),
  };
}

/** Build a minimal PATCH. The backend merges partial address objects. */
export function toPatch(company, values) {
  const patch = {};
  for (const key of TEXT_KEYS) {
    const next = values[key].trim();
    const before = company?.[key] ?? "";
    if ((key === "email" ? next.toLowerCase() : next) !== before)
      patch[key] = next;
  }

  if (hasAddress(values.mode)) {
    const next = trimmed(values, ADDRESS_KEYS);
    if (!company?.address) patch.address = next;
    else {
      const changed = Object.fromEntries(
        ADDRESS_KEYS.filter(
          (key) => next[key] !== (company.address[key] ?? ""),
        ).map((key) => [key, next[key]]),
      );
      if (Object.keys(changed).length) patch.address = changed;
    }
  } else if (company?.address) patch.address = null;

  const before = companyLatLng(company);
  if (hasCoords(values.mode)) {
    const next = coordinatesOf(values);
    if (!before || before.lat !== next.lat || before.lng !== next.lng)
      patch.coordinates = next;
  } else if (before) patch.coordinates = null;
  return patch;
}

const MISSING_KEY = {
  "address or coordinates": "location",
  "address.fullAddress": "fullAddress",
  "address.city": "city",
  "address.state": "state",
  "address.pincode": "pincode",
  "coordinates.lat": "lat",
  "coordinates.lng": "lng",
};

function invalidKey(message) {
  if (/email/i.test(message)) return "email";
  if (/phone/i.test(message)) return "phoneNumber";
  if (/pincode|PIN/i.test(message)) return "pincode";
  if (/latitude/i.test(message)) return "lat";
  if (/longitude/i.test(message)) return "lng";
  if (/coordinates|address|location/i.test(message)) return "location";
  return null;
}

export function companyApiErrors(error) {
  const fieldErrors = {};
  if (error?.duplicate === "companyCode")
    fieldErrors.companyCode = "A company with this code already exists.";
  for (const missing of error?.missing ?? []) {
    const key =
      MISSING_KEY[missing] ?? (TEXT_KEYS.includes(missing) ? missing : null);
    if (key)
      fieldErrors[key] =
        key === "location" ? "Add an address, coordinates, or both." : REQUIRED;
  }
  const unplaced = [];
  for (const invalid of error?.invalid ?? []) {
    const key = invalidKey(invalid);
    if (key && !fieldErrors[key]) fieldErrors[key] = invalid;
    else if (!key) unplaced.push(invalid);
  }
  const formError = unplaced.length
    ? unplaced.join("; ")
    : Object.keys(fieldErrors).length
      ? ""
      : error?.message || "Unable to save company.";
  return { fieldErrors, formError };
}

export function companyInitials(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "CO"
  );
}

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export { formatPhoneDisplay } from "@/shared/utils/formatPhone.js";
