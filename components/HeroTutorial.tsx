"use client";
/** "Tutorial" button for the home hero: starts the click-through tour (components/Tour.tsx) on the real pages. */
import { startTour } from "./Tour";

export function HeroTutorial() {
  return (
    <button type="button" className="btn-glass" onClick={startTour}>
      Tutorial
    </button>
  );
}
