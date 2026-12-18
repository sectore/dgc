import { signal, Text, View } from "nsh";
import { NumberInput } from "nsh/base";
import { AGE_UNITS, type AgeUnit, SIZE_UNITS, type SizeUnit } from "../model";
import type { Store } from "../store";
import { Button, ButtonBar, Checkbox, Icon, PopoverToggle, CONTROL_HEIGHT, TextToggle } from "../components";

/** A unit of a filter: base units (days, MB) per unit, the smallest value, the presets in the unit. */
type Unit = { factor: number; min: number; presets: number[] };

/** A filter's name: muted while the filter is off. */
const label = (on: boolean) => `text-xs font-medium uppercase ${on ? "text-foreground" : "text-muted-foreground"}`;

const AGE: Record<AgeUnit, Unit> = {
  days: { factor: 1, min: 1, presets: [30, 90, 180] },
  years: { factor: 365, min: 1, presets: [1, 2, 5] },
};

const SIZE: Record<SizeUnit, Unit> = {
  MB: { factor: 1, min: 1, presets: [10, 100, 500] },
  GB: { factor: 1000, min: 1, presets: [1, 5, 10] },
};

/** A value in base units, shown in a unit: three decimals at most, so `0.5 * 365` comes back as `0.5`. */
const toUnit = (value: number | null, unit: Unit) =>
  value === null ? null : Math.round((value / unit.factor) * 1000) / 1000;

/**
 * A number, its presets and its unit, in one row that reads as a sentence: "older than [any] (30 90 180) days". The
 * value is in base units; the unit only changes how it shows. A preset is pressed while the number is its value.
 * Empty: no filter.
 */
function NumberFilter<U extends string>(props: {
  label: string;
  units: Record<U, Unit>;
  unitNames: readonly U[];
  unit: U;
  value: number | null;
  onUnit: (unit: U) => void;
  onChange: (value: number | null) => void;
}) {
  const unit = () => props.units[props.unit];
  const shown = () => toUnit(props.value, unit());
  const set = (value: number | null) => props.onChange(value === null ? null : value * unit().factor);
  return (
    <View class="gap-1.5">
      <Text class={label(props.value !== null)}>{props.label}</Text>
      <View class="flex-row items-center gap-2">
        <NumberInput
          value={shown()}
          min={unit().min}
          placeholder="ANY"
          accessibilityLabel={`${props.label}, in ${props.unit}`}
          class={`${CONTROL_HEIGHT} w-16 flex-row items-center rounded-md border border-input bg-background px-2 focus-within:ring-2 focus-within:ring-ring`}
          inputClass="min-w-0 flex-1 text-xs uppercase text-foreground"
          onChange={({ value }) => set(value)}
        />
        <ButtonBar>
          {unit().presets.map((p) => (
            <TextToggle
              text={`${p}`}
              label={`${p} ${props.unit}`}
              pressed={shown() === p}
              onChange={(on) => set(on ? p : null)}
            />
          ))}
        </ButtonBar>
        <ButtonBar>
          {props.unitNames.map((u) => (
            <TextToggle text={u} label={`In ${u}`} pressed={props.unit === u} onChange={() => props.onUnit(u)} />
          ))}
        </ButtonBar>
      </View>
    </View>
  );
}

/**
 * Clears all filters; disabled while none is set. `short`: "Clear", raised as a box's header button, where the
 * filters are in view. Else flat with an edge, as Scan in the title bar.
 */
export function ClearFilters(props: { store: Store; short?: boolean }) {
  return (
    <Button
      label={props.short ? "Clear" : "Clear filters"}
      accessibilityLabel="Clear filters"
      variant="ghost"
      flat={!props.short}
      edge
      disabled={!props.store.filtering()}
      onPress={props.store.clearFilters}
    />
  );
}

/** The funnel and its layer of list filters. */
export function Filters(props: { store: Store }) {
  const s = props.store;
  const open = signal(false);
  return (
    <PopoverToggle icon="funnel" label="Filters" open={open()} dot={s.filtering()} onOpenChange={(on) => open.set(on)}>
      <View class="w-72 gap-5">
        <View class="flex-row items-center gap-2">
          <Icon name="funnel" />
          <Text class="flex-1 text-sm font-semibold uppercase text-foreground">Filter</Text>
          <ClearFilters store={s} short />
        </View>
        <View class="gap-6">
          <Checkbox
            label="Hide empty projects"
            labelClass={label(s.filters().hideEmpty)}
            checked={s.filters().hideEmpty}
            onChange={(on) => s.setFilters({ hideEmpty: on })}
          />
          <NumberFilter
            label="Last build older than"
            units={AGE}
            unitNames={AGE_UNITS}
            unit={s.ageUnit()}
            value={s.filters().olderThan}
            onUnit={s.setAgeUnit}
            onChange={(olderThan) => s.setFilters({ olderThan })}
          />
          <NumberFilter
            label="Cleanable at least"
            units={SIZE}
            unitNames={SIZE_UNITS}
            unit={s.sizeUnit()}
            value={s.filters().minMB}
            onUnit={s.setSizeUnit}
            onChange={(minMB) => s.setFilters({ minMB })}
          />
        </View>
      </View>
    </PopoverToggle>
  );
}
