import { useScope } from "@/app/navigation.jsx";
import { useSWRConfig } from "swr";
import { Hash, LoaderCircle, Phone, Store, UserRound } from "lucide-react";
import { useToast } from "@/shared/components/common/Toast.jsx";
import { SideDrawer, drawerButton } from "@/shared/components/common/SideDrawer.jsx";
import { FormField } from "@/shared/components/common/FormField.jsx";
import { LocationFields } from "@/shared/components/common/LocationFields.jsx";
import { useDrawerForm } from "@/shared/hooks/useDrawerForm.js";
import { createDealer } from "../../../dealers.api.js";
import { dealerApiErrors, EMPTY_DEALER_FORM, toCreateDealerBody, validateDealerForm } from "../../../dealers.domain.js";

const Field = (props) => <FormField idPrefix="dealer" {...props} />;

/** Slide-over form for adding a dealer to the current client. */
export function DealerDrawer({ open, onClose }) {
  const { companyId, clientId } = useScope();
  const toast = useToast();
  const { mutate } = useSWRConfig();

  const form = useDrawerForm({
    open,
    initialValues: EMPTY_DEALER_FORM,
    validate: validateDealerForm,
    mapApiErrors: dealerApiErrors,
    submit: async (values) => {
      const body = toCreateDealerBody(values);
      await createDealer(companyId, clientId, body);
      // Refresh this client's dealer lists.
      await mutate((key) => Array.isArray(key) && key[0] === "dealers" && key[1] === companyId && key[2] === clientId);
      toast.success(`Added ${body.dealerName} (${body.dealerCode})`);
      onClose();
    },
  });
  const { formRef, bind, update, busy, formError, handleSubmit } = form;

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      closeDisabled={busy}
      eyebrow="Delivery point"
      title="Add Dealer"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={drawerButton.secondary}>
            Cancel
          </button>
          <button type="submit" form="dealer-drawer-form" disabled={busy} className={drawerButton.primary}>
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            Save Dealer
          </button>
        </>
      }
    >
      <form id="dealer-drawer-form" ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5 p-6">
        <Field name="dealerName" label="Dealer name" icon={Store} {...bind("dealerName")} />
        <Field
          name="dealerCode"
          label="Dealer code"
          icon={Hash}
          mono
          maxLength={20}
          hint="2–20 letters, numbers or hyphens. Unique within this client."
          {...bind("dealerCode")}
          onChange={(event) => update({ dealerCode: event.target.value.toUpperCase() })}
        />

        <div className="space-y-5 border-t border-slate-100 pt-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Contact (optional)</p>
          <Field name="contactPerson" label="Contact person" icon={UserRound} required={false} autoComplete="name" {...bind("contactPerson")} />
          <Field
            name="phone"
            label="Phone number"
            icon={Phone}
            mono
            required={false}
            type="tel"
            inputMode="tel"
            hint="10-digit Indian mobile number; +91 is optional."
            {...bind("phone")}
          />
        </div>

        <LocationFields form={form} idPrefix="dealer" />

        {formError && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
            {formError}
          </p>
        )}
      </form>
    </SideDrawer>
  );
}
