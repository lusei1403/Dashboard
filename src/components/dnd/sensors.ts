"use client";

import { AutoScrollActivator, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";

/**
 * Maus: Ziehen startet nach 4 px Bewegung.
 * Touch: kurz gedrückt halten (180 ms), dann ziehen – normales Wischen scrollt weiter.
 */
export function useDndSensors() {
  return useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );
}

/** Kurzes Vibrieren beim Aufnehmen (wo unterstützt). */
export function haptic() {
  try {
    navigator.vibrate?.(10);
  } catch {
    /* egal */
  }
}

/**
 * Automatisches Scrollen beim Ziehen: richtet sich nach dem Finger/Zeiger
 * (nicht nach der Karte) und startet erst nahe am Bildschirmrand.
 */
export const AUTO_SCROLL = {
  activator: AutoScrollActivator.Pointer,
  threshold: { x: 0.12, y: 0.12 },
  acceleration: 8,
  // Ablage-Listen (Trays) nie automatisch scrollen – nur Seite und Spalten
  canScroll: (el: Element) => !el.closest("[data-no-autoscroll]"),
};
