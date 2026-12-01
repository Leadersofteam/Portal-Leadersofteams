/** Dane startowe trybu edycji (PD3) — kształt zgodny z PATCH /listings/:id. */
export interface ListingInitial {
  id: string;
  slug: string;
  title: string;
  industryId: string;
  description: string;
  tags: string[];
  packages: Array<{
    tier: 'BASIC' | 'STANDARD' | 'PREMIUM';
    name: string;
    priceDeclared: number;
    scope: string;
    deliveryDays: number;
  }>;
  imageFileIds: string[];
}
