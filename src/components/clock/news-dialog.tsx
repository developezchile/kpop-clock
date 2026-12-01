"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { NewsItem } from "@/app/api/news/route";

interface NewsDialogProps {
  item: NewsItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NewsDialog({ item, open, onOpenChange }: NewsDialogProps) {
  if (!item) return null;

  const date = item.date
    ? new Intl.DateTimeFormat("es", { dateStyle: "long", timeStyle: "short" }).format(item.date)
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[85dvh] flex-col p-6 sm:max-w-2xl"
      >
        <DialogHeader>
          <p className="text-sm text-emerald-400">
            Soompi{date && <span className="text-muted-foreground"> · {date}</span>}
          </p>
          <DialogTitle className="text-2xl leading-tight font-semibold text-balance" lang="en">
            {item.title}
          </DialogTitle>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto overscroll-contain" tabIndex={0}>
          <DialogDescription className="text-lg leading-relaxed" lang="en">
            {item.summary || "Esta noticia no incluye resumen."}
          </DialogDescription>
        </div>
        <DialogClose render={<Button size="lg" variant="secondary" className="h-11 shrink-0" />}>
          Cerrar
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
