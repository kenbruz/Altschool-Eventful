import axios from "axios";

export const api = axios.create({ baseURL: (import.meta.env.VITE_API_URL || "http://localhost:4000") + "/api" });

// Attach the login token (if any) to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export type EventItem = {
  id: string;
  title: string;
  venue: string;
  city: string;
  startsAt: string;
  priceKobo: number;
  imageUrl: string | null;
  isFeatured: boolean;
  ticketsSold: number;
  category: { name: string; slug: string };
};

export const naira = (kobo: number) => "\u20A6" + (kobo / 100).toLocaleString("en-NG");

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// Used when an event has no image.
export const fallbackImage =
  "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=600&q=70";
