export const CLIENT_PAGE_SIZE = 20;

export const CLIENT_CODE_RE = /^[A-Z0-9-]{2,12}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_RE = /^(\+91[\s-]?)?[6-9][0-9]{9}$/;
export const PINCODE_RE = /^[1-9][0-9]{5}$/;

export const EMPTY_CLIENT_FORM = {
  clientName: "",
  clientCode: "",
  contactPerson: "",
  phone: "",
  email: "",
  zoneKm: "",
  locationMode: "address",
  fullAddress: "",
  city: "",
  district: "",
  state: "",
  pincode: "",
  lat: "",
  lng: "",
};

export const hasAddress = (mode) => mode === "address" || mode === "both";

export const hasCoordinates = (mode) =>
  mode === "coordinates" || mode === "both";

const REQUIRED = "This field is required.";

function isValidNumber(value, min, max) {
  return (
    String(value).trim() !== "" &&
    Number.isFinite(Number(value)) &&
    Number(value) >= min &&
    Number(value) <= max
  );
}

export function validateClientForm(values) {
  const errors = {};

  if (!values.clientName.trim()) {
    errors.clientName = REQUIRED;
  }

  const clientCode = values.clientCode.trim().toUpperCase();

  if (!clientCode) {
    errors.clientCode = REQUIRED;
  } else if (!CLIENT_CODE_RE.test(clientCode)) {
    errors.clientCode = "Use 2–12 letters, numbers or hyphens.";
  }

  if (!values.zoneKm.trim()) {
    errors.zoneKm = REQUIRED;
  } else if (!isValidNumber(values.zoneKm, 0.1, 50)) {
    errors.zoneKm = "Zone radius must be between 0.1 and 50 km.";
  }

  if (values.phone.trim() && !PHONE_RE.test(values.phone.trim())) {
    errors.phone =
      "Enter a valid 10-digit Indian mobile number. +91 is optional.";
  }

  if (values.email.trim() && !EMAIL_RE.test(values.email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  if (hasAddress(values.locationMode)) {
    if (!values.fullAddress.trim()) {
      errors.fullAddress = REQUIRED;
    }

    if (!values.pincode.trim()) {
      errors.pincode = REQUIRED;
    } else if (!PINCODE_RE.test(values.pincode.trim())) {
      errors.pincode = "Enter a valid 6-digit Indian PIN code.";
    }
  }

  if (hasCoordinates(values.locationMode)) {
    if (!values.lat.trim()) {
      errors.lat = REQUIRED;
    } else if (!isValidNumber(values.lat, -90, 90)) {
      errors.lat = "Latitude must be between -90 and 90.";
    }

    if (!values.lng.trim()) {
      errors.lng = REQUIRED;
    } else if (!isValidNumber(values.lng, -180, 180)) {
      errors.lng = "Longitude must be between -180 and 180.";
    }
  }

  return errors;
}

export function toCreateClientBody(values) {
  const body = {
    clientName: values.clientName.trim(),
    clientCode: values.clientCode.trim().toUpperCase(),
    zoneKm: Number(values.zoneKm),
  };

  if (values.contactPerson.trim()) {
    body.contactPerson = values.contactPerson.trim();
  }

  if (values.phone.trim()) {
    body.phone = values.phone.trim();
  }

  if (values.email.trim()) {
    body.email = values.email.trim().toLowerCase();
  }

  const headOffice = {};

  if (hasAddress(values.locationMode)) {
    headOffice.address = {
      fullAddress: values.fullAddress.trim(),
      pincode: values.pincode.trim(),
    };

    if (values.city.trim()) {
      headOffice.address.city = values.city.trim();
    }

    if (values.district.trim()) {
      headOffice.address.district = values.district.trim();
    }

    if (values.state.trim()) {
      headOffice.address.state = values.state.trim();
    }
  }

  if (hasCoordinates(values.locationMode)) {
    headOffice.coordinates = {
      lat: Number(values.lat),
      lng: Number(values.lng),
    };
  }

  body.headOffice = headOffice;

  return body;
}

const MISSING_FIELD_MAP = {
  clientName: "clientName",
  clientCode: "clientCode",
  zoneKm: "zoneKm",
  "headOffice.address or headOffice.coordinates": "location",
  "headOffice.address.fullAddress": "fullAddress",
  "headOffice.address.pincode": "pincode",
  "headOffice.lat": "lat",
  "headOffice.lng": "lng",
};

function invalidField(message) {
  if (/clientname/i.test(message)) return "clientName";
  if (/clientcode/i.test(message)) return "clientCode";
  if (/contactperson/i.test(message)) return "contactPerson";
  if (/phone|mobile/i.test(message)) return "phone";
  if (/email/i.test(message)) return "email";
  if (/fulladdress/i.test(message)) return "fullAddress";
  if (/pincode/i.test(message)) return "pincode";
  if (/zonekm/i.test(message)) return "zoneKm";
  if (/latitude|\blat\b/i.test(message)) return "lat";
  if (/longitude|\blng\b/i.test(message)) return "lng";
  if (/headoffice|coordinates|location|address/i.test(message)) {
    return "location";
  }

  return null;
}

export function clientApiErrors(error) {
  const fieldErrors = {};

  if (error?.duplicate === "clientCode") {
    fieldErrors.clientCode =
      "This client code is already registered for this company.";
  }

  for (const missing of error?.missing ?? []) {
    const key = MISSING_FIELD_MAP[missing];

    if (key && !fieldErrors[key]) {
      fieldErrors[key] =
        key === "location"
          ? "Provide a head office address or coordinates."
          : REQUIRED;
    }
  }

  const unplaced = [];

  for (const invalid of error?.invalid ?? []) {
    const key = invalidField(invalid);

    if (key && !fieldErrors[key]) {
      fieldErrors[key] = invalid;
    } else if (!key) {
      unplaced.push(invalid);
    }
  }

  const formError = unplaced.length
    ? unplaced.join("; ")
    : Object.keys(fieldErrors).length
      ? ""
      : error?.message || "Unable to save client.";

  return { fieldErrors, formError };
}

export function clientInitials(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "CL"
  );
}

export function formatClientAddress(headOffice) {
  const address = headOffice?.address;

  if (address) {
    const locality = [
      address.fullAddress,
      address.city,
      address.district,
      address.state,
    ]
      .filter(Boolean)
      .join(", ");

    return [locality, address.pincode].filter(Boolean).join(" - ");
  }

  const coordinates = headOffice?.location?.coordinates;

  if (
    Array.isArray(coordinates) &&
    Number.isFinite(coordinates[0]) &&
    Number.isFinite(coordinates[1])
  ) {
    const [lng, lat] = coordinates;

    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }

  return "Location not available";
}
