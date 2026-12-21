import {
  Armchair, Baby, Bike, Briefcase, Camera, Car, Dumbbell, Gem, Gift, GraduationCap, HeartPulse, Home, Laptop,
  Music, PartyPopper, PawPrint, PiggyBank, Plane, Palmtree, ShieldCheck, Smartphone, Sparkles, Target, type LucideIcon,
} from 'lucide-react';

/** Icon keys stored in the database → Lucide components. Keys are stable; never rename them. */
export const GOAL_ICONS: Record<string, LucideIcon> = {
  car: Car, home: Home, plane: Plane, 'graduation-cap': GraduationCap, shield: ShieldCheck, 'heart-pulse': HeartPulse,
  party: PartyPopper, baby: Baby, target: Target, 'piggy-bank': PiggyBank, gem: Gem, gift: Gift, smartphone: Smartphone,
  laptop: Laptop, bike: Bike, palmtree: Palmtree, briefcase: Briefcase, camera: Camera, music: Music, dumbbell: Dumbbell,
  paw: PawPrint, armchair: Armchair, sparkles: Sparkles,
};
export const goalIcon = (key: string): LucideIcon => GOAL_ICONS[key] ?? Target;

export const GOAL_COLORS = [
  '#22c55e', '#10b981', '#14b8a6', '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7',
  '#ec4899', '#f43f5e', '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#64748b',
];

export interface GoalCategory { key: string; name: string; icon: string; color: string }

/** Predefined categories on the "What are you saving for?" screen. */
export const GOAL_CATEGORIES: GoalCategory[] = [
  { key: 'vehicle', name: 'New Vehicle', icon: 'car', color: '#3b82f6' },
  { key: 'home', name: 'New Home', icon: 'home', color: '#f97316' },
  { key: 'trip', name: 'Holiday Trip', icon: 'plane', color: '#0ea5e9' },
  { key: 'education', name: 'Education', icon: 'graduation-cap', color: '#8b5cf6' },
  { key: 'emergency', name: 'Emergency Fund', icon: 'shield', color: '#ef4444' },
  { key: 'health', name: 'Health Care', icon: 'heart-pulse', color: '#ec4899' },
  { key: 'party', name: 'Party', icon: 'party', color: '#eab308' },
  { key: 'kids', name: 'Kids Spoiling', icon: 'baby', color: '#14b8a6' },
];

/** Used when the user types their own goal name. */
export const DEFAULT_GOAL_STYLE = { icon: 'piggy-bank', color: '#22c55e' };
