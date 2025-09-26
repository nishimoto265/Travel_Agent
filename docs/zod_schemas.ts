import { z } from 'zod';

// Shared primitives
export const IsoDateTimeString = z.string().min(1, 'ISO8601 string expected');
export const IsoDateString = z.string().min(1, 'ISO8601 date expected');

// Domain models
export const TimeWindowSchema = z.object({
  start: IsoDateTimeString,
  end: IsoDateTimeString,
});

export const PlaceSchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  address: z.string(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  url: z.string().url().optional(),
  phone: z.string().optional(),
});

export const PersonSchema = z.object({
  name: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
});

export const DiningNeedsSchema = z.object({
  privateRoom: z.boolean().optional(),
  smoking: z.boolean().optional(),
  allergies: z.array(z.string()).optional(),
});

export const DiningIntentSchema = z.object({
  area: z.string().optional(),
  genre: z.string().optional(),
  budget: z.number().optional(),
  date: IsoDateString.optional(),
  durationMin: z.number().optional(),
  people: z.number().optional(),
  needs: DiningNeedsSchema.optional(),
});

export const DiningReservationSchema = z.object({
  place: PlaceSchema,
  at: TimeWindowSchema,
  people: z.number(),
  name: z.string(),
  phone: z.string(),
  notes: z.string().optional(),
  confirmation: z
    .object({
      number: z.string().optional(),
      policy: z.string().optional(),
    })
    .optional(),
});

export const RideIntentSchema = z.object({
  pickup: PlaceSchema,
  dropoff: PlaceSchema,
  departAt: IsoDateTimeString.optional(),
  passengers: z.number().optional(),
  notes: z.string().optional(),
});

export const RideEstimateSchema = z.object({
  distanceText: z.string().optional(),
  durationText: z.string().optional(),
});

export const RideDeepLinkSchema = z.object({
  url: z.string().url(),
  productId: z.string().optional(),
  est: RideEstimateSchema.optional(),
});

export const ExpenseItemSchema = z.object({
  date: IsoDateString,
  merchant: z.enum(['Uber', 'Restaurant']),
  amount: z.number(),
  currency: z.enum(['JPY', 'USD']),
  category: z.string(),
  memo: z.string().optional(),
  receiptUrl: z.string().url().optional(),
  meta: z.unknown().optional(),
});

export const PolicyResultSchema = z.object({
  ok: z.boolean(),
  reasons: z.array(z.string()).optional(),
  severity: z.enum(['info', 'warn', 'block']).optional(),
});

// Tool interfaces
export const SearchRestaurantsInputSchema = z.object({
  area: z.string(),
  genre: z.string(),
  limit: z.number().int().positive().max(20).optional(),
  budget: z.number().optional(),
  features: z
    .object({
      privateRoom: z.boolean().optional(),
      smoking: z.boolean().optional(),
    })
    .optional(),
});

export const SearchRestaurantsOutputSchema = z.object({
  restaurants: z.array(PlaceSchema),
});

export const CheckCalAvailabilityInputSchema = z.object({
  candidateWindows: z.array(TimeWindowSchema).min(1),
  calendarId: z.string().optional(),
  timeZone: z.string().optional(),
});

export const CheckCalAvailabilityOutputSchema = z.object({
  available: z.array(TimeWindowSchema),
});

export const CallAndBookRestaurantInputSchema = z.object({
  place: PlaceSchema,
  wish: DiningIntentSchema.extend({
    at: TimeWindowSchema,
    people: z.number(),
    reserver: PersonSchema,
  }),
  scriptHints: z
    .object({
      allergies: z.array(z.string()).optional(),
      privateRoom: z.boolean().optional(),
      budget: z.number().optional(),
    })
    .optional(),
  retry: z
    .object({
      max: z.number().int().min(0).max(5).default(2),
      intervalSec: z.number().int().min(10).max(900).default(300),
    })
    .optional(),
});

export const CallAndBookRestaurantOutputSchema = z.object({
  ok: z.boolean(),
  reservation: DiningReservationSchema.optional(),
  callLog: z.object({
    recordingUrl: z.string().url().optional(),
    transcript: z.string().optional(),
    notes: z.string().optional(),
    attempts: z.number().int().min(1),
  }),
});

export const CreateCalendarEventInputSchema = z.object({
  title: z.string(),
  at: TimeWindowSchema,
  location: z.string().optional(),
  attendees: z.array(PersonSchema).optional(),
  description: z.string().optional(),
  calendarId: z.string().optional(),
  timeZone: z.string().optional(),
});

export const CreateCalendarEventOutputSchema = z.object({
  eventId: z.string(),
  htmlLink: z.string().url(),
});

export const BuildUberDeepLinkInputSchema = z.object({
  pickup: PlaceSchema,
  dropoff: PlaceSchema,
  productId: z.string().optional(),
  departAt: IsoDateTimeString.optional(),
});

export const BuildUberDeepLinkOutputSchema = RideDeepLinkSchema;

export const EtaEstimateInputSchema = z.object({
  pickup: PlaceSchema,
  dropoff: PlaceSchema,
  departAt: IsoDateTimeString.optional(),
});

export const EtaEstimateOutputSchema = RideEstimateSchema;

export const ReceiptParseInputSchema = z.object({
  source: z.enum(['gmail', 'upload']),
  payload: z.unknown(),
});

export const ReceiptParseOutputSchema = z.object({
  items: z.array(ExpenseItemSchema),
  raw: z.unknown().optional(),
});

export const PolicyCheckInputSchema = z.object({
  item: ExpenseItemSchema,
  rules: z.object({
    taxiAfter: IsoDateTimeString.optional(),
    taxiMaxJPY: z.number().optional(),
    diningMaxJPY: z.number().optional(),
    requireEventLink: z.boolean().optional(),
  }),
});

export const PolicyCheckOutputSchema = z.object({
  result: PolicyResultSchema,
});

export const ExpenseCsvInputSchema = z.object({
  rows: z.array(ExpenseItemSchema),
});

export const ExpenseCsvOutputSchema = z.object({
  filename: z.string(),
  csv: z.string(),
});

export type TimeWindow = z.infer<typeof TimeWindowSchema>;
export type Place = z.infer<typeof PlaceSchema>;
export type DiningIntent = z.infer<typeof DiningIntentSchema>;
export type DiningReservation = z.infer<typeof DiningReservationSchema>;
export type RideIntent = z.infer<typeof RideIntentSchema>;
export type RideDeepLink = z.infer<typeof RideDeepLinkSchema>;
export type ExpenseItem = z.infer<typeof ExpenseItemSchema>;
export type PolicyResult = z.infer<typeof PolicyResultSchema>;
