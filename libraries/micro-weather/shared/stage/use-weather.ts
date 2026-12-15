/**
 * A component's part in the page's weather, from mount to unmount: it joins the station (the
 * canvas may live in its shadow root) and takes its seat with its settings, which follow its
 * props.
 */
import { useHost } from "@taggor/component";
import { useEffect, useRef } from "preact/hooks";

import type { Phenomenon, Seat } from "../weather/settings";
import { station, type PhenomenonSettings } from "./station";

/** Puts a phenomenon on the page with these settings, for as long as the component is there. */
export const useWeather = <K extends Phenomenon>(
  kind: K,
  settings: PhenomenonSettings[K],
): void => {
  const { element, shadowRoot } = useHost();
  const seat = useRef<Seat<PhenomenonSettings[K]> | undefined>(undefined);
  const latest = useRef(settings);
  latest.current = settings;
  useEffect(() => {
    const stage = station();
    const leave = stage.join(shadowRoot);
    seat.current = stage.place(kind, latest.current, element);
    return () => {
      seat.current?.leave();
      seat.current = undefined;
      leave();
    };
  }, [element, shadowRoot]);
  const key = JSON.stringify(settings);
  useEffect(() => seat.current?.update(latest.current), [key]);
};
