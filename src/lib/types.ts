export type Area = "batu" | "bumiaji" | "junrejo";
export type RentalMode = "nightly" | "hourly" | "both";

export type PublicVilla = {
  id: string;
  slug: string;
  name: string;
  area: Area;
  village: string | null;
  description: string | null;
  latitude: number | null;
  longitude: number | null;
  rental_mode: RentalMode;
  price_weekday: number | null;
  price_weekend: number | null;
  price_hourly: number | null;
  min_hours: number | null;
  open_time: string | null;
  close_time: string | null;
  capacity: number;
  bedrooms: number;
  bathrooms: number;
  rules: string | null;
  relation: "owner" | "manager";
  has_nib: boolean;
  calendar_confirmed_at: string | null;
  owner_verified: boolean;
  verified_bank_name: string | null;
  display_priority: number;
  cover_path: string | null;
  rating_avg: number | null;
  rating_count: number;
};

export type VillaPhoto = { id: string; storage_path: string; alt_text: string | null; is_cover: boolean };
export type Facility = { id: number; slug: string; name: string; icon: string | null };
export type SpecialPrice = {
  start_date: string;
  end_date: string;
  price_nightly: number | null;
  price_hourly: number | null;
  label: string | null;
};
export type BookedSlot = { date: string; start_time: string | null; end_time: string | null };

export type VillaReview = { id: string; display_name: string; rating: number; body: string | null; stay_date: string; owner_reply: string | null; submitted_at: string };
