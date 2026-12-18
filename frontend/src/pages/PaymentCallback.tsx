import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api/client";

export default function PaymentCallback() {
  const [params] = useSearchParams();
  const reference = params.get("reference");
  const [msg, setMsg] = useState("Confirming your payment...");

  useEffect(() => {
    if (!reference) return setMsg("No payment reference found");
    api.get(`/payments/verify/${reference}`)
      .then((r) => setMsg(r.data.status === "SUCCESS" ? "Payment successful! Your tickets are ready." : `Payment status: ${r.data.status}`))
      .catch(() => setMsg("We could not confirm the payment. Log in and refresh this page."));
  }, [reference]);

  return (
    <div className="p-16 text-center">
      <h1 className="text-2xl font-bold">{msg}</h1>
      <Link to="/my-tickets" className="mt-6 inline-block text-violet-300">Go to My Tickets</Link>
    </div>
  );
}
