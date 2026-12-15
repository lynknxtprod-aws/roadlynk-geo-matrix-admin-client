import { useScope } from "@/app/navigation.jsx";
import { useSWRConfig } from "swr";
import { Factory, Hash, LoaderCircle } from "lucide-react";
import { useToast } from "@/shared/components/common/Toast.jsx";
import { SideDrawer, drawerButton } from "@/shared/components/common/SideDrawer.jsx";
import { FormField } from "@/shared/components/common/FormField.jsx";
import { LocationFields } from "@/shared/components/common/LocationFields.jsx";
import { useDrawerForm } from "@/shared/hooks/useDrawerForm.js";
import { createFactory } from "../../../factories.api.js";
import { EMPTY_FACTORY_FORM, factoryApiErrors, toCreateFactoryBody, validateFactoryForm } from "../../../factories.domain.js";

const Field = (props) => <FormField idPrefix="factory" {...props} />;

/** Slide-over form for adding a factory to the current client. */
export function FactoryDrawer({ open, onClose }) {
  const { companyId, clientId } = useScope();
  const toast = useToast();
  const { mutate } = useSWRConfig();

  const form = useDrawerForm({
    open,
    initialValues: EMPTY_FACTORY_FORM,
    validate: validateFactoryForm,
    mapApiErrors: factoryApiErrors,
    submit: async (values) => {
      const body = toCreateFactoryBody(values);
      await createFactory(companyId, clientId, body);
      // Refresh this client's factory lists.
      await mutate((key) => Array.isArray(key) && key[0] === "factories" && key[1] === companyId && key[2] === clientId);
      toast.success(`Added ${body.factoryName}`);
      onClose();
    },
  });
  const { formRef, bind, update, busy, formError, handleSubmit } = form;

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      closeDisabled={busy}
      eyebrow="Pickup site"
      title="Add Factory"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={drawerButton.secondary}>
            Cancel
          </button>
          <button type="submit" form="factory-drawer-form" disabled={busy} className={drawerButton.primary}>
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            Save Factory
          </button>
        </>
      }
    >
      <form id="factory-drawer-form" ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5 p-6">
        <Field name="factoryName" label="Factory name" icon={Factory} {...bind("factoryName")} />
        <Field
          name="factoryCode"
          label="Factory code"
          icon={Hash}
          mono
          required={false}
          maxLength={20}
          hint="Optional. 2–20 letters, numbers or hyphens."
          {...bind("factoryCode")}
          onChange={(event) => update({ factoryCode: event.target.value.toUpperCase() })}
        />
        <LocationFields form={form} idPrefix="factory" />
        <p className="text-[11px] text-slate-500">You can draw the factory's geofences from its page after saving.</p>

        {formError && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
            {formError}
          </p>
        )}
      </form>
    </SideDrawer>
  );
}
