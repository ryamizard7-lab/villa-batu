import {
  Bus, Car, CookingPot, Flame, MapPin, MicVocal, Mountain, Presentation, ShowerHead,
  ThermometerSun, Trees, Tv, Waves, Wifi, Check, type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  waves: Waves, "thermometer-sun": ThermometerSun, flame: Flame, "mic-vocal": MicVocal, wifi: Wifi,
  "cooking-pot": CookingPot, "shower-head": ShowerHead, car: Car, bus: Bus, mountain: Mountain,
  trees: Trees, presentation: Presentation, tv: Tv, "map-pin": MapPin,
};

export function FacilityIcon({ name, className }: { name: string | null; className?: string }) {
  const Icon = (name && ICONS[name]) || Check;
  return <Icon className={className} aria-hidden />;
}
