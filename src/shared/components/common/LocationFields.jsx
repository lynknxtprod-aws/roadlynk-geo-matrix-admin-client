import { LoaderCircle, LocateFixed, MapPin } from "lucide-react";
import { FormField, SegmentedControl } from "./FormField.jsx";

const LOCATION_MODES = [
  ["address", "Address"],
  ["coordinates", "Coordinates"],
  ["both", "Both"],
];

/**
 * Address and/or coordinates section for a drawer form built with useDrawerForm.
 * Expects the values keys mode, fullAddress, city, district, state, pincode, lat, lng.
 */
export function LocationFields({ form, label = "Location", idPrefix }) {
  const { values, update, bind, geo, useMyLocation, serverErrors } = form;
  const showAddress = values.mode === "address" || values.mode === "both";
  const showCoordinates = values.mode === "coordinates" || values.mode === "both";
  const Field = (props) => <FormField idPrefix={idPrefix} {...props} />;

  return (
    <div className="space-y-3 border-t border-slate-100 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
          <MapPin className="size-3.5 text-slate-400" />
          {label} <span className="text-red-600">*</span>
        </p>
        <SegmentedControl label={`${label} type`} value={values.mode} onChange={(mode) => update({ mode })} options={LOCATION_MODES} />
      </div>

      {serverErrors.location && (
        <p data-location-error tabIndex={-1} role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {serverErrors.location}
        </p>
      )}

      {showAddress && (
        <div className="space-y-3">
          {Field({ name: "fullAddress", label: "Full address", autoComplete: "street-address", ...bind("fullAddress") })}
          <div className="grid grid-cols-2 gap-3">
            {Field({ name: "city", label: "City", required: false, autoComplete: "address-level2", ...bind("city") })}
            {Field({ name: "district", label: "District", required: false, ...bind("district") })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {Field({ name: "state", label: "State", required: false, autoComplete: "address-level1", ...bind("state") })}
            {Field({ name: "pincode", label: "PIN code", mono: true, inputMode: "numeric", maxLength: 6, autoComplete: "postal-code", ...bind("pincode") })}
          </div>
        </div>
      )}

      {showCoordinates && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            {Field({ name: "lat", label: "Latitude", mono: true, type: "number", inputMode: "decimal", ...bind("lat") })}
            {Field({ name: "lng", label: "Longitude", mono: true, type: "number", inputMode: "decimal", ...bind("lng") })}
          </div>
          <button
            type="button"
            onClick={useMyLocation}
            disabled={geo.busy}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            {geo.busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <LocateFixed className="size-3.5" />}
            Use my current location
          </button>
          {geo.error && <p role="alert" className="text-[11px] text-amber-700">{geo.error}</p>}
        </div>
      )}
    </div>
  );
}
