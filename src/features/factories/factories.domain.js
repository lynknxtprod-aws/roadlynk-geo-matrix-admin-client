export const FACTORY_PAGE_SIZE = 20;

export const FACTORY_CODE_RE = /^[A-Z0-9-]{2,20}$/;
export const PINCODE_RE = /^[1-9][0-9]{5}$/;

export const EMPTY_FACTORY_FORM = {
  factoryName: "",
  factoryCode: "",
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

export const hasCoordinates = (mode) =>
  mode === "coordinates" || mode === "both";

export function factoryCoordinates(factory) {
  const coordinates = factory?.location?.coordinates;

  if (
    !Array.isArray(coordinates) ||
    !Number.isFinite(coordinates[0]) ||
    !Number.isFinite(coordinates[1])
  ) {
    return null;
  }

  const [lng, lat] = coordinates;
  return { lat, lng };
}

export function factoryToForm(factory) {
  const point = factoryCoordinates(factory);
  const address = factory?.address;

  return {
    factoryName: factory?.factoryName ?? "",
    factoryCode: factory?.factoryCode ?? "",
    mode: address && point ? "both" : point ? "coordinates" : "address",
    fullAddress: address?.fullAddress ?? "",
    city: address?.city ?? "",
    district: address?.district ?? "",
    state: address?.state ?? "",
    pincode: address?.pincode ?? "",
    lat: point ? String(point.lat) : "",
    lng: point ? String(point.lng) : "",
  };
}

export function validateFactoryForm(values) {
  const errors = {};

  if (!values.factoryName.trim()) {
    errors.factoryName = REQUIRED;
  }

  const code = values.factoryCode.trim().toUpperCase();

  if (code && !FACTORY_CODE_RE.test(code)) {
    errors.factoryCode = "Use 2–20 letters, numbers or hyphens.";
  }

  if (hasAddress(values.mode)) {
    if (!values.fullAddress.trim()) {
      errors.fullAddress = REQUIRED;
    }

    if (!values.pincode.trim()) {
      errors.pincode = REQUIRED;
    } else if (!PINCODE_RE.test(values.pincode.trim())) {
      errors.pincode = "Enter a valid 6-digit Indian PIN code.";
    }
  }

  if (hasCoordinates(values.mode)) {
    if (!values.lat.trim()) {
      errors.lat = REQUIRED;
    } else if (
      !Number.isFinite(Number(values.lat)) ||
      Number(values.lat) < -90 ||
      Number(values.lat) > 90
    ) {
      errors.lat = "Latitude must be between -90 and 90.";
    }

    if (!values.lng.trim()) {
      errors.lng = REQUIRED;
    } else if (
      !Number.isFinite(Number(values.lng)) ||
      Number(values.lng) < -180 ||
      Number(values.lng) > 180
    ) {
      errors.lng = "Longitude must be between -180 and 180.";
    }
  }

  return errors;
}

const trimmedAddress = (values) =>
  Object.fromEntries(ADDRESS_KEYS.map((key) => [key, values[key].trim()]));

const coordinatesOf = (values) => ({
  lat: Number(values.lat),
  lng: Number(values.lng),
});

export function toCreateFactoryBody(values) {
  const body = {
    factoryName: values.factoryName.trim(),
  };

  if (values.factoryCode.trim()) {
    body.factoryCode = values.factoryCode.trim().toUpperCase();
  }

  if (hasAddress(values.mode)) {
    body.address = trimmedAddress(values);
  }

  if (hasCoordinates(values.mode)) {
    body.coordinates = coordinatesOf(values);
  }

  return body;
}

export function toUpdateFactoryBody(factory, values) {
  const patch = {};

  const factoryName = values.factoryName.trim();

  if (factoryName !== (factory?.factoryName ?? "")) {
    patch.factoryName = factoryName;
  }

  const factoryCode = values.factoryCode.trim().toUpperCase();
  const oldCode = factory?.factoryCode ?? "";

  if (factoryCode !== oldCode) {
    patch.factoryCode = factoryCode || null;
  }

  if (hasAddress(values.mode)) {
    const next = trimmedAddress(values);
    const previous = factory?.address;

    if (!previous) {
      patch.address = next;
    } else {
      const changed = Object.fromEntries(
        ADDRESS_KEYS.filter((key) => next[key] !== (previous[key] ?? "")).map(
          (key) => [key, next[key]],
        ),
      );

      if (Object.keys(changed).length) {
        patch.address = changed;
      }
    }
  } else if (factory?.address) {
    patch.address = null;
  }

  const previousPoint = factoryCoordinates(factory);

  if (hasCoordinates(values.mode)) {
    const next = coordinatesOf(values);

    if (
      !previousPoint ||
      previousPoint.lat !== next.lat ||
      previousPoint.lng !== next.lng
    ) {
      patch.coordinates = next;
    }
  } else if (previousPoint) {
    patch.coordinates = null;
  }

  return patch;
}

const MISSING_FIELD_MAP = {
  factoryName: "factoryName",
  "address or coordinates": "location",
  "address.fullAddress": "fullAddress",
  "address.pincode": "pincode",
  "coordinates.lat": "lat",
  "coordinates.lng": "lng",
};

function invalidField(message) {
  if (/factoryname/i.test(message)) return "factoryName";
  if (/factorycode/i.test(message)) return "factoryCode";
  if (/pincode/i.test(message)) return "pincode";
  if (/latitude|\blat\b/i.test(message)) return "lat";
  if (/longitude|\blng\b/i.test(message)) return "lng";
  if (/coordinates|address|location/i.test(message)) return "location";

  return null;
}

export function factoryApiErrors(error) {
  const fieldErrors = {};

  if (error?.duplicate === "factoryCode") {
    fieldErrors.factoryCode =
      "This factory code is already registered under this client.";
  }

  for (const missing of error?.missing ?? []) {
    const key = MISSING_FIELD_MAP[missing];

    if (key && !fieldErrors[key]) {
      fieldErrors[key] =
        key === "location"
          ? "Provide a factory address or coordinates."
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
      : error?.message || "Unable to save factory.";

  return { fieldErrors, formError };
}

export function factoryInitials(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "FA"
  );
}

export function formatFactoryAddress(address) {
  if (!address) return "";

  const parts = [
    address.fullAddress,
    address.city,
    address.district,
    address.state,
  ]
    .filter(Boolean)
    .join(", ");

  return [parts, address.pincode].filter(Boolean).join(" - ");
}
