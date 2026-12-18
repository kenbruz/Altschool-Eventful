import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { EventItem } from "../api/client";
import EventCard from "../components/EventCard";

type Cat = { id: number; name: string; slug: string };

export default function Home() {
  const [stats, setStats] = useState({ events: 0, ticketsSold: 0, upcoming: 0 });
  const [cats, setCats] = useState<Cat[]>([]);
  const [concerts, setConcerts] = useState<EventItem[]>([]);
  const [sports, setSports] = useState<EventItem[]>([]);
  const [top, setTop] = useState<EventItem[]>([]);

  useEffect(() => {
    api.get("/events/stats").then((r) => setStats(r.data));
    api.get("/events/categories").then((r) => setCats(r.data));
    api.get("/events?category=concerts&limit=3").then((r) => setConcerts(r.data.items));
    api.get("/events?category=sports&limit=3").then((r) => setSports(r.data.items));
    api.get("/events?sort=popular&limit=5").then((r) => setTop(r.data.items));
  }, []);

  return (
    <>
      <section className="relative overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1600&q=70"
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07061a] via-[#07061a]/80 to-purple-900/30" />
        <div className="relative mx-auto max-w-7xl px-4 py-20 md:py-28">
          <h1 className="max-w-2xl text-4xl font-extrabold leading-tight md:text-6xl">
            Book Your Favourite{" "}
            <span className="bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
              Concerts &amp; Sports
            </span>{" "}
            Tickets
          </h1>
          <p className="mt-4 max-w-md text-gray-300">
            Discover amazing events, get tickets instantly and be part of the experience.
          </p>
          <div className="mt-6 flex gap-3">
            <Link to="/events" className="rounded-full bg-gradient-to-r from-violet-600 to-purple-500 px-6 py-3 font-medium shadow-lg shadow-violet-900/50 transition hover:scale-105">
              Explore Events &rarr;
            </Link>
            <Link to="/about" className="rounded-full border border-white/30 px-6 py-3 transition hover:bg-white/10">
              Learn More
            </Link>
          </div>
          <div className="mt-10 flex gap-10">
            <div><p className="text-2xl font-bold">{stats.events}</p><p className="text-sm text-gray-400">Events Listed</p></div>
            <div><p className="text-2xl font-bold">{stats.ticketsSold}</p><p className="text-sm text-gray-400">Tickets Sold</p></div>
            <div><p className="text-2xl font-bold">{stats.upcoming}</p><p className="text-sm text-gray-400">Upcoming Events</p></div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4">
        <div className="relative z-10 -mt-6 flex flex-wrap gap-2 rounded-2xl border border-violet-500/20 bg-[#0e0c2a] p-2">
          <Link to="/events" className="rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 px-4 py-2 text-sm">All Events</Link>
          {cats.map((c) => (
            <Link key={c.id} to={`/events?category=${c.slug}`} className="rounded-xl px-4 py-2 text-sm text-gray-300 hover:bg-white/10">
              {c.name}
            </Link>
          ))}
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-2">
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-2xl font-bold">Featured Concerts</h2>
              <Link to="/events?category=concerts" className="text-sm text-violet-400">View All &rarr;</Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {concerts.map((e) => <EventCard key={e.id} ev={e} />)}
            </div>
            {concerts.length === 0 && <p className="text-gray-500">No concerts yet.</p>}
          </section>
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-2xl font-bold">Featured Sports</h2>
              <Link to="/events?category=sports" className="text-sm text-violet-400">View All &rarr;</Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {sports.map((e) => <EventCard key={e.id} ev={e} />)}
            </div>
            {sports.length === 0 && <p className="text-gray-500">No sports events yet.</p>}
          </section>
        </div>

        <section className="mt-12">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl font-bold">Top Events</h2>
            <Link to="/events" className="rounded-full border border-white/20 px-4 py-1.5 text-sm">View All Events &rarr;</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {top.map((e) => <EventCard key={e.id} ev={e} />)}
          </div>
        </section>

        <section className="mt-14 flex flex-col items-start justify-between gap-4 rounded-2xl border border-violet-500/30 bg-gradient-to-r from-violet-900/60 to-purple-700/30 p-8 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-bold">Discover Your Next Event</h2>
            <p className="text-gray-300">Explore concerts, sports and exciting events happening around you.</p>
          </div>
          <Link to="/events" className="rounded-full bg-gradient-to-r from-violet-600 to-purple-500 px-6 py-3 font-medium">
            Browse Events &rarr;
          </Link>
        </section>
      </div>
    </>
  );
}
