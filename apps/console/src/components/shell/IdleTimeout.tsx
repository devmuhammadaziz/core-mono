"use client";

import { useEffect, useRef, useState } from "react";
import { signOut } from "@/lib/bff-client";
import { formatCountdown } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";

const IDLE_MS = 30 * 60 * 1000;
const WARN_MS = 60 * 1000;

export function IdleTimeout() {
  const last = useRef(Date.now());
  const signingOut = useRef(false);
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(60);

  useEffect(() => {
    function mark() {
      if (open) return;
      last.current = Date.now();
    }
    window.addEventListener("pointerdown", mark);
    window.addEventListener("keydown", mark);
    const timer = window.setInterval(() => {
      const idle = Date.now() - last.current;
      if (idle >= IDLE_MS) {
        if (signingOut.current) return;
        signingOut.current = true;
        void signOut();
        return;
      }
      if (idle >= IDLE_MS - WARN_MS) {
        setOpen(true);
        setLeft(Math.max(1, Math.ceil((IDLE_MS - idle) / 1000)));
      }
    }, 1000);
    return () => {
      window.removeEventListener("pointerdown", mark);
      window.removeEventListener("keydown", mark);
      window.clearInterval(timer);
    };
  }, [open]);

  return (
    <Dialog open={open}>
      <DialogContent
        title="Still there?"
        description={`You will be signed out in ${formatCountdown(left)}.`}
        showClose={false}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
      >
        <div className="flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={() => void signOut()}>
            Sign out
          </Button>
          <Button
            size="sm"
            onClick={() => {
              last.current = Date.now();
              setOpen(false);
            }}
          >
            Stay signed in
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
