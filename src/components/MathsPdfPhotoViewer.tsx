import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  Grid2x2,
  Maximize2,
  Minimize2,
  ScrollText,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { MathsUnitPhoto } from '../types/portal';

interface MathsPdfPhotoViewerProps {
  unitLabel: string;
  unitTitle: string;
  pdfName?: string;
  logoUrl?: string;
  photos: MathsUnitPhoto[];
  isLoadingPhotos?: boolean;
  defaultFullscreen?: boolean;
  onCloseFullscreen?: () => void;
  headerAction?: {
    label: string;
    onClick: () => void;
  };
  extraHeaderActions?: Array<{
    label: string;
    onClick: () => void;
  }>;
}

const ZOOM_PRESETS = [
  { label: 'Fit', factor: 1 },
  { label: '125%', factor: 1.25 },
  { label: '150%', factor: 1.5 },
  { label: '200%', factor: 2 },
] as const;

const WIDTH_ZOOM_CLASSES = [
  'w-full',
  'w-[125%] min-w-[125%]',
  'w-[150%] min-w-[150%]',
  'w-[190%] min-w-[190%]',
] as const;

export function MathsPdfPhotoViewer({
  unitLabel,
  unitTitle,
  pdfName,
  logoUrl,
  photos,
  isLoadingPhotos = false,
  defaultFullscreen = false,
  onCloseFullscreen,
  headerAction,
  extraHeaderActions,
}: MathsPdfPhotoViewerProps) {
  const [viewMode, setViewMode] = useState<'pdf' | 'grid'>('pdf');
  const [fitMode, setFitMode] = useState<'page' | 'width'>('page');
  const [zoomIndex, setZoomIndex] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isFullscreenPdf, setIsFullscreenPdf] = useState<boolean>(defaultFullscreen);
  const [hideControls, setHideControls] = useState<boolean>(false);
  const [dimensionsById, setDimensionsById] = useState<Record<string, { w: number; h: number }>>(
    {}
  );

  const pageRefs = useRef<Array<HTMLDivElement | null>>([]);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCurrentPage(1);
    setIsFullscreenPdf(defaultFullscreen);
  }, [unitTitle, photos.length, defaultFullscreen]);

  // Track visible page while scrolling inside PDF container
  useEffect(() => {
    if (viewMode !== 'pdf' || photos.length === 0) return;

    const rootEl = scrollContainerRef.current;
    if (!rootEl) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestRatio = 0;
        let bestPage = -1;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= bestRatio) {
            const pageAttr = Number((entry.target as HTMLElement).dataset.page || '0');
            if (pageAttr > 0) {
              bestRatio = entry.intersectionRatio;
              bestPage = pageAttr;
            }
          }
        }
        if (bestPage > 0) {
          setCurrentPage(bestPage);
        }
      },
      {
        root: rootEl,
        threshold: [0.2, 0.45, 0.7],
      }
    );

    pageRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [viewMode, photos.length, isFullscreenPdf, hideControls]);

  if (photos.length === 0) return null;

  const activeZoom = ZOOM_PRESETS[zoomIndex] || ZOOM_PRESETS[0];

  const jumpToPage = (pageNum: number) => {
    const clamped = Math.max(1, Math.min(photos.length, pageNum));
    setCurrentPage(clamped);
    setViewMode('pdf');
    window.setTimeout(() => {
      const target = pageRefs.current[clamped - 1];
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 30);
  };

  const handleOpenFullscreen = () => {
    setHideControls(false);
    setIsFullscreenPdf(true);
  };

  const handleCloseFullscreenReader = () => {
    setHideControls(false);
    setIsFullscreenPdf(false);
    if (onCloseFullscreen) {
      onCloseFullscreen();
    }
  };

  const resolvedDocTitle =
    (pdfName || '').trim() ||
    (unitTitle && unitTitle.trim().toLowerCase() !== unitLabel.trim().toLowerCase()
      ? `${unitLabel} · ${unitTitle}`
      : unitLabel || unitTitle || 'Document PDF');

  const handleImageLoad = (photoId: string, e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    setDimensionsById((prev) => {
      const existing = prev[photoId];
      if (
        existing &&
        existing.w === img.naturalWidth &&
        existing.h === img.naturalHeight
      ) {
        return prev;
      }
      return {
        ...prev,
        [photoId]: { w: img.naturalWidth, h: img.naturalHeight },
      };
    });
  };

  const getPageImageClasses = (photoId: string, fullscreenMode: boolean) => {
    const dims = dimensionsById[photoId];
    // Portrait / A4 vertical page detection (default portrait until loaded so A4 doesn't flash oversized)
    const isPortraitA4 = dims ? dims.h >= dims.w : true;

    if (!fullscreenMode) {
      if (fitMode === 'page' && zoomIndex === 0 && isPortraitA4) {
        return 'h-[76vh] w-auto max-w-full mx-auto block object-contain bg-white';
      }
      return 'w-full h-auto block object-contain bg-white';
    }

    // Full-screen mode:
    // For zoomed-in states, allow panning/scrolling wider than viewport
    if (zoomIndex > 0) {
      return 'w-full h-auto block object-contain bg-white';
    }

    if (fitMode === 'width') {
      return 'w-full h-auto block object-contain bg-white';
    }

    // Fit Full Screen + A4 Portrait Vertical Full Height ("Nilam Full Screen")
    if (isPortraitA4) {
      return hideControls
        ? 'h-[100dvh] w-auto max-w-[100vw] mx-auto block object-contain bg-white'
        : 'h-[calc(100dvh-3.5rem)] w-auto max-w-[100vw] mx-auto block object-contain bg-white';
    }

    // Landscape Full Screen Fit
    return hideControls
      ? 'max-h-[100dvh] w-full h-auto mx-auto block object-contain bg-white'
      : 'max-h-[calc(100dvh-3.5rem)] w-full h-auto mx-auto block object-contain bg-white';
  };

  const getPageWrapperClasses = (fullscreenMode: boolean) => {
    if (!fullscreenMode) {
      return zoomIndex === 0
        ? 'mx-auto w-full flex flex-col items-center space-y-2'
        : `mx-auto flex flex-col items-center space-y-2 ${WIDTH_ZOOM_CLASSES[zoomIndex]}`;
    }

    if (zoomIndex > 0) {
      return `mx-auto flex flex-col items-center ${WIDTH_ZOOM_CLASSES[zoomIndex]}`;
    }

    return 'w-full flex flex-col items-center justify-center';
  };

  const toolbar = (
    <div
      className={
        isFullscreenPdf
          ? 'bg-slate-950/95 border-b border-white/15 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0'
          : 'rounded-2xl bg-slate-900/95 border border-white/15 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5'
      }
    >
      {/* Document Title & Page Counter */}
      <div className="flex items-center gap-2 min-w-0">
        {onCloseFullscreen && isFullscreenPdf && (
          <button
            type="button"
            onClick={handleCloseFullscreenReader}
            aria-label="Back to chapters"
            className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        )}
        {logoUrl ? (
          <div className="w-7 h-7 rounded-full overflow-hidden ring-1 ring-white/35 shadow shrink-0">
            <img src={logoUrl} alt="Portal logo" className="w-full h-full object-cover" />
          </div>
        ) : (
          <div className="w-7 h-7 rounded-lg bg-rose-500/20 border border-rose-300/35 text-rose-200 flex items-center justify-center shrink-0">
            <FileText className="w-3.5 h-3.5" />
          </div>
        )}
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-white truncate">
            {resolvedDocTitle}
          </p>
          <p className="text-[11px] text-white/65 tabular-nums truncate">
            Page {currentPage} of {photos.length}
            {pdfName?.trim() && unitLabel ? ` · ${unitLabel}` : ''}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Page Stepper */}
        <div className="flex items-center gap-0.5 bg-slate-900 border border-white/15 rounded-lg p-0.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => jumpToPage(currentPage - 1)}
            aria-label="Previous page"
            className="p-1.5 rounded-md text-white hover:bg-white/15 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 text-xs font-bold text-cyan-200 tabular-nums whitespace-nowrap">
            {currentPage} / {photos.length}
          </span>
          <button
            type="button"
            disabled={currentPage >= photos.length}
            onClick={() => jumpToPage(currentPage + 1)}
            aria-label="Next page"
            className="p-1.5 rounded-md text-white hover:bg-white/15 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Fit Full Height vs Fit Width */}
        {viewMode === 'pdf' && (
          <div className="flex items-center gap-0.5 bg-slate-900 border border-white/15 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => {
                setFitMode('page');
                setZoomIndex(0);
              }}
              className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                fitMode === 'page' && zoomIndex === 0
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              A4 Full
            </button>
            <button
              type="button"
              onClick={() => {
                setFitMode('width');
                setZoomIndex(0);
              }}
              className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                fitMode === 'width' && zoomIndex === 0
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              Full Width
            </button>
          </div>
        )}

        {/* Zoom Controls */}
        {viewMode === 'pdf' && (
          <div className="flex items-center gap-0.5 bg-slate-900 border border-white/15 rounded-lg p-0.5">
            <button
              type="button"
              disabled={zoomIndex <= 0}
              onClick={() => setZoomIndex((idx) => Math.max(0, idx - 1))}
              aria-label="Zoom out"
              className="p-1.5 rounded-md text-white hover:bg-white/15 disabled:opacity-35 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomIndex(0)}
              className="px-1.5 py-1 rounded-md text-[11px] font-bold text-white/90 hover:bg-white/10 tabular-nums whitespace-nowrap cursor-pointer"
            >
              {activeZoom.label}
            </button>
            <button
              type="button"
              disabled={zoomIndex >= ZOOM_PRESETS.length - 1}
              onClick={() => setZoomIndex((idx) => Math.min(ZOOM_PRESETS.length - 1, idx + 1))}
              aria-label="Zoom in"
              className="p-1.5 rounded-md text-white hover:bg-white/15 disabled:opacity-35 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* PDF Scroll vs Grid Overview */}
        <div className="flex items-center gap-0.5 bg-slate-900 border border-white/15 rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('pdf')}
            className={`px-2 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              viewMode === 'pdf'
                ? 'bg-cyan-400 text-slate-950'
                : 'text-white/80 hover:text-white'
            }`}
          >
            <ScrollText className="w-3 h-3" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`px-2 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              viewMode === 'grid'
                ? 'bg-amber-300 text-slate-950'
                : 'text-white/80 hover:text-white'
            }`}
          >
            <Grid2x2 className="w-3 h-3" />
            <span>Pages</span>
          </button>
        </div>

        {headerAction && (
          <button
            type="button"
            onClick={headerAction.onClick}
            className="px-2.5 py-1.5 rounded-lg bg-amber-300/20 hover:bg-amber-300/30 border border-amber-300/35 text-amber-200 font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{headerAction.label}</span>
          </button>
        )}

        {extraHeaderActions?.map((action) => (
          <button
            key={action.label}
            type="button"
            onClick={action.onClick}
            className="px-2.5 py-1.5 rounded-lg bg-amber-300/20 hover:bg-amber-300/30 border border-amber-300/35 text-amber-200 font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{action.label}</span>
          </button>
        ))}

        {isFullscreenPdf ? (
          <>
            <button
              type="button"
              onClick={() => setHideControls(true)}
              aria-label="Hide toolbar for 100% full screen"
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Full Clean</span>
            </button>
            <button
              type="button"
              onClick={handleCloseFullscreenReader}
              aria-label="Close Full Screen Reader"
              className="p-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 border border-rose-300/30 text-rose-100 flex items-center justify-center shrink-0 cursor-pointer"
            >
              {onCloseFullscreen ? (
                <X className="w-4 h-4" />
              ) : (
                <Minimize2 className="w-4 h-4" />
              )}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={handleOpenFullscreen}
            className="px-3 py-1.5 rounded-lg bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/35 text-cyan-100 font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Full Screen</span>
          </button>
        )}
      </div>
    </div>
  );

  const hasUnloadedPages = isLoadingPhotos || photos.some((p) => !p.imageData);

  const renderDocumentViewport = (fullscreenMode: boolean) => (
    <>
      {hasUnloadedPages ? (
        <div
          className={`flex flex-col items-center justify-center gap-3 text-white/80 ${
            fullscreenMode
              ? 'flex-1 bg-slate-950'
              : 'rounded-2xl bg-slate-900/90 border border-white/15 py-20'
          }`}
        >
          <div className="w-8 h-8 rounded-full border-2 border-cyan-300 border-t-transparent animate-spin" />
          <p className="text-xs sm:text-sm font-bold text-cyan-200">
            Loading PDF pages ({photos.length})...
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div
          className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 p-3 overflow-y-auto ${
            fullscreenMode
              ? 'flex-1 bg-slate-950'
              : 'rounded-2xl bg-slate-900/80 border border-white/15'
          }`}
        >
          {photos.map((photo, idx) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => jumpToPage(idx + 1)}
              className={`group text-left rounded-xl overflow-hidden border transition-all cursor-pointer flex flex-col bg-white ${
                currentPage === idx + 1
                  ? 'border-cyan-400 ring-2 ring-cyan-300/60'
                  : 'border-white/20 hover:border-cyan-300/60'
              }`}
            >
              <div className="aspect-[3/4] w-full bg-slate-100 overflow-hidden p-1.5 flex items-center justify-center">
                <img
                  src={photo.imageData}
                  alt={`Page ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                  className="w-full h-full object-contain group-hover:scale-[1.02] transition-transform select-none"
                />
              </div>
              <div className="bg-slate-900 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-cyan-200 tabular-nums">Page {idx + 1}</span>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div
          ref={scrollContainerRef}
          className={
            fullscreenMode
              ? 'flex-1 w-full bg-slate-950 overflow-auto space-y-2'
              : 'rounded-2xl bg-slate-900/90 border border-white/15 overflow-auto px-2 sm:px-4 py-3 space-y-4 max-h-[82vh]'
          }
        >
          {photos.map((photo, idx) => (
            <div
              key={photo.id}
              ref={(el) => {
                pageRefs.current[idx] = el;
              }}
              data-page={idx + 1}
              className={getPageWrapperClasses(fullscreenMode)}
            >
              <div
                className={
                  fullscreenMode
                    ? 'bg-white shadow-2xl overflow-hidden flex items-center justify-center'
                    : 'w-full rounded-lg bg-white shadow-2xl overflow-hidden border border-slate-300/30 flex items-center justify-center'
                }
              >
                <img
                  src={photo.imageData}
                  alt={`Page ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                  onLoad={(e) => handleImageLoad(photo.id, e)}
                  className={`${getPageImageClasses(photo.id, fullscreenMode)} select-none`}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );

  if (isFullscreenPdf) {
    return (
      <div className="fixed inset-0 z-50 w-screen h-[100dvh] bg-slate-950 flex flex-col overflow-hidden">
        {!hideControls && toolbar}
        {renderDocumentViewport(true)}

        {hideControls && (
          <div className="fixed bottom-3 right-3 z-50 flex items-center gap-1.5 rounded-xl bg-slate-950/85 border border-white/20 p-1.5 shadow-2xl backdrop-blur-md">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => jumpToPage(currentPage - 1)}
              aria-label="Previous page"
              className="p-1.5 rounded-lg text-white hover:bg-white/15 disabled:opacity-35 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-bold text-cyan-200 tabular-nums">
              {currentPage} / {photos.length}
            </span>
            <button
              type="button"
              disabled={currentPage >= photos.length}
              onClick={() => jumpToPage(currentPage + 1)}
              aria-label="Next page"
              className="p-1.5 rounded-lg text-white hover:bg-white/15 disabled:opacity-35 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setHideControls(false)}
              className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Controls</span>
            </button>
            <button
              type="button"
              onClick={handleCloseFullscreenReader}
              aria-label="Close"
              className="p-1.5 rounded-lg bg-rose-500/30 hover:bg-rose-500/45 text-rose-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-slate-950/55 border border-white/15 p-3 sm:p-4 space-y-3">
      {toolbar}
      {renderDocumentViewport(false)}
    </div>
  );
}
