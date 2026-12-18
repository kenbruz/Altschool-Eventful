import { Link } from "react-router-dom";
import { fallbackImage, fmtDate, naira } from "../api/client";
import type { EventItem } from "../api/client";

export default function EventCard({ ev }: { ev: EventItem }) {
  return (
    <Link
      to={`/events/${ev.id}`}
      className="group block overflow-hidden rounded-2xl border border-violet-500/20 bg-[#0e0c2a] transition hover:-translate-y-1 hover:border-violet-400/60 hover:shadow-[0_0_30px_rgba(139,92,246,0.25)]"
    >
      <div className="relative h-40 overflow-hidden">
        <img
          src={ev.imageUrl || fallbackImage}
          alt={ev.title}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs">
          {ev.category.name}
        </span>
      </div>
      <div className="p-4">
        <h3 className="truncate font-semibold">{ev.title}</h3>
        <p className="mt-1 text-sm text-gray-400">{fmtDate(ev.startsAt)}</p>
        <p className="truncate text-sm text-gray-400">{ev.venue}, {ev.city}</p>
        <div className="mt-3 flex items-center justify-between">
          <span className="font-bold text-violet-300">{naira(ev.priceKobo)}</span>
          <span className="rounded-full bg-gradient-to-r from-violet-600 to-purple-500 px-3 py-1 text-xs font-medium">
            Get Tickets &rarr;
          </span>
        </div>
      </div>
    </Link>
  );
}
