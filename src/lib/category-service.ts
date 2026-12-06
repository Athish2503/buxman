import { 
  Plane, Utensils, Package, Bed, Car, PartyPopper, Phone, 
  GraduationCap, Home, Heart, Shirt, MoreHorizontal,
  LucideIcon, ShoppingBag, Coffee, CarTaxiFront, 
  Briefcase, Gift, Wrench, Zap, Shield, HelpCircle,
  Smartphone, Laptop, Tv, Headset, Gamepad2,
  Dumbbell, Bike, Dog, Cat, Baby,
  Flame, Droplets, Lightbulb, Wifi,
  Ticket, Camera, Music, Book, Newspaper,
  CreditCard, Banknote, Landmark, Wallet,
  Trophy, Star, Crown, Ghost,
  Apple, Pizza, Beer, Wine, IceCream,
  Activity, Pill, Stethoscope,
  Scissors, Brush, Palette,
  // Food & Dining
  Cake, Soup, Popcorn, Cookie, GlassWater, Croissant, ChefHat,
  // Travel & Commute
  Train, Bus, Ship, MapPin, Compass, Anchor, Fuel, Luggage, Route,
  // Supplies & Personal
  Hammer, Paintbrush, Tag, Gem, Sparkles, Smile, Bath, Footprints, Glasses, Clock, HeartPulse,
  // Bills & Utilities
  Plug, ShowerHead, Trash2, Umbrella, TreePine, Flower, Trees,
  // Finance & Business
  PiggyBank, TrendingUp, TrendingDown, Receipt, Percent, Scale, FileText, ClipboardList, Calculator,
  // Health & Family
  Brain, Users, User,
  // Entertainment & General
  Clapperboard, Mic, Projector, Radio, Globe, Sun, Moon, Cloud, Lock, Unlock, Info
} from 'lucide-react';
import { ExpenseCategory } from '@/types/expense';
import { storageEngine } from './storage-engine';

export interface CategoryDefinition {
  id: string;
  label: string;
  iconName: string;
  color: string;
  bgColor: string;
  gradientFrom: string;
  gradientTo: string;
  description: string;
  isVisible: boolean;
  isSystem?: boolean;
}

export const iconMap: Record<string, LucideIcon> = {
  Plane, Utensils, Package, Bed, Car, PartyPopper, Phone, 
  GraduationCap, Home, Heart, Shirt, MoreHorizontal,
  ShoppingBag, Coffee, CarTaxiFront, Briefcase, Gift, 
  Wrench, Zap, Shield, HelpCircle,
  Smartphone, Laptop, Tv, Headset, Gamepad2,
  Dumbbell, Bike, Dog, Cat, Baby,
  Flame, Droplets, Lightbulb, Wifi,
  Ticket, Camera, Music, Book, Newspaper,
  CreditCard, Banknote, Landmark, Wallet,
  Trophy, Star, Crown, Ghost,
  Apple, Pizza, Beer, Wine, IceCream,
  Activity, Pill, Stethoscope,
  Scissors, Brush, Palette,
  // Food & Dining
  Cake, Soup, Popcorn, Cookie, GlassWater, Croissant, ChefHat,
  // Travel & Commute
  Train, Bus, Ship, MapPin, Compass, Anchor, Fuel, Luggage, Route,
  // Supplies & Personal
  Hammer, Paintbrush, Tag, Gem, Sparkles, Smile, Bath, Footprints, Glasses, Clock, HeartPulse,
  // Bills & Utilities
  Plug, ShowerHead, Trash2, Umbrella, TreePine, Flower, Trees,
  // Finance & Business
  PiggyBank, TrendingUp, TrendingDown, Receipt, Percent, Scale, FileText, ClipboardList, Calculator,
  // Health & Family
  Brain, Users, User,
  // Entertainment & General
  Clapperboard, Mic, Projector, Radio, Globe, Sun, Moon, Cloud, Lock, Unlock, Info
};

export const CATEGORY_HEX_PALETTE = {
  food: '#E9A13B',
  transport: '#6567E9',
  shopping: '#43A85B',
  entertainment: '#D65BC9',
  bills: '#9255D8',
  health: '#39AFA1',
  travel: '#479BCB',
  vehicle: '#657FAD',
  personal: '#DB8C83',
} as const;

const DEFAULT_CATEGORIES: CategoryDefinition[] = [
  {
    id: 'travel',
    label: 'Travel',
    iconName: 'Plane',
    color: 'text-[#479BCB]',
    bgColor: 'bg-[#479BCB]/12',
    gradientFrom: '#479BCB',
    gradientTo: '#3986B5',
    description: 'Flights, trains, taxis',
    isVisible: true,
    isSystem: true
  },
  {
    id: 'meals',
    label: 'Meals & Dining',
    iconName: 'Utensils',
    color: 'text-[#E9A13B]',
    bgColor: 'bg-[#E9A13B]/12',
    gradientFrom: '#E9A13B',
    gradientTo: '#D48A24',
    description: 'Breakfast, lunch, dinner',
    isVisible: true,
    isSystem: true
  },
  {
    id: 'groceries',
    label: 'Groceries',
    iconName: 'ShoppingBag',
    color: 'text-[#43A85B]',
    bgColor: 'bg-[#43A85B]/12',
    gradientFrom: '#43A85B',
    gradientTo: '#358E4A',
    description: 'Supermarkets, provisions, daily essentials',
    isVisible: true,
    isSystem: true
  },
  {
    id: 'supplies',
    label: 'Shopping & Supplies',
    iconName: 'Package',
    color: 'text-[#43A85B]',
    bgColor: 'bg-[#43A85B]/12',
    gradientFrom: '#43A85B',
    gradientTo: '#358E4A',
    description: 'Stationery, equipment, retail',
    isVisible: true,
    isSystem: true
  },
  {
    id: 'accommodation',
    label: 'Accommodation',
    iconName: 'Bed',
    color: 'text-[#657FAD]',
    bgColor: 'bg-[#657FAD]/12',
    gradientFrom: '#657FAD',
    gradientTo: '#4E6794',
    description: 'Hotels, lodging',
    isVisible: true,
    isSystem: true
  },
  {
    id: 'transportation',
    label: 'Transportation',
    iconName: 'Car',
    color: 'text-[#6567E9]',
    bgColor: 'bg-[#6567E9]/12',
    gradientFrom: '#6567E9',
    gradientTo: '#5659E8',
    description: 'Local transport, fuel',
    isVisible: true,
    isSystem: true
  },
  {
    id: 'entertainment',
    label: 'Entertainment',
    iconName: 'PartyPopper',
    color: 'text-[#D65BC9]',
    bgColor: 'bg-[#D65BC9]/12',
    gradientFrom: '#D65BC9',
    gradientTo: '#B945AE',
    description: 'Events, leisure, media',
    isVisible: true,
    isSystem: true
  },
  {
    id: 'communication',
    label: 'Bills & Utilities',
    iconName: 'Phone',
    color: 'text-[#9255D8]',
    bgColor: 'bg-[#9255D8]/12',
    gradientFrom: '#9255D8',
    gradientTo: '#793EC0',
    description: 'Phone, internet, utilities',
    isVisible: true,
    isSystem: true
  },
  {
    id: 'training',
    label: 'Education & Work',
    iconName: 'GraduationCap',
    color: 'text-[#5659E8]',
    bgColor: 'bg-[#5659E8]/12',
    gradientFrom: '#5659E8',
    gradientTo: '#383BB5',
    description: 'Courses, conferences',
    isVisible: true,
    isSystem: true
  },
  {
    id: 'healthcare',
    label: 'Healthcare',
    iconName: 'Heart',
    color: 'text-[#39AFA1]',
    bgColor: 'bg-[#39AFA1]/12',
    gradientFrom: '#39AFA1',
    gradientTo: '#2A9386',
    description: 'Medical expenses',
    isVisible: true,
    isSystem: true
  },
  {
    id: 'home',
    label: 'Home & Living',
    iconName: 'Home',
    color: 'text-[#9255D8]',
    bgColor: 'bg-[#9255D8]/12',
    gradientFrom: '#9255D8',
    gradientTo: '#793EC0',
    description: 'Home office, rent, utilities',
    isVisible: true,
    isSystem: true
  },
  {
    id: 'clothing',
    label: 'Personal & Attire',
    iconName: 'Shirt',
    color: 'text-[#DB8C83]',
    bgColor: 'bg-[#DB8C83]/12',
    gradientFrom: '#DB8C83',
    gradientTo: '#C57168',
    description: 'Personal care, attire',
    isVisible: true,
    isSystem: true
  },
  {
    id: 'other',
    label: 'Other',
    iconName: 'MoreHorizontal',
    color: 'text-[#777783]',
    bgColor: 'bg-[#777783]/12',
    gradientFrom: '#777783',
    gradientTo: '#5A5A66',
    description: 'Miscellaneous',
    isVisible: true,
    isSystem: true
  }
];

const STORAGE_KEY = 'reimburse_categories_v1';

export const categoryService = {
  getAll(): CategoryDefinition[] {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return DEFAULT_CATEGORIES;
    try {
      const parsed = JSON.parse(stored);
      // Merge stored with system defaults to ensure system categories exist
      const systemIds = DEFAULT_CATEGORIES.map(c => c.id);
      const userCategories = parsed.filter((c: CategoryDefinition) => !systemIds.includes(c.id));
      
      // Update system categories from storage (for colors/visibility) but keep system flags
      const systemCategories = DEFAULT_CATEGORIES.map(def => {
        const custom = parsed.find((p: CategoryDefinition) => p.id === def.id);
        return custom ? { ...def, ...custom, isSystem: true } : def;
      });

      return [...systemCategories, ...userCategories];
    } catch {
      return DEFAULT_CATEGORIES;
    }
  },

  getVisible(): CategoryDefinition[] {
    return this.getAll().filter(c => c.isVisible);
  },

  getById(id: string): CategoryDefinition {
    const all = this.getAll();
    const exact = all.find(c => c.id === id);
    if (exact) return exact;
    const norm = (id || '').trim().toLowerCase();
    if (norm) {
      const byLabel = all.find(c => c.id.toLowerCase() === norm || c.label.toLowerCase() === norm);
      if (byLabel) return byLabel;
    }
    return DEFAULT_CATEGORIES[DEFAULT_CATEGORIES.length - 1];
  },

  save(categories: CategoryDefinition[]) {
    storageEngine.set(STORAGE_KEY, JSON.stringify(categories));
    // Dispatch event for components to listen
    window.dispatchEvent(new CustomEvent('categories-updated'));
  },

  add(category: CategoryDefinition) {
    const all = this.getAll();
    this.save([...all, category]);
  },

  update(id: string, updates: Partial<CategoryDefinition>) {
    const all = this.getAll();
    const index = all.findIndex(c => c.id === id);
    if (index === -1) return;
    all[index] = { ...all[index], ...updates };
    this.save(all);
  },

  delete(id: string) {
    const all = this.getAll();
    const category = all.find(c => c.id === id);
    if (category?.isSystem) return; // Cannot delete system categories
    this.save(all.filter(c => c.id !== id));
  }
};
