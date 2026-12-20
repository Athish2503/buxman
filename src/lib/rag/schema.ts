export type RagModuleName =
  | 'expenses'
  | 'claims'
  | 'splits'
  | 'fuel'
  | 'trips'
  | 'dining'
  | 'gym'
  | 'watchlist'
  | 'contacts';

export type QueryMetric =
  | 'sum'
  | 'count'
  | 'avg'
  | 'min'
  | 'max'
  | 'top_n'
  | 'list'
  | 'exists'
  | 'compare'
  | 'trend'
  | 'ratio';

export type FilterOp = 'eq' | 'neq' | 'contains' | 'in' | 'gt' | 'gte' | 'lt' | 'lte';

export interface FilterClause {
  field: string;
  op: FilterOp;
  value: string | number | boolean | string[];
}

export interface DateRangeSpec {
  start: string; // yyyy-MM-dd (IST)
  end: string;   // yyyy-MM-dd (IST)
  label: string;
}

export type GroupByField = 'category' | 'vendor' | 'month' | 'week' | 'status' | 'vehicle' | 'contact' | 'cuisine' | 'restaurantName' | 'type' | 'platform';

export interface QueryPlan {
  module: RagModuleName;
  metric: QueryMetric;
  field: string;
  filters: FilterClause[];
  dateRange?: DateRangeSpec;
  groupBy?: GroupByField;
  orderBy?: 'asc' | 'desc';
  limit?: number;
  includeIncome?: boolean;
  grossSpend?: boolean; // if true, include reimbursed expenses in spend
  compareTo?: {
    label: string;
    filters?: FilterClause[];
    dateRange?: DateRangeSpec;
  };
  lookupQuery?: string; // only for fuzzy free-text lookup / notes
}

export interface SchemaFieldDef {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'enum';
  enumValues?: string[];
  synonyms: string[];
}

export interface ModuleSchemaDef {
  module: RagModuleName;
  description: string;
  synonyms: string[];
  defaultField: string;
  fields: Record<string, SchemaFieldDef>;
}

export const RAG_SCHEMA: Record<RagModuleName, ModuleSchemaDef> = {
  expenses: {
    module: 'expenses',
    description: 'Daily spending, income credits, and categorized transactions',
    synonyms: ['expense', 'expenses', 'spend', 'spending', 'spent', 'paid', 'cost', 'transaction', 'transactions', 'kharcha', 'money'],
    defaultField: 'amount',
    fields: {
      amount: { name: 'amount', type: 'number', synonyms: ['amount', 'spend', 'total', 'cost', 'price', 'rupees', 'rs', 'inr', 'kitna'] },
      vendor: { name: 'vendor', type: 'string', synonyms: ['vendor', 'merchant', 'shop', 'store', 'at', 'on', 'place'] },
      category: { name: 'category', type: 'string', synonyms: ['category', 'type', 'bucket'] },
      type: { name: 'type', type: 'enum', enumValues: ['debit', 'credit'], synonyms: ['debit', 'credit', 'income', 'salary', 'refund'] },
      date: { name: 'date', type: 'date', synonyms: ['date', 'when', 'day', 'month', 'year', 'fy', 'quarter'] },
      status: { name: 'status', type: 'enum', enumValues: ['pending', 'approved', 'reimbursed', 'rejected'], synonyms: ['status', 'state'] },
      isReimbursement: { name: 'isReimbursement', type: 'boolean', synonyms: ['reimbursable', 'claim', 'claimable'] },
      tags: { name: 'tags', type: 'string', synonyms: ['tag', 'tags', 'label'] },
      description: { name: 'description', type: 'string', synonyms: ['note', 'notes', 'description', 'memo'] },
      tripId: { name: 'tripId', type: 'string', synonyms: ['trip', 'travel'] },
    },
  },
  claims: {
    module: 'claims',
    description: 'Reimbursement claims and sent claim reports',
    synonyms: ['claim', 'claims', 'reimbursement', 'reimbursements', 'reimbursable', 'reimburse'],
    defaultField: 'amount',
    fields: {
      amount: { name: 'amount', type: 'number', synonyms: ['amount', 'total', 'value'] },
      vendor: { name: 'vendor', type: 'string', synonyms: ['vendor', 'merchant'] },
      category: { name: 'category', type: 'string', synonyms: ['category'] },
      status: { name: 'status', type: 'enum', enumValues: ['pending', 'approved', 'reimbursed', 'rejected', 'unpaid'], synonyms: ['status', 'pending', 'approved', 'reimbursed', 'rejected', 'unpaid', 'open'] },
      date: { name: 'date', type: 'date', synonyms: ['date', 'month', 'quarter'] },
    },
  },
  splits: {
    module: 'splits',
    description: 'Shared bills and friend IOU balances (who owes whom)',
    synonyms: ['split', 'splits', 'iou', 'ious', 'owe', 'owed', 'owes', 'borrow', 'lent', 'udhar'],
    defaultField: 'netBalance',
    fields: {
      netBalance: { name: 'netBalance', type: 'number', synonyms: ['balance', 'amount', 'owe', 'owed'] },
      contact: { name: 'contact', type: 'string', synonyms: ['friend', 'person', 'who', 'contact', 'with'] },
      direction: { name: 'direction', type: 'enum', enumValues: ['owed_to_you', 'you_owe'], synonyms: ['owed to me', 'owes me', 'i owe'] },
      date: { name: 'date', type: 'date', synonyms: ['date', 'when'] },
    },
  },
  fuel: {
    module: 'fuel',
    description: 'Garage fuel refills, liters, odometer, and km/L mileage',
    synonyms: ['fuel', 'petrol', 'diesel', 'cng', 'mileage', 'economy', 'km/l', 'odometer', 'garage', 'refill', 'tank'],
    defaultField: 'totalCost',
    fields: {
      totalCost: { name: 'totalCost', type: 'number', synonyms: ['cost', 'spend', 'amount', 'price'] },
      liters: { name: 'liters', type: 'number', synonyms: ['liters', 'litres', 'volume', 'fuel'] },
      economy: { name: 'economy', type: 'number', synonyms: ['economy', 'mileage', 'average', 'km/l', 'kmpl'] },
      odometer: { name: 'odometer', type: 'number', synonyms: ['odometer', 'odo', 'km'] },
      station: { name: 'station', type: 'string', synonyms: ['station', 'pump', 'bunk'] },
      vehicle: { name: 'vehicle', type: 'string', synonyms: ['vehicle', 'car', 'bike'] },
      date: { name: 'date', type: 'date', synonyms: ['date', 'when'] },
    },
  },
  trips: {
    module: 'trips',
    description: 'Group travel trips, participants, and trip budgets',
    synonyms: ['trip', 'trips', 'travel', 'vacation', 'holiday', 'tour'],
    defaultField: 'totalSpent',
    fields: {
      totalSpent: { name: 'totalSpent', type: 'number', synonyms: ['spent', 'total', 'cost', 'budget'] },
      name: { name: 'name', type: 'string', synonyms: ['trip', 'destination', 'name'] },
      status: { name: 'status', type: 'enum', enumValues: ['active', 'settled'], synonyms: ['status', 'active', 'settled'] },
      date: { name: 'date', type: 'date', synonyms: ['date', 'when'] },
    },
  },
  dining: {
    module: 'dining',
    description: 'Restaurant visits, dishes, cuisines, and ratings',
    synonyms: ['dining', 'restaurant', 'restaurants', 'dish', 'dishes', 'cuisine', 'ate', 'eat', 'meal', 'cafe'],
    defaultField: 'overallRating',
    fields: {
      overallRating: { name: 'overallRating', type: 'number', synonyms: ['rating', 'stars', 'score', 'best', 'top'] },
      restaurantName: { name: 'restaurantName', type: 'string', synonyms: ['restaurant', 'place', 'spot', 'cafe', 'at'] },
      cuisine: { name: 'cuisine', type: 'string', synonyms: ['cuisine', 'type'] },
      priceRange: { name: 'priceRange', type: 'enum', enumValues: ['budget', 'mid', 'premium', 'luxury'], synonyms: ['price', 'budget', 'expensive', 'cheap'] },
      dishes: { name: 'dishes', type: 'string', synonyms: ['dish', 'dishes', 'ate', 'had', 'ordered', 'food'] },
      isRecommendation: { name: 'isRecommendation', type: 'boolean', synonyms: ['recommend', 'recommendation', 'recommendations', 'saved', 'try'] },
      date: { name: 'date', type: 'date', synonyms: ['date', 'when'] },
    },
  },
  gym: {
    module: 'gym',
    description: 'Workouts, exercises, duration, and training volume',
    synonyms: ['gym', 'workout', 'workouts', 'exercise', 'exercises', 'training', 'fitness', 'session', 'sessions'],
    defaultField: 'durationMinutes',
    fields: {
      durationMinutes: { name: 'durationMinutes', type: 'number', synonyms: ['duration', 'minutes', 'time', 'long'] },
      totalVolumeKg: { name: 'totalVolumeKg', type: 'number', synonyms: ['volume', 'weight', 'kg', 'lifted'] },
      name: { name: 'name', type: 'string', synonyms: ['workout', 'routine', 'split'] },
      date: { name: 'date', type: 'date', synonyms: ['date', 'when'] },
    },
  },
  watchlist: {
    module: 'watchlist',
    description: 'Movies and series to watch, currently watching, or watched',
    synonyms: ['watchlist', 'watch', 'movie', 'movies', 'series', 'show', 'shows', 'film', 'films', 'media'],
    defaultField: 'rating',
    fields: {
      rating: { name: 'rating', type: 'number', synonyms: ['rating', 'stars', 'score'] },
      title: { name: 'title', type: 'string', synonyms: ['title', 'name'] },
      type: { name: 'type', type: 'enum', enumValues: ['movie', 'series'], synonyms: ['movie', 'series', 'show'] },
      status: { name: 'status', type: 'enum', enumValues: ['to_watch', 'watching', 'watched'], synonyms: ['status', 'watching', 'watched', 'next', 'queue'] },
      platform: { name: 'platform', type: 'string', synonyms: ['platform', 'netflix', 'prime', 'hotstar', 'disney', 'appletv'] },
      genres: { name: 'genres', type: 'string', synonyms: ['genre', 'genres', 'sci-fi', 'action', 'comedy', 'thriller', 'drama', 'horror', 'romance'] },
      recommendedBy: { name: 'recommendedBy', type: 'string', synonyms: ['recommended by', 'suggested by', 'friend'] },
    },
  },
  contacts: {
    module: 'contacts',
    description: 'Friends and people in splits and trips',
    synonyms: ['contact', 'contacts', 'friend', 'friends', 'people'],
    defaultField: 'name',
    fields: {
      name: { name: 'name', type: 'string', synonyms: ['name', 'friend', 'person'] },
    },
  },
};

const VALID_MODULES = new Set<string>(Object.keys(RAG_SCHEMA));
const VALID_METRICS = new Set<QueryMetric>([
  'sum', 'count', 'avg', 'min', 'max', 'top_n', 'list', 'exists', 'compare', 'trend', 'ratio',
]);
const VALID_OPS = new Set<FilterOp>(['eq', 'neq', 'contains', 'in', 'gt', 'gte', 'lt', 'lte']);

export function validateQueryPlan(raw: unknown): raw is QueryPlan {
  if (!raw || typeof raw !== 'object') return false;
  const p = raw as Partial<QueryPlan>;
  if (!p.module || !VALID_MODULES.has(p.module)) return false;
  if (!p.metric || !VALID_METRICS.has(p.metric)) return false;
  if (!p.field || typeof p.field !== 'string') return false;
  if (!Array.isArray(p.filters)) return false;
  for (const f of p.filters) {
    if (!f || typeof f !== 'object') return false;
    if (typeof f.field !== 'string' || !VALID_OPS.has(f.op)) return false;
  }
  if (p.dateRange) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.dateRange.start) || !/^\d{4}-\d{2}-\d{2}$/.test(p.dateRange.end)) {
      return false;
    }
  }
  return true;
}
