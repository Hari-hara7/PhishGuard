import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { useEffect, useState } from "react";
import { db } from "./firebase";
import { useAccount } from "@/components/layout/Account";
export function useCollection<T extends { id: string }>(name: string, order: string) {
  const { user } = useAccount();
  const [data, setData] = useState<T[]>([]),
    [loading, setLoading] = useState(true),
    [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    setLoading(true);
    setFailed(false);
    setData([]);
    if (!user) return;
    const q = query(collection(db, name), orderBy(order, "desc"));
    return onSnapshot(
      q,
      (snapshot) => {
        setData(
          snapshot.docs.map(
            (d) => ({ ...d.data({ serverTimestamps: "estimate" }), id: d.id }) as T,
          ),
        );
        setLoading(false);
      },
      () => {
        setLoading(false);
        setFailed(true);
      },
    );
  }, [name, order, user, attempt]);
  return { data, loading, failed, retry: () => retry((i) => i + 1) };
}
export function download(name: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const categories = [
  "Phishing",
  "Fake Tech Support",
  "Financial Scam",
  "Romance Scam",
  "Job Scam",
  "Investment Scam",
  "Shopping Scam",
  "Other",
];
