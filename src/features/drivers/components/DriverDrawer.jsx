import { useEffect, useRef } from "react";
import { useScope } from "@/app/navigation.jsx";
import { useSWRConfig } from "swr";
import { IdCard, KeyRound, LoaderCircle, Mail, Phone, UserRound } from "lucide-react";
import { useToast } from "@/shared/components/common/Toast.jsx";
import { SideDrawer, drawerButton } from "@/shared/components/common/SideDrawer.jsx";
import { FormField } from "@/shared/components/common/FormField.jsx";
import { useDrawerForm } from "@/shared/hooks/useDrawerForm.js";
import { createDriver } from "../drivers.api.js";
import { driverApiErrors, normalizeLicence, normalizeMobile, validateDriverForm } from "../drivers.domain.js";

const EMPTY_DRIVER_FORM = { driverName: "", mobileNumber: "", email: "", licenceNumber: "", password: "" };

function Field(props) {
  return <FormField idPrefix="driver" {...props} />;
}

/** Slide-over form for registering a driver under the current company. */
export function DriverDrawer({ open, onClose }) {
  const { companyId } = useScope();
  const toast = useToast();
  const { mutate } = useSWRConfig();
  // Until the admin types their own password, it mirrors the mobile number.
  const passwordEdited = useRef(false);

  const { formRef, bind, update, busy, formError, handleSubmit } = useDrawerForm({
    open,
    initialValues: EMPTY_DRIVER_FORM,
    validate: validateDriverForm,
    mapApiErrors: driverApiErrors,
    submit: async (form) => {
      await createDriver(companyId, {
        driverName: form.driverName.trim(),
        mobileNumber: normalizeMobile(form.mobileNumber),
        email: form.email.trim().toLowerCase(),
        licenceNumber: normalizeLicence(form.licenceNumber),
        password: form.password,
      });
      await mutate((key) => Array.isArray(key) && key[0] === "drivers" && key[1] === companyId);
      toast.success(`Registered ${form.driverName.trim()}`);
      onClose();
    },
  });
  useEffect(() => {
    if (open) passwordEdited.current = false;
  }, [open]);

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      closeDisabled={busy}
      eyebrow="Fleet"
      title="Add Driver"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={drawerButton.secondary}>
            Cancel
          </button>
          <button type="submit" form="driver-drawer-form" disabled={busy} className={drawerButton.primary}>
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            Save Driver
          </button>
        </>
      }
    >
      <form id="driver-drawer-form" ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5 p-6">
        <Field name="driverName" label="Driver name" icon={UserRound} autoComplete="name" {...bind("driverName")} />
        <Field
          name="mobileNumber"
          label="Mobile number"
          icon={Phone}
          mono
          type="tel"
          inputMode="tel"
          hint="10-digit Indian mobile number; +91 is optional."
          {...bind("mobileNumber")}
          onChange={(event) => {
            const mobileNumber = event.target.value;
            update(passwordEdited.current ? { mobileNumber } : { mobileNumber, password: normalizeMobile(mobileNumber) });
          }}
        />
        <Field name="email" label="Email address" icon={Mail} type="email" inputMode="email" autoComplete="email" {...bind("email")} />
        <Field
          name="licenceNumber"
          label="Licence number"
          icon={IdCard}
          mono
          placeholder="TN0120190012345"
          {...bind("licenceNumber")}
          onChange={(event) => update({ licenceNumber: event.target.value.toUpperCase() })}
        />
        <Field
          name="password"
          label="App password"
          icon={KeyRound}
          mono
          autoComplete="new-password"
          hint="The driver signs in to the app with this. It starts as the mobile number."
          {...bind("password")}
          onChange={(event) => {
            passwordEdited.current = event.target.value !== "";
            update({ password: event.target.value });
          }}
        />

        {formError && (
          <p role="alert" className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
            {formError}
          </p>
        )}
      </form>
    </SideDrawer>
  );
}
