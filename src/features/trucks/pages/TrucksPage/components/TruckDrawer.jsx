import { useScope } from "@/app/navigation.jsx";
import { useSWRConfig } from "swr";
import { Hash, LoaderCircle } from "lucide-react";
import { useToast } from "@/shared/components/common/Toast.jsx";
import { SideDrawer, drawerButton } from "@/shared/components/common/SideDrawer.jsx";
import { FormField } from "@/shared/components/common/FormField.jsx";
import { useDrawerForm } from "@/shared/hooks/useDrawerForm.js";
import { createTruck } from "../../../services/trucksService.js";
import { normalizeTruckNumber, truckApiErrors, TRUCK_PROVIDERS, validateTruckForm } from "../../../trucks.domain.js";

const EMPTY_TRUCK_FORM = { truckProvider: "", truckNumber: "" };

/** Slide-over form for registering a truck under the current company. */
export function TruckDrawer({ open, onClose }) {
  const { companyId } = useScope();
  const toast = useToast();
  const { mutate } = useSWRConfig();

  const { formRef, values, bind, update, busy, serverErrors, formError, handleSubmit } = useDrawerForm({
    open,
    initialValues: EMPTY_TRUCK_FORM,
    validate: validateTruckForm,
    mapApiErrors: truckApiErrors,
    submit: async (form) => {
      const truckNumber = normalizeTruckNumber(form.truckNumber);
      await createTruck(companyId, { truckProvider: form.truckProvider, truckId: truckNumber, truckNumber });
      await mutate((key) => Array.isArray(key) && key[0] === "trucks" && key[1] === companyId);
      toast.success(`Registered ${truckNumber}`);
      onClose();
    },
  });
  const providerError = bind("truckProvider").error;

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      closeDisabled={busy}
      eyebrow="Fleet"
      title="Add Truck"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={drawerButton.secondary}>
            Cancel
          </button>
          <button type="submit" form="truck-drawer-form" disabled={busy} className={drawerButton.primary}>
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            Save Truck
          </button>
        </>
      }
    >
      <form id="truck-drawer-form" ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5 p-6">
        <Field
          name="truckNumber"
          label="Truck number"
          icon={Hash}
          mono
          maxLength={14}
          placeholder="TN01AB1234"
          hint="6–11 letters or numbers. Spaces and hyphens are removed."
          {...bind("truckNumber")}
          error={bind("truckNumber").error || serverErrors.truckId}
          onChange={(event) => update({ truckNumber: event.target.value.toUpperCase() })}
        />

        <fieldset>
          <legend className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-700">
            Truck provider <span className="text-red-600">*</span>
          </legend>
          <div role="radiogroup" aria-label="Truck provider" className="grid grid-cols-2 gap-2">
            {TRUCK_PROVIDERS.map((provider) => {
              const selected = values.truckProvider === provider.value;
              return (
                <button
                  key={provider.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-invalid={Boolean(providerError) && !values.truckProvider}
                  onClick={() => update({ truckProvider: provider.value })}
                  className={`rounded-[6px] border px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                    selected ? "border-red-600 bg-red-50 text-red-700" : providerError ? "border-red-300 text-slate-700 hover:bg-slate-50" : "border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {provider.label}
                </button>
              );
            })}
          </div>
          {providerError && <p className="mt-1 text-[11px] text-red-600">{providerError}</p>}
        </fieldset>

        {formError && (
          <p role="alert" className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
            {formError}
          </p>
        )}
      </form>
    </SideDrawer>
  );
}

function Field(props) {
  return <FormField idPrefix="truck" {...props} />;
}
