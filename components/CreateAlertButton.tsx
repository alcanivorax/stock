"use client";

import { useState } from "react";
import AlertModal from "@/components/AlertModal";
import { useRouter } from "next/navigation";

type Props = {
  watchlistStocks: { symbol: string; company: string; currentPrice?: number }[];
};

export default function CreateAlertButton({ watchlistStocks }: Props) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="px-4 py-2 rounded-md text-sm font-semibold bg-yellow-400 text-gray-900 hover:bg-yellow-300 transition-colors"
      >
        Create Alert
      </button>

      <AlertModal
        open={open}
        setOpen={setOpen}
        watchlistStocks={watchlistStocks}
        onSuccess={() => router.refresh()}
      />
    </>
  );
}
