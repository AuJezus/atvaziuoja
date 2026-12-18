import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { namesAnotherPlace, rankServedFirst } from "@/lib/address-search";

/**
 * Debounced type-ahead, so a real user fires a handful of calls per address.
 * The budget protects the paid postit.lt quota behind this proxy.
 */
const RATE_RULES = [
  { limit: 30, windowMs: 60_000 },
  { limit: 300, windowMs: 60 * 60_000 },
];

const MAX_QUERY_LENGTH = 120;

export type AddressSuggestion = {
  id: string;
  addressText: string;
  street?: string | null;
  building?: string | null;
  flat?: string | null;
  postCode?: string | null;
  city?: string | null;
  municipality?: string | null;
  lat?: number | null;
  lon?: number | null;
};

type PostitResult = {
  address?: string | null;
  address_text?: string | null;
  street?: string | null;
  address_number?: string | null;
  flat_nr?: string | null;
  address_post_code?: string | null;
  location_title_nominative?: string | null;
  municipality_title?: string | null;
  address_location?: { lat?: number; lon?: number } | null;
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().slice(0, MAX_QUERY_LENGTH);

  if (q.length < 3) {
    return NextResponse.json({ suggestions: [] as AddressSuggestion[] });
  }

  // Counted only for queries that would actually reach postit.lt.
  const limited = rateLimit(request, "address", RATE_RULES);
  if (limited) return limited;

  const key = process.env.POSTIT_API_KEY?.trim();
  if (!key) {
    // Dev fallback so the UI is testable without a key.
    // Typing another city's name gives an address there, so the "not in your
    // city yet" path can be tried locally too.
    const lower = q.toLowerCase();
    const place = lower.includes("kaun")
      ? { city: "Kaunas", municipality: "Kauno m. sav." }
      : lower.includes("klaip")
        ? { city: "Klaipėda", municipality: "Klaipėdos m. sav." }
        : { city: "Vilnius", municipality: "Vilniaus m. sav." };
    const suggestions: AddressSuggestion[] = [
      {
        id: "demo-1",
        addressText: `${q}, ${place.city}`,
        street: q,
        ...place,
        lat: 54.6872,
        lon: 25.2797,
      },
      {
        id: "demo-2",
        addressText: `${q} 1, ${place.city}`,
        street: q,
        building: "1",
        ...place,
        lat: 54.6892,
        lon: 25.2797,
      },
    ];
    return NextResponse.json({ suggestions, demo: true });
  }

  try {
    // The registry answers in alphabetical order of towns, so a bare
    // "gedimino 9" fills the list with villages and never reaches Vilnius.
    // We only serve Vilnius: ask for the Vilnius address first, and fall back
    // to the whole country when that finds nothing (or a town was typed).
    const biased = !namesAnotherPlace(q);
    let rows = await searchPostit(key, biased ? `${q} Vilnius` : q);
    if (rows === null) {
      return NextResponse.json(
        { error: "addressLookupFailed", suggestions: [] },
        { status: 502 },
      );
    }
    if (biased && rows.length === 0) {
      rows = (await searchPostit(key, q)) ?? [];
    }

    const suggestions: AddressSuggestion[] = rankServedFirst(
      rows.map((row, index) => ({
        id: `${row.address_text ?? row.address ?? q}-${index}`,
        addressText: row.address_text ?? row.address ?? q,
        street: row.street ?? null,
        building: row.address_number ?? null,
        flat: row.flat_nr ?? null,
        postCode: row.address_post_code ?? null,
        city: row.location_title_nominative ?? "Vilnius",
        municipality: row.municipality_title ?? null,
        lat: row.address_location?.lat ?? null,
        lon: row.address_location?.lon ?? null,
      })),
    );

    return NextResponse.json({ suggestions });
  } catch {
    return NextResponse.json(
      { error: "addressLookupFailed", suggestions: [] },
      { status: 502 },
    );
  }
}

/** One postit.lt lookup; null when the service itself failed. */
async function searchPostit(
  key: string,
  term: string,
): Promise<PostitResult[] | null> {
  const url = new URL("https://api.postit.lt/v5/");
  url.searchParams.set("key", key);
  url.searchParams.set("term", term);
  url.searchParams.set("limit", "8");

  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
    next: { revalidate: 0 },
  });
  if (!res.ok) return null;

  const data = (await res.json()) as { data?: PostitResult[] };
  return Array.isArray(data.data) ? data.data : [];
}
