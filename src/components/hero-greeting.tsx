"use client";

import { useEffect, useState } from "react";
import { getGreeting } from "@/lib/greeting";

export default function HeroGreeting({ initial }: { initial: string }) {
  // Start from the server's greeting so hydration matches, then keep it current.
  const [greeting, setGreeting] = useState(initial);

  useEffect(() => {
    const update = () => setGreeting(getGreeting());
    update();
    const id = window.setInterval(update, 60_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <>
      <h1 className="home-greeting">{greeting}</h1>
      <p className="home-greeting-sub">It&rsquo;s currently</p>
    </>
  );
}
