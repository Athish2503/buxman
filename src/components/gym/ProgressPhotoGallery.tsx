import React, { useState, useMemo } from 'react';
import { 
  Camera, Image as ImageIcon, Eye, EyeOff, Trash2, Columns, Calendar, Tag, Plus, Check, Sparkles, 
  Edit3, Sliders, Maximize2, ArrowLeftRight, Layers, Grid, ChevronRight, X
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Camera as CapCamera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ProgressPhoto, PoseTag } from '@/types/gym';
import { gymService } from '@/lib/gym-storage';
import { toast } from '@/lib/toast';
import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { format, parseISO } from 'date-fns';
import { mediaStorage } from '@/lib/media-storage';
import { compressImageDataUrl } from '@/lib/image-utils';
import { MediaImage } from '@/components/ui/m';

export const ProgressPhotoGallery: React.FC = () => {
  const [photos, setPhotos] = useState<ProgressPhoto[]>(() => gymService.getProgressPhotos());
  const [isBlurred, setIsBlurred] = useState<boolean>(true);
  const [selectedPose, setSelectedPose] = useState<string>('ALL');
  const [viewLayout, setViewLayout] = useState<'grouped' | 'grid'>('grouped');

  // Add Photo State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [photoDataUri, setPhotoDataUri] = useState<string>('');
  const [poseTag, setPoseTag] = useState<PoseTag>('Front');
  const [notes, setNotes] = useState('');

  // View / Detail Modal State
  const [viewingPhoto, setViewingPhoto] = useState<ProgressPhoto | null>(null);
  const [overrideBlur, setOverrideBlur] = useState(false);

  // Edit Photo State
  const [editingPhoto, setEditingPhoto] = useState<ProgressPhoto | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editPose, setEditPose] = useState<PoseTag>('Front');
  const [editNotes, setEditNotes] = useState('');

  // Comparison Tool State
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [photoA, setPhotoA] = useState<ProgressPhoto | null>(null);
  const [photoB, setPhotoB] = useState<ProgressPhoto | null>(null);
  const [compareMode, setCompareMode] = useState<'split' | 'side-by-side'>('split');
  const [compareSlider, setCompareSlider] = useState(50);

  const refreshPhotos = () => {
    setPhotos(gymService.getProgressPhotos());
  };

  const handleCapturePhoto = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        const image = await CapCamera.getPhoto({
          quality: 85,
          allowEditing: false,
          resultType: CameraResultType.DataUrl,
          source: CameraSource.Camera,
        });
        if (image.dataUrl) {
          setPhotoDataUri(image.dataUrl);
          setIsAddModalOpen(true);
        }
      } catch (err) {
        toast.error('Could not capture photo');
      }
    } else {
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'image/*';
      fileInput.onchange = (e: any) => {
        const file = e.target?.files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onloadend = () => {
            setPhotoDataUri(reader.result as string);
            setIsAddModalOpen(true);
          };
          reader.readAsDataURL(file);
        }
      };
      fileInput.click();
    }
  };

  const handleSavePhoto = async () => {
    if (!photoDataUri) return;
    const compressed = await compressImageDataUrl(photoDataUri);
    const mediaRef = await mediaStorage.saveImage('gym_progress_' + Date.now(), compressed);
    gymService.addProgressPhoto({
      date: new Date().toISOString().split('T')[0],
      photoUri: mediaRef,
      pose: poseTag,
      notes: notes.trim() || undefined,
    });
    haptics.success();
    toast.success('Progress photo saved!');
    refreshPhotos();
    setIsAddModalOpen(false);
    setPhotoDataUri('');
    setNotes('');
  };

  const handleOpenEdit = (photo: ProgressPhoto, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingPhoto(photo);
    setEditDate(photo.date);
    setEditPose(photo.pose);
    setEditNotes(photo.notes || '');
    if (viewingPhoto?.id === photo.id) {
      setViewingPhoto(null);
    }
  };

  const handleSaveEdit = () => {
    if (!editingPhoto) return;
    const updated: ProgressPhoto = {
      ...editingPhoto,
      date: editDate || editingPhoto.date,
      pose: editPose,
      notes: editNotes.trim() || undefined,
    };
    gymService.updateProgressPhoto(updated);
    haptics.success();
    toast.success('Photo details updated!');
    refreshPhotos();
    setEditingPhoto(null);
  };

  const handleDeletePhoto = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    gymService.deleteProgressPhoto(id);
    toast.success('Photo removed');
    refreshPhotos();
    if (viewingPhoto?.id === id) setViewingPhoto(null);
  };

  const handleOpenCompareWith = (photo: ProgressPhoto, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const samePosePhotos = photos.filter(p => p.pose === photo.pose);
    const otherPhoto = samePosePhotos.find(p => p.id !== photo.id) || photos.find(p => p.id !== photo.id) || photos[0];
    
    // Sort photoA as older, photoB as newer
    if (otherPhoto && new Date(photo.date).getTime() < new Date(otherPhoto.date).getTime()) {
      setPhotoA(photo);
      setPhotoB(otherPhoto);
    } else {
      setPhotoA(otherPhoto || photo);
      setPhotoB(photo);
    }
    setViewingPhoto(null);
    setIsCompareOpen(true);
  };

  const filteredPhotos = useMemo(() => {
    return photos.filter((p) => selectedPose === 'ALL' || p.pose === selectedPose);
  }, [photos, selectedPose]);

  // Group photos by date
  const groupedPhotos = useMemo(() => {
    const map = new Map<string, ProgressPhoto[]>();
    filteredPhotos.forEach((photo) => {
      const d = photo.date;
      if (!map.has(d)) map.set(d, []);
      map.get(d)!.push(photo);
    });
    return Array.from(map.entries()).sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime());
  }, [filteredPhotos]);

  const formatDateLabel = (dateStr: string) => {
    try {
      const parsed = parseISO(dateStr);
      return format(parsed, 'EEEE, d MMMM yyyy');
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Actions */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={handleCapturePhoto}
            className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs shadow-md shadow-emerald-500/20 font-bold"
          >
            <Camera className="w-3.5 h-3.5 mr-1.5" />
            Add Photo
          </Button>

          {photos.length >= 2 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setPhotoA(photos[photos.length - 1]);
                setPhotoB(photos[0]);
                setIsCompareOpen(true);
              }}
              className="border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 rounded-xl text-xs font-bold"
            >
              <Columns className="w-3.5 h-3.5 mr-1.5" />
              Compare
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* View layout toggle: Grouped vs Grid */}
          <div className="flex items-center bg-card/60 border border-border/40 p-0.5 rounded-xl">
            <button
              onClick={() => setViewLayout('grouped')}
              className={cn(
                "px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-all",
                viewLayout === 'grouped' ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "text-muted-foreground hover:text-foreground"
              )}
              title="Grouped by Day"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Days</span>
            </button>
            <button
              onClick={() => setViewLayout('grid')}
              className={cn(
                "px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-all",
                viewLayout === 'grid' ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "text-muted-foreground hover:text-foreground"
              )}
              title="Flat Grid View"
            >
              <Grid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Grid</span>
            </button>
          </div>

          {/* Blur / Privacy Lock Toggle */}
          <button
            onClick={() => setIsBlurred(!isBlurred)}
            className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-foreground bg-card/60 border border-border/40 px-2.5 py-1.5 rounded-xl transition-colors"
          >
            {isBlurred ? (
              <>
                <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Privacy Blur: ON</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Privacy Blur: OFF</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Pose Filter Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {['ALL', 'Front', 'Back', 'Side', 'Flex'].map((pose) => (
          <Badge
            key={pose}
            variant={selectedPose === pose ? 'default' : 'outline'}
            className={cn(
              "cursor-pointer text-xs rounded-xl px-3 py-1 font-bold whitespace-nowrap transition-all",
              selectedPose === pose ? "bg-emerald-500 text-white shadow-sm" : "border-border/40 hover:border-emerald-500/40"
            )}
            onClick={() => setSelectedPose(pose)}
          >
            {pose}
          </Badge>
        ))}
      </div>

      {/* Photos Display */}
      {filteredPhotos.length === 0 ? (
        <div className="text-center py-12 bg-card/40 border border-border/40 rounded-2xl p-6">
          <ImageIcon className="w-10 h-10 text-muted-foreground mx-auto mb-2 opacity-50" />
          <h4 className="text-sm font-semibold text-foreground">No progress photos logged yet</h4>
          <p className="text-xs text-muted-foreground max-w-xs mx-auto mt-1">
            Snap body progress photos over time to visually track your body transformation.
          </p>
        </div>
      ) : viewLayout === 'grouped' ? (
        /* ── Grouped by Day View ── */
        <div className="space-y-6">
          {groupedPhotos.map(([dateStr, dayPhotos]) => (
            <div key={dateStr} className="bg-card/40 border border-border/40 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-bold text-foreground">{formatDateLabel(dateStr)}</span>
                  <Badge variant="outline" className="text-[10px] font-mono border-emerald-500/30 text-emerald-400 bg-emerald-500/10">
                    {dayPhotos.length} {dayPhotos.length === 1 ? 'photo' : 'photos'}
                  </Badge>
                </div>
                <div className="flex items-center gap-1">
                  {Array.from(new Set(dayPhotos.map(p => p.pose))).map(p => (
                    <span key={p} className="text-[9px] font-bold bg-muted/50 px-1.5 py-0.5 rounded text-muted-foreground">
                      {p}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {dayPhotos.map((photo) => (
                  <div
                    key={photo.id}
                    onClick={() => setViewingPhoto(photo)}
                    className="group relative bg-card border border-border/50 rounded-2xl overflow-hidden aspect-[3/4] cursor-pointer hover:border-emerald-500/50 transition-all shadow-sm"
                  >
                    <MediaImage
                      src={photo.photoUri}
                      alt={`Progress ${photo.pose}`}
                      className={`w-full h-full object-cover transition-all duration-300 ${
                        isBlurred ? 'blur-md group-hover:blur-none scale-105' : ''
                      }`}
                    />

                    <div className="absolute top-2 left-2 right-2 flex items-center justify-between pointer-events-none">
                      <span className="text-[10px] font-bold bg-background/80 backdrop-blur-md px-2 py-0.5 rounded-md text-foreground border border-border/40">
                        {photo.pose}
                      </span>
                      <span className="text-[9px] bg-black/60 text-white backdrop-blur-md px-1.5 py-0.5 rounded-md font-mono">
                        {photo.date}
                      </span>
                    </div>

                    {/* Quick action buttons overlay */}
                    <div className="absolute bottom-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => handleOpenCompareWith(photo, e)}
                        title="Compare Photo"
                        className="w-7 h-7 rounded-xl bg-background/90 text-emerald-400 flex items-center justify-center border border-border/40 shadow-sm active:scale-95"
                      >
                        <Columns className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => handleOpenEdit(photo, e)}
                        title="Edit Details"
                        className="w-7 h-7 rounded-xl bg-background/90 text-sky-400 flex items-center justify-center border border-border/40 shadow-sm active:scale-95"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => handleDeletePhoto(photo.id, e)}
                        title="Delete Photo"
                        className="w-7 h-7 rounded-xl bg-destructive/90 text-white flex items-center justify-center shadow-sm active:scale-95"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* ── Flat Grid View ── */
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {filteredPhotos.map((photo) => (
            <div
              key={photo.id}
              onClick={() => setViewingPhoto(photo)}
              className="group relative bg-card border border-border/50 rounded-2xl overflow-hidden aspect-[3/4] cursor-pointer hover:border-emerald-500/50 transition-all shadow-sm"
            >
              <MediaImage
                src={photo.photoUri}
                alt={`Progress ${photo.pose}`}
                className={`w-full h-full object-cover transition-all duration-300 ${
                  isBlurred ? 'blur-md group-hover:blur-none scale-105' : ''
                }`}
              />

              <div className="absolute top-2 left-2 right-2 flex items-center justify-between pointer-events-none">
                <span className="text-[10px] font-bold bg-background/80 backdrop-blur-md px-2 py-0.5 rounded-md text-foreground border border-border/40">
                  {photo.pose}
                </span>
                <span className="text-[9px] bg-black/60 text-white backdrop-blur-md px-1.5 py-0.5 rounded-md font-mono">
                  {photo.date}
                </span>
              </div>

              {/* Quick action buttons overlay */}
              <div className="absolute bottom-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={(e) => handleOpenCompareWith(photo, e)}
                  title="Compare Photo"
                  className="w-7 h-7 rounded-xl bg-background/90 text-emerald-400 flex items-center justify-center border border-border/40 shadow-sm active:scale-95"
                >
                  <Columns className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={(e) => handleOpenEdit(photo, e)}
                  title="Edit Details"
                  className="w-7 h-7 rounded-xl bg-background/90 text-sky-400 flex items-center justify-center border border-border/40 shadow-sm active:scale-95"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={(e) => handleDeletePhoto(photo.id, e)}
                  title="Delete Photo"
                  className="w-7 h-7 rounded-xl bg-destructive/90 text-white flex items-center justify-center shadow-sm active:scale-95"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Photo View / Detail Modal ── */}
      <Dialog open={!!viewingPhoto} onOpenChange={(open) => !open && setViewingPhoto(null)}>
        <DialogContent className="max-w-md bg-background/95 backdrop-blur-xl border-border/60 p-5 rounded-2xl">
          {viewingPhoto && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <Badge className="bg-emerald-500 text-white">{viewingPhoto.pose}</Badge>
                    <span>{formatDateLabel(viewingPhoto.date)}</span>
                  </h3>
                  {viewingPhoto.notes && (
                    <p className="text-xs text-muted-foreground mt-1 italic">"{viewingPhoto.notes}"</p>
                  )}
                </div>
                <button
                  onClick={() => setOverrideBlur(!overrideBlur)}
                  className="text-xs font-bold text-muted-foreground hover:text-foreground bg-muted/40 px-2.5 py-1 rounded-xl flex items-center gap-1 border border-border/40"
                >
                  {isBlurred && !overrideBlur ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5 text-amber-400" />}
                  <span>{isBlurred && !overrideBlur ? 'Reveal' : 'Blur'}</span>
                </button>
              </div>

              {/* Full Image Container */}
              <div className="w-full max-h-[60vh] aspect-[3/4] rounded-2xl overflow-hidden border border-border/50 bg-black relative">
                <MediaImage
                  src={viewingPhoto.photoUri}
                  alt={viewingPhoto.pose}
                  className={cn(
                    "w-full h-full object-contain transition-all duration-300",
                    isBlurred && !overrideBlur ? "blur-xl" : ""
                  )}
                />
              </div>

              {/* Actions Footer */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/30">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleOpenCompareWith(viewingPhoto)}
                  className="flex-1 rounded-xl text-xs font-bold border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
                >
                  <Columns className="w-3.5 h-3.5 mr-1.5" /> Compare
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleOpenEdit(viewingPhoto)}
                  className="flex-1 rounded-xl text-xs font-bold border-sky-500/40 text-sky-400 hover:bg-sky-500/10"
                >
                  <Edit3 className="w-3.5 h-3.5 mr-1.5" /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => handleDeletePhoto(viewingPhoto.id)}
                  className="rounded-xl text-xs font-bold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Edit Photo Modal ── */}
      <Dialog open={!!editingPhoto} onOpenChange={(open) => !open && setEditingPhoto(null)}>
        <DialogContent className="max-w-sm bg-background/95 backdrop-blur-xl border-border/60 p-5 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <Edit3 className="w-4 h-4 text-sky-400" /> Edit Progress Photo
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Update date, pose tag, or notes for this photo entry.
            </DialogDescription>
          </DialogHeader>

          {editingPhoto && (
            <div className="space-y-4 pt-2">
              <div className="w-full h-36 rounded-xl overflow-hidden border border-border/50">
                <MediaImage src={editingPhoto.photoUri} alt="Preview" className="w-full h-full object-cover" />
              </div>

              <div>
                <Label className="text-xs font-bold text-muted-foreground">Date Taken</Label>
                <Input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="mt-1 h-10 bg-muted/30 border-border/40 font-bold text-xs rounded-xl"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-muted-foreground">Pose Tag</Label>
                <div className="grid grid-cols-4 gap-1.5 mt-1">
                  {(['Front', 'Back', 'Side', 'Flex'] as PoseTag[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setEditPose(p)}
                      className={cn(
                        "py-1.5 text-xs font-bold rounded-xl border transition-all",
                        editPose === p
                          ? "bg-emerald-500 text-white border-emerald-400 shadow-sm"
                          : "bg-muted/40 border-border/40 text-muted-foreground"
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label className="text-xs font-bold text-muted-foreground">Notes / Comments</Label>
                <Textarea
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="e.g. Morning fasting, post workout"
                  className="mt-1 bg-muted/30 border-border/40 text-xs min-h-[60px] rounded-xl resize-none font-medium"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <Button variant="ghost" onClick={() => setEditingPhoto(null)} className="flex-1 rounded-xl">
                  Cancel
                </Button>
                <Button
                  onClick={handleSaveEdit}
                  className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold"
                >
                  <Check className="w-4 h-4 mr-1.5" /> Save Changes
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Add Photo Modal ── */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="max-w-sm bg-background/95 backdrop-blur-xl border-border/60 p-5 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">Save Progress Photo</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Tag pose and details for this photo entry.
            </DialogDescription>
          </DialogHeader>

          {photoDataUri && (
            <div className="w-full h-48 rounded-xl overflow-hidden border border-border/50">
              <img src={photoDataUri} alt="Preview" className="w-full h-full object-cover" />
            </div>
          )}

          <div className="space-y-3 pt-2">
            <div>
              <Label className="text-xs font-bold text-muted-foreground">Pose Tag</Label>
              <div className="grid grid-cols-4 gap-1.5 mt-1">
                {(['Front', 'Back', 'Side', 'Flex'] as PoseTag[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPoseTag(p)}
                    className={cn(
                      "py-1.5 text-xs font-bold rounded-xl border transition-all",
                      poseTag === p
                        ? "bg-emerald-500 text-white border-emerald-400 shadow-sm"
                        : "bg-muted/40 border-border/40 text-muted-foreground"
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-muted-foreground">Notes (Optional)</Label>
              <Input
                placeholder="e.g. Week 4 check-in"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 h-9 bg-muted/40 border-border/40 text-xs rounded-xl"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <Button variant="ghost" onClick={() => setIsAddModalOpen(false)} className="flex-1 rounded-xl">
                Cancel
              </Button>
              <Button
                onClick={handleSavePhoto}
                className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold"
              >
                <Check className="w-4 h-4 mr-1.5" /> Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Interactive Comparison Dialog ── */}
      <Dialog open={isCompareOpen} onOpenChange={setIsCompareOpen}>
        <DialogContent className="max-w-lg bg-background/95 backdrop-blur-xl border-border/60 p-5 rounded-2xl">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-lg font-bold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-400" /> Progress Photo Comparison
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Compare two photos to visually measure body transformation.
                </DialogDescription>
              </div>
              <div className="flex items-center bg-muted/40 border border-border/40 p-0.5 rounded-xl">
                <button
                  onClick={() => setCompareMode('split')}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-bold transition-all",
                    compareMode === 'split' ? "bg-emerald-500 text-white shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Slider
                </button>
                <button
                  onClick={() => setCompareMode('side-by-side')}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-bold transition-all",
                    compareMode === 'side-by-side' ? "bg-emerald-500 text-white shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Side by Side
                </button>
              </div>
            </div>
          </DialogHeader>

          {/* Selectors for Before & After */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                Before Photo
              </label>
              <select
                value={photoA?.id || ''}
                onChange={(e) => setPhotoA(photos.find((p) => p.id === e.target.value) || null)}
                className="w-full bg-muted/50 text-xs rounded-xl p-2 border border-border/40 text-foreground font-medium"
              >
                {photos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.date} ({p.pose})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block mb-1">
                After Photo
              </label>
              <select
                value={photoB?.id || ''}
                onChange={(e) => setPhotoB(photos.find((p) => p.id === e.target.value) || null)}
                className="w-full bg-muted/50 text-xs rounded-xl p-2 border border-border/40 text-foreground font-medium"
              >
                {photos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.date} ({p.pose})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Comparison Viewport */}
          {compareMode === 'split' && photoA && photoB ? (
            /* Interactive Split-Slider View */
            <div className="space-y-3 pt-2">
              <div className="relative w-full h-[340px] rounded-2xl overflow-hidden border border-border/50 bg-black select-none">
                {/* Background Image: Photo B (After) */}
                <MediaImage
                  src={photoB.photoUri}
                  alt="After"
                  className="absolute inset-0 w-full h-full object-cover"
                />

                {/* Foreground Image: Photo A (Before) clipped by slider */}
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ width: `${compareSlider}%` }}
                >
                  <MediaImage
                    src={photoA.photoUri}
                    alt="Before"
                    className="w-full h-full object-cover max-w-none"
                    style={{ width: `${10000 / compareSlider}%` }}
                  />
                </div>

                {/* Vertical Divider Handle */}
                <div
                  className="absolute top-0 bottom-0 w-1 bg-white shadow-[0_0_12px_rgba(255,255,255,0.8)] z-10 flex items-center justify-center -ml-0.5 pointer-events-none"
                  style={{ left: `${compareSlider}%` }}
                >
                  <div className="w-7 h-7 rounded-full bg-white text-zinc-950 flex items-center justify-center shadow-lg border border-border/30">
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  </div>
                </div>

                {/* Labels overlay */}
                <div className="absolute top-2 left-2 z-20">
                  <Badge className="bg-black/70 text-white backdrop-blur-md text-[10px] font-mono">
                    Before: {photoA.date}
                  </Badge>
                </div>
                <div className="absolute top-2 right-2 z-20">
                  <Badge className="bg-emerald-500/90 text-white backdrop-blur-md text-[10px] font-mono">
                    After: {photoB.date}
                  </Badge>
                </div>
              </div>

              {/* Slider Controls */}
              <div className="flex items-center gap-3 px-1">
                <span className="text-[10px] font-bold text-muted-foreground uppercase">Before</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={compareSlider}
                  onChange={(e) => setCompareSlider(Number(e.target.value))}
                  className="flex-1 accent-emerald-500 cursor-pointer h-2 bg-muted rounded-lg"
                />
                <span className="text-[10px] font-bold text-emerald-400 uppercase">After</span>
              </div>
            </div>
          ) : (
            /* Side by Side View */
            <div className="grid grid-cols-2 gap-3 py-2">
              <div className="space-y-2">
                <div className="w-full h-56 rounded-xl overflow-hidden border border-border/50 bg-card">
                  {photoA ? (
                    <MediaImage src={photoA.photoUri} alt="Before" className="w-full h-full object-cover" />
                  ) : (
                    <div className="flex items-center justify-center h-full text-xs text-muted-foreground">Select Photo</div>
                  )}
                </div>
                {photoA && (
                  <div className="text-[11px] text-center text-muted-foreground font-mono">{photoA.date} ({photoA.pose})</div>
                )}
              </div>

              <div className="space-y-2">
                <div className="w-full h-56 rounded-xl overflow-hidden border border-border/50 bg-card">
                  {photoB ? (
                    <MediaImage src={photoB.photoUri} alt="After" className="w-full h-full object-cover" />
                  ) : (
                    <div className="flex items-center justify-center h-full text-xs text-muted-foreground">Select Photo</div>
                  )}
                </div>
                {photoB && (
                  <div className="text-[11px] text-center text-emerald-400 font-mono">{photoB.date} ({photoB.pose})</div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
