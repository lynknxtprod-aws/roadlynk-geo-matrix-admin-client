export const DEALER_PAGE_SIZE = 20;
export const DEALER_CODE_RE = /^[A-Z0-9-]{2,20}$/;
export const PINCODE_RE = /^[1-9][0-9]{5}$/;
export const PHONE_RE = /^[6-9]\d{9}$/;

function normalizePhone(value = "") {
  let digits = String(value).replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

export const EMPTY_DEALER_FORM = {
  dealerName: "",
  dealerCode: "",
  contactPerson: "",
  phone: "",
  mode: "both",
  fullAddress: "",
  city: "",
  district: "",
  state: "",
  pincode: "",
  lat: "",
  lng: "",
};

const ADDRESS_KEYS = ["fullAddress", "city", "district", "state", "pincode"];
const REQUIRED = "This field is required.";
export const hasAddress = (mode) => mode === "address" || mode === "both";
export const hasCoordinates = (mode) => mode === "coordinates" || mode === "both";

export function dealerCoordinates(dealer) {
  const coords = dealer?.location?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const [lng, lat] = coords.map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

export function dealerToForm(dealer) {
  const point = dealerCoordinates(dealer);
  const address = dealer?.address;
  return {
    dealerName: dealer?.dealerName ?? "",
    dealerCode: dealer?.dealerCode ?? "",
    contactPerson: dealer?.contactPerson ?? "",
    phone: dealer?.phone ?? "",
    mode: "both",
    fullAddress: address?.fullAddress ?? "",
    city: address?.city ?? "",
    district: address?.district ?? "",
    state: address?.state ?? "",
    pincode: address?.pincode ?? "",
    lat: point ? String(point.lat) : "",
    lng: point ? String(point.lng) : "",
  };
}

export function validateDealerForm(values) {
  const errors = {};
  if (!values.dealerName.trim()) errors.dealerName = REQUIRED;
  const code = values.dealerCode.trim().toUpperCase();
  if (!code) errors.dealerCode = REQUIRED;
  else if (!DEALER_CODE_RE.test(code)) errors.dealerCode = "Use 2–20 uppercase letters, numbers or hyphens.";

  if (values.phone.trim() && !PHONE_RE.test(normalizePhone(values.phone))) {
    errors.phone = "Enter a valid 10-digit Indian mobile number.";
  }

  const addressEnabled = hasAddress(values.mode);
  const coordinatesEnabled = hasCoordinates(values.mode);
  if (!addressEnabled && !coordinatesEnabled) errors.location = "Provide an address or coordinates.";

  if (addressEnabled) {
    if (!values.fullAddress.trim()) errors.fullAddress = REQUIRED;
    if (!values.pincode.trim()) errors.pincode = REQUIRED;
    else if (!PINCODE_RE.test(values.pincode.trim())) errors.pincode = "Enter a valid 6-digit Indian PIN code.";
  }

  if (coordinatesEnabled) {
    if (!values.lat.trim()) errors.lat = REQUIRED;
    else if (!Number.isFinite(Number(values.lat)) || Number(values.lat) < -90 || Number(values.lat) > 90) errors.lat = "Latitude must be between -90 and 90.";
    if (!values.lng.trim()) errors.lng = REQUIRED;
    else if (!Number.isFinite(Number(values.lng)) || Number(values.lng) < -180 || Number(values.lng) > 180) errors.lng = "Longitude must be between -180 and 180.";
  }
  return errors;
}

const addressBody = (values) => Object.fromEntries(ADDRESS_KEYS.map((key) => [key, values[key].trim()]));
const coordinatesBody = (values) => ({ lat: Number(values.lat), lng: Number(values.lng) });

export function toCreateDealerBody(values) {
  const body = {
    dealerName: values.dealerName.trim(),
    dealerCode: values.dealerCode.trim().toUpperCase(),
  };
  if (values.contactPerson.trim()) body.contactPerson = values.contactPerson.trim();
  if (values.phone.trim()) body.phone = normalizePhone(values.phone);
  if (hasAddress(values.mode)) body.address = addressBody(values);
  if (hasCoordinates(values.mode)) body.coordinates = coordinatesBody(values);
  return body;
}

export function toUpdateDealerBody(dealer, values) {
  const patch = {};
  const compare = (key, next, previous) => { if (next !== (previous ?? "")) patch[key] = next || null; };
  compare("dealerName", values.dealerName.trim(), dealer?.dealerName);
  compare("dealerCode", values.dealerCode.trim().toUpperCase(), dealer?.dealerCode);
  compare("contactPerson", values.contactPerson.trim(), dealer?.contactPerson);
  const nextPhone = normalizePhone(values.phone);
  const previousPhone = normalizePhone(dealer?.phone ?? "");
  if (nextPhone !== previousPhone) patch.phone = nextPhone || null;

  if (hasAddress(values.mode)) {
    const next = addressBody(values);
    const previous = dealer?.address;
    if (!previous) patch.address = next;
    else {
      const changed = Object.fromEntries(ADDRESS_KEYS.filter((key) => next[key] !== (previous[key] ?? "")).map((key) => [key, next[key]]));
      if (Object.keys(changed).length) patch.address = changed;
    }
  } else if (dealer?.address) patch.address = null;

  const previousPoint = dealerCoordinates(dealer);
  if (hasCoordinates(values.mode)) {
    const next = coordinatesBody(values);
    if (!previousPoint || previousPoint.lat !== next.lat || previousPoint.lng !== next.lng) patch.coordinates = next;
  } else if (previousPoint) patch.coordinates = null;
  return patch;
}

export function dealerApiErrors(error) {
  const fieldErrors = {};
  if (error?.duplicate === "dealerCode") fieldErrors.dealerCode = "This dealer code is already registered under this client.";
  const map = {
    dealerName: "dealerName", dealerCode: "dealerCode", contactPerson: "contactPerson", phone: "phone",
    "address or coordinates": "location", "address.fullAddress": "fullAddress", "address.pincode": "pincode",
    "coordinates.lat": "lat", "coordinates.lng": "lng",
  };
  for (const missing of error?.missing ?? []) {
    const key = map[missing];
    if (key && !fieldErrors[key]) fieldErrors[key] = key === "location" ? "Provide an address or coordinates." : REQUIRED;
  }
  const invalids = error?.invalid ?? [];
  for (const message of invalids) {
    const key = /dealername/i.test(message) ? "dealerName" : /dealercode/i.test(message) ? "dealerCode" : /contactperson/i.test(message) ? "contactPerson" : /phone|mobile/i.test(message) ? "phone" : /pincode/i.test(message) ? "pincode" : /latitude|\blat\b/i.test(message) ? "lat" : /longitude|\blng\b/i.test(message) ? "lng" : /address|coordinates|location/i.test(message) ? "location" : null;
    if (key && !fieldErrors[key]) fieldErrors[key] = message;
  }
  const formError = Object.keys(fieldErrors).length ? "" : error?.message || "Unable to save dealer.";
  return { fieldErrors, formError };
}

export function dealerInitials(name = "") {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "DE";
}

export function formatDealerAddress(address) {
  if (!address) return "";
  const parts = [address.fullAddress, address.city, address.district, address.state].filter(Boolean).join(", ");
  return [parts, address.pincode].filter(Boolean).join(" - ");
}
