import { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, Search, Filter, Utensils, 
  ChefHat, Map as MapIcon, Sparkles, TrendingUp,
  History, Calendar, Share2, Star, Heart, Layers,
  Camera, Loader2
} from 'lucide-react';
import { DiningExperience, DiningRecommendation } from '@/types/food';
import { foodService } from '@/lib/food-service';
import { ocrService } from '@/lib/ocr-service';
import { Capacitor } from '@capacitor/core';
import { Camera as CapacitorCamera, CameraResultType, CameraSource } from '@capacitor/camera';
import { ExperienceCard } from './ExperienceCard';
import { DiningEntryForm } from './DiningEntryForm';
import { ShareExperienceModal } from './ShareExperienceModal';
import { CulinaryMap } from './CulinaryMap';
import { RecommendationCard } from './RecommendationCard';
import { RecommendationEntryForm } from './RecommendationEntryForm';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { format } from 'date-fns';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function DiningDashboard() {
  const [activeSection, setActiveSection] = useState<'journal' | 'recommendations'>('journal');
  const [experiences, setExperiences] = useState<DiningExperience[]>(() => foodService.getExperiences());
  const [recommendations, setRecommendations] = useState<DiningRecommendation[]>(() => foodService.getRecommendations());
  
  const [search, setSearch] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isEntryFormOpen, setIsEntryFormOpen] = useState(false);
  const [editingExperience, setEditingExperience] = useState<DiningExperience | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [idToDelete, setIdToDelete] = useState<string | null>(null);
  
  // Recommendations states
  const [isRecEntryFormOpen, setIsRecEntryFormOpen] = useState(false);
  const [editingRecommendation, setEditingRecommendation] = useState<DiningRecommendation | null>(null);
  const [expandedRecId, setExpandedRecId] = useState<string | null>(null);
  const [showRecDeleteDialog, setShowRecDeleteDialog] = useState(false);
  const [idRecToDelete, setIdRecToDelete] = useState<string | null>(null);
  const [convertingExperience, setConvertingExperience] = useState<DiningExperience | null>(null);
  const [scannedExperience, setScannedExperience] = useState<DiningExperience | null>(null);
  const [isScanningBill, setIsScanningBill] = useState(false);
  const snapBillInputRef = useRef<HTMLInputElement>(null);
  
  // Advanced Shared Card Engine Integration state
  const [sharingExperience, setSharingExperience] = useState<DiningExperience | null>(null);
  const [viewMode, setViewMode] = useState<'overview' | 'highlights' | 'favorites' | 'timeline' | 'map'>('overview');

  const handleRefresh = () => {
    setExperiences(foodService.getExperiences());
  };

  const handleRefreshRecs = () => {
    setRecommendations(foodService.getRecommendations());
  };

  const processSnapBillImage = async (base64Image: string) => {
    setIsScanningBill(true);
    haptics.medium();
    try {
      const parsed = await ocrService.scanRestaurantReceipt(base64Image);
      const dishes = parsed.dishes.map((d) => ({
        id: crypto.randomUUID(),
        name: d.name,
        status: 'liked' as const,
        notes: d.qty > 1 ? `Qty ${d.qty} × ${d.unitPrice}` : '',
        price: d.price,
        images: [],
      }));

      const taxPart = parsed.taxAmount ? ` (Tax: ${parsed.taxAmount})` : '';
      const overallNotes = parsed.totalAmount
        ? `Bill Total: ${parsed.totalAmount}${taxPart}`
        : undefined;

      setScannedExperience({
        id: crypto.randomUUID(),
        restaurantName: parsed.restaurantName,
        visitDate: parsed.visitDate,
        cuisine: parsed.cuisine,
        priceRange: parsed.priceRange,
        location: parsed.address ? { address: parsed.address } : undefined,
        dishes,
        overallRating: 4,
        overallNotes,
        createdAt: new Date().toISOString(),
      });

      if (dishes.length > 0) {
        toast.success(`Detected ${dishes.length} ${dishes.length === 1 ? 'dish' : 'dishes'} from ${parsed.restaurantName}`);
      } else {
        toast.info(`Scanned ${parsed.restaurantName}. Review and add dishes if needed.`);
      }
      haptics.success();
    } catch (err) {
      console.error('Snap bill OCR failed:', err);
      toast.error('Could not read restaurant bill. Try a clearer photo.');
    } finally {
      setIsScanningBill(false);
    }
  };

  const handleSnapBillClick = async () => {
    if (isScanningBill) return;
    haptics.selection();
    if (Capacitor.isNativePlatform()) {
      try {
        const photo = await CapacitorCamera.getPhoto({
          quality: 90,
          allowEditing: false,
          resultType: CameraResultType.DataUrl,
          source: CameraSource.Prompt,
        });
        if (photo.dataUrl) {
          await processSnapBillImage(photo.dataUrl);
        }
      } catch (err: any) {
        if (!String(err?.message || '').toLowerCase().includes('cancel')) {
          toast.error('Camera unavailable');
        }
      }
      return;
    }
    snapBillInputRef.current?.click();
  };

  const handleSnapBillFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        processSnapBillImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    const handleUpdate = () => handleRefresh();
    const handleRecsUpdate = () => handleRefreshRecs();
    window.addEventListener('dining-updated', handleUpdate);
    window.addEventListener('dining-recommendations-updated', handleRecsUpdate);
    return () => {
      window.removeEventListener('dining-updated', handleUpdate);
      window.removeEventListener('dining-recommendations-updated', handleRecsUpdate);
    };
  }, []);

  const cuisines = useMemo(() => {
    const list = activeSection === 'journal' ? experiences : recommendations;
    const set = new Set(list.map(e => e.cuisine).filter(Boolean));
    return Array.from(set) as string[];
  }, [experiences, recommendations, activeSection]);

  const filtered = useMemo(() => {
    const list = experiences.filter(e => {
      const matchSearch = e.restaurantName.toLowerCase().includes(search.toLowerCase()) || 
                          e.cuisine?.toLowerCase().includes(search.toLowerCase()) ||
                          (e.location?.address || '').toLowerCase().includes(search.toLowerCase()) ||
                          e.dishes.some(d => d.name.toLowerCase().includes(search.toLowerCase()));
      const matchCuisine = !selectedCuisine || e.cuisine === selectedCuisine;
      
      if (viewMode === 'favorites') {
        const hasLiked = e.dishes.some(d => d.status === 'liked');
        return matchSearch && matchCuisine && hasLiked;
      }
      return matchSearch && matchCuisine;
    });

    if (viewMode === 'overview' || viewMode === 'favorites') {
      // Group by restaurant name to avoid duplicate cards in overview
      const groups = new Map<string, DiningExperience>();
      list.forEach(e => {
        const key = e.restaurantName.toLowerCase().trim();
        if (!groups.has(key)) {
          groups.set(key, { ...e, _visitCount: 1 });
        } else {
          const existing = groups.get(key)!;
          // Merge dishes and update metadata
          const mergedDishes = [...existing.dishes];
          e.dishes.forEach(d => {
            if (!mergedDishes.some(md => md.name.toLowerCase() === d.name.toLowerCase())) {
              mergedDishes.push(d);
            }
          });
          
          const eTime = e.visitDate ? new Date(e.visitDate).getTime() : new Date(e.createdAt).getTime();
          const existingTime = existing.visitDate ? new Date(existing.visitDate).getTime() : new Date(existing.createdAt).getTime();
          
          groups.set(key, {
            ...existing,
            dishes: mergedDishes,
            visitDate: eTime > existingTime ? e.visitDate : existing.visitDate,
            _visitCount: (existing._visitCount || 1) + 1
          });
        }
      });
      return Array.from(groups.values());
    }

    return list;
  }, [experiences, search, selectedCuisine, viewMode]);

  const filteredRecommendations = useMemo(() => {
    return recommendations.filter(r => {
      const matchSearch = r.restaurantName.toLowerCase().includes(search.toLowerCase()) || 
                          (r.cuisine || '').toLowerCase().includes(search.toLowerCase()) ||
                          (r.location?.address || '').toLowerCase().includes(search.toLowerCase()) ||
                          (r.recommendedBy || '').toLowerCase().includes(search.toLowerCase()) ||
                          (r.notes || '').toLowerCase().includes(search.toLowerCase()) ||
                          r.dishes.some(d => d.name.toLowerCase().includes(search.toLowerCase()));
      const matchCuisine = !selectedCuisine || r.cuisine === selectedCuisine;
      return matchSearch && matchCuisine;
    });
  }, [recommendations, search, selectedCuisine]);

  // Derive "Best Experience" dynamic highlight
  const bestExperience = useMemo(() => {
    if (experiences.length === 0) return null;
    return [...experiences].sort((a, b) => {
      const aLikes = a.dishes.filter(d => d.status === 'liked').length;
      const bLikes = b.dishes.filter(d => d.status === 'liked').length;
      return bLikes - aLikes;
    })[0];
  }, [experiences]);

  const handleDelete = (id: string) => {
    setIdToDelete(id);
    setShowDeleteDialog(true);
  };

  const confirmDelete = () => {
    if (!idToDelete) return;
    const updated = foodService.deleteExperience(idToDelete);
    setExperiences(updated);
    setExpandedId(null);
    setShowDeleteDialog(false);
    setIdToDelete(null);
    toast.success('Experience deleted');
    haptics.medium();
  };

  const handleRecDelete = (id: string) => {
    setIdRecToDelete(id);
    setShowRecDeleteDialog(true);
  };

  const confirmRecDelete = () => {
    if (!idRecToDelete) return;
    const updated = foodService.deleteRecommendation(idRecToDelete);
    setRecommendations(updated);
    setExpandedRecId(null);
    setShowRecDeleteDialog(false);
    setIdRecToDelete(null);
    toast.success('Recommendation deleted');
    haptics.medium();
  };

  const handleLogVisit = (rec: DiningRecommendation) => {
    setConvertingExperience({
      id: crypto.randomUUID(),
      restaurantName: rec.restaurantName,
      cuisine: rec.cuisine,
      priceRange: rec.priceRange,
      location: rec.location,
      visitDate: format(new Date(), 'yyyy-MM-dd'),
      dishes: rec.dishes.map(d => ({
        ...d,
        id: crypto.randomUUID(),
        status: 'neutral', // Reset status for the visit review
      })),
      overallNotes: rec.recommendedBy ? `Recommended by ${rec.recommendedBy}` : '',
      createdAt: new Date().toISOString(),
    });
    setExpandedRecId(null);
  };

  const triggerShare = (exp: DiningExperience) => {
    haptics.selection();
    setSharingExperience(exp);
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header & Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-module-dining" />
            <h1 className="text-page-heading text-foreground">Dining</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">Meals, restaurant notes, and places to try</p>
        </div>
        
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-4 bg-card border border-border px-4 py-2 rounded-xl">
            <div>
              <p className="text-xs text-muted-foreground">
                {activeSection === 'journal' ? 'Visits' : 'Places'}
              </p>
              <p className="text-base font-medium tabular-nums text-foreground">
                {activeSection === 'journal' ? experiences.length : recommendations.length}
              </p>
            </div>
            <div className="h-7 w-px bg-border" />
            <div>
              <p className="text-xs text-muted-foreground">
                {activeSection === 'journal' ? 'Dishes' : 'Saved'}
              </p>
              <p className="text-base font-medium tabular-nums text-foreground">
                {activeSection === 'journal'
                  ? experiences.reduce((s, e) => s + e.dishes.length, 0)
                  : recommendations.reduce((s, r) => s + r.dishes.length, 0)}
              </p>
            </div>
          </div>
          
          <input
            ref={snapBillInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleSnapBillFileChange}
            className="hidden"
          />

          {activeSection === 'journal' && (
            <Button
              size="sm"
              variant="outline"
              disabled={isScanningBill}
              onClick={handleSnapBillClick}
              aria-label="Snap restaurant bill"
              className="h-10 px-3.5 rounded-[10px] border-border bg-surface-2 hover:bg-surface-3 font-medium text-sm gap-2 transition-colors press-scale"
            >
              {isScanningBill ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              ) : (
                <Camera className="h-4 w-4 text-primary" />
              )}
              <span>{isScanningBill ? 'Scanning…' : 'Snap Bill'}</span>
            </Button>
          )}

          <Button 
            size="sm"
            onClick={() => {
              haptics.selection();
              if (activeSection === 'journal') {
                setIsEntryFormOpen(true);
              } else {
                setIsRecEntryFormOpen(true);
              }
            }}
            className="h-10 px-4 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary-hover font-medium text-sm gap-2 transition-colors press-scale"
          >
            <Plus className="h-6 w-6" />
            <span className="hidden sm:inline">
              {activeSection === 'journal' ? 'Add Entry' : 'Add Rec'}
            </span>
          </Button>
        </div>
      </div>

      {/* Top Section Toggle Control */}
      <div className="flex bg-surface-2 border border-border p-1 rounded-[12px] gap-1 w-full sm:w-fit self-start">
        {[
          { id: 'journal', label: 'Culinary Journal', icon: Utensils },
          { id: 'recommendations', label: 'Wishlist & Recs', icon: Sparkles }
        ].map((sec) => {
          const Icon = sec.icon;
          const isActive = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              onClick={() => { haptics.light(); setActiveSection(sec.id as any); setSelectedCuisine(null); }}
              className={cn(
                "flex-1 sm:flex-none px-4 py-2 rounded-[9px] text-xs font-medium flex items-center justify-center gap-2 transition-[color,background-color] relative z-10",
                isActive ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className={cn("h-3.5 w-3.5", isActive ? "text-primary" : "text-muted-foreground")} />
              <span>{sec.label}</span>
              {isActive && (
                <motion.div
                  layoutId="dining-section-active"
                  className="absolute inset-0 bg-card rounded-[9px] -z-10 shadow-xs border border-border/50"
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Primary Module Sub-Navigation Framework for Journal */}
      {activeSection === 'journal' && (
        <div className="flex bg-surface-2 border border-border p-1 rounded-[14px] gap-1 overflow-x-auto no-scrollbar snap-x snap-mandatory">
          {[
            { id: 'overview', label: 'Overview', icon: Utensils },
            { id: 'highlights', label: 'Highlights', icon: Sparkles },
            { id: 'favorites', label: 'Favorites', icon: Heart },
            { id: 'timeline', label: 'Timeline', icon: History },
            { id: 'map', label: 'Culinary Map', icon: MapIcon }
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => { haptics.light(); setViewMode(tab.id as any); }}
                className={cn(
                  "shrink-0 px-3.5 py-2 rounded-[10px] text-xs font-medium flex items-center justify-center gap-2 transition-colors relative z-10 snap-center",
                  isActive ? "text-white font-semibold" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className={cn("h-3.5 w-3.5 shrink-0", isActive ? "text-white" : "text-muted-foreground")} />
                <span>{tab.label}</span>
                {isActive && (
                  <motion.div
                    layoutId="dining-nav-active"
                    className="absolute inset-0 bg-primary rounded-[10px] -z-10 shadow-xs"
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Filters Overlay */}
      <div className="flex flex-col gap-4">
        <div className="relative group">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
          <Input 
            placeholder={activeSection === 'journal' ? "Search restaurants, cuisines, dishes, or locations" : "Search wishlist by restaurant, cuisine, or recommender"}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 pl-10 rounded-[14px] bg-card border-border text-sm shadow-xs"
          />
        </div>

        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-2 px-1">
          <Badge 
            onClick={() => { haptics.light(); setSelectedCuisine(null); }}
            className={cn(
              "px-6 py-3 rounded-2xl cursor-pointer font-black text-[10px] uppercase tracking-[0.2em] transition-all shrink-0",
              !selectedCuisine 
                ? "bg-primary text-white shadow-[0_0_20px_rgba(var(--primary-rgb),0.3)]" 
                : "bg-white/5 text-muted-foreground/60 border border-white/5 hover:bg-white/10 hover:text-white"
            )}
          >
            All Cuisines
          </Badge>
          {cuisines.map(c => (
            <Badge 
              key={c}
              onClick={() => { haptics.light(); setSelectedCuisine(c); }}
              className={cn(
                "px-6 py-3 rounded-2xl cursor-pointer font-black text-[10px] uppercase tracking-[0.2em] transition-all whitespace-nowrap shrink-0",
                selectedCuisine === c 
                  ? "bg-primary text-white shadow-[0_0_20px_rgba(var(--primary-rgb),0.3)]" 
                  : "bg-white/5 text-muted-foreground/60 border border-white/5 hover:bg-white/10 hover:text-white"
              )}
            >
              {c}
            </Badge>
          ))}
        </div>
      </div>

      {/* Dynamic Content Area */}
      {activeSection === 'recommendations' ? (
        filteredRecommendations.length === 0 ? (
          <div className="py-24 flex flex-col items-center justify-center text-center space-y-5">
            <div className="h-20 w-20 rounded-2xl bg-surface-2 border border-border flex items-center justify-center shadow-sm">
              <Sparkles className="h-9 w-9 text-primary" strokeWidth={1.6} />
            </div>
            <div className="max-w-xs space-y-1.5">
              <h3 className="text-xl font-semibold tracking-tight text-foreground">Wishlist is empty</h3>
              <p className="text-muted-foreground text-sm">Save restaurant recommendations, what to try there, and who recommended them to try later.</p>
            </div>
            <Button 
              variant="outline" 
              onClick={() => setIsRecEntryFormOpen(true)}
              className="h-10 px-6 rounded-xl border-border text-primary hover:bg-selected font-medium text-xs"
            >
              Add recommendation
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <AnimatePresence mode="popLayout">
              {filteredRecommendations.map((rec) => (
                <RecommendationCard 
                  key={rec.id} 
                  recommendation={rec} 
                  onClose={() => setExpandedRecId(rec.id)}
                  onEdit={() => { setEditingRecommendation(rec); setExpandedRecId(null); }}
                  onDelete={() => handleRecDelete(rec.id)}
                  onLogVisit={() => handleLogVisit(rec)}
                  onUpdate={(updated) => {
                    setRecommendations(prev => prev.map(r => r.id === updated.id ? updated : r));
                  }}
                />
              ))}
            </AnimatePresence>
          </div>
        )
      ) : (
        /* Journal Viewport Rendering Logic */
        <>
          {viewMode === 'highlights' && bestExperience && (
            <div className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-warning/15 flex items-center justify-center">
                    <Sparkles className="h-4 w-4 text-warning" />
                  </div>
                  <h2 className="text-sm font-semibold text-foreground">Highest rated highlight</h2>
                </div>
                <Badge variant="outline" className="border-warning/30 text-warning bg-warning/10 text-[11px] font-medium px-2.5">
                  Top pick
                </Badge>
              </div>

              <div className="relative rounded-[20px] overflow-hidden bg-card border border-border p-6 sm:p-8 shadow-sm flex flex-col gap-6 justify-center text-left">
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5 text-xs font-medium text-primary">
                    <div className="h-px w-6 bg-primary/40" />
                    Highlight
                  </div>

                  <h3 className="text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-foreground">
                    {bestExperience.restaurantName}
                  </h3>
                  
                  <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-muted-foreground pt-1">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-primary" /> 
                      {bestExperience.visitDate ? format(new Date(bestExperience.visitDate), 'MMMM d, yyyy') : 'Undated visit'}
                    </div>
                    {bestExperience.cuisine && (
                      <>
                        <span className="text-border-strong">•</span>
                        <div className="flex items-center gap-1.5">
                          <ChefHat className="h-3.5 w-3.5 text-primary" /> 
                          {bestExperience.cuisine}
                        </div>
                      </>
                    )}
                    <span className="text-border-strong">•</span>
                    <span className="text-xs font-medium text-primary bg-primary/10 px-2.5 py-0.5 rounded-full border border-primary/20">
                      {bestExperience.dishes.length} items logged
                    </span>
                  </div>
                </div>
                
                <div className="relative py-1 pl-4 border-l-2 border-primary/30">
                  <p className="text-base text-muted-foreground leading-relaxed">
                    "{bestExperience.overallNotes || `Outstanding experience with highly recommended dishes.`}"
                  </p>
                </div>

                <div className="space-y-2.5">
                  <h4 className="text-xs font-medium text-muted-foreground">Featured dishes</h4>
                  <div className="flex flex-wrap gap-2">
                    {bestExperience.dishes.map((d, i) => (
                      <div 
                        key={i} 
                        className={cn(
                          "flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium",
                          d.status === 'liked' ? "bg-success/10 border-success/25 text-success" :
                          d.status === 'not-recommended' ? "bg-destructive/10 border-destructive/25 text-destructive" :
                          "bg-surface-2 border-border text-muted-foreground"
                        )}
                      >
                        {d.status === 'liked' ? (
                          <Star className="h-3 w-3 fill-current" />
                        ) : (
                          <Utensils className="h-3 w-3 opacity-70" />
                        )}
                        <span>
                          {d.name} {d.price && `(₹${d.price})`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-5 flex flex-col sm:flex-row gap-3 border-t border-border">
                  <Button
                    onClick={() => triggerShare(bestExperience)}
                    className="h-10 px-5 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary-hover font-medium text-sm gap-2 press-scale"
                  >
                    <Share2 className="h-4 w-4" strokeWidth={1.6} /> Share story card
                  </Button>

                  <Button
                    variant="outline"
                    onClick={() => setExpandedId(bestExperience.id)}
                    className="h-10 px-5 rounded-[10px]"
                  >
                    View details
                  </Button>
                </div>
              </div>
            </div>
          )}

          {viewMode === 'map' ? (
            <CulinaryMap 
              experiences={experiences} 
              onSelectExperience={(id) => setExpandedId(id)}
            />
          ) : viewMode === 'timeline' ? (
            <div className="relative pl-6 sm:pl-8 space-y-6 py-4 before:absolute before:left-2 sm:before:left-3 before:top-2 before:bottom-2 before:w-px before:bg-border animate-fade-in">
              {filtered.map((exp, idx) => (
                <div key={exp.id} className="relative group">
                  <div className="absolute -left-[22px] sm:-left-[26px] top-6 h-3.5 w-3.5 rounded-full bg-background border-2 border-module-dining group-hover:bg-module-dining transition-colors duration-150" />

                  <div className="bg-card border border-border rounded-[14px] p-5 hover:border-border-strong transition-colors duration-150 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] bg-surface-2 border border-border w-fit">
                        <Calendar className="h-3.5 w-3.5 text-module-dining" strokeWidth={1.6} />
                        <span className="text-[11px] font-semibold text-module-dining font-mono">
                          {exp.visitDate ? format(new Date(exp.visitDate), 'MMM d, yyyy') : 'Undated'}
                        </span>
                      </div>
                      {exp.cuisine && (
                        <span className="text-xs font-medium text-muted-foreground">{exp.cuisine}</span>
                      )}
                      
                      <h3 className="text-xl font-semibold tracking-tight text-foreground group-hover:text-primary transition-colors">{exp.restaurantName}</h3>
                      
                      <div className="flex items-center gap-4 pt-1">
                        <div className="flex items-center gap-1.5">
                          <Utensils className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-xs font-medium text-muted-foreground">
                            {exp.dishes.length} items
                          </span>
                        </div>
                        {exp.dishes.some(d => d.status === 'liked') && (
                          <div className="flex items-center gap-1.5">
                            <Star className="h-3.5 w-3.5 text-success fill-success/20" />
                            <span className="text-xs font-medium text-success">
                              {exp.dishes.filter(d => d.status === 'liked').length} favorites
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto">
                      <Button 
                        variant="outline"
                        onClick={() => { setExpandedId(exp.id); }}
                        className="flex-1 sm:flex-none h-10 rounded-xl text-xs font-medium bg-surface-2 border-border hover:bg-surface-3 transition-colors"
                      >
                        Details
                      </Button>
                      <Button 
                        onClick={() => triggerShare(exp)}
                        className="flex-1 sm:flex-none h-10 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium gap-2 border-none transition-colors press-scale"
                      >
                        <Share2 className="h-3.5 w-3.5" /> Share
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* Standard Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              <AnimatePresence mode="popLayout">
                {filtered.map((exp) => (
                  <ExperienceCard 
                    key={exp.id} 
                    experience={exp} 
                    onClose={() => setExpandedId(exp.id)}
                    onShare={() => triggerShare(exp)}
                  />
                ))}
              </AnimatePresence>
            </div>
          )}

          {filtered.length === 0 && (
            <div className="py-24 flex flex-col items-center justify-center text-center space-y-5">
              <div className="h-20 w-20 rounded-2xl bg-surface-2 border border-border flex items-center justify-center shadow-sm">
                <ChefHat className="h-9 w-9 text-muted-foreground" strokeWidth={1.6} />
              </div>
              <div className="max-w-xs space-y-1.5">
                <h3 className="text-xl font-semibold tracking-tight text-foreground">No experiences found</h3>
                <p className="text-muted-foreground text-sm">Try adjusting your filters or search terms to find what you're looking for.</p>
              </div>
              <Button 
                variant="outline" 
                onClick={() => setIsEntryFormOpen(true)}
                className="h-10 px-6 rounded-xl border-border text-primary hover:bg-selected font-medium text-xs"
              >
                Log new visit
              </Button>
            </div>
          )}
        </>
      )}

      {/* Expanded View Drawer Modal (Experiences) */}
      <AnimatePresence>
        {expandedId && (
          <ExperienceCard 
            experience={filtered.find(e => e.id === expandedId) || experiences.find(e => e.id === expandedId)!} 
            isExpanded={true}
            onClose={() => setExpandedId(null)}
            onEdit={() => {
              const exp = filtered.find(e => e.id === expandedId) || experiences.find(e => e.id === expandedId);
              if (exp) setEditingExperience(exp);
              setExpandedId(null);
            }}
            onDelete={() => handleDelete(expandedId)}
            onShare={() => {
              const exp = filtered.find(e => e.id === expandedId) || experiences.find(e => e.id === expandedId);
              if (exp) {
                triggerShare(exp);
              }
            }}
          />
        )}
      </AnimatePresence>

      {/* Expanded View Drawer Modal (Recommendations) */}
      <AnimatePresence>
        {expandedRecId && (
          <RecommendationCard 
            recommendation={filteredRecommendations.find(r => r.id === expandedRecId) || recommendations.find(r => r.id === expandedRecId)!} 
            isExpanded={true}
            onClose={() => setExpandedRecId(null)}
            onEdit={() => {
              const rec = filteredRecommendations.find(r => r.id === expandedRecId) || recommendations.find(r => r.id === expandedRecId);
              if (rec) setEditingRecommendation(rec);
              setExpandedRecId(null);
            }}
            onDelete={() => handleRecDelete(expandedRecId)}
            onLogVisit={() => {
              const rec = filteredRecommendations.find(r => r.id === expandedRecId) || recommendations.find(r => r.id === expandedRecId);
              if (rec) handleLogVisit(rec);
            }}
            onUpdate={(updated) => {
              setRecommendations(prev => prev.map(r => r.id === updated.id ? updated : r));
            }}
          />
        )}
      </AnimatePresence>

      {/* Prefilled DiningEntryForm to Convert Wishlist to Journal */}
      <AnimatePresence>
        {convertingExperience && (
          <DiningEntryForm 
            open={!!convertingExperience} 
            onOpenChange={(open) => !open && setConvertingExperience(null)}
            initialData={convertingExperience}
            isEdit={false}
            onSubmit={(newExperience) => {
              handleRefresh();
              // Clean up recommendation from wishlist
              const matchingRec = recommendations.find(r => r.restaurantName.toLowerCase().trim() === newExperience.restaurantName.toLowerCase().trim());
              if (matchingRec) {
                foodService.deleteRecommendation(matchingRec.id);
                handleRefreshRecs();
                toast.success(`Successfully logged visit! Moved "${matchingRec.restaurantName}" from Wishlist to Culinary Journal.`);
              }
              setConvertingExperience(null);
            }}
          />
        )}
      </AnimatePresence>

      {/* Advanced Visual Card Generator & Social Customization Portal */}
      <ShareExperienceModal 
        experience={sharingExperience}
        open={!!sharingExperience}
        onOpenChange={(open) => !open && setSharingExperience(null)}
      />

      {/* Visited Entry Forms */}
      <DiningEntryForm 
        open={isEntryFormOpen} 
        onOpenChange={setIsEntryFormOpen}
        onSubmit={handleRefresh}
      />

      <DiningEntryForm 
        open={!!editingExperience} 
        onOpenChange={(open) => !open && setEditingExperience(null)}
        initialData={editingExperience || undefined}
        isEdit={true}
        onSubmit={handleRefresh}
      />

      {/* Prefilled DiningEntryForm from Snap Bill OCR */}
      <DiningEntryForm
        open={!!scannedExperience}
        onOpenChange={(open) => !open && setScannedExperience(null)}
        initialData={scannedExperience || undefined}
        isEdit={false}
        onSubmit={() => {
          handleRefresh();
          setScannedExperience(null);
        }}
      />

      {/* Recommendation Entry Forms */}
      <RecommendationEntryForm 
        open={isRecEntryFormOpen} 
        onOpenChange={setIsRecEntryFormOpen}
        onSubmit={handleRefreshRecs}
      />

      <RecommendationEntryForm 
        open={!!editingRecommendation} 
        onOpenChange={(open) => !open && setEditingRecommendation(null)}
        initialData={editingRecommendation || undefined}
        isEdit={true}
        onSubmit={handleRefreshRecs}
      />

      {/* Experience Delete Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent className="rounded-[2.5rem] border-white/10 bg-black/80 backdrop-blur-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl font-black tracking-tight text-white">
              Delete "{experiences.find(e => e.id === idToDelete)?.restaurantName || 'Experience'}"?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground font-medium">
              Are you sure you want to remove this entry? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-3">
            <AlertDialogCancel className="rounded-2xl border-white/10 bg-white/5 text-white hover:bg-white/10 hover:text-white">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDelete}
              className="rounded-2xl bg-destructive text-white hover:bg-destructive/90 font-bold"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Recommendation Delete Dialog */}
      <AlertDialog open={showRecDeleteDialog} onOpenChange={setShowRecDeleteDialog}>
        <AlertDialogContent className="rounded-[2.5rem] border-white/10 bg-black/80 backdrop-blur-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl font-black tracking-tight text-white">
              Delete "{recommendations.find(r => r.id === idRecToDelete)?.restaurantName || 'Recommendation'}"?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground font-medium">
              Are you sure you want to remove this recommendation from your wishlist?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-3">
            <AlertDialogCancel className="rounded-2xl border-white/10 bg-white/5 text-white hover:bg-white/10 hover:text-white">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmRecDelete}
              className="rounded-2xl bg-destructive text-white hover:bg-destructive/90 font-bold"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
