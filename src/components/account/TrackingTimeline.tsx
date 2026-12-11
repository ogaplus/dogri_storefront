"use client";

import { useState } from "react";
import type { OrderShipmentView } from "@/types/account";

const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" });

export function TrackingTimeline({ shipments }: { shipments: OrderShipmentView[] | undefined }) {
  const withScans = (shipments ?? []).filter((s) => (s.trackingEvents ?? []).length > 0);
  if (withScans.length === 0) return null;
  return (
    <div className="mt-4 space-y-4">
      {withScans.map((s) => (
        <ParcelScans key={s.number} shipment={s} label={withScans.length > 1 ? `Parcel ${s.number}` : null} />
      ))}
    </div>
  );
}

function ParcelScans({ shipment, label }: { shipment: OrderShipmentView; label: string | null }) {
  const [all, setAll] = useState(false);
  const events = shipment.trackingEvents ?? [];
  const shown = all ? events : events.slice(0, 4);
  const expected =
    shipment.estimatedDelivery && shipment.status !== "delivered"
      ? new Date(`${shipment.estimatedDelivery}T00:00:00`)
      : null;
  return (
    <div>
      {(label || expected) && (
        <p className="mb-2 text-[12.5px] text-muted">
          {label && <span className="font-semibold text-charcoal">{label}</span>}
          {label && expected && " · "}
          {expected && !Number.isNaN(expected.getTime()) && <>Expected by {day.format(expected)}</>}
        </p>
      )}
      <ol className="relative space-y-3 border-l border-charcoal/15 pl-4">
        {shown.map((e, i) => (
          <li key={`${e.at}-${i}`} className="relative">
            <span
              aria-hidden
              className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ${i === 0 ? "bg-terracotta" : "bg-charcoal/25"}`}
            />
            <p className={`text-[13px] ${i === 0 ? "font-semibold" : ""}`}>{e.description}</p>
            <p className="text-[12px] text-muted">
              {when.format(new Date(e.at))}
              {e.location ? ` · ${e.location}` : ""}
            </p>
          </li>
        ))}
      </ol>
      {events.length > 4 && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="mt-2 text-[12.5px] font-semibold underline underline-offset-4"
        >
          {all ? "Show less" : `Show all ${events.length} updates`}
        </button>
      )}
    </div>
  );
}
