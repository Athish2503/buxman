import { useState, useMemo, forwardRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  MapPin, Calendar, Star, ThumbsUp, ThumbsDown, 
  Share2, Download, Trash2, Edit, Utensils,
  ChevronRight, ArrowLeft, Camera, Quote, Copy, Check, FileText, RotateCcw
} from 'lucide-react';
import { DiningExperience, Dish } from '@/types/food';
import { FormattedText } from './FormattedText';
import { DiningEntryForm } from './DiningEntryForm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { useIsMobile } from '@/hooks/useIsMobile';
import { FullScreenSheet } from '@/components/ui/m';

interface ExperienceCardProps {
  experience: DiningExperience;
  onShare?: () => void;
  onExport?: () => void;
  onEdit?: () => void;
  onRepeat?: () => void;
  onDelete?: () => void;
  onClose?: () => void;
  isExpanded?: boolean;
}

export const ExperienceCard = forwardRef<HTMLDivElement, ExperienceCardProps>(({ 
  experience, 
  onShare, 
  onExport, 
  onEdit, 
  onRepeat,
  onDelete, 
  onClose,
  isExpanded = false 
}, ref) => {
  const [copied, setCopied] = useState(false);
  const isMobile = useIsMobile();
  const { restaurantName, visitDate, cuisine, priceRange, location, dishes = [], overallNotes, overallRating } = experience || {};
  
  if (!experience) return null;
  
  const likedDishes = dishes.filter(d => d.status === 'liked');
  const avoidedDishes = dishes.filter(d => d.status === 'not-recommended');
  
  const allImages = dishes.flatMap(d => d.images);
  const heroImage = allImages[0] || null;

  const handleCopyText = () => {
    const dishList = dishes.map(d => {
      const statusIcon = d.status === 'liked' ? '✅' : d.status === 'not-recommended' ? '❌' : '⏺️';
      const ratingStars = d.rating ? '⭐'.repeat(d.rating) : '';
      const priceTag = d.price ? `(₹${d.price})` : '';
      return `${statusIcon} *${d.name}* ${priceTag} ${ratingStars}\n${d.notes.replace(/[*#=]/g, '')}`;
    }).join('\n\n');

    const dateFormatted = visitDate ? format(new Date(visitDate), 'MMM d, yyyy') : 'Undated';
    const text = `🍽️ *${restaurantName}*\n📅 ${dateFormatted}\n📍 ${location?.address || 'N/A'}\n\n*Items:*\n${dishList}\n\n_Logged via Buxman_`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Experience copied to clipboard!');
    haptics.success();
    setTimeout(() => setCopied(false), 2000);
  };

  if (!isExpanded) {
    return (
      <motion.div
        layoutId={`card-${experience.id}`}
        onClick={() => { haptics.selection(); onClose?.(); }}
        className="relative group min-h-[128px] rounded-[20px] overflow-hidden border border-border shadow-sm cursor-pointer bg-card transition-colors duration-150 hover:border-border-strong active:scale-[0.99]"
      >
        <div className="relative z-10 h-full flex items-center p-5 gap-4">
          {/* Vertical Calendar Date Badge */}
          <div className="relative z-10 flex flex-col items-center justify-center shrink-0 w-16 h-20 rounded-2xl bg-surface-2 border border-border group-hover:bg-selected group-hover:border-primary/25 transition-colors duration-150">
            {visitDate ? (
              <>
                <span className="text-[11px] font-medium text-muted-foreground leading-none mb-1">
                  {format(new Date(visitDate), 'MMM')}
                </span>
                <span className="text-2xl font-semibold text-foreground tabular-nums leading-none">
                  {format(new Date(visitDate), 'd')}
                </span>
              </>
            ) : (
              <>
                <span className="text-[11px] font-medium text-primary leading-none mb-1">
                  TBD
                </span>
                <span className="text-xs font-medium text-muted-foreground leading-none mt-1">
                  Undated
                </span>
              </>
            )}
          </div>
          
          <div className="flex-1 min-w-0 flex flex-col justify-center py-0.5">
             {/* Styled Meta Pill Badges */}
             <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                {cuisine && (
                  <span className="text-[11px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-md border border-primary/15">
                    {cuisine}
                  </span>
                )}
                <span className="text-[11px] font-medium text-muted-foreground bg-surface-2 px-2 py-0.5 rounded-md border border-border flex items-center gap-0.5">
                  {[...Array(4)].map((_, i) => (
                    <span 
                      key={i} 
                      className={cn(
                        "text-[11px] font-semibold leading-none",
                        i < (priceRange === 'budget' ? 1 : priceRange === 'mid' ? 2 : priceRange === 'premium' ? 3 : 4) 
                          ? "text-primary" 
                          : "text-muted-foreground/30"
                      )}
                    >
                      ₹
                    </span>
                  ))}
                </span>
                {experience._visitCount && experience._visitCount > 1 && (
                  <span className="text-[11px] font-medium text-muted-foreground bg-surface-2 px-2 py-0.5 rounded-md border border-border">
                    {experience._visitCount} visits
                  </span>
                )}
             </div>
             
             {/* Restaurant Name in Full */}
             <h3 className="text-lg font-semibold tracking-tight text-foreground group-hover:text-primary transition-colors duration-150 break-words whitespace-normal leading-snug">
               {restaurantName}
             </h3>
             
             {location?.address && (
               <div className="flex items-center gap-1 mt-1 text-muted-foreground text-xs">
                 <MapPin className="h-3 w-3 shrink-0 text-destructive/80" />
                 <span className="truncate">{location.address}</span>
               </div>
             )}
             
             {/* Dynamic Status-Colored Inline Dish Pills */}
             {dishes.length > 0 && (
               <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                 {dishes.slice(0, 3).map((dish, idx) => (
                   <span 
                     key={dish.id || idx}
                     className={cn(
                       "text-[11px] font-medium px-2 py-0.5 rounded-full border",
                       dish.status === 'liked' ? "bg-success/10 text-success border-success/20" :
                       dish.status === 'not-recommended' ? "bg-destructive/10 text-destructive border-destructive/20" :
                       "bg-surface-2 text-muted-foreground border-border"
                     )}
                   >
                     {dish.name}
                   </span>
                 ))}
                 {dishes.length > 3 && (
                   <span className="text-[8px] font-black text-muted-foreground/45 uppercase tracking-widest pl-0.5">
                     +{dishes.length - 3} MORE
                   </span>
                 )}
               </div>
             )}
          </div>
          
          {/* Simple, Ultra-Premium Glowing Chevron navigation indicator */}
          <div className="flex items-center justify-center shrink-0 pl-1">
            <div className="h-10 w-10 rounded-full bg-white/5 border border-white/5 text-muted-foreground/50 flex items-center justify-center transition-all duration-300 group-hover:bg-primary/20 group-hover:border-primary/30 group-hover:text-primary group-hover:scale-105 active:scale-95 shadow-sm">
              <ChevronRight className="h-4.5 w-4.5 group-hover:translate-x-0.5 transition-transform duration-300" />
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  const cardContent = (
    <div className="flex flex-col">
      {/* Typographic Header Panel */}
      <div className="relative shrink-0 py-6 px-5 border-b border-border bg-surface-2/60 rounded-card overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <Badge className="bg-primary text-primary-foreground border-none type-micro font-semibold px-3 py-1 rounded-full">
              {cuisine || 'Dining'}
            </Badge>
            <div className="px-3 py-1 rounded-full bg-surface-1 border border-border text-foreground type-micro font-semibold">
              {priceRange === 'budget' ? '₹' : priceRange === 'mid' ? '₹₹' : priceRange === 'premium' ? '₹₹₹' : '₹₹₹₹'}
            </div>
            {experience._visitCount && experience._visitCount > 1 && (
              <div className="px-3 py-1 rounded-full bg-surface-1 border border-border text-muted-foreground type-micro font-semibold">
                {experience._visitCount} Visits
              </div>
            )}
          </div>

          <h2 className="type-title-l text-foreground leading-tight break-words">
            {restaurantName}
          </h2>

          <div className="flex flex-wrap items-center gap-3 mt-3 text-muted-foreground type-label">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-primary shrink-0" />
              <span>{visitDate ? format(new Date(visitDate), 'MMMM d, yyyy') : 'Undated Visit'}</span>
            </div>
            {location?.address && (
              <div className="flex items-center gap-1.5 min-w-0">
                <MapPin className="h-4 w-4 text-destructive shrink-0" />
                <span className="truncate">{location.address}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Details Section */}
      <div className="px-8 py-10 space-y-12 flex-1 pb-32">
        {/* Overall Experience Review Section */}
        {(overallNotes || overallRating) && (
          <div className="space-y-6 animate-in fade-in-50 duration-500">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/15">
                <Quote className="h-4.5 w-4.5 text-amber-400" />
              </div>
              <h3 className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground/60">Overall Experience</h3>
            </div>
            
            <div className="relative rounded-[2.5rem] overflow-hidden bg-gradient-to-br from-card/60 via-card/40 to-background/30 border border-white/10 p-6 sm:p-8 shadow-xl">
              {/* Subtle background glow blob */}
              <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-[60px] pointer-events-none" />
              
              <div className="flex flex-col gap-5 relative z-10">
                {overallRating && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-muted-foreground/50 uppercase tracking-widest">Visit Rating</span>
                    <div className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star 
                          key={s} 
                          className={cn(
                            "h-4 w-4", 
                            s <= overallRating! 
                              ? "text-amber-400 fill-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]" 
                              : "text-muted-foreground/15"
                          )} 
                        />
                      ))}
                    </div>
                  </div>
                )}
                
                {overallNotes && (
                  <div className="relative pl-5 border-l-2 border-primary/30">
                    <div className="text-base sm:text-lg text-muted-foreground/90 leading-relaxed font-semibold italic">
                      <FormattedText text={overallNotes} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Dishes Highlight List */}
        {dishes.length > 0 && (
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/15">
                  <Utensils className="h-4.5 w-4.5 text-primary" />
                </div>
                <h3 className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground/60">Ordered Items</h3>
              </div>
              <div className="h-px flex-1 bg-white/5 mx-6" />
              <Badge variant="outline" className="rounded-full border-primary/20 text-primary font-black uppercase text-[9px] px-3 py-1">
                {dishes.length} Items
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-6">
              {dishes.map((dish, idx) => (
                <motion.div 
                  key={dish.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + idx * 0.08 }}
                  className="group relative bg-gradient-to-br from-card/40 via-card/30 to-background/50 backdrop-blur-2xl border border-white/5 rounded-[2rem] p-6 shadow-xl hover:border-primary/20 hover:shadow-primary/5 transition-all duration-300 overflow-hidden"
                >
                  <div className="flex items-start gap-5">
                    {/* Gourmet Status Icon Badge (Left Column) */}
                    <div className={cn(
                      "h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 border shadow-sm transition-all duration-300 group-hover:scale-105",
                      dish.status === 'liked' ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" :
                      dish.status === 'not-recommended' ? "bg-rose-500/10 border-rose-500/20 text-rose-400" :
                      "bg-white/5 border-white/5 text-muted-foreground/50"
                    )}>
                      {dish.status === 'liked' ? (
                        <Star className="h-5 w-5 fill-emerald-400 text-emerald-400" />
                      ) : dish.status === 'not-recommended' ? (
                        <ThumbsDown className="h-5 w-5 fill-rose-400/10 text-rose-400" />
                      ) : (
                        <Utensils className="h-5 w-5 text-muted-foreground/40" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-center">
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-1.5">
                        <h4 className="font-extrabold text-lg sm:text-xl tracking-tight text-foreground group-hover:text-primary transition-colors duration-300">
                          {dish.name}
                        </h4>
                        
                        <Badge className={cn(
                          "shrink-0 text-[8px] font-black uppercase tracking-widest border-none px-3 py-1 rounded-full shadow-sm",
                          dish.status === 'liked' ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400" : 
                          dish.status === 'not-recommended' ? "bg-rose-500/10 border border-rose-500/20 text-rose-400" : 
                          "bg-white/5 border-white/5 text-muted-foreground/60"
                        )}>
                          {dish.status === 'liked' ? 'Must Try' : dish.status === 'not-recommended' ? 'Avoid' : 'Neutral'}
                        </Badge>
                      </div>
                      
                      {/* Price & Rating Bar */}
                      {(dish.price || dish.rating) && (
                        <div className="flex items-center gap-3.5 mb-3 flex-wrap">
                          {dish.price && (
                            <span className="text-[10px] font-black text-primary uppercase tracking-wider bg-primary/10 px-2 py-0.5 rounded-md border border-primary/20">
                              ₹{dish.price}
                            </span>
                          )}
                          {dish.rating && (
                            <div className="flex gap-0.5">
                              {[1, 2, 3, 4, 5].map(s => (
                                <Star 
                                  key={s} 
                                  className={cn(
                                    "h-3.5 w-3.5", 
                                    s <= dish.rating! 
                                      ? "text-amber-400 fill-amber-400" 
                                      : "text-muted-foreground/10"
                                  )} 
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Dish Notes in Blockquote */}
                      {dish.notes && (
                        <div className="relative mt-2.5 pl-4 border-l border-primary/20">
                          <FormattedText 
                            text={dish.notes} 
                            className="text-sm leading-relaxed text-muted-foreground/80 font-medium italic" 
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );

  const expandedFooter = (
    <div className="flex items-center gap-2.5 w-full">
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onEdit?.(); }}
        className="flex-1 min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
      >
        <Edit className="h-4 w-4" />
        <span>Edit</span>
      </button>

      <DiningEntryForm
        trigger={
          <button
            type="button"
            className="flex-1 min-h-[48px] rounded-tile bg-surface-2 border border-border text-foreground type-label font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
          >
            <Utensils className="h-4 w-4" />
            <span>Revisit</span>
          </button>
        }
        initialData={{
          ...experience,
          id: '',
          visitDate: new Date().toISOString(),
          dishes: [],
          overallNotes: '',
          overallRating: undefined,
        }}
      />

      {onRepeat && (
        <button
          type="button"
          aria-label="Order again"
          onClick={(e) => { e.stopPropagation(); onRepeat(); }}
          className="h-12 px-3.5 rounded-tile bg-primary-container text-primary-on-container type-label font-semibold shrink-0 flex items-center gap-1.5 active:scale-95 transition-transform"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Order again</span>
        </button>
      )}

      <button
        type="button"
        aria-label="Copy experience summary"
        onClick={(e) => { e.stopPropagation(); handleCopyText(); }}
        className="h-12 w-12 rounded-tile bg-surface-2 border border-border text-foreground shrink-0 flex items-center justify-center active:scale-95 transition-transform"
      >
        {copied ? <Check className="h-5 w-5 text-success" /> : <Copy className="h-5 w-5" />}
      </button>

      <button
        type="button"
        aria-label="Delete experience"
        onClick={(e) => { e.stopPropagation(); onDelete?.(); }}
        className="h-12 w-12 rounded-tile bg-destructive/15 text-destructive shrink-0 flex items-center justify-center active:scale-95 transition-transform"
      >
        <Trash2 className="h-5 w-5" />
      </button>
    </div>
  );

  return (
    <FullScreenSheet
      open={true}
      onOpenChange={(open) => {
        if (!open) onClose?.();
      }}
      navigationStyle="back"
      title={restaurantName}
      subtitle={cuisine || 'Dining'}
      headerRight={
        <button
          type="button"
          aria-label="Share experience"
          onClick={(e) => { e.stopPropagation(); onShare?.(); }}
          className="h-11 w-11 rounded-full flex items-center justify-center text-foreground active:bg-surface-2 transition-colors"
        >
          <Share2 className="h-5 w-5" />
        </button>
      }
      footer={expandedFooter}
    >
      <div className="pt-2 pb-4">
        {cardContent}
      </div>
    </FullScreenSheet>
  );
});

ExperienceCard.displayName = "ExperienceCard";
