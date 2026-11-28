"use client";

import { US_STATES, US_TIME_ZONES, type StoreFormErrors, type StoreFormValues } from "../_lib/format";
import { SelectField, TextField } from "./ui";

const STATE_OPTIONS = US_STATES.map((s) => ({ value: s.code, label: s.name }));
const ZONE_OPTIONS = US_TIME_ZONES.map((z) => ({ value: z.id, label: z.label }));

/** Name, address and time zone: the new-store form and *Store details* share them. */
export function StoreFields({
  values,
  errors,
  onChange,
  idPrefix
}: {
  values: StoreFormValues;
  errors: StoreFormErrors;
  onChange: (patch: Partial<StoreFormValues>) => void;
  idPrefix: string;
}) {
  return (
    <div className="space-y-5">
      <TextField
        id={`${idPrefix}-name`}
        label="Store name"
        autoComplete="organization"
        maxLength={100}
        value={values.name}
        onChange={(e) => onChange({ name: e.target.value })}
        error={errors.name}
      />
      <TextField
        id={`${idPrefix}-line1`}
        label="Street address"
        autoComplete="address-line1"
        value={values.line1}
        onChange={(e) => onChange({ line1: e.target.value })}
        error={errors.line1}
      />
      {/* Phone: City on its own row, State and ZIP side by side under it. Tablet up: one row. */}
      <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-x-3 gap-y-5 sm:grid-cols-[1fr_12rem_8rem] sm:gap-x-5">
        <div className="col-span-2 sm:col-span-1">
        <TextField
          id={`${idPrefix}-city`}
          label="City"
          autoComplete="address-level2"
          value={values.city}
          onChange={(e) => onChange({ city: e.target.value })}
          error={errors.city}
        />
        </div>
        <SelectField
          id={`${idPrefix}-state`}
          label="State"
          autoComplete="address-level1"
          placeholder="Choose"
          value={values.state}
          onChange={(state) => onChange({ state })}
          options={STATE_OPTIONS}
          error={errors.state}
        />
        <TextField
          id={`${idPrefix}-zip`}
          label="ZIP"
          autoComplete="postal-code"
          inputMode="numeric"
          maxLength={10}
          value={values.zip}
          onChange={(e) => onChange({ zip: e.target.value })}
          error={errors.zip}
        />
      </div>
      <SelectField
        id={`${idPrefix}-tz`}
        label="Time zone"
        hint="Reports and the store's day start and end in this time zone."
        placeholder="Choose a time zone"
        value={values.timeZone}
        onChange={(timeZone) => onChange({ timeZone })}
        options={ZONE_OPTIONS}
        error={errors.timeZone}
      />
    </div>
  );
}

/** Moves focus to the first field with an error, so a keyboard user lands on what to fix. */
export function focusFirstError(idPrefix: string, errors: StoreFormErrors) {
  const order: (keyof StoreFormValues)[] = ["name", "line1", "city", "state", "zip", "timeZone"];
  const suffix: Record<keyof StoreFormValues, string> = { name: "name", line1: "line1", city: "city", state: "state", zip: "zip", timeZone: "tz" };
  const first = order.find((key) => errors[key]);
  if (first) document.getElementById(`${idPrefix}-${suffix[first]}`)?.focus();
}
