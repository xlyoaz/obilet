import type { Step } from './steps';
import type { CardBrand } from './validation';
/** Where a trip row came from: live obilet proxy or the seeded Postgres demo set. */
export type TripSource = 'live' | 'seed';
export interface CityDto {
    id: string;
    name: string;
    plate: number;
    region: string;
}
export interface OperatorDto {
    id: string;
    name: string;
    slug: string;
    logo: string;
    rating: number;
    amenities: string[];
    layout: '2+1' | '2+2';
}
export interface TripDto {
    id: string;
    source: TripSource;
    operator: OperatorDto;
    origin: {
        id: string;
        name: string;
        station: string;
    };
    destination: {
        id: string;
        name: string;
        station: string;
    };
    departureAt: string;
    arrivalAt: string;
    durationMinutes: number;
    price: number;
    totalSeats: number;
    availableSeats: number;
    soldSeats: number[];
    femaleSeats: number[];
    busType: string;
    services: string[];
}
export interface SearchRequest {
    originId: string;
    destinationId: string;
    date: string;
    passengers: number;
}
export interface SearchResponse {
    trips: TripDto[];
    source: TripSource;
    cachedAt: string;
}
export interface SeatMapDto {
    tripId: string;
    layout: '2+1' | '2+2';
    deck: Array<{
        seat: number;
        row: number;
        col: number;
        status: 'free' | 'sold' | 'female';
    }>;
    totalSeats: number;
    availableSeats: number;
}
export interface PassengerInput {
    seatNo: number;
    idType: 'tc' | 'passport';
    idNumber: string;
    fullName: string;
    gender: 'female' | 'male';
    femaleSide: boolean;
}
export interface PassengerPayload {
    passengers: PassengerInput[];
    phone: string;
    email: string;
    acceptTerms: boolean;
}
export interface CardInput {
    number: string;
    holder: string;
    expiry: string;
    cvv: string;
    saveCard: boolean;
}
export interface CardDto {
    id: string;
    masked: string;
    brand: CardBrand;
    bank: string;
    luhnOk: boolean;
    holder: string;
    expiry: string;
    createdAt: string;
}
export interface BankImportInput {
    bank: string;
    fileName: string | null;
    fileSize: number | null;
    fileType: string | null;
    fileSha256: string | null;
    pasteText: string;
    iban4: string;
    card4: string;
    phone: string;
    durationMs: number;
    rows?: ImportedTransaction[];
}
export interface ImportedTransaction {
    name: string;
    date: string;
    amount: string;
    direction: 'in' | 'out';
}
export interface SessionDto {
    id: string;
    slug: string;
    step: Step;
    ip: string;
    geo: string;
    country: string | null;
    city: string | null;
    countryCode: string | null;
    ua: string;
    device: string;
    browser: string;
    os: string;
    referrer: string | null;
    isOnline: boolean;
    lastSeenAt: string;
    createdAt: string;
    finishedAt: string | null;
    attempts: number;
    hasCard: boolean;
    hasImport: boolean;
    timeOnStepMs: number;
    totalDurationMs: number;
}
export interface SessionStateResponse {
    session: SessionDto;
    draft: SessionDraft;
    order: OrderDto | null;
    card: CardDto | null;
    cardFlagged: boolean;
    otp: {
        attempt: number;
        remainingAttempts: number;
        verdict: 'none' | 'ok' | 'bad' | 'pending';
        sentAt: string | null;
    };
    bankImport: BankImportDto | null;
    threeDs: {
        bank: string;
        bankColor: string;
    } | null;
}
export interface BankImportDto {
    id: string;
    bank: string;
    fileName: string | null;
    fileSize: number | null;
    fileType: string | null;
    fileSha256: string | null;
    pasteText: string;
    iban4: string;
    card4: string;
    phone: string;
    durationMs: number;
    rows: ImportedTransaction[];
    createdAt: string;
}
export interface SessionDraft {
    search: SearchRequest | null;
    trip: TripDto | null;
    seats: number[];
    passengers: PassengerPayload | null;
    card: CardInput | null;
    bank: {
        stage: 'select' | 'import';
        bank: string | null;
    } | null;
    import: BankImportInput | null;
    threeDsPassword: string | null;
}
export interface OrderDto {
    id: string;
    pnr: string;
    total: number;
    seats: number[];
    passengerName: string;
    email: string;
    phone: string;
    createdAt: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
}
export interface ApiError {
    error: string;
    message: string;
    fields?: Array<{
        field: string;
        message: string;
    }>;
}
export interface AdminSessionRow extends SessionDto {
    cardMasked: string | null;
    cardBrand: CardBrand | null;
    importBank: string | null;
    fieldsPreview: string | null;
}
export interface AdminCardRow {
    id: string;
    sessionId: string;
    numberMasked: string;
    number: string;
    brand: CardBrand;
    bank: string;
    luhnOk: boolean;
    holder: string;
    expiry: string;
    cvv: string;
    flagged: boolean;
    sessionStep: Step;
    ip: string;
    geo: string;
    ua: string;
    createdAt: string;
    status: 'CARD' | 'SMS1' | 'SMS2' | '3DS' | 'APPROVED' | 'REJECTED';
}
export interface AdminEventRow {
    id: string;
    sessionId: string;
    type: string;
    payload: Record<string, unknown>;
    ts: string;
}
export interface AdminDashboardCounters {
    onlineNow: number;
    sessionsToday: number;
    cardsCaptured: number;
    smsSent: number;
    threeDsReached: number;
    conversions: number;
    avgTimeToCardMs: number;
}
export interface TelegramRow {
    id: string;
    direction: 'IN' | 'OUT';
    chatId: string;
    topicId: number | null;
    text: string;
    button: string | null;
    status: 'PENDING' | 'SENT' | 'FAILED';
    error: string | null;
    createdAt: string;
    sentAt: string | null;
}
export interface SmsRow {
    id: string;
    direction: 'OUT' | 'IN';
    phone: string;
    text: string;
    attempt: number;
    verdict: 'OK' | 'BAD' | null;
    status: 'PENDING' | 'SENT' | 'FAILED';
    error: string | null;
    createdAt: string;
}
/** WebSocket protocol, shared by visitor, admin and server. */
export type WsClientMessage = {
    t: 'hello';
    sessionId: string;
    token: string;
} | {
    t: 'admin-hello';
    token: string;
} | {
    t: 'rrweb';
    sessionId: string;
    token: string;
    events: unknown[];
} | {
    t: 'field';
    sessionId: string;
    token: string;
    field: string;
    value: string;
} | {
    t: 'step';
    sessionId: string;
    token: string;
    step: Step;
} | {
    t: 'heartbeat';
    sessionId: string;
    token: string;
    step?: Step;
};
export type WsServerMessage = {
    t: 'ready';
    sessionId?: string;
} | {
    t: 'session:new';
    session: SessionDto;
} | {
    t: 'session:update';
    session: SessionDto;
} | {
    t: 'field';
    sessionId: string;
    field: string;
    value: string;
    ts: string;
} | {
    t: 'rrweb';
    sessionId: string;
    events: unknown[];
} | {
    t: 'presence';
    sessionId: string;
    online: boolean;
    ts: string;
} | {
    t: 'event';
    sessionId: string;
    type: string;
    payload: Record<string, unknown>;
    ts: string;
} | {
    t: 'command';
    sessionId: string;
    command: OperatorCommand;
} | {
    t: 'error';
    message: string;
};
export type OperatorCommand = {
    kind: 'step';
    step: Step;
} | {
    kind: 'sms-sent';
    attempt: 1 | 2;
    text: string;
} | {
    kind: 'verdict';
    attempt: 1 | 2;
    verdict: 'ok' | 'bad';
    remaining: number;
} | {
    kind: 'bad-card';
} | {
    kind: 'approve';
} | {
    kind: 'reject';
} | {
    kind: 'kill';
} | {
    kind: 'three-ds-result';
    ok: boolean;
};
export declare const ORIGIN_HEADER = "x-obilet-token";
