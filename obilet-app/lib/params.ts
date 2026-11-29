export interface TripParams {
  originId?: string;
  destinationId?: string;
  date?: string;
  passengers?: number;
  trip?: string;
}

function first(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export function searchParamsToTripParams(
  searchParams: Record<string, string | string[] | undefined>,
): TripParams {
  const passengersRaw = Number(first(searchParams.p));
  return {
    originId: first(searchParams.o),
    destinationId: first(searchParams.d),
    date: first(searchParams.date),
    passengers: Number.isFinite(passengersRaw) && passengersRaw >= 1 && passengersRaw <= 4 ? passengersRaw : undefined,
    trip: first(searchParams.trip),
  };
}
