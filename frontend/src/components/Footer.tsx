import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-white/10 py-8">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-sm text-gray-400 md:flex-row">
        <div>
          <p className="text-lg font-bold text-white"><span className="text-violet-400">&#9670;</span> Eventful</p>
          <p>Your gateway to unforgettable experiences.</p>
        </div>
        <div className="flex gap-5">
          <Link to="/">Home</Link>
          <Link to="/events">Events</Link>
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
        </div>
        <p>&copy; 2026 Eventful. All rights reserved.</p>
      </div>
    </footer>
  );
}
