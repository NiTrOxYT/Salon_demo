"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Scissors } from "lucide-react";
import TearTicket from "@/components/ui/TearTicket";

export interface PassService {
  id: string;
  name: string;
  priceFormatted: string;
  durationFormatted: string;
}

export interface PassStylist {
  id: string;
  name: string;
  avatarUrl: string | null;
}

interface ChairPassCardProps {
  salonName: string;
  cityLabel: string;
  services: PassService[];
  stylists: PassStylist[];
}

export function ChairPassCard({
  salonName,
  cityLabel,
  services,
  stylists,
}: ChairPassCardProps) {
  const router = useRouter();
  const [selectedServiceIdx, setSelectedServiceIdx] = useState(0);
  const [selectedStylistId, setSelectedStylistId] = useState<string>("any");

  const visibleServices = services.slice(0, 4);
  const activeService = visibleServices[selectedServiceIdx] ?? visibleServices[0];
  const activeStylist = stylists.find((s) => s.id === selectedStylistId);

  return (
    <div data-editorial-reveal className="w-full max-w-[440px]">
      <TearTicket
        orientation="vertical"
        rotate={0}
        width={440}
        height={512}
        stubSize={128}
        radius={20}
        holes={14}
        holeSize={7}
        notch={5}
        roughness={0.25}
        tearAngle={28}
        stretch={32}
        resistance={0.4}
        background="#14110f"
        stubBackground="#1c1714"
        color="#fffdf8"
        border
        borderColor="rgba(255, 253, 248, 0.14)"
        borderWidth={1}
        recenter={false}
        previewHint
        ariaLabel="Tear off the stub to book your appointment"
        onTear={() => router.push("/booking")}
        stub={
          <div className="flex h-full items-center justify-between gap-4 px-6 sm:px-7">
            <div className="min-w-0 space-y-1">
              {activeService ? (
                <>
                  <p className="font-display text-[32px] font-extrabold leading-none tracking-[-0.03em] text-warm-white tabular-nums">
                    {activeService.priceFormatted}
                  </p>
                  <p className="text-[12.5px] text-soft-oat/70 tabular-nums truncate">
                    {activeService.durationFormatted},{" "}
                    {activeStylist ? activeStylist.name : "next open chair"}
                  </p>
                </>
              ) : (
                <p className="font-display text-[20px] font-bold text-warm-white">
                  Open online slots
                </p>
              )}
            </div>

            <div className="flex shrink-0 flex-col items-end gap-1.5 text-right pointer-events-none">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--color-signal-terracotta)]/50 text-[var(--color-signal-terracotta)]">
                <Scissors className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-[12px] font-semibold leading-tight text-soft-oat/90">
                Tear to book
              </span>
            </div>
          </div>
        }
      >
        {/* Top Pass Body (interactive service & stylist pickers) */}
        <div className="flex h-full flex-col justify-between p-6 sm:p-7">
          <div className="space-y-5">
            {/* Studio Header */}
            <div className="flex items-center justify-between gap-3 border-b border-warm-white/12 pb-4">
              <div className="flex items-center gap-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/salon-mark-light.webp"
                  alt=""
                  width={32}
                  height={32}
                  loading="lazy"
                  className="h-8 w-8 shrink-0 object-contain"
                />
                <div className="min-w-0">
                  <p className="font-display text-[15px] font-bold leading-tight text-warm-white truncate">
                    {salonName}
                  </p>
                  <p className="text-[12px] text-soft-oat/65">
                    Express chair pass
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-warm-white/18 px-3 py-1 text-[11.5px] font-medium text-soft-oat/85">
                {cityLabel}
              </span>
            </div>

            {/* Service Selector */}
            {visibleServices.length > 0 ? (
              <div className="space-y-2">
                <p className="text-[12px] font-medium text-soft-oat/70">
                  Choose a service
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {visibleServices.map((svc, idx) => {
                    const isActive = idx === selectedServiceIdx;
                    return (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => setSelectedServiceIdx(idx)}
                        aria-pressed={isActive}
                        className={`rounded-[var(--radius-inner)] border px-3 py-2 text-left transition-colors motion-reduce:transition-none cursor-pointer ${
                          isActive
                            ? "border-[var(--color-signal-terracotta)] bg-[var(--color-signal-terracotta)]/18 text-warm-white"
                            : "border-warm-white/12 bg-warm-white/[0.03] text-soft-oat/75 hover:border-warm-white/30 hover:text-warm-white"
                        }`}
                      >
                        <span className="block text-[12.5px] font-semibold leading-snug line-clamp-1">
                          {svc.name}
                        </span>
                        <span
                          className={`mt-0.5 block text-[11.5px] tabular-nums ${
                            isActive
                              ? "text-[var(--color-signal-terracotta)]"
                              : "text-soft-oat/55"
                          }`}
                        >
                          {svc.priceFormatted}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Stylist Selector */}
            {stylists.length > 0 ? (
              <div className="space-y-2">
                <p className="text-[12px] font-medium text-soft-oat/70">
                  Preferred stylist
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedStylistId("any")}
                    aria-pressed={selectedStylistId === "any"}
                    className={`rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-colors motion-reduce:transition-none cursor-pointer ${
                      selectedStylistId === "any"
                        ? "border-warm-white bg-warm-white text-[var(--color-obsidian-espresso)]"
                        : "border-warm-white/16 text-soft-oat/80 hover:border-warm-white/40"
                    }`}
                  >
                    Any stylist
                  </button>
                  {stylists.slice(0, 3).map((emp) => {
                    const isActive = selectedStylistId === emp.id;
                    const firstName = emp.name.trim().split(/\s+/)[0] || emp.name;
                    return (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() => setSelectedStylistId(emp.id)}
                        aria-pressed={isActive}
                        className={`inline-flex items-center gap-1.5 rounded-full border py-1 pr-3 text-[12px] font-medium transition-colors motion-reduce:transition-none cursor-pointer ${
                          emp.avatarUrl ? "pl-1" : "pl-3"
                        } ${
                          isActive
                            ? "border-warm-white bg-warm-white text-[var(--color-obsidian-espresso)]"
                            : "border-warm-white/16 text-soft-oat/80 hover:border-warm-white/40"
                        }`}
                      >
                        {emp.avatarUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={emp.avatarUrl}
                            alt=""
                            width={20}
                            height={20}
                            loading="lazy"
                            className="h-5 w-5 rounded-full object-cover object-top"
                          />
                        ) : null}
                        <span>{firstName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          <p className="text-[11.5px] text-soft-oat/50">
            Pull the stub down along the tear line to confirm
          </p>
        </div>
      </TearTicket>
    </div>
  );
}
